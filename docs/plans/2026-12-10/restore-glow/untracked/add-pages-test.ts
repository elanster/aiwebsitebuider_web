// Run: npx tsx --env-file=.env.local scripts/add-pages-test.ts <draft id start> "<new draft name>" "About,Gallery,Blog"
// ADDS pages to a finished AI draft in its own design (the long agent, continuing from the draft's files), and saves the result as a NEW draft
// next to the old one (the old draft is not touched). The blog is built connected to the CMS (pageplan.ts BLOG_RULES); article.html comes with it.
// NO_SAVE=1 prints the report without saving. Test with AI_PROVIDER=queue first: it costs nothing.
import { like } from "drizzle-orm";
import { db, schema } from "../src/db";
import type { VersionFile } from "../src/db/schema";
import { findRef } from "../src/lib/framerrefs";
import { briefSchema, buildDesign } from "../src/lib/aibrief";
import { claudeBuild } from "../src/lib/claudebuild";
import { hydrateFiles, saveDraftFiles } from "../src/lib/drafthistory";
import { addedNote, finishBuild } from "../src/lib/sitestandard";

process.env.BUILD_MODE = "agent";
const [idStart, name, add = "About,Gallery,Blog"] = process.argv.slice(2);
const t0 = Date.now(); const log = (s: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(5)} s] ${s}`);
(async () => {
  const [old] = await db.select().from(schema.siteDrafts).where(like(schema.siteDrafts.id, `${idStart}%`));
  if (!old) throw new Error("No such draft");
  const src = old.source as { brief: unknown; index?: string; reference: { slug: string }; wants?: string };
  const ref = findRef(src.reference.slug); if (!ref) throw new Error(`No reference ${src.reference.slug}`);
  const brief0 = briefSchema.parse(src.brief);
  const extra = add.split(",").map((s) => s.trim()).filter((t) => t && !brief0.pages.some((p) => p.toLowerCase() === t.toLowerCase()));
  // the new pages go before Contact, so the menu ends with Contact as most sites do
  const ci = brief0.pages.findIndex((p) => /contact/i.test(p));
  const pages = ci < 0 ? [...brief0.pages, ...extra] : [...brief0.pages.slice(0, ci), ...extra, ...brief0.pages.slice(ci)];
  const brief = { ...brief0, pages };
  const files = await hydrateFiles(old.id, old.files as VersionFile[]);
  const have = new Set(files.map((f) => f.path));
  const newFiles = [...new Set([...buildDesign(brief).pages.map((p) => p.file), "blog.html", "article.html"])].filter((f) => !have.has(f));
  log(`Adding ${newFiles.join(", ")} to "${old.name}" (${files.filter((f) => f.path.endsWith(".html")).length} pages now) in the design of ${ref.name}. Menu order: ${pages.join(", ")}.`);
  const reference = { slug: ref.slug, name: ref.name, creator: ref.creator, url: ref.url, preview: ref.preview };
  const r = await claudeBuild(ref, brief, { existing: src.index, wants: src.wants, resumeFiles: files, addPages: newFiles, onStep: log, onProgress: (p) => log(`— part ${p.part + 1} of ${p.parts.length}: ${p.parts[p.part]}`) });
  const fin = finishBuild(r.files, { brief, reference, index: src.index, claude: { state: "done", prompt: r.prompt, steps: r.steps, stopped: r.stopped, summary: r.summary, notes: r.notes, requests: r.requests, pages: r.pages, at: new Date().toISOString(), mode: "add-pages" } }, brief.name);
  const added = fin.files.filter((f) => !have.has(f.path) && f.path.endsWith(".html")).map((f) => f.path);
  log(`New pages in the result: ${added.join(", ") || "none"}. Standard pages added by code: ${fin.added.join("; ") || "none"}.`);
  if (process.env.NO_SAVE === "1") { console.log("\nNOT SAVED (NO_SAVE=1).\nNOTES:\n- " + r.notes.join("\n- ")); process.exit(0); }
  const [d] = await db.insert(schema.siteDrafts).values({ name, kind: "ai", source: fin.source, files: [{ path: "index.html", content: "" }], createdBy: old.createdBy }).returning({ id: schema.siteDrafts.id });
  await saveDraftFiles(d.id, fin.files, { source: fin.source });
  log(`Saved as draft ${d.id} (${fin.files.length} files). ${addedNote(fin.added)}`);
  console.log("\nNOTES:\n- " + r.notes.join("\n- "));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
