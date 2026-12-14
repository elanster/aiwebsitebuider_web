/* Who fixes what (MULTI-AGENT-FLOW §7). Every check and every measured gap has an id; the team build sends each problem to the agent that OWNS
   that part of the site, so repairs run in parallel and each owner sees only its own files and slots:
     tokens      colours, fonts, contrast (css/tokens.css; the plan agent)
     layout      page skeletons, section count and spacing, holes, overflow (each page's <main>, css/layout.css)
     banner      the hero, section grounds, frame and side lines (data-slot="banner", css/banner.css)
     components  cards, dashboards, logo strips, pricing, FAQ (component slots, css/components.css)
     motion      entrances, scroll motion, hover, kit modules (data-* attributes, css/motion.css)
     images      every <img>, picture sharpness, alt text, repeats (images/*)
     text        visible copy, headings, sample marking, claims (copy.json)
     seo         titles, descriptions, sitemap, language
     build       wiring that code repairs: links, files, markup, script errors, menus
   Ids arrive as the checkers write them: "slop-pills", "compare-space-narrow", "about.html:compare-frame-rails", "render-sharp". */

export type Owner = "tokens" | "shell" | "layout" | "banner" | "components" | "motion" | "images" | "text" | "seo" | "build";
export const OWNERS: Owner[] = ["tokens", "shell", "layout", "banner", "components", "motion", "images", "text", "seo", "build"];

// first match wins, so the specific rules come before the general ones; ids are matched without the page prefix and without "compare-"
const RULES: [RegExp, Owner][] = [
  // the header, the menu and the footer are the shell agent's (12 Dec: a footer finding sent to the page writers could never be fixed)
  [/^(section-(navbar|footer)$|render-menu$|behave-menus$|visual-(header|footer|menu)|footer|header|nav)/, "shell"],
  [/^frame-rails$/, "shell"],   // page-wide side lines run through the header, every section and the footer: only the shell's base stylesheet can draw them (14 Dec: sent to the banner, never fixed)
  [/^slot-banner-/, "banner"], [/^slot-component-/, "components"],   // a slot its agent left empty (teambuild.ts)
  [/^(frame-|dark-bands$|slop-(gradients|glow)$|section-hero$)/, "banner"],
  [/^(component-|card-heading$|panels$|slop-(same-grid|icon-circles|shadows|radius|pills|emoji|floating)$|section-(faq|actions)$|carousel$|counter-format$)/, "components"],
  [/^(motion-|motion$|canvases$|script-animation$|scroll-motion$|sticky$|preloader$|alive$|reveal$|parallax$|hover$|reduced$|behave-(tabs|steps|filters|typing)$)/, "motion"],
  [/^(pictures$|render-images$|render-sharp$|render-alt$|alt$|img-missing$|repeat-img$|images?$)/, "images"],
  [/^(label-font$|heading-font$|heading-size$|contrast$|render-contrast$|brand$|stray-tint$|slop-gradient-text$)/, "tokens"],
  [/^(title$|desc$|lang$|sitemap|seo)/, "seo"],
  [/^(h1$|h1-long$|brackets$|lorem$|template$|verify-(claims|name|address|phone|email|contacts-correct|contacts-present)$|slop$|software$)/, "text"],
  [/^(links$|hash$|files$|viewport$|frames$|render-errors$|render-keyboard$|render$|render-shots$|behave-errors$|verify-(links|buttons|forms|markup|pages)$|contacts$)/, "build"],
  [/^(space-|sections$|section-count|section-\d+-|section-home-length$|height$|render-space$|render-overflow$|render-blank$|mq$|fixed$)/, "layout"],
];

/** The page a problem belongs to, when the checker named one ("about.html:compare-…"), and the bare id. */
export function splitId(id: string): { page?: string; id: string } {
  const m = /^([\w./-]+\.html?):(.+)$/i.exec(id); return m ? { page: m[1], id: m[2] } : { id };
}
export function ownerOf(id: string): Owner {
  const bare = splitId(id).id.replace(/^compare-/, "");
  for (const [re, o] of RULES) if (re.test(bare)) return o;
  return "layout";   // an unknown visual problem is a layout problem until a rule says otherwise
}

export type Problem = { id: string; severity: "high" | "medium" | "low"; what: string; fix?: string; page?: string; /** set when the finding belongs to one slot (a mirrored reference section) */ slot?: string; /** overrides the owner the id would give */ owner?: Owner };
export type Routed = { owner: Owner; problems: Problem[]; pages: string[]; weight: number };
const W = { high: 3, medium: 1, low: 0 } as const;
export const weightOf = (ps: Problem[]) => ps.reduce((n, p) => n + W[p.severity], 0);

/** Groups problems by owner, heaviest owner first. Problems with no page apply to every page ("all"), so a fault fixed on Home is
    also fixed on About and Services. Low problems are kept for the report but do not make an owner work on their own. */
export function routeProblems(ps: Problem[]): Routed[] {
  const by = new Map<Owner, Problem[]>();
  for (const p of ps) { const o = p.owner ?? ownerOf(p.id); const page = p.page ?? splitId(p.id).page; by.set(o, [...(by.get(o) ?? []), { ...p, page }]); }
  return [...by.entries()]
    .map(([owner, problems]) => ({ owner, problems, pages: [...new Set(problems.map((p) => p.page ?? "all"))], weight: weightOf(problems) }))
    .filter((r) => r.weight > 0)
    .sort((a, b) => b.weight - a.weight || OWNERS.indexOf(a.owner) - OWNERS.indexOf(b.owner));
}

/** Check results (sitecheck, rendercheck, gapChecks) as problems: fail is high, warn is medium, ok is dropped. */
export const problemsFromChecks = (cs: { id: string; status: "ok" | "warn" | "fail"; label: string; detail: string }[]): Problem[] =>
  cs.filter((c) => c.status !== "ok").flatMap((c) => {
    const severity = c.status === "fail" ? "high" as const : "medium" as const;
    // a finding that names pages ("index.html: 308px of empty space…", "contact.html at 390px: …") goes to each page writer with only its own part (14 Dec: a home-page
    // gap was sent whole to the Services and Contact writers, who cannot fix it)
    const parts = c.detail.split(/(?<=\.)\s+(?=[\w-]+\.html\b)/);
    const byPage = new Map<string, string[]>(); let loose = false;
    for (const part of parts) { const m = /^([\w-]+\.html)\b(?=:| at )/.exec(part.trim()); if (m) byPage.set(m[1], [...(byPage.get(m[1]) ?? []), part.trim()]); else loose = true; }
    if (byPage.size < 2 || loose) { const pages = [...new Set((c.detail.match(/\b[\w-]+\.html(?=:| at )/g) ?? []))]; return [{ id: c.id, severity, what: c.label, fix: c.detail, ...(pages.length === 1 ? { page: pages[0] } : {}) }]; }
    return [...byPage].map(([page, ps]) => ({ id: `${page}:${c.id}`, severity, what: c.label, fix: ps.join(" "), page }));
  });
/** Measured gaps (refcompare, spacingcheck, refblocks, refframe, motiondiff) as problems. */
export const problemsFromGaps = (gs: { id: string; severity: "high" | "medium" | "low"; what: string; fix: string }[]): Problem[] =>
  gs.map((g) => ({ id: g.id, severity: g.severity, what: g.what, fix: g.fix }));
