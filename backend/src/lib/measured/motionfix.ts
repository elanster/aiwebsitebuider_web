/* 17 Dec: the motion fixer. The motion check used to match the reference's parts to the copy's by their WORDS, so on a client's site (other words) it matched
   little, and it only reported. Here a part the reference animates is matched to the copy's part by PLACE: same kind of tag, same height on the page (scaled
   by the page heights), same left edge and width. A matched part that does not move in the copy gets the reference's kind of motion; a part found by place
   in the copy that the reference does not animate is left alone. The fix is one script and one style block appended to the site, found by the part's path
   in the page, and the caller measures again to see whether it worked. */
import type { MotionEl, PageMotion, Fx } from "./motiongap";

export type FixTarget = { path: string; fx: Fx; text: string };

const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

/** For each reference part with motion the copy lacks, the copy's part at the same place. Parts matched by key are checked first; the rest by place. */
export function positionTargets(ref: PageMotion, mine: PageMotion): { targets: FixTarget[]; unmatched: MotionEl[] } {
  const scale = ref.height > 0 && mine.height > 0 ? mine.height / ref.height : 1;
  const byKey = new Map(mine.els.map((e) => [e.key, e])); const used = new Set<MotionEl>();
  const targets: FixTarget[] = []; const unmatched: MotionEl[] = []; const seenPath = new Set<string>();
  const want: MotionEl[] = [];
  for (const r of ref.els) { if (r.y < 0 || !r.fx.length) continue; const m = byKey.get(r.key);
    if (m) { used.add(m); for (const f of r.fx) if (!m.fx.includes(f) && m.path && !seenPath.has(m.path + f)) { seenPath.add(m.path + f); targets.push({ path: m.path, fx: f, text: r.text }); } }
    else want.push(r); }
  const free = mine.els.filter((e) => !used.has(e) && e.path && e.y >= 0);
  for (const r of want) {
    let best: MotionEl | null = null, bd = 1e9;
    for (const m of free) { if (used.has(m) || m.tag !== r.tag) continue;
      const dy = Math.abs(m.y - r.y * scale); if (dy > 70) continue;
      if (r.x != null && m.x != null && !near(m.x, r.x, 60)) continue;
      if (r.w && m.w && (m.w / r.w < 0.6 || m.w / r.w > 1.6)) continue;
      if (dy < bd) { bd = dy; best = m; } }
    if (!best) { unmatched.push(r); continue; }
    used.add(best);
    for (const f of r.fx) if (!best.fx.includes(f) && !seenPath.has(best.path! + f)) { seenPath.add(best.path! + f); targets.push({ path: best.path!, fx: f, text: r.text }); }
  }
  return { targets, unmatched };
}

export const AUTO_CSS = `
/* motion fixer (17 Dec): parts that move on the reference and did not here */
[data-auto-in]{opacity:0;transform:translate3d(0,28px,0);transition:opacity .8s cubic-bezier(.22,1,.36,1),transform .8s cubic-bezier(.22,1,.36,1);transition-delay:var(--auto-d,0s)}
[data-auto-in].auto-in{opacity:1;transform:none}
[data-auto-sc]:not([data-auto-in]){transform:translate3d(0,var(--auto-y,0px),0);will-change:transform}
@media (prefers-reduced-motion:reduce){[data-auto-in]{opacity:1;transform:none;transition:none}}
`;

/** The script: finds each part by its path, marks it, and shows it when it comes on screen. Parts already on screen at load show at once, a little apart. */
export function autoScript(paths: string[], scrolls: string[] = []): string {
  return `
/* motion fixer: entrances for parts found by their place on the page */
(function () {
  var P = ${JSON.stringify(paths)}, SC = ${JSON.stringify(scrolls)}; if (!("IntersectionObserver" in window)) return;
  var find = function (p) { var n = document.body; p.split(">").forEach(function (i) { n = n && n.children[+i]; }); return n && n !== document.body ? n : null; };
  // scroll-linked parts: a gentle drift while the part crosses the screen (the reference moves them with the scroll)
  var drift = SC.map(find).filter(function (n) { return n && !n.hasAttribute("data-mo") && !n.hasAttribute("data-scrub"); });
  if (drift.length && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) { var tick = false; var upd = function () { tick = false; var vh = innerHeight; drift.forEach(function (n) { var r = n.getBoundingClientRect(); if (r.bottom < -50 || r.top > vh + 50) return; var p = (r.top + r.height / 2 - vh / 2) / vh; n.style.setProperty("--auto-y", (p * -24).toFixed(1) + "px"); n.setAttribute("data-auto-sc", ""); }); };
    addEventListener("scroll", function () { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true }); addEventListener("load", upd); upd(); }
  if (!P.length) return;
  var go = function () {
    var els = []; P.forEach(function (p) { var n = find(p); if (n && !n.hasAttribute("data-enter") && !n.hasAttribute("data-appear")) els.push(n); });
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("auto-in"); io.unobserve(e.target); } }); }, { threshold: 0.12 });
    els.forEach(function (el, i) { el.setAttribute("data-auto-in", ""); el.style.setProperty("--auto-d", (i % 4) * 0.08 + "s"); io.observe(el); });
    // 18 Dec (Ledgerly, "hidden text" at phone width): the entrance starts 28px lower, and a part in the LAST row of a box that clips its content (overflow clip) is pushed out of that box,
    // so the observer sees none of it and the part never comes in (bank names HSBC / Ally stayed invisible). The same parts are also shown by the scroll: when the place the part
    // would have WITHOUT its 28px offset is on screen
    var left = els.filter(function (el) { return !el.classList.contains("auto-in"); }), q = 0;
    var sweep = function () { q = 0; var vh = innerHeight; left = left.filter(function (el) { if (el.classList.contains("auto-in")) return false; var r = el.getBoundingClientRect(); if (!r.width && !r.height) return true;
      if (r.bottom - 28 > 0 && r.top - 28 < vh * 0.88) { el.classList.add("auto-in"); io.unobserve(el); return false; } return true; }); };
    var more = function () { if (!q && left.length) q = requestAnimationFrame(sweep); };
    addEventListener("scroll", more, { passive: true }); addEventListener("resize", more); more();
  };
  if (document.readyState === "complete") setTimeout(go, 60); else window.addEventListener("load", function () { setTimeout(go, 60); });
})();
`;
}

type F = { path: string; content?: string; b64?: string | boolean };

/** Appends the fix to the site's files (the style sheet once, the script rebuilt each round). Returns how many parts it covers. */
export function applyMotionFix(files: F[], paths: string[], scrolls: string[] = []): number {
  const css = files.find((f) => f.path === "css/style.css"); const js = files.find((f) => f.path === "js/script.js");
  if (!css || !js || css.content === undefined || js.content === undefined) return 0;
  if (!css.content.includes("data-auto-in")) css.content += AUTO_CSS;
  const mark = "\n/* motion fixer: entrances"; const at = js.content.indexOf(mark); let old: string[] = [], oldSc: string[] = [];
  if (at >= 0) { const m = /var P = (\[[^\]]*\]), SC = (\[[^\]]*\]);/.exec(js.content.slice(at)); if (m) { old = JSON.parse(m[1]) as string[]; oldSc = JSON.parse(m[2]) as string[]; } js.content = js.content.slice(0, at) + "\n"; }
  const all = [...new Set([...old, ...paths])];
  const allSc = [...new Set([...oldSc, ...scrolls])];
  js.content += autoScript(all, allSc);
  return all.length + allSc.length;
}
