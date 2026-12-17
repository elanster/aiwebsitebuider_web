import { eq } from "drizzle-orm";
import { indexFromForm, isProductIndex } from "@/lib/productindex";
import { z } from "zod";
import { db, schema } from "@/db";
import type { DraftFile } from "@/db/schema";
import { admin, fail, json } from "@/lib/http";
import { findRef } from "@/lib/framerrefs";
import { briefSchema } from "@/lib/aibrief";
import { buildBody } from "@/lib/refbuild";
import { agentProvider } from "@/lib/agent";
import { buildClaudePrompt } from "@/lib/claudeprompt";
import { claudeBuild, type ClaudeBuildResult } from "@/lib/claudebuild";
import { teamBuild } from "@/lib/teambuild";
import { importSite, mergeOldSite } from "@/lib/siteimport";
import { applyResearch, MISSING_HEAD, RESEARCH_HEAD, researchIndex } from "@/lib/indexresearch";
import { anthropicModel, geminiModel, hasAiKey } from "@/lib/ai";
import { estimateBuild } from "@/lib/buildestimate";
import { hit } from "@/lib/ratelimit";
import { cancelJob, jobForDraft, readJob, startJob } from "@/lib/jobs";
import { hydrateFiles, saveDraftFiles } from "@/lib/drafthistory";
import { addedNote, finishBuild } from "@/lib/sitestandard";
import type { VersionFile } from "@/db/schema";

/* "Build like Claude" (lib/claudebuild.ts): POST with promptOnly returns the big prompt made from the form, so the person can read and change it; POST without it starts
   the long agent as a background job. The draft is saved at once and updated while the AI writes, so the preview can be watched while it works.
   With no index file and no research done in the form, the build first researches the client's field (indexresearch.ts) and writes the index from the
   form plus that research: field knowledge only, every missing fact listed as missing. GET ?job= reports progress, GET ?draft= finds a build again after
   the page was closed (and marks it interrupted when this server no longer runs it), DELETE ?job= stops it. */

export const maxDuration = 60;
const body = z.object({
  name: z.string().trim().min(2).max(80), brief: briefSchema, existing: z.string().max(60_000).default(""), clientSite: z.string().trim().max(300).default(""),
  logo: buildBody.shape.logo, images: buildBody.shape.images, screens: buildBody.shape.images, prompt: z.string().max(80_000).default(""), promptOnly: z.boolean().default(false),
  /** GitHub links to design skills the finished site is reviewed against */
  skills: z.string().trim().max(2000).default(""),
  kits: z.array(z.string().max(40)).max(16).default([]),   // design kit ids (designkits.ts); none = the defaults
  /** the client's own description of the website: never shortened to fit other notes, and it outranks every setting */
  wants: z.string().trim().max(6000).default(""),
  /** false skips the field research when there is no index (no extra AI call) */
  research: z.boolean().default(true),
});
type Ctx = { params: Promise<{ slug: string }> };

