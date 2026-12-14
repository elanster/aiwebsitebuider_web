import type { Scan } from "./refscan";
import type { MotionSummary } from "./motiondiff";
import { readCardLine, type CardStyle } from "./refcards";
import { readVectorLine, type VectorStyle } from "./refvectors";

/* The design study agent's output (MULTI-AGENT-FLOW §3, agent 0): the reference's design as structured JSON instead of a page of prose, so
   every specialist agent gets the part it needs (the banner agent the banner, the components agent the card style, the motion agent the
   timing) and the checker can compare against fixed numbers. It is built BY CODE from what the real browser already measured (refscan.ts,
   refframe.ts, refcomponents.ts, motiondiff.ts): no AI call, no cost, and nothing guessed. What was not measured is listed in notObserved and
   stays out of the brief, so no agent treats a guess as the reference's design. Only structure and numbers: never the reference's words. */

export type SectionKind = "banner" | "card-grid" | "split" | "gallery" | "showcase" | "statement" | "cta" | "footer" | "content";
export type BannerType = "glow" | "lines" | "dust" | "video" | "canvas" | "photo" | "product-screen" | "type";
export type DesignBrief = {
  page: { heightPx: number; sections: number; darkSections: number; panels: number; stickyHeader: boolean };
  fonts: { heading?: { family: string; sizePx: number; weight: string; tracking: string }; body?: { family: string; sizePx: number }; label?: { family: string; sizePx: number; uppercase: boolean }; cardHeadingPx?: number };
  sections: { index: number; kind: SectionKind; ground: "light" | "dark"; bg: string; heightPx: number; cols: number; images: number; videos: number; canvases: number; svgs: number; sticky: boolean }[];
  banner: { type: BannerType; ground: "light" | "dark"; heightPx: number; why: string };
  frame: { rails?: { leftPx: number; rightPx: number; widthPx: number }; hairlines: boolean; pattern?: string; ticks: boolean; diamonds: boolean };
  /** the reference's card look and hover, measured (refcards.ts); absent when no cards were found */
  cards?: CardStyle;
  /** the reference's icon and illustration style, inspected (refvectors.ts); the build draws its own vectors this way */
  vectors?: VectorStyle;
  components: string[];
  motion: { amount: "none" | "light" | "rich"; entranceMs?: number; distancePx?: number; kinds: string[]; preloader: boolean };
  notObserved: string[];
};

const px = (s?: string) => Math.round(parseFloat(s ?? "") || 0);
const COMPONENT_IDS = ["dust", "lines", "glow", "bigtitle", "accordion", "marquee", "scrollwords", "poly", "layerstack", "isocube", "pixels"];

type Block = Scan["blocks"][number];
/** What a measured band of the page most likely is, from its shape alone (columns, media, headings, buttons). */
export function sectionKind(b: Block, i: number, n: number): SectionKind {
  if (i === 0) return "banner";
  if (i === n - 1 && n > 2 && b.headings <= 2) return "footer";
  if (b.videos > 0 || b.canvases > 0) return "showcase";
  if (b.images >= 3 && b.cols >= 2) return "gallery";
  if (b.cols >= 3) return "card-grid";
  if (b.cols === 2) return "split";
  if (b.headings <= 1 && b.buttons >= 1 && i >= n - 3) return "cta";
  if (b.headings <= 1 && b.images === 0) return "statement";
  return "content";
}

/** Builds the brief from the scan, the facts text the scan wrote (frame lines and components are listed there), and the motion record. */
/** Entrance kinds read back from the study's "MEASURED ENTRANCE MOTION" lines (refmotion.ts entranceLines), weighted by element count. */
export function entranceKinds(facts: string): [string, { n: number; dist: number; ms: number }][] {
  const SIDE: Record<string, string> = { "slides in from the left": "left", "slides in from the right": "right", "rises up from below": "down", "drops in from above": "up", "scales in": "scale", "fades in": "fade" };
  const by = new Map<string, { n: number; dist: number[]; ms: number[] }>();
  for (const m of facts.matchAll(/^- .+? \((\d+) elements?\) (slides in from the left|slides in from the right|rises up from below|drops in from above|scales in|fades in)(?: by (\d+)px)?[^:\n]*?(?:, about (\d+)ms)?: use /gm)) {
    const k = SIDE[m[2]]; const e = by.get(k) ?? { n: 0, dist: [], ms: [] }; const n = Number(m[1]);
    e.n += n; if (m[3]) e.dist.push(Number(m[3])); if (m[4]) e.ms.push(Number(m[4])); by.set(k, e);
  }
  const mid = (xs: number[]) => xs.length ? xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)] : 0;
  return [...by.entries()].map(([k, e]) => [k, { n: e.n, dist: mid(e.dist), ms: mid(e.ms) }]);
}

