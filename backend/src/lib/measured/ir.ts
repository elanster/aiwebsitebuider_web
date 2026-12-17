/* MEASURED REBUILD, the universal JSON (IR). Every platform's capture becomes this one structure, and the generators (emit.ts) read only this, so they never
   need to know whether the page came from Framer, WordPress or plain HTML. It is also the source of truth for editing: a text edit changes `content`, a colour
   change changes `tokens`, a picture change changes `assets`, a motion change changes `animations`, and only the file that depends on it is written again.
   Elements keep their own measured styles (s); values used across the page become tokens, and the generator writes var(--token) where they appear, so a
   theme change reaches every use while one-off colours stay independent. */
import { z } from "zod";
import type { Capture, HoverFx, MNode, Motion, ScrollFx } from "./capture";
import type { PlatformInfo } from "./platform";

export type SectionType = "header" | "footer" | "floating" | "hero" | "marquee" | "cards" | "stats" | "split" | "gallery" | "cta" | "faq" | "logos" | "content";
export type IRNode = Omit<MNode, "c" | "m" | "hover" | "mids" | "svg" | "src"> & { id: string; c?: IRNode[]; slot?: string; asset?: string; anim?: string; /** scroll-linked motion */ sanim?: string; hover?: Array<HoverFx & { target?: string }> };
export type Run = { t: string; s: Record<string, string> };
export type Content = { runs: Run[]; text?: string; role: string; chars: number; level?: number; counter?: { value: number; prefix: string; suffix: string; decimals: number } };
export type Asset = { kind: "image" | "video" | "icon"; w: number; h: number; ratio: number; alt: string; src: string | null;
  /** an icon or drawing copied from the reference (SVG markup) */ svg?: string; /** the reference's logo: never copied, the client's logo or name goes here */ logo?: boolean };
export type Anim = (Motion & { kind: "entrance" | "marquee" | "loop" | "counter" | "spin" | "scroll"; fx?: ScrollFx });
export type Tokens = { /** the client's colours by token name: written into :root instead of the measured value (the measured value stays, it is what the CSS is matched by) */ client?: Record<string, string>; colors: Record<string, string>; fonts: Record<string, string>; radius: Record<string, string>; motion: { ease: string; dur: number } };
export type Breakpoint = { width: number; /** the media query: max-width */ edge: number; nodes: Record<string, { r: [number, number, number, number]; s: Record<string, string>; hidden?: boolean }> };
export type Site = {
  version: 1;
  project: { name: string; sourcePlatform: string; url: string; capturedAt: string };
  page: { width: number; height: number; pageHeight: number; bg: string; fonts: string[] };
  tokens: Tokens;
  sections: Array<{ id: string; type: SectionType; root: IRNode }>;
  content: Record<string, Content>;
  assets: Record<string, Asset>;
  animations: Record<string, Anim>;
  /** other widths (tablet, phone): per node id, its measured box and the styles that differ there */
  responsive: Record<string, Breakpoint>;
  compatibility: PlatformInfo["features"];
  report: string[];
};

/** checks the JSON before any code is generated from it (a broken file must never reach the generators) */
export const SiteSchema = z.object({
  version: z.literal(1),
  project: z.object({ name: z.string(), sourcePlatform: z.string(), url: z.string(), capturedAt: z.string() }),
  page: z.object({ width: z.number(), height: z.number(), pageHeight: z.number(), bg: z.string(), fonts: z.array(z.string()) }),
  tokens: z.object({ colors: z.record(z.string(), z.string()), fonts: z.record(z.string(), z.string()), radius: z.record(z.string(), z.string()), motion: z.object({ ease: z.string(), dur: z.number() }) }),
  sections: z.array(z.object({ id: z.string(), type: z.string(), root: z.any() })).min(1),
  content: z.record(z.string(), z.object({ runs: z.array(z.object({ t: z.string(), s: z.record(z.string(), z.string()) })), text: z.string().optional(), role: z.string(), chars: z.number() }).passthrough()),
  assets: z.record(z.string(), z.object({ kind: z.string(), w: z.number(), h: z.number(), ratio: z.number(), alt: z.string(), src: z.string().nullable() })),
  animations: z.record(z.string(), z.object({ kind: z.string(), dur: z.number(), delay: z.number() }).passthrough()),
  responsive: z.record(z.string(), z.any()),
  compatibility: z.array(z.any()),
  report: z.array(z.string()),
});

