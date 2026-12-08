import { parseDocument } from "htmlparser2";
import type { AnyNode, Element } from "domhandler";
import type { z } from "zod";
import type { DraftFile } from "@/db/schema";
import { linkFrom, newImageFile, type uploadSchema } from "./draftassets";

/* The website's logo as a picture instead of text. The editor says which element was clicked (its path from <body>); the logo is
   that element or the nearest one around it whose class or id says logo or brand. Its text is kept in data-cms-logo-text, so the
   owner can go back to the text logo. The same logo is changed on every page where it appears exactly the same (the header is
   repeated on each page), so the site stays consistent. */

const isEl = (n: AnyNode): n is Element => n.type === "tag";
const LOGO = /(^|[\s_-])(logo|brand|site-?name|wordmark)([\s_-]|$)/i;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unesc = (s: string) => s.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const textOf = (n: AnyNode): string => (n.type === "text" ? (n as unknown as { data: string }).data : isEl(n) ? n.children.map(textOf).join("") : "");
const count = (n: Element): number => n.children.filter(isEl).reduce((s, c) => s + 1 + count(c), 0);

/** Is this element a logo the editor can turn into a picture (or back)? A small element named logo/brand, or the home link in the header. */
function logoLike(n: Element, header: boolean): boolean {
  const a = n.attribs ?? {};
  if ("data-cms-logo-text" in a) return true;
  if (["nav", "ul", "ol", "form", "header", "footer", "section", "main", "body"].includes(n.name)) return false;
  if (textOf(n).trim().length > 60 || count(n) > 8) return false;
  if (LOGO.test(`${a.class ?? ""} ${a.id ?? ""}`)) return true;
  return header && n.name === "a" && /^(\.?\/?|index\.html?|\/index\.html?|#|#top)$/i.test((a.href ?? "").trim()) && /home/i.test(a["aria-label"] ?? "");
}

export type LogoSpot = { outer: string; open: string; inner: string; name: string; isImage: boolean };

/** The logo at (or around) the clicked element, or null when the clicked element is not part of a logo. */
export function findLogo(html: string, path: number[], tags: string[]): LogoSpot | null {
  if (!path.length || path.length !== tags.length || path.length > 40) return null;
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  const body = (function find(ns: AnyNode[]): Element | null { for (const n of ns) { if (!isEl(n)) continue; if (n.name === "body") return n; const f = find(n.children); if (f) return f; } return null; })(doc.children);
  if (!body) return null;
  const chain: Element[] = []; let cur: Element = body;
  for (let d = 0; d < path.length; d++) { const next = cur.children.filter(isEl)[path[d]]; if (!next || next.name !== tags[d]) return null; chain.push(next); cur = next; }
  const header = chain.some((e) => e.name === "header" || /(^|[\s_-])(header|navbar|topbar)([\s_-]|$)/i.test(e.attribs?.class ?? ""));
  for (let i = chain.length - 1; i >= 0; i--) {
    const n = chain[i];
    if (!logoLike(n, header) || !n.children.length) continue;
    const s = n.startIndex!, e = n.endIndex!;
    const outer = html.slice(s, e + 1);
    const openLen = outer.indexOf(">") + 1; const closeAt = outer.lastIndexOf("</");
    if (openLen <= 0 || closeAt < openLen) return null;
    const a = n.attribs ?? {};
    const name = (textOf(n).trim() || (a["aria-label"] ?? "").replace(/,?\s*home\s*$/i, "").trim() || "Logo").replace(/\s+/g, " ").slice(0, 80);
    return { outer, open: outer.slice(0, openLen), inner: outer.slice(openLen, closeAt), name, isImage: "data-cms-logo-text" in a };
  }
  return null;
}

/** Changes each exact copy of the logo on every page. `make` gets the page path and returns the new element. */
function everywhere(files: DraftFile[], outer: string, make: (page: string, found: string) => string) {
  let changed = 0;
  // the logo picture's address differs on pages in folders (../images/…), so it may be anything there
  const parts = outer.split(/(<img src=")[^"]*("[^>]*\bdata-cms-logo-img)/);
  const re = new RegExp(parts.map((p, i) => (i % 3 === 0 ? p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : i % 3 === 1 ? '<img src="[^"]*' : '"' + p.slice(1).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join(""), "g");
  const out = files.map((f) => {
    if (f.b64 || !/\.html?$/i.test(f.path)) return f;
    let n = 0; const content = f.content.replace(re, (found) => { n++; return make(f.path, found); });
    if (!n) return f; changed += n;
    return { ...f, content };
  });
  return { out, changed };
}

const imgTag = (src: string, alt: string, height: number) => `<img src="${esc(src)}" alt="${esc(alt)}" data-cms-logo-img style="height:${height}px;width:auto;max-width:min(260px,60vw);display:block;object-fit:contain">`;
const err = (error: string) => ({ ok: false as const, error });
const NOT_LOGO = "Click the website's logo first (the name or picture at the top of the page).";

/** Puts an uploaded picture in place of the logo (text or an earlier logo picture), on every page. */
export function setLogoImage(files: DraftFile[], page: string, path: number[], tags: string[], up: z.infer<typeof uploadSchema>, height = 44) {
  const f = files.find((x) => x.path === page && !x.b64); if (!f) return err("That page was not found.");
  const spot = findLogo(f.content, path, tags); if (!spot) return err(NOT_LOGO);
  const made = newImageFile(files, up); if (!made.ok) return made;
  const h = Math.min(120, Math.max(16, Math.round(height)));
  const keep = spot.isImage ? spot.open : spot.open.replace(/>$/, ` data-cms-logo-text="${esc(spot.inner)}">`);
  const { out, changed } = everywhere(files, spot.outer, (p) => keep + imgTag(linkFrom(p, made.file.path), spot.isImage ? altOf(spot.inner) : spot.name, h) + spot.outer.slice(spot.open.length + spot.inner.length));
  if (!changed) return err(NOT_LOGO);
  return { ok: true as const, files: [...(spot.isImage ? dropOld(out, page, spot.inner) : out), made.file], changed };
}

const altOf = (inner: string) => unesc(/\balt="([^"]*)"/i.exec(inner)?.[1] ?? "Logo");

/** Makes the logo picture bigger or smaller, on every page. */
export function setLogoHeight(files: DraftFile[], page: string, path: number[], tags: string[], height: number) {
  const f = files.find((x) => x.path === page && !x.b64); if (!f) return err("That page was not found.");
  const spot = findLogo(f.content, path, tags); if (!spot?.isImage) return err("This logo is text. Choose a picture for it first.");
  const h = Math.min(120, Math.max(16, Math.round(height)));
  const { out, changed } = everywhere(files, spot.outer, (_p, found) => found.replace(/(<img\b[^>]*\bdata-cms-logo-img[^>]*\bstyle="[^"]*?)height:\d+px/i, `$1height:${h}px`));
  return changed ? { ok: true as const, files: out, changed } : err(NOT_LOGO);
}

/** The earlier logo picture's file, dropped when no page, style or script mentions it any more (keeps the draft small). */
function dropOld(files: DraftFile[], page: string, oldInner: string): DraftFile[] {
  const src = /<img src="([^"]+)"[^>]*data-cms-logo-img/i.exec(oldInner)?.[1]; if (!src || /^[a-z]+:|^\/\//i.test(src)) return files;
  let target = ""; try { target = decodeURIComponent(new URL(src, `http://site/${page}`).pathname.slice(1)); } catch { return files; }
  const base = target.split("/").pop() ?? "";
  if (!base || files.some((f) => !f.b64 && f.path !== target && f.content.includes(base))) return files;
  return files.filter((f) => f.path !== target);
}

/** Back to the text logo it had before the picture, on every page. */
export function setLogoText(files: DraftFile[], page: string, path: number[], tags: string[]) {
  const f = files.find((x) => x.path === page && !x.b64); if (!f) return err("That page was not found.");
  const spot = findLogo(f.content, path, tags); if (!spot?.isImage) return err("This logo is already text.");
  const m = /\sdata-cms-logo-text="([^"]*)"/i.exec(spot.open); if (!m) return err("The logo's old text was not kept, so it can't be brought back here. Use History to undo.");
  const close = spot.outer.slice(spot.open.length + spot.inner.length);
  const { out, changed } = everywhere(files, spot.outer, () => spot.open.replace(m[0], "") + unesc(m[1]) + close);
  return changed ? { ok: true as const, files: dropOld(out, page, spot.inner), changed } : err(NOT_LOGO);
}

/** For the editor: what the clicked element's logo is, if any. */
export function logoInfo(html: string, path: number[], tags: string[]) {
  const s = findLogo(html, path, tags);
  if (!s) return null;
  return { name: s.name, isImage: s.isImage, height: Number(/height:(\d+)px/.exec(s.inner)?.[1] ?? 44) };
}
