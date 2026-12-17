/* TEMPORARY runner for the motion + tag gap check (src/lib/measured/motiongap.ts): refUrl copyUrl outDir [width]
   The reference's result is kept in outDir (ref-<width>.json) and reused; the copy is measured every time. */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";
import { pageMotion, motionGaps, gapReport } from "../src/lib/measured/motiongap";
(async () => {
  const [ref, mine, out, w = "1440"] = process.argv.slice(2); mkdirSync(out, { recursive: true });
  const W = +w, H = W < 700 ? 844 : 900; const rf = join(out, `ref-${W}.json`);
  const r = existsSync(rf) ? JSON.parse(readFileSync(rf, "utf8")) : await pageMotion(ref, { width: W, height: H, log: console.log }); writeFileSync(rf, JSON.stringify(r));
  const m = await pageMotion(mine, { width: W, height: H, log: console.log }); writeFileSync(join(out, `mine-${W}.json`), JSON.stringify(m));
  const lines = gapReport(r, m, motionGaps(r, m, H)); writeFileSync(join(out, `gaps-${W}.txt`), lines.join("\n")); console.log(lines.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