const px = (v?: string) => (v ? parseFloat(v) || 0 : 0);
const famOf = (f?: string) => (f ?? "").split(",")[0].replace(/["']/g, "").replace(/ Variable$/, "").trim();
const textOf = (n: MNode) => (n.runs ?? []).map((r) => r.t).join("");
function rgb(c: string): [number, number, number, number] | null { const m = c.match(/[\d.]+/g); if (!m || m.length < 3) return null; return [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1]; }
const sat = (c: number[]) => (Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2])) / 255;   // chroma: near 0 for greys, blacks, whites and warm off-whites
const lum = (c: number[]) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;

/** the sections of a capture: the page wrapper is looked through; fixed bars at the top stay as the header */
// the page wrapper (most of the page, full width) is looked through
export function topSections(cap: Capture): MNode[] {
  let top = cap.root; for (let i = 0; i < 4; i++) { const next = top.flatMap((n) => ((n.r[3] > cap.height * 2 || n.r[3] >= cap.pageHeight * 0.85) && n.r[2] >= cap.width * 0.95 && (n.c?.length ?? 0) >= 2 && !n.runs ? n.c! : [n])); if (next.length === top.length) break; top = next; }
  return top;
}

function sectionType(n: MNode, i: number, all: MNode[], vw: number): SectionType {
  const walk = (x: MNode, f: (k: MNode) => void) => { f(x); for (const k of x.c ?? []) walk(k, f); };
  let texts = 0, pics = 0, nums = 0, links = 0, big = 0, h1 = false, wide = false;
  walk(n, (k) => { if (k.runs) { texts++; if (/^\s*[\d.,]+\s*[%+kKmMx]?\s*\S{0,6}\s*$/.test(textOf(k)) && px(k.s.fontSize) >= 28) nums++; if (px(k.s.fontSize) >= 56) big++; } if (k.kind === "img" || k.kind === "video") pics++; if (k.kind === "link" || k.kind === "button") links++; if (k.level === 1) h1 = true; if (k.r[2] > vw * 1.4) wide = true; });
  if (n.tag === "footer" || (i === all.length - 1 && links > 6)) return "footer";
  if (n.s.position === "fixed" && n.r[1] > 300 && n.r[3] < 200) return "floating";   // a fixed button or bar low on the screen (cart, chat, back to top)
  if (n.tag === "nav" || n.tag === "header" || (n.c?.[0]?.tag === "nav" && n.r[3] < 200) || (n.s.position === "fixed" && n.r[3] < 200)) return "header";
  if (wide && n.r[3] < 200) return "marquee";
  if (h1 || (big && i <= 3 && n.r[3] > 400)) return "hero";
  if (nums >= 3) return "stats";
  if (pics >= 6 && texts < pics) return "gallery";
  if (pics >= 3) return "cards";
  if (pics >= 1 && pics <= 2) return "split";
  if (texts <= 6 && links >= 1 && n.r[3] < 700) return "cta";
  return "content";
}

/** "4 wks4 wks" (a rolling number shows two stacked copies) -> one copy; a number becomes a counter */
function counterOf(t: string): Content["counter"] | undefined {
  const m = t.trim().match(/^([^\d-]*)(-?[\d,]*\.?\d+)(.*)$/); if (!m || m[3].length > 8) return undefined;
  const v = parseFloat(m[2].replace(/,/g, "")); if (!isFinite(v)) return undefined;
  return { value: v, prefix: m[1], suffix: m[3], decimals: (m[2].split(".")[1] ?? "").length };
}

