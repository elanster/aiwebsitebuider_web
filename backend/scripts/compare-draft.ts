// Final compare: the built draft against its reference, measured the same way in a real browser. Lists what is missing or different, section by section.
// Run: npx tsx --env-file=.env.local scripts/compare-draft.ts <draft id> <reference url>
//  or: npx tsx scripts/compare-draft.ts --dir <built site folder> <reference url>   (a site on disk, e.g. from scripts/team-queue.ts; no database)
import { eq } from "drizzle-orm";
import { db, schema } from "../src/db";
import { hydrateFiles } from "../src/lib/drafthistory";
import { scanReference } from "../src/lib/refscan";
import { compareScans } from "../src/lib/refcompare";
import { compareFacts } from "../src/lib/refframe";
import { compareBlocks } from "../src/lib/refblocks";
import { measureMotion, compareMotion } from "../src/lib/motiondiff";
import { mkdirSync, writeFileSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, basename } from "node:path";
import { withServedSite } from "../src/lib/rendercheck";
import type { VersionFile } from "../src/db/schema";

const args = process.argv.slice(2); const dir = args[0] === "--dir" ? args[1] : ""; const [id, refUrl] = dir ? [basename(dir), args[2]] : args;
const TEXT = /\.(html?|css|js|svg|json|txt|xml)$/i;
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : [f]; });
const fromDir = (d: string): VersionFile[] => walk(d).filter((f) => !basename(f).startsWith("_")).map((f) => { const path = relative(d, f).replace(/\\/g, "/"); return (TEXT.test(f) ? { path, content: readFileSync(f, "utf8") } : { path, content: readFileSync(f).toString("base64"), b64: true }) as VersionFile; });
const pick = (facts: string, re: RegExp) => facts.split("\n").filter((l) => re.test(l));
(async () => {
  let files: VersionFile[];
  if (dir) files = fromDir(dir);
  else { const [d] = await db.select().from(schema.siteDrafts).where(eq(schema.siteDrafts.id, id)); if (!d) { console.error("no such draft"); process.exit(1); } files = (await hydrateFiles(d.id, d.files as VersionFile[])) as VersionFile[]; }
  const ref = await scanReference(refUrl, { maxShots: 16, stops: 10 });
  const mine = await withServedSite(files, (base, home) => scanReference(`${base}/${home}`, { allowLocal: true, maxShots: 16, stops: 10 }));
  if (!ref.scan || !mine.scan) { console.error("a scan failed", ref.error, mine.error); process.exit(1); }
  const secs = (s: string) => (s.match(/SECTIONS measured[^:]*:\s*(.*)/)?.[1] ?? "").split(/;\s*\d+\.\s/).length;
  console.log(`# Compare: draft ${id} vs ${refUrl}\n`);
  console.log(`Sections: reference ${secs(ref.facts)}, built ${secs(mine.facts)}`);
  const gaps = compareScans(ref.scan, mine.scan, ref.motionRows ?? [], mine.motionRows ?? [], { refPreloader: ref.preloader, minePreloader: mine.preloader }).concat(compareBlocks(ref.scan, mine.scan)).concat(compareFacts(ref.facts, mine.facts, files.filter((x) => !x.b64 && /\.html?$/i.test(x.path)).map((x) => x.content).join(String.fromCharCode(10))));
  const rm = await measureMotion(refUrl); const mm = await withServedSite(files, (base, home) => measureMotion(`${base}/${home}`, { allowLocal: true }));
  console.log("\nAnimation, reference:", JSON.stringify(rm)); console.log("Animation, built:    ", JSON.stringify(mm));
  if (rm && mm) gaps.push(...compareMotion(rm, mm));
  console.log(`\nGaps (${gaps.length}):`);
  for (const g of gaps) console.log(`- [${g.severity}] ${g.what}: reference ${g.ref}; built ${g.mine}. Fix: ${g.fix}`);
  const lines = (f: string) => pick(f, /^- (vertical rails|\d+ thin vertical|horizontal hairlines|a repeating)|^- \w+: the reference has/);
  const rf = lines(ref.facts), mf = lines(mine.facts);
  console.log(`\nFrame lines and components on the reference (${rf.length}) vs on the build (${mf.length}):`);
  for (const l of rf) console.log("  ref:  " + l.slice(0, 200));
  for (const l of mf) console.log("  built:" + l.slice(0, 200));
  // side by side pictures: every frame of the reference next to the same frame of the build
  const n = Math.max(ref.shots.length, mine.shots.length); const img = (s?: { b64: string; label: string }) => s ? `<figure><img src="data:image/jpeg;base64,${s.b64}"><figcaption>${s.label}</figcaption></figure>` : "<figure></figure>";
  let html = `<!doctype html><meta charset=utf-8><title>Compare ${id}</title><style>body{font:14px system-ui;margin:16px}.row{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 16px}img{width:100%;border:1px solid #ccc}h2{margin:24px 0 8px}li{margin:4px 0}</style><h1>Reference (left) and build (right)</h1><ul>${gaps.map((g) => `<li><b>${g.severity}</b> ${g.what}: ${g.ref} / ${g.mine}</li>`).join("")}</ul>`;
  for (let i = 0; i < n; i++) html += `<div class=row>${img(ref.shots[i])}${img(mine.shots[i])}</div>`;
  mkdirSync("../reports", { recursive: true }); writeFileSync(`../reports/compare-${id}.html`, html); console.log(`
Side-by-side pictures: reports/compare-${id}.html`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
