/* TEMPORARY: the CMS flow build (same steps as api/v1/admin/inspiration/[slug]/flow POST) for a draft's saved brief, run without the admin login.
   draftId [licensed=0|1]. Saves a NEW draft and prints its id, the notes, time and cost. Run with AI_PROVIDER=queue for tests. */
import { db, schema } from "../src/db";
import { eq } from "drizzle-orm";
import { briefSchema } from "../src/lib/aibrief";
import { saveDraftFiles } from "../src/lib/drafthistory";
import { finishBuild } from "../src/lib/sitestandard";
import { buildCleanSite } from "../src/lib/measured/cleanflow";
import type { CleanClient } from "../src/lib/measured/cleanclient";
import { clickTestFiles, clickReport } from "../src/lib/measured/clicktest";
import { compareWithReference } from "../src/lib/measured/compare";
import { scorecard, scorecardLines } from "../src/lib/measured/scorecard";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { startUsageTally } from "../src/lib/ai";
import type { z } from "zod";

function clientOf(b: z.infer<typeof briefSchema>, domain?: string): CleanClient {
  const facts = [b.about, b.audience && `Who it is for: ${b.audience}`, b.services && `Services / product: ${b.services}`, b.features.length ? `Features: ${b.features.join(", ")}` : "",
    b.goals.length ? `Goals of the site: ${b.goals.join(", ")}` : "", b.different && `What is different: ${b.different}`, b.limits && `What it is not: ${b.limits}`, b.pains && `Visitor worries: ${b.pains}`,
    b.address && `Address: ${b.address}`, b.phone && `Phone: ${b.phone}`, b.notes].filter(Boolean).join("\n");
  return { name: b.name, kind: b.kind, facts, language: b.language, colors: { primary: b.color }, email: b.email || undefined, domain: domain || undefined, form: { pages: b.pages } as CleanClient["form"] };
}

(async () => {
  const [draftId, lic0] = process.argv.slice(2);
  const [d] = await db.select({ name: schema.siteDrafts.name, source: schema.siteDrafts.source, createdBy: schema.siteDrafts.createdBy }).from(schema.siteDrafts).where(eq(schema.siteDrafts.id, draftId));
  if (!d) throw new Error("draft not found");
  const src = d.source as { brief: unknown; reference: { slug: string; name: string; creator?: string; url?: string; preview: string } };
  const lic = lic0 ?? ((d.source as { flow?: { licensed?: boolean } }).flow?.licensed ? "1" : "0"); const brief = briefSchema.parse(src.brief); const url = src.reference.preview;
  const t0 = Date.now(); const tally = startUsageTally(); const step = (m: string) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s] ${m.slice(0, 200)}`);
  step(`building ${brief.name} from ${url}`);
  const r = await buildCleanSite(url, clientOf(brief), {}, step, { plain: true, licensed: lic === "1" });
  const notes = [...r.notes];
  const source0 = { brief: src.brief, reference: src.reference, flow: { at: new Date().toISOString(), licensed: lic === "1", requests: r.requests, notes } };
  const fin = finishBuild(r.files.map((f) => (f.b64 ? { path: f.path, content: f.b64, b64: true } : { path: f.path, content: f.content ?? "" })), source0 as Record<string, unknown>, d.name);
  const files = fin.files;
  step("click test and motion check, at the same time…");
  const clickCopy = files.map((f) => ({ ...f }));
  const [cl, mo] = await Promise.all([
    (async () => { try { return clickReport(await clickTestFiles(clickCopy, [1440, 768, 390], { reference: url })); } catch (e) { return [`CLICK TEST: not done (${(e as Error).message.slice(0, 140)}).`]; } })(),
    (async () => { try { return (await compareWithReference(files, url, { fix: true, log: step })).lines; } catch (e) { return [`MOTION CHECK: not done (${(e as Error).message.slice(0, 140)}).`]; } })()]);
  notes.push(...cl, ...mo);
  { const sc = scorecard(notes); notes.unshift(...scorecardLines(sc)); }
  const secs = Math.round((Date.now() - t0) / 1000);
  notes.unshift(`BUILD: ${Math.floor(secs / 60)} min ${secs % 60} s · ${tally.calls} AI calls · ${tally.input} tokens in, ${tally.output} out (queue mode: no API cost)`);
  { const fl = (fin.source as { flow?: Record<string, unknown> }).flow; if (fl) fl.notes = notes; }
  { const out = process.env.JOB_OUT ?? "../site-previews/_last-job"; mkdirSync(out, { recursive: true });
    for (const f of files) { const p = join(out, f.path); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, f.b64 === true ? Buffer.from(f.content ?? "", "base64") : typeof f.b64 === "string" ? Buffer.from(f.b64, "base64") : Buffer.from(f.content ?? "", "utf8")); }
    writeFileSync(join(out, "_notes.txt"), notes.join("\n")); console.log("WRITTEN TO DISK", out, files.length, "files"); }
  const [saved] = await db.insert(schema.siteDrafts).values({ name: d.name + " (queue rebuild)", kind: "ai", source: fin.source, files: [], createdBy: d.createdBy }).returning({ id: schema.siteDrafts.id });
  for (let a = 1; a <= 4; a++) { try { await saveDraftFiles(saved.id, files); break; } catch (e) { console.log("save try", a, "failed:", (e as Error).message.slice(0, 60)); if (a === 4) console.log("NOT SAVED TO THE DATABASE (the site is on disk)"); else await new Promise((r) => setTimeout(r, 4000)); } }
  console.log("SAVED", saved.id); console.log(notes.join("\n"));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
