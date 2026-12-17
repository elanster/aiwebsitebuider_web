import { createHash } from "node:crypto";
import { parseDocument } from "htmlparser2";
import type { AnyNode, Element } from "domhandler";
import type { DraftFile } from "@/db/schema";
import { DESIGN_RULES } from "./masterprompt";
import { askAI } from "./ai";
import { mergeAttrs, mergeStyleAttr } from "./elementstyle";
import { builtInStandards } from "./designkits";
import { siteMotionNote } from "./motionkit";

/* 4 styles per section. For one section of a draft page the AI writes three alternative designs (B, C, D; A is the current one),
   the person compares all four side by side and picks one. Nothing is added to the website for the switching itself: a chosen
   style simply replaces the section's HTML, and its CSS goes into the site's stylesheet inside a marked block. Every selector of
   a variant is forced under its own class, so a variant can never restyle the rest of the page. One AI call per request. */

export type SectionInfo = { index: number; tag: string; label: string; kind: string; start: number; end: number; hash: string };
export type Variant = { key: "B" | "C" | "D"; name: string; html: string; css: string; scope: string; kept: number };

const BLOCK = new Set(["header", "nav", "section", "footer", "aside", "article"]);
const WRAP = new Set(["main", "div"]);
const SKIP = new Set(["script", "style", "noscript", "link", "meta", "svg", "template"]);
const isEl = (n: AnyNode): n is Element => n.type === "tag";
const pos = (n: AnyNode) => n as unknown as { startIndex: number | null; endIndex: number | null };
const text = (n: AnyNode): string => (n.type === "text" ? (n as unknown as { data: string }).data : isEl(n) && !SKIP.has(n.name) ? n.children.map(text).join(" ") : "");
const flat = (s: string) => s.replace(/\s+/g, " ").trim();
const hashOf = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 12);
const first = (el: Element, names: string[]): Element | null => { for (const c of el.children) { if (!isEl(c)) continue; if (names.includes(c.name)) return c; const d = first(c, names); if (d) return d; } return null; };

export function kindOf(tag: string, id: string, cls: string, heading: string, firstBlock: boolean): string {
  const s = `${id} ${cls} ${heading}`.toLowerCase();
  if (tag === "footer") return "footer"; if (tag === "nav" || tag === "header") return "header";
  const rules: [string, RegExp][] = [["hero", /hero|banner|masthead|jumbotron/], ["events", /event|calendar|schedule|upcoming/], ["gallery", /gallery|photos?|portfolio|work/], ["testimonials", /testimonial|review|stories|quote/],
    ["faq", /faq|questions/], ["pricing", /pricing|plans|price/], ["contact", /contact|visit us|find us|get in touch/], ["team", /team|staff|people|leaders|pastor/], ["services", /services|ministr|programs?|offer|what we/],
    ["about", /about|story|mission|who we/], ["news", /news|blog|articles|sermons?|latest/], ["cta", /cta|call-to-action|join|give|donate|subscribe|newsletter/]];
  for (const [k, re] of rules) if (re.test(s)) return k;
  return firstBlock ? "hero" : "generic";
}

