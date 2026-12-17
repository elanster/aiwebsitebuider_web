/* BLOCK WORDS (15 Dec, "code builds, AI only for the main thinking"). Code has already chosen every section's block and measured its look
   (blocks.ts); this asks ONE AI call for all the words of the whole site, as JSON, and checks the answer by code: missing blocks get a safe
   fallback from the brief, square-bracket placeholders and invented-looking figures are removed, lengths are capped. */
import type { BpSection } from "./refblueprint";
import { chooseBlock, wordsNeed, blockSection, type Block, type BlockContent, type BlockParams, type Item, type Photo } from "./blocks";
import { slotKindOf, type SlotKind } from "./teamplan";

export type PlannedBlock = { key: string; page: string; params: BlockParams; role: string };

/** Every reference section becomes one planned block, chosen by code (no AI). */
export function planBlocks(sections: BpSection[], page = "index", keys?: string[], kinds?: (SlotKind | undefined)[]): PlannedBlock[] {
  return sections.map((s, i) => {
    const role = s.heading?.text ?? "";
    const params = chooseBlock(s, i, kinds?.[i] ?? slotKindOf(role));
    return { key: keys?.[i] ?? `${page}-${i + 1}`, page, params, role };
  });
}

/** The one words request: the brief, then each block's key, job and exact list of fields. Small enough for one call per site. */
export function wordsPrompt(blocks: PlannedBlock[], brief: string, missing = ""): { system: string; user: string } {
  const system = `You write all the words of a website in one answer. Code has already built every section; you only fill its text fields.
Rules: use only facts from the brief. Never invent names, people, numbers, prices, awards, years or quotes; where the brief is silent, write true general sentences or "prices on request".
Never write square brackets or placeholders. Keep the client's voice: plain, confident, specific to the business. Headings short; an "accent" must be words copied from that heading.
Reply with ONLY JSON: {"<block key>": {"eyebrow":..., "heading":..., "accent":..., "lede":..., "items":[{"title":..., "text":..., "points":[...], "tag":..., "meta":..., "icon":...}], "actions":[{"label":..., "href":...}], "note":...}, ...}. Leave out fields a block does not list. Links: index.html, about.html, services.html, contact.html.`;
  const user = `BRIEF:\n${brief.trim()}\n${missing ? `\nSTILL MISSING (never invent these): ${missing}\n` : ""}
BLOCKS (key — what the section does in the reference — fields to write):
${blocks.map((b) => `${b.key} — ${b.params.kind}${b.role ? ` (the reference section about: "${b.role.slice(0, 70)}")` : ""} — ${wordsNeed(b.params)}`).join("\n")}`;
  return { system, user };
}

const clean = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "");
const FAKE_FIGURE = /\b\d{2,}(\.\d+)?\s?(%|\+|k\b|clients|customers|members|years|projects)/i;

/** Read the words answer; any block it misses or garbles gets a fallback from its role and the business name, never a placeholder. */
export function readWords(text: string, blocks: PlannedBlock[], fallback: { name: string; services: string[] }): Record<string, BlockContent> {
  let raw: Record<string, Record<string, unknown>> = {};
  try { const j = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1); raw = JSON.parse(j); } catch { raw = {}; }
  const out: Record<string, BlockContent> = {};
  for (const b of blocks) {
    const r = raw[b.key] ?? {};
    const items: Item[] = Array.isArray(r.items) ? (r.items as Record<string, unknown>[]).map((x) => ({
      title: clean(x.title, 160), text: clean(x.text, 320) || undefined, tag: clean(x.tag, 40) || undefined, meta: clean(x.meta, 60) || undefined, icon: clean(x.icon, 30) || undefined,
      points: Array.isArray(x.points) ? (x.points as unknown[]).map((p) => clean(p, 90)).filter(Boolean).slice(0, 6) : undefined, href: clean(x.href, 80) || undefined,
    })).filter((x) => x.title && !FAKE_FIGURE.test(x.title + " " + (x.text ?? ""))) : [];
    const heading = clean(r.heading, 140);
    const c: BlockContent = {
      eyebrow: clean(r.eyebrow, 40) || undefined, heading: heading || (b.params.kind === "hero" ? fallback.name : ""), accent: clean(r.accent, 60) || undefined,
      lede: clean(r.lede, 360) || undefined, note: clean(r.note, 200) || undefined, items,
      actions: Array.isArray(r.actions) ? (r.actions as Record<string, unknown>[]).map((a) => ({ label: clean(a.label, 30), href: clean(a.href, 80) || "contact.html" })).filter((a) => a.label).slice(0, 2) : undefined,
    };
    // a block that needs items and got none falls back to the client's own service names (true, from the brief)
    if (!c.items?.length && ["cards", "steps", "rows", "stack", "strip"].includes(b.params.kind)) c.items = fallback.services.slice(0, Math.max(2, b.params.count)).map((t) => ({ title: t }));
    if (b.params.kind === "hero" && !c.actions?.length) c.actions = [{ label: "Get in touch", href: "contact.html" }];
    out[b.key] = c;
  }
  return out;
}

