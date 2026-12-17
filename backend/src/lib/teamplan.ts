import type { DraftFile } from "@/db/schema";
import type { DesignBrief } from "./designbrief";
import { ICONS } from "./iconset";
import { ICONS_MORE } from "./iconlib";
import type { Blueprint, BpSection } from "./refblueprint";

/* The agreements that let the team build's agents work AT THE SAME TIME (MULTI-AGENT-FLOW §3): decided by code before any agent starts,
   so nobody waits for another agent's output to know what to write.
   1. The slot plan: which section of which page is a slot, of what kind, with which key, owned by which agent.
   2. The design tokens (css/tokens.css): colours, fonts, type scale, radius, spacing and motion timing from the DesignBrief and the brand colour.
   3. The class contract: the shared class names the shell agent styles and the page writers use, so a page written in parallel with the
      stylesheet still matches it. */

export type SlotKind = "banner" | "card-grid" | "logos" | "stats" | "pricing" | "quotes" | "faq" | "dashboard" | "steps" | "timeline" | "statement" | "story" | "posts" | "trust" | "section";
export type SectionPlan = { index: number; text: string; slot?: { kind: SlotKind; key: string; owner: "banner" | "components" }; /** the reference section this one mirrors, as a layout line (follow-the-reference mode) */ blueprint?: string };
export type PagePlan = { file: string; stem: string; name: string; sections: SectionPlan[] };

// first match wins; a section none of these fit is written whole by its page's layout agent
const KINDS: [RegExp, SlotKind][] = [
  [/\b(pric(e|es|ing)|plans?|packages?|tiers?)\b/i, "pricing"],
  [/\b(faq|questions?|q ?& ?a)\b/i, "faq"],
  [/\b(testimonials?|reviews?|quotes?|what (people|clients|customers) say|feedback|success stories)\b/i, "quotes"],
  [/\b(logos?|trusted by|clients|partners|as seen|brands)\b/i, "logos"],
  [/\b(stats?|statistics|numbers|figures|metrics|by the numbers|counters?)\b/i, "stats"],
  [/\b(dashboard|product screens?|app screens?|mock-?ups?|interface|ui preview|screenshots?)\b/i, "dashboard"],
  [/\b(how it works|process|steps?|timeline|journey|roadmap)\b/i, "steps"],
  [/\b(services?|features?|offers?|offerings|benefits?|why (choose|us)|values|solutions|capabilities|programs?|products?|menu)\b/i, "card-grid"],
];
export function slotKindOf(text: string): SlotKind | undefined {
  const role = text.split(":")[0];   // plan sections read "role: layout idea: content"; the role decides first, the whole text second
  for (const [re, k] of KINDS) if (re.test(role)) return k;
  if (/^\s*(statement|manifesto|big statement)\b/i.test(role)) return "statement";
  // 14 Dec (gym build): "a plan for every member" and "three steps (assessment, personal plan…)" became pricing: in the whole text a bare "plan" is not a price
  for (const [re, k] of KINDS) if ((k === "pricing" ? /\b(pric(e|es|ing)|packages?|tiers?|membership plans|price plans)\b/i : re).test(text)) return k;
  return undefined;
}
export const stemOf = (file: string) => file.replace(/\.html?$/i, "").replace(/[^\w-]/g, "-") || "page";

/** Every page starts with a banner slot (the home page's hero, an inner page's page head); the other sections become component slots when they
    are a known component kind. Keys are unique across the site ("about-banner", "index-3"). */
export function planSlots(pages: { file: string; name: string; sections: string[]; mirror?: MirrorSection[] }[]): PagePlan[] {
  return pages.map((p) => {
    const stem = stemOf(p.file);
    // follow-the-reference mode: every reference section is a slot, in the reference's order, each with its measured layout
    if (p.mirror?.length) return { file: p.file, stem, name: p.name, sections: p.mirror.map((m, index) => ({ index, text: m.text, blueprint: m.blueprint,
      slot: index === 0 ? { kind: "banner" as const, key: `${stem}-banner`, owner: "banner" as const } : { kind: m.kind, key: `${stem}-${index}`, owner: "components" as const } })) };
    const texts = p.sections.length ? p.sections : [`Page head: ${p.name}`];
    const first = /\b(hero|banner|page head|header|intro|opening|first screen)\b/i.test(texts[0]) ? texts : [`Page head: ${p.name}`, ...texts];
    return { file: p.file, stem, name: p.name, sections: first.map((text, index) => {
      if (index === 0) return { index, text, slot: { kind: "banner" as const, key: `${stem}-banner`, owner: "banner" as const } };
      const kind = slotKindOf(text);
      return kind ? { index, text, slot: { kind, key: `${stem}-${index}`, owner: "components" as const } } : { index, text };
    }) };
  });
}


/* FOLLOW THE REFERENCE: the home page is built section for section like the reference (gap 1 and 2 of the 11 Dec Sola run: the planner dropped every
   section the client had no content for, 14 became 8, and each agent got only "3 columns, 4 pictures"). Each reference section becomes a slot, in order, with
   a layout line measured on the reference (refblueprint.ts) in our own words: never the reference's text. Where the client has nothing for it, the slot is
   still built, with marked sample content, so the site keeps the reference's shape and the client sees what to supply. */
