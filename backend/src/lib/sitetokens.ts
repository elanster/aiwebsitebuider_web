import type { DraftFile } from "@/db/schema";
import { mergeStyleAttr } from "./elementstyle";

/* Blocks the CMS adds to a page (sections.ts, elements.ts) are styled with a fixed set of colour variable names (--primary, --accent,
   --text, --muted, --border, --surface, --background), each with a plain fallback. A generated site names its variables differently
   (--brand, --clr-orange, --ink ...), so the fallbacks showed: blue check marks on an orange site. siteTokens() reads the variables the
   site really defines and maps each of ours to one of them; bindTokens() puts that mapping on the added block's root element, so the
   block follows the site's own palette (and its dark mode, because it points at the variable, not at a copy of its value). */

const WANT: Record<string, { groups: string[][]; skip?: RegExp }> = {
  primary: { groups: [["primary"], ["brand"], ["accent"], ["orange", "blue", "green", "red", "purple", "teal", "main"], ["cta"]], skip: /hover|light|soft|tint|bg|^on-|-on-|text|dark/ },
  accent: { groups: [["accent"], ["primary"], ["brand"], ["orange", "blue", "green", "red", "teal"]], skip: /hover|light|soft|tint|bg|^on-|-on-|text|dark/ },
  // 16 Dec (Lumen): --brand-ink is the text ON the brand colour (white): taken for page text, every added section had white words on white
  text: { groups: [["text", "ink"], ["foreground", "fg"], ["dark", "black"]], skip: /muted|light|soft|inverse|secondary|subtle|^on-|-on-|hover|brand|primary|accent|button|btn|cta|white|^t-|extracted/ },
  muted: { groups: [["muted"], ["gray", "grey"], ["subtle", "secondary", "meta"]], skip: /bg|background|border|hover|dark/ },
  border: { groups: [["border"], ["line", "divider", "outline", "stroke"]], skip: /dark|hover|focus/ },
  surface: { groups: [["surface"], ["card", "panel"], ["soft", "cream", "alt", "light"]], skip: /dark|hover|text|border/ },
  background: { groups: [["background", "bg"], ["paper", "canvas", "white"]], skip: /alt|soft|surface|card|dark|hover|overlay|primary|accent|brand/ },
};

function pageCss(files: DraftFile[], page: string): string {
  const html = files.find((f) => f.path === page && !f.b64)?.content ?? "";
  const css: string[] = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
  const href = html.match(/<link[^>]+rel=["']?stylesheet[^>]*>/gi)?.map((l) => l.match(/href=["']([^"']+)["']/i)?.[1]).filter((h): h is string => !!h && !/^([a-z]+:|\/\/)/i.test(h)) ?? [];
  for (const h of href) {
    const dir = page.includes("/") ? page.slice(0, page.lastIndexOf("/") + 1) : ""; const out: string[] = [];
    for (const s of (dir + h.split(/[?#]/)[0]).split("/")) { if (s === "." || s === "") continue; if (s === "..") out.pop(); else out.push(s); }
    const f = files.find((x) => x.path === out.join("/") && !x.b64); if (f) css.push(f.content);
  }
  return css.join("\n");
}

/* A copied Framer or Webflow site names its colours --token-3f2a... or not at all, so no name can be matched and our fallback blue
   showed. Then the colours the site really paints with are read instead: the page background and text colour (from body, html or
   :root), and its strongest accent (the most used clearly coloured value). The rest is mixed from those. */
type RGB = [number, number, number];
const toRgb = (v: string): RGB | null => {
  const h = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})\b/i);
  if (h) { const x = h[1].length === 3 ? h[1].split("").map((c) => c + c).join("") : h[1]; return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)) as RGB; }
  const r = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?/i); if (!r) return null;
  if (r[4] !== undefined && parseFloat(r[4]) < (r[4].endsWith("%") ? 60 : 0.6)) return null;   // a see-through colour is not a palette colour
  return [+r[1], +r[2], +r[3]];
};
const hex = (c: RGB) => "#" + c.map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0")).join("");
const sat = ([r, g, b]: RGB) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; };
const lum = ([r, g, b]: RGB) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
export function paintedTokens(css: string): Record<string, string> {
  const vars = new Map<string, string>(); for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;}{]{1,80})/g)) vars.set(m[1], m[2].trim());
  const val = (v: string): RGB | null => { let x = v.trim(); for (let i = 0; i < 4; i++) { const m = x.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)/); if (!m) break; x = (vars.get(m[1]) ?? m[2] ?? "").trim(); } return toRgb(x); };
  const rootProp = (prop: RegExp): RGB | null => { for (const m of css.matchAll(/(?<=^|[};\s])(?:body|html|:root)\s*(?:,[^{]*)?\{([^}]*)\}/g)) { const d = m[1].match(prop); const c = d ? val(d[1]) : null; if (c) return c; } return null; };
  const bg = rootProp(/background(?:-color)?\s*:\s*([^;]+)/i), text = rootProp(/(?:^|;)\s*color\s*:\s*([^;]+)/i);
  const count = new Map<string, number>();
  for (const m of css.matchAll(/(?:background(?:-color)?|color|border(?:-color)?|fill)\s*:\s*([^;}]+)/gi)) {
    const c = val(m[1].trim().split(/\s+(?![^(]*\))/)[0] ?? ""); if (c && sat(c) > 0.35 && lum(c) > 0.08 && lum(c) < 0.92) count.set(hex(c), (count.get(hex(c)) ?? 0) + 1);
  }
  const accent = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  const out: Record<string, string> = {};
  if (bg) out["--background"] = hex(bg);
  if (text) out["--text"] = hex(text);
  if (accent) { out["--primary"] = accent; out["--accent"] = accent; }
  const b = out["--background"] ?? "#ffffff", t = out["--text"] ?? "#101828";
  if (bg || text) { out["--surface"] = `color-mix(in srgb, ${t} 5%, ${b})`; out["--muted"] = `color-mix(in srgb, ${t} 64%, ${b})`; out["--border"] = `color-mix(in srgb, ${t} 15%, ${b})`; }
  return out;
}

