/* MOTION + TAG GAP CHECK (16 Dec): opens the live reference and the built copy in the same browser, scrolls both down step by step and records, for every
   text, picture and drawing, what it does on the way:
   - enter   it fades / slides / grows in when it comes on screen (its look just after it arrives differs from its look a moment later)
   - scroll  it moves, fades or grows WITH the scroll (parallax, scroll-linked transforms)
   - sticky  it stays on screen while the page scrolls (position: sticky / fixed)
   - loop    it keeps moving with no scroll at all (marquee, ticker, rotating badge)
   and counts the page's tags (sections, headings, links, buttons, pictures, forms, the head's SEO tags).
   The two are matched by their text (or picture file), so this compares the reference with a copy that still has the reference's words
   (the flow's no-client build); a client build changes every word, its tags are compared by count only.
   No AI. Used by scripts/_gaps.ts; a gap listed here is something the visitor sees on the reference and not on the copy. */
import { mkdtemp, mkdir, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { openBrowser } from "../rendercheck";

export type Fx = "enter" | "scroll" | "sticky" | "loop";
/** path: the element's place in the page as child numbers from <body> ("2>0>4"), so a fix can find it in the saved HTML; x, w, h: where and how big it was seen */
export type MotionEl = { key: string; tag: string; text: string; y: number; fx: Fx[]; path?: string; x?: number; w?: number; h?: number };
export type PageMotion = { url: string; height: number; els: MotionEl[]; tags: Record<string, number>; head: Record<string, number | string> };

/* In the page: the elements to follow and one sample of each (place on the page, size, opacity it is drawn with) */
const SETUP = String.raw`(function () {
  var norm = function (t) { return (t || "").replace(/\s+/g, " ").trim(); };
  var own = function (e) { var t = ""; for (var c = e.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) t += c.data; return norm(t); };
  var pic = function (s) { s = (s || "").split("?")[0].split("/").pop() || ""; return s.replace(/\.[a-z0-9]+$/i, "").replace(/[^A-Za-z0-9]/g, "").slice(0, 14); };
  var pathOf = function (e) { var p = []; for (var n = e; n && n !== document.body; n = n.parentElement) { var i = 0; for (var s = n.previousElementSibling; s; s = s.previousElementSibling) i++; p.unshift(i); } return p.join(">"); };
  var seen = {}, list = [];
  var all = document.body.querySelectorAll("*");
  for (var i = 0; i < all.length; i++) { var e = all[i], tag = e.tagName.toLowerCase(), k = "", text = "";
    if (/^(script|style|noscript|template|head|title|meta|link)$/.test(tag)) continue;
    // a width layout not shown at this width (the copy keeps all three, display:none): not on the page for the visitor
    if (!e.getClientRects().length) continue;
    if (tag === "img") { k = "img:" + pic(e.currentSrc || e.getAttribute("src")); text = k; }
    else if (tag === "video") { k = "video:" + pic(e.currentSrc || e.getAttribute("src") || (e.querySelector("source") || {}).src); text = k; }
    else if (tag === "svg") { if (e.parentElement && e.parentElement.closest("svg")) continue; var p = e.querySelector("path"); k = "svg:" + ((p && p.getAttribute("d")) || e.innerHTML).replace(/\s+/g, "").slice(0, 40); text = "drawing"; }
    else { var t = own(e); if (t.length < 2 || !/[A-Za-z0-9]/.test(t)) continue; k = "t:" + t.toLowerCase().slice(0, 60); text = t.slice(0, 80); }
    var r = e.getBoundingClientRect(); if (r.width < 4 && r.height < 4 && tag !== "img") { /* hidden now: may appear later, keep */ }
    seen[k] = (seen[k] || 0) + 1; if (seen[k] > 1) k += "#" + seen[k];
    list.push({ e: e, k: k, tag: tag, text: text, p: pathOf(e) }); }
  window.__mg = list;
  return list.length;
})()`;
const SAMPLE = String.raw`(function () {
  var vh = innerHeight, sy = scrollY, out = [];
  for (var i = 0; i < window.__mg.length; i++) { var e = window.__mg[i].e, r = e.getBoundingClientRect(), op = 1;
    for (var a = e; a && a.nodeType === 1; a = a.parentElement) { var cs = getComputedStyle(a); if (cs.visibility === "hidden" || cs.display === "none") { op = 0; break; } op *= parseFloat(cs.opacity); if (op < 0.02) break; }
    out.push([Math.round(r.top + sy), Math.round(r.left), Math.round(r.width), Math.round(r.height), Math.round(op * 100) / 100, r.bottom > 0 && r.top < vh && r.width > 0 ? 1 : 0]); }
  return JSON.stringify({ sy: sy, s: out });
})()`;
const TAGS = String.raw`(function () {
  var c = {}, q = function (s) { return document.querySelectorAll(s).length; };
  ["section","header","nav","main","footer","article","aside","h1","h2","h3","h4","h5","h6","p","a","button","img","picture","video","svg","form","input","textarea","select","label","ul","ol","li","iframe","table"].forEach(function (t) { c[t] = q("body " + t); });
  c["img without alt"] = [].filter.call(document.querySelectorAll("img"), function (i) { return !i.hasAttribute("alt"); }).length;
  // 17 Dec: INVENTORY of what the page draws or animates (the owner: "the animation all missing"): the copy may never have fewer of these than the reference
  var big = function (e) { var r = e.getBoundingClientRect(); return r.width >= 100 && r.height >= 60; };
  c["INV drawn parts (canvas, own screens)"] = [].filter.call(document.querySelectorAll("canvas, img[data-canvas], [data-own-screen]"), big).length;
  c["INV videos"] = [].filter.call(document.querySelectorAll("video, [data-fromvideo]"), big).length; /* 18 Dec: a tab-panel video rebuilt as code (data-fromvideo) is still that video */
  try { c["INV endless animations (rows that scroll, glows, loops)"] = document.getAnimations().filter(function (x) { var t = x.effect && x.effect.getComputedTiming && x.effect.getComputedTiming(); return t && t.iterations === Infinity && x.effect.target && big(x.effect.target); }).length; } catch (e) { c["INV endless animations (rows that scroll, glows, loops)"] = 0; }
  c["link to #"] = q('a[href="#"]'); c["link with no href"] = q("a:not([href])");
  c["button with no name"] = [].filter.call(document.querySelectorAll("button,[role=button]"), function (b) { return !(b.textContent || "").trim() && !b.getAttribute("aria-label") && !b.getAttribute("title"); }).length;
  var h = {}, m = function (s) { var e = document.querySelector(s); return e ? (e.getAttribute("content") || e.getAttribute("href") || "set") : ""; };
  h.title = document.title ? 1 : 0; h.lang = document.documentElement.lang || ""; h.description = m('meta[name="description"]') ? 1 : 0; h.viewport = m('meta[name="viewport"]') ? 1 : 0;
  h["og:title"] = m('meta[property="og:title"]') ? 1 : 0; h["og:description"] = m('meta[property="og:description"]') ? 1 : 0; h["og:image"] = m('meta[property="og:image"]') ? 1 : 0;
  h["twitter:card"] = m('meta[name="twitter:card"]') ? 1 : 0; h.canonical = m('link[rel="canonical"]') ? 1 : 0; h.icon = m('link[rel~="icon"]') ? 1 : 0;
  h["structured data"] = q('script[type="application/ld+json"]'); h.robots = m('meta[name="robots"]') ? 1 : 0;
  return JSON.stringify({ tags: c, head: h });
})()`;

/** Scrolls one page from top to bottom and records what each element does (see the file comment). */
export async function pageMotion(url: string, o: { width?: number; height?: number; step?: number; log?: (m: string) => void } = {}): Promise<PageMotion> {
  const W = o.width ?? 1440, H = o.height ?? 900, STEP = o.step ?? Math.round(H * 0.45);
  const dir = await mkdtemp(join(tmpdir(), "elanstercms-gap-")); await mkdir(join(dir, "p"), { recursive: true });
  const b = await openBrowser(join(dir, "p"), true); if (!b) throw new Error("No browser is installed on this computer.");
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  try {
    const { cdp, sessionId } = b;
    const ev = async <T,>(expression: string): Promise<T> => { const r = (await cdp.send("Runtime.evaluate", { expression, returnByValue: true }, sessionId)) as { result?: { value?: unknown }; exceptionDetails?: { text?: string } };
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.text ?? "page error"); return r.result?.value as T; };
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: W < 700 }, sessionId);
    // the reduced-motion setting off, as for most visitors
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] }, sessionId).catch(() => {});
    const loaded = new Promise<void>((r) => { const off = cdp.on("Page.loadEventFired", () => { off(); r(); }); setTimeout(() => { off(); r(); }, 25_000); });
    await cdp.send("Page.navigate", { url }, sessionId); await loaded;
    await ev(SETUP);
    type S = { sy: number; s: number[][] };
    const take = async () => JSON.parse(await ev<string>(SAMPLE)) as S;
    const first = await take(); await wait(2500);
    // elements are found again once the builder's script has run (it may add parts after load); the first look is kept for those that already existed
    const n0 = (await ev<number>("window.__mg.length")); const keys0 = await ev<string>("JSON.stringify(window.__mg.map(function(x){return x.k}))");
    await ev(SETUP); const keys = JSON.parse(await ev<string>("JSON.stringify(window.__mg.map(function(x){return [x.k,x.tag,x.text,x.p]}))")) as Array<[string, string, string, string]>;
    const idx0 = new Map((JSON.parse(keys0) as string[]).map((k, i) => [k, i])); void n0;
    const early = new Map<number, number[]>(); { const s0 = first.s; keys.forEach(([k], i) => { const j = idx0.get(k); if (j !== undefined && s0[j][5]) early.set(i, s0[j]); }); }
    const fx = keys.map(() => new Set<Fx>()); const loops = keys.map(() => 0); const at: Array<Array<[number, number[]]>> = keys.map(() => []); const yOf = keys.map(() => -1);
    const total = await ev<number>("Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)");
    const diff = (a: number[], c: number[], px = 6) => Math.abs(a[0] - c[0]) > px || Math.abs(a[1] - c[1]) > px || Math.abs(a[2] - c[2]) > Math.max(4, a[2] * 0.04) || Math.abs(a[4] - c[4]) > 0.15;
    for (let y = 0; y <= total; y += STEP) {
      await ev(`window.scrollTo({ top: ${y}, behavior: "instant" })`);
      const e1 = await take(); await wait(1800); const s1 = await take(); await wait(700); const s2 = await take();
      keys.forEach((_, i) => { const a = s1.s[i]; if (!a[5]) return; if (yOf[i] < 0) yOf[i] = a[0];
        // enter: its first look on screen (just after load for the first screen, just after the scroll for the rest) differs from its look a moment later
        if (!early.has(i)) early.set(i, e1.s[i]); const ea = early.get(i)!; if (ea !== null && diff(ea, a)) fx[i].add("enter");
        early.set(i, null as unknown as number[]);
        // or: on screen but still hidden at an earlier stop, shown now (its entrance waited until more of it was in view)
        const prev = at[i][at[i].length - 1]; if (prev && prev[1][4] < 0.5 && a[4] >= 0.9) fx[i].add("enter");
        if (diff(a, s2.s[i], 3) && ++loops[i] >= 2) fx[i].add("loop");   // twice: an entrance still finishing is not a loop
        at[i].push([s1.sy, a]); });
      o.log?.(`  ${url.slice(0, 50)} ${Math.min(100, Math.round((y / total) * 100))}%`);
    }
    // scroll / sticky: the same element, seen at two scroll places, sits elsewhere on the page or is drawn differently
    keys.forEach((_, i) => { const l = at[i]; if (l.length < 2 || fx[i].has("loop")) return;
      for (let j = 1; j < l.length; j++) { const [sa, a] = l[j - 1], [sb, c] = l[j]; if (!diff(a, c)) continue;
        const moved = c[0] - a[0], scrolled = sb - sa; fx[i].add(scrolled && Math.abs(moved - scrolled) < Math.max(12, scrolled * 0.15) ? "sticky" : "scroll"); } });
    const t = JSON.parse(await ev<string>(TAGS)) as { tags: Record<string, number>; head: Record<string, number | string> };
    return { url, height: total, tags: t.tags, head: t.head, els: keys.map(([key, tag, text, path], i) => { const a = at[i][0]?.[1]; return { key, tag, text, y: yOf[i], fx: [...fx[i]], path, x: a?.[1], w: a?.[2], h: a?.[3] }; }) };
  } finally { await b.close(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

export type Gap = { key: string; text: string; screen: number; fx: Fx; kind: "missing" | "extra" };
/** What the reference does that the copy does not (missing), and motion only the copy has (extra), matched by text / picture. */
export function motionGaps(ref: PageMotion, mine: PageMotion, vh = 900): { gaps: Gap[]; notFound: MotionEl[]; tagDiff: Array<[string, number, number]>; headDiff: Array<[string, string, string]> } {
  const by = new Map(mine.els.map((e) => [e.key, e]));
  const gaps: Gap[] = []; const notFound: MotionEl[] = [];
  for (const r of ref.els) { if (r.y < 0) continue; const m = by.get(r.key);
    if (!m) { if (r.fx.length || !r.key.startsWith("svg:")) notFound.push(r); continue; }
    // 18 Dec (Ledgerly): the menu words change with the client ("Integrations" -> "Payments"), so a menu word of the reference can match a heading of the copy by text. A menu that stays on
    // screen in the top 150px of the reference counts as kept when the copy has a menu that stays there too
    const menuKept = r.y >= 0 && r.y < 150 && mine.els.some((e) => e.y >= 0 && e.y < 150 && e.fx.includes("sticky"));
    for (const f of r.fx) if (!m.fx.includes(f) && !(f === "sticky" && menuKept)) gaps.push({ key: r.key, text: r.text, screen: Math.floor(r.y / vh) + 1, fx: f, kind: "missing" });
    for (const f of m.fx) if (!r.fx.includes(f)) gaps.push({ key: r.key, text: r.text, screen: Math.floor(r.y / vh) + 1, fx: f, kind: "extra" }); }
  const tagDiff = Object.keys(ref.tags).filter((k) => ref.tags[k] !== mine.tags[k]).map((k) => [k, ref.tags[k], mine.tags[k] ?? 0] as [string, number, number]);
  const headDiff = Object.keys(ref.head).filter((k) => String(ref.head[k]) !== String(mine.head[k])).map((k) => [k, String(ref.head[k]), String(mine.head[k] ?? "")] as [string, string, string]);
  return { gaps, notFound, tagDiff, headDiff };
}

/** The gaps as short lines for a person: per effect, how many the reference has and how many the copy kept, then each missing one with its screen. */
export function gapReport(ref: PageMotion, mine: PageMotion, g: ReturnType<typeof motionGaps>): string[] {
  const out: string[] = []; const count = (p: PageMotion, f: Fx) => p.els.filter((e) => e.fx.includes(f)).length;
  out.push(`page height: reference ${ref.height}px, copy ${mine.height}px`);
  for (const f of ["enter", "scroll", "sticky", "loop"] as Fx[]) { const miss = g.gaps.filter((x) => x.fx === f && x.kind === "missing"), extra = g.gaps.filter((x) => x.fx === f && x.kind === "extra");
    out.push(`${f.toUpperCase()}: reference ${count(ref, f)}, copy ${count(mine, f)} | missing in copy ${miss.length}, only in copy ${extra.length}`);
    for (const x of miss.slice(0, 40)) out.push(`   missing  screen ${x.screen}  ${x.text}`);
    if (miss.length > 40) out.push(`   … ${miss.length - 40} more`);
    for (const x of extra.slice(0, 10)) out.push(`   extra    screen ${x.screen}  ${x.text}`); }
  out.push(`NOT IN COPY (text / picture on the reference, not found in the copy): ${g.notFound.length}`);
  for (const e of g.notFound.slice(0, 30)) out.push(`   screen ${Math.floor(e.y / 900) + 1}  <${e.tag}> ${e.text}${e.fx.length ? `  [${e.fx.join(",")}]` : ""}`);
  out.push("TAGS (reference → copy):"); for (const [k, a, b] of g.tagDiff) out.push(`   ${k}: ${a} → ${b}`);
  out.push("HEAD (reference → copy):"); for (const [k, a, b] of g.headDiff) out.push(`   ${k}: ${a || "-"} → ${b || "-"}`);
  return out;
}
