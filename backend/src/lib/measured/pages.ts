/* PAGES: the client's other pages, built from the home page's own parts (not copied from the reference's other pages).
   Each page keeps the same top bar, footer, CSS and JS; it gets a heading block in the page's own type styles and the home sections that
   fit it (About: numbers, reviews; Features: the feature sections; Contact: a contact form and the questions; Terms / Privacy: text for the
   client's lawyer). The menu and footer links point to the new pages; links to pages that are not built (blog, 404) are taken out. */
import { askJSON } from "./aijson";
import { parseDocument, DomUtils } from "htmlparser2";
import type { CleanClient } from "./cleanclient";

export type PageFile = { path: string; content: string };
type Part = { start: number; end: number; tag: string; html: string; role: string; g?: number };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The page's top-level parts (header, sections, footer) with what each one is for. */
export function partsOf(html: string): Part[] {
  const re = /<(\/?)(section|header|footer)\b[^>]*>/g; const out: Part[] = []; let d = 0, s = 0, tag = "", m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (!m[1]) { if (d === 0) { s = m.index; tag = m[2]; } d++; }
    else if (--d === 0) { const h = html.slice(s, re.lastIndex); out.push({ start: s, end: re.lastIndex, tag, html: h, role: roleOf(h, tag, out.length) }); }
  }
  // no page-level sections (16 Dec, Dentelle: every block is a plain div in one container): the container whose direct children most often
  // start with a heading is the page's list of blocks; a block with the copyright line is the footer
  // (a page with a few small inner sections, Dentelle's 5 against its 13 blocks, counts as having none)
  { const blocks = blocksByHeadings(html); if (out.length < 3 ? blocks.length > out.length : blocks.length >= out.length * 2 && out.reduce((n, p) => n + p.end - p.start, 0) < html.length * 0.4) { out.length = 0; for (const b of blocks) out.push({ ...b, role: /©|&copy;|rights reserved/i.test(b.html) ? "footer" : b.lead ? (b.i === 0 ? "hero" : "band") : roleOf(b.html, b.tag, b.i) }); } }
  // the first part with a main heading after the top bars is the home hero
  const hero = out.find((p) => /<h1\b/.test(p.html)); if (hero) hero.role = "hero";
  return out;
}
type El = { type: string; name?: string; children?: El[]; startIndex: number | null; endIndex: number | null };
export function blocksByHeadings(html: string): Array<{ start: number; end: number; tag: string; html: string; g: number; i: number; lead: boolean }> {
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true }) as unknown as El; const cands: Array<{ e: El; kids: El[] }> = [];
  const hasHead = (e: El): boolean => /^h[1-3]$/.test(e.name ?? "") || (e.children ?? []).some(hasHead);
  const walk = (e: El) => { const kids = (e.children ?? []).filter((c) => c.type === "tag"); const withH = kids.filter(hasHead); if (withH.length >= 3) cands.push({ e, kids: withH }); for (const c of kids) walk(c); };
  walk(doc);
  // a builder that draws the page once per screen width (desktop, tablet, phone) has one such list per width: every copy is a group of its own
  cands.sort((a, b) => b.kids.length - a.kids.length); const most = cands[0]?.kids.length ?? 0; const groups: typeof cands = [];
  const inside = (a: El, b: El) => a.startIndex! >= b.startIndex! && a.endIndex! <= b.endIndex!;
  for (const c of cands) if (c.kids.length >= Math.max(3, most * 0.6) && !groups.some((g) => inside(c.e, g.e) || inside(g.e, c.e))) groups.push(c);
  groups.sort((a, b) => a.e.startIndex! - b.e.startIndex!);
  return groups.flatMap((g, gi) => { const all = (g.e.children ?? []).filter((c) => c.type === "tag"); const first = all.indexOf(g.kids[0]);
    return all.map((e, i) => ({ start: e.startIndex!, end: e.endIndex! + 1, tag: e.name ?? "div", html: html.slice(e.startIndex!, e.endIndex! + 1), g: gi, i, lead: i < first })); });
}
function roleOf(h: string, tag: string, i: number): string {
  const text = h.replace(/<[^>]+>/g, " ");
  if (tag === "footer") return "footer";
  if (tag === "header" && !/<h[12]\b/.test(h)) return "topbar";
  if (/\[Price\]|\/mo\b|Monthly|Yearly|per month/i.test(text) && /<h2\b/.test(h)) return "pricing";
  if ((text.match(/\?\s/g) || []).length >= 4 && /answers|questions|FAQ|wondering/i.test(text)) return "faq";
  if (/own words go here|\[Customer name\]|testimonial/i.test(text) || (text.match(/["“][^"”]{40,}["”]/g) || []).length >= 2) return "reviews";
  if ((text.match(/[$€£₹]\s?\d/g) || []).length >= 3 && /\b(prices?|pricing|plans?|memberships?|packages?)\b/i.test(text)) return "pricing";
  if ((text.match(/\[Logo\]/gi) || []).length >= 4 || /\d+(\.\d+)?\s?[KMB%+]/.test(text) && h.length < 8000) return "proof";
  if (h.length < 4000 && /<a\b/.test(h) && i > 3) return "cta";
  return "feature";
}

const KEYS = ["about.title", "about.title2", "about.sub", "about.p1", "about.p2", "about.p3", "features.title", "features.title2", "features.sub",
  "contact.title", "contact.title2", "contact.sub", "contact.name", "contact.email", "contact.company", "contact.message", "contact.send", "contact.reply",
  "terms.title", "privacy.title", "about.seo", "features.seo", "contact.seo"];

/** The pages' own words: one writer request (the client's facts only, never invented numbers or names). */
export async function pageTexts(client: CleanClient, cached: Record<string, string> = {}): Promise<{ texts: Record<string, string>; requests: number }> {
  if (KEYS.every((k) => k in cached)) return { texts: cached, requests: 0 };
  const system = `You write the extra pages of a website for one business. Use ONLY the facts given. Never invent numbers, customers, people, dates or awards; where a fact is missing, leave it out or write a placeholder in square brackets like [Year founded]. Plain, confident sentences in ${client.language ?? "en"}. Answer with one JSON object, no prose.`;
  const user = `<business name="${esc(client.name)}" kind="${esc(client.kind ?? "")}">${esc(client.facts)}</business>
Write these keys (length in brackets):
about.title (3-5 words, first line of the About heading) | about.title2 (3-6 words, second line in grey) | about.sub (1 sentence, 25 words)
about.p1, about.p2, about.p3 (the story: what the business does, who it is for, how it works and what it stands for; 40-60 words each)
features.title | features.title2 | features.sub (as above, for the Features page)
contact.title | contact.title2 | contact.sub (as above, for the Contact page: talk to the team, book a demo)
contact.name, contact.email, contact.company, contact.message (form field labels, 1-3 words) | contact.send (button, 1-3 words) | contact.reply (1 sentence: when they will hear back; no invented hours unless given)
terms.title | privacy.title (page names)
about.seo, features.seo, contact.seo (meta descriptions, 140-155 letters, with the main search phrase of the business)`;
  const { value: j, requests } = await askJSON<Record<string, string>>({ system, messages: [{ role: "user", content: user }], maxTokens: 3000, tier: "main" });
  return { texts: { ...cached, ...j }, requests };
}

/** A heading block in the site's own type styles (taken from the home page's first section heading). */
function heading(home: string, title: string, title2: string, sub: string, tag = "h1"): string {
  const h2 = home.match(/<h2 class="([^"]*)"[^>]*>[^<]*<br[^>]*><span style="([^"]*)"/);
  const p = home.match(/<\/h2><\/div><div[^>]*><p class="([^"]*)"[^>]*style="([^"]*)"/);
  // 16 Dec (Ember from Aveline): that one builder's pattern was missing, so the About heading had no class and showed in the browser's plain font.
  // Any home section heading (h2) and its paragraph lend their classes and styles instead
  const g2 = home.match(/<h2 class="([^"]*)"([^>]*)>/), gp = home.match(/<p class="([^"]*)"([^>]*)>[^<]{60,}/);
  const st = (a?: string) => a?.match(/\sstyle="([^"]*)"/)?.[1] ?? "";
  const hc = h2?.[1] ?? g2?.[1] ?? "", grey = h2?.[2] ?? (g2 ? st(g2[2]) + ";opacity:.6" : ""), pc = p?.[1] ?? gp?.[1] ?? "", ps = p?.[2] ?? st(gp?.[2]);
  if (!h2 && g2) return `<section class="pg-hero"><div class="pg-in"><${tag} class="${hc}" style="${st(g2[2])}">${esc(title)}</${tag}>${title2 ? `<p class="${pc}" style="${ps}">${esc(title2)}</p>` : ""}`
    + (sub ? `<p class="${pc}" style="${ps}">${esc(sub)}</p>` : "") + `</div></section>`;
  return `<section class="pg-hero"><div class="pg-in"><${tag} class="${hc}">${esc(title)}<br class="txt"><span class="txt" style="${grey}">${esc(title2)}</span></${tag}>`
    + (sub ? `<p class="${pc}" style="${ps}"><span class="txt" style="${ps}">${esc(sub)}</span></p>` : "") + `</div></section>`;
}

const PAGE_CSS = `
/* pages built for the client (about, features, contact, legal): the same type styles as the home page */
.pg-hero{padding:170px 24px 72px}.pg-in{max-width:1200px;margin:0 auto;display:flex;flex-direction:column;gap:20px}
.pg-in h1{margin:0}.pg-in p{max-width:640px;margin:0}
.pg-text{padding:0 24px 96px}.pg-text .pg-in p{max-width:760px}
.pg-form{padding:0 24px 110px}.pg-form form{max-width:1200px;margin:0 auto;display:grid;grid-template-columns:1fr 1fr;gap:18px}
.pg-form label{display:flex;flex-direction:column;gap:8px;font:inherit;font-size:14px;color:var(--brand-dark,#333)}
.pg-form .wide{grid-column:1/-1}
.pg-form input,.pg-form textarea{font:inherit;font-size:16px;padding:14px 16px;border:1px solid rgba(0,0,0,.14);border-radius:12px;background:#fff;color:#111}
.pg-form input:focus,.pg-form textarea:focus{outline:2px solid var(--brand);outline-offset:1px;border-color:transparent}
.pg-form textarea{min-height:160px;resize:vertical}
.pg-form button{justify-self:start;font:inherit;font-weight:600;padding:14px 26px;border:0;border-radius:12px;background:var(--brand);color:var(--brand-ink,#fff);cursor:pointer;transition:transform .2s,filter .2s}
.pg-form button:hover{filter:brightness(1.12);transform:translateY(-1px)}
.pg-form .note{grid-column:1/-1;font-size:14px;opacity:.7;margin:0}
@media (max-width:809px){.pg-hero{padding:130px 20px 48px}.pg-form form{grid-template-columns:1fr}}
`;

/** A paragraph in the home page's paragraph style. */
function para(home: string, text: string): string {
  const p = home.match(/<\/h2><\/div><div[^>]*><p class="([^"]*)"[^>]*style="([^"]*)"/) ?? ((g) => g && [g[0], g[1], g[2].match(/\sstyle="([^"]*)"/)?.[1] ?? ""])(home.match(/<p class="([^"]*)"([^>]*)>[^<]{60,}/));
  return `<p class="${p?.[1] ?? ""}" style="${p?.[2] ?? ""}"><span class="txt" style="${p?.[2] ?? ""}">${esc(text)}</span></p>`;
}

/** Builds the pages from the finished home page; returns them, the home page with its links pointed at them, and the CSS to add. */
export function buildPages(home: string, t: Record<string, string>, client: CleanClient, have: string[] = []): { files: PageFile[]; home: string; css: string; notes: string[] } {
  const parts = partsOf(home); const notes: string[] = [];
  const domain = client.domain ? `https://${client.domain}` : "";
  const mail = client.email ?? (client.domain ? `hello@${client.domain}` : "");
  const pick = (roles: string[]) => parts.filter((p) => roles.includes(p.role));
  const make = (file: string, title: string, desc: string, keep: Part[], hero: string, extra = ""): string => {
    // everything between the top bars and the footer that is not kept goes; the new heading goes before the first kept part
    const drop = parts.filter((p) => !["topbar", "footer"].includes(p.role) && !keep.includes(p));
    let h = home;
    // the parts not kept go first; then the new content goes before the first kept part, outside any box it is the first thing in (a dark footer box);
    // a page drawn once per screen width gets it in every copy (16 Dec, Dentelle: the tablet and phone copies kept the home page)
    const MK = "<!--pg-here-->"; const gs = [...new Set(parts.map((p) => p.g ?? 0))];
    const heads = gs.map((g) => { const gp = parts.filter((p) => (p.g ?? 0) === g); const last = gp[gp.length - 1]; const fk = keep.find((p) => (p.g ?? 0) === g) ?? gp.find((p) => p.role === "footer") ?? { start: last.end, end: last.end }; return { at: fk.start, end: fk.start, put: MK }; });
    const marks = [...drop.map((p) => ({ at: p.start, end: p.end, put: "" })), ...heads].sort((a, b) => b.at - a.at || (a.put ? 1 : -1));
    for (const m of marks) h = h.slice(0, m.at) + m.put + h.slice(m.end);
    for (let j = h.indexOf(MK); j >= 0; j = h.indexOf(MK)) { h = h.slice(0, j) + h.slice(j + MK.length); const at = outerStart(h, j); h = h.slice(0, at) + hero + extra + h.slice(at); }
    h = h.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
      .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(desc)}`).replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(desc)}`)
      .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`)
      .replace(/(<link rel="canonical" href=")[^"]*/, `$1${domain}/${file}`).replace(/(<meta property="og:url" content=")[^"]*/, `$1${domain}/${file}`)
      // the home page's structured data (FAQ, product) belongs to the home page
      .replace(/<script type="application\/ld\+json">\{"@context":"https:\/\/schema.org","@type":"FAQPage"[\s\S]*?<\/script>/, keep.some((p) => p.role === "faq") ? "$&" : "");
    // the home page has the one main heading (h1): on a page the new heading is the h1, so the kept parts' h1 (none) stay as they are
    return h;
  };
  const brand = client.name;
  const about = make("about.html", `About ${brand}`, t["about.seo"] ?? t["about.sub"] ?? "", pick(["proof", "reviews", "cta"]),
    heading(home, t["about.title"] ?? `About ${brand}`, t["about.title2"] ?? "", t["about.sub"] ?? ""),
    `<section class="pg-text"><div class="pg-in">${["about.p1", "about.p2", "about.p3"].filter((k) => t[k]).map((k) => para(home, t[k])).join("")}</div></section>`);
  const features = make("features.html", `${t["features.title"] ?? "Features"} | ${brand}`, t["features.seo"] ?? t["features.sub"] ?? "", pick(["feature", "cta"]),
    heading(home, t["features.title"] ?? "Features", t["features.title2"] ?? "", t["features.sub"] ?? ""));
  const form = `<section class="pg-form" id="contact-form"><form action="${mail ? "mailto:" + mail : "#"}" method="post" enctype="text/plain" data-form="contact">
<label>${esc(t["contact.name"] ?? "Name")}<input name="name" autocomplete="name" required></label>
<label>${esc(t["contact.email"] ?? "Work email")}<input name="email" type="email" autocomplete="email" required></label>
<label class="wide">${esc(t["contact.company"] ?? "Company")}<input name="company" autocomplete="organization"></label>
<label class="wide">${esc(t["contact.message"] ?? "Message")}<textarea name="message" required></textarea></label>
<button type="submit">${esc(t["contact.send"] ?? "Send")}</button>${t["contact.reply"] ? `<p class="note">${esc(t["contact.reply"])}</p>` : ""}</form></section>`;
  const contact = make("contact.html", `${t["contact.title"] ?? "Contact"} | ${brand}`, t["contact.seo"] ?? t["contact.sub"] ?? "", pick(["faq"]),
    heading(home, t["contact.title"] ?? "Contact us", t["contact.title2"] ?? "", t["contact.sub"] ?? "") + form);
  const legal = (file: string, title: string, what: string) => make(file, `${title} | ${brand}`, `${title} of ${brand}.`, [],
    heading(home, title, "", "") + `<section class="pg-text"><div class="pg-in">${para(home, "[" + what + ": to be written or checked by your lawyer before the site goes live.]")}</div></section>`);
  const terms = legal("terms.html", t["terms.title"] ?? "Terms of use", "Terms of use");
  const privacy = legal("privacy.html", t["privacy.title"] ?? "Privacy policy", "Privacy policy");

  // links: by what they say; on the other pages, links to parts of the home page go to the home page
  const route = (h: string, onHome: boolean): string => {
    const ids = new Set([...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    // what each part of the home page is about: its words, from its id to the next id'd part
    // a section's place marker is often an empty element inside the section it names: its words are those of the closest part around it that has a heading
    const parts = partWords(home);
    const SYN: Record<string, string[]> = { how: ["step", "first", "define", "then"], works: ["step"], process: ["step"], it: [], integrations: ["hubspot", "salesforce", "zoho", "crm", "integrat", "connect", "inbox", "platform", "tools"],
      pricing: ["price", "plan", "month", "year"], plans: ["price", "plan", "month"], faq: ["question", "answer"], questions: ["question"], reviews: ["review", "customer"], testimonials: ["customer", "review"] };
    // the link's words (or, for words like "how it works", what such a part holds) count most in the part's heading; a questions part (FAQ) only for a FAQ link
    const score = (id: string, text: string) => { const p = parts.find((x) => x.id === id); if (!p) return 0; const low = text.toLowerCase();
      if (p.asks >= 4 && !/faq|question/.test(low)) return 0;
      const ws = [...new Set(low.split(/[^a-z0-9]+/).filter((w) => w.length >= 3).flatMap((w) => (SYN[w] ? SYN[w] : [w.length >= 5 ? w.slice(0, -1) : w])))];
      return ws.reduce((n, w) => n + 4 * Math.min(2, p.head.split(w).length - 1) + Math.min(3, p.words.split(w).length - 1), 0); };
    // a section link: to the part whose words fit what the link says (the reference's labels were rewritten, so its targets may no longer fit)
    const bestFor = (text: string, href: string): string | null => { if (!parts.length || text.split(" ").length > 4) return null;
      const now = score(href.slice(1), text); const best = parts.map((p) => ({ id: p.id, n: score(p.id, text) })).sort((a, b) => b.n - a.n)[0];
      return best && best.n > now && best.n >= 3 ? "#" + best.id : null; };
    h = h.replace(/<a\b([^>]*?)\shref="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g, (m, pre, href, post, inner) => {
      const text = once(inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
      let to: string | null = null;
      const L = (client as { links?: Record<string, string> }).links ?? {};
      // the logo (the business name alone) goes to the top of the home page
      if (text === brand && (href === "#" || href.startsWith("#"))) return `<a${pre} href="${onHome ? "#top" : "index.html"}"${post}>${inner}</a>`;
      if (/^mailto:|^#/.test(href) && /^(start|sign ?up|get started|try)\b/i.test(text) && L.signup) to = L.signup;
      else if (/^mailto:|^#/.test(href) && /^(log ?in|sign ?in)$/i.test(text) && L.login) to = L.login;
      else if (/^mailto:/.test(href) && /^(contact( us)?|contact sales|talk to sales)$/i.test(text)) to = "contact.html";
      else if (href === "#" || href.startsWith("#")) {
        const lf = ((client.form as { pages?: string[] } | undefined)?.pages ?? []).find((l) => l.toLowerCase() === text.toLowerCase()); const lfile = lf ? fileOf(lf) : "";
        if (lfile && lfile !== "index.html" && (have.includes(lfile) || extra.some((f) => f.path === lfile))) to = lfile;
        else if (/^about( us)?$/i.test(text)) to = "about.html"; else if (/^(contact( us)?|contact sales|talk to sales)$/i.test(text)) to = "contact.html";
        else if (/^(features|product)$/i.test(text)) to = "features.html";
        else if (/^terms/i.test(text)) to = "terms.html"; else if (/^privacy/i.test(text)) to = "privacy.html";
        else if (/^(blog|404|careers|changelog|security)$/i.test(text) && href === "#") return ""; // no such page
        else if (href.length > 1 && bestFor(text, href)) to = (onHome ? "" : "index.html") + bestFor(text, href);
        else if (!onHome && href.length > 1 && !ids.has(href.slice(1))) to = "index.html" + href;
        else if (!onHome && href === "#top") to = "#top";
      }
      return to ? `<a${pre} href="${to}"${post}>${inner}</a>` : m;
    });
    return h;
  };
  // 16 Dec (Ember): the pages the client chose that neither the reference nor the list above has (Gallery, FAQ, Pricing, Reviews): the home page's
  // parts of that kind under the page's heading; a page with no such part is not made (said in the notes)
  const fileOf = (l: string) => { const k = l.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); return /^(services?|features?)$/.test(k) ? "features.html" : /^(about|about-us)$/.test(k) ? "about.html" : /^(contact|contact-us)$/.test(k) ? "contact.html" : `${k || "page"}.html`; };
  const extra: PageFile[] = []; const skipped: string[] = [];
  for (const label of ((client.form as { pages?: string[] } | undefined)?.pages ?? [])) { const file = fileOf(label); if (/^(home|index)$/i.test(label.trim()) || have.includes(file) || ["about.html", "features.html", "contact.html", "terms.html", "privacy.html"].includes(file)) continue;
    const k = label.toLowerCase(); const keep = /faq|question/.test(k) ? pick(["faq"]) : /pric|plan/.test(k) ? pick(["pricing"]) : /review|testimon/.test(k) ? pick(["reviews"]) : /galler|photo|portfolio|work/.test(k) ? parts.filter((p) => !["topbar", "footer", "hero"].includes(p.role) && (p.html.match(/<img\b/g) ?? []).length >= 3) : [];
    if (!keep.length) { skipped.push(label); continue; }
    extra.push({ path: file, content: make(file, `${label} | ${brand}`, t["about.seo"] ?? "", keep, heading(home, label, "", "")) }); }
  const files: PageFile[] = [
    { path: "about.html", content: route(about, false) }, { path: "features.html", content: route(features, false) },
    { path: "contact.html", content: route(contact, false) }, { path: "terms.html", content: route(terms, false) }, { path: "privacy.html", content: route(privacy, false) }, ...extra.map((f) => ({ path: f.path, content: route(f.content!, false) }))];
  const made = files.map((f) => f.path).filter((p) => !have.includes(p));
  notes.push(`Pages from the home page's parts: ${made.map((p) => p.replace(".html", "")).join(", ") || "none"} (parts: ${parts.map((p) => p.role).join(", ")}).${skipped.length ? ` NOT MADE (no such part in the home page or the reference): ${skipped.join(", ")}.` : ""}`);
  // section names follow the client's words: a part a nav link points to is named after that link ("Integrations" -> #integrations), in every page
  let h0 = route(home, true); const names = new Map<string, string>(); const taken = new Set([...h0.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  // 17 Dec (Ledgerly): only the links of the TOP MENU name a section. A button ("Start free", "Get started") that points at a section named it after the button,
  // so the testimonials were "#start-free" and the nav's Testimonials link jumped to the pricing
  const menuHtml = /<nav\b[\s\S]*?<\/nav>/i.exec(h0)?.[0] ?? /<header\b[\s\S]*?<\/header>/i.exec(h0)?.[0] ?? h0;
  for (const m of menuHtml.matchAll(/<a\b[^>]*href="#([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) { const t = once(m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
    const slug = t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); if (!slug || /^(get started|start( free| now| today)?|sign ?up|sign ?in|log ?in|try( it)?( free)?|book( a)?( demo| call)?|join( now)?|free( trial)?|request( a)? demo|contact( us)?)$/i.test(t) || t.split(" ").length > 4 || m[1] === "top" || t === brand || names.has(m[1]) || [...names.values()].includes(slug) || slug === m[1]) continue;
    names.set(m[1], slug); }
  const ren = (h: string) => { let o = h; for (const [from, to] of names) o = o.split(`id="${from}"`).join(`id="@@${to}"`).split(`href="#${from}"`).join(`href="#@@${to}"`).split(`href="index.html#${from}"`).join(`href="index.html#@@${to}"`);
    return o.replace(/="(#|index\.html#)?@@/g, '="$1').replace(/id="@@/g, 'id="'); };
  if (names.size) { h0 = ren(h0); for (const f of files) f.content = ren(f.content!); notes.push(`Section names follow the nav: ${[...names].map(([a, b]) => a + " -> " + b).join(", ")}.`); }
  void taken;
  return { files, home: h0, css: PAGE_CSS, notes };
}

/** for each element with an id: the words of the closest part around it that holds a heading (h1-h3), lower case, at most 2500 letters */
function partWords(html: string): Array<{ id: string; words: string; head: string; asks: number }> {
  const doc = parseDocument(html); const out: Array<{ id: string; words: string; head: string; asks: number }> = [];
  const isEl = (n: unknown): n is import("domhandler").Element => !!n && (n as { type?: string }).type === "tag";
  for (const el of DomUtils.findAll((n) => !!n.attribs?.id, doc.children)) {
    let p: import("domhandler").Element | null = el;
    while (p && !DomUtils.findOne((n) => /^h[1-3]$/.test(n.name), p.children, true)) p = isEl(p.parent) ? p.parent : null;
    if (!p) continue;
    const words = DomUtils.textContent(p).replace(/\s+/g, " ").toLowerCase().slice(0, 20000);
    const h = DomUtils.findOne((n) => /^h[1-3]$/.test(n.name), p.children, true); const head = h ? DomUtils.textContent(h).toLowerCase() : "";
    const asks = DomUtils.findAll((n) => /^(h[2-6]|button|summary)$/.test(n.name) || n.name === "p", p.children).filter((n) => /\?\s*$/.test(DomUtils.textContent(n).trim())).length;
    out.push({ id: el.attribs.id, words, head, asks });
  }
  return out;
}

/** where to put new content before a part: a <footer> or <section> is often wrapped in its own box (a dark footer component); the new content goes before the
    outermost wrapper that holds only this part, so it never lands inside the footer's dark box */
function outerStart(html: string, at: number): number {
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  const el = DomUtils.findOne((n) => n.startIndex === at, doc.children, true); if (!el) return at;
  let n: import("domhandler").Element = el;
  for (let p = n.parent; p && (p as { type?: string }).type === "tag"; p = p.parent) {
    const pe = p as import("domhandler").Element; const kids = pe.children.filter((c) => c.type === "tag" && !/^(style|script)$/.test((c as import("domhandler").Element).name));
    if (kids[0] !== n || /^(body|main)$/.test(pe.name) || pe.attribs.id === "main") break; n = pe;
  }
  return n.startIndex ?? at;
}

/** Rolling link text is written several times ("Pricing Pricing Pricing"): the words once. */
export function once(t: string): string { const w = t.split(" "); for (let k = 1; k <= w.length / 2; k++) if (w.length % k === 0 && w.every((x, i) => x === w[i % k])) return w.slice(0, k).join(" "); return t; }
