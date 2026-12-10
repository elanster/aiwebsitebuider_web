import { parseDocument } from "htmlparser2";
import type { AnyNode, Element } from "domhandler";
import type { DraftFile } from "@/db/schema";
import { listSections } from "./sectionstyles";
import { SECTION_LIBRARY } from "./sections";
import { insertSection } from "./sectioninsert";
import { bindTokens, siteTokens } from "./sitetokens";
import { mergeAttrs } from "./elementstyle";
import { addKitModules } from "./motionkit";

/* Page management for a draft: add, rename, change the address of, duplicate, hide and delete whole pages, edit a page's search details, and
   manage the navigation menu. A draft is a set of plain files, so a page is an .html file; the menu is the links inside <nav> (or <header>)
   on every page. Everything here works on the file list and returns a new one; the route saves it through commitDraft, so each change is one
   step in History. Pictures and other shared files are never deleted with a page. The order of pages and which are hidden (kept as drafts)
   live in the draft's `source` (see PageState). */

export type PageState = { order: string[]; status: Record<string, "draft"> };
export const readState = (source: unknown): PageState => {
  const s = (source && typeof source === "object" ? (source as { pages?: Partial<PageState> }).pages : null) ?? {};
  return { order: Array.isArray(s.order) ? s.order.filter((x): x is string => typeof x === "string") : [], status: s.status && typeof s.status === "object" ? { ...s.status } : {} };
};
export const withState = (source: unknown, st: PageState) => ({ ...((source && typeof source === "object" ? source : {}) as object), pages: st });
/** A published page moved (renamed, or deleted → home page): the old address is kept in the SEO settings, so publishing leaves a page there that sends visitors
    and search engines on. Earlier moves to the old address now go to the new one; nothing is kept for a page that was never published. */
export function withRedirect(source: unknown, from: string, to: string): { source: object; kept: boolean } {
  const src = (source && typeof source === "object" ? source : {}) as { seo?: Record<string, unknown>; published?: Record<string, string> };
  type R = { from: string; to: string }; const seo = { ...(src.seo ?? {}) };
  let list = ((Array.isArray(seo.redirects) ? seo.redirects : []) as R[]).filter((r) => r.from !== to).map((r) => (r.to === from ? { ...r, to } : r));
  const kept = !!src.published?.[from];
  if (kept) list = [...list.filter((r) => r.from !== from), { from, to }];
  return { source: { ...src, seo: { ...seo, redirects: list.slice(-200) } }, kept };
}

const isHtml = (p: string) => /\.html?$/i.test(p);
const isEl = (n: AnyNode): n is Element => n.type === "tag";
const pos = (n: AnyNode) => n as unknown as { startIndex: number | null; endIndex: number | null };
const flat = (s: string) => s.replace(/\s+/g, " ").trim();
const textOf = (n: AnyNode): string => (n.type === "text" ? (n as unknown as { data: string }).data : isEl(n) && !/^(script|style|svg|template)$/.test(n.name) ? n.children.map(textOf).join(" ") : "");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const unesc = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
/** A menu link's words become `label`, without touching its markup. Every piece of text inside the link is a version of its label (builder sites keep one per
    screen size and a second one for the hover swap), so each gets the new words; spacing around them stays. Searching the raw HTML for the old words cut the
    opening tag of a box inside a Framer link and broke the page layout. A link with no text (an icon) is left as it is. */
