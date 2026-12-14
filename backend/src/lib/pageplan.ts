import { parseDocument } from "htmlparser2";
import type { AnyNode, Element } from "domhandler";
import { safeFetch } from "./netguard";

/* THE PAGE PLAN of a multi-page build. Before this, "pages" was a list of names the agent turned into files one by one: nothing said what each page is
   for, which part of the reference it should follow, or that the menu, footer and head must be the same everywhere. The plan fixes all of that before
   the first file is written:
   - every page gets a file, a purpose and its sections (from aibrief's PAGE_PLAN, adjusted by the client's choices);
   - every page gets a REFERENCE PARTNER when the reference has a matching page of its own (found in the reference's menu), so About does not have to be
     invented from the home page's design;
   - the parts that must be identical on every page are named, so the agent writes them once and copies them (pagechrome.ts proves and repairs it). */

export type RefLink = { label: string; path: string };
export type PlannedPage = { title: string; file: string; sections: string[]; purpose: string; refPath?: string; refLabel?: string };
export type PagePlan = { pages: PlannedPage[]; refNav: RefLink[] };

const isEl = (n: AnyNode): n is Element => n.type === "tag" || n.type === "script" || n.type === "style";

/** What a section of a page is for, in the words the agent works from. */
export const SECTION_PURPOSE: Record<string, string> = {
  hero: "the first screen: the one promise, the main action right under it",
  "trust-strip": "a strip of real facts or the client's own proof (never invented logos or numbers)",
  "services-overview": "the services at a glance, each linking to its own page or section",
  "about-teaser": "two or three sentences about who the client is, with a link to the About page",
  testimonials: "ONLY real testimonials the client gave; otherwise swap for their promises or answers",
  cta: "one closing action",
  "page-header": "a heading band: the page's one h1 and one line saying what the page is for",
  story: "the client's own story, in their facts",
  values: "what the client stands for, in plain words",
  team: "the people, only names the client gave",
  "team-grid": "the people, only names the client gave",
  "services-detail": "each service in full: who it is for, what it involves (prices and times only if given)",
  process: "how it works, step by step, from the client's own steps",
  faq: "real questions with the answers the client gave; no invented answers",
  "pricing-table": "plans and prices exactly as given, or a clear way to ask for a quote",
  "gallery-grid": "the client's own pictures (or marked placeholders), each with alt text",
  "post-cards": "the list of articles (a blog page follows the CMS: see the blog rules)",
  newsletter: "a sign-up that opens an email to the client's address, only if an email was given",
  "contact-details": "every contact detail the client gave, each one tappable",
  "contact-form-mailto": "a form that opens an email to the client, left out when no email was given",
  "map-link": "a link to the address, only if an address was given",
  "events-list": "real events with dates the client gave",
};

const PAGE_PURPOSE: Record<string, string> = {
  home: "the whole offer at a glance and the one main action",
  about: "who the client is and why people can trust them",
  services: "what the client does, service by service",
  pricing: "what it costs, or how to get a quote",
  gallery: "the client's work in pictures",
  blog: "articles that help the client's visitors",
  contact: "how to reach the client and where they are",
  faq: "the questions people ask before they decide",
  team: "the people behind the client",
  testimonials: "what real customers said (only if the client gave real ones)",
  events: "what is coming up, with dates",
};

/** Words a reference's menu uses for each kind of page: its own names rarely match the client's page names ("Product" for Services, "Company" for About). */
const SYNONYMS: Record<string, RegExp> = {
  about: /\b(about|company|our story|story|who we are|mission|why us)\b/i,
  services: /\b(services?|solutions?|products?|features?|what we do|offer(ing)?s?|treatments?|capabilit)/i,
  pricing: /\b(pricing|plans?|prices?|rates?|packages?)\b/i,
  contact: /\b(contact|get in touch|reach us|book|demo|support)\b/i,
  blog: /\b(blog|news|articles?|insights?|journal|resources?|stories)\b/i,
  gallery: /\b(gallery|work|portfolio|projects?|case stud(y|ies)|showcase)\b/i,
  faq: /\b(faq|help|questions?|support)\b/i,
  team: /\b(team|people|leadership|staff|crew)\b/i,
  testimonials: /\b(testimonials?|reviews?|customers?|case stud(y|ies)|stories)\b/i,
  events: /\b(events?|calendar|schedule|webinars?)\b/i,
};

