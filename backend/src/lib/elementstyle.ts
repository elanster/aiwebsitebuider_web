import { parseDocument } from "htmlparser2";
import type { AnyNode, Element } from "domhandler";
import type { DraftFile } from "@/db/schema";
import { svgRanges } from "./draftassets";

/* Changing one element of a draft page from the editor's right-hand panel (colour, size, weight, alignment, background, corners) and
   related single-element changes (a video's address, an icon's colours). The browser says which element by its place in the page:
   the index of each ancestor among its element siblings, from <body> down, plus the tag names along the way. The server walks the
   same path in its own copy of the HTML and refuses if any tag name differs, so it can never change a different element.
   Only a short list of CSS properties with strictly checked values can be written, as an inline style on that element. */

const isEl = (n: AnyNode): n is Element => n.type === "tag" || n.type === "script" || n.type === "style";
const idx = (n: AnyNode) => n as unknown as { startIndex: number | null };

export type Loc = { start: number; openEnd: number };

/** Where an element's opening tag is in the HTML, from its path, or null when the path does not match this page. */
export function locate(html: string, path: number[], tags: string[]): Loc | null {
  if (!path.length || path.length !== tags.length || path.length > 40 || path.some((n) => !Number.isInteger(n) || n < 0)) return null;
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  const body = (function find(ns: AnyNode[]): Element | null { for (const n of ns) { if (!isEl(n)) continue; if (n.name === "body") return n; const f = find(n.children); if (f) return f; } return null; })(doc.children);
  let cur = body; if (!cur) return null;
  for (let d = 0; d < path.length; d++) {
    const next: Element | undefined = cur.children.filter(isEl)[path[d]];
    if (!next || next.name !== tags[d]) return null;
    cur = next;
  }
  const a = idx(cur).startIndex; if (a == null) return null;
  let q = "", i = a;
  for (; i < html.length; i++) { const ch = html[i]; if (q) { if (ch === q) q = ""; } else if (ch === '"' || ch === "'") q = ch; else if (ch === ">") break; }
  return i < html.length ? { start: a, openEnd: i } : null;
}

const COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%/]+\)|transparent|currentColor|white|black)$/i;
const SIZE = (max: number) => (v: string) => /^\d{1,3}(\.\d{1,2})?(px|rem|em|%)$/.test(v) && parseFloat(v) <= max;
const LENGTH = (max: number) => (v: string) => /^-?\d{1,3}(\.\d{1,2})?(px|rem|em|%)$/.test(v) && Math.abs(parseFloat(v)) <= max;
const SHORT = (max: number) => (v: string) => { const p = v.trim().split(/\s+/); return p.length >= 1 && p.length <= 4 && p.every((x) => x === "auto" || LENGTH(max)(x)); };
const LINE = (v: string) => v === "normal" || (/^\d{1,2}(\.\d{1,2})?$/.test(v) && parseFloat(v) <= 4) || LENGTH(200)(v);
const FONT = (v: string) => v.length <= 120 && /^[A-Za-z0-9\s,'"-]+$/.test(v) && /[A-Za-z]/.test(v) && !/url\(/i.test(v);
const SPACE = (v: string) => /^-?(0|[1-9]\d{0,2})(\.\d{1,2})?(px|rem|em)$/.test(v) && Math.abs(parseFloat(v)) <= 50;
const SHADOW = (v: string) => v === "none" || v.length <= 160 && (
  /^(?:inset\s+)?(?:-?\d{1,3}px\s+){2,3}(?:-?\d{1,3}px\s+)?(?:rgba?\([\d\s.,%/]+\)|#[0-9a-f]{3,8}|transparent)$/i.test(v)
  || /^(?:rgba?\([\d\s.,%/]+\)|#[0-9a-f]{3,8}|transparent)\s+(?:-?\d{1,3}px\s+){2,3}(?:-?\d{1,3}px\s+)?(?:inset)?$/i.test(v)
);
/** Two percentages from 0 to 100, like "30% 65%". */
const POS = (v: string) => { const m = /^(\d{1,3}(?:\.\d)?)% (\d{1,3}(?:\.\d)?)%$/.exec(v); return !!m && +m[1] <= 100 && +m[2] <= 100; };
/** A gradient the editor's gradient picker writes: linear at an angle, or radial, with 2 to 4 colour stops (each optionally at a percentage). Nothing else
    (no url(), no var(), no nested functions besides rgb/rgba) gets through. */
const STOP = String.raw`(?:#[0-9a-f]{3,8}|rgba?\([\d\s.,%/]+\)|transparent)(?:\s+\d{1,3}%)?`;
const GRADIENT_RE = new RegExp(String.raw`^(?:linear-gradient\((?:\d{1,3}deg,\s*)?|radial-gradient\((?:circle|ellipse)(?:\s+at\s+(?:center|top|bottom|left|right))?,\s*)${STOP}(?:,\s*${STOP}){1,3}\)$`, "i");
export const isGradient = (v: string) => v.length <= 240 && GRADIENT_RE.test(v);
/** Picture and box shapes, as fixed CSS: the editor sends only the shape's name. */
export const SHAPES: Record<string, Record<string, string | null>> = {
  none: { "border-radius": null, "clip-path": null, "aspect-ratio": null },
  rounded: { "border-radius": "24px", "clip-path": null, "aspect-ratio": null },
  circle: { "border-radius": "50%", "clip-path": null, "aspect-ratio": "1 / 1", "object-fit": "cover" },
  pill: { "border-radius": "999px", "clip-path": null, "aspect-ratio": null },
  arch: { "border-radius": "999px 999px 0 0", "clip-path": null, "aspect-ratio": "4 / 5", "object-fit": "cover" },
  blob: { "border-radius": "42% 58% 63% 37% / 41% 44% 56% 59%", "clip-path": null, "aspect-ratio": "1 / 1", "object-fit": "cover" },
  hexagon: { "border-radius": "0", "clip-path": "polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)", "aspect-ratio": "1 / 1", "object-fit": "cover" },
  diamond: { "border-radius": "0", "clip-path": "polygon(50% 0,100% 50%,50% 100%,0 50%)", "aspect-ratio": "1 / 1", "object-fit": "cover" },
  slant: { "border-radius": "0", "clip-path": "polygon(0 0,100% 0,100% 86%,0 100%)", "aspect-ratio": null },
};
/** Only properties the editor can write: each value is checked here before it reaches an HTML attribute. */
export const STYLE_PROPS: Record<string, { css: string; ok: (v: string) => boolean }> = {
  color: { css: "color", ok: (v) => COLOR.test(v) },
  background: { css: "background-color", ok: (v) => COLOR.test(v) },
  fontSize: { css: "font-size", ok: SIZE(300) },
  fontWeight: { css: "font-weight", ok: (v) => /^[1-9]00$/.test(v) },
  textAlign: { css: "text-align", ok: (v) => ["left", "center", "right", "justify"].includes(v) },
  borderRadius: { css: "border-radius", ok: SIZE(999) },
  fontFamily: { css: "font-family", ok: FONT },
  lineHeight: { css: "line-height", ok: LINE },
  letterSpacing: { css: "letter-spacing", ok: (v) => v === "normal" || SPACE(v) },
  padding: { css: "padding", ok: SHORT(300) },
  margin: { css: "margin", ok: SHORT(300) },
  borderWidth: { css: "border-width", ok: SHORT(50) },
  borderStyle: { css: "border-style", ok: (v) => ["none", "solid", "dashed", "dotted", "double"].includes(v) },
  borderColor: { css: "border-color", ok: (v) => COLOR.test(v) },
  boxShadow: { css: "box-shadow", ok: SHADOW },
  opacity: { css: "opacity", ok: (v) => /^(0|1|0?\.\d{1,2})$/.test(v) },
  textTransform: { css: "text-transform", ok: (v) => ["none", "uppercase", "lowercase", "capitalize"].includes(v) },
  fontStyle: { css: "font-style", ok: (v) => ["normal", "italic", "oblique"].includes(v) },
  textDecoration: { css: "text-decoration-line", ok: (v) => ["none", "underline", "line-through"].includes(v) },
  display: { css: "display", ok: (v) => ["block", "inline", "inline-block", "flex", "inline-flex", "grid", "none"].includes(v) },
  // a picture adjusted by pressing and dragging it in the editor: which part of the photo shows in its frame
  objectPosition: { css: "object-position", ok: POS },
  backgroundPosition: { css: "background-position", ok: POS },
  objectFit: { css: "object-fit", ok: (v) => ["cover", "contain", "fill"].includes(v) },
  // a picture or drawing made bigger or smaller with the editor's size slider (the height follows the width, so it keeps its shape)
  width: { css: "width", ok: (v) => (/^\d{1,4}px$/.test(v) && parseInt(v) >= 8 && parseInt(v) <= 2400) || (/^\d{1,3}%$/.test(v) && parseInt(v) <= 100) },
  height: { css: "height", ok: (v) => v === "auto" || (/^\d{1,4}px$/.test(v) && parseInt(v) >= 8 && parseInt(v) <= 2400) },
};

const STYLE_ATTR = /\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i;
/** Merges declarations into an opening tag's style attribute. A value of null removes that property. Values must already be checked. */
export function mergeStyleAttr(tag: string, decls: Record<string, string | null>): string {
  const m = tag.match(STYLE_ATTR); const map = new Map<string, string>();
  for (const part of (m?.[1] ?? m?.[2] ?? "").split(";")) { const c = part.indexOf(":"); if (c > 0) map.set(part.slice(0, c).trim().toLowerCase(), part.slice(c + 1).trim()); }
  for (const [k, v] of Object.entries(decls)) { if (v === null) map.delete(k); else map.set(k, v); }
  const css = [...map].map(([k, v]) => `${k}:${v}`).join(";");
  const attr = css ? ` style="${css}"` : "";
  if (m) return tag.replace(STYLE_ATTR, attr);
  return attr ? tag.replace(/\s*(\/?)>$/, `${attr}$1>`) : tag;
}

export type Result = { ok: true; files: DraftFile[] } | { ok: false; error: string };

/** Relative luminance of a #rgb or #rrggbb colour (WCAG). */
function luminance(hex: string): number {
  const h = hex.replace("#", ""); const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  const [r, g, b] = [0, 2, 4].map((i) => { const c = parseInt(full.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** White or near-black text, whichever reads better on this background (the higher contrast ratio). */
export function readableOn(hex: string): string {
  const l = luminance(hex); const onWhite = 1.05 / (l + 0.05), onDark = (l + 0.05) / (luminance("#111111") + 0.05);
  return onWhite >= onDark ? "#ffffff" : "#111111";
}
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const rgb = (hex: string) => { const h = hex.replace("#", ""); const f = h.length === 3 ? [...h].map((c) => c + c).join("") : h; return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)); };
/** `a` moved a share `t` of the way towards `b`. */
const mix = (a: string, b: string, t: number) => "#" + rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * t).toString(16).padStart(2, "0")).join("");
export const contrast = (a: string, b: string) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** Text that has its own colour from the site's colour settings (color: var(--muted) and the like) does not follow the section's text colour.
    For each such setting that would be hard to read on the new background (below 4.5:1), the section gets its own value:
    a shade of the same family that reads well (--accent-deep → --accent-bright), else a light or dark grey for muted text, else white or near-black.
    Settings that already read well get any earlier override removed, so the site's own colours come back. */
export function textVarFixes(files: DraftFile[], bg: string): Record<string, string | null> {
  const css = files.filter((f) => !f.b64 && /\.css$/i.test(f.path) && !/kit\.css$/i.test(f.path)).map((f) => f.content).join("\n");
  const root = new Map<string, string>();
  for (const block of css.match(/:root\s*\{[^}]*\}/g) ?? []) for (const m of block.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-f]{3,6})\b\s*[;}]/gi)) if (HEX.test(m[2])) root.set(m[1], m[2]);
  const used = new Set([...css.matchAll(/(?:^|[;{\s])color\s*:\s*var\(\s*(--[\w-]+)/gi)].map((m) => m[1]));
  const surfaces = new Set([...css.matchAll(/background(?:-color)?\s*:[^;}]*?var\(\s*(--[\w-]+)/gi)].map((m) => m[1]));
  const out: Record<string, string | null> = {}; const dark = readableOn(bg) === "#ffffff";
  // surfaces (page and card backgrounds) on the other side of light/dark from the new background turn into shades of it,
  // so a card or a button's text colour (often var(--bg)) still reads against them
  // a background colour that is also used for text (often --bg, the text on dark buttons) counts as a surface when its name says so
  const isSurface = (name: string) => (surfaces.has(name) && !used.has(name)) || /^--(bg|background|surface|paper|canvas|base|page)(-|$)/i.test(name);
  for (const name of new Set([...surfaces, ...used])) {
    if (!isSurface(name)) continue;   // a text colour: handled below
    const value = root.get(name); if (!value) continue;
    const light = luminance(value) > 0.4;
    out[name] = light === !dark ? null : name === "--bg" ? bg : mix(bg, dark ? "#ffffff" : "#000000", 0.07);
  }
  for (const name of used) {
    if (isSurface(name)) continue;
    const value = root.get(name); if (!value) continue;
    if (/^--on-/.test(name) || contrast(value, bg) >= 4.5) { out[name] = null; continue; }   // --on-accent is text on the accent colour, not on the section
    const family = name.slice(2).split("-")[0];
    const kin = [...root].filter(([n, v]) => n !== name && n.slice(2).split("-")[0] === family && contrast(v, bg) >= 4.5).sort((a, b) => contrast(b[1], bg) - contrast(a[1], bg))[0];
    const grey = dark ? "#cbd5e1" : "#475569";
    out[name] = kin ? `var(${kin[0]})` : /muted|soft|subtle|gr[ae]y|light|faint|secondary/i.test(name) && contrast(grey, bg) >= 4.5 ? grey : readableOn(bg);
  }
  // a setting that is the background behind fixed-colour text (.btn{background:var(--ink);color:#fff}) is left alone when the new value
  // would make that text unreadable: a visible button matters more than one more line of readable text
  const resolve = (v: string | null | undefined): string | null => { if (!v) return null; const m = /^var\((--[\w-]+)\)$/.exec(v); return m ? resolve(out[m[1]] ?? root.get(m[1])) : HEX.test(v) ? v : null; };
  for (const body of css.match(/\{[^{}]*\}/g) ?? []) {
    const fixed = /(?:[{;\s])color\s*:\s*(#[0-9a-f]{3,6})\b/i.exec(body)?.[1]; if (!fixed || !HEX.test(fixed)) continue;
    for (const m of body.matchAll(/background(?:-color)?\s*:[^;}]*?var\(\s*(--[\w-]+)/gi)) { const now = resolve(out[m[1]]); if (now && contrast(now, fixed) < 4.5) out[m[1]] = null; }
  }
  return out;
}

/** The class a site gives its own dark sections (.dark, .is-dark, .theme-dark…) when its stylesheet styles text and buttons inside one;
    used in place of colour overrides, so a dark section looks the way the site's designer made dark sections look. */
export function darkScope(files: DraftFile[]): string | null {
  const css = files.filter((f) => !f.b64 && /\.css$/i.test(f.path) && !/kit\.css$/i.test(f.path)).map((f) => f.content).join("\n");
  const counts = new Map<string, number>();
  for (const m of css.matchAll(/\.((?:is-|theme-|section-|section--|bg-|on-)?dark|inverse|inverted|invert)\s+[.#\w:[*>]/gi)) counts.set(m[1], (counts.get(m[1]) ?? 0) + 1);
  const best = [...counts].sort((a, b) => b[1] - a[1])[0];
  return best && best[1] >= 3 ? best[0] : null;
}

/** Adds and removes one class on an opening tag. */
function withClass(tag: string, add: string | null, remove: string | null): string {
  const m = /\sclass\s*=\s*("([^"]*)"|'([^']*)')/i.exec(tag);
  const list = (m ? m[2] ?? m[3] ?? "" : "").split(/\s+/).filter(Boolean).filter((c) => c !== remove && c !== add);
  if (add) list.push(add);
  if (m) return tag.replace(m[0], list.length ? ` class="${list.join(" ")}"` : "");
  return list.length ? tag.replace(/^<([a-z0-9-]+)/i, `<$1 class="${list.join(" ")}"`) : tag;
}
const withPage = (files: DraftFile[], page: string, fn: (html: string) => string | null): Result => {
  const f = files.find((x) => x.path === page && !x.b64); if (!f) return { ok: false, error: "That page was not found." };
  const next = fn(f.content); if (next === null) return { ok: false, error: "That part of the page could not be found any more. Click it again." };
  return { ok: true, files: files.map((x) => (x === f ? { ...x, content: next } : x)) };
};

/** Sets or clears style properties on one element. `props`: { color: "#e86a2a", fontSize: "32px", fontWeight: "" } (empty = remove). */
export function setElementStyle(files: DraftFile[], page: string, path: number[], tags: string[], props: Record<string, string>): Result {
  const decls: Record<string, string | null> = {};
  // a new background colour brings a readable text colour with it, unless one was chosen too (CMS-19)
  const bg = typeof props.background === "string" ? props.background.trim() : "";
  // the site's own dark-section class when it has one, else per-colour overrides; "No background" takes both off again
  const scope = darkScope(files); let addClass: string | null = null, removeClass: string | null = null;
  const clearVars = () => { for (const k of Object.keys(textVarFixes(files, "#ffffff"))) decls[k] = null; };
  if (props.color === undefined && HEX.test(bg)) {
    props = { ...props, color: readableOn(bg) };
    if (scope) { clearVars(); if (readableOn(bg) === "#ffffff") addClass = scope; else removeClass = scope; }
    else Object.assign(decls, textVarFixes(files, bg));
  } else if (props.background === "") { clearVars(); removeClass = scope; }
  for (const [k, raw] of Object.entries(props)) {
    if (k === "backgroundPhoto") {   // a section background picture (like the builders' "Replace background"): one of the site's own pictures, under a dark tint so text stays readable
      const v = String(raw).trim();
      if (!v) { decls["background-image"] = null; decls["background-size"] = null; decls["background-position"] = null; continue; }
      if (!/^(\.\.\/)*[a-z0-9][a-z0-9/_.-]{0,160}\.(jpe?g|png|webp|avif)$/i.test(v) || v.includes("..//")) return { ok: false, error: "That picture is not one of the site's pictures." };
      decls["background-image"] = `linear-gradient(rgba(0,0,0,.5),rgba(0,0,0,.5)),url('${v}')`; decls["background-size"] = "cover"; decls["background-position"] = "center"; decls["color"] = "#ffffff";
      continue;
    }
    if (k === "gradient" || k === "textGradient") {   // a gradient background, or gradient-filled text (the gradient shows through the letters)
      const v = String(raw).trim(); const text = k === "textGradient";
      if (v && !isGradient(v)) return { ok: false, error: "That gradient could not be used. Pick the colours again." };
      decls["background-image"] = v || null;
      if (text) { for (const c of ["-webkit-background-clip", "background-clip"]) decls[c] = v ? "text" : null; decls["-webkit-text-fill-color"] = v ? "transparent" : null; }
      continue;
    }
    if (k === "shape") {
      const s = SHAPES[String(raw).trim()]; if (!s) return { ok: false, error: "That shape is not available." };
      Object.assign(decls, s); continue;
    }
    const p = STYLE_PROPS[k]; if (!p) return { ok: false, error: `Cannot change “${k}”.` };
    const v = String(raw).trim(); if (!v) { decls[p.css] = null; continue; }
    if (!p.ok(v)) return { ok: false, error: `“${v}” is not a valid ${k.replace(/([A-Z])/g, " $1").toLowerCase()}.` };
    decls[p.css] = v;
  }
  if (!Object.keys(decls).length) return { ok: false, error: "Nothing to change." };
  return withPage(files, page, (html) => {
    const l = locate(html, path, tags); if (!l) return null;
    let tag = mergeStyleAttr(html.slice(l.start, l.openEnd + 1), decls);
    if (addClass || removeClass) tag = withClass(tag, addClass, removeClass);
    return html.slice(0, l.start) + tag + html.slice(l.openEnd + 1);
  });
}

/** Changes one address attribute (a video's src, a link's href) on one element. The caller has already checked the value. */
export function setElementAttr(files: DraftFile[], page: string, path: number[], tags: string[], name: "src" | "href", value: string): Result {
  return withPage(files, page, (html) => {
    const l = locate(html, path, tags); if (!l) return null;
    const tag = html.slice(l.start, l.openEnd + 1);
    return html.slice(0, l.start) + mergeAttrs(tag, { [name]: value }) + html.slice(l.openEnd + 1);
  });
}

const escAttr = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Sets, replaces or clears named attributes on an opening tag. An empty value removes the attribute. */
export function mergeAttrs(tag: string, attrs: Record<string, string>): string {
  let out = tag;
  for (const [name, raw] of Object.entries(attrs)) {
    const re = new RegExp(`(\\s${name.replace(/[^a-z-]/gi, "")}\\s*=\\s*)(?:"[^"]*"|'[^']*')`, "i");
    if (!raw) { out = out.replace(re, ""); continue; }
    const value = `"${escAttr(raw)}"`;
    out = re.test(out) ? out.replace(re, `$1${value}`) : out.replace(/\s*(\/?)>$/, ` ${name}=${value}$1>`);
  }
  return out;
}

/** Text-only attributes (image alt, link target/rel, accessible names) the editor may write. No event handlers or addresses. */
const ATTRS: Record<string, { ok: (v: string) => boolean; label: string }> = {
  alt: { ok: (v) => v.length <= 180 && !/[<>]/.test(v), label: "alternative text" },
  title: { ok: (v) => v.length <= 180 && !/[<>]/.test(v), label: "title" },
  "aria-label": { ok: (v) => v.length <= 180 && !/[<>]/.test(v), label: "accessible name" },
  target: { ok: (v) => ["_self", "_blank", "_parent", "_top"].includes(v), label: "link target" },
  rel: { ok: (v) => v.length <= 80 && /^[a-z\s]+$/i.test(v) && v.split(/\s+/).every((x) => ["noopener", "noreferrer", "nofollow", "sponsored", "ugc"].includes(x)), label: "link relationship" },
};
/** Sets checked text attributes on one element (used for image SEO and link accessibility). */
export function setElementAttrs(files: DraftFile[], page: string, path: number[], tags: string[], attrs: Record<string, string>): Result {
  const clean: Record<string, string> = {};
  for (const [name, raw] of Object.entries(attrs)) {
    const spec = ATTRS[name]; if (!spec) return { ok: false, error: `Cannot change “${name}”.` };
    const v = String(raw).trim(); if (v && !spec.ok(v)) return { ok: false, error: `“${v.slice(0, 40)}” is not valid ${spec.label}.` };
    clean[name] = v;
  }
  if (!Object.keys(clean).length) return { ok: false, error: "Nothing to change." };
  return withPage(files, page, (html) => {
    const l = locate(html, path, tags); if (!l) return null;
    return html.slice(0, l.start) + mergeAttrs(html.slice(l.start, l.openEnd + 1), clean) + html.slice(l.openEnd + 1);
  });
}

/** Recolours an inline icon: every explicit fill/stroke colour inside it becomes `color`; an icon that uses currentColor gets `color` on itself. */
export function recolorSvg(files: DraftFile[], page: string, index: number, color: string): Result {
  if (!COLOR.test(color)) return { ok: false, error: "That is not a valid colour." };
  return withPage(files, page, (html) => {
    const r = svgRanges(html)[index]; if (!r) return null;
    let svg = html.slice(r[0], r[1]); let n = 0;
    svg = svg.replace(/(\s(?:fill|stroke)\s*=\s*)(["'])(?!none|currentColor|url\()([^"']*)\2/gi, (_m, p: string, q: string) => { n++; return `${p}${q}${color}${q}`; });
    svg = svg.replace(/((?:fill|stroke)\s*:\s*)(?!none|currentColor|url\()([^;"']+)/gi, (_m, p: string) => { n++; return `${p}${color}`; });
    const open = svg.match(/^<svg\b(?:"[^"]*"|'[^']*'|[^'">])*>/)?.[0] ?? "";
    if (open) svg = mergeStyleAttr(open, { color }) + svg.slice(open.length);
    return html.slice(0, r[0]) + svg + html.slice(r[1]) + (n ? "" : "");
  });
}