function definedVars(files: DraftFile[], page: string): string[] {
  const css = pageCss(files, page);
  const names = new Set<string>();
  // Only variables that hold a colour count (a spacing or font variable must never be taken for a colour).
  const NOT_COLOUR = /decoration|height|width|size|spacing|radius|font|shadow|transition|duration|delay|ease|weight|gap|index|opacity|blur|offset|gutter|padding|margin|columns?$/i;
  for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;}{]{1,80})/g)) if (!NOT_COLOUR.test(m[1]) && /^\s*(#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(|var\(--)/i.test(m[2])) names.add(m[1]);
  return [...names];
}

/** { "--primary": "var(--brand)", ... } for the colour variables our blocks use that the site does not define under that name. */
export function siteTokens(files: DraftFile[], page: string): Record<string, string> {
  const names = definedVars(files, page); const have = new Set(names); const out: Record<string, string> = {};
  for (const [token, { groups, skip }] of Object.entries(WANT)) {
    if (have.has(`--${token}`)) continue;
    let pick: string | undefined;
    for (const g of groups) {
      pick = names.find((n) => { const bare = n.slice(2).toLowerCase(); return !(skip && skip.test(bare)) && g.some((w) => new RegExp(`(^|-)${w}(-|$)`).test(bare)); });
      if (pick) break;
    }
    if (pick) out[`--${token}`] = `var(${pick})`;
  }
  // what no variable name gave away is read from the colours the site really paints with
  const missing = Object.keys(WANT).filter((t) => !have.has(`--${t}`) && !out[`--${t}`]);
  if (missing.length) { const painted = paintedTokens(pageCss(files, page)); for (const t of missing) if (painted[`--${t}`]) out[`--${t}`] = painted[`--${t}`]; }
  const f = siteFonts(files, page);
  if (f.head) out["--site-head-font"] = `${q(f.head)}, serif`; if (f.body) out["--site-body-font"] = `${q(f.body)}, sans-serif`;
  if (f.head && f.headWeight) out["--site-head-weight"] = f.headWeight; if (f.head) out["--site-head-ls"] = f.headSpacing ?? "normal";
  return out;
}

/** Puts the mapping on the first (root) element of an added block. */
export function bindTokens(html: string, tokens: Record<string, string>): string {
  if (!Object.keys(tokens).length) return html;
  // the site's fonts: text in its body font, headings in its heading font at its own weight (the block's own inline heading weight gives way)
  const head = tokens["--site-head-font"], body = tokens["--site-body-font"];
  if (head || body) {
    const css = (body ? "[data-site-fonts]{font-family:var(--site-body-font)}[data-site-fonts] :is(button,input,textarea,select){font-family:inherit}" : "")
      + (head ? "[data-site-fonts] :is(h1,h2,h3,h4){font-family:var(--site-head-font) !important;letter-spacing:var(--site-head-ls,normal) !important" + (tokens["--site-head-weight"] ? ";font-weight:var(--site-head-weight) !important" : "") + "}[data-site-fonts] :is(h1,h2,h3,h4) *{font-family:inherit !important}" : "");
    html = html.replace(/^(\s*<[a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*>)/, (_m, open: string, rest: string) => `${open} data-site-fonts${rest}<style>${css}</style>`);
  }
  return html.replace(/^\s*<[a-zA-Z][\w-]*(?:"[^"]*"|'[^']*'|[^'">])*>/, (tag) => mergeStyleAttr(tag, tokens));
}

