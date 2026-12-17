/* CLEAN CSS REBUILD, motion of live demos (a dashboard that types and ticks, cards whose rows fade in one by one). Those parts are small components moved by
   the builder's own script, which is machine code and is not copied. Instead their changes are RECORDED in a real browser and REPLAYED by a short readable script:
   - record: the page is opened in a very tall window (every demo is on screen and plays at once) and for a while every change their script makes is written down
     with its time: a class put on or taken off, a style, a text, a row added or removed. Each change is tied to its demo (the outermost element with the demo's own
     class names, such as "agw") and to the element's place inside it.
   - replay (motion script, see demoScript): when a demo comes on screen its first state is kept, the changes are made again at the same times, and after the last
     one it starts over from the first state. The demo's own CSS (copied with the page) does the fades and slides, so it moves the way the reference does.
   Texts typed by a demo are the reference's words: they are listed so the client's words can take their place (see demoTexts). */
import { mkdtemp, mkdir, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { openBrowser } from "../rendercheck";

/** one change: time (ms from the demo's start), path from the demo root (child indexes), what changed and its new value */
export type DemoEvent = [t: number, path: number[], kind: "class" | "style" | "text" | "html", value: string];
export type DemoTrack = { /** the screen width it was recorded at (the replay uses the tracks of the matching width range) */ w?: number; /** the demo root's own class names (its selector) */ cls: string; /** which root with these class names, in page order */ nth: number; events: DemoEvent[]; ms: number };

/** in-page recorder (installed before the page's own scripts): a demo root is the outermost element whose class names are its own (not the builder's) */
const RECORDER = String.raw`(() => {
  const BUILDER = /^(framer-|ssr-|hidden-|__framer|svgContainer)/;
  const own = (e) => e && e.nodeType === 1 && [...e.classList].some((c) => !BUILDER.test(c));
  const rootOf = (e) => { let r = null; for (let n = e; n && n !== document.body; n = n.parentElement) if (own(n)) r = n; return r; };
  const sig = (r) => [...r.classList].filter((c) => !BUILDER.test(c)).sort().join(".");
  const pathOf = (root, e) => { const p = []; for (let n = e; n && n !== root; n = n.parentElement) { if (!n.parentElement) return null; p.unshift([...n.parentElement.children].indexOf(n)); } return p; };
  window.__demo = { t0: 0, ev: [], last: new Map() };
  const start = () => {
    window.__demo.t0 = performance.now();
    new MutationObserver((list) => {
      const t = Math.round(performance.now() - window.__demo.t0);
      for (const m of list) {
        const target = m.type === "characterData" ? m.target.parentElement : m.target; if (!target) continue;
        const root = rootOf(target); if (!root) continue;
        const s = sig(root); const nth = [...document.querySelectorAll("." + CSS.escape(s.split(".")[0]))].indexOf(root);
        const path = pathOf(root, target); if (!path) continue;
        let kind, value;
        if (m.type === "attributes" && m.attributeName === "class") { kind = "class"; value = target.getAttribute("class") || ""; }
        else if (m.type === "attributes" && m.attributeName === "style") { kind = "style"; value = target.getAttribute("style") || ""; }
        else if (m.type === "characterData") { kind = "text"; value = target.textContent; }
        else if (m.type === "childList") { kind = "html"; value = target.innerHTML; if (value.length > 20000) continue; }
        else continue;
        // a style that changes every frame is kept at most every 80 ms per element
        const key = s + "#" + nth + "/" + path.join(".") + ":" + kind; const prev = window.__demo.last.get(key);
        if (kind === "style" && prev && t - prev.t < 80) { prev.ev[4] = value; continue; }
        const ev = [s, nth, t, path, kind, value]; window.__demo.ev.push(ev); window.__demo.last.set(key, { t, ev });
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style"], characterData: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0)); else setTimeout(start, 0);
})()`;

/** Opens the page in a very tall window and records its demos for `ms` (default 20 s). Builder-wide changes (whole sections swapped when the script starts) are left out:
   only changes inside a demo root are kept, and the first second after load (the builder taking over the page) is skipped. */
export async function recordDemos(url: string, o: { ms?: number; width?: number } = {}): Promise<DemoTrack[]> {
  const ms = o.ms ?? 20_000; const W = o.width ?? 1440;
  const dir = await mkdtemp(join(tmpdir(), "elanstercms-demo-")); await mkdir(join(dir, "p"), { recursive: true });
  const b = await openBrowser(join(dir, "p"), true);
  if (!b) { await rm(dir, { recursive: true, force: true }).catch(() => {}); throw new Error("No browser is installed on this server."); }
  try {
    const { cdp, sessionId } = b;
    // tall enough that every part of the page is on screen at once (demos that wait to be seen start together)
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: 9000, deviceScaleFactor: 1, mobile: W < 700 }, sessionId);
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: RECORDER }, sessionId);
    const loaded = new Promise<void>((r) => { const off = cdp.on("Page.loadEventFired", () => { off(); r(); }); setTimeout(() => { off(); r(); }, 25_000); });
    await cdp.send("Page.navigate", { url }, sessionId); await loaded;
    const height = ((await cdp.send("Runtime.evaluate", { expression: "document.documentElement.scrollHeight", returnByValue: true }, sessionId)) as { result?: { value?: number } }).result?.value ?? 9000;
    if (height > 9000) await cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: Math.min(20000, height), deviceScaleFactor: 1, mobile: W < 700 }, sessionId);
    await new Promise((r) => setTimeout(r, ms));
    const raw = ((await cdp.send("Runtime.evaluate", { expression: "JSON.stringify(window.__demo ? window.__demo.ev : [])", returnByValue: true }, sessionId)) as { result?: { value?: string } }).result?.value ?? "[]";
    const ev = JSON.parse(raw) as Array<[string, number, number, number[], DemoEvent[2], string]>;
    const tracks = new Map<string, DemoTrack>();
    for (const [cls, nth, t, path, kind, value] of ev) {
      if (t < 1000) continue;
      const k = `${cls}#${nth}`; const tr = tracks.get(k) ?? { cls, nth, events: [], ms }; tr.events.push([t - 1000, path, kind, value]); tracks.set(k, tr);
    }
    return [...tracks.values()].filter((t) => t.events.length >= 2).map((t) => ({ ...t, w: W, ms: Math.max(...t.events.map((e) => e[0])) + 1500 }));
  } finally { await b.close(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

/** The replay script (plain JS for js/script.js): each demo root found by its class names starts its track when it comes on screen and loops. */
export function demoScript(tracks: DemoTrack[]): string {
  if (!tracks.length) return "";
  const data = JSON.stringify(tracks.map((t) => ({ w: t.w ?? 1440, c: t.cls, n: t.nth, ms: t.ms, e: t.events })));
  return `
// Live demos (dashboard, cards): the changes the reference's own script made, recorded with their times and played again here when a demo comes on screen.
(function () {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var ALL = ${data};
  // tracks recorded at desktop (1200+), tablet (810-1199) and phone (up to 809) widths: this screen uses its own range's tracks, else the nearest recorded
  var W = window.innerWidth, range = function (w) { return w >= 1200 ? 2 : w >= 810 ? 1 : 0; };
  var have = ALL.map(function (t) { return range(t.w || 1440); });
  var want = range(W), best = have.indexOf(want) >= 0 ? want : (have.length ? have.reduce(function (a, b) { return Math.abs(b - want) < Math.abs(a - want) ? b : a; }) : want);
  var TRACKS = ALL.filter(function (t) { return range(t.w || 1440) === best; });
  function at(root, path) { var n = root; for (var i = 0; i < path.length && n; i++) n = n.children[path[i]]; return n; }
  function play(root, tr) {
    // only the parts the demo changes are put back at each loop (not the whole block: that would bring back nodes taken before their
    // entrance played, so they would stay hidden, and it would drop the hover and click bindings of everything else in the block)
    var timers = [], keep = [], done = {};
    tr.e.slice().sort(function (a, b) { return a[1].length - b[1].length; }).forEach(function (ev) {
      var k = ev[1].join(".") + "|" + ev[2]; if (done[k]) return; done[k] = 1; var el = at(root, ev[1]); if (!el) return;
      keep.push([ev[1], ev[2], ev[2] === "class" ? el.getAttribute("class") : ev[2] === "style" ? el.getAttribute("style") : ev[2] === "text" ? el.textContent : el.innerHTML]);
    });
    function run() {
      keep.forEach(function (k) { var el = at(root, k[0]); if (!el) return;
        if (k[1] === "class" || k[1] === "style") { if (k[2] === null) el.removeAttribute(k[1]); else el.setAttribute(k[1], k[2]); }
        else if (k[1] === "text") el.textContent = k[2]; else el.innerHTML = k[2]; });
      tr.e.forEach(function (ev) {
        timers.push(setTimeout(function () {
          var el = at(root, ev[1]); if (!el) return;
          if (ev[2] === "class") el.setAttribute("class", ev[3]);
          else if (ev[2] === "style") el.setAttribute("style", ev[3]);
          else if (ev[2] === "text") el.textContent = ev[3];
          else if (ev[2] === "html") el.innerHTML = ev[3];
        }, ev[0]));
      });
      timers.push(setTimeout(run, tr.ms));
    }
    run();
  }
  // the page holds one copy of each demo per width layout; the copies shown at this width are counted in page order, as they were when recorded
  var seen = {};
  TRACKS.forEach(function (tr) {
    var base = tr.c.split(".")[0];
    if (seen[base]) return; seen[base] = 1;
    // copies by the demo's first class: a state class the live page adds while playing (e.g. "-frozen") is not in the page's HTML
    var shown = Array.prototype.filter.call(document.querySelectorAll("." + base), function (r) { return r.getClientRects().length > 0; });
    shown.forEach(function (root, i) {
      var mine = TRACKS.filter(function (x) { return x.c.split(".")[0] === base && x.n === i; })[0]; if (!mine) return;
      if (!("IntersectionObserver" in window)) return play(root, mine);
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); play(root, mine); } }, { threshold: 0.2 });
      io.observe(root);
    });
  });
})();
`;
}