/** The finished sections of a page: blocks with their words and photos, dropping a block the words call could not fill honestly (e.g. stats without figures). */
export function blocksHtml(blocks: PlannedBlock[], words: Record<string, BlockContent>, photosFor: (b: PlannedBlock) => Photo[]): string {
  return blocks.map((b): Block => ({ key: b.key, params: b.params, content: words[b.key] ?? { heading: "" }, photos: photosFor(b) }))
    .filter((b) => !(["stats", "logos", "quotes"].includes(b.params.kind) && !(b.content.items?.length)))
    .map(blockSection).join("\n");
}

/** How many photos each block wants (the photo search asks for exactly these). */
export function photoNeeds(b: PlannedBlock): number {
  const p = b.params;
  switch (p.kind) {
    case "hero": return p.hero === "type" ? 0 : 1;
    case "split": case "band": return 1;
    case "rows": case "stack": return p.count;
    case "cards": return p.photo ? p.count : 0;
    case "quotes": return p.bgPhoto ? 1 : 0;
    default: return 0;
  }
}

/** What an inner-page section is, from the planner's line about it (no reference section to measure on an inner page). */
export function innerKind(text: string): BlockParams["kind"] {
  if (/\b(contact|get in touch|enquir\w*|book (a|your)|send us|message us|form)\b/i.test(text)) return "form";
  const k = slotKindOf(text);
  switch (k) {
    case "pricing": return "pricing"; case "faq": return "faq"; case "quotes": return "quotes"; case "steps": case "timeline": return "steps";
    case "story": case "dashboard": return "split"; case "card-grid": case "posts": case "trust": return "cards"; case "stats": return "stats"; case "logos": return "logos"; case "statement": return "band";
    default: return /\b(team|coaches|trainers|staff|people|services|classes|programmes|programs|offer\w*)\b/i.test(text) ? "cards" : "split";
  }
}

/** An inner page as blocks: its head is a centred title over a dark photo; every other section takes the look the home page measured for the same kind
    of block, so the whole site keeps one design language (15 Dec: inner pages were still written by agents). */
export function innerBlocks(page: { stem: string; sections: { index: number; text: string }[] }, home: PlannedBlock[], o: { dark: boolean; headPx?: number }): PlannedBlock[] {
  const like = (k: BlockParams["kind"]) => home.find((b) => b.params.kind === k)?.params;
  return page.sections.map((s, i): PlannedBlock => {
    const key = i === 0 ? `${page.stem}-banner` : `${page.stem}-${s.index}`;
    if (i === 0) return { key, page: page.stem, role: s.text, params: { kind: "hero", hero: "full", dark: true, align: "center", cols: 1, count: 0, minH: 560, headPx: o.headPx ? Math.round(o.headPx * 0.8) : undefined } };
    const kind = innerKind(s.text); const base = like(kind) ?? like(kind === "split" ? "rows" : "cards");
    const count = kind === "pricing" ? (base?.count ?? 3) : kind === "faq" ? 6 : kind === "form" ? 3 : kind === "split" ? 3 : base?.count ?? 3;
    const params: BlockParams = { ...(base ?? { dark: o.dark, align: "left", cols: 3 }), kind, count, dark: base?.dark ?? o.dark, side: i % 2 ? "left" : "right", ribbon: false, bgPhoto: false, carousel: false,
      cols: kind === "cards" || kind === "steps" || kind === "pricing" ? Math.max(2, Math.min(4, base?.cols ?? 3)) : base?.cols ?? 2 } as BlockParams;
    if (kind === "cards") Object.assign(params, { photo: base?.photo ?? false, count: Math.min(6, Math.max(3, base?.count ?? 3)) });
    return { key, page: page.stem, role: s.text, params };
  });
}
