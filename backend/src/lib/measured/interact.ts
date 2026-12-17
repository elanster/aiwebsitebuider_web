/* CLICKS: what the reference does when a button is clicked (an FAQ answer opens, Monthly/Yearly switches the prices, the review arrows
   move, the phone menu opens). The builder's script that does it is machine code and is not copied; instead every clickable element is
   clicked in a real browser and what changed is written down (a class, a style, a text), and a short script makes the same changes when
   the same element is clicked in the copy. A second click is recorded too (an open answer closes again).
   Places are written as [section number, child path], counting only elements that stay in the copy (scripts, styles and the like do not count),
   so the same element is found in the copy's HTML. */
import { mkdtemp, mkdir, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { openBrowser } from "../rendercheck";
import type { DemoTrack } from "./demorec";

/** recorded as demo tracks (so the client step rewrites their words, names and colours like the demos'): cls "@click", events at t=0 (first click) and t=1 (second click), path [section, ...children]; the clicked element is events[0] with kind "class" path only when cls === "@click" (see `at`) */
export type ClickTrack = DemoTrack & { at: Array<string | number> };

const PROBE = String.raw`(async () => {
  const SKIP = /^(SCRIPT|STYLE|NOSCRIPT|LINK|TEMPLATE|IFRAME|META)$/;
  const kids = (e) => [...e.children].filter((k) => !SKIP.test(k.tagName));
  const tops = [...document.querySelectorAll("section,header,footer")].filter((e) => !e.parentElement.closest("section,header,footer"));
  const pathOf = (el) => { const t = tops.find((s) => s.contains(el)); if (!t) return null; const p = []; for (let n = el; n !== t; n = n.parentElement) { const i = kids(n.parentElement).indexOf(n); if (i < 0) return null; p.unshift(i); } return [tops.indexOf(t), ...p]; };
  const snap = () => { const m = new Map(); tops.forEach((t, ti) => { const walk = (e, p) => { m.set(p, { c: e.getAttribute("class") || "", s: e.getAttribute("style") || "", x: kids(e).length ? null : (e.textContent || ""), k: e.children.length }); kids(e).forEach((k, i) => walk(k, p + "." + i)); }; walk(t, String(ti)); }); return m; };
  // an element whose children came or went (a step's text opens, a menu is built) is recorded whole, as its new inner HTML; nothing below it separately
  const diff = (a, b) => { const out = []; const whole = []; for (const [p, v] of b) { const o = a.get(p); if (!o) continue; if (whole.some((w) => p.startsWith(w + "."))) continue; const path = p.split(".").map(Number);
    if (o.k !== v.k) { const el = byPath(path); if (el) { whole.push(p); if (o.c !== v.c) out.push([path, "class", v.c]); if (o.s !== v.s) out.push([path, "style", v.s]); out.push([path, "html", el.innerHTML]); continue; } }
    if (o.c !== v.c) out.push([path, "class", v.c]); if (o.s !== v.s) out.push([path, "style", v.s]); if (v.x !== null && o.x !== v.x) out.push([path, "text", v.x]); } return out; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // what changes by itself (running demos, tickers): watched for 12 s first; changes there are never counted as a click's or a hover's effect
  // (only the element that itself changes is noise: a demo inside a section must not hide the section's buttons)
  const noisyAttr = new Set(), noisyText = new Set(); const mo = new MutationObserver((ms) => ms.forEach((m) => { const t = m.target.nodeType === 1 ? m.target : m.target.parentElement; if (!t) return; (m.type === "attributes" ? noisyAttr : noisyText).add(t); }));
  mo.observe(document.body, { attributes: true, childList: true, characterData: true, subtree: true });
  // demos play only when they are on screen: the whole page is scrolled through (twice) while watching
  for (let k = 0; k < 2; k++) for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.6) { scrollTo(0, y); await wait(Math.max(150, 6000 / (document.body.scrollHeight / (innerHeight * 0.6)))); }
  scrollTo(0, 0); await wait(1500); mo.disconnect();
  const byPath = (path) => { let n = tops[path[0]]; for (let i = 1; n && i < path.length; i++) n = kids(n)[path[i]]; return n; };
  const quiet = (d) => { const el = byPath(d[0]); if (!el) return false; if (d[1] !== "text") return !noisyAttr.has(el); for (const n of noisyText) if (el === n || el.contains(n)) return false; return true; };
  // clickable: the outermost element with a pointer cursor, shown, not a link to another page or address
  const cands = [];
  for (const e of document.querySelectorAll("body *")) {
    if (!e.getClientRects().length || getComputedStyle(e).cursor !== "pointer") continue;
    if (e.parentElement && getComputedStyle(e.parentElement).cursor === "pointer") continue;
    const a = e.closest("a[href]") || e.querySelector("a[href]"); const link = !!a;
    if (e.closest("form") && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) continue;
    const r = e.getBoundingClientRect(); if (r.width < 8 || r.height < 8) continue;
    const p = pathOf(e); if (p) cands.push({ e, p, link });
  }
  // a place in the copy: the nearest element with a builder class (same class in the copy's HTML), which copy of that class, and the child path below it.
  // (the live page keeps only the layout for its width; the HTML holds all three, so a path from the section would point at the wrong element)
  // only a class that is in the page's first HTML (what the copy is made from); classes the live page adds for a state are not
  const firstHtml = await fetch(location.href).then((r) => r.text()).catch(() => "");
  const inHtml = new Set((firstHtml.match(/class="[^"]*"/g) || []).flatMap((m) => m.slice(7, -1).split(/\s+/)));
  const anchorCls = (e) => (e.getAttribute("class") || "").split(/\s+/).find((c) => /^framer-[A-Za-z0-9]+(-container)?$/.test(c) && !/^framer-(text|image|styles)/.test(c) && (!inHtml.size || inHtml.has(c)));
  const keyOf = (el) => { const p = []; let n = el;
    while (n && n !== document.body) { const c = anchorCls(n); if (c) return [c, [...document.querySelectorAll("." + CSS.escape(c))].indexOf(n), ...p];
      const i = [...n.parentElement.children].indexOf(n); p.unshift(i); n = n.parentElement; }
    return null; };
  const keyed = (list) => list.map((d) => { const el = byPath(d[0]); const k = el && keyOf(el); return k ? [k, d[1], d[2]] : null; }).filter(Boolean);
  // a real press: the builder's buttons react to pointer down and up, not to a bare click event
  const press = (e) => { const r = e.getBoundingClientRect(); const o = { bubbles: true, cancelable: true, view: window, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1 };
    e.dispatchEvent(new PointerEvent("pointerdown", o)); e.dispatchEvent(new MouseEvent("mousedown", o)); const u = { ...o, buttons: 0 };
    e.dispatchEvent(new PointerEvent("pointerup", u)); e.dispatchEvent(new MouseEvent("mouseup", u)); e.dispatchEvent(new MouseEvent("click", u)); };
  const out = []; const groups = new Set(); const grouped = new Set();
  const targetOf = (e) => /^(A|BUTTON)$/.test(e.tagName) || e.getAttribute("role") === "button" ? e : (e.querySelector("button,[role=button],a[href^='#'],summary,label") || e);
  const fire = (e, names) => names.forEach((n) => e.dispatchEvent(new (n.startsWith("pointer") ? PointerEvent : MouseEvent)(n, { bubbles: !/enter|leave/.test(n), cancelable: true, view: window })));
  for (const { e, p, link } of cands.slice(0, 220)) {
    try {
      e.scrollIntoView({ block: "center" }); await wait(150);
      // HOVER (tooltips, cards that lift or open): changes beyond the element's own look (that is in the CSS)
      // every button and link button: the builder animates hovers in its own script (a synthetic hover never triggers CSS :hover,
      // so whatever changes here is missing from the copy unless recorded), the element's own look included
      { const h0 = snap(); fire(e, ["pointerover", "pointerenter", "mouseover", "mouseenter"]); await wait(400); const h1 = snap();
        const on = diff(h0, h1).filter((d) => d[0][0] === p[0] && quiet(d)); fire(e, ["pointerout", "pointerleave", "mouseout", "mouseleave"]); await wait(400); const h2 = snap();
        const k = keyOf(e); if (on.length && k) out.push({ hover: true, at: k, on: keyed(on), off: keyed(diff(h1, h2).filter((d) => d[0][0] === p[0] && quiet(d))) }); }
      if (link || grouped.has(e)) continue;
      // a set of like buttons side by side (steps, tabs, questions): recorded as a group, each press keeping the group's whole content,
      // a second press too when it changes it (a question closes again); like buttons share their first class
      const fc = (e.getAttribute("class") || "").split(/\s+/)[0];
      const same = (b) => cands.filter((c) => !c.link && b.contains(c.e) && (c.e.getAttribute("class") || "").split(/\s+/)[0] === fc);
      const gbox = fc ? [e.parentElement, e.parentElement && e.parentElement.parentElement].find((b) => b && same(b).length > 1 && same(b).length <= 8) : null;
      if (gbox && !groups.has(gbox)) { groups.add(gbox); const kb = ["@g", groups.size]; const mem = same(gbox);
        // the box is the closest element holding all the group's buttons (the copy finds it the same way)
        let box = mem[0].e.parentElement; while (box && !mem.every((c) => box.contains(c.e))) box = box.parentElement;
        if (box) { const inBox = (d) => { const el = byPath(d[0]); return !!el && box.contains(el); };
          for (const c of mem) { grouped.add(c.e);
            const t0 = snap(); press(targetOf(c.e)); await wait(800); const t1 = snap(); const h1 = box.innerHTML;
            const beside = diff(t0, t1).filter((d) => d[0][0] === p[0] && !inBox(d) && quiet(d));
            press(targetOf(c.e)); await wait(800); const t2 = snap(); const h2 = box.innerHTML;
            const beside2 = diff(t1, t2).filter((d) => d[0][0] === p[0] && !inBox(d) && quiet(d)); const kc = keyOf(c.e);
            if (kc && (h1 !== h2 || beside.length)) out.push({ hover: false, at: kc, on: [[kb, "html", h1], ...keyed(beside)], off: h2 !== h1 ? [[kb, "html", h2], ...keyed(beside2)] : [] }); }
          continue; } }
      if (grouped.has(e)) continue;
      // the click goes to the real control inside the clickable area (a wrapper's own click reaches no handler)
      const target = targetOf(e);
      const a0 = snap(); press(target); await wait(700); const a1 = snap();
      const on = diff(a0, a1).filter((d) => d[0][0] === p[0] && (d[0].length > 1 || d[1] !== "style") && quiet(d));
      if (!on.length) continue;
      press(target); await wait(700); const a2 = snap(); const off = diff(a1, a2).filter((d) => d[0][0] === p[0] && quiet(d));
      const k = keyOf(e); if (k) out.push({ hover: false, at: k, on: keyed(on), off: keyed(off) });
      // a second press changes nothing: an option among others (Monthly/Yearly, steps, tabs). The group is pressed one by one and, for each,
      // the group's whole content is kept (which one is open, its text) plus what changes beside it (prices, a panel): the copy shows exactly that.
      // (steps that also switch by themselves are noise to the watch; inside their own group they are not)
      if (!off.length) {
        const box = [e.parentElement, e.parentElement && e.parentElement.parentElement].find((b) => { if (!b) return false; const m = cands.filter((c) => !c.link && b.contains(c.e)); return m.length > 1 && m.length <= 8; });
        if (box && !groups.has(box)) { groups.add(box); const kb = ["@g", groups.size];
          if (kb) { if (k) out.pop();
            const inBox = (d) => { const el = byPath(d[0]); return !!el && box.contains(el); };
            for (const c of cands.filter((c) => !c.link && box.contains(c.e))) { grouped.add(c.e);
              const t0 = snap(); press(targetOf(c.e)); await wait(800); const t1 = snap();
              const beside = diff(t0, t1).filter((d) => d[0][0] === p[0] && !inBox(d) && quiet(d)); const kc = keyOf(c.e);
              if (kc) out.push({ hover: false, at: kc, on: [[kb, "html", box.innerHTML], ...keyed(beside)], off: [] }); } } } }
    } catch (err) { /* next */ }
  }
  return JSON.stringify(out);
})()`;

export async function recordClicks(url: string, o: { width?: number } = {}): Promise<ClickTrack[]> {
  const W = o.width ?? 1440;
  const dir = await mkdtemp(join(tmpdir(), "elanstercms-click-")); await mkdir(join(dir, "p"), { recursive: true });
  const b = await openBrowser(join(dir, "p"), true);
  if (!b) { await rm(dir, { recursive: true, force: true }).catch(() => {}); throw new Error("No browser is installed on this server."); }
  try {
    const { cdp, sessionId } = b;
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: W < 700 ? 844 : 900, deviceScaleFactor: 1, mobile: W < 700 }, sessionId);
    const loaded = new Promise<void>((r) => { const off = cdp.on("Page.loadEventFired", () => { off(); r(); }); setTimeout(() => { off(); r(); }, 25_000); });
    await cdp.send("Page.navigate", { url }, sessionId); await loaded; await new Promise((r) => setTimeout(r, 2500));
    const res = (await cdp.send("Runtime.evaluate", { expression: PROBE, awaitPromise: true, returnByValue: true, timeout: 900_000 }, sessionId, 900_000)) as { result?: { value?: string } };
    const got = JSON.parse(res.result?.value ?? "[]") as Array<{ hover?: boolean; at: Array<string | number>; on: Array<[Array<string | number>, "class" | "style" | "text" | "html", string]>; off: Array<[Array<string | number>, "class" | "style" | "text" | "html", string]> }>;
    return got.map((g, i) => ({ w: W, cls: g.hover ? "@hover" : "@click", nth: i, ms: 0, at: g.at, events: [...g.on.map(([p, k, v]) => [0, p, k, v] as unknown as DemoTrack["events"][number]), ...g.off.map(([p, k, v]) => [1, p, k, v] as unknown as DemoTrack["events"][number])] }));
  } finally { await b.close(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

/** The click script (plain JS): the clicked element found by its place; each click makes the recorded changes of the first or the second click, in turn. */
export function clickScript(tracks: ClickTrack[]): string {
  if (!tracks.length) return "";
  const data = JSON.stringify(tracks.map((t) => ({ w: t.w ?? 1440, h: t.cls === "@hover" ? 1 : 0, a: t.at, e: t.events })));
  return `
/* Clicks: what each button does (an answer opens, prices switch, a menu opens), recorded on the reference */
(function () {
  var ALL = ${data};
  var range = function (w) { return w >= 1200 ? 2 : w >= 810 ? 1 : 0; };
  var want = range(window.innerWidth);
  var T = ALL.filter(function (t) { return range(t.w) === want; }); if (!T.length) T = ALL.filter(function (t) { return range(t.w) === 2; });
  // a place is [class, which copy, ...child path]; copies inside a layout hidden at this width (.bp wrappers) are not counted, as on the reference
  function shown(e) { for (var b = e.closest(".bp"); b; b = b.parentElement && b.parentElement.closest(".bp")) if (getComputedStyle(b).display === "none") return false; return true; }
  // a group's box ("@g", number): the closest element holding all of the group's buttons
  function group(g) { var els = []; T.forEach(function (t) { if (!t.h && t.e[0] && t.e[0][1][0] === "@g" && t.e[0][1][1] === g) { var e = find(t.a); if (e) els.push(e); } });
    if (!els.length) return null; var b = els[0].parentElement; while (b && !els.every(function (e) { return b.contains(e); })) b = b.parentElement; return b; }
  function find(p) { if (p[0] === "@g") return group(p[1]); var all = Array.prototype.filter.call(document.getElementsByClassName(p[0]), shown); var n = all[p[1]];
    for (var i = 2; n && i < p.length; i++) n = n.children[p[i]]; return n || null; }
  function apply(t, state) { t.e.forEach(function (x) { if (x[0] !== state) return; var n = find(x[1]); if (!n) return;
    // a hover only adds or takes away its own class names (e.g. "hover"): setting the whole list would undo a click (a question opened, then closed as the mouse leaves)
    if (x[2] === "class" && t.h) { var other = t.e.filter(function (y) { return y[0] !== state && y[2] === "class" && JSON.stringify(y[1]) === JSON.stringify(x[1]); })[0];
      var on = x[3].split(/\\s+/), off = other ? other[3].split(/\\s+/) : [];
      on.forEach(function (c) { if (c && off.indexOf(c) < 0) n.classList.add(c); }); off.forEach(function (c) { if (c && on.indexOf(c) < 0) n.classList.remove(c); }); }
    else if (x[2] === "class") n.setAttribute("class", x[3]); else if (x[2] === "style") n.setAttribute("style", x[3]); else if (x[2] === "text") n.textContent = x[3]; else if (x[2] === "html") n.innerHTML = x[3]; }); }
  var CL = T.filter(function (t) { return !t.h; });
  // hover: tooltips and cards that open while the pointer is on them (bound again after a click replaced their part of the page)
  function mark() {
    T.filter(function (t) { return t.h; }).forEach(function (t) { var el = find(t.a); if (!el || el.__hov) return;
      // links and buttons take the page's own CSS hover (the recorded one can fight the theme: white text on a light button)
      if (el.closest("a[href], button") || el.querySelector("a[href], button")) return; el.__hov = 1;
      el.addEventListener("mouseenter", function () { apply(t, 0); }); el.addEventListener("mouseleave", function () { apply(t, 1); }); });
    CL.forEach(function (t) { var el = find(t.a); if (el) { el.__clk = 1; el.style.cursor = "pointer"; } });
  }
  // click: the button pressed is found from the click itself; a toggle alternates between its two recorded states, an option always shows its own
  document.addEventListener("click", function (ev) {
    for (var i = 0; i < CL.length; i++) { var t = CL[i]; var el = find(t.a); if (!el || !el.contains(ev.target)) continue;
      var a = ev.target.closest("a[href]"); if (a && !/^#/.test(a.getAttribute("href"))) return;
      ev.preventDefault();
      // a group (questions, tabs): which one is open is kept on the group, so opening another and coming back works
      var g = t.e[0] && t.e[0][1][0] === "@g" ? find(t.e[0][1]) : null;
      if (g) { var off = g.__on === t && t.e.some(function (x) { return x[0] === 1; }); apply(t, off ? 1 : 0); g = find(t.e[0][1]); if (g) g.__on = off ? null : t; mark(); return; }
      apply(t, t.s || 0); if (t.e.some(function (x) { return x[0] === 1; })) t.s = 1 - (t.s || 0); mark(); return; }
  });
  mark();
  window.__clicks = { T: T, find: find }; // for the flow's own check
  // links to a part of this page scroll there smoothly
  document.documentElement.style.scrollBehavior = "smooth";
})();
`;
}