export function setAnchorText(a: string, label: string): string {
  const doc = parseDocument(a, { withStartIndices: true, withEndIndices: true }); const spots: { s: number; e: number; lead: string; tail: string }[] = [];
  const walk = (n: AnyNode) => {
    if (n.type === "text") { const d = (n as unknown as { data: string }).data; const p = pos(n); if (d.trim() && p.startIndex != null && p.endIndex != null) spots.push({ s: p.startIndex, e: p.endIndex + 1, lead: /^\s*/.exec(d)![0], tail: /\s*$/.exec(d)![0] }); return; }
    if (isEl(n) && !/^(script|style|svg|template|noscript)$/.test(n.name)) n.children.forEach(walk);
  };
  doc.children.forEach(walk);
  let out = a; for (const x of spots.sort((p, q) => q.s - p.s)) out = out.slice(0, x.s) + x.lead + esc(label) + x.tail + out.slice(x.e);
  return out;
}
const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/") + 1) : "");
const SLUG = /^[a-z0-9][a-z0-9-]{0,60}$/;
export const slugOf = (path: string) => path.replace(/^.*\//, "").replace(/\.html?$/i, "");
export const htmlPages = (files: DraftFile[]) => files.filter((f) => !f.b64 && isHtml(f.path));
export function homePath(files: DraftFile[]): string {
  const h = htmlPages(files); return h.find((f) => f.path === "index.html")?.path ?? h.find((f) => !f.path.includes("/"))?.path ?? h[0]?.path ?? "index.html";
}

/** Where a link written on `from` points inside the site (a page path), or null for outside addresses, mail, phone and same-page anchors. */
export function resolveLink(from: string, href: string, have?: Set<string>): string | null {
  const h = href.trim(); if (!h || /^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(h)) return null;
  let bare = h.split(/[?#]/)[0]; if (!bare) return null;
  bare = bare.startsWith("/") ? bare.slice(1) : dirOf(from) + bare;
  const out: string[] = []; for (const s of bare.split("/")) { if (s === ".") continue; if (s === "..") out.pop(); else out.push(s); }
  let p = out.join("/"); if (!p || p.endsWith("/")) p += "index.html";
  if (!/\.[a-z0-9]+$/i.test(p.split("/").pop()!)) { if (!have || have.has(p + ".html")) p += ".html"; else if (have.has(p + "/index.html")) p += "/index.html"; }
  return p;
}
/** How a page on `from` writes a link to `to`. */
export function relHref(from: string, to: string): string {
  const a = dirOf(from).split("/").filter(Boolean), b = to.split("/"); const file = b.pop()!;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return [...Array(a.length - i).fill(".."), ...b.slice(i), file].join("/");
}

/* ---------- search details ---------- */
const META_RE = (attr: "name" | "property", key: string) => new RegExp(`<meta\\b(?=[^>]*\\b${attr}\\s*=\\s*["']${key}["'])[^>]*>`, "i");
const getMeta = (html: string, attr: "name" | "property", key: string) => { const m = META_RE(attr, key).exec(html)?.[0]; return m ? unesc(/\scontent\s*=\s*"([^"]*)"|\scontent\s*=\s*'([^']*)'/i.exec(m)?.slice(1).find((x) => x !== undefined) ?? "") : ""; };
function setMeta(html: string, attr: "name" | "property", key: string, content: string): string {
  const re = META_RE(attr, key); const m = re.exec(html);
  if (!content) return m ? html.replace(re, "").replace(/\n[ \t]*\n/g, "\n") : html;
  if (m) return html.replace(re, mergeAttrs(m[0], { content }));
  const tag = `<meta ${attr}="${key}" content="${esc(content)}">`;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `  ${tag}\n</head>`) : html;
}
const titleOf = (html: string) => unesc(flat(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? ""));
function setTitle(html: string, title: string): string {
  const t = `<title>${esc(title)}</title>`;
  if (/<title[^>]*>[\s\S]*?<\/title>/i.test(html)) return html.replace(/<title[^>]*>[\s\S]*?<\/title>/i, t);
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `  ${t}\n</head>`) : html;
}
const canonicalOf = (html: string) => /<link\b(?=[^>]*\brel\s*=\s*["']canonical["'])[^>]*\bhref\s*=\s*["']([^"']*)["']/i.exec(html)?.[1] ?? "";

export type PageMeta = { title: string; description: string; noindex: boolean; ogTitle: string; ogDescription: string; ogImage: string; canonical: string };
export function readMeta(html: string): PageMeta {
  return { title: titleOf(html), description: getMeta(html, "name", "description"), noindex: /noindex/i.test(getMeta(html, "name", "robots")), ogTitle: getMeta(html, "property", "og:title"),
    ogDescription: getMeta(html, "property", "og:description"), ogImage: getMeta(html, "property", "og:image"), canonical: canonicalOf(html) };
}
export type MetaPatch = { title?: string; description?: string; noindex?: boolean; ogTitle?: string; ogDescription?: string; ogImage?: string };
export function writeMeta(html: string, p: MetaPatch): string {
  let h = html;
  if (p.title !== undefined) { h = setTitle(h, p.title); if (getMeta(h, "name", "twitter:title")) h = setMeta(h, "name", "twitter:title", p.title); }
  if (p.description !== undefined) { h = setMeta(h, "name", "description", p.description); if (getMeta(h, "name", "twitter:description")) h = setMeta(h, "name", "twitter:description", p.description); if (getMeta(h, "property", "og:description") || p.ogDescription !== undefined) { /* handled below */ } }
  if (p.noindex !== undefined) h = setMeta(h, "name", "robots", p.noindex ? "noindex, nofollow" : "");
  if (p.ogTitle !== undefined) h = setMeta(h, "property", "og:title", p.ogTitle);
  else if (p.title !== undefined && getMeta(h, "property", "og:title")) h = setMeta(h, "property", "og:title", p.title);
  if (p.ogDescription !== undefined) h = setMeta(h, "property", "og:description", p.ogDescription);
  else if (p.description !== undefined && getMeta(h, "property", "og:description")) h = setMeta(h, "property", "og:description", p.description);
  if (p.ogImage !== undefined) h = setMeta(h, "property", "og:image", p.ogImage);
  return h;
}

/* ---------- the menu ---------- */
type NavItem = { start: number; end: number; raw: string; href: string; target: string | null; label: string; parent: Element | null; aStart: number; aEnd: number; cta: boolean };

/** Menu links of one page: every link to another page of the site inside a <nav> (or, when the page has no <nav>, inside a <header>). */
function navItems(html: string, from: string, have: Set<string>): NavItem[] {
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  const holders: Element[] = [];
  const walk = (ns: AnyNode[], pick: string) => { for (const n of ns) { if (!isEl(n)) continue; if (n.name === pick) holders.push(n); else walk(n.children, pick); } };
  walk(doc.children, "nav"); if (!holders.length) walk(doc.children, "header");
  const out: NavItem[] = []; const seen = new Set<Element>();
  const scan = (el: Element) => {
    for (const c of el.children) {
      if (!isEl(c)) continue;
      if (c.name === "a" && c.attribs.href !== undefined && !seen.has(c) && !/(^|[ _-])(logo|brand|site-title|skip)/i.test(c.attribs.class ?? "") && !c.children.some((k) => isEl(k) && /brand-wordmark/.test(k.attribs?.class ?? ""))) {
        const t = resolveLink(from, c.attribs.href, have); if (t && have.has(t)) {
          seen.add(c); const ap = pos(c); const par = c.parent as Element | null;
          const wrap = par && par.name === "li" && par.children.filter(isEl).filter((k) => k.name === "a").length === 1 && par.children.filter(isEl)[0] === c ? par : null;
          const w = wrap ?? c, wp = pos(w);
          if (ap.startIndex != null && ap.endIndex != null && wp.startIndex != null && wp.endIndex != null)
            out.push({ start: wp.startIndex, end: wp.endIndex + 1, raw: html.slice(wp.startIndex, wp.endIndex + 1), href: c.attribs.href, target: t, label: flat(textOf(c)), parent: w.parent as Element | null, aStart: ap.startIndex, aEnd: ap.endIndex + 1,
              // a button-style link (class names, or a builder's button: a variant name such as "Primary"/"Light" or a drawn border)
              cta: /\b(btn|button|cta)\b/i.test(c.attribs.class ?? "") || /^(button|cta|primary|secondary|light|dark|filled|outline)\b/i.test(c.attribs["data-framer-name"] ?? "") || c.attribs["data-border"] === "true" });
        }
      }
      scan(c);
    }
  };
  for (const h of holders) scan(h);
  return out.sort((a, b) => a.start - b.start);
}
const have = (files: DraftFile[]) => new Set(files.map((f) => f.path));

/** The menu as the home page shows it: page paths with their labels, in order. */
export function menuOf(files: DraftFile[]): { path: string; label: string }[] {
  const home = files.find((f) => f.path === homePath(files)); if (!home) return [];
  const seen = new Set<string>(); const out: { path: string; label: string }[] = [];
  for (const it of navItems(home.content, home.path, have(files))) if (it.target && !seen.has(it.target) && isHtml(it.target)) { seen.add(it.target); out.push({ path: it.target, label: it.label || slugOf(it.target) }); }
  return out;
}

const edit = (files: DraftFile[], fn: (f: DraftFile) => string | null): DraftFile[] => files.map((f) => { if (f.b64 || !isHtml(f.path)) return f; const next = fn(f); return next === null || next === f.content ? f : { ...f, content: next }; });
const cleanIndent = (html: string, a: number, b: number) => html.slice(0, a).replace(/[ \t]*$/, "") + html.slice(b).replace(/^[ \t]*\r?\n/, "");

/** Takes a page out of the menu on every page. The page itself stays. */
export function removeFromMenu(files: DraftFile[], target: string): DraftFile[] {
  const h = have(files);
  return edit(files, (f) => {
    const items = navItems(f.content, f.path, h).filter((i) => i.target === target).sort((a, b) => b.start - a.start);
    let html = f.content, lastStart = Infinity;
    for (const i of items) { if (i.end > lastStart) continue; html = cleanIndent(html, i.start, i.end); lastStart = i.start; }
    return html;
  });
}

const stripActive = (raw: string) => raw.replace(/\saria-current\s*=\s*(["'])page\1/gi, "").replace(/\sclass\s*=\s*(["'])([^"']*)\1/gi, (_m, q: string, c: string) => {
  const k = c.split(/\s+/).filter((x) => x && !/^(active|current|is-active|is-current|current-menu-item)$/i.test(x)).join(" "); return k ? ` class=${q}${k}${q}` : "";
});
/** Puts a page in the menu on every page that has one: a copy of an existing menu item (so it looks the same), placed before a final button-style item. */
export function addToMenu(files: DraftFile[], target: string, label: string): DraftFile[] {
  const h = have(files);
  return edit(files, (f) => {
    if (f.path === target && !navItems(f.content, f.path, h).length) return null;
    const items = navItems(f.content, f.path, h); if (!items.length) return null;
    if (items.some((i) => i.target === target)) return null;
    // A menu link with the same words that jumps to a spot on another page ("Services" → index.html#services) now opens the new page instead,
    // so the menu does not show the same name twice.
    const same = items.filter((i) => !i.cta && i.label.toLowerCase() === flat(label).toLowerCase() && i.href.includes("#")).sort((x, y) => y.aStart - x.aStart);
    if (same.length) {
      let html = f.content;
      for (const i of same) { const a = html.slice(i.aStart, i.aEnd); const gt = a.indexOf(">") + 1; html = html.slice(0, i.aStart) + mergeAttrs(a.slice(0, gt), { href: relHref(f.path, target) }) + a.slice(gt) + html.slice(i.aEnd); }
      return html;
    }
    const plain = items.filter((i) => !i.cta); const src = plain[plain.length - 1] ?? items[items.length - 1];
    let raw = stripActive(src.raw);
    const newHref = relHref(f.path, target);
    const a = raw.slice(src.aStart - src.start, src.aEnd - src.start);
    let na = mergeAttrs(a.slice(0, a.indexOf(">") + 1), { href: newHref, target: "", rel: "" }) + a.slice(a.indexOf(">") + 1);
    na = setAnchorText(na, label);
    raw = raw.slice(0, src.aStart - src.start) + na + raw.slice(src.aEnd - src.start);
    const at = src.cta ? src.start : src.end;
    const lineStart = f.content.lastIndexOf("\n", src.start - 1) + 1; const indent = /^[ \t]*$/.test(f.content.slice(lineStart, src.start)) ? f.content.slice(lineStart, src.start) : "";
    return f.content.slice(0, at) + (src.cta ? `${raw}\n${indent}` : `\n${indent}${raw}`) + f.content.slice(at);
  });
}
/** Adds a page to every menu bar that already lists pages, not only to the first one: a copied Framer site keeps one bar per breakpoint
    (desktop, tablet, phone, and a second "spacer" copy of each), and an edit to a single bar leaves the other breakpoints without the link. */
export function addToMenus(files: DraftFile[], target: string, label: string): DraftFile[] {
  const h = have(files);
  return edit(files, (f) => {
    let html = f.content; let changed = false; let m: RegExpExecArray | null;
    const re = /<nav\b[\s\S]*?<\/nav>/gi; const blocks: { start: number; end: number; text: string }[] = [];
    while ((m = re.exec(html))) blocks.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
    for (const b of blocks.slice().reverse()) {
      const links = navItems(b.text, f.path, h).filter((i) => i.target && isHtml(i.target));
      if (links.length < 2) continue;   // a brand-only bar (the phone bar) is not where the page list lives
      const once = addToMenu([{ ...f, content: b.text }], target, label)[0].content;
      if (once === b.text) continue;
      html = html.slice(0, b.start) + once + html.slice(b.end); changed = true;
    }
    return changed ? html : null;
  });
}
/** One link per page in each menu bar. A copied Framer bar keeps a separate copy of the links for every breakpoint, and adding an entry can leave the
    same page listed twice (once as a plain link, once as a button); only the first of each page stays, so the bar reads like a menu and not a list of repeats. */
export function dedupeMenus(files: DraftFile[]): DraftFile[] {
  const h = have(files);
  return edit(files, (f) => {
    let html = f.content; let changed = false; let m: RegExpExecArray | null;
    const re = /<nav\b[\s\S]*?<\/nav>/gi; const blocks: { start: number; end: number; text: string }[] = [];
    while ((m = re.exec(html))) blocks.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
    for (const b of blocks.slice().reverse()) {
      const seen = new Set<string>(); const kill: NavItem[] = [];
      for (const i of navItems(b.text, f.path, h).sort((a, c) => a.start - c.start)) {
        if (!i.target || !isHtml(i.target)) continue;
        if (seen.has(i.target)) kill.push(i); else seen.add(i.target);
      }
      if (!kill.length) continue;
      let block = b.text;
      for (const i of kill.sort((a, c) => c.start - a.start)) block = block.slice(0, i.start) + block.slice(i.end);
      html = html.slice(0, b.start) + block + html.slice(b.end); changed = true;
    }
    return changed ? html : null;
  });
}
/** Gives the menu entries of a page a new label on every page. */
export function relabelMenu(files: DraftFile[], target: string, label: string): DraftFile[] {
  const h = have(files);
  return edit(files, (f) => {
    // a button in the menu keeps its own words ("Book a demo" that links to the pricing page is not renamed "Pricing")
    const items = navItems(f.content, f.path, h).filter((i) => i.target === target && !i.cta && i.label && i.label !== label).sort((a, b) => b.aStart - a.aStart);
    let html = f.content;
    for (const i of items) { const a = html.slice(i.aStart, i.aEnd); html = html.slice(0, i.aStart) + setAnchorText(a, label) + html.slice(i.aEnd); }
    return html;
  });
}
/* ---- Dropdowns. A page can sit UNDER another page in the menu: the parent's entry becomes a button that opens a small panel holding the parent page
   ("Services overview") and its sub-pages. The markup is the motion kit's ready dropdown (data-menu / data-menu-button / data-menu-panel): it opens on
   click and on hover, closes on Escape or a click outside, and folds flat inside the phone menu. One level deep, like most site menus. ---- */
const inPanel = (el: Element | null): Element | null => { for (let e = el; e; e = e.parent as Element | null) { if (e.attribs && e.attribs["data-menu-panel"] !== undefined) return e; } return null; };
const groupOf = (el: Element | null): Element | null => { for (let e = el; e; e = e.parent as Element | null) { if (e.attribs && e.attribs["data-menu"] !== undefined) return e; } return null; };
const spanOf = (html: string, el: Element) => { const p = pos(el); return p.startIndex != null && p.endIndex != null ? { start: p.startIndex, end: p.endIndex + 1, raw: html.slice(p.startIndex, p.endIndex + 1) } : null; };
const plainA = (raw: string) => { const a = /<a\b[\s\S]*?<\/a>/i.exec(raw)?.[0] ?? raw; return stripActive(a); };

/** Which page each sub-page sits under in the home page's menu: { "team.html": "about.html" }. */
export function menuParents(files: DraftFile[]): Record<string, string> {
  const home = files.find((f) => f.path === homePath(files)); if (!home) return {};
  const out: Record<string, string> = {}; const items = navItems(home.content, home.path, have(files));
  for (const i of items) {
    const panel = inPanel(i.parent); if (!panel || !i.target) continue;
    const first = items.find((x) => x.target && inPanel(x.parent) === panel);
    if (first && first.target && first.target !== i.target) out[i.target] = first.target;
  }
  return out;
}

/** Puts `target` under `parent` in every menu (the parent's entry turns into a dropdown the first time), or, with parent null, back on the top level. */
export function nestInMenu(files: DraftFile[], target: string, parent: string | null, label?: string): { ok: true; files: DraftFile[] } | { ok: false; error: string } {
  const h = have(files);
  if (parent === target) return { ok: false, error: "A page cannot sit under itself." };
  if (parent && menuParents(files)[parent]) return { ok: false, error: "That page is itself inside a dropdown. Choose a page on the top level of the menu." };
  if (parent && !menuOf(files).some((m) => m.path === parent)) return { ok: false, error: "That page is not in the menu. Add it to the menu first." };
  if (parent && Object.values(menuParents(files)).includes(target)) return { ok: false, error: "That page has its own dropdown. Move its sub-pages out first." };
  const name = label || menuOf(files).find((m) => m.path === target)?.label || slugOf(target);
  // 1) out of wherever it is now; a dropdown left with only its own page turns back into a plain link
  let next = removeFromMenu(files, target);
  next = edit(next, (f) => {
    const doc = parseDocument(f.content, { withStartIndices: true, withEndIndices: true }); const groups: Element[] = [];
    const walk = (ns: AnyNode[]) => { for (const n of ns) if (isEl(n)) { if (n.attribs["data-menu"] !== undefined && n.attribs["data-cms-drop"] !== undefined) groups.push(n); walk(n.children); } }; walk(doc.children);
    let html = f.content;
    for (const g of groups.reverse()) {
      const s = spanOf(f.content, g); if (!s) continue; const links = s.raw.match(/<a\b[\s\S]*?<\/a>/gi) ?? [];
      if (links.length === 1) html = html.slice(0, s.start) + links[0].replace(/\sdata-cms-overview(="")?/, "") + html.slice(s.end);
    }
    return html;
  });
  if (!parent) return { ok: true, files: addToMenus(next, target, name) };
  // 2) into the parent's dropdown on every page that lists the parent
  next = edit(next, (f) => {
    const items = navItems(f.content, f.path, h); const p = items.find((i) => i.target === parent && !i.cta && (!inPanel(i.parent) || groupOf(i.parent)?.attribs["data-cms-drop"] !== undefined)); if (!p) return null;
    const childA = setAnchorText(mergeAttrs(`<a href="">`, { href: relHref(f.path, target), ...(f.path === target ? { "aria-current": "page" } : {}) }) + "x</a>", name);
    const g = groupOf(p.parent);
    if (g && g.attribs["data-cms-drop"] !== undefined) {   // the dropdown is already there: the new page goes at the end of its panel
      const panelEl = (function find(ns: AnyNode[]): Element | null { for (const n of ns) if (isEl(n)) { if (n.attribs["data-menu-panel"] !== undefined) return n; const r = find(n.children); if (r) return r; } return null; })(g.children);
      const ps = panelEl && spanOf(f.content, panelEl); if (!ps) return null;
      const close = ps.raw.lastIndexOf("</"); return f.content.slice(0, ps.start + close) + childA + f.content.slice(ps.start + close);
    }
    // the parent's own link becomes the dropdown's button (same classes, so it looks like the other menu words) and the first line of its panel
    const a = f.content.slice(p.aStart, p.aEnd); const cls = /\sclass\s*=\s*["']([^"']*)["']/i.exec(a)?.[1] ?? "";
    const current = /aria-current/i.test(a) || f.path === target;
    const overview = plainA(a).replace(/^<a\b/i, "<a data-cms-overview");
    const btn = `<button type="button" data-menu-button aria-expanded="false"${cls ? ` class="${cls.split(/\s+/).filter((k) => !/^(active|current|is-active|is-current)$/i.test(k)).join(" ")}"` : ""}${current ? ' data-current=""' : ""}>${esc(p.label)}</button>`;
    const drop = `<div class="nav-drop" data-menu data-cms-drop>${btn}<div class="nav-drop-panel" data-menu-panel hidden>${overview}${childA}</div></div>`;
    return f.content.slice(0, p.aStart) + drop + f.content.slice(p.aEnd);
  });
  return { ok: true, files: addKitModules(next, ["menu"]) };
}

/** Puts the menu entries in the given page order on every page (entries that are not pages, such as outside links, keep their places). */
export function reorderMenu(files: DraftFile[], order: string[]): DraftFile[] {
  const h = have(files); const rank = (p: string | null) => { const i = p ? order.indexOf(p) : -1; return i < 0 ? 9999 : i; };
  return edit(files, (f) => {
    const items = navItems(f.content, f.path, h).filter((i) => i.target && isHtml(i.target));
    const groups = new Map<Element | null, NavItem[]>(); for (const i of items) groups.set(i.parent, [...(groups.get(i.parent) ?? []), i]);
    const swaps: { start: number; end: number; text: string }[] = [];
    for (const g of groups.values()) {
      if (g.length < 2) continue; const slots = [...g].sort((a, b) => a.start - b.start);
      const sorted = [...slots].sort((a, b) => rank(a.target) - rank(b.target) || a.start - b.start);
      slots.forEach((s, i) => { if (sorted[i] !== s) swaps.push({ start: s.start, end: s.end, text: sorted[i].raw }); });
    }
    let html = f.content; for (const s of swaps.sort((a, b) => b.start - a.start)) html = html.slice(0, s.start) + s.text + html.slice(s.end);
    return html;
  });
}

/* ---------- listing ---------- */
export type PageInfo = { path: string; slug: string; title: string; description: string; h1: string; home: boolean; status: "published" | "draft"; inNav: boolean; navLabel: string; /** the page it sits under in a menu dropdown, if any */ under: string; noindex: boolean; sections: number; inLinks: number };
export function listPages(files: DraftFile[], source: unknown): PageInfo[] {
  const st = readState(source); const pages = htmlPages(files); const home = homePath(files); const menu = menuOf(files); const h = have(files); const parents = menuParents(files);
  const inLinks = new Map<string, number>();
  for (const f of pages) for (const m of f.content.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']*)["']/gi)) { const t = resolveLink(f.path, m[1], h); if (t && t !== f.path) inLinks.set(t, (inLinks.get(t) ?? 0) + 1); }
  const rank = (p: string) => { const i = st.order.indexOf(p); if (i >= 0) return i; const m = menu.findIndex((x) => x.path === p); return m >= 0 ? 1000 + m : p === home ? -1 : 5000; };
  return pages.map((f): PageInfo => {
    const meta = readMeta(f.content); const m = menu.find((x) => x.path === f.path);
    const doc = parseDocument(f.content); const h1 = (function find(ns: AnyNode[]): string { for (const n of ns) { if (!isEl(n)) continue; if (n.name === "h1") return flat(textOf(n)); const r = find(n.children); if (r) return r; } return ""; })(doc.children);
    return { path: f.path, slug: slugOf(f.path), title: meta.title || h1 || slugOf(f.path), description: meta.description, h1, home: f.path === home, status: st.status[f.path] === "draft" && f.path !== home ? "draft" : "published",
      inNav: !!m || !!parents[f.path], navLabel: m?.label ?? "", under: parents[f.path] ?? "", noindex: meta.noindex, sections: listSections(f.content).filter((s) => s.kind !== "header" && s.kind !== "footer").length, inLinks: inLinks.get(f.path) ?? 0 };
  }).sort((a, b) => (a.home ? -1 : b.home ? 1 : rank(a.path) - rank(b.path) || a.path.localeCompare(b.path)));
}
/** Pages (and how many links in each) that link to `target` from their body or menu. */
export function linksTo(files: DraftFile[], target: string): { page: string; count: number }[] {
  const h = have(files); const out: { page: string; count: number }[] = [];
  for (const f of htmlPages(files)) { if (f.path === target) continue; let n = 0; for (const m of f.content.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']*)["']/gi)) if (resolveLink(f.path, m[1], h) === target) n++; if (n) out.push({ page: f.path, count: n }); }
  return out;
}

