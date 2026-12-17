/* FINAL CORRECTION (16 Dec, after the Dentelle → Brightside Dental build): the last step before the quality gate and the hand-over.
   It checks and fixes, in the files themselves, what the owner kept finding by eye:
   1. WORDS: the reference's own name (its brand, from its address and its page title) anywhere a visitor reads it: text, picture descriptions,
      labels, the page title and link previews. It becomes the client's name. (The name drawn as a picture is handled by wordmarks() in cleanflow.)
   2. THEME: colours of the reference that the theme step did not reach (it moves ONE accent hue to --brand; a second accent, a button or a drawing
      in another hue stayed the reference's). Every clear colour (not grey, not near white or black) whose hue is not the client's becomes the client's
      colour at the same lightness, so dark stays dark and pale stays pale.
   Readable text (dark words on a dark fill, also over gradients) is fixed in the page itself by the readable-text script (navmenu.ts) and measured
   by the quality gate (qualitygate.ts), which run after this. */
import type { FlowFile } from "./cleanflow";

type RGB = [number, number, number];
const hex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0");
function parse(c: string): { rgb: RGB; a: number } | null {
  let m = c.match(/^#([0-9a-f]{3,8})$/i);
  if (m) { let h = m[1]; if (h.length === 3 || h.length === 4) h = h.split("").map((x) => x + x).join(""); if (h.length !== 6 && h.length !== 8) return null;
    return { rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB, a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 }; }
  m = c.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i);
  if (m) { const a = m[4] ? (m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4]) : 1; return { rgb: [+m[1], +m[2], +m[3]], a }; }
  return null;
}
function hsl([r, g, b]: RGB) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return { h: 0, s: 0, l };
  const d = mx - mn; const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = 60 * (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4); return { h, s, l }; }
function fromHsl(h: number, s: number, l: number): RGB { const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return [f(0) * 255, f(8) * 255, f(4) * 255]; }
const hueGap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** A colour of the reference in another hue than the client's: the client's hue at the same lightness (its saturation, at most the original's). */
export function toBrand(c: string, brand: string): string | null {
  const p = parse(c.trim()), b = parse(brand.trim()); if (!p || !b) return null;
  const x = hsl(p.rgb), y = hsl(b.rgb);
  // 16 Dec (Aigent): a tinted near-black (the dark GREEN button fill rgb(10,31,24)) is still a colour; it keeps its darkness and takes the brand hue. Pure black stays
  if (x.s < 0.3 || x.l < 0.03 || x.l > 0.93 || p.a < 0.05) return null;   // greys, black, near white, see-through: not a theme colour
  if (y.s < 0.15 || hueGap(x.h, y.h) <= 25) return null;                  // a grey brand has no hue to give; the client's own hue already
  const rgb = fromHsl(y.h, Math.min(Math.max(y.s, 0.35), Math.max(x.s, 0.35)), x.l);
  return p.a < 1 ? `rgba(${rgb.map(Math.round).join(", ")}, ${+p.a.toFixed(3)})` : `#${rgb.map(hex2).join("")}`;
}

const COLOR = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi;
/** Theme leftovers in the CSS and in the pages' inline styles and drawings. The theme block (:root with --brand) is left alone. */
export function themeLeftovers(files: FlowFile[], brand: string): { n: number; examples: string[] } {
  let n = 0; const ex = new Set<string>();
  // 16 Dec (Aigent, owner: "the green is coming, see the banner"): the reference turned its BLUE banner picture green with filter:hue-rotate(296deg). The
  // pictures take the brand hue themselves now (cleanflow glowTheme), so a hue turn from the reference would only move them off the brand again: it goes
  const noTurn = (v: string) => v.replace(/(filter\s*:\s*)([^;}"]*)/g, (all: string, k: string, val: string) => { if (!/hue-rotate\(/.test(val)) return all; n++; ex.add("filter " + val.trim().slice(0, 40) + " → no hue turn"); const r = val.replace(/hue-rotate\([^)]*\)\s*/g, "").trim(); return k + (r || "none"); });
  const swap = (s: string) => noTurn(s).replace(COLOR, (m) => { const t = toBrand(m, brand); if (!t) return m; n++; if (ex.size < 6) ex.add(`${m} → ${t}`); return t; });
  const svgSwap = (t: string) => t.replace(/(\s(?:fill|stroke|stop-color|color)=")([^"]*)"/g, (_, a: string, v: string) => `${a}${swap(v)}"`)
    .replace(/(\sstyle=")([^"]*)"/g, (_, a: string, v: string) => `${a}${swap(v)}"`).replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/g, (_, a: string, v: string, b: string) => `${a}${swap(v)}${b}`);
  for (const f of files) {
    // 16 Dec (Ironworks): the template's kept icons are .svg FILES with the reference's colour inside them (footer social icons stayed tan #B8956A)
    if (/^assets\/.*\.svg$/i.test(f.path)) {
      if (typeof f.b64 === "string") { const t = Buffer.from(f.b64, "base64").toString("utf8"); const s = svgSwap(t); if (s !== t) f.b64 = Buffer.from(s, "utf8").toString("base64"); }
      else if (f.content !== undefined) f.content = svgSwap(f.content);
      continue;
    }
    if (f.content === undefined) continue;
    if (f.path === "css/style.css") {
      // the client's palette itself stays; everything after it is the template's
      const m = /:root\s*\{[^}]*--brand[^}]*\}/.exec(f.content);
      f.content = m ? swap(f.content.slice(0, m.index)) + m[0] + swap(f.content.slice(m.index + m[0].length)) : swap(f.content);
    } else if (/\.html$/.test(f.path)) {
      f.content = f.content.replace(/(\sstyle=")([^"]*)"/g, (_, a: string, v: string) => `${a}${swap(v)}"`)
        .replace(/(\s(?:fill|stroke|stop-color|color)=")([^"]*)"/g, (_, a: string, v: string) => `${a}${swap(v)}"`)
        .replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/g, (_, a: string, v: string, b: string) => `${a}${swap(v)}${b}`);
    }
  }
  return { n, examples: [...ex] };
}

