import type { DraftFile } from "@/db/schema";
import { htmlPages, readMeta } from "@/lib/pagemanager";
import { indexablePages } from "@/lib/sitemapgen";

/* Site-wide search settings, set by the owner in the editor's SEO panel (no code):
   - the site's address (for canonical links, the sitemap and llms.txt),
   - Google and Bing verification codes,
   - Google Analytics or Plausible,
   - extra code for the <head> (a chat widget, a pixel),
   - the business details search engines and AI assistants read (JSON-LD on the home page).
   Everything is written into each page between two comments, so saving again replaces it and never stacks up.
   The settings live in the draft's `source.seo`; robots.txt, sitemap.xml and llms.txt are ordinary files of the draft. */

export type BusinessInfo = { type: string; name: string; description: string; phone: string; email: string; street: string; city: string; region: string; postcode: string; country: string; hours: string; priceRange: string; sameAs: string };
/** A script the owner added (chat widget, Meta Pixel, Tag Manager…): where it goes, and whether it is switched on. */
export type SiteScript = { id: string; name: string; code: string; place: "head" | "body"; on: boolean };
/** An old address that now lives somewhere else (a renamed or deleted page). `to` is a page of the site or a full https address. */
export type Redirect = { from: string; to: string };
export type SeoSettings = { siteUrl: string; google: string; bing: string; ga4: string; plausible: string; headCode: string; scripts: SiteScript[]; business: BusinessInfo;
  /** the picture shown when a page without its own is shared on social media or in chat apps */
  shareImage: string;
  /** question-and-answer data (FAQPage) from the FAQ sections of each page */
  faq: boolean;
  /** tell Bing and the other IndexNow search engines about changed pages when publishing; the key is made by the CMS */
  indexNow: boolean; indexNowKey: string;
  redirects: Redirect[] };

export const BUSINESS_TYPES: string[] = ["LocalBusiness", "Organization", "Restaurant", "CafeOrCoffeeShop", "Church", "HealthClub", "BeautySalon", "HairSalon", "Dentist", "MedicalClinic", "School",
  "Store", "ProfessionalService", "HomeAndConstructionBusiness", "CleaningService", "Photographer", "LegalService", "AccountingService", "RealEstateAgent", "AutoRepair", "Hotel"];
// Types schema.org does not have are written as their nearest real type, with the owner's word kept in the description.
const REAL_TYPE: Record<string, string> = { CleaningService: "HomeAndConstructionBusiness", Photographer: "ProfessionalService" };

const EMPTY_BIZ: BusinessInfo = { type: "LocalBusiness", name: "", description: "", phone: "", email: "", street: "", city: "", region: "", postcode: "", country: "", hours: "", priceRange: "", sameAs: "" };
export const EMPTY_SEO: SeoSettings = { siteUrl: "", google: "", bing: "", ga4: "", plausible: "", headCode: "", scripts: [], business: EMPTY_BIZ, shareImage: "", faq: true, indexNow: true, indexNowKey: "", redirects: [] };

const str = (v: unknown, max: number) => (typeof v === "string" ? v : "").slice(0, max);
/** The settings saved with a draft (missing ones are empty). */
export function readSeo(source: unknown): SeoSettings {
  const s = ((source && typeof source === "object" ? (source as { seo?: unknown }).seo : null) ?? {}) as Record<string, unknown>;
  const b = (s.business && typeof s.business === "object" ? s.business : {}) as Record<string, unknown>;
  const business = Object.fromEntries(Object.keys(EMPTY_BIZ).map((k) => [k, str(b[k], k === "description" || k === "hours" || k === "sameAs" ? 1200 : 200)])) as BusinessInfo;
  if (!business.type) business.type = "LocalBusiness";
  const scripts: SiteScript[] = (Array.isArray(s.scripts) ? s.scripts : []).slice(0, 20).map((x: Record<string, unknown>, i: number) => ({ id: str(x?.id, 20) || "s" + i, name: str(x?.name, 60), code: str(x?.code, 20000), place: x?.place === "body" ? "body" as const : "head" as const, on: x?.on !== false }));
  const redirects: Redirect[] = (Array.isArray(s.redirects) ? s.redirects : []).slice(0, 200).map((x: Record<string, unknown>) => ({ from: str(x?.from, 300), to: str(x?.to, 500) })).filter((r) => r.from && r.to);
  const key = str(s.indexNowKey, 64);
  return { siteUrl: str(s.siteUrl, 200), google: str(s.google, 200), bing: str(s.bing, 200), ga4: str(s.ga4, 40), plausible: str(s.plausible, 120), headCode: str(s.headCode, 8000), scripts, business,
    shareImage: str(s.shareImage, 500), faq: s.faq !== false, indexNow: s.indexNow !== false, indexNowKey: /^[a-f0-9]{32}$/.test(key) ? key : "", redirects };
}

