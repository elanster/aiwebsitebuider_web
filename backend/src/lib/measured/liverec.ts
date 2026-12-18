/* LIVE MOTION RECORDING (16 Dec, Dentelle): many builder effects are not in the first HTML at all. Framer's script hides a part and brings it in only after
   the page has loaded (the footer, the testimonials, a closing call to action: their first HTML says transform:none), and it moves parts WITH the scroll
   (a heading that shrinks away, a title that blurs while cards pass over it, stacked cards). The capture read only the first HTML, so the copy had none of it:
   the footer just sat there and "Stories by Patient" stayed stuck at its start place, half size, on top of the cards.
   This records what the LIVE page does and replays it with our own small script:
   1. the page is opened at desktop and phone width; every element's own opacity, transform and blur is read before anything scrolls
   2. scrolled down once: a part whose look changes from that start look to a settled look is an ENTRANCE (start, end, rough delay and duration)
   3. scrolled down again: a part whose look keeps changing with the scroll is SCROLL-LINKED; its look is kept per place of its section on the screen
      (a part that also changes while nothing scrolls is a carousel or a loop and is left to its own code)
   4. each recorded part is found in the copy's HTML by its classes and its first text or picture, and marked data-mo="<id>"
   Plain CSS-sticky parts need nothing (the CSS is copied). No AI. */
import { mkdtemp, mkdir, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { parseDocument } from "htmlparser2";
import { openBrowser } from "../rendercheck";

/** [opacity, transform, filter] as the browser computes them */
type Look = [number, string, string, (number[] | null)?];
/** one recorded part: what finds it in the copy, and what it does */
type Rec = { tag: string; cls: string[]; leaf: string; e?: [Look, Look, number, number]; s?: Array<[number, Look]> };
/** per motion id: desktop (d) and phone (m) records */
export type LiveMotion = Record<string, { d?: Omit<Rec, "tag" | "cls" | "leaf">; m?: Omit<Rec, "tag" | "cls" | "leaf"> }>;

/* in the page: the elements, their look, the section each belongs to, and the key that finds it again */
const SETUP = String.raw`(function () {
  var norm = function (t) { return (t || "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 40); };
  var pic = function (s) { s = (s || "").split("?")[0].split("/").pop() || ""; return s.replace(/\.[a-z0-9]+$/i, "").replace(/[^A-Za-z0-9]/g, "").slice(0, 14); };
  var own = function (e) { var t = ""; for (var c = e.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) t += c.data; return norm(t); };
  var leafOf = function (e) { var w = document.createTreeWalker(e, NodeFilter.SHOW_ELEMENT), n = e;
    while (n) { if (n.tagName === "IMG") return "i:" + pic(n.getAttribute("src") || n.currentSrc); var t = own(n); if (t.length >= 2 && /[a-z0-9]/.test(t)) return "t:" + t; n = w.nextNode(); } return ""; };
  var docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
  var anchorOf = function (e) { var best = null; for (var p = e.parentElement; p && p !== document.body; p = p.parentElement) { var h = p.getBoundingClientRect().height; if (h < 1) continue; if (h < 0.9 * docH) best = p; else break; } return best || e.parentElement || document.body; };   // a wrapper with no box (display: contents) always reads 0: skipped
  var list = [].filter.call(document.body.querySelectorAll("*"), function (e) { return !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|LINK|META|BR)$/.test(e.tagName) && !(e.parentElement && e.parentElement.closest("svg")); });
  window.__lr = list.map(function (e) { return { e: e, a: anchorOf(e) }; });
  window.__lrKey = function (i) { var e = window.__lr[i].e; return { tag: e.tagName.toLowerCase(), cls: [].slice.call(e.classList), leaf: leafOf(e) }; };
  return list.length;
})()`;
const LOOKS = String.raw`(function () { return JSON.stringify(window.__lr.map(function (x) { var c = getComputedStyle(x.e); var f = c.filter; var bi = c.backgroundImage; return [Math.round(parseFloat(c.opacity) * 1000) / 1000, c.transform, f === "none" ? "none" : (f.match(/blur\([^)]*\)/) || ["none"])[0], bi.indexOf("gradient") >= 0 ? (bi.match(/-?[\d.]+%/g) || []).map(function (p) { return Math.round(parseFloat(p) * 10) / 10; }) : null]; })); })()`;
const ANCHORS = String.raw`(function () { return JSON.stringify(window.__lr.map(function (x) { var r = x.e.getBoundingClientRect(); return [Math.round(x.a.getBoundingClientRect().top), r.bottom > -200 && r.top < innerHeight + 200 ? 1 : 0]; })); })()`;

const num = (t: string) => { if (!t || t === "none") return [1, 0, 0, 1, 0, 0]; const m = t.match(/matrix(3d)?\(([^)]*)\)/); if (!m) return [1, 0, 0, 1, 0, 0]; const v = m[2].split(",").map(Number); return m[1] ? [v[0], v[1], v[4], v[5], v[12], v[13], v[14]] : v; };
const blurOf = (f: string) => +(f.match(/blur\(([\d.]+)px\)/)?.[1] ?? 0);
/** how far two looks are apart: opacity, moved pixels, scale change, blur */
function apart(a: Look, b: Look): number {
  const x = num(a[1]), y = num(b[1]);
  return Math.max(bgApart(a, b) * 0.5, Math.abs(a[0] - b[0]) * 20, Math.hypot((x[4] ?? 0) - (y[4] ?? 0), (x[5] ?? 0) - (y[5] ?? 0)) / 2, Math.abs(x[0] - y[0]) * 40, Math.abs(x[3] - y[3]) * 40, Math.abs(x[1] - y[1]) * 40, Math.abs(blurOf(a[2]) - blurOf(b[2])));
}
/** 16 Dec (Accretion): the footer's big faint name and the glow behind the integrations logo are uncovered by moving a GRADIENT's colour stops
 *  (103% -> 0%), not by opacity or movement, so they were never recorded and stayed covered in the copy. The stops' positions (in %) are compared */
