import type { DraftFile } from "@/db/schema";
import { menuOf, menuParents, relHref, htmlPages, homePath, slugOf } from "./pagemanager";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const OPEN = /<([a-z][\w-]*)\b[^>]*\bdata-cms-navlinks\b[^>]*>/i;

/** The site's own menu, written as links for one page: pages on the top level, and pages that sit under another page in a dropdown (the motion kit's
 *  data-menu, marked data-cms-drop so the Pages panel can add to it later). The page being shown gets aria-current="page". */
export function siteMenuLinks(files: DraftFile[], from: string, cls: string): string {
  let menu = menuOf(files);
  if (!menu.length) { const home = homePath(files); menu = htmlPages(files).filter((f) => !/(^|\/)404\.html?$/i.test(f.path)).slice(0, 7).map((f) => ({ path: f.path, label: f.path === home ? "Home" : slugOf(f.path).replace(/[-_]+/g, " ").replace(/^\w/, (c) => c.toUpperCase()) })); }
  const parents = menuParents(files); const c = cls ? ` class="${esc(cls)}"` : "";
  const link = (p: string, label: string, k = c) => `<a${k} href="${esc(relHref(from, p))}"${p === from ? ' aria-current="page"' : ""}>${esc(label)}</a>`;
  return menu.filter((m) => !parents[m.path]).map((m) => {
    const kids = menu.filter((x) => parents[x.path] === m.path);
    if (!kids.length) return link(m.path, m.label);
    const here = m.path === from || kids.some((k) => k.path === from);
    return `<div class="nav-drop" data-menu data-cms-drop><button type="button"${c} data-menu-button aria-expanded="false"${here ? ' data-current' : ""}>${esc(m.label)}</button><div class="nav-drop-panel" data-menu-panel hidden><a data-cms-overview href="${esc(relHref(from, m.path))}"${m.path === from ? ' aria-current="page"' : ""}>${esc(m.label)}</a>${kids.map((k) => link(k.path, k.label, "")).join("")}</div></div>`;
  }).join("");
}

/** Puts the site's menu in a header's [data-cms-navlinks] box in place of the sample links, and points the name and button at the right pages.
 *  A header without the box is returned as it is. */
export function fillNavLinks(header: string, files: DraftFile[], from: string): string {
  const m = OPEN.exec(header); if (!m) return header;
  const tag = m[1].toLowerCase(); const start = m.index + m[0].length;
  // the matching close tag, counting nested ones of the same name (the sample dropdown has its own <div>s)
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi"); re.lastIndex = start; let depth = 1, end = -1;
  for (let t = re.exec(header); t; t = re.exec(header)) { depth += t[1] ? -1 : 1; if (!depth) { end = t.index; break; } }
  if (end < 0) return header;
  const cls = /<(?:a|button)\b[^>]*\bclass\s*=\s*"([^"]*)"/i.exec(header.slice(start, end))?.[1] ?? "";
  const links = siteMenuLinks(files, from, cls); if (!links) return header;
  const home = homePath(files);
  const contact = htmlPages(files).find((f) => /(^|\/)(contact|kontakt|book|visit)[^/]*\.html?$/i.test(f.path))?.path ?? home;
  return (header.slice(0, start) + links + header.slice(end))
    .replace(/(<a\b[^>]*\bclass\s*=\s*"[^"]*\bhx-brand\b[^"]*"[^>]*\bhref\s*=\s*")index\.html"/i, `$1${esc(relHref(from, home))}"`)
    .replace(/(<a\b[^>]*\bclass\s*=\s*"[^"]*\bhx-cta\b[^"]*"[^>]*\bhref\s*=\s*")contact\.html"/i, `$1${esc(relHref(from, contact))}"`);
}