/** The reference's own menu: same-site links inside <nav> or <header> of its home page (read from the HTML, no browser needed), deduplicated by path. */
export async function readRefNav(home: string): Promise<RefLink[]> {
  let r; try { r = await safeFetch(home, { maxBytes: 2_500_000, timeoutMs: 15_000, headers: { "user-agent": "ElansterCMS-Research/1.0", accept: "text/html,*/*" } }); } catch { return []; }
  if (!r.ok) return [];
  const base = new URL(r.url); const out: RefLink[] = []; const seen = new Set<string>();
  const text = (n: AnyNode): string => (n.type === "text" ? (n as unknown as { data: string }).data : isEl(n) && !/^(script|style|svg|noscript|template)$/.test(n.name) ? n.children.map(text).join(" ") : "");
  const walk = (ns: AnyNode[], inNav: boolean) => {
    for (const n of ns) {
      if (!isEl(n)) continue;
      const nav = inNav || n.name === "nav" || n.name === "header";
      if (nav && n.name === "a" && n.attribs.href) {
        try {
          const u = new URL(n.attribs.href, base);
          if (u.host === base.host && !/\.(pdf|jpe?g|png|gif|webp|svg|zip|mp4)$/i.test(u.pathname)) {
            const path = u.pathname.replace(/\/+$/, "") || "/"; const label = text(n).replace(/\s+/g, " ").trim().slice(0, 40);
            if (path !== "/" && label && !seen.has(path)) { seen.add(path); out.push({ label, path }); }
          }
        } catch { /* not a link */ }
      }
      walk(n.children, nav);
    }
  };
  walk(parseDocument(r.text()).children, false);
  return out.slice(0, 30);
}

const kindOf = (title: string) => {
  const t = title.toLowerCase().trim();
  return Object.keys(PAGE_PURPOSE).find((k) => t === k || t.includes(k)) ?? "";
};

