import type { Blueprint } from "./refblueprint";

/* SOFT COMPANION COLOURS. Many references are not one colour: a kids' site has sky-blue, yellow and pink sections and doodles, a café has sage and
   terracotta, a studio has a few pastel panels. The client's theme used to allow only its own colour and tints, so every such site came out in one hue.
   Now, when the reference itself uses two or more other hues, the build gets up to three companions taken from those hues (the reference designer's
   own harmony), each in two shades: a pale one for section grounds and card shapes, and a mid one for drawings, badges and small fills.
   Buttons, links, headings' accent words and the main highlights stay the client's colour. Names avoid "accent", "primary" and "brand" so the brand
   enforcer never rewrites them. */

export type Companion = { hue: number; mid: string; soft: string };

const hsl = (hex: string) => {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
};
const fromHsl = (h: number, s: number, l: number) => {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("")}`;
};
const gap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };

/** Every colour the reference shows in its blueprint: section grounds, drawing colours, filled buttons, accent words. Repeats count. */
export function referenceColours(bp: Blueprint | null | undefined): string[] {
  if (!bp) return [];
  const out: string[] = [];
  for (const s of bp.sections) {
    out.push(s.ground);
    const text = [...(s.stickers ?? []), ...(s.edges ?? []), ...s.buttons, ...(s.heading?.accents ?? [])].join(" ");
    for (const m of text.matchAll(/#[0-9a-f]{6}\b/gi)) out.push(m[0]);
  }
  return out.map((h) => h.toLowerCase()).filter((h) => /^#[0-9a-f]{6}$/.test(h));
}

/** Up to three companions from the reference's own hues that are clearly apart from the client's colour and from each other. None when the reference is one colour. */
export function companionColours(primary: string, refColours: string[]): Companion[] {
  if (!/^#[0-9a-f]{6}$/i.test(primary)) return [];
  const p = hsl(primary.toLowerCase());
  // a hue counts when it is a real colour: saturated, or a pastel ground that is clearly tinted
  const hues = new Map<number, number>();
  for (const c of refColours) { const x = hsl(c); if (x.s < 0.3 || x.l > 0.97 || x.l < 0.12) continue; const k = Math.round(x.h / 10) * 10 % 360; hues.set(k, (hues.get(k) ?? 0) + 1); }
  const picked: number[] = [];
  for (const [h] of [...hues].sort((a, b) => b[1] - a[1])) {
    if (p.s >= 0.25 && gap(h, p.h) < 35) continue;   // that is the client's own colour, already in the palette
    if (picked.some((q) => gap(q, h) < 35)) continue;
    picked.push(h); if (picked.length === 3) break;
  }
  if (picked.length < 2) return [];
  return picked.map((h) => ({ hue: h, mid: fromHsl(h, 0.68, 0.6), soft: fromHsl(h, 0.75, 0.93) }));
}

export const companionTokens = (cs: Companion[]): [string, string][] => cs.flatMap((c, i) => [[`--tone-${i + 1}`, c.mid], [`--tone-${i + 1}-soft`, c.soft]] as [string, string][]);
export const companionHexes = (cs: Companion[]) => cs.flatMap((c) => [c.mid, c.soft]);

/** The rule for the build agent. */
export function companionText(cs: Companion[], primary: string): string {
  if (!cs.length) return "";
  return `SOFT COMPANION COLOURS (the reference is not one colour: it uses several hues for its section grounds and drawings, so the site does too, in shades taken from the reference's own hues):
- Put these in :root next to the theme colours: ${companionTokens(cs).map(([k, v]) => `${k}: ${v}`).join("; ")}.
- Section grounds: where the reference has a coloured section (its blueprint ground is a tint of another hue), use the matching --tone-N-soft, in the reference's order; white and cream sections stay white or cream.
- Drawings, card shapes, small badges and icons: --tone-N (add_stickers colors: [${cs.map((c) => c.mid).join(", ")}], matched to the reference drawing's hue).
- The client's colour ${primary} stays THE accent: buttons, links, focus rings, heading accent words, prices and the main highlights. Never use a tone for a button or for text on white.`;
}