export function buildSite(cap: Capture, o: { name?: string; platform?: PlatformInfo; responsive?: Record<string, Capture> } = {}): Site {
  o = { ...o, platform: o.platform ?? cap.platform };
  const content: Site["content"] = {}, assets: Site["assets"] = {}, animations: Site["animations"] = {}; const report: string[] = [];
  const byMid = new Map<number, IRNode>(); let nodeN = 0, loadMin = Infinity;
  const walkCap = (ns: MNode[]) => { for (const n of ns) { if (n.m?.onLoad && !n.m.loop) loadMin = Math.min(loadMin, n.m.delay); if (n.c) walkCap(n.c); } }; walkCap(cap.root);
  let loops = 0, scrollish = 0;

  const conv = (n: MNode, sec: string): IRNode => {
    const id = `${sec}-n${++nodeN}`;
    const { c, m, hover, mids, ...rest } = n; const out: IRNode = { ...rest, id };
    if (n.mid) byMid.set(n.mid, out); for (const x of mids ?? []) byMid.set(x, out);
    if (n.runs) {
      let runs = n.runs; const full = textOf(n);
      const half = full.length % 2 === 0 ? full.slice(0, full.length / 2) : ""; let counter: Content["counter"];
      if (half && half + half === full && /\d/.test(half)) { runs = [{ t: half, s: n.runs[0].s }]; counter = counterOf(half); }
      else if (/\d/.test(full) && px(n.s.fontSize) >= 28 && full.trim().length <= 12) counter = counterOf(full);
      out.slot = `${sec}.t${Object.keys(content).length + 1}`;
      content[out.slot] = { runs, role: n.level ? `h${n.level}` : px(n.s.fontSize) >= 28 ? "title" : px(n.s.fontSize) <= 13 ? "label" : n.kind === "link" || n.kind === "button" ? "action" : "text", chars: runs.map((r) => r.t).join("").trim().length, level: n.level, counter };
      if (counter) { const a = `a${Object.keys(animations).length + 1}`; animations[a] = { kind: "counter", o: 1, x: 0, y: 0, sc: 1, rot: 0, blur: 0, delay: 0, dur: 1400, ease: "cubic-bezier(0.16, 1, 0.3, 1)" }; out.anim = a; }
    }
    if (n.kind === "img" || n.kind === "video" || n.kind === "svg") {
      out.asset = `img${Object.keys(assets).length + 1}`;
      assets[out.asset] = { kind: n.kind === "svg" ? "icon" : n.kind === "video" ? "video" : "image", w: n.r[2], h: n.r[3], ratio: n.ratio ?? (n.r[3] ? +(n.r[2] / n.r[3]).toFixed(3) : 1), alt: n.alt ?? "", src: null, svg: n.svg };
    }
    if (n.field?.ph) { out.slot = `${sec}.t${Object.keys(content).length + 1}`; content[out.slot] = { runs: [{ t: n.field.ph, s: {} }], role: "placeholder", chars: n.field.ph.length }; }
    // a scroll effect is kept only within sane bounds over one screen either side (a pinned part read against the scroll gives wild numbers)
    const sane = (f: ScrollFx) => { const at = f.at; const end = (k: "y" | "x" | "sc" | "o" | "rot", d: number) => (at[k] ?? 0) + (f[k] ?? 0) * d; return !("sc" in at && [end("sc", -0.6), end("sc", 0.6)].some((v) => v < 0.6 || v > 1.6)) && !["y", "x"].some((k) => k in at && [end(k as "y", -0.6), end(k as "y", 0.6)].some((v) => Math.abs(v) > 400)) && !("rot" in at && Math.abs(f.rot ?? 0) > 120); };
    const sfx = [n.mid, ...(n.mids ?? [])].map((x) => (x ? cap.scroll?.[String(x)] : undefined)).find((f) => f && sane(f));
    if (sfx) { const a = `a${Object.keys(animations).length + 1}`; animations[a] = { kind: "scroll", o: 1, x: 0, y: 0, sc: 1, rot: 0, blur: 0, delay: 0, dur: 0, ease: "linear", fx: sfx }; out.sanim = a; }
    if (m && !out.anim) {
      const a = `a${Object.keys(animations).length + 1}`;
      if (m.loop) { if (n.r[2] > cap.width * 1.4 && Math.abs(m.speed ?? 0) > 5) animations[a] = { ...m, kind: "marquee" }; else if (Math.abs(m.spin ?? 0) > 5) animations[a] = { ...m, kind: "spin" }; else if (!sfx) { loops++; } }
      else if (m.dur > 2600) scrollish++;
      else animations[a] = { ...m, kind: "entrance", delay: m.onLoad && isFinite(loadMin) ? Math.max(0, m.delay - loadMin) : m.delay };
      if (animations[a]) out.anim = a;
    }
    if (c) out.c = c.map((k) => conv(k, sec));
    return out;
  };

  const tops = topSections(cap); let sn = 0; const sections: Site["sections"] = [];
  tops.forEach((n, i) => {
    if (n.href && /framer\.(com|link)/i.test(n.href)) return;
    const type = sectionType(n, i, tops, cap.width); const base = type === "header" || type === "footer" || type === "floating" ? type : "";
    let id: string = base || `s${++sn}`; for (let k = 2; sections.some((x) => x.id === id); k++) id = `${base}-${k}`;   // every section name is unique (it is its css class)
    sections.push({ id, type, root: conv(n, id) });
  });
  for (const sec of sections) {
    if (sec.type !== "header" && sec.type !== "footer") continue;
    const marks: IRNode[] = []; const find = (n: IRNode, inHome: boolean) => { const home = inHome || (n.kind === "link" && /^(\/|\.\/|#|index\.html)?$/.test(n.href ?? "x")); if (n.asset && (n.kind === "svg" || n.kind === "img")) { const a = assets[n.asset]; const wordmark = a.w > cap.width * 0.35 && a.w / Math.max(1, a.h) > 2; if (home || wordmark || (sec.type === "header" && a.w >= 40 && a.w / Math.max(1, a.h) > 1.8 && a.h <= 120)) marks.push(n); } for (const k of n.c ?? []) find(k, home); };
    find(sec.root, false); const pick = sec.type === "header" ? marks.slice(0, 1) : marks.filter((n) => assets[n.asset!].w > cap.width * 0.35 || marks.indexOf(n) === 0).slice(0, 2);
    for (const n of pick) { const a = assets[n.asset!]; a.logo = true; delete a.svg; }
  }
  // hover: changes found on the hovered element's parts are mapped to the IR nodes they ended up in
  const hoverWalk = (ns: MNode[]) => { for (const n of ns) { if (n.hover && n.mid) { const host = byMid.get(n.mid); if (host) host.hover = n.hover.filter((h) => !(h.prop === "transform" && Math.abs(scaleOf(h.from) - scaleOf(h.to)) < 0.01 && Math.abs(txOf(h.from) - txOf(h.to)) < 1)).map((h) => ({ ...h, target: byMid.get(h.mid)?.id })); } if (n.c) hoverWalk(n.c); } };
  hoverWalk(cap.root);

  // tokens: colours used 3+ times, the fonts by job, the corner radii used 3+ times, the page's most common entrance easing and duration
  const colorUse = new Map<string, number>(), fontUse = new Map<string, { n: number; big: number }>(), radUse = new Map<string, number>(), easeUse = new Map<string, number>(); const durs: number[] = [];
  const count = (ns: IRNode[]) => { for (const n of ns) { for (const k of [n.runs ? "color" : "", "backgroundColor", n.s.borderTopStyle ? "borderTopColor" : "", n.s.borderBottomStyle ? "borderBottomColor" : ""].filter(Boolean)) { const v = n.s[k]; if (v && rgb(v) && rgb(v)![3] > 0) colorUse.set(v, (colorUse.get(v) ?? 0) + 1); }
    if (n.runs) { const f = famOf(n.s.fontFamily); if (f && !/^(sans-serif|serif)$/i.test(f)) { const u = fontUse.get(f) ?? { n: 0, big: 0 }; u.n++; u.big = Math.max(u.big, px(n.s.fontSize)); fontUse.set(f, u); } for (const r of n.runs) { const rf = famOf(r.s.fontFamily); if (rf) { const u = fontUse.get(rf) ?? { n: 0, big: 0 }; u.n++; u.big = Math.max(u.big, px(r.s.fontSize ?? n.s.fontSize)); fontUse.set(rf, u); } } }
    if (n.s.borderTopLeftRadius) radUse.set(n.s.borderTopLeftRadius, (radUse.get(n.s.borderTopLeftRadius) ?? 0) + 1);
    if (n.c) count(n.c); } };
  count(sections.map((s) => s.root));
  for (const a of Object.values(animations)) if (a.kind === "entrance") { easeUse.set(a.ease, (easeUse.get(a.ease) ?? 0) + 1); durs.push(a.dur); }
  const colors: Record<string, string> = { bg: cap.bg };
  // the action colour: the most used ground of buttons and button-like links (a black-and-white reference still has one); the client's main colour goes here
  const btnUse = new Map<string, number>(); const btnWalk = (ns: IRNode[]) => { for (const n of ns) { if ((n.kind === "link" || n.kind === "button") && n.s.backgroundColor && rgb(n.s.backgroundColor)![3] > 0.5 && n.s.backgroundColor !== cap.bg) btnUse.set(n.s.backgroundColor, (btnUse.get(n.s.backgroundColor) ?? 0) + 1); if (n.c) btnWalk(n.c); } };
  btnWalk(sections.map((s) => s.root)); const pageL = lum(rgb(cap.bg) ?? [255, 255, 255]); const action = [...btnUse].sort((a, b) => b[1] * (0.15 + Math.abs(lum(rgb(b[0])!) - pageL) + sat(rgb(b[0])!)) - a[1] * (0.15 + Math.abs(lum(rgb(a[0])!) - pageL) + sat(rgb(a[0])!)))[0]?.[0]; if (action) colors.action = action;   // used often AND standing out from the page
  const used = [...colorUse].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);
  const neutrals = used.filter(([c]) => sat(rgb(c)!) < 0.12), brand = used.filter(([c]) => sat(rgb(c)!) >= 0.12);
  if (neutrals.length) colors.text = neutrals.slice().sort((a, b) => b[1] - a[1])[0][0];
  brand.slice(0, 4).forEach(([c], i) => { colors[["primary", "secondary", "accent", "accent-2"][i]] = c; });
  const darks = neutrals.filter(([c]) => lum(rgb(c)!) < 0.25 && c !== colors.text), lights = neutrals.filter(([c]) => lum(rgb(c)!) > 0.85 && c !== cap.bg);
  if (darks[0]) colors.dark = darks[0][0]; if (lights[0]) colors.light = lights[0][0];
  const fontsSorted = [...fontUse].sort((a, b) => b[1].n - a[1].n); const fonts: Record<string, string> = {};
  const heading = [...fontUse].sort((a, b) => b[1].big - a[1].big)[0]?.[0]; if (heading) fonts.heading = heading;
  const body = fontsSorted.find(([f]) => f !== heading)?.[0] ?? heading; if (body) fonts.body = body;
  const accent = fontsSorted.find(([f]) => f !== heading && f !== body)?.[0]; if (accent) fonts.accent = accent;
  const radius: Record<string, string> = {}; [...radUse].filter(([, n]) => n >= 3).map(([v]) => v).sort((a, b) => px(a) - px(b)).slice(0, 4).forEach((v, i, arr) => { radius[arr.length === 1 ? "md" : ["sm", "md", "lg", "xl"][i]] = v; });
  durs.sort((a, b) => a - b);
  const tokens: Tokens = { colors, fonts, radius, motion: { ease: [...easeUse].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "cubic-bezier(0.22, 1, 0.36, 1)", dur: durs[Math.floor(durs.length / 2)] ?? 700 } };

  const anims = Object.values(animations);
  const icons = Object.values(assets).filter((a) => a.svg).length; if (icons) report.push(`${icons} icons and drawings copied from the reference (SVG, cleaned of scripts).`);
  const logos = Object.values(assets).filter((a) => a.logo).length; if (logos) report.push(`${logos} logo places: the client's logo or name goes there (the reference's logo is never copied).`);
  const scr = anims.filter((a) => a.kind === "scroll").length, spins = anims.filter((a) => a.kind === "spin").length; if (scr || spins) report.push(`${scr} scroll-linked motions (parallax, scrubbed scale or fade) and ${spins} turning loops measured and rebuilt.`);
  report.push(`${anims.filter((a) => a.kind === "entrance").length} entrances, ${anims.filter((a) => a.kind === "marquee").length} moving strips and ${anims.filter((a) => a.kind === "counter").length} counters measured and rebuilt.`);
  const hoverN = sections.reduce((a, s) => a + countHover(s.root), 0); if (hoverN) report.push(`${hoverN} hover effects measured and rebuilt.`);
  if (loops) report.push(`${loops} looping or pointer-driven motions were seen but not rebuilt (only full-width moving strips are).`);
  if (scrollish) report.push(`${scrollish} long motions (over 2.6 s) were seen; the scroll-linked ones are rebuilt from the scroll pass.`);
  const vids = Object.values(assets).filter((a) => a.kind === "video").length; if (vids) report.push(`${vids} videos or canvases became placeholders (give a video file or a poster picture).`);
  report.push(`${Object.keys(assets).filter((k) => assets[k].kind === "image" && !assets[k].logo).length} pictures are placeholders of the same shape: the reference's own pictures are never copied.`);
  for (const f of o.platform?.features ?? []) report.push(`Needs a server: ${f.count} × ${f.kind}: ${f.needs}.`);

  const responsive: Site["responsive"] = {};
  const edges = edgesOf(cap.bps ?? []);
  for (const [label, rc] of Object.entries(o.responsive ?? {})) responsive[label] = breakpointOf(rc, sections, label === "phone" ? edges.phone : edges.tablet);
  if (Object.keys(responsive).length) report.push(`Layouts measured at ${Object.entries(responsive).map(([k, b]) => `${k} ${b.width}px (used up to ${b.edge}px)`).join(", ")}; content matched ${Object.values(responsive).map((b) => Object.values(b.nodes).filter((x) => !x.hidden).length).join(" and ")} parts.`);

  return {
    version: 1, project: { name: o.name ?? "Converted website", sourcePlatform: o.platform?.platform ?? "generic", url: cap.url, capturedAt: new Date().toISOString() },
    page: { width: cap.width, height: cap.height, pageHeight: cap.pageHeight, bg: cap.bg, fonts: cap.fonts },
    tokens, sections, content, assets, animations, responsive, compatibility: o.platform?.features ?? [], report,
  };
}
/** where tablet and phone layouts start, from the page's own breakpoints (defaults: 1199 and 809) */
export function edgesOf(bps: number[]): { tablet: number; phone: number } {
  const tab = bps.filter((b) => b >= 900 && b <= 1279).sort((a, b) => b - a)[0] ?? 1199; const ph = bps.filter((b) => b >= 560 && b < 900).sort((a, b) => b - a)[0] ?? 809;
  return { tablet: tab, phone: ph };
}
const scaleOf = (t: string) => { const m = t.match(/matrix\(([^,]+)/); return m ? parseFloat(m[1]) : 1; };
const txOf = (t: string) => { const m = t.match(/matrix\(([^)]+)\)/); return m ? parseFloat(m[1].split(",")[5]) || 0 : 0; };
const countHover = (n: IRNode): number => (n.hover?.length ? 1 : 0) + (n.c ?? []).reduce((a, k) => a + countHover(k), 0);

/** The text, picture and icon keys under a node, in order: the same content has the same keys at every width, even when the builder renders a
    separate tree per width (Framer does), so containers are matched by the content they hold. */
function leafKeys(ns: Array<MNode | IRNode>): Map<MNode | IRNode, string[]> {
  const seen = new Map<string, number>(); const out = new Map<MNode | IRNode, string[]>(); let img = 0, svg = 0, fld = 0;
  const walk = (n: MNode | IRNode): string[] => {
    let mine: string[] = [];
    if (n.runs) { const t = n.runs.map((r) => r.t).join("").replace(/\s+/g, " ").trim().slice(0, 60).toLowerCase(); const k = `t:${t}`; const i = (seen.get(k) ?? 0) + 1; seen.set(k, i); mine = [`${k}#${i}`]; }
    else if (n.kind === "img" || n.kind === "video") mine = [`i:${++img}`]; else if (n.kind === "svg") { const sv = (n as MNode).svg ?? ""; let h = 0; const body = sv.replace(/<defs>[\s\S]*?<\/defs>/, "").replace(/\s(fill|stroke|stroke-width|opacity)="[^"]*"/g, "").replace(/<defs>[\s\S]*?<\/defs>|href="#[^"]*"/g, ""); for (let i = 0; i < body.length; i++) h = (h * 31 + body.charCodeAt(i)) | 0; const k = sv ? `v:${h.toString(36)}` : `v:n${++svg}`; const i = (seen.get(k) ?? 0) + 1; seen.set(k, i); mine = [`${k}#${i}`]; }   // icons by their shape, not their order: one icon hidden at one width no longer shifts every later one else if (n.kind === "input") mine = [`f:${++fld}`];
    for (const k of (n.c ?? []) as Array<MNode | IRNode>) mine = mine.concat(walk(k));
    out.set(n, mine); return mine;
  };
  for (const n of ns) walk(n); return out;
}

/** A capture at another width matched to the desktop nodes by content (see leafKeys): for every desktop node, its box and styles there; content not seen at
    that width is hidden there. Containers holding the same content are paired outermost first. */
export function breakpointOf(rc: Capture, sections: Site["sections"], edge: number): Breakpoint {
  const nodes: Breakpoint["nodes"] = {};
  const dk = leafKeys(sections.map((s) => s.root)); const bk = leafKeys(topSections(rc));
  const byHash = new Map<string, MNode[]>(); for (const [n, keys] of bk) { if (!keys.length) continue; const h = keys.join("|"); byHash.set(h, [...(byHash.get(h) ?? []), n as MNode]); }
  const leafSeen = new Set<string>(); for (const keys of bk.values()) for (const k of keys) leafSeen.add(k);
  const used = new Map<string, number>();
  for (const [n, keys] of dk) {
    const d = n as IRNode; if (!keys.length) continue; const h = keys.join("|"); const list = byHash.get(h);
    if (list) { const i = used.get(h) ?? 0; const m = list[Math.min(i, list.length - 1)]; used.set(h, i + 1); nodes[d.id] = { r: m.r, s: m.s }; continue; }
    if (keys.every((k) => !leafSeen.has(k))) nodes[d.id] = { r: [0, 0, 0, 0], s: {}, hidden: true };
  }
  // what is left is matched by most of its content: an animated text (typing, a timer) reads differently at each width and must not break the match of everything around it
  const taken = new Set<MNode>(); for (const [n] of bk) if (Object.values(nodes).some((x) => x.r === (n as MNode).r)) taken.add(n as MNode);
  const byKey = new Map<string, MNode[]>(); for (const [n, keys] of bk) for (const k of keys.slice(0, 3)) byKey.set(k, [...(byKey.get(k) ?? []), n as MNode]);
  for (const [n, keys] of dk) {
    const d = n as IRNode; if (nodes[d.id] || !keys.length) continue;
    const mine = new Set(keys); let best: MNode | null = null, bestS = 0;
    for (const k of keys.slice(0, 3)) for (const c of byKey.get(k) ?? []) { if (taken.has(c)) continue; const ck = bk.get(c)!; let inter = 0; for (const x of ck) if (mine.has(x)) inter++; const sc = inter / (mine.size + ck.length - inter); if (sc > bestS) { bestS = sc; best = c; } }
    if (best && bestS >= 0.8) { nodes[d.id] = { r: best.r, s: best.s }; taken.add(best); }
  }
  return { width: rc.width, edge, nodes };
}