/* 16 Dec (Lumen): an added section came in the browser's plain sans-serif with heavy 800 headings, while the site writes its headings in
   Instrument Serif (regular) and its text in Inter. A copied Framer page sets no font on body ("sans-serif 12px"): each text box carries its
   own (class rules with --t-font-family, or an inline --font-selector). siteFonts() reads the font the page's real headings and paragraphs use;
   siteTokens() hands them on as --site-head-font / --site-body-font (+ heading weight and letter spacing), and bindTokens() makes the added
   block use them: text in the body font, headings in the heading font at the site's weight. */
const GENERIC = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|inherit|initial|unset|ui-\w+|-apple-system|blinkmacsystemfont)$/i;
function famName(v: string, vars: Map<string, string>): string | undefined {
  let x = v.trim();
  for (let i = 0; i < 6 && /^var\(/.test(x); i++) { const m = x.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*([\s\S]+))?\)\s*$/); if (!m) break; x = (vars.get(m[1]) ?? m[2] ?? "").trim(); }
  for (const part of x.split(",")) { const n = part.trim().replace(/^["']|["']$/g, "").trim(); if (n && !GENERIC.test(n) && !/placeholder|var\(/i.test(n)) return n; }
  return undefined;
}
const selectorFont = (b64: string): string | undefined => {   // Framer's --font-selector: base64 of "Inter-Medium" or "GF;Instrument Serif-regular"
  try { const s = Buffer.from(b64, "base64").toString("utf8"); if (!/^[\w ;:-]{2,60}$/.test(s)) return undefined; return s.replace(/^[A-Z]{2,3};/, "").replace(/-[\w]+$/, "").trim() || undefined; } catch { return undefined; }
};
export function siteFonts(files: DraftFile[], page: string): { head?: string; body?: string; headWeight?: string; headSpacing?: string } {
  const html = files.find((f) => f.path === page && !f.b64)?.content ?? ""; const css = pageCss(files, page); if (!html) return {};
  const vars = new Map<string, string>(); for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;}{]{1,200})/g)) if (!vars.has(m[1])) vars.set(m[1], m[2].trim());
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
  const prop = (body: string, names: string) => body.match(new RegExp(`(?:^|[;\\s{])(?:${names})\\s*:\\s*([^;}]+)`, "i"))?.[1]?.replace(/!important/i, "").trim();
  const FAM = "font-family|--t-font-family|--framer-font-family", WGT = "font-weight|--t-font-weight|--framer-font-weight", LS = "letter-spacing|--t-letter-spacing|--framer-letter-spacing";
  const read = (tags: string[]) => {
    const out: { fam?: string; wgt?: string; ls?: string } = {};
    const els = [...html.matchAll(new RegExp(`<(${tags.join("|")})\\b([^>]*)>`, "gi"))].slice(0, 8);
    const take = (body: string) => { out.fam ??= ((): string | undefined => { const v = prop(body, FAM); return v ? famName(v, vars) : undefined; })(); const w = prop(body, WGT); if (w && /^\d{3}$/.test(w)) out.wgt ??= w; const l = prop(body, LS); if (l && /^-?[\d.]+(px|em)$|^normal$/.test(l)) out.ls ??= l; };
    for (const e of els) {
      const st = e[2].match(/\sstyle="([^"]*)"/i)?.[1]?.replace(/&quot;/g, '"') ?? ""; take(st);
      if (!out.fam) { const fs = st.match(/--font-selector\s*:\s*([A-Za-z0-9+/=]+)/)?.[1]; if (fs) out.fam = selectorFont(fs); }
      const cls = (e[2].match(/\sclass="([^"]*)"/i)?.[1] ?? "").split(/\s+/).filter(Boolean);
      for (const r of rules) if (!r.sel.startsWith("@") && cls.some((c) => new RegExp(`\\.${c.replace(/[^\w-]/g, "")}(?![\\w-])`).test(r.sel))) take(r.body);
      if (out.fam && out.wgt) break;
    }
    if (!out.fam) for (const r of rules) if (tags.some((t) => new RegExp(`(^|[\\s,>])${t}(?![\\w-])`, "i").test(r.sel))) take(r.body);
    return out;
  };
  const h = read(["h1", "h2"]), p = read(["p"]);
  let body = p.fam;
  if (!body) { for (const r of rules) if (/(^|[\s,])(body|html|:root)(?![\w-])/.test(r.sel)) { const v = prop(r.body, FAM); const n = v && famName(v, vars); if (n) { body = n; break; } } }
  return { head: h.fam, body: body, headWeight: h.wgt, headSpacing: h.ls };
}
const q = (f: string) => `'${f.replace(/["'\;{}<>]/g, "")}'`;   // single quotes: the value goes inside a style="..." attribute

