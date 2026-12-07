import { z } from "zod";
import { allRefs, type Ref } from "./framerrefs";
import { isLauncher } from "./botwall";
import { loadProfiles, type DesignProfile } from "./refprofile";

/* DESIGN TASTE MATCHING. The customer answers a few visual questions; this file turns the answers into a taste profile and ranks the REAL references of the library
   (allRefs: Framer, Webflow, church and custom listings) against it. No AI and no invented numbers: every point comes from a documented rule below, and every point
   is shown to the customer as a reason ("listed under Health & Fitness", "its description says dark"). A question the customer skips adds no criterion, so it can
   neither help nor hurt a reference. The library holds listing facts (name, category, tags, the listing's own description, a live address), not analysed designs, so
   the style, colour and layout rules read the listing text: the result says so (basis), and a thin listing text simply earns fewer points. */

export const tasteSchema = z.object({
  kind: z.string().trim().max(80).default(""),            // what the site is for (the form's own wording: "Gym", "SaaS", "Restaurant"…)
  styles: z.array(z.string().max(40)).max(8).default([]),   // Minimal, Premium, Dark cinematic…
  layout: z.string().max(40).default(""),
  color: z.string().max(40).default(""),
  type: z.string().max(40).default(""),
  motion: z.string().max(40).default(""),
  visuals: z.array(z.string().max(40)).max(6).default([]),
  avoid: z.array(z.string().max(60)).max(10).default([]),
});
export type TasteProfile = z.infer<typeof tasteSchema>;

/** The library group (framerrefs GROUPS) each kind of site belongs to. The first group listed is the closest. Free wording is read by keyword. */
const KIND_GROUPS: [RegExp, string[]][] = [
  [/gym|fitness|yoga|pilates|wellness|health|clinic|dental|doctor|spa|salon|medical|therapy|physio|sport|trainer|workout/i, ["health"]],
  [/restaurant|cafe|café|coffee|bakery|food|bar\b|menu|catering/i, ["restaurant"]],
  [/church|ministry|mosque|temple|fellowship/i, ["church"]],
  [/school|college|course|academy|education|tutor|coaching|learn/i, ["education"]],
  [/real estate|property|realty|apartment|rental/i, ["real-estate"]],
  [/hotel|travel|tour|resort|trip|stay/i, ["travel"]],
  [/event|music|concert|festival|band|dj\b/i, ["events"]],
  [/finance|fintech|bank|invest|insurance|accounting|bookkeeping/i, ["finance", "saas"]],
  [/e-?commerce|shop|store|retail|product|fashion|boutique/i, ["ecommerce"]],
  [/portfolio|photograph|designer|freelance|resume|personal/i, ["portfolio", "personal", "creative"]],
  [/agency|studio|marketing|branding/i, ["agency", "creative"]],
  [/saas|software|app\b|platform|ai\b|startup|technology|tech\b/i, ["saas", "ai", "landing-page"]],
  [/blog|magazine|news|publish/i, ["publishing"]],
  [/business|consult|company|service|law|legal/i, ["business"]],
];
export const groupsFor = (kind: string): string[] => { for (const [re, g] of KIND_GROUPS) if (re.test(kind)) return [...g]; return []; };   // the first rule that fits wins, so "fitness studio" is health, not agency