/** Checks the settings the owner typed and returns them cleaned, or the first problem in plain words. */
export function cleanSeo(raw: SeoSettings): { ok: true; seo: SeoSettings } | { ok: false; error: string } {
  const t = (v: string) => (v ?? "").trim();
  let siteUrl = t(raw.siteUrl).replace(/\/+$/, "");
  if (siteUrl && !/^https?:\/\//i.test(siteUrl)) siteUrl = "https://" + siteUrl;
  if (siteUrl) { try { const u = new URL(siteUrl); if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".")) throw 0; siteUrl = `${u.protocol}//${u.host}`; } catch { return { ok: false, error: "The website address does not look right. Write it like https://www.yoursite.com" }; } }
  // A verification code may be pasted as the whole <meta> tag: only its content is kept.
  const code = (v: string) => { const s = t(v); const m = /content\s*=\s*["']([^"']+)["']/i.exec(s); return (m ? m[1] : s).trim(); };
  const google = code(raw.google), bing = code(raw.bing);
  if (!/^[\w-]{0,120}$/.test(google)) return { ok: false, error: "The Google verification code may only hold letters, numbers, - and _. Paste the code from Search Console (or its whole <meta> tag)." };
  if (!/^[\w-]{0,120}$/.test(bing)) return { ok: false, error: "The Bing verification code may only hold letters, numbers, - and _." };
  const ga4 = t(raw.ga4).toUpperCase();
  if (ga4 && !/^G-[A-Z0-9]{4,20}$/.test(ga4)) return { ok: false, error: "A Google Analytics ID starts with G- (for example G-AB12CD34EF)." };
  const plausible = t(raw.plausible).replace(/^https?:\/\//i, "").replace(/\/.*$/, "").toLowerCase();
  if (plausible && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(plausible)) return { ok: false, error: "For Plausible, write the site's domain as it is set up there, like yoursite.com" };
  const headCode = (raw.headCode ?? "").trim();
  if (/<\/head|<body|<html/i.test(headCode)) return { ok: false, error: "The extra code must only be what goes inside <head> (scripts, meta or link tags), not a whole page." };
  const scripts: SiteScript[] = [];
  for (const [i, x] of (raw.scripts ?? []).slice(0, 20).entries()) {
    const name = t(x.name).slice(0, 60) || `Script ${i + 1}`; const code = (x.code ?? "").trim();
    if (!code) continue;
    if (code.length > 20000) return { ok: false, error: `“${name}” is too long (20,000 characters at most).` };
    if (/<\/?(html|head|body)\b/i.test(code)) return { ok: false, error: `“${name}” must be only the snippet the service gives you (script, noscript, meta or link tags), not a whole page.` };
    if (!/^\s*</.test(code)) return { ok: false, error: `“${name}” must start with a tag, like <script …>. Paste the code exactly as the service gives it.` };
    scripts.push({ id: /^[\w-]{1,20}$/.test(x.id ?? "") ? x.id : "s" + Date.now().toString(36) + i, name, code, place: x.place === "body" ? "body" : "head", on: x.on !== false });
  }
  const b = raw.business ?? EMPTY_BIZ;
  const business: BusinessInfo = Object.fromEntries(Object.keys(EMPTY_BIZ).map((k) => [k, t((b as Record<string, string>)[k] ?? "")])) as BusinessInfo;
  if (!BUSINESS_TYPES.includes(business.type)) business.type = "LocalBusiness";
  if (business.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(business.email)) return { ok: false, error: "The business email address does not look right." };
  const shareImage = t(raw.shareImage ?? "").replace(/^\.?\//, "");
  if (shareImage && !/^https:\/\/[^\s"<>]+$/i.test(shareImage) && !/^[\w./%-]+\.(png|jpe?g|webp|gif|avif)$/i.test(shareImage))
    return { ok: false, error: "The share picture must be a picture on the site (like images/cover.jpg) or a full https address." };
  const redirects: Redirect[] = []; const seen = new Set<string>();
  for (const r of (raw.redirects ?? []).slice(0, 200)) {
    if (!t(r.from) && !t(r.to)) continue;
    const from = oldPath(r.from, siteUrl); if (!from) return { ok: false, error: `“${t(r.from)}” is not an address on this website. Write it like /old-page or old-page.html` };
    const ext = /^https:\/\/[^\s"<>]+$/i.test(t(r.to)) && !(siteUrl && t(r.to).startsWith(siteUrl + "/")); const to = ext ? t(r.to) : oldPath(r.to, siteUrl);
    if (!to) return { ok: false, error: `Choose where ${from} should go.` };
    if (to === from || seen.has(from)) continue; seen.add(from); redirects.push({ from, to });
  }
  const indexNowKey = /^[a-f0-9]{32}$/.test(raw.indexNowKey ?? "") ? raw.indexNowKey : "";
  return { ok: true, seo: { siteUrl, google, bing, ga4, plausible, headCode, scripts, business, shareImage, faq: raw.faq !== false, indexNow: raw.indexNow !== false, indexNowKey, redirects } };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** index.html → "", blog/index.html → "blog/", about.html → "about.html" */
const urlPath = (p: string) => p.replace(/(^|\/)index\.html?$/i, "$1");
export const pageUrl = (siteUrl: string, path: string) => `${siteUrl}/${urlPath(path)}`;
/** The SEO settings with the website's own address filled in when the SEO panel has none. Without an address a published site got
    no canonical links, no share previews (WhatsApp, Facebook, LinkedIn) and no full addresses in sitemap/Google tags, although the
    address was typed when publishing. The SEO panel's own address always wins. */
export function withSiteUrl(seo: SeoSettings, domain: string | null | undefined): SeoSettings {
  if (seo.siteUrl || !domain) return seo;
  let url = domain.trim().replace(/\/+$/, ""); if (!url) return seo;
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  try { const u = new URL(url); if (!/\./.test(u.hostname)) return seo; } catch { return seo; }
  return { ...seo, siteUrl: url };
}
/** An address as the owner may write it (/old-page, old-page.html, https://site.com/blog/, blog/post) → the file it is served from (old-page.html, blog/index.html). */
export function oldPath(raw: string, siteUrl = ""): string {
  let p = (raw ?? "").trim(); if (!p) return "";
  if (/^https?:\/\//i.test(p)) { try { const u = new URL(p); if (siteUrl && new URL(siteUrl).host !== u.host) return ""; p = u.pathname; } catch { return ""; } }
  p = p.replace(/[?#].*$/, ""); try { p = decodeURIComponent(p); } catch { return ""; }
  p = p.replace(/^\/+/, "");
  if (p === "" || p.endsWith("/")) p += "index.html"; else if (!/\.[a-z0-9]{2,5}$/i.test(p)) p += ".html";
  return /^[\w.-]+(\/[\w.-]+)*\.html?$/.test(p) && !p.split("/").includes("..") ? p : "";
}
/** A link from one page of the site to another that works wherever the site is hosted (also in a sub-folder). */
const relTo = (from: string, to: string) => "../".repeat(from.split("/").length - 1) + (urlPath(to) || "./");
const absImg = (seo: SeoSettings, src: string) => (/^https?:\/\//i.test(src) || !seo.siteUrl ? src : `${seo.siteUrl}/${src.replace(/^\.?\//, "").replace(/^(\.\.\/)+/, "")}`);
const plain = (html: string) => html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
/** The questions and answers of a page's FAQ: <details><summary>Question?</summary>answer</details>. Only questions (ending in ?) with a real answer count. */
export function faqOf(html: string): { q: string; a: string }[] {
  const out: { q: string; a: string }[] = [];
  for (const m of html.matchAll(/<details\b[^>]*>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi)) {
    const q = plain(m[1]), a = plain(m[2]);
    if (q.length < 4 || q.length > 300 || !/\?$/.test(q) || a.length < 2 || /\[[^\]]{2,}\]/.test(a + q)) continue;
    if (!out.some((x) => x.q === q)) out.push({ q, a: a.slice(0, 2000) });
  }
  return out.slice(0, 30);
}
const ld = (data: unknown) => `<script type="application/ld+json">\n${JSON.stringify(data, null, 2).replace(/<\//g, "<\\/")}\n</script>`;
const hasMeta = (html: string, attr: "property" | "name", key: string) => new RegExp(`<meta\\b[^>]*\\b${attr}\\s*=\\s*["']${key}["']`, "i").test(html);

const DAYS: Record<string, string> = { mo: "Mo", tu: "Tu", we: "We", th: "Th", fr: "Fr", sa: "Sa", su: "Su" };
/** "Mon-Fri 9:00-17:00" lines → schema.org openingHours ("Mo-Fr 09:00-17:00"). Lines it cannot read are left out. */
export function openingHours(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split(/\n|;/).map((x) => x.trim()).filter(Boolean)) {
    const m = /^([a-z]{2})[a-z]*\.?\s*(?:[-–to]+\s*([a-z]{2})[a-z]*\.?)?\s*[:,]?\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\s*[-–to]+\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/i.exec(line);
    if (!m) continue;
    const d1 = DAYS[m[1].toLowerCase()], d2 = m[2] ? DAYS[m[2].toLowerCase()] : ""; if (!d1 || (m[2] && !d2)) continue;
    const hh = (h: string, ap?: string) => { let n = Number(h) % 24; if (ap?.toLowerCase() === "pm" && n < 12) n += 12; if (ap?.toLowerCase() === "am" && n === 12) n = 0; return String(n).padStart(2, "0"); };
    out.push(`${d1}${d2 ? "-" + d2 : ""} ${hh(m[3], m[5])}:${m[4] ?? "00"}-${hh(m[6], m[8])}:${m[7] ?? "00"}`);
  }
  return out;
}

/** The business details as JSON-LD (schema.org), or "" when there is no business name yet. */
export function businessJsonLd(seo: SeoSettings, logo?: string): string {
  const b = seo.business; if (!b.name) return "";
  const type = REAL_TYPE[b.type] ?? b.type;
  const data: Record<string, unknown> = { "@context": "https://schema.org", "@type": type, name: b.name };
  if (b.description) data.description = b.description;
  if (seo.siteUrl) data.url = seo.siteUrl + "/";
  if (logo && seo.siteUrl) data.image = /^https?:/i.test(logo) ? logo : `${seo.siteUrl}/${logo.replace(/^\.?\//, "")}`;
  if (b.phone) data.telephone = b.phone;
  if (b.email) data.email = b.email;
  if (b.street || b.city || b.postcode) data.address = Object.fromEntries(Object.entries({ "@type": "PostalAddress", streetAddress: b.street, addressLocality: b.city, addressRegion: b.region, postalCode: b.postcode, addressCountry: b.country }).filter(([, v]) => v));
  const hours = openingHours(b.hours); if (hours.length && type !== "Organization") data.openingHours = hours;
  if (b.priceRange && type !== "Organization") data.priceRange = b.priceRange;
  const same = b.sameAs.split(/\s+/).filter((u) => /^https:\/\/[^\s"<>]+$/i.test(u)).slice(0, 12); if (same.length) data.sameAs = same;
  // "</" inside the JSON would end the script element early, so it is escaped.
  return JSON.stringify(data, null, 2).replace(/<\//g, "<\\/");
}

const START = "<!-- cms-seo: set in the CMS (SEO panel). Changes here are replaced on the next save. -->";
const END = "<!-- /cms-seo -->";
const BLOCK_RE = /[ \t]*<!-- cms-seo:[\s\S]*?<!-- \/cms-seo -->\n?/g;
/** Takes the CMS's own block out of a page (used before writing it again). */
export const stripSeoBlock = (html: string) => html.replace(BLOCK_RE, "");

/** The block for one page: canonical link, verification, analytics, the owner's code and (home page only) the business JSON-LD. */
export function seoBlock(seo: SeoSettings, path: string, home: boolean, logo?: string, html = ""): string {
  const lines: string[] = [];
  if (seo.siteUrl) lines.push(`<link rel="canonical" href="${esc(pageUrl(seo.siteUrl, path))}">`);
  // what a link shows when shared (Facebook, LinkedIn, WhatsApp, X): the page's own tags win, these only fill the gaps
  // (only once the owner gave the site's address or a share picture, and never on the "not found" page)
  if (html && (seo.siteUrl || seo.shareImage) && !/(^|\/)(404|500)\.html?$/i.test(path)) {
    const m = readMeta(html); const img = m.ogImage || (seo.shareImage ? absImg(seo, seo.shareImage) : "");
    if (!hasMeta(html, "property", "og:type")) lines.push(`<meta property="og:type" content="${home ? "website" : "article"}">`);
    if (!m.ogTitle && m.title) lines.push(`<meta property="og:title" content="${esc(m.title)}">`);
    if (!m.ogDescription && m.description) lines.push(`<meta property="og:description" content="${esc(m.description)}">`);
    if (seo.siteUrl && !hasMeta(html, "property", "og:url")) lines.push(`<meta property="og:url" content="${esc(pageUrl(seo.siteUrl, path))}">`);
    if (!m.ogImage && img) lines.push(`<meta property="og:image" content="${esc(img)}">`);
    if (!hasMeta(html, "name", "twitter:card")) lines.push(`<meta name="twitter:card" content="${img ? "summary_large_image" : "summary"}">`);
  }
  if (html && seo.faq) { const qa = faqOf(html); if (qa.length >= 2) lines.push(ld({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) })); }
  if (seo.google) lines.push(`<meta name="google-site-verification" content="${esc(seo.google)}">`);
  if (seo.bing) lines.push(`<meta name="msvalidate.01" content="${esc(seo.bing)}">`);
  if (seo.ga4) lines.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${seo.ga4}"></script>`, `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config","${seo.ga4}");</script>`);
  if (seo.plausible) lines.push(`<script defer data-domain="${esc(seo.plausible)}" src="https://plausible.io/js/script.js"></script>`);
  if (home) { const ld = businessJsonLd(seo, logo); if (ld) lines.push(`<script type="application/ld+json">\n${ld}\n</script>`); }
  if (seo.headCode) lines.push(seo.headCode);
  for (const s of seo.scripts ?? []) if (s.on && s.place === "head" && s.code) lines.push(`<!-- ${s.name.replace(/--/g, "-")} -->`, s.code);
  return lines.length ? `${START}\n${lines.join("\n")}\n${END}\n` : "";
}

const BODY_START = "<!-- cms-scripts: set in the CMS (SEO panel → Scripts). Changes here are replaced on the next save. -->";
const BODY_RE = /[ \t]*<!-- cms-scripts:[\s\S]*?<!-- \/cms-scripts -->\n?/g;
/** The scripts that go just before </body> (most chat widgets and pixels ask for that place). */
export function bodyScripts(seo: SeoSettings): string {
  const on = (seo.scripts ?? []).filter((s) => s.on && s.place === "body" && s.code);
  return on.length ? `${BODY_START}\n${on.map((s) => `<!-- ${s.name.replace(/--/g, "-")} -->\n${s.code}`).join("\n")}\n<!-- /cms-scripts -->\n` : "";
}

/** A picture the site uses as its logo or share picture, for the business details (first og:image, else a file called logo). */
function logoOf(files: DraftFile[]): string | undefined {
  for (const f of htmlPages(files)) { const og = readMeta(f.content).ogImage; if (og) return og; }
  return files.find((f) => /(^|\/)logo[^/]*\.(png|jpe?g|svg|webp)$/i.test(f.path))?.path;
}

/** Writes the settings into every page. A page's own canonical link is replaced when the site's address is known. */
export function applySeo(files: DraftFile[], seo: SeoSettings): DraftFile[] {
  const home = files.find((f) => /^index\.html?$/i.test(f.path))?.path ?? htmlPages(files)[0]?.path; const logo = logoOf(files);
  return files.map((f) => {
    if (f.b64 || !/\.html?$/i.test(f.path) || !/<\/head>/i.test(f.content)) return f;
    let html = stripSeoBlock(f.content);
    if (seo.siteUrl) html = html.replace(/[ \t]*<link\b(?=[^>]*\brel\s*=\s*["']canonical["'])[^>]*>\n?/gi, "");
    // a share picture must be a full address for Facebook and others to load it
    if (seo.siteUrl) html = html.replace(/(<meta\b(?=[^>]*\b(?:property|name)\s*=\s*["'](?:og:image|twitter:image)["'])[^>]*\bcontent\s*=\s*)(["'])([^"']+)\2/gi, (_m, pre: string, q: string, v: string) => `${pre}${q}${esc(absImg(seo, v.replace(/&amp;/g, "&")))}${q}`);
    const block = seoBlock(seo, f.path, f.path === home, logo, html);
    if (block) html = html.replace(/<\/head>/i, `${block}</head>`);
    html = html.replace(BODY_RE, "");
    const tail = bodyScripts(seo);
    if (tail) { const at = html.search(/<\/body>(?![\s\S]*<\/body>)/i); if (at >= 0) html = html.slice(0, at) + tail + html.slice(at); }
    return html === f.content ? f : { ...f, content: html };
  });
}

/* ---------- robots.txt, sitemap.xml and llms.txt ---------- */

const xmlEsc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
export function makeSitemap(files: DraftFile[], siteUrl: string): string {
  const now = new Date().toISOString().slice(0, 10);
  const urls = indexablePages(files).map((p) => `  <url><loc>${xmlEsc(pageUrl(siteUrl, p))}</loc><lastmod>${now}</lastmod></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
/** Search engines and AI assistants may read every page; the sitemap line is added when the address is known. */
export function makeRobots(siteUrl: string, opts: { blockAi?: boolean } = {}): string {
  const ai = opts.blockAi ? `\n# AI training crawlers are asked to stay away (AI search assistants may still read the site)\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: Google-Extended\nDisallow: /\n\nUser-agent: CCBot\nDisallow: /\n` : "";
  return `User-agent: *\nAllow: /\n${ai}${siteUrl ? `\nSitemap: ${siteUrl}/sitemap.xml\n` : ""}`;
}
/** llms.txt (llmstxt.org): a short plain summary of the site for AI assistants, with a link and one line for every page. */
export function makeLlms(files: DraftFile[], seo: SeoSettings, siteName: string): string {
  const b = seo.business; const name = b.name || siteName || "Website";
  const pages = indexablePages(files).map((p) => { const f = files.find((x) => x.path === p)!; const m = readMeta(f.content); return { p, title: m.title.replace(/\s*[|–-]\s*[^|–-]*$/, "").trim() || p, desc: m.description }; });
  const home = pages.find((x) => urlPath(x.p) === "");
  const summary = b.description || home?.desc || "";
  const link = (p: string) => (seo.siteUrl ? pageUrl(seo.siteUrl, p) : "/" + urlPath(p));
  const contact = [b.phone && `Phone: ${b.phone}`, b.email && `Email: ${b.email}`, [b.street, b.city, b.postcode, b.country].filter(Boolean).join(", ") && `Address: ${[b.street, b.city, b.postcode, b.country].filter(Boolean).join(", ")}`, b.hours && `Opening hours: ${b.hours.replace(/\n/g, "; ")}`].filter(Boolean);
  return [`# ${name}`, "", summary ? `> ${summary.replace(/\n/g, " ")}` : "", summary ? "" : null, contact.length ? contact.join("\n") : null, contact.length ? "" : null, "## Pages", "",
    ...pages.map((x) => `- [${x.title}](${link(x.p)})${x.desc ? `: ${x.desc}` : ""}`), ""].filter((l) => l !== null).join("\n").replace(/\n{3,}/g, "\n\n");
}

export const SEO_FILES = ["robots.txt", "sitemap.xml", "llms.txt"] as const;
export type SeoFile = (typeof SEO_FILES)[number];
/** A fresh version of one of the three files, from the pages as they are now. */
export function generateFile(path: SeoFile, files: DraftFile[], seo: SeoSettings, siteName: string, opts: { blockAi?: boolean } = {}): string | { error: string } {
  if (path === "robots.txt") return makeRobots(seo.siteUrl, opts);
  if (path === "llms.txt") return makeLlms(files, seo, siteName);
  if (!seo.siteUrl) return { error: "A sitemap may only hold full addresses, so first fill in the website's address above and save." };
  return makeSitemap(files, seo.siteUrl);
}
/** Checks a file the owner edited by hand. */
export function checkFile(path: SeoFile, content: string): string | null {
  if (content.length > 200_000) return "That file is too long.";
  if (path === "sitemap.xml" && content.trim() && !/<urlset\b[\s\S]*<\/urlset>\s*$/i.test(content.trim()) && !/<sitemapindex\b/i.test(content)) return "A sitemap must be XML with <urlset> … </urlset>. Press Make it again to get a correct one.";
  if (path === "robots.txt" && /<[a-z!]/i.test(content)) return "robots.txt is plain text (lines like User-agent: * and Allow: /), not HTML.";
  return null;
}

/** What still needs attention for search: pages without a title or a description, or with ones that are too long. */
export function seoChecks(files: DraftFile[], seo: SeoSettings): { level: "ok" | "warn"; text: string }[] {
  const out: { level: "ok" | "warn"; text: string }[] = [];
  const pages = htmlPages(files);
  const noDesc = pages.filter((f) => !readMeta(f.content).description).map((f) => f.path);
  const noTitle = pages.filter((f) => !readMeta(f.content).title).map((f) => f.path);
  const longTitle = pages.filter((f) => readMeta(f.content).title.length > 65).map((f) => f.path);
  const titles = pages.map((f) => readMeta(f.content).title).filter(Boolean); const dupTitle = titles.length !== new Set(titles).size;
  out.push(noTitle.length ? { level: "warn", text: `${noTitle.length} page(s) have no title: ${noTitle.slice(0, 4).join(", ")}` } : { level: "ok", text: "Every page has a title" });
  out.push(noDesc.length ? { level: "warn", text: `${noDesc.length} page(s) have no search description: ${noDesc.slice(0, 4).join(", ")}. Add one in Pages → Details.` } : { level: "ok", text: "Every page has a search description" });
  if (longTitle.length) out.push({ level: "warn", text: `${longTitle.length} title(s) are longer than about 65 characters and may be cut off in results` });
  if (dupTitle) out.push({ level: "warn", text: "Two or more pages share the same title. Give each page its own." });
  out.push(seo.siteUrl ? { level: "ok", text: "The website address is set (canonical links and the sitemap use it)" } : { level: "warn", text: "No website address yet: there is no sitemap and no canonical links" });
  out.push(seo.business.name ? { level: "ok", text: "Business details are filled in (shown to Google and AI assistants)" } : { level: "warn", text: "No business details yet: Google and AI assistants cannot read your name, address and hours" });
  const noShare = pages.filter((f) => !readMeta(f.content).ogImage).length;
  if (noShare && !seo.shareImage) out.push({ level: "warn", text: `${noShare} page(s) have no share picture: links shared on Facebook, WhatsApp or LinkedIn show no image. Choose one in “Sharing on social media”.` });
  else out.push({ level: "ok", text: "Every page shows a picture when it is shared" });
  const faqPages = seo.faq ? pages.filter((f) => faqOf(f.content).length >= 2).length : 0;
  if (faqPages) out.push({ level: "ok", text: `Questions and answers on ${faqPages} page(s) are given to Google and AI assistants` });
  if (seo.redirects.length) out.push({ level: "ok", text: `${seo.redirects.length} old address(es) send visitors on to the new page` });
  if (seo.indexNow) out.push(seo.siteUrl ? { level: "ok", text: "Bing and other search engines are told when you publish (IndexNow)" } : { level: "warn", text: "Fill in the website address so search engines can be told when you publish" });
  const have = new Set(files.map((f) => f.path));
  for (const p of SEO_FILES) out.push(have.has(p) ? { level: "ok", text: `${p} is ready` } : { level: "warn", text: `${p} is missing. Press Make it in the files below.` });
  return out;
}

/* ---------- moved pages: a small page at each old address sends visitors and search engines on ---------- */

const MOVED = "<!-- cms-redirect: made by the CMS (SEO panel → Moved pages) -->";
/** One page for every old address that is not a page of the site (any more). Chains (a → b → c) go straight to the end;
    an old address whose page is gone goes to the home page. The pages say noindex, so the sitemap and llms.txt leave them out. */
export function redirectFiles(files: DraftFile[], seo: SeoSettings): DraftFile[] {
  const live = new Set(htmlPages(files).map((f) => f.path)); const home = files.find((f) => /^index\.html?$/i.test(f.path))?.path ?? [...live][0];
  if (!home) return [];
  const map = new Map(seo.redirects.map((r) => [r.from, r.to] as const)); const taken = new Set(files.map((f) => f.path));
  const lang = /<html\b[^>]*\blang\s*=\s*["']([\w-]{2,12})["']/i.exec(files.find((f) => f.path === home)?.content ?? "")?.[1] ?? "en";
  const out: DraftFile[] = [];
  for (const { from } of seo.redirects) {
    if (taken.has(from)) continue;   // the address is a page (or file) again: it wins
    let to = map.get(from)!; for (let hop = 0; hop < 10 && !live.has(to) && map.has(to) && !/^https:/i.test(to); hop++) to = map.get(to)!;
    const ext = /^https:/i.test(to); if (!ext && !live.has(to)) to = home;
    const href = ext ? to : relTo(from, to); const canon = ext ? to : seo.siteUrl ? pageUrl(seo.siteUrl, to) : href;
    out.push({ path: from, content: `<!doctype html>
<html lang="${lang}"><head>
${MOVED}
<meta charset="utf-8"><title>This page has moved</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${esc(canon)}">
<meta http-equiv="refresh" content="0; url=${esc(href)}">
<script>location.replace(${JSON.stringify(href).replace(/</g, "\\u003c")}+location.hash)</script>
</head><body><p>This page has moved. <a href="${esc(href)}">Go to the new page</a>.</p></body></html>
` });
  }
  return out;
}
/** What publishing adds to the pages: the moved-page redirects and the IndexNow key file. */
export function publishExtras(files: DraftFile[], seo: SeoSettings): DraftFile[] {
  const key = indexNowFile(seo);
  return [...files, ...redirectFiles(files, seo), ...(key && !files.some((f) => f.path === key.path) ? [key] : [])];
}
export const isRedirectPage = (html: string) => html.includes(MOVED);

/* ---------- IndexNow: tell Bing (and Yandex, Seznam, Naver) which pages changed ---------- */

/** The key file IndexNow reads from the site to check the site is really ours. */
export function indexNowFile(seo: SeoSettings): DraftFile | null {
  return seo.indexNow && seo.siteUrl && seo.indexNowKey ? { path: `${seo.indexNowKey}.txt`, content: seo.indexNowKey } : null;
}
export const newIndexNowKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
/** Sends the addresses of the changed pages. Never throws: the publish already happened, so a failure is only reported. Google does not take part in IndexNow. */
export async function pingIndexNow(seo: SeoSettings, paths: string[], send: typeof fetch = fetch): Promise<{ sent: number; ok: boolean; message: string } | null> {
  if (!seo.indexNow || !seo.siteUrl || !seo.indexNowKey) return null;
  const urlList = [...new Set(paths.filter((p) => /\.html?$/i.test(p) && !/(^|\/)(404|500)\.html?$/i.test(p)).map((p) => pageUrl(seo.siteUrl, p)))].slice(0, 10_000);
  if (!urlList.length) return null;
  try {
    const r = await send("https://api.indexnow.org/indexnow", { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ host: new URL(seo.siteUrl).host, key: seo.indexNowKey, keyLocation: `${seo.siteUrl}/${seo.indexNowKey}.txt`, urlList }) });
    const why: Record<number, string> = { 400: "the request was not accepted", 403: "the key file is not on the website yet (it is checked again later)", 422: "the addresses do not belong to the website address in the SEO panel", 429: "too many requests; it will work next time" };
    return r.ok ? { sent: urlList.length, ok: true, message: `Told Bing and other search engines about ${urlList.length} page(s).` }
      : { sent: 0, ok: false, message: `Search engines were not told (IndexNow: ${why[r.status] ?? `answer ${r.status}`}).` };
  } catch (e) { return { sent: 0, ok: false, message: `Search engines were not told: ${(e as Error).message}` }; }
}