const WAITING = (name: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${name.replace(/[<&]/g, "")}: being built</title><style>body{font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;color:#334155;background:#f8fafc}</style></head><body><main><h1>The AI is building this website.</h1><p>This page fills in as it works. Open it again in a few minutes.</p></main></body></html>`;

type ClaudeSource = { state?: string; at?: string; job?: string; error?: string; notes?: string[]; requests?: unknown[] };

export const GET = admin<Ctx>(async (req, _c, user) => {
  const q = new URL(req.url).searchParams;
  // which build the form starts, so it can show the right time: the team build is held to 10 minutes, the long build takes 20 to 40
  if (q.get("flow")) return json({ team: process.env.BUILD_FLOW === "team" || process.env.BUILD_FLOW === "blocks" });
  const draftId = q.get("draft");
  if (draftId) {
    // the page was closed or reloaded: find the build of this draft again
    const [d] = await db.select({ source: schema.siteDrafts.source, createdBy: schema.siteDrafts.createdBy }).from(schema.siteDrafts).where(eq(schema.siteDrafts.id, draftId)).limit(1);
    if (!d || d.createdBy !== user.id) return fail("Draft not found", 404);
    const src = (d.source ?? {}) as { claude?: ClaudeSource } & Record<string, unknown>;
    const live = jobForDraft(draftId);
    if (live) return json({ state: live.state, step: live.step, draftId, job: live.id, notes: live.notes, progress: live.progress, startedAt: live.at });
    if (src.claude?.state === "building") {
      // nothing runs it on this server any more (a restart or a crash): say so instead of "building" for ever
      const claude = { ...src.claude, state: "interrupted", error: "The build was interrupted (the server restarted or stopped). What the AI had written is kept: open the draft, or build again." };
      await db.update(schema.siteDrafts).set({ source: { ...src, claude } }).where(eq(schema.siteDrafts.id, draftId)).catch(() => {});
      return json({ state: "interrupted", draftId, error: claude.error, canResume: !!(src.claude as { input?: unknown }).input });
    }
    return json({ state: src.claude?.state ?? "unknown", draftId, notes: src.claude?.notes ?? [], requests: src.claude?.requests ?? [], error: src.claude?.error });
  }
  const j = readJob(q.get("job") ?? "", user.id); if (!j) return fail("That build is not running any more. Open Drafts to see what was saved.", 404);
  return json({ state: j.state, step: j.step, draftId: j.draftId, notes: j.notes, error: j.error, progress: j.progress, startedAt: j.at });
}, { superOnly: true });

/** Stop: the agent ends at its next step and the draft keeps what it wrote. */
export const DELETE = admin<Ctx>(async (req, _c, user) => {
  const id = new URL(req.url).searchParams.get("job") ?? "";
  return cancelJob(id, user.id) ? json({ ok: true }) : fail("That build is not running.", 404);
}, { superOnly: true });

/** What a build needs to be continued later (saved in the draft when it starts). The client's pictures are not kept here: they are already files of the draft. */
type BuildInput = Pick<z.infer<typeof body>, "name" | "clientSite" | "prompt" | "skills" | "kits" | "wants">;

export const POST = admin<Ctx>(async (req, c, user) => {
  const ref = findRef((await c.params).slug); if (!ref) return fail("Reference not found", 404);
  const raw = await req.json().catch(() => null) as Record<string, unknown> | null;
  // CONTINUE an interrupted build ({ resume: draftId }): the same task again, starting from the files the earlier run had saved
  let resume: { id: string; files: DraftFile[]; index?: string; input: BuildInput; brief: unknown } | null = null;
  if (raw && typeof raw.resume === "string") {
    const [r] = await db.select().from(schema.siteDrafts).where(eq(schema.siteDrafts.id, raw.resume)).limit(1);
    if (!r || r.createdBy !== user.id) return fail("Draft not found", 404);
    if (jobForDraft(r.id)) return fail("This build is still running.", 409);
    const src = (r.source ?? {}) as { brief?: unknown; index?: string; claude?: ClaudeSource & { input?: BuildInput } };
    if (!["interrupted", "building", "failed"].includes(src.claude?.state ?? "")) return fail("Only a build that was interrupted can be continued.", 422);
    // older builds did not save their input: then the form on the page (sent with the request) is used
    const fromForm = raw.brief ? body.safeParse(raw) : null;
    // with neither, the brief saved in the draft carries the client's answers; only the extra notes (wants, skills, an edited prompt) are missing
    const input = src.claude?.input ?? (fromForm?.success ? fromForm.data : { name: r.name, clientSite: "", prompt: "", skills: "", kits: [], wants: "" });
    if (!input || !(src.brief ?? raw.brief)) return fail("This build cannot be continued: fill in the form and build it again.", 422);
    resume = { id: r.id, files: await hydrateFiles(r.id, (r.files ?? []) as VersionFile[]), index: src.index, input, brief: src.brief ?? raw.brief };
  }
  const d = body.parse(resume ? { ...raw, ...resume.input, brief: resume.brief, research: false, promptOnly: false, images: [], screens: [], logo: undefined } : raw);
  // no index file uploaded (most churches and service businesses): the CMS writes one from the form, keeping their pasted or website text
  const hasIndex = isProductIndex(d.existing);
  const formIndex = resume?.index ?? (hasIndex ? d.existing : indexFromForm(d.brief, d.existing));
  const input: BuildInput = { name: d.name, clientSite: d.clientSite, prompt: d.prompt, skills: d.skills, kits: d.kits, wants: d.wants };
  const promptArgs = { ref, brief: d.brief, existing: formIndex, clientSite: d.clientSite || undefined, ownImages: d.images.map((im, i) => `images/photo-${i + 1}.${im.type === "image/png" ? "png" : im.type === "image/webp" ? "webp" : "jpg"}`), hasLogo: !!d.logo, screens: d.screens.length, wants: d.wants || undefined };
  if (d.promptOnly) {
    // what this build will cost before it starts: steps and time grow with the pages, tokens and dollars from the model in use
    const prov = agentProvider(); const model = prov === "anthropic" ? anthropicModel("strong") : prov === "gemini" ? geminiModel("strong") : undefined;
    return json({ prompt: buildClaudePrompt(promptArgs), researchAtBuild: !hasIndex && d.research && hasAiKey(), estimate: estimateBuild({ pages: d.brief.pages.length, screens: d.screens.length, images: d.images.length, hasSkills: true, model }) });
  }
  // BUILD_FLOW=team: the CMS form builds with the specialist agents (lib/teambuild.ts), which need only an AI key, not the long-build agent
  const team = (process.env.BUILD_FLOW === "team" || process.env.BUILD_FLOW === "blocks") && !resume;
  if (!team && !agentProvider()) return fail("Build like Claude needs the AI key: add ANTHROPIC_API_KEY (and ANTHROPIC_STRONG_MODEL=claude-opus-5-5) to the backend settings.", 422);
  if (await hit(`claude:${user.id}`, 6, 3_600_000)) return fail("Limit reached: 6 builds like this per hour. Try again later.", 429);

  const job = startJob(user.id, async (step, set, signal) => {
    const reference = { slug: ref.slug, name: ref.name, creator: ref.creator, url: ref.url, preview: ref.preview };
    // a continued build keeps its draft; a new one gets a draft at once. The input is saved so a build cut off by a restart can be continued.
    const [draft] = resume
      ? await db.update(schema.siteDrafts).set({ source: { brief: d.brief, reference, index: formIndex, claude: { state: "building", input, resumed: true, at: new Date().toISOString() } }, updatedAt: new Date() }).where(eq(schema.siteDrafts.id, resume.id)).returning({ id: schema.siteDrafts.id })
      : await db.insert(schema.siteDrafts).values({ name: d.name, kind: "ai", source: { brief: d.brief, reference, claude: { state: "building", input, at: new Date().toISOString() } }, files: [{ path: "index.html", content: WAITING(d.name) }], createdBy: user.id }).returning({ id: schema.siteDrafts.id });
    set({ draftId: draft.id });
    // the draft follows the AI's writes, so the preview shows the site taking shape. A draft holds its photos too (often 20-30 MB), and every save sends all of it:
    // saving every 15 seconds overlapped on a small database, took every connection and stopped the whole CMS (sign-in too). So: at most one save at a time,
    // at most every 90 seconds, and a save is skipped when only the same files would be sent again.
    const EVERY = Number(process.env.BUILD_SAVE_EVERY_SEC ?? 90) * 1000;
    let last = 0; let pending: DraftFile[] | null = null; let timer: ReturnType<typeof setTimeout> | null = null; let saving: Promise<void> | null = null; let savedSig = "";
    const sig = (files: DraftFile[]) => files.map((f) => `${f.path}:${f.content.length}:${f.content.slice(-40)}`).join("|");
    const save = async (files: DraftFile[]) => {
      if (saving) await saving.catch(() => {});
      const s = sig(files); if (s === savedSig) { pending = null; return; }
      last = Date.now(); pending = null;
      saving = saveDraftFiles(draft.id, files).then(() => { savedSig = s; }, () => {});   // pictures once, as references: a save is a few hundred KB, not the whole site
      await saving; saving = null;
    };
    const onFiles = (files: DraftFile[]) => { if (!files.some((f) => f.path === "index.html")) return; pending = files; if (timer) return; timer = setTimeout(() => { timer = null; if (pending) void save(pending); }, Math.max(0, EVERY - (Date.now() - last))); };
    const early: string[] = [];
    let existing = formIndex; let extraPrompt = "";
    try {
      if (!hasIndex && d.research && hasAiKey() && !signal.aborted) {
        step("Researching the client's field…");
        try {
          const r = await researchIndex(d.brief, d.existing);
          existing = applyResearch({ base: r.base, research: r.research, missing: r.gaps });
          // a prompt the person edited does not hold the research yet: it is added under their edit
          if (d.prompt) extraPrompt = existing.slice(Math.max(0, existing.indexOf(RESEARCH_HEAD))).trim() || existing.slice(Math.max(0, existing.indexOf(MISSING_HEAD))).trim();
          early.push(`Field research before the build: ${r.research.field || "done"}${r.searched ? ` (${r.sources.length} web source(s))` : ""}. ${r.gaps.length} fact(s) still missing were listed for the AI to leave out, not invent.`, ...r.notes);
        } catch (e) { early.push(`The field research could not run (${(e as Error).message}); the site was built from the form only.`); }
        // the researched index is kept with the draft, so continuing an interrupted build does not pay for the research again
        await db.update(schema.siteDrafts).set({ source: { brief: d.brief, reference, index: existing, claude: { state: "building", input, at: new Date().toISOString() } } }).where(eq(schema.siteDrafts.id, draft.id)).catch(() => {});
      }
      // 14 Dec: the CMS form always came here, so BUILD_FLOW=team never reached it; the team build now runs from the form too (old website first, then the agents)
      const viaTeam = async (): Promise<ClaudeBuildResult> => {
        let brief = d.brief; let logo = d.logo; let images = d.images;
        if (d.clientSite) {
          step("Reading the client's current website…");
          try { const m = mergeOldSite({ brief, existing, logo, images, colors: [] }, await importSite(d.clientSite)); brief = m.brief; existing = m.existing; logo = m.logo; images = m.images; early.push(...m.notes); }
          catch (e) { early.push(`The client's current website could not be read (${(e as Error).message}); the form and the research were used.`); }
        }
        const t = await teamBuild(ref, brief, { existing, logo, images, screens: d.screens, onStep: step, signal });
        onFiles(t.files);
        return { files: t.files, notes: ["Built by the team build (specialist agents working at the same time).", ...t.notes], prompt: "", steps: t.plan.pages.length, stopped: "", summary: t.report, requests: [], pages: [] };
      };
      const r = team ? await viaTeam() : await claudeBuild(ref, d.brief, { existing, clientSite: d.clientSite || undefined, logo: d.logo, images: d.images, screens: d.screens, prompt: d.prompt || undefined, skills: d.skills || undefined, kits: d.kits.length ? d.kits : undefined, wants: d.wants || undefined, extraPrompt: extraPrompt || undefined, signal, onStep: step, onFiles, resumeFiles: resume?.files, onProgress: (p) => set({ progress: p }) });
      if (timer) clearTimeout(timer); if (saving) await (saving as Promise<void>).catch(() => {});   // the last in-between save finishes first, so it cannot overwrite the final one
      const notes =[...early, ...(signal.aborted ? ["You stopped the build: the site is what the AI had made by then."] : []), ...r.notes];
      // a finished build gets the standard pages and SEO details (a stopped one too: it is still a website someone will edit)
      const fin = finishBuild(r.files, { brief: d.brief, reference, index: existing, wants: d.wants || undefined, claude: { state: signal.aborted ? "stopped" : "done", prompt: r.prompt, steps: r.steps, stopped: r.stopped, summary: r.summary, notes, requests: r.requests, pages: r.pages, at: new Date().toISOString() } }, d.brief.name || d.name);
      await saveDraftFiles(draft.id, fin.files, { source: fin.source });
      await db.insert(schema.activityLogs).values({ userId: user.id, action: "DRAFT_CREATE", entity: "draft", entityId: draft.id, summary: `Website for ${d.brief.name} built like Claude in the design of ${ref.name} (${r.steps} steps)` });
      return { draftId: draft.id, notes: [...notes, ...[addedNote(fin.added)].filter(Boolean), ...(r.summary ? [r.summary.slice(0, 1500)] : [])] };
    } catch (e) {
      if (timer) clearTimeout(timer);
      if (pending) await save(pending);   // what the AI wrote in its last seconds is kept, not dropped with the timer
      const error = signal.aborted ? "You stopped the build before the AI wrote a page." : (e as Error).message;
      await db.update(schema.siteDrafts).set({ source: { brief: d.brief, reference, index: existing, claude: { state: "failed", error, notes: early, input, at: new Date().toISOString() } } }).where(eq(schema.siteDrafts.id, draft.id)).catch(() => {});
      throw new Error(error);
    }
  });
  return json({ job }, 202);
}, { superOnly: true });
