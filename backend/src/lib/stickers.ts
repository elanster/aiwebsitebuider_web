import type { DraftFile } from "@/db/schema";
import { cleanSvg } from "./draftassets";
import { paletteFrom } from "./illustrations";

/* STICKERS: small designed drawings that sit around headings, pictures and section edges (a sun by a kids' heading, a coffee cup by a café menu,
   a leaf by a garden hero, a paper plane by a contact form). References show many of them; before this the build agent drew them by hand as thin
   lines, or not at all. Each sticker is a 96x96 SVG in the site's own colours, in one of three looks that suit different sites:
   - "sticker": filled shapes with a dark outline (playful: kids, food, pets, events), optionally with a smiling face;
   - "flat": filled shapes with no outline (friendly business sites);
   - "line": outline only in one colour (calm, premium, editorial sites).
   Deterministic: the same subject, look and colour always give the same file. No network, no API key. */

export type StickerLook = "sticker" | "flat" | "line";
type C = { a: string; d: string; s: string; w: string; k: string };   // accent, deep, soft, white, ink
type Draw = (c: C, look: StickerLook, face: boolean) => string;

const mix = (hex: string, to: number, t: number) => { const n = parseInt(hex.slice(1), 16); return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - t) + to * t).toString(16).padStart(2, "0")).join("")}`; };

/** Fill and outline for one shape in the chosen look. */
const sh = (look: StickerLook, c: C, fill: string) => look === "line" ? `fill="none" stroke="${c.k}" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"`
  : look === "flat" ? `fill="${fill}"` : `fill="${fill}" stroke="${c.k}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`;
/** A line that is drawn in every look (strings, rays, details). */
const ln = (c: C, look: StickerLook, colour?: string, w = 3) => `fill="none" stroke="${look === "line" ? c.k : colour ?? c.k}" stroke-width="${look === "line" ? Math.max(4.6, w) : w}" stroke-linecap="round" stroke-linejoin="round"`;
/** A small smiling face centred on (x, y). */
const faceAt = (x: number, y: number, c: C, s = 1) => `<circle cx="${x - 7 * s}" cy="${y - 2 * s}" r="${2.6 * s}" fill="${c.k}"/><circle cx="${x + 7 * s}" cy="${y - 2 * s}" r="${2.6 * s}" fill="${c.k}"/><path d="M${x - 6 * s} ${y + 5 * s}c${4 * s} ${5 * s} ${8 * s} ${5 * s} ${12 * s} 0" ${ln(c, "sticker", c.k, 2.6)}/>`;

