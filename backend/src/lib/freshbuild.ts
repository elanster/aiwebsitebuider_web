import { z } from "zod";
import type { DraftFile } from "@/db/schema";
import { askAI, startUsageTally, usageText, withAgent, type AIImage } from "./ai";
import type { briefSchema } from "./aibrief";
import { checkFiles, parseFiles } from "./aisite";
import { skillsFor } from "./universal";
import { facts } from "./clonerewrite";
import { refIntel } from "./refintel";
import { findStockPhotos } from "./stockphotos";
import { catalogText, pickLibs, vendorLibs, vendorTags } from "./techcatalog";
import { drawnArt, drawnTiles, wantsDrawnArt } from "./vectorart";
import { addKitModules, buildKit, kitCatalog, kitNeeds, pickKit, placeKitHead, pruneKit } from "./motionkit";
import { relinkDead } from "./clonebrand";
import { enforceBrand } from "./brand";
import { bindContacts } from "./contactbind";
import { probeSite } from "./sitecheck";
import { sectionRulesText } from "./sectionrules";
import { hasSkipLink, repairSections } from "./sectionfix";
import { classifySection, contentFrom, matchedPages, pageCheck, pageNotes, readReference, slotCheck, slotNotes, slotText } from "./slotcheck";
import { matchOf, readDiffs, readScores, shootSections, VISUAL_TASK } from "./visualcheck";
import { lessonsText, recordLessons } from "./lessons";
import { kitRubric, layoutPlanText, layoutsFor } from "./kituse";
import { fixLoop } from "./fixloop";
import { agentEnabled, agentRefine } from "./agentrefine";
import { deliveryReport } from "./report";
import { renderCheck, withServedSite } from "./rendercheck";
import { compareScans, gapChecks, gapText, type Gap } from "./refcompare";
import { finalVerify, markSampleQuotes } from "./finalverify";
import { boostScroll } from "./scrollboost";
import { safeDataUris } from "./htmlfix";
import { pickReferenceShots, scanReference } from "./refscan";
import { behaviourChecks } from "./sitebehaviour";
import { buildContract, contractText, type Contract } from "./contract";
import { serviceQueries, ANTI_SLOP, ARCHITECTURE, CONTENT_MAPPING, CONTENT_RESEARCH, DESIGN_SKILLS, FUNCTIONAL, IMAGES, EXISTING_PROJECT, MISSING_RULE, OUTPUT_TYPE, PAGE_COUNT, REFERENCE_ANALYSIS, SECTION_HINT, SEO_PERFORMANCE, MOTION_PLAN, SOURCES, photoQueries, siteTypeOf } from "./prompts";
import type { Ref } from "./framerrefs";
import { ICON_TEXT, VECTOR_TEXT, SAMPLE_TEXT } from "./iconset";
import { uniquePictures } from "./uniquepictures";
import { compareFacts } from "./refframe";
import { footerBlock } from "./reffooter";
import { measureMotion, compareMotion, type MotionSummary } from "./motiondiff";
import { timelineText } from "./motionrecord";
import { compareSpacing } from "./spacingcheck";
import { referenceInnerPages } from "./refinner";
import { compareBlocks } from "./refblocks";
import { addMissingRails, repairRails } from "./rails";
import { motionTest } from "./motiontest";
import { realHomeUrl } from "./botwall";

/* A fresh website in a reference's design, written from the client's own content: the way it works when a person looks at a site and builds a new one.
   1. Study: the reference's real design facts and its cover picture (the model SEES it).
   2. Plan: one call turns the brief + what it saw into a page-by-page plan and a design (colours, fonts, motion).
   3. Foundation: one call writes the shared stylesheet, script, head, header and footer, so every page matches.
   4. Pages: one call per page (three at a time) writes only that page's content, so no page is dropped when the answer gets long.
   5. Assemble and check: pages are wrapped in the shared shell, the menu is built from the plan, links and pictures are verified.
   Works for ANY reference, including builder sites that cannot be copied: nothing of the reference's code or content is used. */

export type Brief = z.infer<typeof briefSchema>;
export type Upload = { name: string; type: "image/png" | "image/jpeg" | "image/webp"; b64: string };
export type Asset = { path: string; about: string };
export type PlanPage = { file: string; name: string; title: string; description: string; purpose: string; sections: string[]; images?: string[] };
type PlanRef = { observed_sections?: string[]; responsive_behaviour?: string[]; interactions?: string[]; unavailable_information?: string[] };
export type Plan = { pages: PlanPage[]; design: string; libs?: string[]; motion?: string[]; missing?: string[]; output_type?: string; backend_required?: boolean; integrations?: string[]; assumptions?: string[]; reference?: PlanRef };
/** The AI service is sometimes busy for a minute (free tiers especially). Every call here waits and tries again, up to five times, before giving up. */
export const askRetry: typeof askAI = async (opts) => {
  for (let attempt = 0; ; attempt++) {
    try { return await askAI(opts); }
    catch (e) { if (attempt >= 4 || !/busy|too long|reach the AI/i.test((e as Error).message)) throw e; await new Promise((r) => setTimeout(r, 15_000 * (attempt + 1))); }
  }
};
const EXT = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;
const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "page";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const PLAN_SYSTEM = `You are the design director of a small studio. You are shown a reference website (its design facts and, when available, its cover picture) and ONE client's brief. Plan a NEW website for the client that looks and moves like the reference (its layout feel, type, colour logic, spacing, component shapes, animation) but contains only the client's own content. Reply with ONE JSON object and nothing else:
{"design":"<5 to 8 sentences: the look to build, from what you SEE and the facts: palette roles with hex values (the client's colour is the accent), fonts (Google Fonts), corner radius, spacing, section rhythm, hero style, card style, and the motion system>",
 "libs":["<ids from the LIBRARIES list that the design truly needs, or []>"],
 "motion":["<ids from the MOTION KIT list that the design truly uses, or []>"],
 "missing":["<short questions for facts the client did not give>"],
 "output_type":"marketing_website | interactive_frontend_prototype | web_application", "backend_required":false, "integrations":["<each thing that needs a backend or outside service and is not configured>"], "assumptions":["<anything you had to assume; none of it goes on the site as fact>"],
 "reference":{"observed_sections":["<section order seen, top to bottom>"],"responsive_behaviour":["<what changes on tablet and phone, or not observed>"],"interactions":["<hover, scroll, menu behaviour seen, or not observed>"],"unavailable_information":["<what you could not see>"]},
 "pages":[{"file":"index.html","name":"Home","title":"<page title, 30-60 characters>","description":"<120-155 characters from real facts>","purpose":"<one sentence>","sections":["<role: layout idea: the real content that goes in it, taken from the brief>", "..."],"images":["<asset paths from the list that fit this page>"]}]}
Rules: build exactly the client's chosen pages in their order, named as the client named them (file names from the page names: about.html, services.html; the home page is index.html). The home page has AT LEAST 10 sections (10 to 12), each with one idea and its own composition, built only from the client's real content: the reference's slots, each service or offer on its own, the times and the place, how it works, why choose them, the site's photos, questions answered with given facts, visit and contact, a closing invitation; never invent a fact to reach the number. Every other page has 4 to 8 sections. Use only facts from the brief; where a fact is missing, STILL plan the section: every section of the reference is built, with its layout, its picture slots and its background, and filled with clearly marked sample content (see SAMPLE CONTENT); never state a made-up fact as real. The first screen of the home page holds the business name, the place, one hard fact and one main action. Match the reference's section ORDER and rhythm where it fits this business. Choose libraries only for what the reference really does that plain CSS and the built-in script cannot (a carousel, scroll-linked sequences, smooth scrolling): an unnecessary library is a fault. Avoid the generic AI look: no repeated identical card grids, no gradient text, no glowing effects, no floating decorative blobs or icons, no oversized rounded corners and soft shadows everywhere; every section gets its own composition and a clear purpose.`;