/** The reference page that best matches a client page: by the words of its menu label and its address; null when the reference has nothing like it. */
export function matchRefLink(title: string, nav: RefLink[]): RefLink | null {
  const k = kindOf(title); if (!k || k === "home") return null;
  const re = SYNONYMS[k]; if (!re) return null;
  let best: { l: RefLink; score: number } | null = null;
  // 14 Dec (Kora): "Services" matched the reference's "Terms of Service" page; legal pages partner only legal pages
  const LEGAL = /\b(terms|privacy|cookies?|legal|imprint|impressum|disclaimer|gdpr|license|licence)\b/i;
  for (const l of nav) {
    if (LEGAL.test(`${l.label} ${l.path.replace(/[-_/]/g, " ")}`) && !LEGAL.test(title)) continue;
    const direct = l.label.toLowerCase() === title.toLowerCase() || l.path.toLowerCase().replace(/^\//, "") === k ? 3 : 0;
    const score = direct + (re.test(l.label) ? 2 : 0) + (re.test(l.path.replace(/[-_/]/g, " ")) ? 1 : 0);
    if (score >= 1 && (!best || score > best.score)) best = { l, score };
  }
  return best?.l ?? null;
}

/** The plan: the pages the design already lists, each with a purpose and, when the reference's menu has one, its reference partner. */
export function planPages(design: { pages: { title: string; file: string; sections: string[] }[] }, refNav: RefLink[] = []): PagePlan {
  const used = new Set<string>();
  const pages = design.pages.map((p) => {
    const k = kindOf(p.title);
    const m = matchRefLink(p.title, refNav.filter((l) => !used.has(l.path)));
    if (m) used.add(m.path);
    return { title: p.title, file: p.file, sections: p.sections, purpose: PAGE_PURPOSE[k] ?? `the page "${p.title}": one clear job for the visitor`, ...(m ? { refPath: m.path, refLabel: m.label } : {}) };
  });
  return { pages, refNav };
}

/** The part of the build prompt that names the pages. `withReference` adds the reference partners (known only at build time, when the reference was read). */
export function pagePlanText(plan: PagePlan, o: { withReference?: boolean } = {}): string {
  if (plan.pages.length <= 1) return plan.pages.map((p) => `- ${p.title} → ${p.file}`).join("\n");
  const rows = plan.pages.map((p, i) => {
    const sec = p.sections.map((s) => (SECTION_PURPOSE[s] ? `${s} (${SECTION_PURPOSE[s]})` : s)).join("; ");
    const ref = !o.withReference ? "" : p.file === "index.html" ? "\n   Reference partner: the reference's home page (the blueprint below)." : p.refPath ? `\n   Reference partner: ${p.refPath} (the reference's "${p.refLabel}" page): read it with read_blueprint of "reference" and page "${p.refPath}", follow its composition and motion.` : "\n   Reference partner: none (the reference has no such page): use the home page's design language, its components and motion, with these sections.";
    return `${i + 1}. ${p.title} → ${p.file}: ${p.purpose}.\n   Sections: ${sec}.${ref}`;
  }).join("\n");
  return `PAGE PLAN: build exactly these pages, one HTML file each, in this order (it is also the menu order):
${rows}

SHARED ON EVERY PAGE (identical everywhere; write them once in index.html, then copy them exactly into every other page):
- the header: the same logo, the same menu links in the same order with the same labels, the same main button; only the current page's link is marked (aria-current="page");
- the footer: the same columns and links;
- the same stylesheets and scripts in <head> and before </body> (kit, theme, style, fonts).
Links between pages are plain file names (about.html, index.html#section). Every menu link must lead to a page that exists.

EACH PAGE IS ITS OWN PAGE: its own <title> (unique, 15 to 70 characters, naming the business and the page), its own meta description (unique, 50 to 170 characters), exactly one h1, headings in order, and real content from the client's facts. No page is a copy of another and none is a stub: a page without enough real facts keeps its design and carries the client's relevant facts in its own words (never invented ones). Do the home page completely first, then build each other page with the same quality, in the order above.`;
}

/** The reference partners as the agent sees them at build time: for each client page with a partner, what was read from that reference page (its blueprint, trimmed), and which pages have none. */
export function refPagesText(plan: PagePlan, blueprints: Map<string, string>, perPage = 3500): string {
  const lines: string[] = [];
  for (const p of plan.pages) {
    if (p.file === "index.html") continue;
    const bp = blueprints.get(p.file);
    if (p.refPath && bp) lines.push(`${p.file} ← the reference's "${p.refLabel}" page (${p.refPath}). Compare it with compare_sections and page "${p.file}":\n${bp.slice(0, perPage)}${bp.length > perPage ? "\n[trimmed: read the rest with read_blueprint of \"reference\" and this page]" : ""}`);
    else lines.push(`${p.file}: ${p.refPath ? `the reference's "${p.refLabel}" page (${p.refPath}) could not be read: use read_blueprint of "reference" and page "${p.refPath}" yourself` : "no partner in the reference: use the home page's design language"}.`);
  }
  return lines.length ? `THE REFERENCE'S OTHER PAGES (read from the live reference in a real browser; each is the partner of one page of the site)\n${lines.join("\n\n")}` : "";
}

/** How many steps and minutes a build gets: the base for the home page plus a share for each further page (the pages are written and checked one by one). */
export function budgetFor(pages: number, base: { steps: number; minutes: number }, env: { perStep?: number; perMinute?: number } = {}): { steps: number; minutes: number; nudges: number } {
  const extra = Math.max(0, pages - 1);
  return { steps: Math.min(160, base.steps + extra * (env.perStep ?? 9)), minutes: Math.min(150, base.minutes + extra * (env.perMinute ?? 7)), nudges: Math.min(20, 6 + extra * 2) };
}

/** A page's file for a client's page name or file name (case-insensitive), or "". */
export const fileOfPage = (plan: PagePlan, nameOrFile: string): string => {
  const t = nameOrFile.trim().toLowerCase();
  return plan.pages.find((p) => p.file.toLowerCase() === t || p.title.toLowerCase() === t || p.file.toLowerCase().replace(/\.html$/, "") === t)?.file ?? "";
};