/** The page's blocks (header, hero, sections, footer…) in source order, with their exact position in the HTML. */
export function listSections(html: string): SectionInfo[] {
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  const body = (function find(ns: AnyNode[]): Element | null { for (const n of ns) { if (isEl(n)) { if (n.name === "body") return n; const f = find(n.children); if (f) return f; } } return null; })(doc.children);
  if (!body) return [];
  const out: SectionInfo[] = [];
  const add = (el: Element) => {
    const { startIndex: a, endIndex: b } = pos(el); if (a == null || b == null) return;
    const h = first(el, ["h1", "h2", "h3"]); const heading = h ? flat(text(h)) : "";
    const cls = (el.attribs.class ?? ""), id = el.attribs.id ?? "";
    const raw = html.slice(a, b + 1);
    // 16 Dec (Lumen): a copied site's footer is a plain box, not <footer>: the block with the copyright line is the footer (new sections go above it)
    let kind = kindOf(el.name, id, cls, heading, out.length === 0 || (out.length === 1 && out[0].kind === "header"));
    if (kind !== "header" && /©|&copy;|all rights reserved/i.test(raw) && raw.length < 60_000) kind = "footer";
    out.push({ index: out.length, tag: el.name, label: kind === "footer" && !heading ? "Footer" : !heading && out.length === 0 && (raw.match(/<a\b/g) ?? []).length >= 3 ? "Top bar" : (heading || [id, cls.split(/\s+/)[0]].find((w) => w && /^[a-z]+(-[a-z]+)*$/i.test(w) && !/^(p|part|box|group|div)$/i.test(w.split("-")[0])) || flat(text(el)).split(" ").slice(0, 6).join(" ") || (first(el, ["img", "picture", "video"]) ? "Picture" : el.name)).slice(0, 48), kind, start: a, end: b + 1, hash: hashOf(raw) });
  };
  const walk = (el: Element, depth: number) => {
    for (const c of el.children) {
      if (!isEl(c) || SKIP.has(c.name)) continue;
      if (BLOCK.has(c.name)) add(c);
      else if (WRAP.has(c.name) && depth < 3) {
        const inner = c.children.some((k) => isEl(k) && (BLOCK.has(k.name) || (WRAP.has(k.name) && first(k, [...BLOCK]))));
        if (inner) walk(c, depth + 1); else if (c.name === "div" && (first(c, ["h1", "h2", "h3"]) || flat(text(c)).length > 60)) add(c);
      }
    }
  };
  walk(body, 0);
  // 16 Dec (Lumen, a copied Framer page): its sections are plain boxes nested many levels deep, so only 3 blocks were found and a new section
  // could not be put in the middle. Then the box that holds the most section-like children (each with its own heading) is found, and each of
  // its children is a block; the blocks found before that lie outside it (top bar, hero, footer) stay.
  const heads = (n: Element) => !!first(n, ["h1", "h2", "h3"]);
  if (out.length < 6) {
    let best: Element | null = null, bestN = 2;
    const look = (el: Element) => { const kids = el.children.filter((k): k is Element => isEl(k) && !SKIP.has(k.name));
      const n = kids.filter(heads).length; if (n > bestN) { best = el; bestN = n; } kids.forEach(look); };
    look(body);
    if (best) {
      const b = best as Element; const { startIndex: s0, endIndex: e0 } = pos(b);
      if (s0 != null && e0 != null) {
        const keep = out.filter((o) => o.end <= s0 || o.start > e0);
        out.length = 0; out.push(...keep);
        for (const k of b.children) if (isEl(k) && !SKIP.has(k.name) && (heads(k) || flat(text(k)).length > 20 || first(k, ["img", "picture", "video"]))) add(k);
        out.sort((x, y) => x.start - y.start); out.forEach((o, i) => { o.index = i; });
      }
    }
  }
  return out;
}

const IDEAS: Record<string, [string, string, string]> = {
  header: ["centred logo with links split to its left and right", "minimal bar that opens a full-screen menu", "two-row header: contact strip above, main links below"],
  hero: ["full-bleed picture with the headline over a soft shade", "split screen: words on one side, picture on the other", "type-led: very large headline with the key facts in a strip under it"],
  events: ["date-led list with big day numbers", "month grid like a calendar", "horizontal row of picture cards"],
  gallery: ["uneven mosaic of pictures", "one large picture with a strip of small ones", "evenly spaced grid with generous gaps"],
  testimonials: ["one large quote with a portrait", "three short quotes in staggered columns", "quotes in a single calm column with names to the side"],
  faq: ["two columns: the question list on the left, answers on the right", "open list with questions as headings", "grouped by topic with a short heading each"],
  pricing: ["side-by-side plans with the recommended one raised", "a comparison table", "one plan per row with the price on the right"],
  contact: ["details on the left, form on the right", "large map-style panel with a floating details card", "stacked: details strip above a wide form"],
  team: ["portrait grid with name and role", "one featured person with a short letter, others small beside", "row of round portraits with details below"],
  services: ["picture tiles of different sizes", "tabs: one tab per item", "plain list with a small drawing, one line and a link each"],
  about: ["short story beside one large picture", "story in a narrow column with a pull-out fact strip", "timeline of the main moments"],
  news: ["featured item large, the rest as a list", "even grid of cards", "simple dated list"],
  cta: ["centred statement with one button", "split: reason on the left, button panel on the right", "full-width coloured band with the button inline"],
  footer: ["four columns with details", "centred and minimal", "large closing call-to-action above small links"],
  generic: ["split layout with the picture on the opposite side", "single narrow column with a large lead", "uneven two-column grid with a pull-out fact"],
};

