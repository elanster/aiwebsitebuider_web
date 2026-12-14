/* INNER PAGES AGAINST THE REFERENCE'S OWN PAGES. The compare used to measure only the home page, so About and Services were never held to the reference and always
   came out different. This finds, for each built inner page, the reference page of the same kind (About to About, Services to Services, Features or Solutions,
   Pricing to Pricing, Contact to Contact) from the links on the reference's home page, same site only. Nothing is fetched but the reference's public home page. */

/** kinds of page and the words their links use */
const KINDS: [string, RegExp][] = [
  ["about", /about|company|story|team|who-we-are|mission/],
  ["services", /service|solution|offer|what-we-do|expertise|capabilit|feature|product|platform/],
  ["pricing", /pricing|plans|price/],
  ["contact", /contact|get-in-touch|book|demo/],
  ["work", /work|case|project|portfolio|customer|client|stor(y|ies)/],
  ["blog", /blog|news|journal|article|insight|resource/],
  ["faq", /faq|help|support/],
  ["careers", /career|job|join/],
];
export const pageKind = (s: string): string | undefined => KINDS.find(([, re]) => re.test(s.toLowerCase()))?.[0];

/** same-site links found in a page's HTML, as absolute addresses without query or hash, home page left out */
export function siteLinks(html: string, base: string): string[] {
  const b = new URL(base); const out = new Set<string>();
  for (const m of html.matchAll(/<a\b[^>]*\shref\s*=\s*["']([^"'#]+)[^"']*["']/gi)) {
    try { const u = new URL(m[1], b); if (u.host !== b.host || !/^https?:$/.test(u.protocol)) continue; u.hash = ""; u.search = ""; const p = u.pathname.replace(/\/+$/, ""); if (!p || p === "/" || /\.(png|jpe?g|webp|svg|pdf|zip)$/i.test(p)) continue; out.add(u.origin + p); } catch { /* not a link */ }
  }
  return [...out];
}

/** for each built inner page (file + name), the reference page of the same kind, if the reference has one */
export function matchInnerPages(pages: { file: string; name: string }[], links: string[]): { file: string; name: string; url: string }[] {
  const out: { file: string; name: string; url: string }[] = []; const used = new Set<string>();
  for (const p of pages) {
    if (/^index\.html?$/i.test(p.file)) continue;
    const kind = pageKind(`${p.name} ${p.file}`); if (!kind) continue;
    // a legal page is never the match for a content page (14 Dec, Kora: "terms-of-service" counted as a Services page, so our Services page was judged against the terms)
    const legal = (u: string) => /(terms|privacy|cookie|legal|imprint|impressum|gdpr|disclaimer|policy)/i.test(new URL(u, "https://x.invalid").pathname);
    const hit = links.find((l) => !used.has(l) && (!legal(l) || legal(`/${p.file}`)) && pageKind(new URL(l).pathname) === kind);
    if (hit) { used.add(hit); out.push({ ...p, url: hit }); }
  }
  return out;
}

/** the reference's inner pages for the built ones, from its home page's links (empty when the page cannot be read) */
export async function referenceInnerPages(refUrl: string, pages: { file: string; name: string }[], fetcher: typeof fetch = fetch): Promise<{ file: string; name: string; url: string }[]> {
  try {
    const r = await fetcher(refUrl, { redirect: "follow", signal: AbortSignal.timeout(15_000) }); if (!r.ok) return [];
    return matchInnerPages(pages, siteLinks(await r.text(), r.url || refUrl)).slice(0, 4);
  } catch { return []; }
}
