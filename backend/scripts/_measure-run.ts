/* TEMPORARY test runner: capture -> universal JSON -> export folder -> score. No AI, nothing saved to the database. */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { dirname, join } from "path";
import { captureReference } from "../src/lib/measured/capture";
import { buildSite } from "../src/lib/measured/ir";
import { exportSite } from "../src/lib/measured/exportsite";
import { scorePages } from "../src/lib/measured/score";
(async () => {
  const [url, capFile, outDir, serveUrl] = process.argv.slice(2);
  const cap = existsSync(capFile) ? JSON.parse(readFileSync(capFile, "utf8")) : await captureReference(url);
  if (!existsSync(capFile)) writeFileSync(capFile, JSON.stringify(cap));
  // tablet and phone: captured once and kept next to the desktop capture
  const responsive: Record<string, any> = {};
  for (const [label, w, h] of [["tablet", 900, 1100], ["phone", 390, 844]] as const) { const f = capFile.replace(/\.json$/, `-${label}.json`); responsive[label] = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : await captureReference(url, { width: w, height: h, hover: false }); writeFileSync(f, JSON.stringify(responsive[label])); }
  const site = buildSite(cap, { name: "Measured rebuild test", responsive });
  const ex = exportSite(site);
  for (const f of ex.files) { mkdirSync(dirname(join(outDir, f.path)), { recursive: true }); writeFileSync(join(outDir, f.path), f.content); }
  console.log("platform", site.project.sourcePlatform, cap.platform?.evidence, "| sections", site.sections.map((s) => s.type).join(","));
  console.log("tokens", JSON.stringify(site.tokens));
  console.log("files", ex.files.map((f) => `${f.path} ${Math.round(f.content.length / 1024)}KB`).join(", "), "| slots", ex.slots);
  for (const r of site.report) console.log(" -", r);
  if (serveUrl) for (const [label, w, h, ref] of [["desktop", 1440, 900, cap], ["tablet", 900, 1100, responsive.tablet], ["phone", 390, 844, responsive.phone]] as const) {
    const mine = await captureReference(serveUrl, { allowLocal: true, hover: false, width: w, height: h }); const sc = scorePages(ref, mine); console.log("SCORE", label, sc.score + "%", "height", sc.heightRef, "vs", sc.heightMine, "|", sc.sections.map((x) => x.score).join(" ")); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