const DRAW: Record<string, Draw> = {
  sun: (c, l, f) => `<path d="M48 6v12M48 78v12M6 48h12M78 48h12M18 18l9 9M69 69l9 9M18 78l9-9M69 27l9-9" ${ln(c, l, c.a, 5)}/><circle cx="48" cy="48" r="22" ${sh(l, c, c.a)}/>${f ? faceAt(48, 48, c) : ""}`,
  cloud: (c, l, f) => `<path d="M24 70h48a16 16 0 0 0 0-32 22 22 0 0 0-41-6 16 16 0 0 0-7 38z" ${sh(l, c, c.w)}/>${f ? faceAt(48, 55, c) : ""}`,
  star: (c, l, f) => `<path d="M48 8l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z" ${sh(l, c, c.a)}/>${f ? faceAt(48, 47, c, 0.9) : ""}`,
  heart: (c, l) => `<path d="M48 84S10 62 10 34a18 18 0 0 1 38-8 18 18 0 0 1 38 8c0 28-38 50-38 50z" ${sh(l, c, c.a)}/>${l === "line" ? "" : `<path d="M24 34a10 10 0 0 1 10-10" ${ln(c, l, c.w, 4)}/>`}`,
  moon: (c, l, f) => `<path d="M60 10a36 36 0 1 0 26 52A30 30 0 0 1 60 10z" ${sh(l, c, c.s)}/>${f ? faceAt(42, 52, c) : ""}`,
  rainbow: (c, l) => l === "line" ? `<path d="M10 70a38 38 0 0 1 76 0M22 70a26 26 0 0 1 52 0M34 70a14 14 0 0 1 28 0" ${ln(c, l)}/>`
    : `<path d="M10 70a38 38 0 0 1 76 0" fill="none" stroke="${c.d}" stroke-width="10"/><path d="M20 70a28 28 0 0 1 56 0" fill="none" stroke="${c.a}" stroke-width="10"/><path d="M30 70a18 18 0 0 1 36 0" fill="none" stroke="${c.s}" stroke-width="10"/><path d="M4 80h22a9 9 0 0 0-4-15 9 9 0 0 0-16 4 6 6 0 0 0-2 11zM70 80h22a6 6 0 0 0-2-11 9 9 0 0 0-16-4 9 9 0 0 0-4 15z" ${sh(l, c, c.w)}/>`,
  balloon: (c, l) => `<ellipse cx="48" cy="36" rx="24" ry="28" ${sh(l, c, c.a)}/><path d="M44 64l4 6 4-6z" ${sh(l, c, c.d)}/><path d="M48 70c-6 8 6 12 0 22" ${ln(c, l)}/>`,
  kite: (c, l) => `<path d="M48 6l22 26-22 34-22-34z" ${sh(l, c, c.s)}/><path d="M48 6l22 26H48z" ${sh(l, c, c.a)}/><path d="M26 32h44M48 6v60" ${ln(c, l)}/><path d="M48 66c-6 6 6 10 0 16s4 8 2 12" ${ln(c, l)}/>`,
  rocket: (c, l) => `<path d="M48 6c16 12 20 34 12 58H36C28 40 32 18 48 6z" ${sh(l, c, c.w)}/><circle cx="48" cy="34" r="8" ${sh(l, c, c.s)}/><path d="M36 50l-12 16 14-2zM60 50l12 16-14-2z" ${sh(l, c, c.a)}/><path d="M40 64l8 22 8-22z" ${sh(l, c, c.a)}/>`,
  planet: (c, l, f) => `<circle cx="48" cy="48" r="24" ${sh(l, c, c.s)}/><path d="M12 60c-6-10 64-34 72-24 5 7-30 26-52 30" ${ln(c, l, c.a, 6)}/>${f ? faceAt(47, 46, c) : ""}`,
  plane: (c, l) => `<path d="M10 46l74-30-20 62-16-20z" ${sh(l, c, c.w)}/><path d="M48 58l36-42L38 50z" ${sh(l, c, c.s)}/><path d="M6 72c8-6 14 2 22-4" fill="none" stroke="${l === "line" ? c.k : c.d}" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>`,
  bubble: (c, l) => `<path d="M14 46a34 30 0 1 1 22 28l-18 10 5-16a30 30 0 0 1-9-22z" ${sh(l, c, c.s)}/><circle cx="36" cy="46" r="4" fill="${c.k}"/><circle cx="50" cy="46" r="4" fill="${c.k}"/><circle cx="64" cy="46" r="4" fill="${c.k}"/>`,
  question: (c, l) => `<path d="M20 50a26 24 0 1 1 18 22l-14 8 4-12a24 24 0 0 1-8-18z" ${sh(l, c, c.s)}/><path d="M38 40c0-9 18-9 18 0 0 6-9 6-9 13" ${ln(c, l, c.k, 4)}/><circle cx="47" cy="62" r="3" fill="${c.k}"/>`,
  bulb: (c, l) => `<path d="M48 10a26 26 0 0 0-14 48c4 3 6 7 6 12h16c0-5 2-9 6-12a26 26 0 0 0-14-48z" ${sh(l, c, c.a)}/><path d="M38 78h20M40 86h16" ${ln(c, l)}/><path d="M42 54l6-12 6 12" ${ln(c, l, c.w)}/>`,
  book: (c, l) => `<path d="M48 26c-10-8-26-8-38-4v54c12-4 28-4 38 4 10-8 26-8 38-4V22c-12-4-28-4-38 4z" ${sh(l, c, c.w)}/><path d="M48 26v54" ${ln(c, l)}/><path d="M20 36c8-2 16-1 20 2M20 48c8-2 16-1 20 2M56 38c4-3 12-4 20-2M56 50c4-3 12-4 20-2" ${ln(c, l, c.a)}/>`,
  pencil: (c, l) => `<path d="M66 10l20 20-50 50-24 4 4-24z" ${sh(l, c, c.a)}/><path d="M16 60l20 20" ${ln(c, l)}/><path d="M12 84l4-24 20 20z" ${sh(l, c, c.s)}/><path d="M58 18l20 20" ${ln(c, l)}/>`,
  flower: (c, l) => `${[0, 72, 144, 216, 288].map((r) => `<ellipse cx="48" cy="26" rx="11" ry="16" transform="rotate(${r} 48 44)" ${sh(l, c, c.a)}/>`).join("")}<circle cx="48" cy="44" r="10" ${sh(l, c, c.s)}/><path d="M48 60v32M48 80c-8-8-16-6-18-2 6 4 12 4 18 2z" ${ln(c, l, c.d)}/>`,
  leaf: (c, l) => `<path d="M14 82C10 40 40 10 84 12c2 44-26 74-70 70z" ${sh(l, c, c.a)}/><path d="M14 82L66 30M34 62h18M44 52V36" ${ln(c, l, c.d)}/>`,
  plant: (c, l) => `<path d="M48 54C30 52 20 40 22 24c16 0 26 12 26 30zM48 54c18-2 28-14 26-30-16 0-26 12-26 30z" ${sh(l, c, c.a)}/><path d="M48 54V40" ${ln(c, l)}/><path d="M28 56h40l-6 32H34z" ${sh(l, c, c.s)}/>`,
  tree: (c, l) => `<circle cx="48" cy="36" r="26" ${sh(l, c, c.a)}/><path d="M48 62v28M48 74l-10-8M48 70l10-8" ${ln(c, l, c.d, 5)}/>`,
  cup: (c, l) => `<path d="M18 36h52l-6 46H24z" ${sh(l, c, c.w)}/><path d="M70 44h6a10 10 0 0 1 0 20h-9" ${ln(c, l)}/><path d="M20 50h48" ${ln(c, l, c.a, 6)}/><path d="M34 26c-4-6 4-8 0-14M48 26c-4-6 4-8 0-14" ${ln(c, l, c.d)}/>`,
  cake: (c, l) => `<path d="M14 56h68v28H14z" ${sh(l, c, c.s)}/><path d="M20 36h56v20H20z" ${sh(l, c, c.w)}/><path d="M14 56c8 8 14-6 22 0s14-6 22 0 14-6 24 0" ${ln(c, l, c.a, 4)}/><path d="M48 34V20" ${ln(c, l)}/><path d="M48 8c5 5 4 10 0 12-4-2-5-7 0-12z" ${sh(l, c, c.a)}/>`,
  pizza: (c, l) => `<path d="M48 88L12 18c24-10 48-10 72 0z" ${sh(l, c, c.s)}/><path d="M12 18c24-10 48-10 72 0l-4 8c-22-9-42-9-64 0z" ${sh(l, c, c.d)}/><circle cx="40" cy="38" r="6" ${sh(l, c, c.a)}/><circle cx="56" cy="52" r="6" ${sh(l, c, c.a)}/><circle cx="46" cy="66" r="5" ${sh(l, c, c.a)}/>`,
  gift: (c, l) => `<path d="M14 40h68v44H14z" ${sh(l, c, c.a)}/><path d="M10 28h76v14H10z" ${sh(l, c, c.s)}/><path d="M48 28v56" ${ln(c, l, c.w, 8)}/><path d="M48 28c-6-14-24-16-22-4 2 6 14 4 22 4zM48 28c6-14 24-16 22-4-2 6-14 4-22 4z" ${sh(l, c, c.s)}/>`,
  camera: (c, l) => `<path d="M12 30h18l6-10h24l6 10h18v48H12z" ${sh(l, c, c.s)}/><circle cx="48" cy="52" r="16" ${sh(l, c, c.w)}/><circle cx="48" cy="52" r="7" ${sh(l, c, c.a)}/><circle cx="74" cy="40" r="3" fill="${c.k}"/>`,
  music: (c, l) => `<path d="M36 70V20l42-8v50" ${ln(c, l, c.k, 4)}/><ellipse cx="28" cy="70" rx="10" ry="8" ${sh(l, c, c.a)}/><ellipse cx="70" cy="62" rx="10" ry="8" ${sh(l, c, c.a)}/><path d="M36 32l42-8" ${ln(c, l, c.k, 4)}/>`,
  paw: (c, l) => `<path d="M48 50c14 0 26 14 24 26-2 10-14 8-24 8s-22 2-24-8c-2-12 10-26 24-26z" ${sh(l, c, c.a)}/>${[[24, 40], [38, 24], [58, 24], [72, 40]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="8" ry="10" ${sh(l, c, c.a)}/>`).join("")}`,
  house: (c, l) => `<path d="M14 44L48 14l34 30v40H14z" ${sh(l, c, c.w)}/><path d="M8 48L48 12l40 36" ${ln(c, l, c.a, 6)}/><path d="M40 84V62h16v22" ${sh(l, c, c.a)}/><path d="M22 54h12v10H22zM62 54h12v10H62z" ${sh(l, c, c.s)}/>`,
  pin: (c, l) => `<path d="M48 90S20 58 20 38a28 28 0 0 1 56 0c0 20-28 52-28 52z" ${sh(l, c, c.a)}/><circle cx="48" cy="38" r="10" ${sh(l, c, c.w)}/>`,
  calendar: (c, l) => `<path d="M14 22h68v62H14z" ${sh(l, c, c.w)}/><path d="M14 22h68v16H14z" ${sh(l, c, c.a)}/><path d="M30 14v14M66 14v14" ${ln(c, l, c.k, 4)}/><path d="M28 52h8M44 52h8M60 52h8M28 68h8M44 68h8" ${ln(c, l, c.d, 5)}/>`,
  bag: (c, l) => `<path d="M16 32h64l-6 54H22z" ${sh(l, c, c.a)}/><path d="M34 40V26a14 14 0 0 1 28 0v14" ${ln(c, l)}/>`,
  sparkle: (c, l) => `<path d="M40 8c4 22 10 28 32 32-22 4-28 10-32 32-4-22-10-28-32-32 22-4 28-10 32-32z" ${sh(l, c, c.a)}/><path d="M74 58c2 10 5 13 14 14-9 2-12 5-14 14-2-9-5-12-14-14 9-1 12-4 14-14z" ${sh(l, c, c.s)}/>`,
  check: (c, l) => `<circle cx="48" cy="48" r="36" ${sh(l, c, c.a)}/><path d="M30 50l12 12 24-26" ${ln(c, l, c.w, 7)}/>`,
  arrow: (c, l) => `<path d="M8 70C30 26 62 18 86 34" ${ln(c, l, c.a, 5)}/><path d="M70 22l18 12-16 14" ${ln(c, l, c.a, 5)}/>`,
  loops: (c, l) => `<path d="M4 62C14 62 22 34 30 30S36 60 26 58 38 26 48 28 52 60 42 58 56 28 66 30 70 58 62 58C72 58 82 46 92 38" ${ln(c, l, c.a, 4.6)}/>`,
  wave: (c, l) => `<path d="M6 40c10-12 20 12 30 0s20 12 30 0 20 12 24 6M6 60c10-12 20 12 30 0s20 12 30 0 20 12 24 6" ${ln(c, l, c.a, 5)}/>`,
  dumbbell: (c, l) => `<path d="M30 48h36" ${ln(c, l, c.k, 6)}/><path d="M12 34h10v28H12zM22 28h10v40H22zM64 28h10v40H64zM74 34h10v28H74z" ${sh(l, c, c.a)}/>`,
  tooth: (c, l) => `<path d="M24 14c10-4 16 4 24 4s14-8 24-4c12 6 8 26 4 36-4 12-4 34-12 36-8 2-8-22-16-22s-8 24-16 22c-8-2-8-24-12-36-4-10-8-30 4-36z" ${sh(l, c, c.w)}/>`,
  scissors: (c, l) => `<circle cx="24" cy="70" r="12" ${sh(l, c, c.a)}/><circle cx="72" cy="70" r="12" ${sh(l, c, c.a)}/><path d="M32 60L66 10M64 60L30 10" ${ln(c, l, c.k, 5)}/>`,
  globe: (c, l) => `<circle cx="48" cy="48" r="36" ${sh(l, c, c.s)}/><path d="M12 48h72M48 12c-14 18-14 54 0 72M48 12c14 18 14 54 0 72" ${ln(c, l)}/><path d="M26 28c8 4 14 2 18 8s-4 10-10 10-10 6-8 12" ${sh(l, c, c.a)}/>`,
  crown: (c, l) => `<path d="M12 74l-4-46 22 18 18-30 18 30 22-18-4 46z" ${sh(l, c, c.a)}/><path d="M14 74h68v10H14z" ${sh(l, c, c.d)}/>`,
  lightning: (c, l) => `<path d="M54 6L18 54h26l-6 36 40-50H52z" ${sh(l, c, c.a)}/>`,
};

/** Words a reference or an agent uses for each sticker. */
const ALIASES: Record<string, string[]> = {
  sun: ["sunshine", "sunny"], cloud: ["clouds", "sky"], star: ["stars", "starfish"], heart: ["love", "hearts"], moon: ["night", "crescent"],
  rainbow: ["arc"], balloon: ["balloons", "party"], kite: [], rocket: ["launch", "space", "spaceship"], planet: ["saturn", "earth", "world planet"],
  plane: ["paper plane", "paperplane", "airplane", "send", "travel"], bubble: ["chat", "speech", "message", "comment", "talk"], question: ["faq", "ask", "help"],
  bulb: ["idea", "lightbulb", "light bulb", "tip"], book: ["books", "read", "reading", "story", "learn", "education", "school"], pencil: ["pen", "write", "draw", "crayon"],
  flower: ["flowers", "blossom", "daisy", "garden"], leaf: ["leaves", "eco", "nature", "green"], plant: ["pot", "potted plant", "sprout", "seedling", "grow"],
  tree: ["trees", "forest", "park"], cup: ["coffee", "tea", "mug", "cafe", "drink"], cake: ["birthday", "bakery", "dessert", "cupcake", "sweet"], pizza: ["food", "slice", "restaurant"],
  gift: ["present", "offer", "voucher"], camera: ["photo", "photography", "picture"], music: ["note", "song", "sound", "melody"], paw: ["pet", "dog", "cat", "animal", "vet"],
  house: ["home", "property", "real estate", "building"], pin: ["location", "map", "place", "address", "marker"], calendar: ["date", "event", "booking", "schedule", "appointment"],
  bag: ["shop", "shopping", "store", "cart"], sparkle: ["sparkles", "shine", "magic", "glitter", "twinkle"], check: ["tick", "done", "ok", "approved"], arrow: ["pointer", "direction"],
  wave: ["waves", "water", "sea"], loops: ["squiggle", "line", "curve line", "scribble", "swirl", "loop"], dumbbell: ["gym", "fitness", "workout", "weights"], tooth: ["dental", "dentist", "teeth"], scissors: ["salon", "hair", "cut", "barber"],
  globe: ["international", "global", "web", "language"], crown: ["king", "queen", "premium", "vip"], lightning: ["bolt", "fast", "energy", "power", "flash"],
};

export const STICKER_NAMES = Object.keys(DRAW);
/** Faces suit only these: a face on a cup or a tooth is too much. */
const FACES = new Set(["sun", "cloud", "star", "moon", "planet"]);

/** The sticker a subject means: its own name, a known word for it, or a word inside a longer subject ("a smiling sun" -> sun). Null when nothing fits. */
export function stickerFor(subject: string): string | null {
  const s = subject.toLowerCase().replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();
  if (!s) return null;
  if (DRAW[s]) return s;
  for (const [k, v] of Object.entries(ALIASES)) if (v.includes(s)) return k;
  const words = s.split(" ");
  for (const w of words) { if (DRAW[w]) return w; const sing = w.replace(/s$/, ""); if (DRAW[sing]) return sing; }
  for (const [k, v] of Object.entries(ALIASES)) if (v.some((a) => (` ${s} `).includes(` ${a} `))) return k;
  return null;
}

/** One sticker as an SVG string, 96x96, in the site's colours. */
export function sticker(name: string, o: { color: string; look?: StickerLook; face?: boolean }): string {
  const draw = DRAW[name]; if (!draw) throw new Error(`No sticker called ${name}`);
  const p = paletteFrom(o.color); const look = o.look ?? "sticker";
  const a = /^#[0-9a-f]{6}$/i.test(o.color) ? o.color.toLowerCase() : p.accent;   // the brand colour itself: stickers are decoration, not text, so no contrast nudge
  const c: C = { a, d: mix(a, 0, 0.28), s: mix(a, 255, 0.62), w: look === "flat" ? mix(a, 255, 0.86) : "#ffffff", k: mix(p.ink, 0, 0.2) };
  if (look === "line") c.k = a;   // a line drawing is one colour, like a designer's doodle
  const face = !!o.face && FACES.has(name);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96" role="img" aria-label="${name}">${draw(c, look, face)}</svg>`;
}

