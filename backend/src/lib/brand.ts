import type { DraftFile } from "@/db/schema";
import { mainAccent, recolorSite } from "./clonebrand";
import { readThemeVars, setThemeVars } from "./theme";

/* Design safety that does not need the AI: make the client's brand colour the site's main accent, and find the
   obvious contrast failures the model still writes (dark text on a dark header, pale text on a pale card).
   These are static facts read from the draft's own CSS, so they cost no tokens and run on every check. A real
   rendered check (rendercheck.ts) catches what CSS alone cannot. */

export type Rgb = { r: number; g: number; b: number; a: number };
const NAMED: Record<string, [number, number, number]> = {
  white: [255, 255, 255], black: [0, 0, 0], red: [255, 0, 0], green: [0, 128, 0], blue: [0, 0, 255], gray: [128, 128, 128], grey: [128, 128, 128],
  transparent: [0, 0, 0],
};

export function parseColor(input: string): Rgb | null {
  const s = input.trim().toLowerCase();
  const n = NAMED[s]; if (n) return { r: n[0], g: n[1], b: n[2], a: s === "transparent" ? 0 : 1 };
  let m = /^#([0-9a-f]{3,8})$/i.exec(s);
  if (m) {
    let h = m[1]; if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split("").map((x) => x + x).join("");
    if (h.length === 6 || h.length === 8) return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
    return null;
  }
  m = /^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*(?:[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(s);
  if (m) { const a = m[4] === undefined ? 1 : m[5] === "%" ? +m[4] / 100 : +m[4]; return { r: Math.min(255, +m[1]), g: Math.min(255, +m[2]), b: Math.min(255, +m[3]), a: Math.max(0, Math.min(1, a)) }; }
  return null;
}
const channel = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const luminance = (c: Rgb) => 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
export function contrastRatio(fg: Rgb, bg: Rgb): number {
  const a = fg.a < 1 ? { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 } : fg;
  const l1 = luminance(a), l2 = luminance(bg); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export type ContrastIssue = { where: string; selector: string; fg: string; bg: string; ratio: number; need: number };
const cssSources = (files: DraftFile[]) => {
  const out: { where: string; css: string }[] = [];
  for (const f of files) if (!f.b64 && /\.css$/i.test(f.path)) out.push({ where: f.path, css: f.content });
  for (const f of files) if (!f.b64 && /\.html?$/i.test(f.path)) for (const m of f.content.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) out.push({ where: `${f.path} <style>`, css: m[1] });
  return out;
};
const decl = (body: string, name: string) => new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`, "i").exec(body)?.[1]?.trim() ?? "";

/** Rules that set both a text colour and a solid background: the pairs a model usually gets wrong. */
export function contrastIssues(files: DraftFile[]): ContrastIssue[] {
  const issues: ContrastIssue[] = [];
  const scan = (where: string, css: string) => {
    const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = m[1].replace(/\s+/g, " ").trim(); const body = m[2];
      if (!selector || selector.startsWith("@") || selector.length > 180) continue;
      const fgRaw = decl(body, "color"); const bgRaw = decl(body, "background-color") || decl(body, "background");
      if (!fgRaw || !bgRaw || /url\(|gradient\(|var\(/i.test(bgRaw)) continue;
      const fg = parseColor(fgRaw), bg = parseColor(bgRaw); if (!fg || !bg || bg.a < 1) continue;
      const ratio = contrastRatio(fg, bg);
      const size = parseFloat(/(?:^|;)\s*font-size\s*:\s*([\d.]+)px/i.exec(body)?.[1] ?? "0");
      const weight = parseInt(/(?:^|;)\s*font-weight\s*:\s*(\d+)/i.exec(body)?.[1] ?? "400", 10);
      const need = size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5;
      if (ratio < need - 0.05) issues.push({ where, selector, fg: fgRaw, bg: bgRaw, ratio: +ratio.toFixed(2), need });
      if (issues.length >= 24) return;
    }
  };
  for (const s of cssSources(files)) scan(s.where, s.css);
  // inline styles, where builders often put a one-off colour
  for (const f of files) {
    if (f.b64 || !/\.html?$/i.test(f.path)) continue;
    for (const m of f.content.matchAll(/\sstyle\s*=\s*(["'])([^"']*)\1/gi)) {
      const body = m[2]; const fgRaw = decl(body, "color"), bgRaw = decl(body, "background-color") || decl(body, "background");
      if (!fgRaw || !bgRaw || /url\(|gradient\(|var\(/i.test(bgRaw)) continue;
      const fg = parseColor(fgRaw), bg = parseColor(bgRaw); if (!fg || !bg || bg.a < 1) continue;
      const ratio = contrastRatio(fg, bg); if (ratio < 4.45) issues.push({ where: `${f.path} inline`, selector: "(inline style)", fg: fgRaw, bg: bgRaw, ratio: +ratio.toFixed(2), need: 4.5 });
      if (issues.length >= 24) break;
    }
  }
  return issues;
}

/** Set the client's exact colour as the site's accent, using named variables when the site has them and replacing the
    reference's main saturated colour when it does not. A colour that is only mentioned in a comment is not enough. */
export function enforceBrand(files: DraftFile[], hex: string): { files: DraftFile[]; notes: string[] } {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return { files, notes: [] };
  const notes: string[] = []; let out = files;
  // only the variables that hold the brand colour itself: not the text ON it (--on-accent), its hover or dark or light shades, or its tints
  const names = Object.keys(readThemeVars(out)).filter((n) => /primary|accent|brand/i.test(n) && !/(text|ink|bg|background|font|radius|shadow|(^|-)on-|-on$|hover|active|focus|dark|light|soft|tint|contrast|muted|foreground|fg)/i.test(n));
  if (names.length) {
    const r = setThemeVars(out, Object.fromEntries(names.slice(0, 4).map((n) => [n, hex])));
    if (r.ok) out = r.files;
  }
  const accent = mainAccent(out);
  if (accent && accent.toLowerCase() !== hex.toLowerCase()) {
    const r = recolorSite(out, hex); out = r.files; notes.push(...r.notes);
  }
  const used = out.some((f) => !f.b64 && /\.(css|html?)$/i.test(f.path) && f.content.toLowerCase().includes(hex.toLowerCase()));
  if (!used) {
    const r = setThemeVars(out, { "--brand": hex, "--primary": hex, "--accent": hex });
    if (r.ok) out = r.files;
    notes.push(`Your brand colour ${hex} is set as a brand variable. If no element uses it, click the element you want coloured.`);
  }
  return { files: out, notes };
}

export function brandCheck(files: DraftFile[], hex: string): { status: "ok" | "warn" | "fail"; detail: string } {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return { status: "ok", detail: "No brand colour was given." };
  const used = files.some((f) => !f.b64 && /\.(css|html?)$/i.test(f.path) && f.content.toLowerCase().includes(hex.toLowerCase()));
  if (!used) return { status: "fail", detail: `Your brand colour ${hex} is not used anywhere in the styles. The AI ignored it; use “Full check and polish” or click an element to colour it.` };
  // a site that names the colour as its brand, accent or primary variable uses it as the accent, however often a pale text tint is written out
  const css = files.filter((f) => !f.b64 && /\.css$/i.test(f.path) && !/^css\/kit\.css$|(^|\/)vendor\//i.test(f.path)).map((f) => f.content).join("\n");
  if (new RegExp(`--[\\w-]*(?:accent|brand|primary)[\\w-]*\\s*:\\s*${hex}\\b`, "i").test(css)) return { status: "ok", detail: `Your colour ${hex} is the site's accent.` };
  const accent = mainAccent(files);
  if (accent && accent.toLowerCase() !== hex.toLowerCase()) return { status: "warn", detail: `Your colour ${hex} appears, but the site's main accent is ${accent}. Check the header, buttons and links.` };
  return { status: "ok", detail: `Your brand colour ${hex} is the site's main accent.` };
}

/* THEME ONLY (12 Dec: sections came out in the reference's own colours, a teal label and a charcoal panel, not the client's theme). Every colour outside
   css/tokens.css is moved to the theme by code: a bright colour becomes the theme colour nearest in hue (usually the accent), an off-theme dark or light
   shade the nearest theme neutral. Pure white and black stay. A variable the theme does not define is pointed at the theme one it stands for (--bg is
   --ground, --accent-2 is --accent), or at its own fallback. */
const hexRgb = (h: string): [number, number, number] => { const x = h.length === 4 ? h.slice(1).split("").map((c) => c + c).join("") : h.slice(1, 7); return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)) as [number, number, number]; };
const satOf = ([r, g, b]: number[]) => (Math.max(r, g, b) - Math.min(r, g, b)) / 255 * 1.5;   // chroma, so a deep navy counts as a neutral dark, not a bright colour
const hueOf = ([r, g, b]: number[]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ALIAS: Record<string, string[]> = { ground: ["bg", "background", "page", "paper", "base"], ink: ["text", "fg", "foreground", "body-color", "heading"], line: ["border", "rule", "hairline", "divider"], surface: ["surface-2", "card", "panel", "tint", "soft-bg"], accent: ["accent-2", "primary", "brand", "highlight"], muted: ["muted-ink", "subtle", "text-muted", "secondary-text"], dark: ["dark-bg", "night", "inverse"] };
export function themeOnly(files: DraftFile[]): { files: DraftFile[]; moved: number; vars: number } {
  const tokens = files.find((f) => f.path === "css/tokens.css")?.content ?? ""; const theme: Record<string, string> = {};
  for (const m of tokens.matchAll(/--([\w-]+)\s*:\s*(#[0-9a-f]{3}(?:[0-9a-f]{3})?)\b/gi)) theme[m[1]] = m[2].toLowerCase();
  const names = Object.keys(theme); if (!names.length) return { files, moved: 0, vars: 0 };
  const defined = new Set<string>(); for (const f of files) if (!f.b64 && /\.(css|html?)$/i.test(f.path)) for (const m of f.content.matchAll(/(?:^|[;{\s])--([\w-]+)\s*:/g)) defined.add(m[1]);
  const vivid = names.filter((n) => satOf(hexRgb(theme[n])) > 0.3), calm = names.filter((n) => !vivid.includes(n));
  const toTheme = (hex: string): string | null => {
    const h = hex.toLowerCase(); if (/^#(fff|ffffff|000|000000)$/.test(h) || names.some((n) => theme[n] === h)) return null;
    const c = hexRgb(h); const near = names.reduce((a, n) => (dist(hexRgb(theme[n]), c) < dist(hexRgb(theme[a]), c) ? n : a)); if (dist(hexRgb(theme[near]), c) < 10) return null;   // a shade of a theme colour already
    if (satOf(c) > 0.3 && vivid.length) { const hue = hueOf(c); const hd = (x: string) => Math.min(Math.abs(hueOf(hexRgb(theme[x])) - hue), 360 - Math.abs(hueOf(hexRgb(theme[x])) - hue));
      if (vivid.some((n) => hd(n) <= 45)) return null;   // a tint or shade in the theme's own hue family: kept
      return vivid.reduce((a, n) => { const d = (x: string) => Math.min(Math.abs(hueOf(hexRgb(theme[x])) - hue), 360 - Math.abs(hueOf(hexRgb(theme[x])) - hue)); return d(n) < d(a) ? n : a; }); }
    const pool = calm.length ? calm : names; return pool.reduce((a, n) => (dist(hexRgb(theme[n]), c) < dist(hexRgb(theme[a]), c) ? n : a));
  };
  const alias = (v: string) => Object.entries(ALIAS).find(([t, as]) => theme[t] && as.includes(v))?.[0];
  let moved = 0, vars = 0;
  const out = files.map((f) => {
    if (f.b64 || f.path === "css/tokens.css" || !/\.(css|html?)$/i.test(f.path) || /(^|\/)(kit|vendor)[\w.-]*\.css$|\/vendor\//.test(f.path)) return f;
    let s = f.content.replace(/var\(--([\w-]+)\s*(?:,\s*([^()]*?(?:\([^()]*\)[^()]*?)*))?\)/g, (all, v: string, fb?: string) => { if (defined.has(v) || theme[v]) return all; const a = alias(v); vars++; return a ? `var(--${a})` : fb ? fb.trim() : all; });
    // a moved colour keeps its lightness: a mix of the theme colour with white or black, so soft gradients stay soft
    const lum = (c: number[]) => (Math.max(...c) + Math.min(...c)) / 510;
    const recolor = (css: string) => css.replace(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi, (hex) => { const t = toTheme(hex); if (!t) return hex; moved++; const l = lum(hexRgb(hex)), lt = lum(hexRgb(theme[t]));
      if (Math.abs(l - lt) < 0.08) return `var(--${t})`; const pct = Math.round(Math.max(8, Math.min(92, l > lt ? (1 - l) / Math.max(0.01, 1 - lt) * 100 : l / Math.max(0.01, lt) * 100)));
      return `color-mix(in srgb, var(--${t}) ${pct}%, ${l > lt ? "#fff" : "#000"})`; });
    // a brand logo or a status colour (success, error, warning, live) keeps its own colour: those rules are left alone
    const byRule = (css: string) => css.replace(/([^{}]*)\{([^{}]*)\}/g, (all, sel: string, body: string) => (/logo|brand|success|error|danger|warn|status|live|\bok\b/i.test(sel) ? all : `${sel}{${recolor(body)}}`));
    s = /\.css$/i.test(f.path) ? byRule(s) : s.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/gi, (_a, o: string, css: string, c: string) => o + byRule(css) + c).replace(/style="([^"]*)"/gi, (_a, css: string) => `style="${recolor(css)}"`);
    return s === f.content ? f : { ...f, content: s };
  });
  return { files: out, moved, vars };
}