/** The site's @font-face rules for the fonts siteFonts() found, with the font files put inline (data: links), so the section picker's previews,
 *  shown outside the site, are drawn in the site's own fonts too. One file per font (upright, the heading's weight / regular text), each up to 200 kB,
 *  because every preview tile carries them. */
export function siteFontFaces(files: DraftFile[], page: string): string {
  const f = siteFonts(files, page); const want = [f.head, f.body].filter((x): x is string => !!x).map((x) => x.toLowerCase()); if (!want.length) return "";
  const html = files.find((x) => x.path === page && !x.b64)?.content ?? "";
  const join = (dir: string, h: string) => { const out: string[] = []; for (const p of (dir + h.split(/[?#]/)[0]).split("/")) { if (p === "." || p === "") continue; if (p === "..") out.pop(); else out.push(p); } return out.join("/"); };
  const sheets: { dir: string; css: string }[] = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => ({ dir: page.includes("/") ? page.slice(0, page.lastIndexOf("/") + 1) : "", css: m[1] }));
  for (const l of html.match(/<link[^>]+rel=["']?stylesheet[^>]*>/gi) ?? []) { const h = l.match(/href=["']([^"']+)["']/i)?.[1]; if (!h || /^([a-z]+:|\/\/)/i.test(h)) continue;
    const p = join(page.includes("/") ? page.slice(0, page.lastIndexOf("/") + 1) : "", h); const file = files.find((x) => x.path === p && !x.b64); if (file) sheets.push({ dir: p.includes("/") ? p.slice(0, p.lastIndexOf("/") + 1) : "", css: file.content }); }
  const faces = sheets.flatMap((sh) => [...sh.css.matchAll(/@font-face\s*\{([^}]*)\}/gi)].map((m) => ({ sh, m, fam: m[1].match(/font-family\s*:\s*["']?([^;"']+)/i)?.[1]?.trim().toLowerCase() ?? "",
    w: m[1].match(/font-weight\s*:\s*(\d+)/i)?.[1] ?? "400", it: /font-style\s*:\s*italic/i.test(m[1]) })));
  const pick = want.map((fam, i) => { const goal = i === 0 && f.head ? (f.headWeight ?? "400") : "400"; const mine = faces.filter((x) => x.fam === fam && !x.it);
    return mine.find((x) => x.w === goal) ?? mine.sort((a, b) => Math.abs(+a.w - +goal) - Math.abs(+b.w - +goal))[0]; }).filter((x) => !!x);
  const out: string[] = [];
  for (const { sh, m } of [...new Set(pick)]) {
    let ok = true; const body = m[1].replace(/url\(\s*["']?([^"')]+)["']?\s*\)/g, (u, ref: string) => { if (/^(data:|https?:)/i.test(ref)) return u;
      const file = files.find((x) => x.path === join(sh.dir, ref)); if (!file || !file.b64 || file.content.length > 270_000) { ok = false; return u; }
      const ext = (ref.split(/[?#]/)[0].split(".").pop() ?? "woff2").toLowerCase(); return `url(data:font/${ext === "ttf" ? "ttf" : ext === "otf" ? "otf" : ext === "woff" ? "woff" : "woff2"};base64,${file.content})`; });
    if (ok) out.push(`@font-face{${body}}`);
  }
  return out.join("\n");
}

/** 16 Dec (Lumen): a copied Framer page keeps its sections in a column that centres its children, so an added section shrank to its own
 *  content width (868 of 1348 px) with bare page showing on both sides. An added section always spans the full width of where it goes. */
export function fullWidth(html: string): string {
  return html.replace(/^\s*<[a-zA-Z][\w-]*(?:"[^"]*"|'[^']*'|[^'">])*>/, (tag) => mergeStyleAttr(tag, { width: "100%", "align-self": "stretch", "box-sizing": "border-box", "flex-shrink": "0" }));
}
