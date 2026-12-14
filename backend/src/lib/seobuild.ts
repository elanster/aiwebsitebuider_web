import type { Problem } from "./owners";

/* ON-PAGE SEO FOR A BUILD, BY CODE (12 Dec). No AI call: the planner already wrote each page's title and description from the client's brief, so this pass
   only makes them fit (title up to 60 characters, description up to 155, cut at a word), adds the social preview tags, and checks what a search engine
   reads in order: one H1, headings that never skip a level, the client's main terms in the H1 or title, a picture text on every content picture, and a link
   to every other page. A heading problem inside a section slot goes to the agent that built that slot. Keywords come from the brief, never invented. */

export type SeoPage = { file: string; title: string; description: string };

const fit = (s: string, n: number) => { const t = s.replace(/\s+/g, " ").trim(); if (t.length <= n) return t; const cut = t.slice(0, n - 1); return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), n - 20)).replace(/[\s,;:–-]+$/, "")}…`; };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const text = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();

/** The client's main terms, from what they offer (\"Shared project boards; Automatic weekly status reports\" → [\"project boards\", \"status reports\", …]). */
export function briefTerms(offer: string): string[] {
  const stop = /^(the|a|an|and|or|for|per|of|to|with|your|our|automatic|shared|simple|easy|free|best)$/i;
  const parts = offer.split(/[;,\n]|\band\b/).map((p) => p.trim().toLowerCase()).filter(Boolean);
  const terms = parts.map((p) => p.split(/\s(?:per|for|with|of|to|in|on|from)\s/)[0].split(/\s+/).filter((w) => !stop.test(w)).slice(-2).join(" ")).filter((t) => t.length > 3);
  return [...new Set(terms)].slice(0, 6);
}

/** Sets the fitted title, description and social tags in a page's head (replacing what is there). */
export function seoHead(html: string, p: SeoPage, siteName: string): string {
  const title = fit(p.title || siteName, 60), desc = fit(p.description, 155);
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(title)}</title>`);
  if (!/<title>/i.test(out)) out = out.replace(/<head([^>]*)>/i, `<head$1>\n<title>${esc(title)}</title>`);
  out = out.replace(/<meta\s+name=["']description["'][^>]*>\s*/gi, "").replace(/<meta\s+property=["']og:(title|description|type|site_name)["'][^>]*>\s*/gi, "");
  const tags = [`<meta name="description" content="${esc(desc)}">`, `<meta property="og:type" content="website">`, `<meta property="og:site_name" content="${esc(siteName)}">`, `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(desc)}">`].join("\n");
  return out.replace(/<\/title>/i, `</title>\n${tags}`);
}

/** What a search engine would mark on one built page. Pure: the html in, the problems out. */
export function seoProblems(file: string, html: string, o: { terms: string[]; pages: string[] }): Problem[] {
  const out: Problem[] = [];
  const body = html.replace(/<head[\s\S]*?<\/head>/i, "").replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, "");
  const heads = [...body.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ level: Number(m[1]), text: text(m[2]), at: m.index ?? 0 }));
  const slotAt = (at: number) => { const before = body.slice(0, at); const all = [...before.matchAll(/data-slot-id="([^"]+)"/g)]; const last = all[all.length - 1]; if (!last) return undefined; const opened = before.lastIndexOf(last[0]); const closes = (before.slice(opened).match(/<\/section>/g) ?? []).length; return closes ? undefined : last[1]; };
  const h1 = heads.filter((h) => h.level === 1);
  if (h1.length > 1) out.push({ id: "seo-h1-many", severity: "medium", what: `${file}: ${h1.length} H1 headings; a page has one`, fix: `Keep one H1 (the page's main heading) and make the others H2: ${h1.slice(1).map((h) => `"${h.text.slice(0, 40)}"`).join(", ")}.`, page: file, slot: slotAt(h1[1].at) });
  for (let i = 1; i < heads.length; i++) {
    const a = heads[i - 1], b = heads[i];
    if (b.level > a.level + 1) { out.push({ id: "seo-heading-skip", severity: "low", what: `${file}: the heading "${b.text.slice(0, 50)}" is an H${b.level} straight after an H${a.level}`, fix: `Make it an H${a.level + 1} (keep its look with a class), so the outline never skips a level.`, page: file, slot: slotAt(b.at) }); break; }
  }
  const title = text(/<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "").toLowerCase();
  const top = `${title} ${(h1[0]?.text ?? "").toLowerCase()}`;
  if (o.terms.length && !o.terms.some((t) => t.split(" ").every((w) => top.includes(w.replace(/s$/, ""))))) out.push({ id: "seo-terms", severity: "low", what: `${file}: neither the title nor the H1 names what the client offers (${o.terms.slice(0, 3).join(", ")})`, fix: "Work one of the client's main terms into the H1 or the subheading under it, naturally (never a list of keywords).", page: file, slot: h1[0] ? slotAt(h1[0].at) : undefined });
  const noAlt = [...body.matchAll(/<img\b(?![^>]*\balt=)[^>]*>/gi)].length;
  if (noAlt) out.push({ id: "seo-alt", severity: "medium", what: `${file}: ${noAlt} picture(s) without a picture text (alt)`, fix: "Give every content picture an alt text that says what it shows; a decorative one gets alt=\"\".", page: file });
  const links = new Set([...body.matchAll(/href="([^"#?]+\.html)/gi)].map((m) => m[1].replace(/^\.?\//, "")));
  const missing = o.pages.filter((p) => p !== file && !links.has(p));
  if (missing.length) out.push({ id: "seo-links", severity: "low", what: `${file}: no link to ${missing.join(", ")}`, fix: "Link every page from the menu or the footer, so visitors and search engines reach it.", page: file });
  return out;
}

/** Duplicate titles across pages (each page needs its own). */
export function duplicateTitles(pages: { file: string; html: string }[]): Problem[] {
  const seen = new Map<string, string>(); const out: Problem[] = [];
  for (const p of pages) { const t = text(/<title>([\s\S]*?)<\/title>/i.exec(p.html)?.[1] ?? "").toLowerCase(); if (!t) continue; const was = seen.get(t); if (was) out.push({ id: "seo-title-dup", severity: "medium", what: `${p.file} has the same title as ${was}`, fix: "Give every page its own title that says what is on it.", page: p.file }); else seen.set(t, p.file); }
  return out;
}

/** The search phrases the field research found (the "Words people search with" list it wrote into the index), most important first. */
export function researchedKeywords(index = ""): string[] {
  const at = index.search(/^### Words people search with\s*$/m); if (at < 0) return [];
  const rest = index.slice(at).split("\n").slice(1);
  const out: string[] = [];
  for (const l of rest) { if (/^#{2,3}\s/.test(l)) break; const m = /^-\s+(.+)$/.exec(l.trim()); if (m) out.push(m[1].trim().toLowerCase()); }
  return out.slice(0, 8);
}