export const VARIANT_SYSTEM = `You redesign ONE section of a finished website into three alternative layouts.
${DESIGN_RULES}
Section rules: keep every word, link, image path and form field of the current section; change only composition, spacing, type scale and image treatment. The three alternatives must be clearly different from the current section and from each other, not recolours. Use the site's CSS variables (var(--name)) for colour, font and radius; never invent a new palette. Output ONE root element per alternative, with the same tag as the current section. No <script>, <style>, <link>, inline event handlers, or external URLs. In the CSS, every selector must start with the alternative's own class, mobile first, with one @media (min-width: 760px) layer.`;

const rootVars = (css: string) => { const m = css.match(/:root\s*\{[^}]*\}/); return m ? m[0].replace(/\s+/g, " ").slice(0, 1400) : ""; };
/** The CSS custom properties and base font rules the AI should design against (from the page's first stylesheet). */
export function styleContext(files: DraftFile[], page: string): string {
  const html = files.find((f) => f.path === page)?.content ?? "";
  // every local stylesheet the page links to (the first link is often Google Fonts or the motion kit, which hold none of the site's colours)
  const css = [...html.matchAll(/<link[^>]+rel=["']?stylesheet[^>]*>/gi)].map((m) => m[0].match(/href=["']([^"']+)["']/i)?.[1] ?? "")
    .filter((h) => h && !/^([a-z]+:|\/\/)/i.test(h)).map((h) => files.find((f) => f.path === resolveFrom(page, h))?.content ?? "").reverse().join("\n");
  return rootVars(css) || (css.match(/body\s*\{[^}]*\}/)?.[0].replace(/\s+/g, " ").slice(0, 600) ?? "");
}
const resolveFrom = (page: string, rel: string) => { const out: string[] = []; for (const s of ((page.includes("/") ? page.slice(0, page.lastIndexOf("/") + 1) : "") + rel.split(/[?#]/)[0]).split("/")) { if (s === "." || s === "") continue; if (s === "..") out.pop(); else out.push(s); } return out.join("/"); };

const newScope = (key: string) => `sv${Math.random().toString(36).slice(2, 6)}${key.toLowerCase()}`;

export function buildVariantPrompt(o: { brand?: string; kind?: string; tone?: string; color?: string; sectionKind: string; page: string; html: string; context: string; scopes: Record<string, string> }): string {
  const ideas = IDEAS[o.sectionKind] ?? IDEAS.generic;
  return `Brand: ${[o.brand, o.kind].filter(Boolean).join(", ") || "this business"}.${o.tone ? ` Tone: ${o.tone}.` : ""}${o.color ? ` Brand colour ${o.color}.` : ""}
Site CSS variables and base: ${o.context || "(none found; use sensible neutral values)"}
Section kind: ${o.sectionKind}, on ${o.page}.
Alternatives (class to put on the root and start every CSS selector with):
B (.${o.scopes.B}): ${ideas[0]}
C (.${o.scopes.C}): ${ideas[1]}
D (.${o.scopes.D}): ${ideas[2]}
Current section:
${o.html.length > 9000 ? o.html.slice(0, 9000) + "\n<!-- …cut -->" : o.html}

Reply in exactly this format and nothing else:
=== B ===
<html>
=== CSS ===
<css>
=== C ===
…
=== D ===
…
=== END ===`;
}

export function parseVariants(reply: string): { key: "B" | "C" | "D"; html: string; css: string }[] {
  const out: { key: "B" | "C" | "D"; html: string; css: string }[] = [];
  for (const m of reply.matchAll(/=== ([BCD]) ===\s*([\s\S]*?)\s*=== CSS ===\s*([\s\S]*?)\s*(?==== [BCD] ===|=== END ===|$)/g)) {
    const strip = (s: string) => s.replace(/^```[a-z]*\s*/i, "").replace(/\s*```\s*$/, "").trim();
    out.push({ key: m[1] as "B" | "C" | "D", html: strip(m[2]), css: strip(m[3]) });
  }
  return out;
}

/* ---- safety: a variant may only contain markup and CSS that cannot run code, load outside content or restyle the page ---- */
const BAD_TAG = /^(script|iframe|object|embed|link|style|meta|base|frame|frameset)$/i;
function checkHtml(html: string): string | null {
  if (!html || html.length > 30_000) return "empty or too large";
  const doc = parseDocument(html, { withStartIndices: true });
  const roots = doc.children.filter((n) => isEl(n) || (n.type === "text" && flat(text(n)) !== ""));
  if (roots.length !== 1 || !isEl(roots[0])) return "must be exactly one root element";
  let bad: string | null = null;
  (function walk(n: AnyNode) {
    if (bad || !isEl(n)) return;
    if (BAD_TAG.test(n.name)) { bad = `<${n.name}> is not allowed`; return; }
    for (const [k, v] of Object.entries(n.attribs)) {
      if (/^on/i.test(k) || k === "srcdoc" || k === "formaction") { bad = `attribute ${k} is not allowed`; return; }
      if (/^(href|src|poster|action|xlink:href)$/i.test(k) && /^\s*(javascript|vbscript|data:text)/i.test(v)) { bad = "script address"; return; }
      if (/^(src|poster)$/i.test(k) && /^\s*(https?:)?\/\//i.test(v)) { bad = "outside picture"; return; }
    }
    n.children.forEach(walk);
  })(roots[0]);
  return bad;
}

/** Puts every selector under `.scope`. Rules for html/body/:root, @font-face, @keyframes, @import and outside url()s are dropped. */
export function scopeCss(css: string, scope: string): string {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/url\(\s*(['"]?)(?:https?:)?\/\/[^)]*\)/gi, "none").replace(/expression\s*\(|javascript:|behavior\s*:|-moz-binding/gi, "");
  const rules = (s: string): string => {
    let out = "", i = 0;
    while (i < s.length) {
      const open = s.indexOf("{", i); if (open < 0) break;
      let depth = 1, j = open + 1; while (j < s.length && depth) { if (s[j] === "{") depth++; else if (s[j] === "}") depth--; j++; }
      const prelude = s.slice(i, open).trim(), inner = s.slice(open + 1, j - 1); i = j;
      if (!prelude) continue;
      if (prelude.startsWith("@")) { if (/^@(media|supports)\b/i.test(prelude)) { const r = rules(inner); if (r) out += `${prelude}{${r}}`; } continue; }
      const sels: string[] = []; let d = 0, cur = "";
      for (const ch of prelude) { if (ch === "(") d++; else if (ch === ")") d--; if (ch === "," && d === 0) { sels.push(cur); cur = ""; } else cur += ch; }
      sels.push(cur);
      const kept = sels.map((x) => x.trim()).filter((x) => x && !/^(html|body|:root|\*)(?![\w-])/i.test(x)).map((x) => (x.startsWith(`.${scope}`) && !/^[\w-]/.test(x.slice(scope.length + 1)) ? x : `.${scope} ${x}`));
      if (kept.length && inner.trim()) out += `${kept.join(",")}{${inner.trim()}}`;
    }
    return out;
  };
  return rules(src);
}

/** Adds the scope class (and the original id) to the root element's opening tag. */
function tagRoot(html: string, scope: string, id: string): string {
  return html.replace(/^\s*<([a-zA-Z][\w-]*)((?:\s[^>]*?)?)(\/?)>/, (_m, name: string, attrs: string, slash: string) => {
    let a = attrs;
    a = /\sclass\s*=/.test(a) ? a.replace(/(\sclass\s*=\s*)(["'])(.*?)\2/, (_x, p, q, v) => `${p}${q}${v} ${scope}${q}`) : `${a} class="${scope}"`;
    if (id && !/\sid\s*=/.test(a)) a += ` id="${id}"`;
    return `<${name}${a}${slash}>`;
  });
}

const words = (s: string) => new Set(flat(s.replace(/<[^>]+>/g, " ")).toLowerCase().match(/[\p{L}\p{N}']{3,}/gu) ?? []);
/** What share of the current section's words the variant still has (so the person is told when a style rewrote the text). */
export const keptShare = (orig: string, next: string) => { const a = words(orig); if (!a.size) return 1; const b = words(next); let n = 0; for (const w of a) if (b.has(w)) n++; return n / a.size; };

/** Asks the AI for B, C and D of one section. Variants that fail the safety checks are left out. */
export async function generateVariants(o: { files: DraftFile[]; page: string; section: SectionInfo; brand?: string; kind?: string; tone?: string; color?: string }): Promise<{ variants: Variant[]; original: string }> {
  const html = o.files.find((f) => f.path === o.page)!.content;
  const original = html.slice(o.section.start, o.section.end);
  const scopes = { B: newScope("B"), C: newScope("C"), D: newScope("D") };
  const ideas = IDEAS[o.section.kind] ?? IDEAS.generic;
  const { text: reply, truncated } = await askAI({ system: VARIANT_SYSTEM, maxTokens: 12000, timeoutMs: 150_000,
    messages: [{ role: "user", content: buildVariantPrompt({ brand: o.brand, kind: o.kind, tone: o.tone, color: o.color, sectionKind: o.section.kind, page: o.page, html: original, context: styleContext(o.files, o.page), scopes }) }] });
  const id = html.slice(o.section.start, o.section.end).match(/^<[a-z0-9]+[^>]*?\sid=["']([^"']+)["']/i)?.[1] ?? "";
  const out: Variant[] = [];
  for (const v of parseVariants(reply)) {
    const scope = scopes[v.key]; const bad = checkHtml(v.html); if (bad) continue;
    const h = tagRoot(v.html, scope, id), css = scopeCss(v.css, scope);
    if (!css) continue;
    out.push({ key: v.key, name: ideas["BCD".indexOf(v.key)], html: h, css, scope, kept: Math.round(keptShare(original, h) * 100) });
  }
  if (!out.length) throw new Error(truncated ? "The AI ran out of room for this section. Try a smaller section." : "The AI did not return usable designs. Try again.");
  return { variants: out, original };
}

/* ---- applying a chosen style ---- */
const BLOCK_RE = /\n?\/\* sv:([a-z0-9]+) \*\/[\s\S]*?\/\* \/sv \*\/\n?/g;
const cssBlock = (scope: string, css: string) => `\n/* sv:${scope} */\n${css}\n/* /sv */\n`;

/** The style blocks of variants that no page uses any more (a section that was restyled again) are removed, so the stylesheet does not grow. */
function pruneBlocks(files: DraftFile[]): DraftFile[] {
  const htmlAll = files.filter((f) => !f.b64 && /\.html?$/i.test(f.path)).map((f) => f.content.replace(BLOCK_RE, "")).join("\n");   // the blocks themselves do not count as "use"
  const prune = (s: string) => s.replace(BLOCK_RE, (m, scope: string) => (htmlAll.includes(scope) ? m : ""));
  return files.map((f) => (f.b64 || !/\.(css|html?)$/i.test(f.path) ? f : (() => { const c = prune(f.content); return c === f.content ? f : { ...f, content: c }; })()));
}

export function applyVariant(files: DraftFile[], page: string, section: SectionInfo, original: string, v: { html: string; css: string; scope: string }): { ok: true; files: DraftFile[]; pages: number } | { ok: false; error: string } {
  const src = files.find((f) => f.path === page && !f.b64); if (!src) return { ok: false, error: "That page was not found." };
  if (src.content.slice(section.start, section.end) !== original) return { ok: false, error: "The page changed since these styles were made. Make them again." };
  const href = src.content.match(/<link[^>]+rel=["']?stylesheet[^>]*>/i)?.[0].match(/href=["']([^"']+)["']/i)?.[1];
  const cssPath = href && !/^([a-z]+:|\/\/)/i.test(href) ? resolveFrom(page, href) : "";
  const cssFile = cssPath ? files.find((f) => f.path === cssPath && !f.b64) : undefined;
  let pages = 0;
  const block = cssBlock(v.scope, v.css);
  let next = files.map((f) => {
    if (f.b64) return f;
    if (cssFile && f.path === cssFile.path) return { ...f, content: f.content + block };
    if (!/\.html?$/i.test(f.path) || !f.content.includes(original)) return f;
    pages++;
    let c = f.content.split(original).join(v.html);
    if (!cssFile) c = c.includes("</head>") ? c.replace("</head>", `<style>${block}</style></head>`) : `<style>${block}</style>` + c;
    return { ...f, content: c };
  });
  if (!pages) return { ok: false, error: "Could not place the new style on the page." };
  next = pruneBlocks(next);
  return { ok: true, files: next, pages };
}

/** Re-checks a variant that came back from the browser before it is saved (the browser is not trusted). */
export function recheckVariant(v: { html: string; css: string; scope: string }): string | null {
  if (!/^sv[a-z0-9]{4}[bcd]$/.test(v.scope)) return "bad style id";
  const bad = checkHtml(v.html); if (bad) return bad;
  if (!v.html.includes(v.scope)) return "style class missing";
  if (scopeCss(v.css, v.scope) !== v.css) return "style rules are not scoped";
  return null;
}

/* ---- single-section actions from the editor's right-hand panel ---- */
type Res = { ok: true; files: DraftFile[] } | { ok: false; error: string };
const pageOf = (files: DraftFile[], page: string) => files.find((f) => f.path === page && !f.b64);
const swapPage = (files: DraftFile[], page: string, content: string) => files.map((f) => (f.path === page && !f.b64 ? { ...f, content } : f));

/** Swaps a section with the one next to it. Only neighbouring sections can be swapped, and the footer stays last. */
function swapOnce(html: string, index: number, dir: "up" | "down"): string | { error: string } {
  const secs = listSections(html); const a = secs[dir === "up" ? index - 1 : index], b = secs[dir === "up" ? index : index + 1];
  if (!a || !b) return { error: dir === "up" ? "It is already first." : "It is already last." };
  const between = html.slice(a.end, b.start);
  if (between.trim() !== "") return { error: "These two parts are not next to each other in the page, so they cannot be swapped." };
  if (a.kind === "footer" || b.kind === "footer") return { error: "The footer stays at the bottom." };
  const A = html.slice(a.start, a.end), B = html.slice(b.start, b.end);
  return html.slice(0, a.start) + B + between + A + html.slice(b.end);
}

/** Moves a section up, down, to the top or to the bottom. "first"/"last" repeat the same safe neighbour swap. */
export function moveSection(files: DraftFile[], page: string, index: number, dir: "up" | "down" | "first" | "last"): Res {
  const f = pageOf(files, page); if (!f) return { ok: false, error: "That page was not found." };
  if (dir === "up" || dir === "down") {
    const r = swapOnce(f.content, index, dir);
    return typeof r === "string" ? { ok: true, files: swapPage(files, page, r) } : { ok: false, error: r.error };
  }
  const secs = listSections(f.content); if (!secs[index]) return { ok: false, error: "That part of the page was not found. Click it again." };
  const last = dir === "last" ? (secs[secs.length - 1]?.kind === "footer" ? secs.length - 2 : secs.length - 1) : 0;
  if (index === last) return { ok: false, error: dir === "first" ? "It is already first." : "It is already last." };
  let html = f.content, at = index;
  while (at !== last) {
    const step = at > last ? "up" : "down";
    const r = swapOnce(html, at, step); if (typeof r !== "string") return { ok: false, error: r.error };
    html = r; at += step === "up" ? -1 : 1;
  }
  return { ok: true, files: swapPage(files, page, html) };
}

/** Puts a second copy of a section straight after itself. Element ids in the copy get a suffix so the page keeps valid ids. */
export function duplicateSection(files: DraftFile[], page: string, index: number): Res {
  const f = pageOf(files, page); if (!f) return { ok: false, error: "That page was not found." };
  const s = listSections(f.content)[index]; if (!s) return { ok: false, error: "That part of the page was not found. Click it again." };
  const used = new Set([...f.content.matchAll(/\sid\s*=\s*(["'])([^"']+)\1/gi)].map((m) => m[2]));
  let raw = f.content.slice(s.start, s.end); let n = 0;
  for (const m of [...raw.matchAll(/\sid\s*=\s*(["'])([^"']+)\1/gi)]) {
    const id = m[2]; let next = `${id}-copy${++n}`; while (used.has(next)) next = `${id}-copy${++n}`;
    used.add(next);
    raw = raw.replace(new RegExp(`(\\sid\\s*=\\s*)(["'])${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\2`, "gi"), (_x, p: string, q: string) => `${p}${q}${next}${q}`);
  }
  const before = f.content.slice(0, s.end).replace(/[ \t]*$/, ""), after = f.content.slice(s.end).replace(/^[ \t]*\r?\n/, "");
  return { ok: true, files: swapPage(files, page, `${before}\n${raw}${after}`) };
}

const ROOT_TAG = /^<[a-zA-Z][\w-]*(?:\s[^>]*?)?\/?>/;
const attrOf = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}\\s*=\\s*(["'])([^"']*)\\1`, "i"))?.[2] ?? "";

/** Hides or shows a section in place: the markup is kept, with a marked inline display rule and the old display value saved. */
export function toggleSection(files: DraftFile[], page: string, index: number, hide: boolean): Res {
  const f = pageOf(files, page); if (!f) return { ok: false, error: "That page was not found." };
  const s = listSections(f.content)[index]; if (!s) return { ok: false, error: "That part of the page was not found. Click it again." };
  const raw = f.content.slice(s.start, s.end); const open = ROOT_TAG.exec(raw)?.[0];
  if (!open) return { ok: false, error: "That part of the page could not be changed." };
  let tag = open;
  if (hide) {
    if (attrOf(tag, "data-el-hidden")) return { ok: false, error: "It is already hidden." };
    const display = (() => { const m = /\sstyle\s*=\s*(["'])([^"']*)\1/i.exec(tag)?.[2] ?? ""; return /(?:^|;)display\s*:\s*([^;]+)/i.exec(m)?.[1]?.trim() ?? ""; })();
    tag = mergeAttrs(tag, { "data-el-hidden": "1", ...(display ? { "data-el-display": display } : {}) });
    tag = mergeStyleAttr(tag, { display: "none" });
  } else {
    if (!attrOf(tag, "data-el-hidden")) return { ok: false, error: "It is not hidden." };
    const display = attrOf(tag, "data-el-display");
    tag = mergeAttrs(tag, { "data-el-hidden": "", "data-el-display": "" });
    tag = mergeStyleAttr(tag, { display: display || null });
  }
  return { ok: true, files: swapPage(files, page, f.content.slice(0, s.start) + tag + raw.slice(open.length) + f.content.slice(s.end)) };
}

/** Removes a section from the page (History can bring it back). */
export function deleteSection(files: DraftFile[], page: string, index: number): Res {
  const f = pageOf(files, page); if (!f) return { ok: false, error: "That page was not found." };
  const s = listSections(f.content)[index]; if (!s) return { ok: false, error: "That part of the page was not found. Click it again." };
  const before = f.content.slice(0, s.start).replace(/[ \t]*$/, ""), after = f.content.slice(s.end).replace(/^[ \t]*\r?\n/, "");
  return { ok: true, files: swapPage(files, page, before + after) };
}

/** Copy or cut and paste: one section (from any page of this draft) goes after section `after` of `to` (null: the end of the main area,
    above the footer). `hash` is the section's hash when it was copied: if the original changed since, nothing is pasted. Ids in the copy are
    renamed when the target page already uses them. A cut removes the original in the same step (one step in History). Headers and footers
    are not pasted: each page has one, and Add > Header & Footer replaces it. */
export function pasteSection(files: DraftFile[], from: { page: string; index: number; hash?: string }, to: { page: string; after: number | null }, cut: boolean): Res {
  const src = pageOf(files, from.page); if (!src) return { ok: false, error: "The page you copied from was not found." };
  const s = listSections(src.content)[from.index];
  if (!s || (from.hash && s.hash !== from.hash)) return { ok: false, error: "The section you copied has changed or moved since. Copy it again." };
  if (s.kind === "header" || s.kind === "footer" || s.tag === "header" || s.tag === "footer" || s.tag === "nav") return { ok: false, error: "A header or footer cannot be pasted. Use Add > Header & Footer to change it." };
  let raw = src.content.slice(s.start, s.end);
  const same = from.page === to.page;
  if (cut && same && (to.after === from.index || to.after === from.index - 1)) return { ok: true, files };   // it would land where it already is
  // the original goes first when cutting, so the target position is read from the page as it will be
  let cur = cut ? (deleteSection(files, from.page, from.index) as { ok: true; files: DraftFile[] }).files : files;
  const t = pageOf(cur, to.page); if (!t) return { ok: false, error: "That page was not found." };
  if (!cut || !same) {
    const used = new Set([...t.content.matchAll(/\sid\s*=\s*(["'])([^"']+)\1/gi)].map((m) => m[2])); let n = 0;
    for (const m of [...raw.matchAll(/\sid\s*=\s*(["'])([^"']+)\1/gi)]) {
      const id = m[2]; if (!used.has(id)) { used.add(id); continue; }
      let next = `${id}-copy${++n}`; while (used.has(next)) next = `${id}-copy${++n}`; used.add(next);
      raw = raw.replace(new RegExp(`(\\sid\\s*=\\s*)(["'])${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\2`, "gi"), (_x, p: string, q: string) => `${p}${q}${next}${q}`);
    }
  }
  const after = to.after === null ? null : cut && same && to.after > from.index ? to.after - 1 : to.after;
  const secs = listSections(t.content); let at: number;
  if (after === null) { const foot = secs.find((x) => x.kind === "footer" || x.tag === "footer"); const main = /<\/main\s*>/i.exec(t.content); at = main ? main.index : foot ? foot.start : -1; }
  else { const x = secs[after]; if (!x) return { ok: false, error: "That place on the page was not found. Reload and try again." }; at = x.kind === "footer" || x.tag === "footer" ? x.start : x.end; }
  if (at < 0) return { ok: false, error: "Could not find a place to paste it on that page." };
  cur = swapPage(cur, to.page, `${t.content.slice(0, at).replace(/[ \t]*$/, "")}\n${raw}\n${t.content.slice(at).replace(/^[ \t]*\r?\n/, "")}`);
  return { ok: true, files: cur };
}

export const INSTRUCT_SYSTEM = `You change ONE section of a finished website exactly as the client asks, and nothing else.
${DESIGN_RULES}
Section rules: change only what was asked; keep every other word, link, image path and form field. Keep every animation attribute (data-cms-anim, data-cms-anim-opts, data-reveal, data-stagger, data-mask, data-parallax, data-tilt, data-words, data-count and any other data-* attribute) on the elements you keep, and give a new element that replaces an animated one the same attributes; the site's own scripts read them, so animation stays working. Output ONE root element with the same tag as the current section. No <script>, <style>, <link>, inline event handlers or external URLs. Use the site's CSS variables (var(--name)) for colour, font and radius. In the CSS, every selector starts with the given class.
Reply in exactly this format and nothing else:
=== B ===
<html>
=== CSS ===
<css>
=== END ===`;

/** The AI changes one section as asked (one AI call, only that section is sent). Returns the new section and its scoped CSS, ready for applyVariant(). */
export async function instructSection(o: { files: DraftFile[]; page: string; section: SectionInfo; instruction: string; brand?: string; tone?: string }): Promise<{ variant: Variant; original: string }> {
  const html = o.files.find((f) => f.path === o.page)!.content; const original = html.slice(o.section.start, o.section.end);
  const scope = newScope("B"); const id = original.match(/^<[a-z0-9]+[^>]*?\sid=["']([^"']+)["']/i)?.[1] ?? "";
  const prompt = `${o.brand ? `Brand: ${o.brand}.${o.tone ? ` Voice: ${o.tone}.` : ""}\n` : ""}Site CSS variables and base: ${styleContext(o.files, o.page) || "(none found)"}
Class for the root element and for every CSS selector: .${scope}
Section kind: ${o.section.kind}, on ${o.page}.
Current section:
${original.length > 9000 ? original.slice(0, 9000) + "\n<!-- …cut -->" : original}
${siteMotionNote(o.files) ? "\n" + siteMotionNote(o.files) + "\n" : ""}
The client asks: ${o.instruction.replace(/\s+/g, " ").trim().slice(0, 500)}`;
  const { text: reply, truncated } = await askAI({ system: INSTRUCT_SYSTEM + builtInStandards(), maxTokens: 8000, timeoutMs: 120_000, messages: [{ role: "user", content: prompt }] });
  const v = parseVariants(reply)[0];
  if (!v) throw new Error(truncated ? "The AI ran out of room for this section." : "The AI did not return a usable change. Try again, or say it differently.");
  const bad = checkHtml(v.html); if (bad) throw new Error(`The AI's change could not be used (${bad}). Try again.`);
  const h = tagRoot(v.html, scope, id), css = scopeCss(v.css, scope);
  return { variant: { key: "B", name: "As asked", html: h, css: css || `.${scope}{}`, scope, kept: Math.round(keptShare(original, h) * 100) }, original };
}