const FOUNDATION_BASE = `Write the SHARED foundation of the website from the plan. Output ONLY these files, each in the file format:
- css/style.css: the complete design system (the client's accent colour is given in the brief as 'Brand colour': use exactly that value as the accent/primary custom property, derive lighter and darker shades from it, and make every piece of text and every icon pass 4.5:1 contrast against the background it sits on, ESPECIALLY the header links both over the hero and once the header turns solid) and all shared and page styles for every section kind in the plan: custom properties for colours, fonts, radii, spacing and motion; layout; header and footer; buttons; cards; forms; hover states, the page's own animation styles (the kit supplies the styles of its own modules) and the responsive rules for 360, 768, 1024 and 1440 pixels. No comments, no unused CSS.
- js/main.js: the site's own script: the mobile menu button and anything the motion kit (listed below, already loaded) does not do. The kit already provides reveals, the header reaction, tabs, steps, filters, counters, bars, marquee, parallax and the other listed modules: never write those again. Reduced motion is respected. Content must stay visible without JavaScript.
- _head.html: the tags that go inside <head> after the title and description (meta viewport and theme-color, the Google Fonts link with preconnect, the stylesheet link, a favicon link: rel="icon" href="favicon.svg" type="image/svg+xml" (or images/logo if a logo asset exists)).
- _header.html: the site header with the logo (the logo asset if there is one, otherwise the business name set in type), and the menu; put the exact text {{NAV}} where the menu list items go; each item will be <li><a href="...">Name</a></li>. Include the mobile menu button.
- favicon.svg: a small drawn favicon in the client's colours, as a plain SVG file (never a data address in the head).
- _footer.html: the footer with the business name, address, opening or service times, contact links (tel and mailto) and social links, only from the brief; the same facts as the rest of the site. When a FOOTER MEASURED block is given, build the footer's shape from it (its height, panels, huge name, canvas, badge): the footer is the last thing seen on every page.
Use relative links and paths. No external scripts. No code comments.`;

const PAGE_BASE = `Write ONE page of the website. Output ONLY one file in the file format, named as given: it contains ONLY the page's content, a sequence of <section> elements for inside <main> (no <html>, <head>, header, footer or script tags). Use ONLY the CSS classes that exist in css/style.css below (add nothing new except through a second file css/<page>.css if the page truly needs extra styles; link nothing yourself). Use the motion attributes and classes the stylesheet defines. Use exactly one h1. Content comes only from the client's brief; invent no real facts, names, times, numbers or quotes. Where the brief gives nothing for a section the reference has, build the section anyway with SAMPLE CONTENT (generic, plausible, obviously an example), each such block carrying the attribute data-sample and one small visible tag <span class="sample-tag">Sample</span>, so the client can edit or delete it. A sample figure is a plausible number marked Sample (never a dash, a blank or [number] in its place); if no number would be honest, leave the figure row out. Use ONLY the picture files listed as assets (with alt text that describes the picture plainly and never claims it shows the client's own place or people unless the brief says so). Every link goes to a page of this site, a tel:, a mailto: or a real address from the brief.`;

export const PLAN_FULL = [PLAN_SYSTEM, REFERENCE_ANALYSIS, CONTENT_RESEARCH, DESIGN_SKILLS, CONTENT_MAPPING, MISSING_RULE, OUTPUT_TYPE, PAGE_COUNT, SOURCES, EXISTING_PROJECT, MOTION_PLAN].join("\n\n");
const FOUNDATION_TASK = [FOUNDATION_BASE, FUNCTIONAL, ARCHITECTURE, SEO_PERFORMANCE, ANTI_SLOP].join("\n\n");

/** The checks the fix pass must leave alone because the reference itself does what they flag: a reference with a drawn or animated background
    (a canvas, a gradient, a glow, a mesh, a grain) keeps it in the client's site; "fixing" it away was why rebuilt sites lost the reference's
    background animation. */
export const refKeeps = (facts: string | undefined): RegExp | undefined => {
  const keep: string[] = [];
  if (/CANVASES|gradient|glow|mesh|grain|noise|blur/i.test(facts ?? "")) keep.push("gradients", "glow");
  if (/uppercase label style|label above heading/i.test(facts ?? "")) keep.push("pills");   // the reference labels its headings: removing them made the build less like it and left empty grid columns
  return keep.length ? new RegExp(`^slop-(${keep.join("|")})$`) : undefined;
};
export const PAGE_TASK = [PAGE_BASE, FUNCTIONAL, IMAGES, SEO_PERFORMANCE].join("\n\n");

/* The plan is the model's reply, so nothing in it is trusted: every field is checked, a list keeps only its strings, and a page
   without a name is dropped (before, a page whose name was not text crashed the build at name.toLowerCase()). */
const strs = z.array(z.unknown()).catch([]).transform((a) => a.filter((x): x is string => typeof x === "string"));
const optStrs = z.array(z.unknown()).optional().catch(undefined).transform((a) => a?.filter((x): x is string => typeof x === "string"));
const planPageSchema = z.object({ file: z.string().catch(""), name: z.string().trim().min(1), title: z.string().catch(""), description: z.string().catch(""), purpose: z.string().catch(""), sections: strs, images: optStrs });
const planSchema = z.object({
  design: z.unknown().transform((d) => (typeof d === "string" ? d : "")),
  pages: z.array(z.unknown()).transform((a) => a.flatMap((p) => { const r = planPageSchema.safeParse(p); return r.success ? [r.data] : []; })).refine((a) => a.length > 0, "the plan has no page with a name"),
  libs: strs, motion: optStrs, missing: strs.transform((a) => a.slice(0, 8)),
  output_type: z.string().optional().catch(undefined), backend_required: z.boolean().optional().catch(undefined), integrations: optStrs, assumptions: optStrs,
  reference: z.object({ observed_sections: optStrs, responsive_behaviour: optStrs, interactions: optStrs, unavailable_information: optStrs }).optional().catch(undefined),
});
/** Reads the plan out of the model's reply. `error` says in plain words why it could not be used, so the next attempt can be told. */
export function readPlan(text: string): { plan: Plan | null; error: string } {
  const a = text.indexOf("{"), b = text.lastIndexOf("}"); if (a < 0 || b <= a) return { plan: null, error: "the reply held no JSON object" };
  let raw: unknown; try { raw = JSON.parse(text.slice(a, b + 1)); } catch (e) { return { plan: null, error: `the JSON could not be read (${(e as Error).message.slice(0, 120)})` }; }
  const r = planSchema.safeParse(raw);
  if (!r.success) return { plan: null, error: `the plan did not have the expected shape (${r.error.issues.slice(0, 3).map((i) => `${i.path.join(".") || "plan"}: ${i.message}`).join("; ")})` };
  return { plan: r.data, error: "" };
}
const fallbackPlan = (brief: Brief): Plan => ({ design: "A clean, modern website with a strong hero, generous spacing and a single accent colour.", pages: (brief.pages?.length ? brief.pages : ["Home", "About", "Services", "Contact"]).slice(0, 12).map((n, i) => ({ file: i === 0 ? "index.html" : `${slug(n)}.html`, name: n, title: `${n} | ${brief.name}`.slice(0, 60), description: `${n} at ${brief.name}${brief.address ? `, ${brief.address}` : ""}.`.slice(0, 155), purpose: n, sections: [] })) });

