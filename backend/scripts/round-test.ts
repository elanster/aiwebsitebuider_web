// Run: npx tsx --env-file=.env.local scripts/round-test.ts <draft id start> "<new draft name>"
// Builds an existing AI draft AGAIN with the round build (BUILD_MODE=rounds), from the same reference, brief, researched index and the client's own pictures,
// and saves it as a NEW draft next to the old one (the old draft is not touched), so the two can be compared. Every step is printed with the time.
import { like } from "drizzle-orm";
import { db, schema } from "../src/db";
import type { VersionFile } from "../src/db/schema";
import { findRef } from "../src/lib/framerrefs";
import { briefSchema } from "../src/lib/aibrief";
import { claudeBuild } from "../src/lib/claudebuild";
import { hydrateFiles, saveDraftFiles } from "../src/lib/drafthistory";
import { addedNote, finishBuild } from "../src/lib/sitestandard";

process.env.BUILD_MODE = "rounds";
const [idStart, name] = process.argv.slice(2);
const t0 = Date.now(); const log = (s: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(5)} s] ${s}`);
(async () => {
  const [old] = await db.select().from(schema.siteDrafts).where(like(schema.siteDrafts.id, `${idStart}%`));
  if (!old) throw new Error("No such draft");
  const src = old.source as { brief: unknown; index?: string; reference: { slug: string }; wants?: string };
  const ref = findRef(src.reference.slug); if (!ref) throw new Error(`No reference ${src.reference.slug}`);
  const brief = briefSchema.parse(src.brief);
  const files = await hydrateFiles(old.id, old.files as VersionFile[]);
  const type = (p: string) => (/\.png$/i.test(p) ? "image/png" : /\.webp$/i.test(p) ? "image/webp" : "image/jpeg") as "image/png" | "image/jpeg" | "image/webp";
  const logoF = files.find((f) => f.b64 && /^images\/logo\.(png|jpe?g|webp)$/i.test(f.path));
  const photos = files.filter((f) => f.b64 && /^images\/photo-\d+\.(png|jpe?g|webp)$/i.test(f.path));
  log(`Rebuilding "${old.name}" in the design of ${ref.name}: ${brief.pages.length} page(s), ${photos.length} client photo(s)${logoF ? " and a logo" : ""}.`);
  const reference = { slug: ref.slug, name: ref.name, creator: ref.creator, url: ref.url, preview: ref.preview };
  const r = await claudeBuild(ref, brief, { existing: src.index, wants: src.wants, logo: logoF ? { name: logoF.path, type: type(logoF.path), b64: logoF.content } : undefined,
    images: photos.map((f) => ({ name: f.path, type: type(f.path), b64: f.content })), onStep: log, onProgress: (p) => log(`— part ${p.part + 1} of ${p.parts.length}: ${p.parts[p.part]}`) });
  const fin = finishBuild(r.files, { brief, reference, index: src.index, claude: { state: "done", prompt: r.prompt, steps: r.steps, stopped: r.stopped, summary: r.summary, notes: r.notes, requests: r.requests, pages: r.pages, at: new Date().toISOString(), mode: "rounds" } }, brief.name);
  const [d] = await db.insert(schema.siteDrafts).values({ name, kind: "ai", source: fin.source, files: [{ path: "index.html", content: "" }], createdBy: old.createdBy }).returning({ id: schema.siteDrafts.id });
  await saveDraftFiles(d.id, fin.files, { source: fin.source });
  log(`Saved as draft ${d.id} (${fin.files.length} files). ${addedNote(fin.added)}`);
  console.log("\nNOTES:\n- " + r.notes.join("\n- "));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
