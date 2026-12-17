/* MEASURED BLOCKS (15 Dec, "code first, AI only for the words"). A reference section is rebuilt from a tested block chosen BY CODE from what the
   blueprint measured (columns, card count and size, pictures, controls, panels, pinned piles), with its look set from those numbers, so the same kind
   of section always comes out right and costs nothing. The AI's only job is the words (blockwords.ts asks for every block's text in one call).
   Blocks use the shared class contract and design tokens (tokens.css, CONTRACT_CSS) plus their own .k-* rules in BLOCKS_CSS; their motion is the
   kit's (data-reveal, data-stagger, data-marquee, data-scrollwords), so the merge, the life code and the checks treat them like any agent's section.
   Nothing here copies a reference: the blueprint gives structure and numbers only, the words come from the client's brief, the photos from free sources. */
import type { BpSection, CardLook } from "./refblueprint";
import type { SlotKind } from "./teamplan";

export type BlockKind = "hero" | "split" | "cards" | "stack" | "rows" | "band" | "steps" | "pricing" | "quotes" | "faq" | "cta" | "form" | "strip" | "stats" | "logos";
export type Item = { title: string; text?: string; points?: string[]; tag?: string; meta?: string; icon?: string; href?: string };
export type BlockContent = { eyebrow?: string; heading: string; accent?: string; lede?: string; items?: Item[]; actions?: { label: string; href: string }[]; note?: string };
export type Photo = { src: string; alt: string; w?: number; h?: number };
export type BlockParams = {
  kind: BlockKind; dark: boolean; panel?: "dark" | "accent" | "photo" | null; align: "left" | "center";
  /** columns on a desktop and how many items the block holds */ cols: number; count: number;
  /** cards: a photo on each, its width/height, a frame line, numbers, a sliding row */ photo?: boolean; ratio?: number; framed?: boolean; numbered?: boolean; carousel?: boolean;
  /** split, rows and heroes: the photo's side; heroes: photo beside the text, behind it, or none */ side?: "left" | "right"; hero?: "split" | "full" | "type";
  /** rows: the photo swaps sides row by row (else it stays on `side`); cards: a small photo beside the text; any block: a full photo behind it */ alternate?: boolean; beside?: boolean; bgPhoto?: boolean;
  /** hero: an angled ribbon of moving words across its foot (the reference has one) */ ribbon?: boolean;
  /** the reference's band height and heading size, in px */ minH?: number; headPx?: number; radius?: number;
  /** the reference's own card look in this section, measured (15 Dec: "cards same as the real website") */ look?: CardLook | null; ground?: string;
};
export type Block = { key: string; params: BlockParams; content: BlockContent; photos: Photo[] };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** the heading with its accent words in the accent colour (the words must appear in the heading; anything else is ignored) */
function head(c: BlockContent, tag: "h1" | "h2" = "h2", cls = "k-h"): string {
  let h = esc(c.heading);
  const a = c.accent?.trim();
  if (a && c.heading.includes(a)) h = h.replace(esc(a), `<span class="k-acc">${esc(a)}</span>`);
  return `<${tag} class="${cls}">${h}</${tag}>`;
}
const eyebrow = (c: BlockContent) => (c.eyebrow ? `<p class="eyebrow">${esc(c.eyebrow)}</p>` : "");
const lede = (c: BlockContent, cls = "lede muted") => (c.lede ? `<p class="${cls}">${esc(c.lede)}</p>` : "");
const actions = (c: BlockContent, first = "btn--primary") => (c.actions?.length ? `<div class="actions">${c.actions.slice(0, 2).map((a, i) => `<a class="btn ${i === 0 ? first : "btn--ghost"}" href="${esc(a.href)}">${esc(a.label)}</a>`).join("")}</div>` : "");
const img = (p: Photo | undefined, lazy = true, extra = "") => (p?.src ? `<img src="${esc(p.src)}" alt="${esc(p.alt)}" width="${p.w ?? 1200}" height="${p.h ?? 900}"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'}${extra}>` : "");
const icon = (name?: string) => `<span class="ic" data-icon="${esc(name || "check")}"></span>`;
const num = (i: number) => String(i + 1).padStart(2, "0");
const sectionHead = (c: BlockContent, p: BlockParams) => (c.heading ? `<div class="sec-head k-head${p.align === "center" ? " k-head--c" : ""}">${eyebrow(c)}${head(c)}${lede(c)}</div>` : "");
const style = (p: BlockParams, extra: Record<string, string | number | undefined> = {}) => {
  const v = { "--k-cols": p.cols, "--k-ratio": p.ratio ? p.ratio.toFixed(3) : undefined, "--k-min": p.minH ? `${Math.round(p.minH)}px` : undefined, "--k-head": p.headPx ? `${Math.round(p.headPx)}px` : undefined, "--k-radius": p.radius !== undefined ? `${p.radius}px` : undefined, ...extra };
  const s = Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => `${k}:${x}`).join(";");
  return s ? ` style="${s}"` : "";
};