function bgApart(a: Look, b: Look): number { const p = a[3], q = b[3]; if (!p || !q || p.length !== q.length) return 0; let d = 0; for (let i = 0; i < p.length; i++) d = Math.max(d, Math.abs(p[i] - q[i])); return d; }
/** a look that hides or moves a part (an entrance starts from one) */
const offLook = (l: Look) => apart(l, [1, "none", "none"]) > 1;

async function recordAt(url: string, width: number, log: (m: string) => void): Promise<Rec[]> {
  const H = width < 700 ? 844 : 900;
  const dir = await mkdtemp(join(tmpdir(), "elanstercms-liverec-")); await mkdir(join(dir, "p"), { recursive: true });
  const b = await openBrowser(join(dir, "p"), true); if (!b) return [];
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  try {
    const { cdp, sessionId } = b;
    const ev = async <T,>(expression: string): Promise<T> => ((await cdp.send("Runtime.evaluate", { expression, returnByValue: true }, sessionId)) as { result?: { value?: T } }).result?.value as T;
    await cdp.send("Emulation.setDeviceMetricsOverride", { width, height: H, deviceScaleFactor: 1, mobile: width < 700 }, sessionId);
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] }, sessionId).catch(() => {});
    const loaded = new Promise<void>((r) => { const off = cdp.on("Page.loadEventFired", () => { off(); r(); }); setTimeout(() => { off(); r(); }, 25_000); });
    await cdp.send("Page.navigate", { url }, sessionId); await loaded; await wait(3000);
    const n = await ev<number>(SETUP); if (!n) return [];
    const looks = async () => JSON.parse(await ev<string>(LOOKS)) as Look[];
    const scroll = (y: number) => ev(`window.scrollTo({ top: ${y}, behavior: "instant" })`);
    const total = await ev<number>("Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)");
    // 1. the start look of every part, nothing scrolled yet
    const s0 = await looks();
    // 2. first pass down: entrances fire; the step where a part first changes is sampled three times (delay and duration)
    const first: Array<Array<[number, Look]> | undefined> = []; const STEP1 = Math.round(H * 0.6);
    for (let y = STEP1; y < total + STEP1; y += STEP1) {
      await scroll(y); const t0 = Date.now(); const seq: Array<[number, Look[]]> = [];
      for (const at of [80, 300, 650]) { await wait(Math.max(0, at - (Date.now() - t0))); seq.push([at, await looks()]); }
      s0.forEach((l, i) => { if (first[i] || apart(l, seq[2][1][i]) <= 1) return; first[i] = seq.map(([t, L]) => [t, L[i]] as [number, Look]); });
    }
    await wait(1500); const end = await looks();
    // 3. second pass down: the look per place of the part's section; at every 6th stop a later look too (a part that changes while nothing scrolls is not scroll-linked)
    const track: Array<Array<[number, Look]>> = s0.map(() => []); const busy = new Set<number>(); const STEP2 = Math.round(H * 0.45);
    await scroll(0); await wait(1200);
    const taken: Array<{ y: number; L: Look[]; A: Array<[number, number]> }> = [];
    for (let y = 0, k = 0; y <= total; y += STEP2, k++) {
      // 16 Dec (Accretion testimonials): Framer EASES scroll-linked parts, they keep sliding ~1-2 s after the scroll stops; read at 420 ms they looked
      // "busy while standing still" and were thrown away as loops (desktop kept 2 of 42). The look is read once settled
      await scroll(y); await wait(1500); const L = await looks(); const A = JSON.parse(await ev<string>(ANCHORS)) as Array<[number, number]>;
      taken.push({ y, L, A });
      if (k % 6 === 3) { await wait(1300); const L2 = await looks(); L2.forEach((l, i) => { if (A[i][1] && apart(l, L[i]) > 1.5) busy.add(i); }); }
    }
    // 18 Dec (GreenKeeper, process cards): a stack of sticky cards that each fade in and out over ~1200 px was read every 405 px, so the stops fell beside the peaks
    // (the cards' best look was 0.85 / 0.75 / 0.65 instead of 1) and the copy showed ghosts. Where two neighbouring stops differ a lot, the middle is read too (twice
    // over: 405 -> 202 -> 101 px), at most 36 extra stops
    let extra = 0;
    for (let round = 0; round < 2 && extra < 36; round++) {
      taken.sort((a, b) => a.y - b.y); const add: number[] = [];
      for (let j = 0; j + 1 < taken.length; j++) {
        const a = taken[j], b = taken[j + 1]; if (b.y - a.y < 80) continue;
        let big = false; for (let i = 0; i < a.L.length && !big; i++) if (a.A[i][1] && b.A[i][1] && apart(a.L[i], b.L[i]) > 6) big = true;
        if (big) add.push(Math.round((a.y + b.y) / 2));
      }
      for (const y of add) { if (extra >= 36) break; extra++; await scroll(y); await wait(1500); taken.push({ y, L: await looks(), A: JSON.parse(await ev<string>(ANCHORS)) as Array<[number, number]> }); }
      if (!add.length) break;
    }
    taken.sort((a, b) => a.y - b.y);
    taken.forEach(({ L, A }) => L.forEach((l, i) => { if (A[i][1]) track[i].push([A[i][0], l]); }));
    log(`live motion ${width}px: ${Math.round(total)}px page read${extra ? `, ${extra} extra stops` : ""}`);
    const out: Rec[] = [];
    for (let i = 0; i < s0.length; i++) {
      if (busy.has(i)) continue;
      const tr = track[i]; let s: Rec["s"];
      // scroll-linked: its look changes on the way down although nothing changes it while the page stands still (a part that moves with the scroll,
      // or one that switches at a place: the Dentelle heading that blurs while the cards pass over it went from sharp to blurred in one step)
      const distinct = tr.filter((x, j) => j === 0 || apart(x[1], tr[j - 1][1]) > 1);
      if (distinct.length >= 2 && Math.max(...tr.map((x) => apart(x[1], tr[0][1]))) > 3) {
        // only the turning points are kept: a look that lies on the line between its neighbours goes
        s = tr.filter((x, j) => j === 0 || j === tr.length - 1 || apart(x[1], tr[j - 1][1]) > 0.5 || apart(x[1], tr[j + 1][1]) > 0.5);
      }
      let e: Rec["e"];
      const f = first[i];
      if (!s && f && (offLook(s0[i]) || bgApart(s0[i], end[i]) > 2) && apart(s0[i], end[i]) > 1) {
        const span = apart(s0[i], end[i]) || 1; const p = (l: Look) => 1 - apart(l, end[i]) / span;
        const [a, m, z] = f.map((x) => p(x[1]));
        const delay = a < 0.05 && m < 0.05 ? 350 : a < 0.05 ? 120 : 0, dur = m >= 0.9 ? 350 : z >= 0.9 ? 600 : 900;
        e = [s0[i], end[i], dur, delay];
      }
      if (!s && !e) continue;
      const key = JSON.parse(await ev<string>(`JSON.stringify(window.__lrKey(${i}))`)) as Pick<Rec, "tag" | "cls" | "leaf">;
      out.push({ ...key, ...(e ? { e } : {}), ...(s ? { s } : {}) });
    }
    log(`live motion ${width}px: ${out.filter((r) => r.e).length} entrances, ${out.filter((r) => r.s).length} scroll-linked parts`);
    return out;
  } finally { await b.close(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

/** Records the live page at desktop and phone width (both at once, each in its own browser). */
export async function recordLive(url: string, log: (m: string) => void = () => {}): Promise<{ d: Rec[]; m: Rec[] }> {
  const [d, m] = await Promise.all([recordAt(url, 1440, log).catch(() => []), recordAt(url, 390, log).catch(() => [])]);
  return { d, m };
}

type N = { type: string; name?: string; data?: string; attribs?: Record<string, string>; parent: N | null; children?: N[]; startIndex: number | null; endIndex: number | null };
/** Marks each recorded part in the captured HTML (data-mo="<id>") and returns the motion table. Parts the flow already animates
 *  (data-enter, data-appear: the builder's own entrance data) keep that. */
export function tagLive(html: string, rec: { d: Rec[]; m: Rec[] }, o: { rename: Record<string, string>; slots: Array<{ id: string; ref: string }> }): { html: string; motion: LiveMotion; marked: number } {
  const ref = new Map(o.slots.map((x) => [x.id, x.ref]));
  const norm = (t: string) => t.replace(/\{\{(t\d+)\}\}/g, (_, id) => ref.get(id) ?? "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 40);
  const pic = (s: string) => ((s.split("?")[0].split("/").pop() ?? "").replace(/\.[a-z0-9]+$/i, "").replace(/[^A-Za-z0-9]/g, "")).slice(0, 14);
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true }) as unknown as N;
  const own = (n: N) => norm((n.children ?? []).filter((c) => c.type === "text").map((c) => c.data ?? "").join(""));
  const leaf = (n: N): string => { if (n.name === "img") return "i:" + pic(n.attribs?.src ?? ""); const t = own(n); if (t.length >= 2 && /[a-z0-9]/.test(t)) return "t:" + t;
    for (const c of n.children ?? []) if (c.type === "tag") { const l = leaf(c); if (l) return l; } return ""; };
  const els: N[] = []; const walk = (n: N) => { if (n.type === "tag" && n.name !== "svg") els.push(n); if (n.name === "svg") { els.push(n); return; } for (const c of n.children ?? []) walk(c); }; walk(doc);
  const index = new Map<string, N[]>(); const leafOf = new Map<N, string>();
  for (const n of els) { const l = leaf(n); leafOf.set(n, l); const k = n.name + "|" + l; const a = index.get(k); if (a) a.push(n); else index.set(k, [n]); }
  const motion: LiveMotion = {}; const ids = new Map<N, string>(); const sig = new Map<string, string>(); let next = 0; const strip = new Set<N>();
  for (const band of ["d", "m"] as const) for (const r of rec[band]) {
    const cls = r.cls.map((c) => o.rename[c] ?? (/^framer-/.test(c) ? "" : c)).filter(Boolean); if (!cls.length) continue;
    const hits = (index.get(r.tag + "|" + r.leaf) ?? []).filter((n) => { const have = new Set((n.attribs?.class ?? "").split(/\s+/)); return cls.every((c) => have.has(c)); });
    for (const n of hits) {
      // 16 Dec (Ledgerly rebuild): the testimonial columns had a plain entrance (data-enter) AND moved with the scroll; the entrance won and the
      // copy's columns stood still (desktop scroll motion 3 of 42). A part that moves with the scroll takes the recorded motion; its plain entrance goes
      if (n.attribs?.["data-enter"] !== undefined || n.attribs?.["data-appear"] !== undefined) { if (!r.s) continue; strip.add(n); }
      // 16 Dec (Ledgerly rebuild): tabs that move on by themselves changed while the page was recorded; parts of a tab title row or a tab panel follow
      // the tab script, never a recorded motion (the open tab's description was hidden as an "entrance")
      { let inTab = false; for (let q: N | null | undefined = n; q && !inTab; q = q.parent) if (q.attribs && (q.attribs["data-tabbtn"] !== undefined || q.attribs["data-tabf"] !== undefined || q.attribs["data-tabg"] !== undefined)) inTab = true; if (inTab) continue; }
      let id = ids.get(n); if (!id) { const k = r.tag + "|" + r.leaf + "|" + cls.join("."); id = sig.get(k) ?? "m" + ++next; sig.set(k, id); ids.set(n, id); }
      (motion[id] ??= {})[band] ??= { ...(r.e ? { e: r.e } : {}), ...(r.s ? { s: r.s } : {}) };
    }
  }
  // the marks, written from the end of the page back so the places stay right
  const marks = [...ids.entries()].map(([n, id]) => { const hide = Object.values(motion[id] ?? {}).some((v) => v?.e && !v.s && v.e[0][0] < 0.5);
    return [n.startIndex! + 1 + (n.name ?? "").length, ` data-mo="${id}"${hide ? " data-mo-h" : ""}`, n] as [number, string, N]; }).sort((a, b) => b[0] - a[0]);
  let out = html; for (const [at, t, n] of marks) { let rest = out.slice(at);
    // its plain entrance taken off (only inside its own start tag)
    if (strip.has(n)) { const end = rest.indexOf(">"); const head = rest.slice(0, end); const en = /\sdata-enter="([^"]*)"/.exec(head)?.[1];
      rest = head.replace(/\sdata-(enter|appear)="[^"]*"/g, "") + (en !== undefined ? ` data-mo-enter="${en}"` : "") + rest.slice(end); }
    out = out.slice(0, at) + t + rest; }
  // 16 Dec (Ledgerly rebuild): the testimonial column that now follows the scroll lost its fade-in, so its cards no longer came in (motion check: 9 lost
  // entrances). Its children take over the column's entrance; the column itself keeps only the scroll motion
  if (out.includes("data-mo-enter=")) { const d2 = parseDocument(out, { withStartIndices: true }) as unknown as N; const adds: Array<[number, string]> = [];
    const visit = (x: N) => { const en = x.attribs?.["data-mo-enter"]; if (en !== undefined) for (const c of x.children ?? []) if (c.type === "tag" && c.attribs && c.attribs["data-enter"] === undefined && c.attribs["data-mo"] === undefined) adds.push([c.startIndex! + 1 + (c.name ?? "").length, ` data-enter="${en}"`]);
      for (const c of x.children ?? []) visit(c); };
    visit(d2); adds.sort((p, q) => q[0] - p[0]); for (const [at, t] of adds) out = out.slice(0, at) + t + out.slice(at);
    out = out.replace(/\sdata-mo-enter="[^"]*"/g, ""); }
  return { html: out, motion, marked: marks.length };
}

/** The page's script for the recorded motion: entrances play when the part comes on screen; scroll-linked parts follow their section's place.
 *  Desktop records from 810 px up, phone records below. Reduced motion: nothing moves. */
export function liveScript(motion: LiveMotion): string {
  if (!Object.keys(motion).length) return "";
  return `/* Recorded motion (entrances the builder's script added, and parts that move with the scroll) */
(function () {
  var M = ${JSON.stringify(motion)};
  var els = [].slice.call(document.querySelectorAll("[data-mo]"));
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm || !els.length) { els.forEach(function (e) { e.setAttribute("data-mo-done", ""); }); return; }
  var band = innerWidth >= 810 ? "d" : "m";
  function mx(t) { if (!t || t === "none") return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; var m = t.match(/matrix(3d)?\\(([^)]*)\\)/); if (!m) return mx("none"); var v = m[2].split(",").map(Number);
    return m[1] ? v : [v[0], v[1], 0, 0, v[2], v[3], 0, 0, 0, 0, 1, 0, v[4], v[5], 0, 1]; }
  function look(l) { return { opacity: String(l[0]), transform: l[1] === "none" ? "none" : l[1], filter: l[2] === "none" ? "none" : l[2] }; }
  // gradient stops: only their places (%) are recorded; the copy's own gradient (in the client's colours) gets them, when it has as many stops
  function stops(e, p) { if (!p || !p.length) return; var b = e.__bi || (e.__bi = getComputedStyle(e).backgroundImage); var n = (b.match(/-?[\\d.]+%/g) || []).length; if (n !== p.length) return; var i = 0;
    e.style.backgroundImage = b.replace(/-?[\\d.]+%/g, function () { return (+p[i++].toFixed(2)) + "%"; }); }
  function mixP(p, q, f) { return p && q && p.length === q.length ? p.map(function (v, j) { return v + (q[j] - v) * f; }) : (f < 0.5 ? p : q); }
  var docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
  function anchorOf(e) { var best = null; for (var p = e.parentElement; p && p !== document.body; p = p.parentElement) { var h = p.getBoundingClientRect().height; if (h < 1) continue; if (h < 0.9 * docH) best = p; else break; } return best || e.parentElement || document.body; }
  var linked = [], io = "IntersectionObserver" in window ? new IntersectionObserver(function (list) {
    list.forEach(function (x) { if (!x.isIntersecting) return; io.unobserve(x.target); var a = x.target.__mo; if (a) a.play(); });
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.01 }) : null;
  els.forEach(function (e) {
    var r = (M[e.getAttribute("data-mo")] || {})[band]; e.setAttribute("data-mo-done", ""); if (!r) return;
    if (r.s) { linked.push({ e: e, k: r.s.map(function (x) { return [x[0], x[1][0], mx(x[1][1]), parseFloat((x[1][2].match(/[\\d.]+/) || [0])[0]), x[1][3] || null]; }) }); return; }
    if (r.e && e.animate && io) { var a = e.animate([look(r.e[0]), look(r.e[1])], { duration: r.e[2], delay: r.e[3], easing: "cubic-bezier(.22,1,.36,1)", fill: "both" }); a.pause();
      var p0 = r.e[0][3], p1 = r.e[1][3];
      if (p0 && p1) { stops(e, p0); e.__mo = { play: function () { a.play(); var t0 = performance.now() + r.e[3]; (function step(now) { var f = Math.max(0, Math.min(1, (now - t0) / r.e[2])); stops(e, mixP(p0, p1, 1 - Math.pow(1 - f, 3))); if (f < 1) requestAnimationFrame(step); })(t0); } }; }
      else e.__mo = a; io.observe(e); }
  });
  if (!linked.length) return;
  docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
  linked.forEach(function (x) { x.a = anchorOf(x.e); });
  var ticking = false;
  function draw() {
    ticking = false;
    linked.forEach(function (x) { var t = x.a.getBoundingClientRect().top, k = x.k, i = 0;
      // the section's place on the screen picks the two nearest recorded looks (recorded from top to bottom: the place gets smaller)
      if (t >= k[0][0]) i = -1; else if (t <= k[k.length - 1][0]) i = -2; else while (i < k.length - 2 && t < k[i + 1][0]) i++;
      var A = i === -1 ? k[0] : i === -2 ? k[k.length - 1] : k[i], B = i < 0 ? A : k[i + 1], f = B === A || B[0] === A[0] ? 0 : (A[0] - t) / (A[0] - B[0]);
      var m = A[2].map(function (v, j) { return v + (B[2][j] - v) * f; }), o = A[1] + (B[1] - A[1]) * f, bl = A[3] + (B[3] - A[3]) * f;
      x.e.style.transform = "matrix3d(" + m.map(function (v) { return +v.toFixed(4); }).join(",") + ")"; x.e.style.opacity = o.toFixed(3); x.e.style.filter = bl > 0.05 ? "blur(" + bl.toFixed(1) + "px)" : "";
      if (A[4] && B[4]) stops(x.e, mixP(A[4], B[4], f));
    });
  }
  addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
  addEventListener("resize", function () { docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight); linked.forEach(function (x) { x.a = anchorOf(x.e); }); draw(); });
  addEventListener("load", draw); draw();
})();
`;
}