export type MirrorSection = { text: string; kind: SlotKind; blueprint: string; sample: boolean };
const ROLE: [RegExp, SlotKind, string][] = [
  [/how it works|\bsteps?\b|\bprocess\b|get started|onboarding/i, "steps", "How it works"],
  [/integrations?|\bstack\b|connects?\b|works with|plugs? into/i, "logos", "Integrations"],
  [/changelog|what'?s new|release|updates|roadmap|timeline|history/i, "timeline", "Changelog or timeline"],
  [/security|compliance|privacy|enterprise|trust(ed)? by security|certif/i, "trust", "Security and trust"],
  [/pric(e|es|ing)|\bplans?\b|packages?|tiers?/i, "pricing", "Pricing"],
  [/customer story|case stud(y|ies)|success story/i, "story", "Customer story"],
  [/testimonials?|reviews?|loved by|what (our )?(people|clients|customers|teams|users) (say|think)/i, "quotes", "Testimonials"],
  [/\bfaq\b|questions?/i, "faq", "FAQ"],
  // a call to action comes first: "Get in touch today to get a free project quote" is not a projects section
  [/get in touch|let.s (talk|work|build)|start (a|your) project|contact|book a|work with us|ready to/i, "section", "Call to action"],
  // 14 Dec, Architecture X: "About our firm" became a product screen and "Our portfolio" a logo strip; studios, shops and services name these sections
  [/portfolio|our (work|projects)|selected (work|projects)|recent (work|projects)|case studies|\bprojects?\b|gallery|showcase/i, "card-grid", "Projects"],
  [/\babout\b|who we are|our (firm|studio|story|team|practice|mission)|meet the|founder/i, "section", "About"],
  [/\bblog\b|\bposts?\b|articles?|\bnews\b|insights|resources|journal/i, "posts", "Latest posts"],
  [/trusted by|our clients|partners|as seen|brands|logos?/i, "logos", "Logo strip"],
  [/features?|platform|capabilit|everything you need|what you get|product|services?|solutions?|benefits?|why /i, "card-grid", "Features"],
];
const BRIEF_KINDS = new Set<SlotKind>(["banner", "card-grid", "steps", "faq", "statement", "dashboard", "section"]);   // content the brief itself can carry
/** One reference section as a layout line, numbers and structure only (no quoted words). */
export function blueprintLine(x: BpSection): string {
  const pics = x.media.filter((m) => /picture|canvas|video|phone|window|screen|mock/i.test(m));
  const sizes = pics.map((m) => /(\d+)x(\d+)/.exec(m)).filter(Boolean).map((m) => `${m![1]}x${m![2]}`);
  const bleed = pics.some((m) => /bleeding/.test(m)) ? " (only the outer picture frames bleed off the page edges; all text stays inside the page column)" : "";
  // 14 Dec (Kora): a pinned block was read as many separate screen-tall sections, so agents built flat sections in a row; it is one block that stays on screen
  const pin = x.pin ? (x.pin.kind === "stack" ? `PINNED STACK: ${x.pin.stages} cards each stick at the top one screen tall and pile up over the one before as you scroll (the picture strip shows them in order): build it with data-stack on the box whose children are the cards, each card a full panel with its own ground` : `PINNED SCENE: this block stays on screen while the page scrolls about ${x.pin.stages} screens past it, changing in stages (the picture strip shows the stages top to bottom): build it with the kit's scene, <div data-scene="${x.pin.stages}"><div class="scene-pin">…</div></div>, marking what appears at each stage with data-stage, what leaves with data-stage-out and a photo that blurs, dims or zooms with data-scene-fx`) : "";
  const panel = x.panel ? (x.panel.tone === "photo" ? `PHOTO PANEL: the section is one big rounded photo (radius ${x.panel.radius}px) with the heading and a card set over it: build a rounded .media box filling the column with the best photo and the text on top, on a dark scrim` : `${x.panel.tone === "dark" ? "DARK" : x.panel.tone === "accent" ? "ACCENT-COLOURED" : "TINTED"} ROUNDED PANEL: the whole section sits in one rounded panel (radius ${x.panel.radius}px) whose ground differs from the page: build it as <section class="sec sec--panel${x.panel.tone === "dark" ? " sec--dark" : x.panel.tone === "accent" ? " sec--accent" : ""}"> in OUR colours (never the reference's ${x.panel.colour})`) : "";
  return [...(pin ? [pin] : []), ...(panel ? [panel] : []), `${x.dark ? "DARK" : "light"} ground${x.gradient ? " (gradient)" : ""}, ${x.h}px tall, ${x.layout}`,
    x.eyebrow ? "a small label above the heading" : "",
    x.heading ? `${x.heading.tag.toLowerCase()} at ${x.heading.size}px${x.heading.text.length > 90 ? " written as one long statement sentence" : ""}${x.heading.accents.length ? ", some words in the accent colour" : ""}` : "no heading",
    x.lead ? "a lede line under the heading" : "",
    ...x.groups.map((g) => `${g.n} repeated blocks of about ${g.w}x${g.h}px, each with ${g.has.join(", ") || "text"}`),
    pics.length ? `${pics.length} picture or screen frame(s)${sizes.length ? ` (${sizes.slice(0, 4).join(", ")})` : ""}${bleed}` : "",
    x.stickers?.length ? `${x.stickers.length} small floating drawings` : "",
    x.moving?.length ? "a moving background" : "",
    // 14 Dec: the composition notes the reader found (a band in the next section's colour under a picture that crosses it; a picture seen through a shaped window)
    ...(x.edges ?? []).filter((e) => /^(SPLIT GROUND|SHAPED WINDOW)/.test(e)).map((e) => e.slice(0, 420)),
    x.controls.length ? `controls: ${x.controls.join(", ")}` : "",
    x.buttons.length ? `${x.buttons.length} button(s)` : "",
  ].filter(Boolean).join("; ");
}
/** The kind of one reference section: its small label first (the section's own name for its job), then its heading, then its structure. */
export function mirrorKind(x: BpSection, first: boolean, screens = true): { kind: SlotKind; role: string } {
  if (first) return { kind: "banner", role: "Hero" };
  for (const said of [x.eyebrow ?? "", x.heading?.text ?? ""]) if (said) for (const [re, kind, role] of ROLE) if (re.test(said)) return { kind, role };
  const g = x.groups; const pics = x.media.filter((m) => /picture|screen|window|mock|canvas/i.test(m)).length;
  if (g.some((c) => c.has.includes("numbers")) && g.some((c) => c.n >= 3)) return { kind: "stats", role: "Key figures" };
  if (!x.eyebrow && !g.length && !pics && (x.heading?.text.length ?? 0) > 90) return { kind: "statement", role: "Statement" };
  if (g.some((c) => c.n >= 4 && c.w <= 200 && c.h <= 90 && !c.has.includes("title"))) return { kind: "logos", role: "Logo strip" };
  if (pics >= 2) return { kind: "card-grid", role: screens ? "Picture cards" : "Pictures with text" };
  if (pics === 1) return screens ? { kind: "dashboard", role: "Product screen" } : { kind: "section", role: "Picture beside text" };   // only software sites show product screens
  return { kind: "section", role: "Section" };
}
/** The reference's own footer read as its last section (15 Dec, Progym: a plain div whose picture is named "Footer" and holds a one-field newsletter form, no heading): the shell builds ours, so no block or slot is made for it. */
export function isFooterSection(x: Pick<BpSection, "tag" | "cls" | "media" | "controls" | "heading">, i: number, n: number): boolean {
  if (i !== n - 1 || n < 3) return false;
  if (/footer/i.test(`${x.tag} ${x.cls}`) || x.media.some((m) => /"footer\b/i.test(m))) return true;
  return !x.heading?.text && (x.controls ?? []).some((c) => /^form with 1 field/.test(c));
}

export function mirrorSections(bp: Pick<Blueprint, "sections">, o: { hasPricing?: boolean; screens?: boolean } = {}): MirrorSection[] {
  const body = bp.sections.filter((x, i) => !isFooterSection(x, i, bp.sections.length));
  return body.map((x, i) => {
    const { kind, role } = mirrorKind(x, i === 0, o.screens ?? true);
    const sample = !(BRIEF_KINDS.has(kind) || (kind === "pricing" && o.hasPricing));
    // 14 Dec (Kora): "sample content" came out as "[Consultant name]" and "[Fee placeholder]", which reads as a broken site. A section the brief has no facts for keeps the
    // reference's layout but says only what is true: roles without names, how the work runs, fees "agreed after the first call"; never brackets, invented names, numbers or quotes
    const say = sample ? "the client gave no facts for this: keep the reference's layout and fill it with TRUE, general content from the brief (roles without names, how working with the business runs step by step, what a customer gets, \"prices on request\" instead of a price); never square-bracket placeholders, invented names, numbers, logos or quotes" : "from the client's own facts; where the brief is silent, write true general content around the gap, never square-bracket placeholders or invented names, numbers or quotes";
    return { kind, sample, blueprint: blueprintLine(x), text: `${role}: mirrors reference section ${i + 1} of ${body.length}: ${say}` };
  });
}

/** The component slots of the whole site, split into batches of at most `size` for parallel component agents. */
export function componentBatches(plan: PagePlan[], size = 6): { page: string; key: string; kind: SlotKind; text: string; blueprint?: string }[][] {
  const all = plan.flatMap((p) => p.sections.filter((s) => s.slot?.owner === "components").map((s) => ({ page: p.file, key: s.slot!.key, kind: s.slot!.kind, text: s.text, ...(s.blueprint ? { blueprint: s.blueprint } : {}) })));
  const out: (typeof all)[] = []; for (let i = 0; i < all.length; i += size) out.push(all.slice(i, i + size)); return out;
}

/* Design tokens: the reference's measured type, radius, grounds and timing, with the CLIENT's colour as the accent. */
const VARIABLE = /^(inter|inter tight|roboto|roboto mono|manrope|dm sans|plus jakarta sans|space grotesk|outfit|bricolage grotesque|syne|jost|nunito sans|montserrat|work sans|ibm plex sans|figtree|onest|geist|instrument sans|lora|playfair display|fraunces|newsreader|source serif 4)$/i;
const SERIF = /serif|letters|garamond|playfair|lora|merriweather|fraunces|newsreader|baskerville|caslon|times|georgia|dm serif|instrument serif/i;
const MONO = /mono|code|courier|consolas/i;
const stack = (f: string) => `"${f.replace(/"/g, "")}", ${MONO.test(f) ? "ui-monospace, Menlo, monospace" : SERIF.test(f) ? "Georgia, \"Times New Roman\", serif" : "system-ui, -apple-system, \"Segoe UI\", sans-serif"}`;
const hex = (h: string) => /^#[0-9a-f]{6}$/i.test(h) ? h.toLowerCase() : "";
const mix = (a: string, b: string, t: number) => { const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
const luma = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/* FONTS NOT ON GOOGLE (14 Dec: Architecture X uses Satoshi; asking Google Fonts for it fails and visitors saw the system font). Common commercial and
   Fontshare faces map to their closest free Google font; anything else is asked for as it is. */
const NOT_GOOGLE: Record<string, string> = { satoshi: "Plus Jakarta Sans", "general sans": "Outfit", "cabinet grotesk": "Bricolage Grotesque", "clash display": "Syne", "clash grotesk": "Space Grotesk", switzer: "Inter", "neue montreal": "Inter Tight", "pp neue montreal": "Inter Tight", "helvetica neue": "Inter", "neue haas grotesk": "Inter", "neue haas grotesk display": "Inter Tight", circular: "DM Sans", "circular std": "DM Sans", gilroy: "Outfit", "sf pro": "Inter", "sf pro display": "Inter", aeonik: "Manrope", graphik: "Inter", "eudoxus sans": "Plus Jakarta Sans", "tt commons": "Figtree", "basier circle": "DM Sans", "gt walsheim": "DM Sans", "gt america": "Inter", "founders grotesk": "Inter Tight", "pp mori": "Manrope", "pp editorial new": "Instrument Serif", "editorial new": "Instrument Serif", "gt sectra": "Newsreader", "tiempos headline": "Newsreader", "tiempos text": "Source Serif 4", canela: "Fraunces", "ogg": "Fraunces", "sohne": "Inter", "söhne": "Inter", "avenir": "Nunito Sans", "avenir next": "Nunito Sans", "proxima nova": "Montserrat", "futura": "Jost", "gotham": "Montserrat", "brandon grotesque": "Josefin Sans", "sofia pro": "Figtree", "product sans": "Google Sans", "chillax": "Outfit", "supreme": "Manrope", "boska": "Fraunces", "zodiak": "Newsreader", "erode": "Lora", "tanker": "Anton" };
// 14 Dec: builders name the variable build of a font ("Manrope Variable", "Inter VF", "Inter Display"); Google Fonts serves it under its plain family name, so the
// measured name loaded nothing and visitors saw a fallback font
const plainFamily = (f: string) => f.trim().replace(/\s+(variable|vf|var)$/i, "").replace(/^inter display$/i, "Inter");
export const googleFont = (f: string) => { const p = plainFamily(f); return NOT_GOOGLE[p.toLowerCase()] ?? NOT_GOOGLE[f.trim().toLowerCase()] ?? p; };

export type Tokens = { css: string; fonts: string[]; fontsHref: string; motionMs: number };
/** The reference's content column: the most common width of its large blocks and pictures (14 Dec, Kora: 1320px, while every build used 1200px). */
export function columnPx(sections: Pick<BpSection, "groups" | "media">[]): number | undefined {
  const ws = sections.flatMap((x) => [...x.groups.map((g) => g.w), ...x.media.map((m) => Number(/(\d+)x\d+/.exec(m)?.[1] ?? 0))]).filter((w) => w >= 900 && w <= 1600).map((w) => Math.round(w / 20) * 20);
  if (ws.length < 2) return undefined; const n = new Map<number, number>(); for (const w of ws) n.set(w, (n.get(w) ?? 0) + 1);
  const wide = [...n.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[0] - a[0])[0]; return wide?.[0];
}

export function designTokens(b: DesignBrief, brandColour: string, extra: string[] = [], column?: number): Tokens {
  const accent = hex(brandColour) || "#2f5bea";
  const heading = googleFont(b.fonts.heading?.family || "Inter"), body = googleFont(b.fonts.body?.family || "Inter"), label = googleFont(b.fonts.label?.family || body);
  const fonts = [...new Set([heading, body, label])].filter((f) => !/^(system-ui|-apple-system|arial|helvetica|georgia|times new roman|sans-serif|serif)$/i.test(f));
  const fontsHref = fonts.length ? `https://fonts.googleapis.com/css2?${fonts.map((f) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}${VARIABLE.test(f) ? ":wght@300..700" : ""}`).join("&")}&display=swap` : "";
  // the reference's light ground (its most common light band), never darker than an off-white; the dark ground is the brand colour, deepened
  const lights = b.sections.filter((s) => s.ground === "light").map((s) => hex(s.bg)).filter((h) => h && luma(h) > 0.85);
  // 14 Dec (Progym): a reference that is dark nearly everywhere gets a dark page ground and light text; before, every page ground was light, so a black gym site came out white
  const darkPage = b.page.sections >= 3 && b.page.darkSections / b.page.sections >= 0.6;
  const darks = b.sections.filter((s) => s.ground === "dark").map((s) => hex(s.bg)).filter((h) => h && luma(h) < 0.2);
  const ground = darkPage ? (darks[0] ? mix(darks[0], "#000000", 0) : "#0a0a0a") : lights.sort((x, y) => lights.filter((v) => v === y).length - lights.filter((v) => v === x).length)[0] || "#ffffff";
  const second = hex(extra[0] ?? "");
  const dark = darkPage ? mix(ground, "#ffffff", 0.06) : mix(accent, "#000000", 0.78), ink = darkPage ? "#f5f5f2" : mix(accent, "#0b0b0f", 0.88);
  const h1 = Math.min(96, Math.max(36, b.fonts.heading?.sizePx || 56)), bodyPx = Math.min(18, Math.max(15, b.fonts.body?.sizePx || 16));
  const radius = Math.min(32, b.cards?.radius ?? 12);
  const motionMs = Math.min(2400, Math.max(400, b.motion.entranceMs ?? 700));   // the reference's own speed: slow Framer fades are 1.5 to 2.5 s
  const shadow = b.cards?.shadow === "strong" ? "0 24px 60px -20px rgb(0 0 0 / .28)" : b.cards?.shadow === "soft" ? "0 8px 24px -12px rgb(0 0 0 / .18)" : "none";
  const css = `:root{
--accent:${accent};--accent-text:${accentText(accent, ground)};--accent-ink:${luma(accent) > 0.55 ? "#0b0b0f" : "#ffffff"};--accent-soft:${mix(accent, "#ffffff", 0.88)};${second ? `--second:${second};` : ""}
--ground:${ground};--surface:${mix(ground, darkPage ? "#ffffff" : "#000000", darkPage ? 0.05 : 0.03)};--line:${mix(ground, darkPage ? "#ffffff" : "#000000", darkPage ? 0.16 : 0.1)};--ink:${ink};--muted:${mix(ink, ground, 0.42)};
--dark:${dark};--dark-surface:${mix(dark, "#ffffff", 0.06)};--dark-line:${mix(dark, "#ffffff", 0.14)};--dark-ink:#f5f5f2;--dark-muted:${mix("#f5f5f2", dark, 0.38)};
--font-head:${stack(heading)};--font-body:${stack(body)};--font-label:${stack(label)};
--h1:clamp(${Math.round(h1 * 0.62)}px,${(h1 / 14.4).toFixed(2)}vw,${h1}px);--h2:clamp(${Math.round(h1 * 0.5)}px,${(h1 / 22).toFixed(2)}vw,${Math.round(h1 * 0.72)}px);--h3:${b.fonts.cardHeadingPx ? Math.min(40, Math.max(18, b.fonts.cardHeadingPx)) : 22}px;
--head-weight:${b.fonts.heading?.weight || "600"};--head-tracking:${b.fonts.heading?.tracking && b.fonts.heading.tracking !== "normal" ? b.fonts.heading.tracking : "-0.02em"};
--body:${bodyPx}px;--label:${b.fonts.label?.sizePx ? Math.min(14, Math.max(11, b.fonts.label.sizePx)) : 12}px;--label-case:${b.fonts.label?.uppercase ? "uppercase" : "none"};
--radius:${radius}px;--radius-sm:${Math.max(4, Math.round(radius / 2))}px;--card-border:${b.cards && b.cards.border !== "none" ? "1px solid var(--line)" : "0"};--card-shadow:${shadow};--card-pad:${b.cards?.padding ? Math.min(48, Math.max(16, b.cards.padding)) : 28}px;
--wrap:${column ? column + 80 : 1200}px;--gutter:clamp(20px,4vw,40px);--space-section:clamp(72px,9vw,140px);--space-block:clamp(28px,3.5vw,56px);
--motion-ms:${motionMs}ms;--motion-ease:cubic-bezier(.2,.7,.2,1);--motion-dist:${Math.min(40, Math.max(8, b.motion.distancePx || 24))}px;
}
@media (prefers-reduced-motion:reduce){:root{--motion-ms:1ms}}
`;
  return { css, fonts, fontsHref, motionMs };
}

/** The shared class names (the contract between the shell agent, which styles them, and every agent writing markup). */
export const CLASS_CONTRACT = `CLASS CONTRACT (shared by every agent; css/tokens.css already defines the custom properties):
- page: .wrap (centred, max-width var(--wrap), side padding var(--gutter)); every section is <section class="sec"> or <section class="sec sec--dark"> (dark ground) or "sec sec--tint" (surface ground); a reference section drawn as a rounded inset panel is <section class="sec sec--panel"> (add sec--dark for a dark panel, sec--accent for a panel in the accent colour): the panel is the section, so never wrap it in a second box or add your own panel colours; .sec-head (eyebrow, heading, lede block)
- colour: write accent-coloured TEXT (highlighted words, eyebrows, links, numbers) with var(--accent-text), which always reads on the page ground; fills and buttons use var(--accent)
- type: .eyebrow (label font, var(--label), var(--label-case), tracked), h1/.h1, h2/.h2, h3/.h3 use var(--font-head); .lede (larger body), .muted
- actions: .actions (row of buttons), .btn, .btn--primary (accent ground), .btn--ghost (outline), .link-arrow
- layout: .grid-2, .grid-3, .grid-4 (responsive grids that stack on phones), .split (text beside a media block; .split--flip swaps sides), .stack (vertical rhythm)
- media: .media (rounded box var(--radius), overflow hidden; an <img> inside covers it), .ratio-16x9, .ratio-4x3, .ratio-1x1
- cards: .card (radius var(--radius), border var(--card-border), shadow var(--card-shadow), padding var(--card-pad), ground var(--surface)), .card--media (picture on top, no padding on the picture), .card__media, .card__body, .icon (24px line icon box)
- sample content: [data-sample] blocks carry <span class="sample-tag">Sample</span>
Banner markup uses its own .b-* classes (css/banner.css); component markup uses its own .c-* classes (css/components-N.css); a page's own extra classes go in css/pages/<page>.css with a .p-<page>- prefix.`;

/* MOTION BY CODE (11 Dec: the reference had 1414 animated elements, the build 36, because the measured motion was only advice to an agent). The measured
   entrances are applied to the merged page directly: every section heading enters the way the reference's elements did (side and distance), and every
   component's items stagger in with the measured kind, alternating sides where the reference slid from both. Anything an agent already animated is left. */
/** The reference's measured type sizes, enforced by code after every agent stylesheet (11 Dec: the banner agent set the h1 at 75px where the reference measured 48px).
    Per mirrored section, its h2 gets the size measured on the matching reference section. */
export function measuredTypeCss(h1Px: number | undefined, sections: { key: string; h2Px?: number }[], head?: { tracking?: string; weight?: string }): string {
  const out: string[] = [];
  // 14 Dec: the reference's heading tracking and weight were only described to the agents; set by code, the tracking as a share of the size so it scales with it
  const trackPx = parseFloat(head?.tracking ?? ""); const em = h1Px && Number.isFinite(trackPx) && trackPx !== 0 ? `letter-spacing:${(trackPx / h1Px).toFixed(3)}em` : "";
  const wt = /^[1-9]00$/.test(head?.weight ?? "") ? `font-weight:${head!.weight}` : "";
  if (h1Px && h1Px >= 24) out.push(`h1,.h1{font-size:clamp(${Math.round(h1Px * 0.68)}px,${(h1Px / 14.4).toFixed(2)}vw,${h1Px}px)${em || wt ? ";" + [em, wt].filter(Boolean).join(";") : ""}}`);
  if (em || wt) out.push(`h2:not(.lo-i *),.h2{${[em, wt].filter(Boolean).join(";")}}`);
  for (const s of sections) if (s.h2Px && s.h2Px >= 18) out.push(`section:has([data-slot-id="${s.key}"]) h2:not(.lo-i *){font-size:clamp(${Math.round(s.h2Px * 0.7)}px,${(s.h2Px / 14.4).toFixed(2)}vw,${s.h2Px}px)}`);
  return out.length ? `/* measured on the reference (code, after every agent stylesheet) */\n${out.join("\n")}\n` : "";
}

export function motionByCode(html: string, m?: { kinds: string[]; distancePx?: number; /** entrances the reference has per section; under 3 means only headings and one entrance per block */ perSection?: number }): string {
  if (!m?.kinds.length) return html;
  const sparse = m.perSection !== undefined && m.perSection < 3;
  const dist = Math.max(10, Math.min(60, Math.round(m.distancePx || 24)));
  const moving = m.kinds.filter((k) => k !== "fade");
  const side = (k?: string) => (k === "down" ? "rise" : k === "up" ? "fade" : k === "left" || k === "right" || k === "scale" ? k : "fade");
  const both = m.kinds.includes("left") && m.kinds.includes("right");
  const from = moving[0] === "left" || moving[0] === "right" || moving[0] === "up" ? moving[0] : "down";
  const animated = (attrs: string) => /\sdata-(reveal|from|stagger|words|letters)\b/.test(attrs);
  let out = html.replace(/<h2(\s[^>]*)?>/gi, (t, a = "") => (animated(a) ? t : `<h2 data-from="${from}" data-dist="${dist}"${a}>`));
  let n = 0;
  out = out.replace(/(<div data-slot="(?!banner)[^"]*" data-slot-id="[^"]+">\s*)<([a-z][\w-]*)(\s[^>]*)?>/gi, (all, pre: string, tag: string, a = "") => {
    if (animated(a) || /^(script|style)$/i.test(tag)) return all;
    // a kit component that moves its own children (an orbit, tabs, a marquee, a carousel) gets one fade on the whole block: a stagger on its children fights its own motion
    if (/\sdata-(logo-orbit|orbit|tabs|marquee|carousel|slider|ticker|accordion)\b/.test(a)) return `${pre}<${tag} data-reveal="fade"${a}>`;
    const k = both ? (n++ % 2 ? "right" : "left") : side(moving[0] ?? m.kinds[0]);
    // a calm reference (a few slow entrances per section) gets one entrance per block, not every item one by one
    if (sparse) return `${pre}<${tag} data-reveal="${m.kinds[0] === "fade" ? "fade" : k === "rise" ? "rise" : k}"${a}>`;
    return `${pre}<${tag} data-stagger="${k}" data-stagger-step="90"${a}>`;
  });
  return out;
}

/* ICONS BY NAME (12 Dec: the agents drew every icon by hand). An agent writes <span class="ic" data-icon="shield"></span> with a Lucide icon name (or a Tabler
   or Heroicons name, or one of the ready icons in iconset.ts), and the build draws it from the open-source sets in iconlib.ts (Lucide ISC, Tabler MIT,
   Heroicons MIT), all on one 48 x 48 grid in the text colour. An unknown name is left as it is and reported. */
export const ICON_RULE = `ICONS: never draw an icon yourself. Write <span class="ic" data-icon="NAME"></span> with a Lucide icon name (lucide.dev, e.g. shield, lock, clock, calendar, users, chart-bar, file-text, timer, check, zap, layers, sparkles, mail, phone, map-pin); the build draws it from the open-source icon set in the text colour. Size it with CSS on .ic (width and height). Brand logos are not icons: use the logos you are given.`;
export function drawIcons(html: string): { html: string; drawn: number; unknown: string[] } {
  let drawn = 0; const unknown: string[] = [];
  const find = (n: string) => ICONS[n] ?? ICONS_MORE[`lucide-${n}`] ?? ICONS_MORE[`tabler-${n}`] ?? ICONS_MORE[`hero-${n}`] ?? ICONS_MORE[n];
  const out = html.replace(/<(span|i|svg)\b([^>]*?)\sdata-icon="([a-z0-9-]{1,40})"([^>]*)>\s*(?:<\/\1>)?/gi, (all, tag: string, a: string, name: string, b: string) => {
    if (tag.toLowerCase() === "svg" && /viewBox=/i.test(`${a}${b}`)) return all;   // drawn already: running twice changes nothing
    const body = find(name.toLowerCase()); if (!body) { unknown.push(name); return all; }
    const attrs = `${a}${b}`.replace(/\s(viewBox|fill|stroke|stroke-width|aria-hidden|xmlns)="[^"]*"/gi, "").replace(/\/\s*$/, "");
    const cls = /\sclass="/.test(attrs) ? attrs : ` class="ic"${attrs}`;
    drawn++;
    return `<svg${cls} data-icon="${name}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body.replace(/<(path|line|polyline|polygon|circle|rect|ellipse)\b(?![^>]*pathLength)/g, "<$1 pathLength=\"1\"")}</svg>`;
  });
  return { html: out, drawn, unknown: [...new Set(unknown)] };
}

/* PANEL SECTIONS (12 Dec: the security section was a dark box inside a padded section, so it floated in empty space, and its agent painted it in the
   reference's own charcoal and teal). The panel look is one rule, made by code in the client's theme; sec--panel-dark, invented by agents, means the same. */
/* 14 Dec (gym build): the shared classes had no styles unless the shell agent wrote them, so one missed rule turned a dark site white. These are the
   contract's defaults at zero specificity (:where), so any agent rule wins over them. */
// accent-coloured TEXT must read on the page ground (14 Dec gym build: blue #2563eb on black was 3.9:1); buttons keep the true accent
function accentText(accent: string, ground: string): string {
  const L = (h: string) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const ratio = (a: string, b: string) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const toward = L(ground) < 0.2 ? "#ffffff" : "#000000";
  for (let t = 0; t <= 0.9; t += 0.05) { const c = mix(accent, toward, t); if (ratio(c, ground) >= 4.5) return c; }
  return toward;
}
export const CONTRACT_CSS = `/* contract defaults (code) */
:where(body){margin:0;background:var(--ground);color:var(--ink);font-family:var(--font-body);font-size:var(--body);line-height:1.55}
:where(h1,h2,h3,.h1,.h2,.h3){font-family:var(--font-head);font-weight:var(--head-weight);letter-spacing:var(--head-tracking);line-height:1.05;margin:0 0 .4em}
:where(h1,.h1){font-size:var(--h1)}:where(h2,.h2){font-size:var(--h2)}:where(h3,.h3){font-size:var(--h3)}
:where(img){max-width:100%;height:auto;display:block}
:where(.wrap){max-width:var(--wrap);margin:0 auto;padding:0 var(--gutter)}
:where(.sec){padding:var(--space-section) 0;background:var(--ground);color:var(--ink)}
:where(.sec--tint){background:var(--surface)}
:where(.sec--dark){background:var(--dark);color:var(--dark-ink)}
:where(.sec-head){margin-bottom:var(--space-block);max-width:760px}
:where(.eyebrow){color:var(--accent-text);font-family:var(--font-label);font-size:var(--label);text-transform:var(--label-case);letter-spacing:.12em;margin:0 0 .6em}
:where(.lede){font-size:calc(var(--body) * 1.15)}:where(.muted){color:var(--muted)}:where(.sec--dark .muted){color:var(--dark-muted)}
:where(.actions){display:flex;flex-wrap:wrap;gap:12px}
:where(.btn){display:inline-flex;align-items:center;gap:8px;padding:12px 22px;border-radius:var(--radius-sm);text-decoration:none;font-weight:600;border:1px solid transparent}
:where(.btn--primary){background:var(--accent);color:var(--accent-ink)}:where(.btn--ghost){border-color:currentColor;color:inherit}
:where(.link-arrow){color:inherit;font-weight:600}
:where(.grid-2,.grid-3,.grid-4){display:grid;gap:var(--space-block)}:where(.grid-2){grid-template-columns:repeat(2,1fr)}:where(.grid-3){grid-template-columns:repeat(3,1fr)}:where(.grid-4){grid-template-columns:repeat(4,1fr)}
:where(.split){display:grid;grid-template-columns:1fr 1fr;gap:var(--space-block);align-items:center}
:where(.stack)>*+*{margin-top:1em}
:where(.media){border-radius:var(--radius);overflow:hidden;margin:0}:where(.media>img){width:100%;height:100%;object-fit:cover}
:where(.ratio-16x9){aspect-ratio:16/9}:where(.ratio-4x3){aspect-ratio:4/3}:where(.ratio-1x1){aspect-ratio:1}
:where(.card){border-radius:var(--radius);border:var(--card-border);box-shadow:var(--card-shadow);padding:var(--card-pad);background:var(--surface)}
:where(.sec--dark .card){background:var(--dark-surface)}
@media (max-width:860px){:where(.grid-2,.grid-3,.grid-4,.split){grid-template-columns:1fr}}
`;
export const PANEL_CSS = `/* panel sections (code, in the client's theme) */
.skip-link:not(:focus):not(:focus-visible){position:absolute!important;left:-9999px!important;top:auto!important;width:1px!important;height:1px!important;overflow:hidden!important}
.sec--panel,.sec--panel-dark{padding:clamp(8px,1vw,16px) 0;border-top:0;background:none}
.sec--panel>.wrap,.sec--panel-dark>.wrap{border-radius:var(--panel-radius,20px);background:var(--surface);padding:clamp(48px,5.5vw,80px) clamp(20px,3vw,44px) clamp(8px,1vw,16px);overflow:hidden}
.sec--panel.sec--dark>.wrap,.sec--panel-dark>.wrap{background:var(--dark);color:var(--dark-ink)}
.sec--panel.sec--accent>.wrap{background:var(--accent);color:var(--accent-ink)}
.sec--panel.sec--accent :is(h1,h2,h3,h4,p,.lede,.muted,.eyebrow){color:var(--accent-ink)}
.sec--panel.sec--dark :is(h1,h2,h3,h4),.sec--panel-dark :is(h1,h2,h3,h4){color:var(--dark-ink)}
.sec--panel.sec--dark :is(.muted,.lede,p),.sec--panel-dark :is(.muted,.lede,p){color:var(--dark-muted)}
.sec--panel.sec--dark .eyebrow,.sec--panel-dark .eyebrow{color:color-mix(in srgb,var(--accent) 45%,#fff)}
/* line icons draw themselves in as they scroll into view; without scroll timelines they simply show */
@supports (animation-timeline: view()){@media (prefers-reduced-motion:no-preference){svg.ic [pathLength]{stroke-dasharray:1;animation:ic-draw linear both;animation-timeline:view();animation-range:entry 10% cover 30%}@keyframes ic-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}}}
.sec--panel.sec--dark :is(hr,[class*="col"],[class*="cell"]),.sec--panel-dark :is(hr,[class*="col"],[class*="cell"]){border-color:var(--dark-line)}
`;

/* 3D ICONS (12 Dec: the user asked for open-source 3D pictures). Microsoft's Fluent Emoji 3D set (MIT, github.com/microsoft/fluentui-emoji) gives soft 3D
   renders of everyday objects. An agent writes <img data-icon3d="rocket" alt="…">; the build downloads that render once into images/3d/ and points the
   <img> at it, with its size. A name the set does not have is left out and reported. */
export const ICON3D_RULE = `3D ICONS: where the reference shows a soft 3D object or illustration (a feature tile, an empty state, a hero accent), write <img data-icon3d="NAME" alt="what it shows" width="96" height="96"> with a plain object name from Microsoft's Fluent Emoji set (e.g. rocket, light bulb, bar chart, calendar, locked, gear, magnifying glass, bell, chart increasing, file folder, laptop, handshake, sparkles, check mark button). The build fetches the 3D render. Use them sparingly, never as a logo.`;
/** Fetches each named render once (null when the set has no such name). */
export async function fetch3d(names: string[], fetcher: typeof fetch = fetch): Promise<Map<string, DraftFile | null>> {
  const got = new Map<string, DraftFile | null>();
  await Promise.all([...new Set(names.map((n) => n.toLowerCase().trim()))].slice(0, 24).map(async (n) => {
    if (!/^[a-z][a-z0-9 -]{1,40}$/.test(n)) { got.set(n, null); return; }
    const folder = n.charAt(0).toUpperCase() + n.slice(1); const file = n.replace(/[ -]+/g, "_");
    try {
      const r = await fetcher(`https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@latest/assets/${encodeURIComponent(folder)}/3D/${file}_3d.png`, { signal: AbortSignal.timeout(10_000) });
      const buf = r.ok ? Buffer.from(await r.arrayBuffer()) : null;
      got.set(n, buf && buf.length > 500 && buf.length < 600_000 && buf.subarray(1, 4).toString() === "PNG" ? ({ path: `images/3d/${file}.png`, content: buf.toString("base64"), b64: true } as DraftFile) : null);
    } catch { got.set(n, null); }
  }));
  return got;
}
/** Points every <img data-icon3d> at its fetched render and adds the files; one that could not be fetched is left out, never shown broken. */
export function apply3d(files: DraftFile[], got: Map<string, DraftFile | null>): DraftFile[] {
  const used = new Map<string, DraftFile>();
  const out = files.map((f) => (f.b64 || !/\.html$/.test(f.path) ? f : { ...f, content: f.content.replace(/<img\b([^>]*?)\sdata-icon3d="([^"]+)"([^>]*)>/gi, (_all, a: string, n: string, b: string) => {
    const pic = got.get(n.toLowerCase().trim()); if (!pic) return ""; used.set(pic.path, pic);
    const rest = `${a}${b}`.replace(/\ssrc="[^"]*"/i, "").replace(/\s*\/$/, ""); return `<img src="${pic.path}" data-icon3d="${n}"${/\sloading=/.test(rest) ? "" : ' loading="lazy"'}${/\swidth=/.test(rest) ? "" : ' width="96" height="96"'}${rest}>`;
  }) }));
  return [...out.filter((f) => !used.has(f.path)), ...used.values()];
}