/* ---------- pictures and other files that no page uses any more ---------- */
const MEDIA = /\.(png|jpe?g|gif|webp|avif|svg|ico|mp4|webm|woff2?|ttf|otf)$/i;
export function unusedMedia(files: DraftFile[]): string[] {
  const used = new Set<string>(); const text = files.filter((f) => !f.b64 && /\.(html?|css|js|json|webmanifest|txt)$/i.test(f.path));
  for (const f of text) for (const m of f.content.matchAll(/[^"'()\s,=<>]+\.(?:png|jpe?g|gif|webp|avif|svg|ico|mp4|webm|woff2?|ttf|otf)\b/gi)) {
    const r = resolveLink(f.path, m[0].replace(/^url\(/i, ""), undefined); if (r) used.add(r); used.add(m[0].replace(/^\.?\//, ""));
  }
  return files.filter((f) => MEDIA.test(f.path) && !used.has(f.path) && !/^favicon\.|^apple-touch-icon|^icon[-.]/i.test(f.path.split("/").pop()!) && !/^(assets|images?)\/(logo|favicon)/i.test(f.path)).map((f) => f.path);
}
export function removeFiles(files: DraftFile[], paths: string[]): { ok: true; files: DraftFile[] } | { ok: false; error: string } {
  const ok = new Set(unusedMedia(files)); const bad = paths.find((p) => !ok.has(p));
  if (bad) return { ok: false, error: `“${bad}” is still used on the website, so it was not removed.` };
  return { ok: true, files: files.filter((f) => !paths.includes(f.path)) };
}

/* ---------- adding, duplicating, renaming, deleting ---------- */
type Out = { ok: true; files: DraftFile[]; source: unknown; path?: string; notes?: string[] } | { ok: false; error: string };
const MAX_PAGES = 60;

export type TemplateKey = "blank" | "text" | "about" | "services" | "contact" | "faq" | "gallery" | "team" | "copy";
/** `lead` is the line under the page's banner heading (the banner itself is the home page's own hero, see bannerFrom). */
export const PAGE_TEMPLATES: { key: TemplateKey; label: string; hint: string; blocks: string[]; lead?: string }[] = [
  { key: "blank", label: "Blank page", hint: "Your header and footer with just a heading. Add what you like.", blocks: [] },
  { key: "text", label: "Text page", hint: "A heading and a column of text, for policies or a simple message.", blocks: ["_text"] },
  { key: "about", label: "About", hint: "Heading, team and a call to action.", blocks: ["team", "cta"], lead: "Who we are, how we work and the people you will meet." },
  { key: "services", label: "Services or ministries", hint: "Heading, a list of what you offer, and a call to action.", blocks: ["features", "cta"], lead: "What we can do for you, and how to get started." },
  { key: "contact", label: "Contact", hint: "Heading with contact details and a form.", blocks: ["contact"], lead: "How to reach us. We reply as soon as we can." },
  { key: "faq", label: "Questions", hint: "Heading and an FAQ list.", blocks: ["faq"], lead: "Answers to the questions we hear most often." },
  { key: "gallery", label: "Gallery", hint: "Heading and a grid of pictures.", blocks: ["gallery"], lead: "A look at some of our recent work." },
  { key: "team", label: "People", hint: "Heading and a grid of portraits.", blocks: ["team"], lead: "The people you will meet." },
  { key: "copy", label: "Copy of another page", hint: "Start from a page you already have.", blocks: [] },
];
/** Which of the site's own sections can stand in for a library block, by its heading (or kind). The site's own section already has the site's
    look, so a new page reads as part of the same website; the library design is used only when the site has no such section. */
const SITE_BLOCK: Record<string, { kinds: string[]; label?: RegExp }> = {
  features: { kinds: ["services", "generic", "gallery"], label: /servic|ministr|programs?\b|what we (do|offer)|we offer|our work/i },
  team: { kinds: ["team", "about", "generic"], label: /team|staff|people|leaders?|pastors?|who we are|meet/i },
  cta: { kinds: ["cta"] },
  contact: { kinds: ["contact"] },
  faq: { kinds: ["faq"] },
  gallery: { kinds: ["gallery", "generic"], label: /gallery|photos?|portfolio|our work|projects/i },
};
const heading = (title: string) => `<section style="max-width:1100px;margin:0 auto;padding:72px 24px 24px"><h1 style="margin:0;font-size:clamp(2rem,5vw,3.25rem);line-height:1.1">${esc(title)}</h1></section>`;
const textBlock = `<section style="max-width:1100px;margin:0 auto;padding:16px 24px 72px"><div style="max-width:760px"><p style="line-height:1.7;margin:0 0 16px">Write your text here. Click it to change it.</p><p style="line-height:1.7;margin:0">Add another paragraph, a picture or a button from the Add section bar.</p></div></section>`;

const uniqueSlug = (files: DraftFile[], dir: string, base: string) => { let s = base, n = 2; const names = new Set(files.map((f) => f.path.toLowerCase())); while (names.has(`${dir}${s}.html`.toLowerCase()) || s === "404") s = `${base}-${n++}`; return s; };
export const slugFrom = (title: string) => title.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "page";
const brandOf = (title: string) => { const m = /^(.*?)\s*[|–—-]\s*([^|–—-]+)$/.exec(title); return m ? m[2].trim() : ""; };
const pageTitleFor = (homeTitle: string, title: string) => { const b = brandOf(homeTitle); return b && b.toLowerCase() !== title.toLowerCase() ? `${title} | ${b}` : title; };

/** Links to a spot on the same page ("#services") that the copied block does not contain go back to that spot on the home page. */
function homeAnchors(html: string, home: string): string {
  const ids = new Set([...html.matchAll(/\sid\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]));
  return html.replace(/(<a\b[^>]*?\shref\s*=\s*)(["'])#([^"']+)\2/gi, (m, pre: string, q: string, id: string) => (ids.has(id) ? m : `${pre}${q}${home}#${id}${q}`));
}
/** Text of one element replaced (its markup kept); `text` null removes the element. */
function setElText(html: string, el: Element, text: string | null): string {
  const p = pos(el); if (p.startIndex == null || p.endIndex == null) return html;
  if (text === null) return cleanIndent(html, p.startIndex, p.endIndex + 1);
  const open = html.indexOf(">", p.startIndex) + 1; const close = html.lastIndexOf("</", p.endIndex);
  return open > 0 && close >= open ? html.slice(0, open) + esc(text) + html.slice(close) : html;
}
/** The banner of a new page: the home page's own hero (same picture, colours, motion and layout), with the page's name as its heading and a
    line about the page under it. Null when the home page has no hero, so the caller falls back to a plain heading. */
export function bannerFrom(homeHtml: string, title: string, lead?: string): string | null {
  const hero = listSections(homeHtml).find((s) => s.kind === "hero" && s.tag !== "header" && s.tag !== "nav"); if (!hero) return null;
  let html = homeHtml.slice(hero.start, hero.end);
  const find = (name: string, after = -1): Element | null => {
    const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true }); let hit = null as Element | null;
    const walk = (ns: AnyNode[]) => { for (const n of ns) { if (hit || !isEl(n)) continue; if (n.name === name && (pos(n).startIndex ?? -1) > after) { hit = n; return; } walk(n.children); } };
    walk(doc.children); return hit;
  };
  const h1 = find("h1"); if (!h1) return null;
  html = setElText(html, h1, title);
  const h1End = html.indexOf("</h1>") + 5; const p = find("p", h1End - 1);
  if (p) html = setElText(html, p, lead ?? null);
  return html;
}
/** The site's own section that can stand in for library block `key` (see SITE_BLOCK), home page first. Tiny blocks (a bare heading) do not count. */
export function siteSection(files: DraftFile[], key: string): string | null {
  const want = SITE_BLOCK[key]; if (!want) return null;
  const home = homePath(files); const pages = htmlPages(files).sort((a, b) => (a.path === home ? -1 : b.path === home ? 1 : 0));
  for (const f of pages) for (const s of listSections(f.content)) {
    if (!want.kinds.includes(s.kind) || s.end - s.start < 600) continue;
    if (want.label && !want.label.test(s.label)) continue;
    return f.content.slice(s.start, s.end);
  }
  return null;
}

/** A new page built from the home page's own header, footer, scripts and styles, with new content in the middle. */
function shellFrom(files: DraftFile[], title: string, description: string, blocks: string[], raw?: string, lead?: string): string | null {
  const homeF = files.find((f) => f.path === homePath(files) && !f.b64); if (!homeF) return null;
  const tokens = siteTokens(files, homeF.path); const bind = (b: string) => bindTokens(b, tokens);
  const homeFile = slugOf(homeF.path) + ".html";
  const banner = raw === undefined ? bannerFrom(homeF.content, title, description || lead) : null;
  // "#spot" links stay on the new page when it has that spot (the banner's "See our services" and the copied services block), else go to the home page
  const content = raw !== undefined ? raw : homeAnchors([banner ?? bind(heading(title)), ...blocks.map((k) => (k === "_text" ? bind(textBlock) : siteSection(files, k) ?? bind(SECTION_LIBRARY.find((t) => t.key === k)?.variants[0]?.html ?? "")))].filter(Boolean).join("\n"), homeFile);
  let html = homeF.content; const secs = listSections(html);
  const middle = secs.filter((s) => s.kind !== "header" && s.kind !== "footer").sort((a, b) => b.start - a.start);
  let at = -1;
  for (const s of middle) { html = cleanIndent(html, s.start, s.end); at = s.start; }
  if (at >= 0) { const lead = html.slice(0, at); html = lead.replace(/[ \t]*$/, "") + (lead.endsWith("\n") || !lead ? "" : "\n") + content + "\n" + html.slice(at).replace(/^[ \t]*/, ""); }
  else { const footer = listSections(html).find((s) => s.kind === "footer"); if (footer) html = html.slice(0, footer.start) + content + "\n" + html.slice(footer.start); else { const r = insertSection(html, content); if (!r.inserted) return null; html = r.html; } }
  html = stripActive(html);
  html = writeMeta(html, { title: pageTitleFor(titleOf(homeF.content), title), description, noindex: false });
  html = html.replace(/<link\b(?=[^>]*\brel\s*=\s*["']canonical["'])[^>]*>\s*/gi, "");
  html = setMeta(html, "property", "og:url", "");
  return html;
}

/** A new page built on the site's own header, footer, scripts and styles, with the given HTML as its content (used to add a page the AI left out). */
export const buildPage = (files: DraftFile[], title: string, description: string, contentHtml: string) => shellFrom(files, title, description, [], contentHtml);

export type AddInput = { title: string; slug?: string; template: TemplateKey; copyFrom?: string; description?: string; nav: boolean; status: "draft" | "published" };
export function addPage(files: DraftFile[], source: unknown, a: AddInput): Out {
  const title = flat(a.title); if (title.length < 2) return { ok: false, error: "Give the page a name of at least 2 letters." };
  if (htmlPages(files).length >= MAX_PAGES) return { ok: false, error: `A website can have up to ${MAX_PAGES} pages.` };
  const dir = dirOf(homePath(files));
  if (a.slug && !SLUG.test(a.slug)) return { ok: false, error: "The web address may only use lowercase letters, numbers and dashes (for example: plan-your-visit)." };
  const slug = a.slug ? a.slug : uniqueSlug(files, dir, slugFrom(title));
  const path = `${dir}${slug}.html`;
  if (files.some((f) => f.path.toLowerCase() === path.toLowerCase())) return { ok: false, error: `A file called ${path} already exists. Choose another web address.` };
  if (slug === "404") return { ok: false, error: "That web address is reserved." };
  let html: string | null;
  if (a.template === "copy") {
    const src = files.find((f) => f.path === a.copyFrom && !f.b64 && isHtml(f.path)); if (!src) return { ok: false, error: "Choose the page to copy." };
    html = writeMeta(stripActive(src.content), { title: pageTitleFor(titleOf(src.content), title), description: a.description ?? "" });
  } else {
    const t = PAGE_TEMPLATES.find((x) => x.key === a.template); if (!t) return { ok: false, error: "That page type does not exist." };
    html = shellFrom(files, title, a.description ?? "", t.blocks, undefined, t.lead);
  }
  if (html === null) return { ok: false, error: "Could not build the page from your home page. Add it with “Copy of another page”." };
  let next: DraftFile[] = [...files, { path, content: html }];
  const st = readState(source); st.order = [...st.order.filter((p) => files.some((f) => f.path === p)), path];
  if (a.status === "draft") st.status[path] = "draft";
  const notes: string[] = [];
  if (a.nav) { const before = menuOf(next).length; next = addToMenu(next, path, title); if (menuOf(next).length === before) notes.push("This site's pages have no menu to add it to."); }
  return { ok: true, files: next, source: withState(source, st), path, notes };
}

export function duplicatePage(files: DraftFile[], source: unknown, path: string): Out {
  const f = files.find((x) => x.path === path && !x.b64 && isHtml(x.path)); if (!f) return { ok: false, error: "That page was not found." };
  if (htmlPages(files).length >= MAX_PAGES) return { ok: false, error: `A website can have up to ${MAX_PAGES} pages.` };
  const dir = dirOf(path); const slug = uniqueSlug(files, dir, `${slugOf(path)}-copy`); const np = `${dir}${slug}.html`;
  const meta = readMeta(f.content); const title = `${meta.title || slugOf(path)} (copy)`;
  const html = writeMeta(stripActive(f.content), { title }).replace(/<link\b(?=[^>]*\brel\s*=\s*["']canonical["'])[^>]*>\s*/gi, "");
  const st = readState(source); st.order = [...st.order.filter((p) => files.some((x) => x.path === p))]; const at = st.order.indexOf(path); st.order.splice(at >= 0 ? at + 1 : st.order.length, 0, np); st.status[np] = "draft";
  return { ok: true, files: [...files, { path: np, content: html }], source: withState(source, st), path: np, notes: ["The copy is saved as a draft and is not in the menu."] };
}

const rewriteLinks = (files: DraftFile[], from: string, to: string | null): DraftFile[] => {
  const h = have(files);
  return edit(files, (f) => f.content.replace(/(<(?:a|link|area|form)\b[^>]*?\s(?:href|action)\s*=\s*)(["'])([^"']*)\2/gi, (m, pre: string, q: string, val: string) => {
    if (resolveLink(f.path, val, h) !== from) return m;
    const hash = /[#?].*$/.exec(val)?.[0] ?? ""; const target = to ?? homePath(files);
    return `${pre}${q}${relHref(f.path, target)}${hash}${q}`;
  }));
};

export type UpdateInput = { path: string; title?: string; slug?: string; description?: string; navLabel?: string; noindex?: boolean; ogTitle?: string; ogDescription?: string; ogImage?: string };
export function updatePage(files: DraftFile[], source: unknown, u: UpdateInput): Out {
  const f = files.find((x) => x.path === u.path && !x.b64 && isHtml(x.path)); if (!f) return { ok: false, error: "That page was not found." };
  const home = homePath(files); const notes: string[] = []; let next = files; let path = u.path; const st = readState(source);
  if (u.title !== undefined && flat(u.title).length < 2) return { ok: false, error: "The page title needs at least 2 letters." };
  if (u.slug !== undefined && u.slug !== slugOf(u.path)) {
    if (u.path === home) return { ok: false, error: "The home page keeps the address “index”, because it is the front door of the website." };
    if (!SLUG.test(u.slug)) return { ok: false, error: "The web address may only use lowercase letters, numbers and dashes (for example: plan-your-visit)." };
    const np = `${dirOf(u.path)}${u.slug}.html`;
    if (u.slug === "404" || files.some((x) => x.path.toLowerCase() === np.toLowerCase())) return { ok: false, error: `The address “${u.slug}” is already used by another file.` };
    next = rewriteLinks(next, u.path, np).map((x) => (x.path === u.path ? { ...x, path: np } : x)); path = np;
    st.order = st.order.map((p) => (p === u.path ? np : p)); if (st.status[u.path]) { st.status[np] = st.status[u.path]; delete st.status[u.path]; }
    const stale = files.filter((x) => !isHtml(x.path) && !x.b64 && /\.(js|json|txt|xml|webmanifest)$/i.test(x.path) && x.content.includes(u.path));
    if (stale.length) notes.push(`${stale.map((x) => x.path).join(", ")} mention the old address ${u.path}. Check them.`);
  }
  const meta: MetaPatch = {};
  if (u.title !== undefined) meta.title = flat(u.title);
  for (const k of ["description", "noindex", "ogTitle", "ogDescription", "ogImage"] as const) if (u[k] !== undefined) (meta as Record<string, unknown>)[k] = u[k];
  if (meta.title !== undefined && path !== home) { const cur = titleOf(f.content); const b = brandOf(cur); meta.title = b && !meta.title.includes("|") && b.toLowerCase() !== meta.title.toLowerCase() ? `${meta.title} | ${b}` : meta.title; }
  if (meta.description !== undefined && meta.description.length > 300) return { ok: false, error: "Keep the description under 300 characters (about 155 is best for search results)." };
  if (meta.ogImage && !/^(https?:\/\/|[\w./-]+$)/i.test(meta.ogImage)) return { ok: false, error: "The share picture must be a web address or a file on the site." };
  if (Object.keys(meta).length) next = next.map((x) => (x.path === path ? { ...x, content: writeMeta(x.content, meta) } : x));
  const label = u.navLabel !== undefined ? flat(u.navLabel) : u.title !== undefined && menuOf(files).find((m) => m.path === u.path)?.label === flat(titleOf(f.content).split("|")[0]) ? flat(u.title) : "";
  if (label) { if (label.length > 40) return { ok: false, error: "A menu name should be 40 letters or fewer." }; next = relabelMenu(next, path, label); }
  let src: unknown = source;
  if (path !== u.path) { const m = withRedirect(source, u.path, path); src = m.source; if (m.kept) notes.push(`Visitors and search engines that use the old address ${u.path} will be sent to ${path} once you publish.`); }
  return { ok: true, files: next, source: withState(src, st), path, notes };
}

export function deletePage(files: DraftFile[], source: unknown, path: string, relink: "home" | "leave"): Out {
  const f = files.find((x) => x.path === path && !x.b64 && isHtml(x.path)); if (!f) return { ok: false, error: "That page was not found." };
  if (path === homePath(files)) return { ok: false, error: "The home page cannot be deleted. It is the front door of the website." };
  const notes: string[] = [];
  let next = removeFromMenu(files, path).filter((x) => x.path !== path);
  const left = linksTo(next.concat(f), path).filter((l) => l.page !== path);
  if (left.length && relink === "home") { next = rewriteLinks(next, path, null); notes.push(`${left.reduce((n, l) => n + l.count, 0)} link(s) to this page now go to the home page.`); }
  else if (left.length) notes.push(`${left.reduce((n, l) => n + l.count, 0)} link(s) on ${left.map((l) => l.page).join(", ")} still point to the deleted page.`);
  const st = readState(source); st.order = st.order.filter((p) => p !== path); delete st.status[path];
  const unused = unusedMedia(next).filter((p) => !unusedMedia(files).includes(p));
  if (unused.length) notes.push(`${unused.length} picture(s) are no longer used by any page. They were kept; you can clear them from the list below.`);
  const moved = withRedirect(source, path, homePath(files));
  if (moved.kept) notes.push(`Visitors who use the old address ${path} will be sent to the home page once you publish (change it in SEO → Moved pages).`);
  return { ok: true, files: next, source: withState(moved.source, st), notes };
}

export function reorderPages(files: DraftFile[], source: unknown, order: string[]): Out {
  const all = htmlPages(files).map((f) => f.path); const home = homePath(files);
  const clean = order.filter((p, i) => all.includes(p) && order.indexOf(p) === i && p !== home);
  const st = readState(source); st.order = [home, ...clean, ...all.filter((p) => p !== home && !clean.includes(p))];
  return { ok: true, files: reorderMenu(files, st.order), source: withState(source, st) };
}
export function setMenu(files: DraftFile[], source: unknown, path: string, inMenu: boolean, label?: string): Out {
  const f = files.find((x) => x.path === path && !x.b64 && isHtml(x.path)); if (!f) return { ok: false, error: "That page was not found." };
  const now = menuOf(files).some((m) => m.path === path);
  if (inMenu === now) return { ok: true, files, source };
  if (!inMenu) return { ok: true, files: removeFromMenu(files, path), source };
  if (readState(source).status[path] === "draft") return { ok: false, error: "This page is a draft. Publish it first, then add it to the menu." };
  const next = addToMenu(files, path, flat(label || titleOf(f.content).split("|")[0] || slugOf(path)).slice(0, 40));
  if (!menuOf(next).some((m) => m.path === path)) return { ok: false, error: "This website's pages have no menu bar to add it to. Add a link with Add section instead." };
  const st = readState(source); return { ok: true, files: reorderMenu(next, st.order), source };
}
export function setStatus(files: DraftFile[], source: unknown, path: string, status: "draft" | "published"): Out {
  if (!files.some((x) => x.path === path && isHtml(x.path))) return { ok: false, error: "That page was not found." };
  if (path === homePath(files) && status === "draft") return { ok: false, error: "The home page must stay published." };
  const st = readState(source); if (status === "draft") st.status[path] = "draft"; else delete st.status[path];
  return { ok: true, files, source: withState(source, st) };
}

/** What goes on the live website: hidden (draft) pages and their menu entries are left out. */
export function forPublish(files: DraftFile[], source: unknown): { files: DraftFile[]; skipped: string[]; brokenLinks: { page: string; to: string }[] } {
  const st = readState(source); const drafts = Object.keys(st.status).filter((p) => st.status[p] === "draft" && files.some((f) => f.path === p) && p !== homePath(files));
  let next = files; for (const p of drafts) next = removeFromMenu(next, p);
  next = next.filter((f) => !drafts.includes(f.path));
  const brokenLinks: { page: string; to: string }[] = [];
  for (const p of drafts) for (const l of linksTo(next, p)) brokenLinks.push({ page: l.page, to: p });
  return { files: next, skipped: drafts, brokenLinks };
}