/** Words a listing's text can say for each answer. The same words are shown to the customer as the reason when one is found. */
const WORDS: Record<string, string[]> = {
  "Minimal": ["minimal", "clean", "simple", "whitespace", "airy"], "Premium": ["premium", "elegant", "luxury", "luxurious", "refined", "sophisticated"],
  "Dark cinematic": ["dark", "cinematic", "moody", "dramatic", "glow", "noir"], "Editorial": ["editorial", "magazine", "serif", "typographic"],
  "Bold creative": ["bold", "vibrant", "playful", "expressive", "colorful", "colourful", "creative"], "Futuristic": ["futuristic", "3d", "neon", "gradient", "tech", "ai-powered"],
  "Friendly and modern": ["friendly", "modern", "warm", "soft", "approachable"],
  "Light and neutral": ["light", "neutral", "white", "clean"], "Dark and moody": ["dark", "moody", "black"], "Soft pastel": ["pastel", "soft"], "Bold and vibrant": ["vibrant", "bold", "colorful", "colourful"],
  "Earthy and natural": ["earthy", "natural", "organic", "warm"], "Monochrome": ["monochrome", "black and white", "grayscale"],
  "Centered": ["centered", "centred"], "Split layout": ["split"], "Asymmetric": ["asymmetric", "asymmetrical"], "Grid-based": ["grid"], "Bento-style": ["bento"],
  "Modern and clean": ["modern", "clean"], "Elegant and refined": ["elegant", "serif", "refined"], "Bold and expressive": ["bold", "expressive", "display"], "Minimal and simple": ["minimal", "simple"],
  "Subtle transitions": ["subtle", "smooth"], "Smooth scroll animations": ["smooth", "scroll", "animated"], "Interactive animations": ["interactive", "animated", "animation"], "3D and cinematic motion": ["3d", "cinematic", "motion"],
  "Real photography": ["photo", "photography", "photographic"], "3D renders": ["3d", "render"], "Abstract graphics": ["abstract", "gradient", "graphic"], "Illustrations": ["illustration", "illustrated"], "Product screenshots": ["dashboard", "product", "app"],
};
// More answers to choose from (same rule: the listing text must contain one of these words to earn the points)
Object.assign(WORDS, {
  "Brutalist": ["brutalist", "brutalism", "raw"], "Glassmorphism": ["glass", "glassmorphism", "frosted", "blur"], "Retro": ["retro", "vintage", "nostalgic"],
  "Luxury": ["luxury", "luxurious", "high-end", "exclusive"], "Organic": ["organic", "natural", "hand-drawn"], "Corporate": ["corporate", "professional", "enterprise", "trusted"],
  "Black and gold": ["gold", "black", "luxury"], "Navy and white": ["navy", "blue", "corporate"], "Green and fresh": ["green", "fresh", "nature"], "Warm sunset": ["warm", "orange", "sunset"], "Pastel neon": ["neon", "gradient"],
  "Full-screen hero": ["hero", "full-screen", "fullscreen"], "Magazine": ["magazine", "editorial"], "Long scroll story": ["storytelling", "scroll", "story"],
});

export type Example = { slug: string; name: string; thumb: string };
/** Real pictures for the answer tiles: for every answer, up to three library references (their own listing thumbnails) whose listing text uses that answer's words.
    References of the customer's kind of site come first; a reference is not repeated across answers while another one is free. Deterministic, no AI. */
