import { z } from "zod";
import { db, schema } from "@/db";
import { admin, fail, json } from "@/lib/http";
import { findRef } from "@/lib/framerrefs";
import { briefSchema } from "@/lib/aibrief";
import { hasAiKey } from "@/lib/aisite";
import { saveDraftFiles } from "@/lib/drafthistory";
import { finishBuild } from "@/lib/sitestandard";
import { hit } from "@/lib/ratelimit";
import { cancelJob, readJob, startJob } from "@/lib/jobs";
import { buildCleanSite } from "@/lib/measured/cleanflow";
import type { CleanClient } from "@/lib/measured/cleanclient";
import { clickTestFiles, clickReport } from "@/lib/measured/clicktest";
import { compareWithReference } from "@/lib/measured/compare";
import { scorecard, scorecardLines } from "@/lib/measured/scorecard";
import { isLauncher, realHomeUrl } from "@/lib/botwall";
import { startUsageTally } from "@/lib/ai";

export const maxDuration = 300;
/* The clean flow (docs/plans/clean-flow.md) from the CMS: the reference's live demo + the client's brief → index.html, css/style.css, js/script.js, assets/.
   Steps: capture → clean → research → words + SEO → photos → theme → LAST STEP: every button, tab and card is clicked and must visibly respond.
   The draft's notes list what was changed and fixed, and what still does not respond, so nothing is handed over with a silent gap. */