const lumOf = (hex: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim()); if (!m) return -1; const n = parseInt(m[1], 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
const satOf = (hex: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim()); if (!m) return 0; const n = parseInt(m[1], 16); const c = [n >> 16, (n >> 8) & 255, n & 255]; return (Math.max(...c) - Math.min(...c)) / 255; };
/** a measured card surface as a theme colour: none stays clear, a strong colour becomes the accent, near-ground becomes the surface tone */
export function surfaceOf(bg: string, ground = "#ffffff", dark = false): string | undefined {
  if (!bg || bg === "none") return "transparent";
  if (bg === "gradient") return "linear-gradient(160deg,color-mix(in srgb,var(--accent) 18%,var(--surface)),var(--surface))";
  const L = lumOf(bg), G = lumOf(ground); if (L < 0) return undefined;
  if (satOf(bg) > 0.2) return "color-mix(in srgb,var(--accent) 16%,var(--surface))";
  if (dark || G < 0.4) return L > 0.5 ? "var(--surface)" : "var(--dark-surface)";
  return L < 0.35 ? "var(--dark)" : "var(--surface)";
}
/** CSS variables that make a block's cards look like the reference's cards */
export function cardVars(look: CardLook | null | undefined, ground?: string, dark = false): Record<string, string | number | undefined> {
  if (!look) return {};
  const v: Record<string, string | number | undefined> = { "--c-radius": `${look.radius}px`, "--c-bg": surfaceOf(look.bg, ground, dark), "--c-pad": look.pad || look.bg !== "none" || look.border !== "none" ? `${Math.max(look.bg === "none" && look.border === "none" ? 0 : 16, Math.min(72, look.pad))}px` : "0px",
    "--c-border": look.border === "none" ? "0" : `${parseInt(look.border) || 1}px solid ${dark ? "var(--dark-line)" : "var(--line)"}`, "--c-shadow": look.shadow > 0 ? `0 ${Math.round(look.shadow / 3)}px ${look.shadow}px rgb(0 0 0/.${dark ? 35 : 10})` : "none", "--c-align": look.align };
  if (look.title) Object.assign(v, { "--c-title": `${look.title.px}px`, "--c-title-w": look.title.weight, "--c-title-case": look.title.upper ? "uppercase" : "none" });
  if (look.text) v["--c-text"] = `${look.text.px}px`;
  if (look.pic) Object.assign(v, { "--c-pic-ratio": look.pic.ratio.toFixed(2), "--c-pic-radius": `${look.pic.radius}px` });
  if (look.button) v["--c-btn-radius"] = `${look.button.radius}px`;
  return v;
}
const cv = (p: BlockParams) => cardVars(p.look, p.ground, p.dark);