const exCache = new Map<string, Record<string, Example[]>>();
export function examplesFor(kind: string, refs?: Ref[], per = 3): Record<string, Example[]> {
  const key = `${kind.trim().toLowerCase()}|${per}`; if (!refs) { const hit = exCache.get(key); if (hit) return hit; }   // the library does not change while the server runs, so the answer is kept
  const out0 = examplesCompute(kind, refs ?? allRefs(), per); if (!refs) exCache.set(key, out0); return out0;
}
function examplesCompute(kind: string, refs: Ref[], per: number): Record<string, Example[]> {
  const groups = groupsFor(kind); const pool = refs.filter((r) => r.thumb && /^https:\/\//.test(r.thumb)); const used = new Set<string>(); const out: Record<string, Example[]> = {}; const texts = new Map(pool.map((r) => [r.slug, norm(`${r.name} ${r.tags.join(" ")} ${r.description}`)]));
  for (const answer of Object.keys(WORDS)) {
    const scored = pool.map((r) => { const text = texts.get(r.slug)!; return { r, n: found(text, answer).length, g: groups.some((x) => r.categories.includes(x)) ? 1 : 0 }; }).filter((x) => x.n > 0)
      .sort((a, b) => b.g - a.g || b.n - a.n || b.r.description.length - a.r.description.length || a.r.name.localeCompare(b.r.name));
    const fresh = scored.filter((x) => !used.has(x.r.slug)); const pick = [...fresh, ...scored.filter((x) => used.has(x.r.slug))].slice(0, per);
    for (const x of pick) used.add(x.r.slug);
    out[answer] = pick.map((x) => ({ slug: x.r.slug, name: x.r.name, thumb: x.r.thumb! }));
  }
  return out;
}

/** What the customer wants to avoid, and the listing words that would mean the reference does the opposite. */
const AVOID_WORDS: Record<string, string[]> = {
  "Excessive gradients": ["gradient"], "Too many cards": ["cards"], "Clutter": ["busy", "cluttered", "dense"], "Generic layouts": ["generic"], "Excessive animations": ["animated", "animation", "motion"], "Stock-looking images": ["stock"],
};

export type Criterion = { id: string; label: string; max: number; got: number; hits: string[] };
export type Match = { slug: string; name: string; creator: string | null; url: string; preview?: string; categories: string[]; categoryLabels: string[]; description: string; points: number; outOf: number; reasons: string[]; purposeMatch: boolean; /** the answers were checked against its measured design, not only its listing text */ measured: boolean; /** short labels of its measured design */ tags: string[]; /** the build can open its live demo (not a marketplace launcher behind a security check) */ seeable: boolean; criteria: Criterion[] };
export type TasteResult = { profile: TasteProfile; groups: string[]; matches: Match[]; noGoodMatch: boolean; message: string; basis: string; rules: string[] };

/** The rules, in words, for the customer and for the tests. */
export const RULES = [
  "Purpose, 40 points: the reference is listed in a library group for your kind of site (the full 40), or its listing text names your kind of site (20).",
  "Visual style, up to 30 points: 10 for each chosen style the measured design shows (or, for a reference not measured yet, whose words appear in its listing text).",
  "Colour mood 10, layout 10, typography 5, motion 5, visuals 5: the full points when the reference's live page MEASURES what you asked for (its ground and accent colours, heading font, hero, sections, pictures and motion, read in a real browser); a reference not measured yet is judged by its listing text.",
  "What to avoid: minus 3 for each thing you want to avoid that the listing text describes (at most minus 9).",
  "A question you skip adds no points and no maximum, so skipping never lowers a score.",
  "The AI must SEE the reference to build from it: a reference whose live demo opens is placed before one whose address is a marketplace launcher behind a security check (the build would only see its cover picture).",
];

const norm = (s: string) => s.toLowerCase();
const has = (text: string, w: string) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(text);
const found = (text: string, answer: string) => (WORDS[answer] ?? []).filter((w) => has(text, w));

/* MEASURED RULES: what each answer means on a real page, read from the reference's design profile (refprofile.ts). Each rule returns what was measured
   (shown to the customer as the reason) or null. An answer without a measured rule falls back to the listing words above. */
const warmHue = (h: number) => h < 55 || h >= 330;
const elegant = (d: DesignProfile) => d.serifHead || d.headContrast >= 2.2;
const faceText = (d: DesignProfile) => `${d.headFont || "its heading font"} headings (${d.serifHead ? "a serif face" : d.headContrast >= 2.2 ? "a high-contrast display face" : "a sans face"})`;
const earthy = (d: DesignProfile): string | null => {
  if (!d.dark && warmHue(d.bgHue) && d.bgSat >= 0.05 && d.bgSat <= 0.55 && d.bgLight >= 0.6) return "a warm, natural ground colour";
  if (d.accent && d.accentSat >= 0.2 && d.accentSat <= 0.8 && ((d.accentHue >= 10 && d.accentHue <= 50 && d.accentLight < 0.6) || (d.accentHue >= 60 && d.accentHue <= 120 && d.accentSat < 0.55))) return `an earthy accent colour ${d.accent}`;
  return null;
};
export const MEASURED: Record<string, (d: DesignProfile) => string | null> = {
  "Minimal": (d) => !d.dark && d.gradients <= 1 && d.bgSat < 0.12 && (!d.accent || d.accentSat < 0.6) ? "a plain light page without gradients" : null,
  "Premium": (d) => elegant(d) && (d.dark || d.bgSat < 0.25) ? `${faceText(d)} on a quiet ground` : null,
  "Luxury": (d) => elegant(d) && (d.dark || d.bgSat < 0.25) ? `${faceText(d)} on a quiet ground` : null,
  "Dark cinematic": (d) => d.dark && (d.photos >= 3 || d.canvas > 0) ? `a dark page (${Math.round(d.darkShare * 100)}% dark) with large pictures` : null,
  "Editorial": (d) => elegant(d) ? faceText(d) : null,
  "Bold creative": (d) => d.accentSat >= 0.65 || d.h1px >= 80 ? (d.h1px >= 80 ? `a ${d.h1px}px headline` : `a strong accent ${d.accent}`) : null,
  "Futuristic": (d) => d.dark && (d.gradients >= 2 || d.canvas > 0 || d.blur > 0) ? "a dark page with glows, glass or drawn art" : null,
  "Friendly and modern": (d) => !d.dark && !elegant(d) && d.accentSat >= 0.35 ? `a light page, ${faceText(d)} and a ${d.accent} accent` : null,
  "Corporate": (d) => !d.dark && !elegant(d) && d.accentHue >= 190 && d.accentHue <= 250 && d.accentSat >= 0.3 ? `a light page with a blue accent ${d.accent}` : null,
  "Organic": (d) => earthy(d),
  "Glassmorphism": (d) => d.blur >= 2 ? `${d.blur} frosted-glass panels` : null,
  "Light and neutral": (d) => !d.dark && d.bgSat < 0.12 ? "a light, neutral ground" : null,
  "Dark and moody": (d) => d.dark ? `a dark ground (${Math.round(d.darkShare * 100)}% of the page)` : null,
  "Soft pastel": (d) => !d.dark && d.bgSat >= 0.15 && d.bgLight >= 0.85 ? "soft tinted grounds" : null,
  "Bold and vibrant": (d) => d.accentSat >= 0.65 && d.accentLight >= 0.3 && d.accentLight <= 0.7 ? `a vivid accent ${d.accent}` : null,
  "Earthy and natural": (d) => earthy(d),
  "Monochrome": (d) => d.bgSat < 0.08 && (!d.accent || d.accentSat < 0.15) ? "black, white and grey only" : null,
  "Black and gold": (d) => d.dark && d.accentHue >= 35 && d.accentHue <= 55 && d.accentSat > 0.35 ? `a dark page with a gold accent ${d.accent}` : null,
  "Navy and white": (d) => d.accentHue >= 200 && d.accentHue <= 245 && d.accentLight < 0.45 && d.accentSat >= 0.3 ? `a navy accent ${d.accent}` : null,
  "Green and fresh": (d) => d.accentHue >= 80 && d.accentHue <= 170 && d.accentSat > 0.3 ? `a green accent ${d.accent}` : null,
  "Warm sunset": (d) => (d.accentHue <= 40 || d.accentHue >= 340) && d.accentSat > 0.55 && !!d.accent ? `a warm accent ${d.accent}` : null,
  "Pastel neon": (d) => d.gradients >= 2 && d.accentSat > 0.7 ? "bright gradients" : null,
  "Centered": (d) => d.centredHero ? "a centred hero" : null,
  "Split layout": (d) => d.splitHero ? "a split hero, words on one side and the picture on the other" : null,
  "Full-screen hero": (d) => d.fullHero ? "a hero that fills the first screen" : null,
  "Long scroll story": (d) => d.sections >= 10 ? `${d.sections} sections down one long page` : null,
  "Magazine": (d) => elegant(d) && d.photos >= 6 ? `${faceText(d)} and ${d.photos} large pictures` : null,
  "Elegant and refined": (d) => elegant(d) ? faceText(d) : null,
  "Modern and clean": (d) => !elegant(d) && d.h1weight <= 700 ? faceText(d) : null,
  "Bold and expressive": (d) => d.h1px >= 72 || d.h1weight >= 800 ? `a ${d.h1px}px, weight ${d.h1weight} headline` : null,
  "Minimal and simple": (d) => !elegant(d) && d.h1weight <= 500 ? `${faceText(d)} in a light weight` : null,
  "Subtle transitions": (d) => d.reveal && d.running <= 10 ? `${d.revealCount} elements fade or slide in as you scroll` : null,
  "Smooth scroll animations": (d) => d.smooth ? `smooth scrolling (${d.libs.filter((l) => l === "lenis" || l === "locomotive").join(", ")})${d.reveal ? ` and ${d.revealCount} scroll entrances` : ""}` : d.reveal ? `${d.revealCount} elements animate in as you scroll` : null,
  "Interactive animations": (d) => d.carousel || d.running >= 3 ? (d.carousel ? "a carousel that slides" : `${d.running} animations running`) : null,
  "3D and cinematic motion": (d) => d.canvas > 0 || (d.dark && d.libs.includes("gsap")) ? (d.canvas ? "drawn canvas art" : "GSAP motion on a dark page") : null,
  "Real photography": (d) => d.photos >= 4 ? `${d.photos} large photos` : null,
  "Illustrations": (d) => d.svgArt >= 3 ? `${d.svgArt} large drawings` : null,
  "3D renders": (d) => d.canvas > 0 ? "drawn canvas art" : null,
  "Abstract graphics": (d) => d.gradients >= 2 || d.svgArt >= 3 ? "gradients and drawn shapes" : null,
};
const MEASURED_AVOID: Record<string, (d: DesignProfile) => string | null> = {
  "Excessive gradients": (d) => d.gradients >= 3 ? `${d.gradients} large gradients` : null,
  "Clutter": (d) => d.sections >= 16 ? `${d.sections} sections` : null,
  "Excessive animations": (d) => d.running >= 12 || d.canvas > 0 ? (d.canvas ? "canvas animation" : `${d.running} animations running at once`) : null,
};
const usable = (d: DesignProfile | undefined): d is DesignProfile => !!d && !d.blocked && !d.error;

/** Short labels for a measured design, for the library cards: what the AI sees when it picks. */
export function designTags(d: DesignProfile | undefined): string[] {
  if (!d) return [];
  if (d.blocked) return ["Can't be opened (security check)"];
  if (d.error) return [];
  const t: string[] = [d.dark ? "Dark" : "Light"];
  const e = earthy(d); if (e) t.push("Earthy");
  else if (d.bgSat < 0.08 && (!d.accent || d.accentSat < 0.15)) t.push("Monochrome");
  else if (!d.dark && d.bgSat < 0.12) t.push("Neutral");
  if (d.accentSat >= 0.65 && d.accentLight >= 0.3 && d.accentLight <= 0.7) t.push("Vivid accent");
  t.push(elegant(d) ? (d.serifHead ? "Serif headings" : "Elegant display type") : "Sans headings");
  if (d.fullHero) t.push("Full-screen hero"); if (d.splitHero) t.push("Split hero"); else if (d.centredHero) t.push("Centred hero");
  if (d.photos >= 4) t.push("Photos"); if (d.svgArt >= 3) t.push("Illustrations"); if (d.gradients >= 3) t.push("Gradients"); if (d.blur >= 2) t.push("Glass");
  if (d.smooth) t.push("Smooth scroll"); if (d.reveal) t.push("Scroll animations"); if (d.carousel) t.push("Carousel"); if (d.canvas) t.push("Canvas art");
  if (d.sections >= 10) t.push(`${d.sections} sections`);
  return t;
}

/** Scores one reference against the answers. With a design profile the answers are checked against what was measured on its live page; without one, against its listing text. */
export function scoreRef(r: Ref, p: TasteProfile, groups: string[], design?: DesignProfile): Match {
  const text = norm(`${r.name} ${r.tags.join(" ")} ${r.description}`); const d = usable(design) ? design : undefined;
  const check = (answer: string): string | null => {
    const rule = d ? MEASURED[answer] : undefined;
    if (rule && d) { const m = rule(d); return m ? `${answer} (measured on its live page: ${m})` : null; }
    const w = found(text, answer); return w.length ? `${answer} (the listing says "${w[0]}")` : null;
  };
  const criteria: Criterion[] = []; const reasons: string[] = [];
  // purpose
  let purposeMatch = false;
  if (p.kind.trim()) {
    const g = groups.filter((x) => r.categories.includes(x)); let got = 0; const hits: string[] = [];
    if (g.length) { got = 40; purposeMatch = true; hits.push(`listed under ${r.categoryLabels.filter((_, i) => groups.includes(r.categories[i])).join(" and ")}`); }
    else if (p.kind.trim().length >= 3 && has(text, norm(p.kind.trim()))) { got = 20; purposeMatch = true; hits.push(`its listing text names "${p.kind.trim()}"`); }
    criteria.push({ id: "purpose", label: "Kind of site", max: 40, got, hits }); if (got) reasons.push(`For your kind of site: ${hits[0]}.`);
  }
  // style: 10 per chosen style found, at most 30; the maximum counts only the styles the customer chose (up to three)
  if (p.styles.length) {
    const chosen = p.styles.slice(0, 3); const hits: string[] = [];
    for (const s of chosen) { const h = check(s); if (h) hits.push(h); }
    criteria.push({ id: "style", label: "Visual style", max: chosen.length * 10, got: hits.length * 10, hits });
    for (const h of hits) reasons.push(`Style: ${h}.`);
  }
  const one = (id: string, label: string, answer: string, max: number) => {
    if (!answer.trim() || /let ai decide|custom/i.test(answer)) return;
    const h = check(answer); criteria.push({ id, label, max, got: h ? max : 0, hits: h ? [h] : [] });
    if (h) reasons.push(`${label}: ${h}.`);
  };
  one("color", "Colour mood", p.color, 10); one("layout", "Layout", p.layout, 10); one("type", "Typography", p.type, 5); one("motion", "Motion", p.motion, 5);
  if (p.visuals.length) {
    const hits: string[] = []; for (const v of p.visuals) { const h = check(v); if (h) hits.push(h); }
    criteria.push({ id: "visuals", label: "Visuals", max: 5, got: hits.length ? 5 : 0, hits }); if (hits.length) reasons.push(`Visuals: ${hits[0]}.`);
  }
  // avoid: a deduction, never part of the maximum
  const bad: string[] = [];
  for (const a of p.avoid) {
    const rule = d ? MEASURED_AVOID[a] : undefined;
    if (rule && d) { const m = rule(d); if (m) bad.push(`${a} (measured: ${m})`); continue; }
    for (const w of AVOID_WORDS[a] ?? []) if (has(text, w)) { bad.push(`${a} (the listing says "${w}")`); break; }
  }
  const minus = Math.min(9, bad.length * 3);
  if (bad.length) { criteria.push({ id: "avoid", label: "You want to avoid", max: 0, got: -minus, hits: bad }); reasons.push(`Careful: ${bad.join("; ")}.`); }
  const seeable = !!r.preview && !isLauncher(r.preview) && !design?.blocked;
  if (!seeable) reasons.push("Its live demo opens behind a marketplace security check, so the AI could only see its cover picture.");
  else if (!d) reasons.push("Its design has not been measured yet, so only its listing text was compared.");
  const outOf = criteria.reduce((n, c) => n + c.max, 0), points = Math.max(0, criteria.reduce((n, c) => n + c.got, 0));
  return { slug: r.slug, name: r.name, creator: r.creator, url: r.url, preview: r.preview, categories: r.categories, categoryLabels: r.categoryLabels, description: r.description, points, outOf, reasons, purposeMatch, seeable, measured: !!d, tags: designTags(design), criteria };
}

/** Ranks the library. Only references with a live address are offered, because the build reads the live page. The kind of site comes first, then whether the build can open the live demo, then the points. Ties go to the one with the richer listing text, then the name (so the order never changes between runs). */
export function matchTaste(input: unknown, refs: Ref[] = allRefs(), limit = 5, profiles: Record<string, DesignProfile> = loadProfiles(), vary: { recent?: string[]; random?: () => number } = {}): TasteResult {
  const profile = tasteSchema.parse(input); const groups = groupsFor(profile.kind);
  const pool = refs.filter((r) => !!r.preview);
  const ranked = pool.map((r) => ({ r, m: scoreRef(r, profile, groups, profiles[r.slug]) }))
    .sort((a, b) => Number(b.m.purposeMatch) - Number(a.m.purposeMatch) || Number(b.m.seeable) - Number(a.m.seeable) || b.m.points - a.m.points || Number(b.m.purposeMatch) - Number(a.m.purposeMatch) || b.r.description.length - a.r.description.length || a.r.name.localeCompare(b.r.name));
  let matches = ranked.slice(0, Math.max(1, Math.min(limit, 8))).map((x) => x.m);
  // Variety: the same answers ranked the same, so every church site was built from the same reference. Every reference that fits the
  // purpose, can be opened and scores close to the best (within a fifth of the points) is a fair pick; the one recent drafts used least
  // goes first (never used before wins), ties broken at random. `recent` lists the references of recent drafts, newest first.
  if (vary.recent || vary.random) {
    const top = ranked[0]?.m; const near = top ? Math.max(10, Math.round(top.outOf * 0.2)) : 0;
    const close = ranked.map((x) => x.m).filter((m) => top && m.purposeMatch === top.purposeMatch && m.seeable && top.seeable && m.points >= top.points - near).slice(0, 12);
    if (close.length > 1) {
      const recent = vary.recent ?? []; const rnd = vary.random ?? Math.random;
      const used = (s: string) => { const n = recent.filter((x) => x === s).length; const at = recent.indexOf(s); return n ? n * 100 + (100 - Math.min(99, at)) : 0; };   // used more, or more lately, comes later
      const order = close.map((m) => ({ m, k: used(m.slug), r: rnd() })).sort((a, b) => a.k - b.k || a.r - b.r).map((x) => x.m);
      const pick = order[0];
      if (pick.slug !== matches[0]?.slug) {
        pick.reasons = [...pick.reasons, `One of ${close.length} references that fit your answers almost equally well; chosen because ${used(pick.slug) ? "recent websites used it least" : "no recent website was built from it"}, so sites of the same kind do not all look alike.`];
        matches = [pick, ...matches.filter((m) => m.slug !== pick.slug)].slice(0, Math.max(1, Math.min(limit, 8)));
      }
    }
  }
  const best = matches[0];
  const asked = !!best && best.outOf > 0;
  const noGoodMatch = !best || !asked || (profile.kind.trim() !== "" && !best.purposeMatch) || best.points < best.outOf * 0.25;
  const message = !best ? "The library has no reference with a live address to match against."
    : !asked ? "No question was answered, so every reference scores the same. Answer at least the kind of site and one style to get a ranking."
    : noGoodMatch ? `No reference in the library fits this well: ${best.purposeMatch ? "the best one earns less than a quarter of the possible points" : "none is listed for your kind of site"}. The closest is shown below, and the build can combine the design kits you picked instead of copying one reference.`
    : `${matches.length} real references from the library, best first. Points come from the rules below, nothing else.`;
  return { profile, groups, matches, noGoodMatch, message, basis: "the listing text of each reference (name, category, tags and description); the library does not hold analysed designs for every reference", rules: RULES };
}