/** The element-weighted mean of one measure, over the kinds where it was measured (a fade has no distance; some rows have no time). */
const wavg = <K extends string>(ks: [string, { n: number; dist: number; ms: number }][], f: "ms" | "dist", key: K): Partial<Record<K, number>> => {
  const got = ks.filter(([, k]) => k[f] > 0); const n = got.reduce((a, [, k]) => a + k.n, 0);
  return n ? { [key]: Math.round(got.reduce((a, [, k]) => a + k[f] * k.n, 0) / n) } as Partial<Record<K, number>> : {};
};

export function designBrief(scan: Scan | undefined, facts = "", motion?: MotionSummary | null, o: { preloader?: boolean } = {}): DesignBrief {
  const notObserved: string[] = [];
  const blocks = scan?.blocks ?? []; if (!scan) notObserved.push("the reference page could not be measured (no browser or the page did not load)");
  const sections = blocks.map((b, i) => ({ index: i, kind: sectionKind(b, i, blocks.length), ground: (b.dark ? "dark" : "light") as "dark" | "light", bg: b.bg, heightPx: b.h, cols: b.cols, images: b.images, videos: b.videos, canvases: b.canvases, svgs: b.svgs, sticky: b.sticky > 0 }));

  // fonts: the heading from the h1, the body from the longest texts, the label from a mono or mostly-uppercase small style
  const fams = scan?.families ?? [];
  const label = fams.find((f) => /mono|code|courier|consolas/i.test(f.family) || (f.count > 3 && f.upper / f.count > 0.6));
  const fonts: DesignBrief["fonts"] = {
    ...(scan?.h1 ? { heading: { family: scan.h1.family, sizePx: px(scan.h1.size), weight: scan.h1.weight, tracking: scan.h1.tracking } } : {}),
    ...(scan?.body ? { body: { family: scan.body.family, sizePx: px(scan.body.size) } } : {}),
    ...(label ? { label: { family: label.family, sizePx: px(label.size), uppercase: label.upper / Math.max(1, label.count) > 0.6 } } : {}),
    ...(scan?.h3 ? { cardHeadingPx: Math.round(scan.h3) } : {}),
  };
  if (scan && !scan.h1) notObserved.push("main heading style");

  // frame lines and ready components, from the lines refframe.ts and refcomponents.ts wrote into the facts
  const rails = /vertical rails: the content column has a (\d+)px line on its left and right edge \((\d+)px and (\d+)px on a 1440px screen/.exec(facts);
  const pattern = /- a repeating (\w+) background of about (\d+)px/.exec(facts);
  const frame: DesignBrief["frame"] = {
    ...(rails ? { rails: { widthPx: +rails[1], leftPx: +rails[2], rightPx: +rails[3] } } : {}),
    hairlines: /- horizontal hairlines:/.test(facts), ...(pattern ? { pattern: `${pattern[1]} ${pattern[2]}px` } : {}),
    ticks: /- small tick marks/.test(facts), diamonds: /- \d+ small diamond markers/.test(facts),
  };
  const compBlock = facts.split("COMPONENTS SEEN ON THE REFERENCE")[1] ?? "";
  const components = [...new Set([...compBlock.matchAll(/^- (\w+): the reference has/gm)].map((m) => m[1]).filter((id) => COMPONENT_IDS.includes(id)))];

  // the banner: a ready component first (what refcomponents saw drawn), then what the first band holds
  const first = blocks[0];
  const banner: DesignBrief["banner"] = !first ? { type: "type", ground: "light", heightPx: 0, why: "not observed" }
    : components.includes("glow") ? { type: "glow", ground: first.dark ? "dark" : "light", heightPx: first.h, why: /leans toward the mouse/.test(facts) ? "a soft glow field that follows the mouse was seen" : "a soft glow field was seen (following the mouse not observed)" }
    : components.includes("lines") ? { type: "lines", ground: first.dark ? "dark" : "light", heightPx: first.h, why: "flowing drawn lines were seen" }
    : components.includes("dust") ? { type: "dust", ground: first.dark ? "dark" : "light", heightPx: first.h, why: "a particle field was seen" }
    : first.videos > 0 ? { type: "video", ground: first.dark ? "dark" : "light", heightPx: first.h, why: "the first band plays a video" }
    : first.canvases > 0 ? { type: "canvas", ground: first.dark ? "dark" : "light", heightPx: first.h, why: "the first band draws on a canvas" }
    : first.images > 0 && first.cols <= 1 ? { type: "photo", ground: first.dark ? "dark" : "light", heightPx: first.h, why: "the first band is carried by a picture" }
    : (first.images > 0 || first.svgs >= 6) ? { type: "product-screen", ground: first.dark ? "dark" : "light", heightPx: first.h, why: "the first band shows a product screen or picture beside the text" }
    : { type: "type", ground: first.dark ? "dark" : "light", heightPx: first.h, why: "the first band is carried by its type" };

  // motion: the measured entrance length and distance (weighted by how many elements moved that way)
  let kinds = Object.entries(motion?.byKind ?? {}).filter((e): e is [string, { n: number; dist: number; ms: number }] => !!e[1] && e[1].n > 0);
  // the scroll-motion pass can come back empty on a busy page; the study's own entrance lines (refmotion.ts entranceLines) measured the same thing
  if (!kinds.length) kinds = entranceKinds(facts);
  const n = kinds.reduce((a, [, k]) => a + k.n, 0);
  const moving = (scan?.styled ?? 0) + (scan?.anim ?? 0);
  const mo: DesignBrief["motion"] = {
    amount: !scan ? "none" : moving >= 60 || n >= 20 ? "rich" : moving > 0 || n > 0 ? "light" : "none",
    ...wavg(kinds, "ms", "entranceMs"), ...wavg(kinds, "dist", "distancePx"),
    kinds: kinds.sort((a, b) => b[1].n - a[1].n).map(([k]) => k), preloader: !!o.preloader,
  };
  if (!motion) notObserved.push("scroll motion timing");
  const vectors = readVectorLine(facts);
  const cards = readCardLine(facts); if (scan && !cards) notObserved.push("card style");

  return {
    page: { heightPx: scan?.height ?? 0, sections: blocks.length, darkSections: blocks.filter((b) => b.dark).length, panels: scan?.panels ?? 0, stickyHeader: (scan?.fixed ?? 0) + (scan?.sticky ?? 0) > 0 },
    fonts, sections, banner, frame, ...(cards ? { cards } : {}), ...(vectors ? { vectors } : {}), components, motion: mo, notObserved,
  };
}

/** The part of the brief each agent is given (small context per agent: MULTI-AGENT-FLOW §8 cost rules). */
export function briefFor(b: DesignBrief, agent: "plan" | "layout" | "banner" | "components" | "motion"): string {
  const pick = agent === "banner" ? { banner: b.banner, frame: b.frame, fonts: b.fonts, vectors: b.vectors, components: b.components.filter((c) => ["glow", "lines", "dust", "isocube", "poly"].includes(c)) }
    : agent === "components" ? { fonts: b.fonts, panels: b.page.panels, cards: b.cards, vectors: b.vectors, sections: b.sections.filter((s) => s.kind !== "banner" && s.kind !== "footer").map((s) => ({ kind: s.kind, cols: s.cols, ground: s.ground, images: s.images })), components: b.components }
    : agent === "motion" ? { motion: b.motion, banner: b.banner.type, cardHover: b.cards?.hover, components: b.components }
    : agent === "layout" ? { page: b.page, sections: b.sections.map((s) => ({ kind: s.kind, ground: s.ground, cols: s.cols, heightPx: s.heightPx })), frame: b.frame, fonts: b.fonts }
    : b;
  return `DESIGN BRIEF (measured on the reference's live page by a browser; structure and numbers only, never the reference's content; anything missing was not observed)\n${JSON.stringify(pick)}`;
}

/** The real ground of a drawn banner, read from the reference's first screenshot (gap 3 of the 11 Dec Sola run: Sola's hero is a dark navy shader on a
    page whose CSS ground is off-white, so the scan said "light" and the build put grey text on a pale glow). Mean brightness of the banner's band, inset from
    the edges; null when the picture cannot be read. */
export async function shotGround(b64: string, heightPx: number, pageWidth = 1440): Promise<"dark" | "light" | null> {
  try {
    const sharp = (await import("sharp")).default; const img = sharp(Buffer.from(b64, "base64")); const m = await img.metadata();
    if (!m.width || !m.height) return null;
    const k = m.width / pageWidth; const top = Math.round(Math.min(m.height - 2, 80 * k)); const h = Math.max(1, Math.min(m.height - top, Math.round((heightPx - 120) * k)));
    const left = Math.round(m.width * 0.08); const st = await img.extract({ left, top, width: Math.max(1, m.width - 2 * left), height: h }).stats();
    const [r, g, b] = st.channels.map((c) => c.mean / 255); const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luma < 0.4 ? "dark" : luma > 0.6 ? "light" : null;
  } catch { return null; }
}