/** The inner markup of one block (what goes inside its <section>'s .wrap, or the whole section for a hero). */
export function renderBlock(b: Block): string {
  const { params: p, content: c, photos } = b; const items = (c.items ?? []).slice(0, Math.max(1, p.count || (c.items ?? []).length));
  switch (p.kind) {
    case "hero": {
      const ph = photos[0];
      const mode = ph ? p.hero ?? "split" : "type";
      return `<div class="k-hero k-hero--${mode}${p.align === "center" && mode === "full" ? " k-hero--c" : ""}"${style(p)}>
  ${mode !== "type" ? `<figure class="k-hero__photo">${img(ph, false, mode === "full" ? ' data-parallax="0.1"' : "")}</figure>` : ""}
  <div class="wrap k-hero__in">
    <div class="k-hero__text">${eyebrow(c).replace("<p", '<p data-reveal="fade"')}${head(c, "h1", "k-hero__h").replace("<h1", '<h1 data-words')}
    ${c.lede ? `<p class="k-hero__lede" data-reveal="fade" data-delay="240">${esc(c.lede)}</p>` : ""}
    ${actions(c).replace('<div class="actions"', '<div class="actions" data-reveal="fade" data-delay="360"')}</div>
    ${items.length ? `<ul class="k-hero__list" data-stagger="fade" data-stagger-step="120">${items.slice(0, 4).map((it, i) => `<li><span>${num(i)}</span>${esc(it.title)}</li>`).join("")}</ul>` : ""}
  </div>
  ${p.ribbon ? ((ws: string[]) => `<div class="k-ribbon" aria-hidden="true"><div class="k-strip__track" data-marquee>${[...ws, ...ws, ...ws].map((w) => `<span>${esc(w)}</span><span class="k-strip__sep">/</span>`).join("")}</div></div>`)(items.length ? items.slice(0, 4).map((it) => it.title) : [c.accent || c.heading]) : ""}
</div>`;
    }
    case "split": {
      const ph = photos[0];
      return `<div class="k-split${p.side === "right" ? " k-split--flip" : ""}"${style(p)}>
  ${ph ? `<figure class="k-split__photo media">${img(ph)}</figure>` : ""}
  <div class="k-split__text stack">${eyebrow(c)}${head(c)}${lede(c)}
    ${items.length ? `<ul class="k-checks">${items.map((it) => `<li>${icon(it.icon || "check")}<span>${esc(it.title)}</span></li>`).join("")}</ul>` : ""}${actions(c)}</div>
</div>`;
    }
    case "cards": {
      const over = p.look?.pic?.where === "fill"; const card = (it: Item, i: number) => `<article class="k-card${p.photo ? " k-card--photo" : ""}${p.beside ? " k-card--beside" : ""}${over ? " k-card--over" : ""}${p.framed && !p.look ? " k-card--framed" : ""}">
    ${p.photo && photos[i] ? `<figure class="k-card__photo">${img(photos[i])}</figure>` : p.numbered ? `<span class="k-num">${num(i)}</span>` : icon(it.icon)}
    <div class="k-card__body">${it.tag ? `<p class="k-tag">${esc(it.tag)}</p>` : ""}<h3>${esc(it.title)}</h3>${it.text ? `<p>${esc(it.text)}</p>` : ""}${it.meta ? `<p class="k-meta">${esc(it.meta)}</p>` : ""}${it.href ? `<a class="link-arrow" href="${esc(it.href)}">Learn more</a>` : ""}</div>
  </article>`;
      const list = items.map(card).join("\n  ");
      return `${sectionHead(c, p)}
<div class="k-cards${p.carousel ? " k-cards--row" : ""}"${style(p, cv(p))}${p.carousel ? "" : ' data-stagger="rise" data-stagger-step="90"'}>
  ${list}
</div>${c.note ? `<p class="k-note">${esc(c.note)}</p>` : ""}`;
    }
    case "stack":
      return `${sectionHead(c, p)}
<div class="k-stack"${style(p, cv(p))}>${items.map((it, i) => `
  <article class="k-stack__card" style="--i:${i}"><div class="k-stack__text"><span class="k-num">${num(i)}</span><h3>${esc(it.title)}</h3>${it.text ? `<p>${esc(it.text)}</p>` : ""}${it.points?.length ? `<ul class="k-checks">${it.points.slice(0, 4).map((x) => `<li>${icon("check")}<span>${esc(x)}</span></li>`).join("")}</ul>` : ""}${it.href ? `<a class="btn btn--primary" href="${esc(it.href)}">Learn more</a>` : ""}</div>${photos[i] ? `<figure class="k-stack__photo">${img(photos[i])}</figure>` : ""}</article>`).join("")}
</div>`;
    case "form":
      return `<div class="k-form-wrap"${style(p, cv(p))}><div>${eyebrow(c)}${head(c)}${lede(c)}</div>
<form class="k-form" action="contact.html" method="post" data-form><label>Name<input name="name" autocomplete="name" required></label><label>Email<input type="email" name="email" autocomplete="email" required></label>${p.count > 2 ? '<label class="k-form__wide">Message<textarea name="message" rows="4"></textarea></label>' : ""}<button class="btn btn--primary" type="submit">${esc(c.actions?.[0]?.label || "Send")}</button></form></div>`;
    case "rows":
      return `${sectionHead(c, p)}
<ol class="k-rows${p.alternate ? " k-rows--alt" : ""}${p.side === "right" ? " k-rows--right" : ""}${p.framed ? " k-rows--framed" : ""}"${style(p, cv(p))}>${items.map((it, i) => `
  <li class="k-row">${photos[i] ? `<figure class="k-row__photo media">${img(photos[i])}</figure>` : ""}<div class="k-row__text"><span class="k-num">${num(i)}</span><h3>${esc(it.title)}</h3>${it.text ? `<p>${esc(it.text)}</p>` : ""}${it.href ? `<a class="btn btn--ghost" href="${esc(it.href)}">Learn more</a>` : ""}</div></li>`).join("")}
</ol>`;
    case "band": {
      const ph = photos[0];
      return `<div class="k-band${ph ? " k-band--photo" : ""}"${style(p)}>${ph ? `<figure class="k-band__photo">${img(ph, true, ' data-parallax="0.12"')}</figure>` : ""}
  <div class="k-band__in"><p class="k-band__word" data-scrollwords>${esc(c.heading)}</p>${c.lede ? `<p class="k-band__line">${esc(c.lede)}</p>` : ""}${actions(c)}</div>
</div>`;
    }
    case "steps":
      return `${sectionHead(c, p)}
<ol class="k-steps"${style(p, cv(p))} data-stagger="rise" data-stagger-step="110">${items.map((it, i) => `<li><span class="k-num">${num(i)}</span><h3>${esc(it.title)}</h3>${it.text ? `<p>${esc(it.text)}</p>` : ""}</li>`).join("")}</ol>`;
    case "pricing": {
      const hi = items.length >= 3 ? Math.floor(items.length / 2) : -1;
      return `${sectionHead(c, p)}
<div class="k-plans"${style(p, cv(p))}>${items.map((it, i) => `
  <article class="k-plan${i === hi ? " k-plan--hi" : ""}"><h3>${esc(it.title)}</h3><p class="k-plan__price">${esc(it.meta || "Price on request")}</p>${it.text ? `<p class="k-plan__text">${esc(it.text)}</p>` : ""}
    ${it.points?.length ? `<ul>${it.points.slice(0, 6).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}<a class="btn${i === hi ? "" : " btn--ghost"}" href="${esc(it.href || "contact.html")}">${esc(c.actions?.[0]?.label || "Ask about prices")}</a></article>`).join("")}
</div>${c.note ? `<p class="k-note">${esc(c.note)}</p>` : ""}`;
    }
    case "quotes":
      return `${sectionHead(c, p)}
${p.bgPhoto && photos[0] ? `<figure class="k-bgphoto">${img(photos[0])}</figure>` : ""}<div class="k-quotes"${style(p, cv(p))}>${items.map((it, i) => `<figure class="k-quote${i === 1 ? " k-quote--hi" : ""}"><p class="k-quote__k">${esc(it.tag || "")}</p><blockquote>${esc(it.title)}</blockquote>${it.text ? `<figcaption>${esc(it.text)}</figcaption>` : ""}</figure>`).join("")}</div>${c.note ? `<p class="k-note">${esc(c.note)}</p>` : ""}`;
    case "faq":
      return `${sectionHead(c, p)}
<div class="k-faq">${items.map((it, i) => `<details${i === 0 ? " open" : ""}><summary>${esc(it.title)}</summary><p>${esc(it.text ?? "")}</p></details>`).join("")}</div>`;
    case "cta":
      return `<div class="k-cta"${style(p)}><div>${eyebrow(c)}${head(c)}${lede(c)}</div>${actions(c)}</div>`;
    case "strip":
      return `<div class="k-strip" aria-hidden="true"><div class="k-strip__track" data-marquee>${[...items, ...items].map((it) => `<span>${esc(it.title)}</span><span class="k-strip__sep">/</span>`).join("")}</div></div>`;
    case "stats":
      return `${sectionHead(c, p)}
<dl class="k-stats"${style(p)}>${items.map((it) => `<div><dt>${esc(it.title)}</dt><dd>${esc(it.text ?? "")}</dd></div>`).join("")}</dl>`;
    case "logos":
      return `${sectionHead(c, p)}
<ul class="k-logos"${style(p)}>${items.map((it) => `<li>${esc(it.title)}</li>`).join("")}</ul>`;
  }
}

/** The whole <section> for a block: its ground and panel from the measurement, a hero without a .wrap (it draws its own). */
/** The <section> classes for a block, from its measured ground and panel. */
export function blockClasses(p: BlockParams): string {
  return ["sec", "k-sec", `k-sec--${p.kind}`, p.panel ? "sec--panel" : "", p.panel === "dark" || (p.dark && p.panel !== "accent") ? "sec--dark" : "", p.panel === "accent" ? "sec--accent" : ""].filter(Boolean).join(" ");
}
/** The page part of a block in the team build: the section with an empty slot inside; renderBlock's markup is the slot's fill. */
export function blockSlotSection(key: string, slotKind: string, p: BlockParams): string {
  const slot = `<div data-slot="${slotKind}" data-slot-id="${key}"></div>`;
  return p.kind === "hero" || p.kind === "strip" ? `<section class="${blockClasses(p)}" data-block="${key}">${slot}</section>` : `<section class="${blockClasses(p)}" data-block="${key}"><div class="wrap">${slot}</div></section>`;
}

export function blockSection(b: Block): string {
  const p = b.params;
  const cls = ["sec", "k-sec", `k-sec--${p.kind}`, p.panel ? "sec--panel" : "", p.panel === "dark" || (p.dark && p.panel !== "accent") ? "sec--dark" : "", p.panel === "accent" ? "sec--accent" : ""].filter(Boolean).join(" ");
  const inner = renderBlock(b);
  return p.kind === "hero" || p.kind === "strip" ? `<section class="${cls}" data-block="${b.key}">${inner}</section>` : `<section class="${cls}" data-block="${b.key}"><div class="wrap">${inner}</div></section>`;
}

/* ---------- choosing a block BY CODE from a measured reference section ---------- */
const colsOf = (layout: string) => Math.max(1, Number(/(\d+) columns/.exec(layout)?.[1] ?? 1));
/** Which block rebuilds this reference section, and how it is set (no AI). `kind` is the job the section does, as teamplan's mirror read it. */
export function chooseBlock(s: BpSection, index: number, kind?: SlotKind): BlockParams {
  const cols = colsOf(s.layout), align: BlockParams["align"] = /centred/.test(s.layout) ? "center" : "left";
  // the section's main repeated component: the biggest group of real cards (tiny groups are menus, chips and logos)
  const cards = s.groups.filter((g) => g.w >= 150 && g.h >= 90).sort((x, y) => y.n * y.w * y.h - x.n * x.w * x.h);
  const g = cards[0]; const controls = s.controls ?? []; const pictures = s.media.length;
  const look = g?.look ?? null; const has = (x: string) => !!g?.has.includes(x);
  const base = { dark: !!(s.dark || s.panel?.tone === "dark"), panel: s.panel && s.panel.tone !== "light" ? s.panel.tone : null, align, cols, count: g?.n ?? 0, minH: s.h, headPx: s.heading?.size, radius: s.panel?.radius, look, ground: s.ground } as const;
  const n = (lo: number, hi: number, x: number) => Math.max(lo, Math.min(hi, x));
  if (index === 0 || kind === "banner") {
    const list = s.groups.filter((x) => x.has.length <= 2 && x.has.includes("title")).sort((x, y) => y.n - x.n)[0];
    return { ...base, kind: "hero", hero: pictures ? (cols < 2 && s.h >= 700 ? "full" : "split") : "type", count: list ? n(3, 4, list.n) : 0, ribbon: controls.some((x) => /angled moving strip/.test(x)) };
  }
  const sideOf = (m?: string) => (m && / on the right/.test(m) ? "right" : "left") as "left" | "right";
  const small = s.media.filter((m) => !/^WIDE /.test(m)); const wide = s.media.find((m) => /^WIDE /.test(m));
  const px = (m: string) => Number(/(\d+)x\d+/.exec(m)?.[1] ?? 0);
  if (s.pin?.kind === "stack" && g) return { ...base, kind: "stack", count: n(3, 6, g.n), photo: has("picture") };
  if (controls.some((x) => /^form/.test(x))) return { ...base, kind: "form", count: Number(/form with (\d+)/.exec(controls.find((x) => /^form/.test(x)) ?? "")?.[1] ?? 3) };
  // one small picture per column (3 or more): photo cards, even when the heading reads like steps
  if (kind !== "pricing" && cols >= 3 && small.length >= cols && small.every((m) => px(m) < 520)) { const c = n(3, 5, cols); return { ...base, kind: "cards", count: n(c, 8, Math.max(g?.n ?? 0, small.length)), cols: c, photo: true, ratio: (() => { const m = /(\d+)x(\d+)/.exec(small[0]); return m ? +m[1] / +m[2] : 4 / 3; })(), framed: !look, carousel: controls.some((x) => /slider|carousel/.test(x)) || small.length > c }; }
  // a section that is only a big photo (no heading of its own) is a full-width photo band
  if (wide && !s.heading?.text && !g) return { ...base, kind: "band", count: 0, bgPhoto: true };
  // reviews over a full photo: two large panels on that photo
  if ((kind === "quotes" || has("stars")) && wide) return { ...base, kind: "quotes", count: 2, cols: 2, bgPhoto: true };
  if (kind === "faq" || controls.some((x) => /accordion/.test(x))) return { ...base, kind: "faq", count: n(4, 8, g?.n ?? 5) };
  if (kind === "pricing") { const c = n(2, 4, g?.n ?? (cols > 1 ? cols : 3)); return { ...base, kind: "pricing", count: c, cols: c }; }
  if (kind === "quotes" || has("stars")) { const c = n(2, 6, g?.n ?? 3); return { ...base, kind: "quotes", count: c, cols: n(2, 3, cols > 1 ? cols : c) }; }
  if (kind === "steps" || kind === "timeline") { const c = n(3, 5, g?.n ?? (cols > 2 ? cols : 3)); return { ...base, kind: "steps", count: c, cols: c, numbered: true }; }
  if (kind === "logos" || kind === "trust") return { ...base, kind: "logos", count: n(4, 8, g?.n ?? 6), cols: n(4, 8, g?.n ?? 6) };
  if (kind === "stats") return { ...base, kind: "stats", count: n(3, 4, g?.n ?? cols), cols: n(3, 4, g?.n ?? cols) };
  if (kind === "statement") return { ...base, kind: "band", count: 0 };
  if (controls.some((x) => /marquee|moving strip/.test(x)) && !g && !s.heading) return { ...base, kind: "strip", count: 5 };
  if (g && g.n >= 2) {
    const photo = has("picture") || (pictures >= g.n && kind !== "card-grid");
    if (photo && (g.w >= 700 || (cols <= 1 && pictures >= 3))) return { ...base, kind: "rows", count: n(2, 6, g.n), photo: true, numbered: true, side: sideOf(small[0]), alternate: new Set(small.map(sideOf)).size > 1, framed: base.dark };
    const shown = cols > 1 ? cols : Math.min(4, g.n);
    return { ...base, kind: "cards", count: n(2, 8, g.n), cols: n(2, 5, shown), photo, numbered: has("numbers") && !photo, ratio: g.h > 0 ? g.w / g.h : undefined, framed: !look, carousel: controls.some((x) => /slider|carousel/.test(x)) || g.n > shown };
  }
  // no measured cards: the column count and the pictures tell the shape
  if (cols === 2 && small.length >= 3 && small.every((m) => px(m) < 280)) return { ...base, kind: "cards", count: n(2, 6, small.length), cols: 2, photo: true, beside: true, ratio: 1, framed: true };
  if (kind === "posts" || (cols >= 3 && pictures >= cols) || (cols === 2 && pictures >= 3)) { const c = n(2, 4, cols > 1 ? cols : 3); return { ...base, kind: "cards", count: n(c, 6, pictures || c), cols: c, photo: pictures > 0, ratio: 4 / 3 }; }
  if (cols <= 1 && small.length >= 3) return { ...base, kind: "rows", count: n(2, 5, small.length), photo: true, numbered: true, side: sideOf(small[0]), alternate: new Set(small.map(sideOf)).size > 1, framed: base.dark };
  if (cols >= 3) return { ...base, kind: "cards", count: cols, cols, framed: true };
  if (pictures && (cols >= 2 || kind === "story" || kind === "dashboard")) return { ...base, kind: "split", count: 3, side: small.length ? sideOf(small[0]) : index % 2 ? "right" : "left" };
  if (pictures) return { ...base, kind: align === "center" && s.h >= 700 ? "band" : "split", count: 3, side: small.length ? sideOf(small[0]) : index % 2 ? "right" : "left" };
  if ((s.buttons?.length ?? 0) > 0 && s.h < 700) return { ...base, kind: "cta", count: 0 };
  return { ...base, kind: (s.heading?.text.length ?? 0) > 50 ? "band" : "cta", count: 0 };
}

/** What the words call must write for a block: kept small so one AI call can fill a whole site. */
export function wordsNeed(p: BlockParams): string {
  const n = p.count;
  switch (p.kind) {
    case "hero": return `eyebrow, heading (the page's one promise, 4 to 9 words), accent (1 to 3 words of the heading), lede (1 sentence), actions (2)${n ? `, items (${n} short service names)` : ""}`;
    case "split": return "eyebrow, heading, accent, lede (2 sentences), items (3 short ticked points), actions (1)";
    case "cards": return `eyebrow, heading, accent, lede (optional), items (${n}: title 2 to 4 words, text 1 sentence${p.photo ? "" : ", icon (a Lucide icon name)"})`;
    case "rows": return `eyebrow, heading, items (${n}: title 2 to 5 words, text 2 sentences)`;
    case "band": return "heading (a 3 to 8 word statement), lede (1 sentence)";
    case "steps": return `eyebrow, heading, accent, items (${n}: title 1 to 3 words, text 1 sentence)`;
    case "pricing": return `eyebrow, heading, lede, items (${n}: title, meta = a real price from the brief or "Price on request", points (3 to 5 inclusions)), actions (1), note (optional)`;
    case "quotes": return `eyebrow, heading, items (${n}: title = a real quote from the brief, text = who said it; if the brief has no quotes, title = a true sentence about what a customer gets and text = what it is about, never a name), note (optional)`;
    case "faq": return `eyebrow, heading, items (${n}: title = a question customers ask, text = an honest short answer from the brief, "ask us" where it is silent)`;
    case "cta": return "eyebrow, heading, accent, lede (1 sentence), actions (1)";
    case "strip": return `items (${Math.max(3, n)}: 2 to 5 word phrases about the business)`;
    case "stats": return `heading, items (${n}: title = a real figure from the brief, text = what it counts); leave the block out if the brief has no figures`;
    case "logos": return `heading, items (${n}: names of real partners or tools from the brief); leave the block out if the brief has none`;
    case "stack": return `eyebrow, heading, items (${n}: title 2 to 4 words, text 2 sentences, points (3 short inclusions))`;
    case "form": return "eyebrow, heading, accent, lede (1 sentence), actions (1: the send button's label)";
  }
}

export const BLOCKS_CSS = `/* measured blocks (code) */
.k-acc{color:var(--accent-text,var(--accent))}
.k-head{max-width:780px;margin-bottom:var(--space-block)}.k-head--c{text-align:center;margin-left:auto;margin-right:auto}
.k-head .k-h,.k-split .k-h,.k-cta .k-h{font-size:clamp(34px,min(5vw,var(--k-head,64px)),var(--k-head,64px));margin:8px 0 14px}
.k-sec--hero{padding:0}.k-sec--strip{padding:0;overflow:hidden}
.k-hero{position:relative;min-height:min(var(--k-min,820px),100svh);display:flex;align-items:center;overflow:hidden;background:var(--dark);color:var(--dark-ink)}
.k-hero--type{background:var(--ground);color:var(--ink)}
.k-hero__photo{position:absolute;margin:0;overflow:hidden}.k-hero__photo img{width:100%;height:100%;object-fit:cover}
.k-hero--split .k-hero__photo{inset:0 0 0 45%}.k-hero--split .k-hero__photo::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,var(--dark) 0%,color-mix(in srgb,var(--dark) 40%,transparent) 30%,transparent 65%)}
.k-hero--full .k-hero__photo{inset:0}.k-hero--full .k-hero__photo::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgb(0 0 0/.25),rgb(0 0 0/.65))}
.k-hero--c .k-hero__text{margin:0 auto;text-align:center}.k-hero--c .actions{justify-content:center}.k-hero--c .k-hero__lede{margin-left:auto;margin-right:auto}
.k-hero__in{position:relative;z-index:1;width:100%;padding-top:96px;padding-bottom:72px}
.k-hero__text{max-width:760px}.k-hero--full .k-hero__text{max-width:900px}
.k-hero__h{font-size:clamp(48px,9vw,var(--k-head,var(--h1)));line-height:.92;margin:12px 0 22px}
.k-hero__lede{font-size:calc(var(--body) * 1.15);max-width:46ch;margin:0 0 28px;opacity:.85}
.k-hero__list{list-style:none;margin:56px 0 0;padding:0;max-width:520px;border-top:1px solid color-mix(in srgb,currentColor 18%,transparent)}
.k-hero__list li{display:flex;gap:18px;align-items:baseline;padding:14px 0;border-bottom:1px solid color-mix(in srgb,currentColor 18%,transparent);font-family:var(--font-head);text-transform:var(--label-case);font-size:22px}
.k-hero__list span{font-family:var(--font-label);font-size:13px;color:var(--accent-text,var(--accent));letter-spacing:.12em}
.k-split{display:grid;grid-template-columns:1fr 1fr;gap:clamp(32px,5vw,72px);align-items:center}
.k-split--flip .k-split__photo{order:2}
.k-split__photo{aspect-ratio:var(--k-ratio,4/5);border-radius:var(--k-radius,var(--radius));overflow:hidden;margin:0}.k-split__photo img{width:100%;height:100%;object-fit:cover}
.k-checks{list-style:none;padding:0;margin:4px 0 8px;display:grid;gap:12px}.k-checks li{display:flex;gap:12px;align-items:center;font-weight:600}.k-checks .ic{width:20px;height:20px;color:var(--accent-text,var(--accent));flex:none}
.k-cards{display:grid;grid-template-columns:repeat(var(--k-cols,3),minmax(0,1fr));gap:20px}
.k-cards--row{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:12px;scrollbar-width:thin}
.k-cards--row>.k-card{flex:0 0 calc((100% - 20px * (var(--k-cols,3) - 1)) / var(--k-cols,3));scroll-snap-align:start}
.k-card{display:flex;flex-direction:column;gap:14px;border-radius:var(--c-radius,var(--k-radius,var(--radius)));background:var(--c-bg,var(--surface));border:var(--c-border,0);box-shadow:var(--c-shadow,none);padding:var(--c-pad,var(--card-pad));text-align:var(--c-align,left);overflow:hidden;transition:translate .35s ease,border-color .3s ease}
.sec--dark .k-card{background:var(--c-bg,var(--dark-surface))}
.k-card--framed{border:1px solid var(--line);background:transparent}.sec--dark .k-card--framed{border-color:var(--dark-line);background:transparent}
.k-card--photo{padding:0;overflow:hidden}.k-card--photo .k-card__body{padding:0 var(--c-pad,var(--card-pad)) var(--c-pad,var(--card-pad))}.k-card--photo[style*='--c-pad:0px'] .k-card__body,.k-card--photo .k-card__body:only-child{padding-top:14px}
.k-card--over{position:relative;color:#fff;min-height:calc(100% + 0px)}.k-card--over .k-card__photo{position:absolute;inset:0;aspect-ratio:auto}.k-card--over .k-card__photo::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 45%,rgb(0 0 0/.75))}.k-card--over .k-card__body{position:relative;margin-top:auto;padding:var(--card-pad)}.k-card--over p{color:rgb(255 255 255/.8)!important}.k-cards .k-card--over{aspect-ratio:var(--c-pic-ratio,3/4)}
.k-card__photo{margin:0;aspect-ratio:var(--c-pic-ratio,var(--k-ratio,4/3));border-radius:var(--c-pic-radius,0);overflow:hidden}.k-card__photo img{width:100%;height:100%;object-fit:cover;transition:scale .6s cubic-bezier(.2,.7,.2,1)}
.k-card:hover .k-card__photo img{scale:1.05}.k-card--framed:hover{border-color:var(--accent)}
.k-card .ic{width:36px;height:36px;color:var(--accent-text,var(--accent))}
.k-card h3,.k-stack h3,.k-steps h3,.k-plan h3,.k-row h3{font-size:var(--c-title,var(--h3));font-weight:var(--c-title-w,inherit);text-transform:var(--c-title-case,none);margin:0}.k-card p{margin:0;color:var(--muted);font-size:var(--c-text,inherit)}
.k-sec .btn{border-radius:var(--c-btn-radius,var(--btn-radius,999px))}.sec--dark .k-card p{color:var(--dark-muted)}
.k-tag{font-family:var(--font-label);text-transform:var(--label-case);letter-spacing:.1em;font-size:12px;color:var(--accent-text,var(--accent))!important}
.k-num{font-family:var(--font-head);font-size:clamp(44px,5vw,72px);line-height:1;color:transparent;-webkit-text-stroke:1px color-mix(in srgb,currentColor 45%,transparent);display:block}
.k-rows{list-style:none;padding:0;margin:0;display:grid;gap:clamp(40px,6vw,80px)}
.k-row{display:grid;grid-template-columns:minmax(0,1.1fr) 1fr;gap:clamp(28px,5vw,64px);align-items:center}
.k-rows--alt .k-row:nth-child(even) .k-row__photo,.k-rows--right .k-row__photo{order:2}.k-rows--alt.k-rows--right .k-row:nth-child(even) .k-row__photo{order:0}
.k-rows--framed .k-row{background:var(--c-bg,var(--surface));border:1px solid var(--line);padding:clamp(18px,2.4vw,32px);border-radius:var(--c-radius,var(--radius))}.sec--dark .k-rows--framed .k-row{background:var(--dark-surface);border-color:var(--dark-line)}
.k-rows--framed .k-row__text{position:relative}.k-rows--framed .k-num{position:absolute;top:0;right:0}
.k-card--beside{flex-direction:row;align-items:center;padding:16px}.k-card--beside .k-card__photo{flex:0 0 38%;aspect-ratio:1;border-radius:calc(var(--c-radius,var(--radius)) * .6)}.k-card--beside .k-card__body{padding:0 0 0 4px}
.k-sec:has(>.wrap>.k-bgphoto),.k-sec:has(>.k-bgphoto){position:relative;overflow:hidden}.k-bgphoto{position:absolute;inset:0;margin:0;z-index:0}.k-bgphoto img{width:100%;height:100%;object-fit:cover;opacity:.45}.k-bgphoto~*{position:relative;z-index:1}
.k-quotes{position:relative}
.k-row__photo{aspect-ratio:var(--k-ratio,6/5);border-radius:var(--k-radius,var(--radius));overflow:hidden;margin:0}.k-row__photo img{width:100%;height:100%;object-fit:cover}
.k-row h3{font-size:clamp(28px,3.4vw,48px);margin:10px 0 12px}.k-row p{color:var(--muted);max-width:46ch;line-height:1.6}.sec--dark .k-row p{color:var(--dark-muted)}
.k-band{position:relative;min-height:min(var(--k-min,560px),90svh);display:grid;place-items:center;text-align:center;overflow:hidden;border-radius:var(--k-radius,0)}
.k-band__photo{position:absolute;inset:0;margin:0}.k-band__photo img{width:100%;height:100%;object-fit:cover}.k-band--photo .k-band__photo::after{content:"";position:absolute;inset:0;background:rgb(0 0 0/.45)}
.k-band__in{position:relative;padding:64px 24px}.k-band--photo{color:#fff}
.k-band__word{font-family:var(--font-head);text-transform:var(--label-case);font-size:clamp(56px,11vw,180px);line-height:.88;margin:0;max-width:14ch;margin-inline:auto}
.k-band__line{max-width:48ch;margin:24px auto 0;opacity:.85}
.k-steps{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(var(--k-cols,3),minmax(0,1fr));gap:20px}
.k-steps li{border:1px solid var(--line);border-radius:var(--k-radius,var(--radius));padding:var(--card-pad)}.sec--dark .k-steps li{border-color:var(--dark-line)}
.k-steps h3{font-size:var(--h3);margin:18px 0 10px}.k-steps p{margin:0;color:var(--muted)}.sec--dark .k-steps p{color:var(--dark-muted)}
.k-plans{display:grid;grid-template-columns:repeat(var(--k-cols,3),minmax(0,1fr));gap:20px;align-items:stretch}
.k-plan{border:1px solid var(--line);border-radius:var(--k-radius,var(--radius));padding:clamp(24px,3vw,40px);display:flex;flex-direction:column;gap:16px}.sec--dark .k-plan{border-color:var(--dark-line)}
.k-plan h3{font-size:var(--h3);margin:0}.k-plan__price{font-family:var(--font-label);text-transform:var(--label-case);letter-spacing:.06em;margin:0;opacity:.75}
.k-plan ul{list-style:none;padding:0;margin:0;display:grid;gap:10px;flex:1}.k-plan li::before{content:"✓";color:var(--accent-text,var(--accent));margin-right:10px}
.k-plan--hi{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}.k-plan--hi li::before{color:inherit}.k-plan--hi .btn{background:var(--accent-ink);color:var(--accent)}
.k-plan .btn{justify-content:center}
.k-quotes{display:grid;grid-template-columns:repeat(var(--k-cols,2),minmax(0,1fr));gap:20px}
.k-quote{margin:0;border:1px solid var(--line);border-radius:var(--k-radius,var(--radius));padding:clamp(24px,3vw,40px);display:grid;gap:16px;align-content:start}.sec--dark .k-quote{border-color:var(--dark-line)}
.k-quote blockquote{margin:0;font-size:clamp(18px,1.8vw,22px);line-height:1.45}.k-quote figcaption{opacity:.7;font-size:14px}
.k-quote__k{margin:0;font-family:var(--font-head);text-transform:var(--label-case);font-size:28px}
.k-quote--hi{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
.k-faq{display:grid;border-top:1px solid var(--line)}.sec--dark .k-faq,.sec--dark .k-faq details{border-color:var(--dark-line)}
.k-faq details{border-bottom:1px solid var(--line);padding:22px 0}
.k-faq summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:16px;font-family:var(--font-head);font-size:clamp(20px,2.2vw,28px)}
.k-faq summary::-webkit-details-marker{display:none}.k-faq summary::after{content:"+";color:var(--accent-text,var(--accent))}.k-faq details[open] summary::after{content:"–"}
.k-faq p{margin:12px 0 0;max-width:68ch;color:var(--muted)}.sec--dark .k-faq p{color:var(--dark-muted)}
.k-cta{display:flex;justify-content:space-between;align-items:center;gap:32px;flex-wrap:wrap}
.k-hero:has(.k-ribbon) .k-hero__in{padding-bottom:140px}
.k-ribbon{position:absolute;left:-40px;right:-40px;bottom:36px;z-index:2;rotate:-2.5deg;background:var(--accent);color:var(--accent-ink);padding:14px 0;overflow:hidden}
.k-ribbon .k-strip__track{font-size:clamp(22px,2.6vw,36px)}
.k-strip{background:var(--accent);color:var(--accent-ink);rotate:-2deg;margin:48px -40px;padding:16px 0;overflow:hidden}
.k-strip__track{display:flex;gap:28px;white-space:nowrap;font-family:var(--font-head);text-transform:var(--label-case);font-size:clamp(28px,3.4vw,44px);line-height:1}
.k-strip__sep{opacity:.6}
.k-stats{display:grid;grid-template-columns:repeat(var(--k-cols,4),minmax(0,1fr));gap:20px;margin:0}.k-stats dt{font-family:var(--font-head);font-size:clamp(40px,5vw,72px);line-height:1}.k-stats dd{margin:8px 0 0;opacity:.75}
.k-logos{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(var(--k-cols,6),minmax(0,1fr));gap:16px;align-items:center}.k-logos li{text-align:center;font-family:var(--font-head);opacity:.7;font-size:20px}
.k-stack{display:grid;gap:24px}
.k-stack__card{position:sticky;top:calc(96px + var(--i) * 18px);display:grid;grid-template-columns:1fr 1fr;gap:clamp(24px,4vw,56px);align-items:stretch;min-height:min(var(--k-min-card,640px),80svh);border-radius:var(--c-radius,var(--radius));background:var(--c-bg,var(--surface));border:var(--c-border,0);padding:var(--c-pad,var(--card-pad));box-shadow:0 -12px 40px rgb(0 0 0/.06)}
.sec--dark .k-stack__card{background:var(--c-bg,var(--dark-surface))}
.k-stack__text{display:flex;flex-direction:column;gap:16px}.k-stack__text .btn{margin-top:auto;align-self:flex-start}
.k-stack__photo{margin:0;border-radius:calc(var(--c-radius,var(--radius)) * .6);overflow:hidden}.k-stack__photo img{width:100%;height:100%;object-fit:cover}
.k-form-wrap{display:grid;grid-template-columns:1fr 1fr;gap:clamp(24px,5vw,72px);align-items:start}
.k-form{display:grid;grid-template-columns:1fr 1fr;gap:14px}.k-form label{display:grid;gap:6px;font-size:14px;font-weight:600}.k-form__wide,.k-form button{grid-column:1/-1}
.k-form input,.k-form textarea{font:inherit;padding:14px 16px;border-radius:calc(var(--radius) * .6);border:1px solid var(--line);background:var(--ground);color:var(--ink)}
.sec--dark .k-form input,.sec--dark .k-form textarea{background:var(--dark-surface);border-color:var(--dark-line);color:var(--dark-ink)}
.k-note{opacity:.6;font-size:14px;margin-top:20px}
@media (max-width:900px){.k-split,.k-row,.k-stack__card,.k-form-wrap{grid-template-columns:1fr}.k-stack__card{position:relative;top:auto}.k-split--flip .k-split__photo,.k-row:nth-child(even) .k-row__photo{order:0}
.k-cards,.k-steps,.k-plans,.k-quotes{grid-template-columns:repeat(2,minmax(0,1fr))}.k-stats{grid-template-columns:repeat(2,1fr)}.k-logos{grid-template-columns:repeat(3,1fr)}
.k-cards--row>.k-card{flex-basis:70%}.k-hero--split .k-hero__photo{inset:0;opacity:.5}.k-hero--split .k-hero__photo::after{background:linear-gradient(180deg,transparent,var(--dark) 92%)}}
@media (max-width:600px){.k-cards,.k-steps,.k-plans,.k-quotes{grid-template-columns:1fr}.k-cards--row>.k-card{flex-basis:85%}.k-hero__list li{font-size:18px}}
`;