/* LIFE BY CODE (14 Dec, Kora: "it feels lifeless"). The life check measured the reference reacting to the mouse on 9 of 16 things and ours on 2, 188 parts
   moving with the scroll against our 33, and 6 headings revealed word by word against none. What code can add safely, it adds, only where the reference
   does the same: word-by-word section headings, a slow drift of photos inside their frames, and hover states on buttons, cards and pictures. */
export type LifeTraits = { split?: boolean; hover?: boolean; scroll?: boolean; scrollHeavy?: boolean; pointer?: boolean };
export function lifeTraits(l: { hoverProbed: number; hoverReacted: number; scrollLinked: number; splitHeadings: number; pointerFollow?: number } | null | undefined): LifeTraits {
  if (!l) return {};
  return { split: l.splitHeadings >= 2, hover: l.hoverProbed >= 4 && l.hoverReacted / l.hoverProbed >= 0.4, scroll: l.scrollLinked >= 20, scrollHeavy: l.scrollLinked >= 60, pointer: (l.pointerFollow ?? 0) >= 6 };
}
export function lifeByCode(html: string, t: LifeTraits): string {
  let out = html;
  // section headings rise word by word (not the hero title: the banner agent owns its entrance)
  // an agent's plain entrance on the heading (data-from, data-reveal) gives way to the reference's word-by-word rise; a deliberate effect (letters, scramble, typing) stays
  if (t.split) out = out.replace(/<h2(\s[^>]*)?>/gi, (tag, a = "") => (/\sdata-(words|letters|scramble|typing)\b/.test(a) ? tag : `<h2 data-words${a.replace(/\sdata-(from|dist|reveal|delay)="[^"]*"/g, "")}>`));
  // a photo drifts slowly inside its own frame while the page scrolls (the frame never moves, so nothing leaves its box)
  if (t.scroll) out = out.replace(/(<(?:figure|div)\s[^>]*class="[^"]*\bmedia\b[^"]*"[^>]*>\s*)<img(?![^>]*data-parallax)/gi, '$1<img data-parallax="0.08"');
  if (t.scroll || t.pointer) out = cardLife(out, t);
  return out;
}
/* 14 Dec (Kora build 5): Kora moves 188 parts with the scroll and 20 follow the mouse; ours moved 17 and 0. When the reference does it, cards and picture
   frames grow into place as they scroll in (scale and opacity only, so the hover lift on translate still works) and the first cards lean toward the mouse.
   Never inside a pinned scene, a carousel, a marquee or tabs, never on an element an agent already animated, never in the hero, at most 30 a page. */
