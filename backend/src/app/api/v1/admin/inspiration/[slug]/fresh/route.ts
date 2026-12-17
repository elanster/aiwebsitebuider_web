import { z } from "zod";
import { saveDraftFiles } from "@/lib/drafthistory";
import { addedNote, finishBuild } from "@/lib/sitestandard";
import { db, schema } from "@/db";
import { admin, fail, json } from "@/lib/http";
import { findRef } from "@/lib/framerrefs";
import { briefSchema } from "@/lib/aibrief";
import { hasAiKey } from "@/lib/aisite";
import { freshBuild } from "@/lib/freshbuild";
import { teamBuild } from "@/lib/teambuild";
import { startUsageTally } from "@/lib/ai";
import { buildBody } from "@/lib/refbuild";
import { hit } from "@/lib/ratelimit";
import { readJob, startJob } from "@/lib/jobs";
import { isProductIndex } from "@/lib/productindex";
import { applyResearch, researchIndex } from "@/lib/indexresearch";
import { importSite, mergeOldSite } from "@/lib/siteimport";

export const maxDuration = 60;
const body = z.object({ name: z.string().trim().min(2).max(80), brief: briefSchema, existing: buildBody.shape.existing, logo: buildBody.shape.logo, images: buildBody.shape.images, screens: buildBody.shape.images, colors: buildBody.shape.colors,
  oldSite: z.string().trim().max(300).default(""),   // the client's current website: read first (lib/siteimport.ts), its words become the starting content
  research: z.boolean().default(true),     // research the client's field first when there is no index file (the index is written from the form and the research)
  matchPages: z.boolean().default(true),   // add the reference's pages that the client's content can fill, to the pages the client chose
  kits: z.array(z.string().max(40)).max(16).default([]),   // design kit ids (designkits.ts); none = the defaults
});
type Ctx = { params: Promise<{ slug: string }> };

/** How a fresh build that was started is going (the screen asks every few seconds). */
export const GET = admin<Ctx>(async (req, _c, user) => {
  const j = readJob(new URL(req.url).searchParams.get("job") ?? "", user.id); if (!j) return fail("That build is not running any more. Start it again.", 404);
  return json({ state: j.state, step: j.step, draftId: j.draftId, pages: j.pages, notes: j.notes, error: j.error });
}, { superOnly: true });

/** Starts a FRESH website in the reference's design, written from the client's own content (lib/freshbuild.ts), and answers at once with a job. It needs no copy of the
    reference, so it works for every reference, including builder sites and marketplace listings that cannot be copied. */
export const POST = admin<Ctx>(async (req, c, user) => {
  const ref = findRef((await c.params).slug); if (!ref) return fail("Reference not found", 404);
  if (!hasAiKey()) return fail("The AI is not connected yet. Add GEMINI_API_KEY (free) or ANTHROPIC_API_KEY to the backend settings.", 422);
  const d = body.parse(await req.json());
  if (await hit(`fresh:${user.id}`, 8, 3_600_000)) return fail("Limit reached: 8 new websites per hour. Try again later.", 429);
  const job = startJob(user.id, async (step) => {
    startUsageTally();   // the research call below is counted with the build
    const early: string[] = [];
    if (d.oldSite) {
      step("Reading the client's current website…");
      try { const m = mergeOldSite(d, await importSite(d.oldSite)); Object.assign(d, { brief: m.brief, existing: m.existing, logo: m.logo, images: m.images, colors: m.colors }); early.push(...m.notes); }
      catch (e) { early.push(`The client's current website could not be read (${(e as Error).message}); the form and the research were used.`); }
    }
    let existing = d.existing;
    if (d.research && !isProductIndex(d.existing)) {
      step("Researching the client's field…");
      try {
        const rs = await researchIndex(d.brief, d.existing);
        existing = applyResearch({ base: rs.base, research: rs.research, missing: rs.gaps });
        early.push(`Field research before the build: ${rs.research.field || "done"}${rs.searched ? ` (${rs.sources.length} web source(s))` : ""}. ${rs.gaps.length} fact(s) still missing were listed for the AI to leave out, not invent.`, ...rs.notes);
      } catch (e) { early.push(`The field research could not run (${(e as Error).message}); the site was built from the form only.`); }
    }
    // BUILD_FLOW=team: specialist agents at the same time (lib/teambuild.ts); the fresh build stays the default. With TEAM_FALLBACK=1 a failed team build
    // falls back to the fresh build (this can spend on both, so it is off unless set).
    const fresh = () => freshBuild(ref, d.brief, { existing, logo: d.logo, images: d.images, screens: d.screens, colors: d.colors, matchPages: d.matchPages, kits: d.kits.length ? d.kits : undefined, onStep: step });
    let r: Awaited<ReturnType<typeof freshBuild>>;
    if (process.env.BUILD_FLOW === "team" || process.env.BUILD_FLOW === "blocks") {
      try { r = await teamBuild(ref, d.brief, { existing, logo: d.logo, images: d.images, screens: d.screens, colors: d.colors, onStep: step }); early.push("Built by the team build (specialist agents working at the same time)."); }
      catch (e) { if (process.env.TEAM_FALLBACK !== "1" || /Stopped/.test((e as Error).name)) throw e; early.push(`The team build failed (${(e as Error).message.slice(0, 160)}); the fresh build was used instead.`); r = await fresh(); }
    } else r = await fresh();
    step("Saving the draft…");
    const source = { brief: d.brief, ...(d.colors.length ? { colors: d.colors } : {}), reference: { slug: ref.slug, name: ref.name, creator: ref.creator, url: ref.url, preview: ref.preview }, fresh: { design: r.plan.design, pages: r.plan.pages.map((p) => ({ file: p.file, name: p.name })), notes: r.notes, at: new Date().toISOString() } };
    const fin = finishBuild(r.files, source, d.name);   // blog, privacy and 404 pages, and the SEO panel filled from the answers (lib/sitestandard.ts)
    const [saved] = await db.insert(schema.siteDrafts).values({ name: d.name, kind: "ai", source: fin.source, files: [], createdBy: user.id }).returning({ id: schema.siteDrafts.id }); await saveDraftFiles(saved.id, fin.files);   // pictures once, as references (lib/drafthistory.ts)
    await db.insert(schema.activityLogs).values({ userId: user.id, action: "DRAFT_CREATE", entity: "draft", entityId: saved.id, summary: `Fresh website for ${d.brief.name} in the design of ${ref.name}` });
    return { draftId: saved.id, pages: r.plan.pages.length, notes: [...early, ...r.notes, ...[addedNote(fin.added)].filter(Boolean)], report: r.report };
  });
  return json({ job }, 202);
}, { superOnly: true });