/** The pictures a build can use: the client's logo and photos first, then safe free online photos that fit (one per listed service, then general
    ones for this kind of client), and our own drawn vector art for sites carried by drawings. Shared by the fresh and the team build. */
export async function collectPictures(brief: Brief, o: { logo?: Upload; images?: Upload[]; existing?: string }): Promise<{ files: DraftFile[]; assets: Asset[]; notes: string[] }> {
  const files: DraftFile[] = []; const assets: Asset[] = []; const notes: string[] = [];
  if (o.logo) { const p = `images/logo.${EXT[o.logo.type]}`; files.push({ path: p, content: o.logo.b64, b64: true }); assets.push({ path: p, about: "the church's logo (header, footer and favicon)" }); }
  (o.images ?? []).forEach((im, i) => { const p = `images/photo-${i + 1}.${EXT[im.type]}`; files.push({ path: p, content: im.b64, b64: true }); assets.push({ path: p, about: `the client's own photo ("${im.name.replace(/[^\w .-]/g, "").slice(0, 40)}")` }); });
  const wantStock = Math.max(0, 26 - (o.images?.length ?? 0)); const credits: string[] = [];   // enough for every picture place on a six-page site, so no photo is ever shown twice
  if (wantStock) {
    // first a real photo for each dish, product or service the client lists (a menu card needs a photo of that dish, not a drawing), then
    // the general searches that fit this kind of client; none for sites carried by product screens
    // only the client's own words choose photo subjects: the field research names competitors ("garage conversions" brought car-repair photos to an architecture studio, 14 Dec)
    const own = (o.existing ?? "").split(/\n## 1[6-9]\. |\n## 2\d\. /)[0];
    const general = photoQueries(brief.kind, [brief.name, brief.notes, own].filter(Boolean).join(" "));
    const items = general.length ? serviceQueries(brief.services ?? "", 8, brief.kind) : [];
    const searches: { q: string; n: number; about?: string; shorter?: string }[] = [...items.map((s) => ({ q: s.query, n: 2, about: s.name, shorter: s.shorter })), ...general.map((q) => ({ q, n: 4 }))];
    for (const s of searches) {
      if (credits.length >= wantStock) break;
      try { let found = await findStockPhotos(s.q, s.n, brief.kind); if (!found.length && s.shorter) found = await findStockPhotos(s.shorter, s.n, brief.kind);
        for (const p of found) { if (credits.length >= wantStock || files.some((f) => f.content === p.content)) continue; const path = `images/online-${credits.length + 1}.${/\.png$/i.test(p.path) ? "png" : /\.webp$/i.test(p.path) ? "webp" : "jpg"}`; files.push({ path, content: p.content, b64: true }); credits.push(p.credit); assets.push({ path, about: `a free online photo${s.about ? ` for "${s.about}"` : ""}, ${p.credit.split(" by ")[0].replace(/^"|"$/g, "").slice(0, 70)}` }); } } catch { /* the search is a nice-to-have */ }
    }
    if (credits.length) { files.push({ path: "images/CREDITS.txt", content: Buffer.from(`Free online photos used on this site (CC0 / public domain, no attribution required):\nChosen with the church-safe photo filter (v2).\n\n${credits.join("\n")}\n`).toString("base64"), b64: true }); notes.push("Some pictures are free online photos that fit your kind of site. They are not photos of your own place or people, so replace them when you have your own."); }
  }
  // sites carried by drawings get our own drawn vector art in the brand colour, so no reference artwork is ever needed
  if (wantsDrawnArt(brief.kind, [brief.name, brief.notes].filter(Boolean).join(" "))) { for (const a of [...drawnArt(brief.color ?? ""), ...drawnTiles(brief.color ?? "")]) { files.push({ path: a.path, content: a.content }); assets.push({ path: a.path, about: a.about }); } notes.push("Drawn vector pictures in your brand colour (blocks, layers, bars and eight picture tiles) were added as original art: our own drawings, never the reference's."); }
  return { files, assets, notes };
}

/** The repairs code can make with certainty, run on the assembled site before any check (no AI): one picture per place, the kit modules the pages
    use (and none they do not), continuous side lines, small section repairs and safe data addresses. Shared by the fresh and the team build. */
/** A picture a page asks for under the wrong extension (12 Dec build 9: the page said images/story-1.jpg, the photo was saved as story-1.webp, and the
 * picture showed as broken text) is pointed at the one file of that name that exists. Only names with exactly one match are changed. */
export function fixPictureNames(files: DraftFile[]): { files: DraftFile[]; fixed: number } {
  const have = new Set(files.map((f) => f.path)); const stems = new Map<string, string[]>();
  for (const f of files) { const m = /^(.*)\.(jpe?g|png|webp|avif|gif|svg)$/i.exec(f.path); if (m) stems.set(m[1], [...(stems.get(m[1]) ?? []), f.path]); }
  let fixed = 0;
  const out = files.map((f) => { if (f.b64 || !/\.(html?|css)$/i.test(f.path)) return f; const dir = f.path.includes("/") ? f.path.slice(0, f.path.lastIndexOf("/") + 1) : "";
    const content = f.content.replace(/((?:\.\.\/)?images\/[\w\/.-]+?)\.(jpe?g|png|webp|avif|gif|svg)(?=["')\s?#])/gi, (all, stem: string, ext: string) => {
      const abs = (stem.startsWith("../") ? stem.slice(3) : dir === "css/" ? stem : stem); if (have.has(`${abs}.${ext}`)) return all;
      const alt = stems.get(abs); if (alt?.length !== 1) return all; fixed++; return `${stem}${alt[0].slice(abs.length)}`; });
    return content === f.content ? f : { ...f, content }; });
  return { files: out, fixed };
}

export function polishByCode(input: DraftFile[], pageFiles: string[]): { files: DraftFile[]; notes: string[] } {
  const files = [...input]; const notes: string[] = []; const pages = pageFiles.map((file) => ({ file }));
  { const u = uniquePictures(files, pages.map((p) => p.file)); if (u.swapped || u.repeatsLeft) { const kept = [...u.files]; files.length = 0; files.push(...kept); notes.push(`Pictures: ${u.swapped} repeated photo(s) swapped for unused ones${u.repeatsLeft ? `; ${u.repeatsLeft} still repeat because no unused photo was left` : ""}.`); } }   // one picture, one place
  { // a page may use a kit attribute whose module the plan did not choose (the AI writes data-scrollwords, data-from, data-dock on its own): bring those modules along, or the attribute would do nothing
    const js = files.find((f) => f.path === "js/kit.js")?.content ?? ""; const miss = js ? kitNeeds(files.filter((f) => !f.b64 && /\.html?$/i.test(f.path)).map((f) => f.content).join("\n")).filter((id) => !js.includes("function " + id + "(")) : [];
    if (miss.length) { const added = addKitModules(files, miss); files.length = 0; files.push(...added); notes.push(`Motion kit modules the pages use but the plan had not chosen were added: ${miss.join(", ")}.`); } }
  { const pr = pruneKit(files); const kept = [...pr.files]; files.length = 0; files.push(...kept); if (pr.removed.length) notes.push(`Motion kit modules chosen but not used by any page were not shipped: ${pr.removed.join(", ")}.`); }
  { const rr = repairRails(files); if (rr.fixed) { const kept = [...rr.files]; files.length = 0; files.push(...kept); notes.push("Side lines made continuous by code: drawn once for the whole page instead of per section."); } }
  { const rs = repairSections(files); if (rs.fixed.length) { const kept = [...rs.files]; files.length = 0; files.push(...kept); notes.push(`Fixed by code, no AI: ${rs.fixed.length} small repairs (nav names, skip links, FAQ links).`); } }   // what code can fix with certainty never goes to the AI fixer
  { const pn = fixPictureNames(files); if (pn.fixed) { const kept = [...pn.files]; files.length = 0; files.push(...kept); notes.push(`${pn.fixed} picture address(es) named the wrong file type and were pointed at the real file by code.`); } }
  { const sd = safeDataUris(files); const kept = [...sd.files]; files.length = 0; files.push(...kept); if (sd.fixed) notes.push(`${sd.fixed} inline picture address(es) had raw < or > characters that break page parsers; they were encoded.`); }
  return { files, notes };
}

/** The client's pages are the pages, whatever the plan says: each takes the plan's matching page (by name, else by position) for its title, description and sections. */
export function planPages(plan: Plan, brief: Brief): PlanPage[] {
  const wanted = (brief.pages?.length ? brief.pages : plan.pages.map((p) => p.name)).slice(0, 12);
  return wanted.map((name, i) => { const hit = plan.pages.find((p) => p.name.toLowerCase() === name.toLowerCase()) ?? plan.pages[i]; const f = i === 0 ? "index.html" : `${slug(name)}.html`; return { file: f, name, title: (hit?.title || `${name} | ${brief.name}`).slice(0, 70), description: (hit?.description || `${name} at ${brief.name}.`).slice(0, 160), purpose: hit?.purpose ?? name, sections: hit?.sections ?? [], images: hit?.images }; });
}

export type FreshResult = { files: DraftFile[]; notes: string[]; plan: Plan; report: string; contract: Contract };
export async function freshBuild(ref: Ref, brief: Brief, o: { existing?: string; logo?: Upload; images?: Upload[]; screens?: Upload[]; colors?: string[]; matchPages?: boolean; kits?: string[]; onStep?: (s: string) => void } = {}): Promise<FreshResult> {
  { const live = await realHomeUrl(ref.preview ?? ref.url); if (live !== (ref.preview ?? ref.url)) ref = { ...ref, preview: live }; }   // a template sales page is swapped for its real home page (botwall.ts)
  const t0 = Date.now(); const marks: [string, number][] = [];
  const step = (s: string) => { marks.push([s, Date.now()]); o.onStep?.(s); }; const notes: string[] = []; const files: DraftFile[] = []; const assets: Asset[] = [];
  let SYS = skillsFor(brief.kind);
  { const learned = lessonsText(brief.kind ?? "*", ["*", "banner", "card-grid", "steps", "logos", "pricing", "quotes", "faq", "statement", "story", "posts", "timeline", "trust", "stats", "dashboard", "section"]); if (learned) { SYS = `${SYS}\n\n${learned}`; notes.push(`${learned.split("\n").length - 1} approved lesson(s) from earlier builds were used.`); } }   // the master prompt for this kind of client (a church keeps it unchanged)
  // every plan, foundation and page call goes through here, so what the provider really reported (tokens, cache reads) is counted, not assumed
  const usage = { calls: 0, input: 0, output: 0, cached: 0 };
  // every AI call of this build (research, plan, pages, fix rounds, the reviewer), counted where it is made, so the report gives the whole price
  const tally = startUsageTally();
  const ask: typeof askAI = async (opts) => { const r = await askRetry(opts); usage.calls++; usage.input += r.usage?.input ?? 0; usage.output += r.usage?.output ?? 0; usage.cached += r.usage?.cached ?? 0; return r; };
  // the connected steps (before, these sat apart from the build): the design kits, and the comparison of the reference's sections and pages with the client's real content
  step("Comparing the reference with your content…");
  SYS = `${SYS}\n\n${ICON_TEXT}\n\n${VECTOR_TEXT}\n\n${SAMPLE_TEXT}`;   // one matching icon set, never freehand drawings
  { const k = await kitRubric(); if (k.text) { SYS = `${SYS}\n\n${k.text}`; notes.push(k.note); } }   // all kits, always (the form no longer asks)
  const refRead = ref.preview ? await readReference(ref.preview) : null;
  const clientContent = contentFrom(brief, o.existing ?? "");
  const slots = refRead ? slotCheck(refRead.bp, clientContent) : [];
  const pageSlots = refRead ? pageCheck(refRead.menu, brief.pages ?? [], clientContent) : [];
  notes.push(...slotNotes(slots), ...pageNotes(pageSlots, brief.pages ?? []));
  if (!refRead) notes.push("The reference's sections and pages could not be read (no browser, or the page did not load), so they were not compared with your content.");
  if (o.matchPages && pageSlots.length) { const m = matchedPages(brief.pages ?? [], pageSlots); const added = m.filter((p) => !(brief.pages ?? []).includes(p)); if (added.length) { notes.push(`Pages added to match the reference: ${added.join(", ")}.`); brief = { ...brief, pages: m }; } }
  const planExtra = [slotText(slots), layoutPlanText()].filter(Boolean).join("\n\n");
  const factText = `${facts(brief, o.existing ?? "")}
Brand colour (use exactly as the accent): ${brief.color}${o.colors?.length ? `\nExtra brand colours (supporting colours for surfaces, highlights and illustrations; the accent stays the brand colour): ${o.colors.join(", ")}` : `
No second colour was given: use a light tint of the brand colour (same hue) and the reference's own surface tones for backgrounds, cards and illustrations; do not add a new hue.`}`;

  // 0) pictures to use: the client's own first, then safe online photos that fit
  step("Collecting pictures…");
  { const pics = await collectPictures(brief, o); files.push(...pics.files); assets.push(...pics.assets); notes.push(...pics.notes); }
  const assetList = assets.length ? assets.map((a) => `- ${a.path}: ${a.about}`).join("\n") : "(no picture files: use CSS shapes and inline SVG only, and no <img> tags)";

  // 1) study the reference
  step("Studying the reference design…");
  const intel = await refIntel(ref);
  // what the reference does WHILE you scroll (pinned drawings, highlights that follow the scroll, scrub, loops, counters), recorded once and given to the plan and the pages,
  // so the motion is built in from the start and not only patched by the compare afterwards
  let refMotion: MotionSummary | null | undefined;
  if (intel.scan) { step("Recording how the reference moves while you scroll…"); refMotion = await measureMotion(ref.url).catch(() => null); const tl = timelineText(refMotion?.timeline); if (tl) { intel.facts = [intel.facts, tl].filter(Boolean).join("\n"); notes.push(tl); } }
  // everything the model is shown: the reference's cover picture, screenshots of its LIVE site taken by a browser (top, scrolled, phone), then screenshots the client supplied (inner pages, or their own product screens such as a dashboard)
  const refShots: AIImage[] = intel.shots ?? [];
  const screenPics: AIImage[] = (o.screens ?? []).map((s) => ({ type: s.type, b64: s.b64 }));
  const shots: AIImage[] = [...(intel.cover ? [intel.cover] : []), ...refShots, ...screenPics].slice(0, 18);
  const foundationShots: AIImage[] = [...screenPics.slice(0, 2), ...pickReferenceShots(refShots, intel.shotLabels ?? [], 4)].slice(0, 6);
  const refLabels = (intel.shotLabels ?? []).map((l, i) => `#${(intel.cover ? 1 : 0) + i + 1} ${l}`).join("; ");
  const picNote = shots.length ? `ATTACHED PICTURES (${shots.length}), in this order: ${intel.cover ? "the reference's cover picture; " : ""}${refShots.length ? `${refShots.length} screenshots of the reference's LIVE site taken by a browser, in this order: ${refLabels}. Where the same view appears three times, something there MOVES: compare the frames to see how (text typing, a line drawing, a graph running, a card sliding) and plan a matching movement. `: ""}${screenPics.length ? `${screenPics.length} screenshot(s) the client supplied of the reference's inner pages or of their own product screens, such as a dashboard. ` : ""}Look at them closely and write down for yourself what you SEE: layout, sections and their order, components, navigation, colours, density, and the product screens drawn inside the page (their layout, tables, charts, chips). Use the measured motion facts to decide what moves. They are references to look at: never pictures for the site and never a source of business facts. Whatever they do not show is "not observed".` : "";

  // 2) plan: no plan, no site. A silent generic fallback is what makes every site look the same, so a failed plan is retried in simpler forms and then reported.
  step("Planning the pages and the design…");
  const planUser = `${SECTION_HINT(siteTypeOf(brief.kind))}

REFERENCE: "${ref.name}"${ref.creator ? ` by ${ref.creator}` : ""}\n${intel.facts || "(no design facts could be read; rely on the picture and the name)"}\n${picNote}\n\n${planExtra ? planExtra + "\n\n" : ""}CLIENT BRIEF\n${factText}\n\nPICTURE ASSETS (use only these paths):\n${assetList}\n\nLIBRARIES YOU MAY CHOOSE (each is added to the site as a local file):\n${catalogText()}\n\nMOTION KIT YOU MAY CHOOSE ("motion" ids; the chosen modules are written into the site as js/kit.js and css/kit.css):\n${kitCatalog()}\n\nReturn the JSON plan now.`;
  let plan: Plan | null = null; let planErr = "";
  const attempts: { tier: "strong" | "main"; think: boolean; images: AIImage[]; extra: string }[] = [
    { tier: "strong", think: true, images: shots, extra: "" },
    { tier: "main", think: false, images: shots.slice(0, 3), extra: "\n\nReply with the JSON object only, no other text." },
    { tier: "main", think: false, images: [], extra: "\n\nReply with the JSON object only, no other text." },
  ];
  for (const [i, a] of attempts.entries()) {
    try {
      const r = await ask({ system: PLAN_FULL, messages: [{ role: "user", content: planUser + a.extra + (i && planErr ? `\n\nYour last reply could not be used: ${planErr}. Reply with a valid plan.` : ""), ...(a.images.length ? { images: a.images } : {}) }], maxTokens: 9000, timeoutMs: 150_000, tier: a.tier, think: a.think });
      const read = readPlan(r.text); plan = read.plan; if (plan) break; planErr = read.error;
    } catch (e) { planErr = (e as Error).message; }
    if (i < attempts.length - 1) notes.push(`An attempt at the design plan did not work (${planErr.slice(0, 160)}); trying a simpler request.`);
  }
  if (!plan) {
    if (process.env.ALLOW_FALLBACK_PLAN !== "1") throw new Error(`The AI could not make the design plan (${planErr.slice(0, 200)}). Nothing was built, because a generic fallback would not look like your reference. Try again in a minute, or check the AI settings.`);
    plan = fallbackPlan(brief); notes.push("The design plan could not be made, so a generic plan was used.");
  }
  if (plan.missing?.length) notes.push(`Questions for the client (facts the sections need): ${plan.missing.join(" ")}`);
  // the client's pages are the pages, whatever the plan says
  const pages = planPages(plan, brief);
  let planText = `DESIGN DIRECTION\n${plan.design}\n\nPAGES\n${pages.map((p) => `- ${p.file} (${p.name}): ${p.purpose}\n${p.sections.map((s) => `    * ${s}`).join("\n")}`).join("\n")}`;
  const contract = buildContract({ brief, refName: ref.name, refUrl: ref.url, facts: intel.facts, hasCover: !!intel.cover || refShots.length > 0, plan, pages: pages.map((p) => ({ file: p.file, name: p.name, purpose: p.purpose, sections: p.sections })), assets, existingText: o.existing });
  planText += `\n\nCONTRACT (JSON: the agreed facts and decisions of the earlier stages; follow it, and use only confirmed_facts as business facts)\n${contractText(contract)}`;
  if (contract.technical_requirements.backend_required || contract.technical_requirements.integrations_not_configured.length) notes.push(`Needs a backend or outside service (not configured): ${contract.technical_requirements.integrations_not_configured.join(", ") || "see the plan"}.`);
  if (contract.reference.unavailable_information.length) notes.push(`Not available from the reference: ${contract.reference.unavailable_information.join(" ")}`);

  // 2b) the libraries the design needs, downloaded into the draft (nothing is loaded from outside)
  const chosen = pickLibs(plan.libs);
  const vend = chosen.length ? await vendorLibs(chosen) : { files: [] as DraftFile[], used: [], notes: [] as string[] };
  files.push(...vend.files); notes.push(...vend.notes);
  const libText = vend.used.length ? `LIBRARIES ALREADY LOADED before js/main.js (use these globals; keep content visible if one fails to load):\n${vend.used.map((l) => `- ${l.name}: window.${l.global}. ${l.usage}`).join("\n")}\nUse each one for what it is for; write the rest in plain CSS and JavaScript.` : "NO LIBRARIES are loaded: write the motion and interaction in plain CSS and JavaScript.";
  if (vend.used.length) notes.push(`Libraries added from the design research: ${vend.used.map((l) => l.name).join(", ")}.`);

  // 2c) our own motion kit, only the modules the plan chose
  const kitMods = pickKit(Array.isArray(plan.motion) && plan.motion.length ? plan.motion : ["reveal", "header"]);   // a site always has at least entrances and a header that reacts
  const kit = buildKit(kitMods);
  files.push(...kit.files); if (kit.files.length) notes.push(`Motion kit added: ${kitMods.map((m) => m.id).join(", ")}.`);

  // 3) foundation
  step("Writing the shared design, header, footer and motion…");
  const found = await ask({ system: SYS, messages: [{ role: "user", content: `CLIENT BRIEF\n${factText}\n\nPLAN\n${planText}\n\nPICTURE ASSETS\n${assetList}\n\n${sectionRulesText(pages.flatMap((q) => q.sections))}\n\n${libText}\n\n${kit.doc}\n\nPAGE FILES THE MENU LINKS TO: ${pages.map((p) => `${p.file} (${p.name})`).join(", ")}\n\n${picNote}\n\n${footerBlock(intel.facts) ? footerBlock(intel.facts) + "\n\n" : ""}${FOUNDATION_TASK}`, ...(foundationShots.length ? { images: foundationShots } : {}) }], maxTokens: 30000, timeoutMs: 240_000, tier: "strong", think: true });
  const base = parseFiles(found.text); const get = (p: string) => base.find((f) => f.path === p)?.content ?? "";
  const css = get("css/style.css"), js = get("js/main.js"), head = get("_head.html"), header = get("_header.html"), footer = get("_footer.html");
  if (css.length < 400 || header.length < 40) throw new Error("The AI did not return a usable design. Try again.");
  files.push({ path: "css/style.css", content: css }, { path: "js/main.js", content: js });
  // the other plain files the foundation wrote (the favicon the head links to, robots.txt, a 404 page) are kept; before this the favicon link pointed at a file that was never saved
  for (const x of base) if (/^(favicon\.svg|robots\.txt|404\.html|site\.webmanifest)$/.test(x.path) && x.content.trim() && !files.some((y) => y.path === x.path)) files.push({ path: x.path, content: x.content });

  // 4) pages, three at a time
  const written = new Map<string, { html: string; css: string }>(); let done = 0;
  const writePage = async (p: PlanPage) => {
    const user = `CLIENT BRIEF\n${factText}\n\nPLAN\n${planText}\n\n${sectionRulesText(p.sections)}${layoutsFor(p.sections) ? "\n\n" + layoutsFor(p.sections) : ""}\n\nTHIS PAGE: ${p.file} (${p.name}). Purpose: ${p.purpose}. Sections to write:\n${p.sections.map((s) => `- ${s}`).join("\n") || "- choose 3 to 5 sections that fit this page, from the brief"}\n\nPICTURE ASSETS (use only these)\n${assetList}${p.images?.length ? `\nSuggested for this page: ${p.images.join(", ")}` : ""}\n\nTHE SITE'S css/style.css (use these classes):\n${css.length > 36_000 ? css.slice(0, 36_000) + "\n/* … */" : css}\n\nTHE SITE'S HEADER AND FOOTER (for the class names; do not repeat them):\n${header}\n${footer}\n\n${kit.doc}\n\n${PAGE_TASK}\n\nName the file ${p.file}.`;
    // The page writer SEES the reference: without the pictures it rebuilt "four tilted cards in four colours with a looping line" as a plain
    // numbered list. The home page gets every desktop frame top to bottom; an inner page gets the top, the middle and the end for the style.
    const desk = refShots.map((s, i) => ({ s, l: intel.shotLabels?.[i] ?? "" })).filter((x) => !/later|phone/.test(x.l));
    const pick = p.file === "index.html" ? desk.slice(0, 12) : [desk[0], desk[Math.floor(desk.length / 2)], desk[desk.length - 1]].filter((x, i, a) => x && a.indexOf(x) === i);
    const pageImgs = pick.map((x) => x.s);
    const seeNote = pageImgs.length ? `\n\nREFERENCE PICTURES ATTACHED (${pageImgs.length}): the reference's live page in a real browser, in order: ${pick.map((x, i) => `${i + 1}) ${x.l}`).join("; ")}.
Rebuild each section's COMPOSITION as you see it, not as a plain default: card shapes and edges, a different colour per card when the reference does that, rotations and overlaps, decorative lines and shapes (draw them as inline SVG), full-bleed photos with a card on top, vertical labels, the footer's large name, the striped or framed background. Use the client's words, colours and photos; never the reference's words or pictures. When a picture shows something the plan forgot, build it anyway.` : "";
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const r = await ask({ system: SYS, messages: [{ role: "user", content: user + (attempt < 2 ? seeNote : ""), ...(attempt < 2 && pageImgs.length ? { images: pageImgs } : {}) }], maxTokens: 16000, timeoutMs: 200_000 });
        const got = parseFiles(r.text); const page = got.find((f) => f.path === p.file) ?? got.find((f) => /\.html?$/i.test(f.path)); const extra = got.find((f) => /^css\/.+\.css$/i.test(f.path) && f.path !== "css/style.css");
        if (page && page.content.replace(/<[^>]+>/g, "").trim().length > 80) { written.set(p.file, { html: page.content.replace(/<\/?(html|head|body|main)[^>]*>/gi, ""), css: extra?.content ?? "" }); break; }
      } catch (e) { if (attempt >= 3) notes.push(`The page ${p.name} could not be written (${(e as Error).message.slice(0, 60)}). Add it from the Pages tab.`); else await new Promise((r) => setTimeout(r, 15_000 * (attempt + 1))); }   // the AI service is sometimes busy: wait 15, 30, 45 seconds
    }
    step(`Writing the pages… (${++done} of ${pages.length})`);
  };
  step(`Writing the pages… (0 of ${pages.length})`);
  for (let i = 0; i < pages.length; i += 2) await Promise.all(pages.slice(i, i + 2).map(writePage));
  for (const p of pages.filter((q) => !written.has(q.file))) await writePage(p);   // a page that failed is tried once more on its own

  // 5) assemble
  step("Assembling and checking…");
  const headWithKit = placeKitHead(head, [vendorTags(vend.files).head, kit.head].filter(Boolean).join("\n"));
  const vt0 = vendorTags(vend.files); const vt = { head: "", body: [vt0.body, kit.body].filter(Boolean).join("\n") };
  for (const p of pages) {
    const w = written.get(p.file); if (!w) continue;
    const pageCss = w.css ? `css/${p.file.replace(/\.html?$/, "")}.css` : ""; if (pageCss) files.push({ path: pageCss, content: w.css });
    const nav = pages.filter((q) => written.has(q.file)).map((q) => `<li><a href="${q.file}"${q.file === p.file ? ' aria-current="page"' : ""}>${esc(q.name)}</a></li>`).join("");
    const html = `<!doctype html>\n<html lang="${esc((brief.language || "en").slice(0, 2).toLowerCase())}">\n<head>\n<meta charset="utf-8">\n<title>${esc(p.title)}</title>\n<meta name="description" content="${esc(p.description)}">\n${headWithKit}${pageCss ? `\n<link rel="stylesheet" href="${pageCss}">` : ""}\n</head>\n<body>\n${hasSkipLink(header) ? "" : '<a class="skip-link" href="#main">Skip to content</a>\n'}${header.replace("{{NAV}}", nav)}\n<main id="main">\n${w.html}\n</main>\n${footer}\n${vt.body ? vt.body + "\n" : ""}<script src="js/main.js"></script>\n</body>\n</html>\n`;
    files.push({ path: p.file, content: html });
  }
  { const pol = polishByCode(files, pages.map((p) => p.file)); files.length = 0; files.push(...pol.files); notes.push(...pol.notes); }
  const textFiles = files.filter((f) => !f.b64 && !/^(js|css)\/vendor\//.test(f.path)); const ok = checkFiles(textFiles.map((f) => ({ path: f.path, content: f.content })));
  if (!ok.ok) throw new Error(`The AI's site could not be used: ${ok.error}`);
  let out = relinkDead(files).files;
  // the checks' findings (design, motion, phone, contrast) go back to the AI once or twice; a pass is kept only if the checks improve
  // measure the built site against the reference the same way (a real browser), so the fix step is told the measured differences, not just "make it closer"
  const measure = async (fs: DraftFile[]): Promise<Gap[]> => {
    if (!intel.scan) return [];
    try { const m = await withServedSite(fs, (base, home) => scanReference(`${base}/${home}`, { allowLocal: true, maxShots: 3, stops: 7 })); return m.scan ? compareScans(intel.scan, m.scan, intel.motionRows ?? [], m.motionRows ?? [], { refPreloader: intel.preloader, minePreloader: m.preloader }).concat(compareBlocks(intel.scan, m.scan)).concat(compareSpacing(intel.spacing, m.spacing)).concat(compareFacts(intel.facts, m.facts, fs.filter((x) => !x.b64 && /\.html?$/i.test(x.path)).map((x) => x.content).join(String.fromCharCode(10)))) : []; } catch { return []; }
  };
  const motionGaps = async (fs: DraftFile[]): Promise<Gap[]> => {
    try { if (refMotion === undefined) refMotion = await measureMotion(ref.url); if (!refMotion) return []; const mm = await withServedSite(fs, (base, home) => measureMotion(`${base}/${home}`, { allowLocal: true })); return mm ? compareMotion(refMotion, mm) : []; } catch { return []; }
  };
  // the layout of EVERY page, not only the home page: holes, empty columns and squeezed text found on any page go to each fix round, so a fault fixed on one page
  // cannot stay on another
  const layoutChecks = async (fs: DraftFile[]) => { try { const r = await renderCheck(fs, { shots: false, allPages: true }); return r.checks.filter((c) => c.id === "render-space" && c.status !== "ok").map((c) => ({ ...c, status: "fail" as const, label: "Layout on every page: no holes, empty columns or squeezed text" })); } catch { return []; } };
  // the inner pages against the reference's own inner pages (About to About, Services to Services): the reference's pages are measured once,
  // the built ones each round, and their differences are named with the page so the fix lands on the right file
  const inner = intel.scan ? await referenceInnerPages(ref.url, pages) : [];
  const innerRef = new Map<string, Awaited<ReturnType<typeof scanReference>>>();
  for (const p of inner) { try { const r = await scanReference(p.url, { maxShots: 1, stops: 5 }); if (r.scan) innerRef.set(p.file, r); } catch { /* that page could not be read */ } }
  if (innerRef.size) notes.push(`Inner pages compared with the reference's own pages: ${inner.filter((p) => innerRef.has(p.file)).map((p) => `${p.name} with ${p.url}`).join("; ")}.`);
  const measureInner = async (fs: DraftFile[]): Promise<Gap[]> => {
    const out: Gap[] = [];
    for (const p of inner) { const r = innerRef.get(p.file); if (!r?.scan) continue;
      try { const m = await withServedSite(fs, (base) => scanReference(`${base}/${p.file}`, { allowLocal: true, maxShots: 1, stops: 5 }));
        if (m.scan) out.push(...compareScans(r.scan, m.scan, r.motionRows ?? [], m.motionRows ?? []).concat(compareSpacing(r.spacing, m.spacing)).map((g) => ({ ...g, id: `${p.file}:${g.id}`, what: `${p.name} page (${p.file}): ${g.what}` }))); } catch { /* measured next round */ } }
    return out;
  };
  let gapsBefore: Gap[] = [];
  { const sb = boostScroll(out); out = sb.files; if (sb.added) notes.push(`${sb.added} more content block(s) now respond to scroll.`); }
  if (intel.scan) { step("Comparing the built site with the reference"); gapsBefore = (await measure(out)).concat(await motionGaps(out), await measureInner(out)); if (gapsBefore.length) notes.push(`Measured differences from the reference before the fix step:\n${gapText(gapsBefore)}`); }
  { step("Checking the design and fixing what is off"); const fx = await fixLoop(out, brief, { onStep: o.onStep, system: SYS, extra: gapChecks(gapsBefore), keep: refKeeps(intel.facts), probeMore: async (f) => [...(intel.scan ? (await motionTest(f)).checks : []), ...(await layoutChecks(f))] }); out = fx.files; notes.push(...fx.notes); }
  const visualGaps = async (fs0: DraftFile[]): Promise<{ gaps: Gap[]; found: { kind: string; slot: string; rule: string }[] }> => {
    const secs = refRead?.bp.sections ?? []; if (!secs.length || process.env.VISUAL_CHECK === "0") return { gaps: [], found: [] };
    try {
      step("Comparing every section with the reference by eye (desktop)…");
      const n = Math.min(secs.length, 14); const refT = secs.slice(0, n).map((x) => ({ y: x.y, h: x.h })); const mineT = refT.map((_, i) => ({ nth: i }));
      const [rs, ms] = await Promise.all([shootSections(ref.preview ?? ref.url, refT), withServedSite(fs0, (base, home) => shootSections(`${base}/${home}`, mineT, { allowLocal: true, settle: true }))]);
      const pairs = refT.map((_, i) => ({ n: i + 1, ref: rs[i], mine: ms[i] })).filter((x) => x.ref && x.mine);
      if (!pairs.length) return { gaps: [], found: [] };
      const res = await withAgent("visual", () => askAI({ system: SYS, messages: [{ role: "user", content: `SECTIONS (pairs in this order, reference first): ${pairs.map((x) => x.n).join(", ")}\n\n${VISUAL_TASK}`, images: pairs.flatMap((x) => [x.ref!, x.mine!]) }], maxTokens: 5000, timeoutMs: 150_000 }));
      const ds = readDiffs(res.text, pairs.map((x) => x.n)); { const m = matchOf(readScores(res.text, pairs.map((x) => x.n))); notes.push(`Visual check: ${pairs.length} sections compared side by side; ${ds.length} difference(s) sent to the fix step.${m === null ? "" : ` Match with the reference by eye: ${m}/10.`}`); }
      return { gaps: ds.map((v) => ({ id: `visual-section-${v.n}`, severity: v.severity, what: `Section ${v.n} looks different from the reference: ${v.what}`, ref: "seen in the reference screenshot", mine: "seen in the build screenshot", fix: v.fix })),
        found: ds.map((v) => ({ kind: brief.kind ?? "*", slot: classifySection(secs[v.n - 1], v.n === secs.length), rule: v.pattern })) };
    } catch { return { gaps: [], found: [] }; }
  };
  // the fix step only re-ran the site checks; the build is measured against the reference AGAIN and the remaining differences are sent back (two more rounds at most,
  // and only while the number of differences falls: a round that makes it worse is undone)
  if (intel.scan) {
    // serious differences (pinned parts, missing pictures, wrong grounds, squeezed text) are rules, not advice: they are sent back alone, round after round, until they
    // are gone or a round stops helping. A round is judged by the serious ones (high counts three times a medium), so small differences never undo a real fix.
    const weight = (gs: Gap[]) => gs.reduce((n, g) => n + (g.severity === "high" ? 3 : g.severity === "medium" ? 1 : 0), 0);
    let left = (await measure(out)).concat(await motionGaps(out), await measureInner(out));
    // the visual side-by-side check at desktop width (visualcheck.ts): one vision call names what the numbers miss, sent with the first compare round
    const vis = await visualGaps(out); let visHelped = false;
    for (let r = 1; r <= 3 && (weight(left) > 0 || (r === 1 && vis.gaps.length > 0)); r++) {
      const serious = left.filter((g) => g.severity !== "low").concat(r === 1 ? vis.gaps : []);
      step(`Comparing again: ${serious.length} serious difference(s) from the reference remain (round ${r})`);
      const tried = await fixLoop(out, brief, { onStep: o.onStep, system: SYS, extra: gapChecks(serious), rounds: 1, keep: refKeeps(intel.facts), probeMore: layoutChecks });
      const next = (await measure(tried.files)).concat(await motionGaps(tried.files), await measureInner(tried.files));
      if (weight(next) >= weight(left)) { notes.push(`A compare round was undone: it left serious differences weighing ${weight(next)} instead of ${weight(left)}.`); break; }
      out = tried.files; left = next; notes.push(...tried.notes); if (r === 1) visHelped = true;
    }
    if (vis.found.length) { try { const k = recordLessons(vis.found.map((v) => ({ ...v, helped: visHelped })), ref.preview ?? ref.url); notes.push(`Lessons: ${k.added} new, ${k.seenAgain} seen again (approve them with npx tsx scripts/lessons.ts).`); } catch { /* optional */ } }
    const still = left.filter((g) => g.severity === "high"); if (still.length) notes.push(`Serious differences still open after the compare rounds: ${still.map((g) => g.what).join("; ")}.`);
  }
  // an agent with tools looks at the site (files, checks, screenshots, the reference) and fixes what a person would see; kept only if the checks improve
  if (agentEnabled()) { step("A reviewer is looking at the site and fixing what is off"); const ag = await agentRefine(out, brief, { system: SYS, refName: ref.name, facts: intel.facts, cover: intel.cover, screens: screenPics.slice(0, 3), pages: refShots.filter((_, i) => !/later|phone/.test(intel.shotLabels?.[i] ?? "")), onStep: o.onStep }); out = ag.files; notes.push(...ag.notes); }
  // the reference's entrance speed, set by code: Framer sites ease in slowly (about 1 to 1.3 s) and a build at 0.4 to 0.6 s feels hurried next to them.
  // Every scroll entrance of the kit gets the reference's measured length (only when the reference is clearly slower, and never for reduced motion).
  { const kinds = Object.values(refMotion?.byKind ?? {}).filter((k): k is { n: number; dist: number; ms: number } => !!k && k.n > 0);
    const n = kinds.reduce((a, k) => a + k.n, 0), ms = n ? Math.round(kinds.reduce((a, k) => a + k.ms * k.n, 0) / n) : 0;
    const ci = out.findIndex((x) => !x.b64 && x.path === "css/style.css");
    if (ms >= 700 && ms <= 2000 && ci >= 0 && !out[ci].content.includes("/* motion:reference-speed */")) {
      out = out.slice(); out[ci] = { ...out[ci], content: `${out[ci].content}\n/* motion:reference-speed */\n@media (prefers-reduced-motion:no-preference){[data-reveal],[data-from],[data-stagger]>*,[data-words] span,[data-letters] .lt-c{transition-duration:${ms}ms!important}}\n` };
      notes.push(`Scroll entrances slowed to the reference's measured ${ms} ms.`);
    } }
  // the reference's side lines, drawn by code when the AI left them out
  { const ar = addMissingRails(out, intel.facts); if (ar.added) { out = ar.files; notes.push("The reference's side lines were missing and were drawn by code for the whole page."); } }
  // the client's colour is the accent, even when the AI chose a different main colour
  if (/^#[0-9a-f]{6}$/i.test(brief.color ?? "")) { const b = enforceBrand(out, brief.color); out = b.files; notes.push(...b.notes); }
  // a picture a page names that is not one of the assets is pointed at an asset that fits, never left broken
  const imgs = assets.filter((a) => /\.(jpe?g|png|webp)$/i.test(a.path)).map((a) => a.path); let fixedImg = 0;
  if (imgs.length) out = out.map((f) => { if (f.b64 || !/\.html$/i.test(f.path)) return f; let i = 0; const h = f.content.replace(/(<img\b[^>]*?\ssrc=)(["'])([^"']+)\2/gi, (m, pre: string, q: string, v: string) => { if (/^(https?:|data:|\/\/)/i.test(v) || files.some((x) => x.path === v.replace(/^\.?\//, ""))) return m; fixedImg++; return `${pre}${q}${imgs[i++ % imgs.length]}${q}`; }); return h === f.content ? f : { ...f, content: h }; });
  if (fixedImg) notes.push(`${fixedImg} picture reference(s) pointed at files that do not exist and were pointed at your pictures instead.`);
  // every contact link is the client's own, never a placeholder the model invented
  { const c = bindContacts(out, brief); out = c.files; notes.push(...c.notes); }
  const missing = pages.filter((p) => !written.has(p.file)).map((p) => p.name); if (missing.length) notes.push(`These pages could not be written: ${missing.join(", ")}.`);
  // last, the facts a model cannot be trusted with: the brand colour, contrast and the client's contact links
  for (const c of probeSite(out, brief)) if (c.status === "fail" || (c.status === "warn" && ["brand", "contrast", "contacts"].includes(c.id))) notes.push(`${c.label}: ${c.detail}`);
  // the final check before saving: pages, the client's details, links, buttons, forms, and claims nobody made
  { const q = markSampleQuotes(out, brief, o.existing); out = q.files; if (q.marked) notes.push(`${q.marked} quote(s) the client never gave were marked as sample content.`); }
  const verdicts = finalVerify(out, brief, { existingText: o.existing });
  for (const v of verdicts) if (v.status !== "ok") notes.push(`Final check: ${v.label}. ${v.detail}`);
  notes.push(`AI used over the whole build: ${usageText(tally)}`);
  if (usage.calls) notes.push(`AI usage for the plan, foundation and pages: ${usage.calls} calls, ${usage.input} input tokens (${usage.cached} read from the provider's cache), ${usage.output} output tokens.${usage.cached === 0 ? " The provider reported no cache reads, so do not count on cheaper repeated calls." : ""}`);
  // a real browser test of the finished site (when this machine has Chrome or Edge); the report says exactly what ran and what did not
  let render: Awaited<ReturnType<typeof renderCheck>> | undefined;
  try { step("Testing the finished site in a browser"); render = await renderCheck(out, { shots: false, deep: true }); } catch { render = undefined; }
  const secs = (a: number, b: number) => Math.round((b - a) / 100) / 10;
  notes.push(`Build time ${secs(t0, Date.now())} s: ${marks.map(([s, t], i) => `${s.replace(/[….]+$/, "")} ${secs(t, marks[i + 1]?.[1] ?? Date.now())} s`).join("; ")}.`);
  // the pages the AI wrote with the kit are USED in a real browser: tabs switch, steps follow the scroll, filters respond, no script errors
  let behaviour: Awaited<ReturnType<typeof behaviourChecks>> | undefined;
  try { step("Using the built pages in a browser"); behaviour = await behaviourChecks(out); } catch { behaviour = undefined; }
  for (const c of behaviour?.checks ?? []) if (c.status !== "ok") notes.push(`Built page test: ${c.label}. ${c.detail}`);
  const gapsAfter: Gap[] | undefined = intel.scan ? (await measure(out)).concat(await motionGaps(out), await measureInner(out)) : undefined;
  if (gapsAfter?.length) notes.push(`Measured differences from the reference after the fix step: ${gapsAfter.map((g) => g.what).join("; ")}.`);
  const tr = contract.technical_requirements;
  return { files: out, notes, plan: { pages, design: plan.design }, report: deliveryReport(out, brief, notes, pages, { render, verify: verdicts, gaps: gapsAfter, behaviour: behaviour?.available ? { checks: behaviour.checks, ran: behaviour.ran } : undefined, backend: { required: tr.backend_required, integrations: tr.integrations_not_configured, outputType: tr.output_type } }), contract };
}
