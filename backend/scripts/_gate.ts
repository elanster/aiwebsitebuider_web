/* TEMPORARY: runs the quality gate (with its AI fix round) on an exported site folder: dir outDir */
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync, cpSync } from "fs";
import { join, relative, dirname } from "path";
import { qualityGate, gateReport } from "../src/lib/measured/qualitygate";
import { startUsageTally } from "../src/lib/ai";
(async () => {
  const [dir, out] = process.argv.slice(2); const files: Array<{ path: string; content?: string; b64?: string }> = [];
  const walk = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else { const rel = relative(dir, p).replace(/\\/g, "/");
    if (/\.(html|css|js|txt|xml|json)$/.test(n)) files.push({ path: rel, content: readFileSync(p, "utf8") }); else files.push({ path: rel, b64: readFileSync(p).toString("base64") }); } } };
  walk(dir); const tally = startUsageTally(); const t0 = Date.now();
  const g = await qualityGate(files, { clientName: "Ironworks Gym", templateWords: ["medspaglow", "framer"], facts: "", log: (m) => console.log("LOG", m) });
  console.log(gateReport(g).join("\n")); console.log("secs", Math.round((Date.now() - t0) / 1000), JSON.stringify(tally));
  cpSync(dir, out, { recursive: true }); for (const f of files) if (f.content !== undefined) { mkdirSync(dirname(join(out, f.path)), { recursive: true }); writeFileSync(join(out, f.path), f.content); }
})().catch((e) => { console.error(e); process.exit(1); });
