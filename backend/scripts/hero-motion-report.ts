// Banner (hero) motion study: what the templates in data/motion-survey.json do in their first screen when the page opens.
// Reads only the survey's own measurements (no template files). Run: npx tsx scripts/hero-motion-report.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
type Anim = { src: string; target: string; duration: number; delay: number; easing: string; iterations: number; phase: string; count: number; from: string; to: string; props: string[] };
type Row = { slug: string; name: string; platform: string; groups: string[]; error?: string; capture?: { anims: Anim[]; libs: string[] } | null; probe?: Record<string, number | string | boolean>; mut?: Record<string, { load: number; pointer: number; idle: number }> };
const rows = (Object.values(JSON.parse(readFileSync(join(process.cwd(), "data", "motion-survey.json"), "utf8"))) as Row[]).filter((r) => !r.error && r.capture);
const pct = (n: number, d: number) => `${d ? Math.round((100 * n) / d) : 0}%`;
const kind = (a: Anim) => {   // what the opening animation does, in plain words
  const f = `${a.from} ${a.to}`;
  const k: string[] = [];
  if (/blur/.test(f)) k.push("blur-in"); if (/translate|matrix/.test(f) && /opacity/.test(a.props.join())) k.push("rise/slide + fade"); else if (/translate|matrix/.test(f)) k.push("slide");
  if (/scale/.test(f)) k.push("zoom"); if (/rotate/.test(f)) k.push("turn"); if (/clip|inset/.test(f)) k.push("wipe/reveal mask"); if (!k.length && a.props.includes("opacity")) k.push("fade only");
  return k.join(" + ") || a.props.join("+");
};
const group = (r: Row) => { const g = r.groups.join(" ").toLowerCase(); return /saas|software|startup|app|tech|ai\b|dashboard/.test(g) ? "SaaS / app / dashboard" : /agency|portfolio|studio|design/.test(g) ? "Agency / portfolio" : /shop|store|commerce|fashion/.test(g) ? "Shop" : /business|consult|finance|law/.test(g) ? "Business / consulting" : "Other"; };
for (const plat of ["framer", "webflow", "themeforest", "all"]) {
  const rs = rows.filter((r) => plat === "all" || r.platform === plat); if (!rs.length) continue;
  console.log(`\n=== ${plat}: ${rs.length} templates, BANNER (first screen, while the page opens) ===`);
  const kinds = new Map<string, number>(); const durs: number[] = []; const staggers: number[] = []; const eases = new Map<string, number>();
  let withLoad = 0;
  for (const r of rs) {
    const load = r.capture!.anims.filter((a) => a.phase === "load" && a.iterations === 1 && a.duration >= 150 && !/spinner|editorbar/.test(a.target));
    if (load.length) withLoad++;
    const seen = new Set<string>(); for (const a of load) { const k = kind(a); if (!seen.has(k)) { seen.add(k); kinds.set(k, (kinds.get(k) ?? 0) + 1); } durs.push(a.duration); if (a.delay > 0) staggers.push(a.delay); const e = /cubic-bezier\(0\.(1|2)/.test(a.easing) ? "fast-out slow-end (ease-out curve)" : /linear\(/.test(a.easing) ? "spring" : a.easing.slice(0, 24); eases.set(e, (eases.get(e) ?? 0) + 1); }
  }
  const med = (a: number[]) => (a.length ? a.sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
  console.log(`opening animation in the banner: ${pct(withLoad, rs.length)} | typical length ${med(durs)} ms | typical delay between items ${med(staggers)} ms (items come in one after another)`);
  console.log(`what moves: ${[...kinds].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} ${pct(n, rs.length)}`).join(", ")}`);
  console.log(`easing: ${[...eases].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} (${n})`).join(", ")}`);
  const has = (k: string) => pct(rs.filter((r) => !!r.probe?.[k] && r.probe[k] !== 0).length, rs.length);
  console.log(`banner media: video ${has("videoAuto")}, canvas/WebGL ${has("canvas")}, 3D tilt ${has("persp3d")}, masks ${has("mask")}, big text ${has("bigText")}, gradient text ${has("gradText")}, split letters ${has("singleChars")}, preloader ${has("preloader")}`);
  console.log(`banner follows the mouse: ${pct(rs.filter((r) => Object.values(r.mut ?? {}).some((m) => m.pointer > 0)).length, rs.length)} | loops while idle (floating, turning): ${pct(rs.filter((r) => Object.values(r.mut ?? {}).some((m) => m.idle > 0)).length, rs.length)}`);
  if (plat === "all") for (const g of ["SaaS / app / dashboard", "Agency / portfolio", "Business / consulting", "Shop", "Other"]) {
    const gs = rs.filter((r) => group(r) === g); if (!gs.length) continue;
    const top = new Map<string, number>(); for (const r of gs) for (const k of new Set(r.capture!.anims.filter((a) => a.phase === "load" && a.iterations === 1 && a.duration >= 150).map(kind))) top.set(k, (top.get(k) ?? 0) + 1);
    console.log(`  ${g} (${gs.length}): ${[...top].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} ${pct(n, gs.length)}`).join(", ")}`);
  }
}
