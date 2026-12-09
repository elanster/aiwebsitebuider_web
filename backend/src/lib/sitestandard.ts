import type { DraftFile } from "@/db/schema";
import { BUSINESS_TYPES, readSeo, type SeoSettings } from "@/lib/siteseo";

/* A generated website should be complete before anyone touches it; the owner only edits what they want to change.
   addStandardPages() adds what is missing, in the website's own design (its head, menu and footer), and never changes what is there:
   - blog.html and article.html, wired to the CMS: on publish the CMS writes the article cards into blog.html (id="blogList") and
     turns article.html (id="articleApp") into one page per article (lib/gitpublish.ts, lib/articlepage.ts);
   - privacy.html, linked in every page's footer (the contact forms collect names and email addresses);
   - 404.html, the "page not found" page hosts show for a wrong address.
   seoDefaults() fills the SEO panel's empty fields from the build answers: the business details Google reads (name, kind, phone,
   email, address, social links) and the picture shown when a page is shared.
   Both are deterministic (no AI, no network) and safe to run again: a page or setting that exists is left alone. */

export type Brief = { name?: string; kind?: string; about?: string; phone?: string; email?: string; address?: string; social?: string; whatsapp?: string; language?: string };

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const isPage = (f: DraftFile) => !f.b64 && /\.html?$/i.test(f.path);
const has = (files: DraftFile[], re: RegExp) => files.some((f) => re.test(f.path));
const homeOf = (files: DraftFile[]) => files.find((f) => f.path === "index.html") ?? files.find((f) => isPage(f) && !f.path.includes("/"));

/** Marks what addStandardPages added, so a later run (on publish) does not add back a page the owner deleted on purpose. */
export const COMPLETE_VERSION = 1;

const CSS = `<style id="cms-complete">
.cms-page{display:block}.cms-wrap{max-width:1120px;margin:0 auto;padding:clamp(110px,14vw,170px) 22px 90px}
.cms-wrap h1{font-size:clamp(2rem,5vw,3.2rem);line-height:1.1;margin:0 0 14px}.cms-lede{font-size:1.12em;opacity:.8;max-width:640px;margin:0 0 40px}
.cms-posts,.insights__grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:26px}
.post{display:flex;flex-direction:column;color:inherit;text-decoration:none;border-radius:16px;overflow:hidden;border:1px solid color-mix(in srgb,currentColor 14%,transparent);transition:transform .2s}
.post:hover{transform:translateY(-3px)}.post__photo{width:100%;aspect-ratio:5/3;object-fit:cover;display:block}
.post__tag{margin:18px 20px 0;font-size:.78em;letter-spacing:.06em;text-transform:uppercase;opacity:.7}.post h3{margin:8px 20px;font-size:1.2em;line-height:1.3}
.post p{margin:0 20px;opacity:.78;line-height:1.55}.post__link{margin:14px 20px 20px;font-weight:600}
.art__wrap{max-width:760px;margin:0 auto}.art__back{display:inline-block;margin-bottom:22px;color:inherit;opacity:.75}
.bl-badge{display:inline-block;font-size:.78em;letter-spacing:.06em;text-transform:uppercase;opacity:.7;margin-bottom:10px}
.art__lede{font-size:1.15em;opacity:.8}.bl-meta{display:flex;flex-wrap:wrap;gap:8px;opacity:.65;font-size:.9em;margin:12px 0}
.art__cover{width:100%;border-radius:16px;margin:26px 0}.art__body{font-size:1.08em;line-height:1.8}.art__body img{max-width:100%;height:auto;border-radius:12px}
.art__body h2,.art__body h3{margin-top:1.8em}.art__more{margin-top:70px}.art__more h2{margin-bottom:22px}
.cms-legal-page h2{margin-top:2em;font-size:1.3em}.cms-legal-page p,.cms-legal-page li{line-height:1.75;opacity:.88;max-width:760px}
.cms-404{text-align:center}.cms-404 .cms-lede{margin-left:auto;margin-right:auto}.cms-btn{display:inline-block;padding:13px 24px;border-radius:999px;border:1px solid currentColor;color:inherit;text-decoration:none;font-weight:600}
.cms-legal{margin:18px 0 0;font-size:.85em;opacity:.75}.cms-legal a{color:inherit}
</style>`;

/** A new page in the website's design: the home page's head (title and description replaced), its header or menu, the given
    content, and its footer and scripts. Page-specific tags (canonical, share tags, structured data) are not copied. */