const body = z.object({
  name: z.string().trim().min(2).max(80),
  brief: briefSchema,
  demoUrl: z.string().trim().url().max(300).refine((u) => /^https:\/\//i.test(u), "Use an https:// address").optional(),
  licensed: z.boolean().default(false),   // the template is bought: keep its shapes, vectors and banner background
  domain: z.string().trim().max(120).optional(),
});
type Ctx = { params: Promise<{ slug: string }> };

/** The brief in the flow's own words: every fact the writer may use, nothing else. */
function clientOf(b: z.infer<typeof briefSchema>, domain?: string): CleanClient {
  const facts = [b.about, b.audience && `Who it is for: ${b.audience}`, b.services && `Services / product: ${b.services}`, b.features.length ? `Features: ${b.features.join(", ")}` : "",
    b.goals.length ? `Goals of the site: ${b.goals.join(", ")}` : "", b.different && `What is different: ${b.different}`, b.limits && `What it is not: ${b.limits}`, b.pains && `Visitor worries: ${b.pains}`,
    b.address && `Address: ${b.address}`, b.phone && `Phone: ${b.phone}`, b.notes].filter(Boolean).join("\n");
  return { name: b.name, kind: b.kind, facts, language: b.language, colors: { primary: b.color }, email: b.email || undefined, domain: domain || undefined,
    form: { pages: b.pages } as CleanClient["form"] };   // the pages the client chose name the menu (15 Dec: the menu said "Features" for a spa)
}

/** Many template demos (Webflow, ThemeForest) open on the template's SALES page ("Buy now", "14+ pages", "Free Figma file", "Style guide"), not on the site
    itself (15 Dec: Spabes was rewritten as a template advert). Such a page links to its home page variants (/home-page/home, /home-1, /home-one): the first one is used. */
async function realHome(url: string): Promise<string> {
  const html = await fetch(url, { signal: AbortSignal.timeout(15_000), headers: { "user-agent": "Mozilla/5.0 (site builder reference reader)" } }).then((r) => (r.ok ? r.text() : ""), () => "");
  if (!html) return url;
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").toLowerCase();
  const sale = ["buy now", "purchase now", "buy template", "figma file", "style guide", "changelog", "licenses", "total pages", "pre-made", "utility pages", "template"].filter((w) => text.includes(w)).length;
  if (sale < 3) return url;
  const base = new URL(url);
  const links = [...html.matchAll(/href="([^"#?]+)"/gi)].map((m) => { try { return new URL(m[1], base); } catch { return null; } })
    .filter((u): u is URL => !!u && u.host === base.host && u.pathname !== base.pathname);
  const home = links.find((u) => /^\/(home[-_]?page\/)?home([-_]?(1|one|v1|01))?\/?$/i.test(u.pathname)) ?? links.find((u) => /(^|\/)(home|index)[-_]?(1|one|v1|01)?\/?$/i.test(u.pathname));
  return home ? home.href : url;
}

export const GET = admin<Ctx>(async (req, _c, user) => {
  const id = new URL(req.url).searchParams.get("job") ?? ""; const j = readJob(id, user.id); if (!j) return fail("That build is not running any more. Start it again.", 404);
  return json({ state: j.state, step: j.step, draftId: j.draftId, pages: j.pages, notes: j.notes, error: j.error });
}, { superOnly: true });

export const POST = admin<Ctx>(async (req, c, user) => {
  const ref = findRef((await c.params).slug); if (!ref) return fail("Reference not found", 404);
  const d = body.parse(await req.json());
  const given = d.demoUrl ?? ref.preview ?? ""; if (!/^https:\/\//i.test(given)) return fail("This template has no live demo address to build from.", 422);
  // HTML templates (ThemeForest): the listing opens a launcher the CMS may not read; the real demo address comes from data/demo-links.json (findRef uses it as the preview)
  if (isLauncher(given)) return fail("This HTML template has no saved live demo address yet. Add it to data/demo-links.json (template slug → demo address) and build again.", 422);
  // Webflow / Framer / HTML: a demo that opens on the template's sales page is built from its own home page
  const url = d.demoUrl ? given : await realHomeUrl(given).then((u) => (u !== given ? u : realHome(given)));
  if (!hasAiKey() && process.env.AI_PROVIDER !== "queue") return fail("The AI is not connected yet. Add an AI key to the backend settings.", 422);
  if (await hit(`flow:${user.id}`, 6, 3_600_000)) return fail("Limit reached: 6 builds per hour. Try again later.", 429);
  const job = startJob(user.id, async (step, set, signal) => {
    // Stop (DELETE ?job=): the build ends at once; a queue request still waiting is simply left unanswered
    const stoppable = <T,>(p: Promise<T>) => new Promise<T>((res, rej) => { if (signal.aborted) return rej(new Error("You stopped the build.")); const on = () => rej(new Error("You stopped the build.")); signal.addEventListener("abort", on, { once: true }); p.then(res, rej).finally(() => signal.removeEventListener("abort", on)); });
    // time and cost of the whole build: every AI call inside this job adds to the tally (lib/ai.ts), whatever step makes it
    const t0 = Date.now(); const tally = startUsageTally();
    step("Capturing the reference (up to 2 minutes)…");
    const r = await stoppable(buildCleanSite(url, clientOf(d.brief, d.domain), {}, (m) => step(m.slice(0, 160)), { plain: true, licensed: d.licensed }));
    const notes = [...r.notes];
    // the standard pages (blog, article, privacy, 404) first, so the click test sees exactly what is saved; the brief stays with the draft
    const source0 = { brief: d.brief, reference: { slug: ref.slug, name: ref.name, creator: ref.creator, url: ref.url, preview: url }, flow: { at: new Date().toISOString(), licensed: d.licensed, requests: r.requests, notes } };
    const fin = finishBuild(r.files.map((f) => (f.b64 ? { path: f.path, content: f.b64, b64: true } : { path: f.path, content: f.content ?? "" })), source0 as Record<string, unknown>, d.name);
    const files = fin.files;
    // LAST STEP: every page, at desktop, tablet and phone; anything that does not visibly respond is listed, never hidden
    step("Last step: clicking every button and comparing motion with the reference, both at the same time…");
    // 17 Dec: the two checks do not wait for each other (the click test reads its own copy of the files; the motion check may add entrances to the live ones)
    const clickCopy = files.map((f) => ({ ...f }));
    const clickP = (async () => { try { const t = await stoppable(clickTestFiles(clickCopy, [1440, 768, 390], { reference: url, onProgress: (n, all) => step(`Last step: clicking every button, tab and card (${n} of ${all} checks done) while motion is compared with the reference…`) })); return clickReport(t); } catch (e) { if (signal.aborted) throw e; return [`The click test could not run: ${(e as Error).message}`]; } })();
    const motionP = (async () => { try { const c = await stoppable(compareWithReference(files, url, { fix: true, log: (m) => step(`Last step: ${m}`) })); return c.lines; } catch (e) { return [`MOTION CHECK: not done (${(e as Error).message.slice(0, 140)}).`]; } })();
    const [clickLines, motionLines] = await Promise.all([clickP, motionP]); notes.push(...clickLines, ...motionLines);
    // 16 Dec (plan 100-percent-flow, step 1): the scorecard of the flow's own checks; a build with a failing line is NOT FINISHED and says so at the top
    const sc = scorecard(notes); notes.unshift(...scorecardLines(sc)); { const fl = (fin.source as { flow?: Record<string, unknown> }).flow; if (fl) fl.scorecard = { finished: sc.finished, passed: sc.passed, total: sc.total, lines: sc.lines.map((x) => ({ key: x.key, pass: x.pass })) }; }
    const secs = Math.round((Date.now() - t0) / 1000), k =(n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
    const cost = { seconds: secs, aiCalls: tally.calls, inputTokens: tally.input, outputTokens: tally.output, cachedTokens: tally.cached, dollars: Math.round(tally.dollars * 100) / 100, priced: tally.priced, models: tally.models };
    notes.unshift(`BUILD: ${Math.floor(secs / 60)} min ${secs % 60} s · ${tally.calls} AI calls · ${k(tally.input)} tokens in, ${k(tally.output)} out${tally.priced ? ` · about $${cost.dollars.toFixed(2)}` : " · price unknown for this model"} (AI tokens; web searches are billed apart).`);
    { const fl = (fin.source as { flow?: Record<string, unknown> }).flow; if (fl) fl.cost = cost; }
    set({ notes });
    step("Saving the draft…");

    const [saved] = await db.insert(schema.siteDrafts).values({ name: d.name, kind: "ai", source: fin.source, files: [], createdBy: user.id }).returning({ id: schema.siteDrafts.id });
    // 16 Dec: a dropped connection on this last save (ECONNRESET) lost a finished 25-minute build; the save is tried up to 4 times
    for (let a = 1; ; a++) { try { await saveDraftFiles(saved.id, files); break; } catch (e) { if (a >= 4) throw e; await new Promise((r) => setTimeout(r, 4000 * a)); } }
    await db.insert(schema.activityLogs).values({ userId: user.id, action: "DRAFT_CREATE", entity: "draft", entityId: saved.id, summary: `Built ${d.name} from ${ref.name} with the clean flow` });
    return { draftId: saved.id, pages: files.filter((f) => /\.html$/.test(f.path)).length, notes };
  });
  return json({ job }, 202);
}, { superOnly: true });

export const DELETE = admin<Ctx>(async (req, _c, user) => {
  const id = new URL(req.url).searchParams.get("job") ?? "";
  return cancelJob(id, user.id) ? json({ ok: true }) : fail("That build is not running.", 404);
}, { superOnly: true });