const GENERIC = new Set(["studio", "studios", "agency", "the", "template", "website", "site", "framer", "webflow", "home", "official", "co", "inc", "ltd", "llc", "and", "clinic", "dental", "design", "digital"]);
/** The reference's brand words: the first part of its address (dentelle.framer.website → Dentelle) and the name at the start of its page title. */
export async function referenceNames(url: string): Promise<string[]> {
  const out = new Set<string>();
  try { const host = new URL(url).hostname.replace(/^www\./, "").split(".")[0]; if (host.length >= 4 && !GENERIC.has(host.toLowerCase())) out.add(host); } catch { /* no address */ }
  try { const html = await fetch(url, { signal: AbortSignal.timeout(15_000), headers: { "user-agent": "Mozilla/5.0 (site builder reference reader)" } }).then((r) => (r.ok ? r.text() : ""));
    const title = (html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "").split(/\s[-|–—:]\s|\s·\s/)[0].trim();
    for (const w of title.split(/\s+/)) { const c = w.replace(/[^\p{L}\p{N}'-]/gu, ""); if (c.length >= 4 && !GENERIC.has(c.toLowerCase()) && /^\p{Lu}/u.test(c)) out.add(c); }
  } catch { /* title not read: the address is enough */ }
  return [...out];
}

/** The reference's name wherever a visitor reads it becomes the client's name: text between tags, alt / title / aria-label / placeholder and the
 *  page's title and link-preview tags. Addresses (src, href) are not touched. A name that is also part of the client's own name is left. */
export function replaceNames(files: FlowFile[], names: string[], client: string): { n: number; examples: string[] } {
  const own = client.toLowerCase(); const list = names.filter((w) => !own.includes(w.toLowerCase())); if (!list.length) return { n: 0, examples: [] };
  const re = new RegExp(`\\b(${list.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(\\s+(studio|studios|clinic|agency))?\\b(®|™)?`, "gi");
  let n = 0; const ex: string[] = [];
  const fix = (s: string) => s.replace(re, (m) => { n++; if (ex.length < 5) ex.push(m); return client; });
  for (const f of files) {
    if (!f.content || !/\.html$/.test(f.path)) continue;
    f.content = f.content
      .replace(/>([^<>]+)</g, (_, t: string) => `>${fix(t)}<`)
      .replace(/(\s(?:alt|title|aria-label|placeholder|content)=")([^"]*)"/g, (_, a: string, v: string) => `${a}${fix(v)}"`);
  }
  return { n, examples: ex };
}