const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
const OWNED = /\sdata-(stack|scene|hscroll|carousel|marquee|pin|tabs|accordion|faq|logo-swap|layerstack|scrub|from|reveal|stagger|parallax|tilt|words|mask|letters|float|drift)\b/;
const isCard = (cls: string) => cls.split(/\s+/).some((c) => /(^|[-_])card(--[\w-]+)?$/.test(c));
const scrubOf = (attrs: string): string => {
  const from = (/\sdata-from="([a-z]+)"/.exec(attrs) ?? [])[1], rev = (/\sdata-reveal="([a-z-]+)"/.exec(attrs) ?? [])[1];
  const d = Math.max(24, Math.min(80, (Number((/\sdata-dist="(\d+)"/.exec(attrs) ?? [])[1]) || 15) * 3));
  const move = from === "left" ? `x -${d} 0` : from === "right" ? `x ${d} 0` : from === "up" ? `y -${d} 0` : from === "down" ? `y ${d} 0` : rev === "scale" ? "scale .9 1" : rev === "fade" ? "" : `y ${d} 0`;
  return [move, "opacity .15 1"].filter(Boolean).join("; ");
};
export function cardLife(html: string, t: LifeTraits): string {
  const stack: boolean[] = []; let n = 0, tilted = 0;
  return html.replace(/<(\/?)([a-z][a-z0-9-]*)\b([^>]*)>/gi, (tag, close: string, name: string, attrs: string) => {
    if (close) { stack.pop(); return tag; }
    const blocked = stack.length > 0 && stack[stack.length - 1];
    const cls = (/\sclass="([^"]*)"/.exec(attrs) ?? [])[1] ?? "";
    let out = tag, mine = false;
    // a reference whose page moves WITH the scroll (Kora: 188 parts): an agent's one-off entrance outside the hero and pinned scenes becomes the same move tied to the scroll
    const ent = !blocked && t.scrollHeavy && n < 30 && /\sdata-(from|reveal|stagger)="/.test(attrs) && !/\sdata-(scrub|parallax|stack|scene|hscroll|carousel|marquee|tabs|words|letters|mask)\b/.test(attrs) ? scrubOf(attrs) : "";
    if (ent) { out = '<' + name + attrs.replace(/\sdata-(from|dist|reveal|delay|stagger|stagger-step)="[^"]*"/g, "").replace(/\s*\/?$/, "") + ' data-scrub="' + ent + '"' + (/\/\s*$/.test(attrs) ? " /" : "") + ">"; n++; mine = true; }
    const card = /^article$/i.test(name) || isCard(cls), frame = /^(figure|div)$/i.test(name) && /(^|\s)media(\s|$)/.test(cls);
    const head = /^(div|header)$/i.test(name) && /(^|\s)sec-head(\s|$)/.test(cls), item = t.scrollHeavy && /^li$/i.test(name) && cls.trim() !== "";
    if (!mine && !blocked && !OWNED.test(attrs) && (card || frame || head || item) && n < 30) {
      const add = [t.scroll ? (head || item ? ' data-scrub="y 36 0; opacity .3 1"' : ' data-scrub="scale .94 1; opacity .55 1"') : "", t.pointer && (card || frame) && tilted < 3 ? ' data-tilt data-tilt-max="5"' : ""].join("");
      if (add) { out = tag.replace(/^<([a-z][a-z0-9-]*)/i, '<$1' + add); n++; mine = true; if (add.includes("data-tilt")) tilted++; }
    }
    const selfClose = VOID.test(name) || /\/\s*$/.test(attrs);
    // the hero, the header, the menu and the footer keep their own entrance
    if (!selfClose) stack.push(blocked || mine || OWNED.test(attrs) || /\b(sec--banner|[\w-]*-hero|hdr|site-header)\b/.test(cls) || /^(nav|header|footer)$/i.test(name));
    return out;
  });
}
export const LIFE_CSS = `/* life by code: hover states and photo drift (14 Dec) */
.media:has(>img[data-parallax]){overflow:hidden}.media>img[data-parallax]{scale:1.12}
@media (hover:hover) and (prefers-reduced-motion:no-preference){
.btn,a.btn,button.btn,[class*=__btn]{transition:background-color .3s ease,color .3s ease,box-shadow .3s ease,translate .3s ease}
.btn:hover,a.btn:hover,[class*=__btn]:hover{translate:0 -2px;box-shadow:0 8px 20px -10px rgba(0,0,0,.35)}
.btn .arrow,.btn svg:last-child,[class*=__btn] svg:last-child{transition:translate .3s ease}.btn:hover .arrow,.btn:hover svg:last-child,[class*=__btn]:hover svg:last-child{translate:3px 0}
article,[class*=card]:not([class*=card__]):not([class*=card-]),[class*=Card]{transition:translate .35s ease,box-shadow .35s ease}
article:hover,[class*=card]:not([class*=card__]):not([class*=card-]):hover{translate:0 -4px;box-shadow:0 18px 40px -24px rgba(0,0,0,.35)}
article .media img,[class*=card] .media img,a .media img{transition:scale .6s cubic-bezier(.2,.7,.2,1)}
article:hover .media img,[class*=card]:hover .media img,a:hover .media img{scale:1.05}
article:hover .media img[data-parallax],[class*=card]:hover .media img[data-parallax]{scale:1.16}
.site-nav a,nav a{transition:color .25s ease,opacity .25s ease,translate .25s ease}nav a:hover{opacity:.7;translate:0 -1px}
}`;