/** The kit float that suits each sticker: sway for things that hang or fly, pulse for shapes that shine, bob for the rest. */
export const stickerFloat = (name: string) => ["balloon", "kite", "plane", "leaf", "flower", "arrow"].includes(name) ? "sway" : ["star", "heart", "sparkle", "sun", "bulb", "lightning"].includes(name) ? "pulse" : "bob";

/** Adds sticker files to the draft: images/sticker-<name>.svg (with -line / -flat for other looks). Returns what was made and what was not found. */
export function addStickers(files: DraftFile[], o: { subjects: string[]; color: string; colors?: string[]; look?: StickerLook; face?: boolean }): { files: DraftFile[]; made: { subject: string; name: string; path: string; float: string }[]; missing: string[] } {
  const made: { subject: string; name: string; path: string; float: string }[] = []; const missing: string[] = []; const out = new Map<string, DraftFile>();
  const look = o.look && ["sticker", "flat", "line"].includes(o.look) ? o.look : "sticker";
  const cols = (o.colors ?? []).filter((x) => /^#[0-9a-f]{6}$/i.test(x)).map((x) => x.toLowerCase());
  for (const [i, subject] of o.subjects.slice(0, 16).entries()) {
    const color = cols.length ? cols[i % cols.length] : o.color;
    const name = stickerFor(String(subject)); if (!name) { missing.push(String(subject)); continue; }
    const path = `images/sticker-${name}${look === "sticker" ? "" : `-${look}`}${color === o.color.toLowerCase() || !cols.length ? "" : `-${color.slice(1)}`}.svg`;
    if (!out.has(path)) { const ok = cleanSvg(sticker(name, { color, look, face: o.face })); if (!ok.ok) { missing.push(String(subject)); continue; } out.set(path, { path, content: ok.svg }); }
    made.push({ subject: String(subject), name, path, float: stickerFloat(name) });
  }
  return { files: [...files.filter((f) => !out.has(f.path)), ...out.values()], made, missing };
}

/** What decoration a reference section has that the built section lacks (small drawings, shaped edges, shapes behind cards), in plain words; empty when nothing is missing. */
export function decorGaps(ref: { stickers?: string[]; edges?: string[]; moving?: string[]; groups: { has: string[] }[] }, mine: { stickers?: string[]; edges?: string[]; moving?: string[]; groups: { has: string[] }[] }, siteHtml = "", near: { prevEdges?: string[]; nextEdges?: string[] } = {}): string {
  const out: string[] = [];
  const count = (l?: string[]) => (l ?? []).reduce((n, x) => n + (Number(/^(\d+) unnamed/.exec(x)?.[1]) || 1), 0);
  const rs = count(ref.stickers), ms = count(mine.stickers);
  if (rs >= 1 && ms < Math.ceil(rs * 0.6)) out.push(`the reference has ${rs} small drawing(s) (${(ref.stickers ?? []).join("; ")}), yours has ${ms}: add them with add_stickers where it has them`);
  for (const side of ["top", "bottom"]) {
    const r = (ref.edges ?? []).find((e) => e.startsWith(`${side} edge`));
    // the same curve is often drawn by the section next door (its bottom edge is this one's top): that looks the same, so it counts
    const other = side === "top" ? near.prevEdges : near.nextEdges, otherSide = side === "top" ? "bottom" : "top";
    const m = (mine.edges ?? []).some((e) => e.startsWith(`${side} edge`)) || (other ?? []).some((e) => e.startsWith(`${otherSide} edge`));
    if (r && !m) out.push(`the reference's ${r}; yours is straight: add an edge vector there`);
  }
  if ((ref.edges ?? []).some((e) => /cut to a shape|masked/.test(e)) && !(mine.edges ?? []).some((e) => /cut to a shape|masked/.test(e))) out.push("the reference section is cut to a shape; yours is a plain box");
  const shape = (g: { has: string[] }[]) => g.some((x) => x.has.includes("a coloured shape behind it"));
  if (shape(ref.groups) && !shape(mine.groups)) out.push("the reference's cards sit on coloured shapes; yours do not");
  // moving decoration: the site's own loops are often kit attributes that run only in view, so the page code counts too
  const loops = (mine.moving ?? []).length > 0 || /data-(float|aurora|mesh|waves|lines|particles|floaters|gridmove|rays)\b/.test(siteHtml);
  if ((ref.moving ?? []).length && !loops) out.push(`the reference's background moves (${(ref.moving ?? []).join("; ")}); nothing moves in yours: add the kit's data-float, data-aurora, data-mesh or data-waves to match`);
  return out.join("; ");
}