function pageFrom(home: string, title: string, description: string, main: string, opts: { noindex?: boolean; base?: boolean } = {}): string {
  const headM = /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(home);
  let head = (headM?.[1] ?? '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">')
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, "")
    .replace(/<meta\b[^>]*\b(?:name|property)\s*=\s*["'](?:description|og:[\w:]+|twitter:[\w:]+|robots)["'][^>]*>\s*/gi, "")
    .replace(/<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*>\s*/gi, "")
    .replace(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi, "")
    .replace(/<!-- cms-seo[\s\S]*?<!-- \/cms-seo -->\s*/gi, "");
  head = `${opts.base ? '<base href="/">\n' : ""}<title>${esc(title)}</title>\n<meta name="description" content="${esc(description)}">\n${opts.noindex ? '<meta name="robots" content="noindex">\n' : ""}${head.trim()}\n${CSS}`;
  const htmlTag = /<html\b[^>]*>/i.exec(home)?.[0] ?? '<html lang="en">';
  const bodyTag = /<body\b[^>]*>/i.exec(home)?.[0] ?? "<body>";
  const body = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(home)?.[1] ?? "";
  const header = /<header\b[\s\S]*?<\/header>/i.exec(body)?.[0] ?? /<nav\b[\s\S]*?<\/nav>/i.exec(body)?.[0] ?? "";
  const footers = body.match(/<footer\b[\s\S]*?<\/footer>/gi); const footer = footers?.[footers.length - 1] ?? "";
  // the site's own scripts (menu button, theme) without inline ones that may expect the home page's sections
  const scripts = (body.match(/<script\b[^>]*\bsrc\s*=[^>]*>\s*<\/script>/gi) ?? []).join("\n");
  return `<!DOCTYPE html>\n${htmlTag}\n<head>\n${head}\n</head>\n${bodyTag}\n${header}\n${main}\n${footer}\n${scripts}\n</body>\n</html>\n`;
}

const today = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

function privacyMain(b: Brief, site: string): string {
  const contact = [b.email && `email <a href="mailto:${esc(b.email)}">${esc(b.email)}</a>`, b.phone && `call ${esc(b.phone)}`, b.address && `write to ${esc(b.address)}`].filter(Boolean) as string[];
  const reach = contact.length ? `To ask about your information, or to have it removed, ${contact.join(", or ")}.` : "To ask about your information, or to have it removed, use the contact form on this website.";
  return `<main class="cms-page"><section class="cms-wrap cms-legal-page">
<h1>Privacy policy</h1><p class="cms-lede">How ${esc(site)} looks after the information you share with us.</p>
<h2>What we collect</h2><p>When you send a message, a booking request or sign up for news through a form on this website, we receive what you type in it, usually your name, your email address or phone number, and your message.</p>
<h2>How we use it</h2><p>We use it only to answer you and to provide what you asked for. We do not sell it, and we do not share it with anyone else for their own use.</p>
<h2>How long we keep it</h2><p>We keep messages only as long as we need them to help you, then delete them.</p>
<h2>Cookies</h2><p>This website does not use cookies to follow you. If we add visitor statistics, we will say so on this page.</p>
<h2>Your choices</h2><p>${reach}</p>
<p class="cms-lede" style="margin-top:2em;font-size:.9em">Last updated ${today()}.</p>
</section></main>`;
}

const blogMain = (site: string) => `<main class="cms-page"><section class="cms-wrap">
<h1>Blog</h1><p class="cms-lede">News, stories and updates from ${esc(site)}.</p>
<div id="blogList" class="cms-posts"><p>New articles will appear here soon.</p></div>
</section></main>`;

const articleMain = `<main class="cms-page"><section class="cms-wrap"><div class="art__wrap" id="articleApp"><p>Choose an article on the <a href="blog.html">blog</a>.</p></div></section></main>`;

const notFoundMain = `<main class="cms-page"><section class="cms-wrap cms-404">
<h1>Page not found</h1><p class="cms-lede">The page you are looking for has moved or does not exist.</p>
<p><a class="cms-btn" href="/">Back to the home page</a></p>
</section></main>`;

/** Adds "Privacy policy" to the footer of every page that does not link to it yet. */
function linkPrivacy(f: DraftFile): DraftFile {
  if (!isPage(f) || /href\s*=\s*["'][^"']*privacy/i.test(f.content) || /(^|\/)(404|privacy)\.html?$/i.test(f.path)) return f;
  const up = "../".repeat(f.path.split("/").length - 1);
  const i = f.content.toLowerCase().lastIndexOf("</footer>"); if (i < 0) return f;
  return { ...f, content: f.content.slice(0, i) + `<p class="cms-legal"><a href="${up}privacy.html">Privacy policy</a></p>` + f.content.slice(i) };
}

/** The website with its missing standard pages added. `added` lists what was added (for the build notes). */
export function addStandardPages(files: DraftFile[], brief: Brief | undefined, siteName: string): { files: DraftFile[]; added: string[] } {
  const home = homeOf(files); if (!home || !/<body\b/i.test(home.content)) return { files, added: [] };
  const b = brief ?? {}; const site = (b.name || siteName || "this website").trim();
  const out = [...files]; const added: string[] = [];
  const add = (path: string, content: string, label: string) => { out.push({ path, content }); added.push(label); };
  // A blog already there (a page about news or articles) is the owner's; only the CMS article page is added next to it if missing.
  if (!has(files, /^(blog|news|articles?|journal|insights?|stories)\.html?$/i) && !files.some((f) => isPage(f) && /id=["']blogList["']/.test(f.content)))
    add("blog.html", pageFrom(home.content, `Blog | ${site}`, `News, stories and updates from ${site}.`, blogMain(site)), "a Blog page (articles from Content appear on it)");
  if (!has(files, /^article\.html$/i)) add("article.html", pageFrom(home.content, `Article | ${site}`, `An article from ${site}.`, articleMain, { noindex: true }), "the article page design");
  if (!has(files, /(^|\/)(privacy|privacy-policy)\.html?$/i)) add("privacy.html", pageFrom(home.content, `Privacy policy | ${site}`, `How ${site} looks after your information.`, privacyMain(b, site)), "a Privacy policy page, linked in the footer");
  if (!has(files, /^404\.html$/i)) add("404.html", pageFrom(home.content, `Page not found | ${site}`, "This page does not exist.", notFoundMain, { noindex: true, base: true }), "a “Page not found” page");
  const linked = out.map(linkPrivacy);
  return { files: linked, added };
}

// whole words only ("spa" must not match "space"); the first match wins
const KIND_TYPE: [RegExp, string][] = [[/\b(church|faith|ministry|ministries)\b/i, "Church"], [/\b(restaurant|food|bistro|diner)\b/i, "Restaurant"], [/\b(caf[eé]|coffee|bakery)\b/i, "CafeOrCoffeeShop"],
  [/\b(gym|fitness)\b/i, "HealthClub"], [/\b(dentist|dental)\b/i, "Dentist"], [/\b(clinic|wellness|physio\w*|health|medical)\b/i, "MedicalClinic"], [/\b(salon|beauty|spa)\b/i, "BeautySalon"],
  [/\b(school|academy|education)\b/i, "School"], [/\b(shop|store|e-?commerce)\b/i, "Store"], [/\b(hotel|resort)\b/i, "Hotel"], [/\b(real estate|property)\b/i, "RealEstateAgent"],
  [/\b(agency|consult\w*|law|legal|accounting|saas|software|tech|startup)\b/i, "ProfessionalService"]];

/** The SEO panel's settings with its empty fields filled from the build answers and the home page. Filled fields are never changed. */
export function seoDefaults(seo: SeoSettings, files: DraftFile[], brief: Brief | undefined, siteName: string): SeoSettings {
  const b = brief ?? {}; const biz = { ...seo.business };
  if (!biz.name) {
    biz.name = (b.name || siteName || "").trim().slice(0, 120);
    const type = KIND_TYPE.find(([re]) => re.test(b.kind ?? ""))?.[1];
    if (type && BUSINESS_TYPES.includes(type) && (!biz.type || biz.type === "LocalBusiness")) biz.type = type;
    if (!biz.description && b.about) biz.description = b.about.replace(/\s+/g, " ").trim().slice(0, 300);
    if (!biz.phone && b.phone) biz.phone = b.phone.trim().slice(0, 40);
    if (!biz.email && b.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email.trim())) biz.email = b.email.trim();
    if (!biz.street && !biz.city && b.address) biz.street = b.address.replace(/\s+/g, " ").trim().slice(0, 200);
    if (!biz.sameAs && b.social) biz.sameAs = (b.social.match(/https:\/\/[^\s"<>,]+/g) ?? []).slice(0, 12).join(" ");
  }
  let shareImage = seo.shareImage;
  if (!shareImage) {
    const home = homeOf(files)?.content ?? "";
    const own = /<meta\b[^>]*property\s*=\s*["']og:image["'][^>]*content\s*=\s*["']([^"']+)["']/i.exec(home)?.[1];
    const first = [...home.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)].map((m) => m[1].replace(/^\.?\//, ""))
      .find((u) => /\.(png|jpe?g|webp|avif)(\?|$)/i.test(u) && !/logo|icon|avatar|favicon/i.test(u) && (/^https:\/\//i.test(u) || files.some((f) => f.path === u && f.b64)));
    shareImage = own ? "" : first ?? "";   // a page's own share picture already wins; nothing to fill
  }
  return { ...seo, business: biz, shareImage };
}

/** Run once when a build is saved: the missing standard pages, and the SEO panel's empty fields from the answers. The draft's
    `complete` mark says it was done, so it is never done twice (a page the owner deletes later stays deleted). */
export function finishBuild<S extends Record<string, unknown>>(files: DraftFile[], source: S, siteName: string): { files: DraftFile[]; source: S & { complete: number; seo: SeoSettings }; added: string[] } {
  const brief = (source.brief && typeof source.brief === "object" ? source.brief : undefined) as Brief | undefined;
  const done = addStandardPages(files, brief, siteName);
  const seo = seoDefaults(readSeo(source), done.files, brief, siteName);
  return { files: done.files, source: { ...source, complete: COMPLETE_VERSION, seo }, added: done.added };
}
/** The note shown after a build, naming what was added. */
export const addedNote = (added: string[]) => (added.length ? `Ready to use: ${added.join(", ")}. The business details and share picture for Google and social media were filled in (SEO panel). Change or delete any of it.` : "");
