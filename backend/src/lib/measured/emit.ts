/* MEASURED REBUILD, step 2: write clean code. The captured tree (capture.ts) becomes plain HTML with readable class names (s3-title, s3-card, s3-pic) and ONE
   stylesheet, css/style.css. Sizes are written relative to the parent (percentages, aspect ratios, flex shares) so the page keeps the reference's proportions at
   other widths; big type is fluid (clamp). Identical rules are merged, so repeated cards share one class. No reference file, picture or script is copied:
   pictures become placeholders of the same shape and every text is a SLOT, filled by the caller (the client's words; the reference's words only for an
   internal accuracy test that is never published). */
import type { IRNode, Site } from "./ir";
import { motionScript } from "./motion";
type MNode = IRNode;

export type Slot = { id: string; section: string; role: string; ref: string; chars: number; level?: number };
export type Emitted = { html: string; css: string; js: string; slots: Slot[]; stats: { sections: number; classes: number; nodes: number; rules: number } };
type Box = { x: number; y: number; w: number; h: number; pl: number; pr: number; pt: number; pb: number };

const px = (v?: string) => (v ? parseFloat(v) || 0 : 0);
const r2 = (n: number) => Math.round(n * 100) / 100;
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attr = (t: string) => esc(t).replace(/"/g, "&quot;");
const famOf = (f?: string) => (f ?? "").split(",")[0].replace(/["']/g, "").replace(/ Variable$/, "").trim();
const FALLBACK: Record<string, string> = { serif: "Georgia, serif", sans: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif", display: "Impact, 'Arial Narrow', sans-serif" };
const stackOf = (f?: string) => { const n = famOf(f); if (!n || /^(sans-serif|serif|system-ui)$/i.test(n)) return FALLBACK.sans; const kind = /anton|oswald|bebas|league gothic|impact/i.test(n) ? "display" : /fraunces|serif|garamond|playfair|lora|cormorant|georgia/i.test(n) ? "serif" : "sans"; return `"${n}", ${FALLBACK[kind]}`; };
const boxOf = (n: MNode): Box => ({ x: n.r[0], y: n.r[1], w: n.r[2], h: n.r[3], pl: px(n.s.paddingLeft), pr: px(n.s.paddingRight), pt: px(n.s.paddingTop), pb: px(n.s.paddingBottom) });
const textOf = (n: MNode) => (n.runs ?? []).map((r) => r.t).join("");
const hasText = (n: MNode): boolean => !!n.runs?.length || !!n.c?.some(hasText);
const flowKids = (n: MNode) => (n.c ?? []).filter((k) => k.s.position !== "absolute" && k.s.position !== "fixed");
const isRow = (n: MNode) => /flex/.test(n.s.display ?? "") && (n.s.flexDirection ?? "row").startsWith("row");
const isCol = (n: MNode) => /flex/.test(n.s.display ?? "") && (n.s.flexDirection ?? "row").startsWith("column");
const hasLook = (n: MNode) => !!(n.s.backgroundColor || n.s.backgroundImage || n.s.boxShadow || n.s.borderTopStyle || n.s.borderBottomStyle);

/** the declarations that build the look of a node (type, colours, borders, corners), shared by every kind */
function lookDecl(s: Record<string, string>, d: string[]) {
  if (s.backgroundColor) d.push(`background-color:${s.backgroundColor}`);
  if (s.backgroundImage) d.push(s.backgroundImage === "url" ? "background-color:var(--pic)" : `background-image:${s.backgroundImage}`);
  const rad = [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius].map((v) => v ?? "0px");
  if (rad.some((v) => px(v) > 0)) d.push(`border-radius:${new Set(rad).size === 1 ? rad[0] : rad.join(" ")}`);
  for (const side of ["Top", "Right", "Bottom", "Left"]) { const w = s[`border${side}Width`], st = s[`border${side}Style`]; if (w && st && st !== "none") d.push(`border-${side.toLowerCase()}:${w} ${st} ${s[`border${side}Color`] ?? "currentColor"}`); }
  if (s.boxShadow) d.push(`box-shadow:${s.boxShadow}`);
  // an opacity with many decimals (0.0217008) was caught in the middle of a fade or a looping demo: the part is shown whole, as the reference shows it once the motion ends
  if (s.opacity && !/\.\d{3,}/.test(s.opacity)) d.push(`opacity:${s.opacity}`);
  if (s.overflow && s.overflow !== "visible") d.push(`overflow:${s.overflow === "clip" ? "hidden" : s.overflow}`);
  if (s.backdropFilter) d.push(`backdrop-filter:${s.backdropFilter}`);
  if (s.mixBlendMode) d.push(`mix-blend-mode:${s.mixBlendMode}`);
  if (s.zIndex) d.push(`z-index:${s.zIndex}`);
}
function typeDecl(s: Record<string, string>, d: string[], vw = 1440) {
  if (s.fontFamily) d.push(`font-family:${stackOf(s.fontFamily)}`);
  const fs = px(s.fontSize);
  if (fs) d.push(fs >= 32 ? `font-size:clamp(${Math.round(Math.max(16, fs * 0.42))}px, ${r2((fs / vw) * 100)}vw, ${fs}px)` : `font-size:${fs}px`);
  if (s.fontWeight && s.fontWeight !== "400") d.push(`font-weight:${s.fontWeight}`);
  if (s.fontStyle) d.push(`font-style:${s.fontStyle}`);
  if (s.lineHeight && s.lineHeight !== "normal") d.push(`line-height:${fs ? r2(px(s.lineHeight) / fs) : s.lineHeight}`);
  if (s.letterSpacing) d.push(`letter-spacing:${fs ? `${r2(px(s.letterSpacing) / fs)}em` : s.letterSpacing}`);
  if (s.textTransform) d.push(`text-transform:${s.textTransform}`);
  if (s.textAlign && s.textAlign !== "start") d.push(`text-align:${s.textAlign}`);
  if (s.color) d.push(`color:${s.color}`);
  if (s.textDecorationLine) d.push(`text-decoration:${s.textDecorationLine}`);
}
/** at another width, the desktop declarations that are not set again there are put back to their initial value first */
const resetFor = (desk: string, bp: string) => { const have = new Set(bp.split(";").map((x) => x.split(":")[0])); const props = [...new Set(desk.split(";").map((x) => x.split(":")[0]).filter((p) => p && !have.has(p) && !/^(animation|transition|font-family|color|background-color|border|box-shadow)/.test(p)))]; return props.map((p) => `${p}:initial;`).join(""); };
/** a timing function that is safe to write: balanced brackets, nothing else (a broken one would swallow the rest of the stylesheet) */
const safeEase = (e: string) => (/^(linear|ease|ease-in|ease-out|ease-in-out|step-start|step-end|cubic-bezier\([-\d.\s,]+\)|steps\([\d\s,a-z-]+\))$/i.test(e.trim()) ? e.trim() : "ease");
const flowFix = (v: string) => v.replace(/\bflow-start\b/g, "flex-start").replace(/\bflow-end\b/g, "flex-end");
function layoutDecl(s: Record<string, string>, d: string[]) {
  if (s.display && s.display !== "block") d.push(`display:${s.display}`);
  if (s.flexDirection) d.push(`flex-direction:${s.flexDirection}`);
  if (s.flexWrap) d.push(`flex-wrap:${s.flexWrap}`);
  if (s.justifyContent) d.push(`justify-content:${flowFix(s.justifyContent)}`);
  if (s.alignItems) d.push(`align-items:${flowFix(s.alignItems)}`);
  if (s.alignContent) d.push(`align-content:${flowFix(s.alignContent)}`);
  if (s.rowGap || s.columnGap) d.push(`gap:${s.rowGap ?? "0px"} ${s.columnGap ?? "0px"}`);
  if (s.gridTemplateColumns) d.push(`grid-template-columns:${gridCols(s.gridTemplateColumns)}`);
  const pad = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map((v) => v ?? "0px");
  if (pad.some((v) => px(v) > 0)) d.push(`padding:${pad.join(" ")}`);
}
/** "328px 328px 328px" -> repeat(3, 1fr); unequal tracks -> fr shares, so the grid follows its container */
function gridCols(v: string): string {
  const parts = v.split(/\s+/).map(px).filter((n) => n > 0); if (!parts.length) return v;
  if (parts.every((p) => Math.abs(p - parts[0]) < 2)) return `repeat(${parts.length}, minmax(0, 1fr))`;
  const min = Math.min(...parts); return parts.map((p) => `minmax(0, ${r2(p / min)}fr)`).join(" ");
}

export type EmitOptions = { title?: string; lang?: string;
  /** the client's words for a text slot (undefined keeps the JSON's own text) */ words?: (slot: Slot) => string | undefined;
  /** the address of the picture for an image slot (undefined keeps a placeholder of the same shape) */ image?: (id: string) => string | undefined;
  /** the client's name (text logo, form subject) and logo picture address */ brand?: string; logo?: string;
  /** where form messages go when there is no form service: an email address (the form opens the visitor's mail app) */ email?: string;
  /** token colours to use instead of the measured ones, e.g. { primary: "#80013f" } */ colors?: Record<string, string> };
export function emitPage(site: Site, o: EmitOptions = {}): Emitted {
  const cap = site.page;
  const rules = new Map<string, string>();          // class -> declarations
  const byBody = new Map<string, string>();         // role|declarations -> class (identical rules share a class)
  const used = new Map<string, number>();
  const media: string[] = [];                       // rules for phones and small tablets
  const slots: Slot[] = []; let nodes = 0;
  // other widths (tablet, phone): the same declarations are built from the boxes and styles measured there
  const bpKeys = Object.keys(site.responsive ?? {}).sort((a, b) => site.responsive[b].edge - site.responsive[a].edge);
  const bpRules = new Map<string, Map<string, string>>(); const setBp = (k: string, cls: string, body: string) => { const m = bpRules.get(k) ?? new Map<string, string>(); m.set(cls, body); bpRules.set(k, m); };
  const views = new Map<string, MNode>();
  const viewOf = (n: MNode, k: string): MNode => {
    const key = `${k}|${n.id}`; const have = views.get(key); if (have) return have; const bp = site.responsive[k]; const m = bp.nodes[n.id];
    const sx = bp.width / VW; const v: MNode = { ...n, r: m && !m.hidden ? m.r : [Math.round(n.r[0] * sx), n.r[1], Math.round(n.r[2] * sx), n.r[3]], s: m && !m.hidden ? m.s : n.s };
    views.set(key, v); v.c = n.c?.map((c) => viewOf(c, k)); return v;
  };
  const bpDeclOf = (n: MNode, p: MNode | null, k: string): string => { const m = site.responsive[k].nodes[n.id]; if (m?.hidden) return "display:none"; return declOf(viewOf(n, k), p ? viewOf(p, k) : null, site.responsive[k].width).join(";"); }; const nodeClass = new Map<string, string>(); const hoverRules: string[] = [];
  const VW = cap.width;

  const name = (role: string, body: string, key0?: string) => {
    const key = `${role}|${key0 ?? body}`; const have = byBody.get(key); if (have) return have;
    const n = (used.get(role) ?? 0) + 1; used.set(role, n); const cls = n === 1 ? role : `${role}-${n}`;
    rules.set(cls, body); byBody.set(key, cls); return cls;
  };
  const roleWord = (n: MNode, parent: MNode | null): string => {
    if (n.kind === "img") return "pic"; if (n.kind === "svg") return "icon"; if (n.kind === "video") return "media"; if (n.kind === "input") return "field"; if (n.kind === "hr") return "rule";
    if (n.kind === "link" || n.kind === "button") return n.s.backgroundColor || n.s.borderTopStyle ? "btn" : "link";
    if (n.kind === "text") return n.level ? "title" : px(n.s.fontSize) >= 28 ? "title" : px(n.s.fontSize) <= 13 ? "label" : "text";
    if (n.r[2] > VW * 1.4) return "strip";
    if (hasLook(n)) return "card";
    if (n.s.display === "grid") return "grid"; if (isRow(n)) return "row"; if (isCol(n)) return "col";
    return parent ? "box" : "part";
  };

  /** how a child sits in its parent: width share, height or aspect ratio, absolute placement */
  const placeDecl = (n: MNode, p: MNode | null, d: string[]) => {
    if (!p) return;
    const pb = boxOf(p), b = boxOf(n); const pw = Math.max(1, pb.w - pb.pl - pb.pr);
    if (n.s.position === "absolute") {
      d.push("position:absolute", `left:${r2(((b.x - pb.x) / Math.max(1, pb.w)) * 100)}%`, `top:${r2(((b.y - pb.y) / Math.max(1, pb.h)) * 100)}%`);
      d.push(b.w > pb.w * 1.05 ? `width:${b.w}px` : `width:${r2((b.w / Math.max(1, pb.w)) * 100)}%`);
      if (!hasText(n) || n.kind === "img") d.push(`height:${r2((b.h / Math.max(1, pb.h)) * 100)}%`);
      return;
    }
    if (n.s.position === "sticky") d.push("position:sticky", `top:${n.s.top ?? "0px"}`);
    if (n.s.position === "relative" || (n.c ?? []).some((k) => k.s.position === "absolute")) { if (n.s.position !== "sticky") d.push("position:relative"); }
    const grow = px(n.s.flexGrow);
    if (isRow(p)) {
      if (grow > 0) d.push(`flex:${grow} 1 0`, "min-width:0");
      // short labels and buttons keep their size; a sentence (over 40 characters) may shrink and wrap but never grows past its measured width, so a longer client text wraps instead of running off the page
      else if ((n.kind === "text" || n.kind === "link" || n.kind === "button") && b.w < pw * 0.6) d.push(...(textOf(n).length > 40 ? [`flex:0 1 ${b.w}px`, "min-width:0", `max-width:${b.w}px`] : ["flex:0 0 auto"]));
      else if (n.kind === "svg") d.push(`flex:0 0 ${b.w}px`);
      else d.push(`flex:0 1 ${r2((b.w / pw) * 100)}%`, "min-width:0");
    } else if (p.s.display !== "grid" && Math.abs(b.w - pw) <= 2 && n.kind !== "svg" && n.kind !== "text") {
      d.push("width:100%");   // fills its parent: say so, or a centred column shrinks it to its content
    } else if (p.s.display !== "grid" && Math.abs(b.w - pw) > 2 && n.kind !== "svg") {
      if (n.kind === "text" || n.kind === "link" || n.kind === "button") { if (b.w < pw * 0.98 && textOf(n).length > 40) d.push(`max-width:${r2((b.w / pw) * 100)}%`); }
      else d.push(`width:${r2((b.w / pw) * 100)}%`);
    }
    if (n.s.alignSelf) d.push(`align-self:${n.s.alignSelf}`);
    if (n.s.gridColumnStart && n.s.gridColumnStart !== "auto") d.push(`grid-column:${n.s.gridColumnStart}${n.s.gridColumnEnd && n.s.gridColumnEnd !== "auto" ? ` / ${n.s.gridColumnEnd}` : ""}`);
    if (n.s.gridRowStart && n.s.gridRowStart !== "auto") d.push(`grid-row:${n.s.gridRowStart}${n.s.gridRowEnd && n.s.gridRowEnd !== "auto" ? ` / ${n.s.gridRowEnd}` : ""}`);
    // height: pictures and boxes without flowing content keep their shape; a box taller than its content keeps its height
    if (n.kind === "img" || n.kind === "video" || (!n.runs && n.kind !== "svg" && !flowKids(n).length)) { if (b.h > 0) d.push(`aspect-ratio:${b.w} / ${b.h}`); }
    else if (n.kind === "box" && n.c?.length) {
      const fk = flowKids(n); const bottom = fk.length ? Math.max(...fk.map((k) => k.r[1] + k.r[3])) : b.y; const top = fk.length ? Math.min(...fk.map((k) => k.r[1])) : b.y;
      const content = bottom - top + b.pt + b.pb; if (b.h > content + 12 && grow === 0) d.push(`min-height:${b.h}px`);
      // a clipping box shorter than its content keeps its measured height, so what it hides stays hidden (a phone menu folded inside its bar)
      else if (/^(clip|hidden)$/.test(n.s.overflow ?? "") && content > b.h + 12) d.push(`height:${b.h}px`);
    }
  };

  /** every declaration of one node at one width: layout, type, look, its place in its parent, and what its kind needs */
  const declOf = (n: MNode, p: MNode | null, vw = VW): string[] => {
    const d: string[] = []; layoutDecl(n.s, d); typeDecl(n.s, d, vw); lookDecl(n.s, d); placeDecl(n, p, d);
    if (n.kind === "img" || n.kind === "video") { d.push("display:block", `object-fit:${n.s.objectFit && n.s.objectFit !== "fill" ? n.s.objectFit : "cover"}`, "background-color:var(--pic)"); if (!d.some((x) => x.startsWith("width:") || x.startsWith("flex:"))) d.push("width:100%"); d.push("height:auto"); }
    if (n.kind === "svg") d.push(`width:${n.r[2]}px`, `height:${n.r[3]}px`, "flex-shrink:0");
    if (n.kind !== "box" && n.runs && n.r[3] < px(n.s.lineHeight || n.s.fontSize) * 1.7 && textOf(n).length <= 40) d.push("white-space:nowrap");
    return d;
  };
  const textHtml = (n: MNode, section: string, role: string) => {
    const c = n.slot ? site.content[n.slot] : undefined; const runs = c?.runs ?? n.runs ?? [];
    const ref = runs.map((r) => r.t).join("").trim(); const slot: Slot = { id: n.slot ?? `${section}.${slots.length + 1}`, section, role: c?.role ?? role, ref, chars: ref.length, level: n.level }; slots.push(slot);
    const words = o.words?.(slot) ?? c?.text;
    if (words !== undefined) return esc(words).replace(/\n/g, "<br>");
    // the runs (two-tone headings): each run with its own font or colour becomes a span with a shared accent class
    return runs.map((run) => {
      const t = esc(run.t).replace(/\n/g, "<br>"); const keys = Object.keys(run.s); if (!keys.length) return t;
      const d: string[] = []; typeDecl(run.s, d); return d.length ? `<span class="${name("accent", d.join(";"))}">${t}</span>` : t;
    }).join("");
  };

  let inForm = false;
  const out = (n: MNode, p: MNode | null, section: string, depth: number): string => {
    if (n.tag === "form") { inForm = true; try { return outInner(n, p, section, depth); } finally { inForm = false; } }
    return outInner(n, p, section, depth);
  };
  const outInner = (n: MNode, p: MNode | null, section: string, depth: number): string => {
    nodes++;
    if (n.href && /framer\.(com|link)/i.test(n.href)) return "";   // the builder's own badge
    const d: string[] = []; const role = roleWord(n, p);
    if (role === "strip") {   // a row wider than the screen is a moving strip (marquee): our own loop, items repeated once
      const items = (n.c ?? []).map((k) => out(k, n, section, depth + 1)).join("");
      layoutDecl(n.s, d); typeDecl(n.s, d); lookDecl(n.s, d); const sa = n.anim ? site.animations[n.anim] : undefined; const secs = sa?.speed ? Math.max(6, Math.round(n.r[2] / Math.abs(sa.speed))) : 30;
      d.push("display:flex", "width:max-content", `animation:strip ${secs}s linear infinite${(sa?.speed ?? -1) > 0 ? " reverse" : ""}`);
      const cls = name(`${section}-strip`, d.join(";"));
      return `<div class="strip-wrap" aria-hidden="true"><div class="${cls}">${items}${items}</div></div>`;
    }
    d.push(...declOf(n, p));
    const bpd = bpKeys.map((k) => bpDeclOf(n, p, k)); const keyBody = [d.join(";"), ...bpd].join("|");
    const cls = name(`${section}-${role}`, d.join(";"), keyBody); nodeClass.set(n.id, cls); bpKeys.forEach((k, i) => { if (bpd[i] !== d.join(";")) setBp(k, cls, bpd[i]); });
    const an = n.anim ? site.animations[n.anim] : undefined;
    const sa2 = n.sanim ? site.animations[n.sanim] : undefined;
    const da = (an && (an.kind === "entrance" || an.kind === "counter") ? ` data-a="${n.anim}"` : "") + (sa2?.fx ? ` data-s="${n.sanim}"` : "");
    if (an?.kind === "spin" && an.spin) rules.set(cls, (rules.get(cls) ?? "") + `;animation:spin ${Math.max(1, Math.round(360 / Math.abs(an.spin)))}s linear infinite${an.spin < 0 ? " reverse" : ""}`);
    const asset = n.asset ? site.assets[n.asset] : undefined;
    if (asset?.logo) {   // the reference's logo is never copied: the client's logo picture, or the client's name in the heading font at the measured height
      const src = o.logo; const nm = esc(o.brand ?? site.project.name);
      return src ? `<img class="${cls}" src="${attr(src)}" alt="${nm}" width="${n.r[2]}" height="${n.r[3]}">`
        : `<span class="${cls} logo-text" style="font-size:${Math.max(14, Math.round(Math.min(n.r[3] * 0.82, (n.r[2] / Math.max(4, nm.length)) * 1.7)))}px">${nm}</span>`;
    }
    if (n.hover?.length) for (const h of n.hover) { const tc = h.self ? cls : h.target ? nodeClass.get(h.target) : undefined; if (tc || h.self) hoverRules.push(JSON.stringify([cls, h.self ? "" : h.target ?? "", h.prop, h.to, h.dur, h.ease])); }
    if (n.kind === "img") return `<img class="${cls}"${da} src="${attr((n.asset && (o.image?.(n.asset) ?? site.assets[n.asset]?.src)) || "assets/images/placeholder.svg")}" alt="${attr(n.asset && site.assets[n.asset]?.src ? site.assets[n.asset].alt : "")}" width="${n.r[2]}" height="${n.r[3]}" loading="lazy">`;
    if (n.kind === "video") return `<div class="${cls}"${da} role="img" aria-label="Video placeholder"></div>`;
    if (n.kind === "svg") return asset?.svg ? asset.svg.replace(/^<svg/i, `<svg class="${cls}"${da} aria-hidden="true" focusable="false"`) : `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="currentColor"/></svg>`;
    if (n.kind === "input") {
      const f = n.field ?? { type: "text", name: "", ph: "", required: false }; const ph = n.slot ? (o.words?.({ id: n.slot, section, role: "placeholder", ref: "", chars: 0 }) ?? site.content[n.slot]?.text ?? "") : "";
      const nameAttr = attr(f.name || f.type || "field"); const common = `class="${cls}" name="${nameAttr}" aria-label="${attr(ph || f.name || f.type)}"${ph ? ` placeholder="${attr(ph)}"` : ""}${f.required ? " required" : ""}`;
      if (f.type === "textarea") return `<textarea ${common} rows="${f.rows ?? 4}"></textarea>`;
      if (f.type === "select") return `<select ${common}><option value="">${esc(ph || "Choose")}</option></select>`;
      if (/^(submit|button)$/.test(f.type)) return `<button class="${cls}" type="submit">${esc(ph || "Send")}</button>`;
      return `<input ${common} type="${attr(/^(email|tel|text|number|url|date|checkbox|radio|search)$/.test(f.type) ? f.type : "text")}">`;
    }
    if (n.kind === "hr") return `<hr class="${cls}">`;
    const inner = n.runs ? textHtml(n, section, role) : (n.c ?? []).map((k) => out(k, n, section, depth + 1)).join("");
    if (n.kind === "link") return `<a class="${cls}"${da} href="#">${inner}</a>`;
    if (n.kind === "button") return `<button class="${cls}"${da} type="${inForm ? "submit" : "button"}">${inner}</button>`;
    if (n.kind === "text") { const tag = n.level ? `h${n.level}` : p && (p.kind === "link" || p.kind === "button") ? "span" : "p"; return `<${tag} class="${cls}"${da}>${inner}</${tag}>`; }
    const tag = depth === 0 ? (n.tag === "footer" ? "footer" : n.tag === "nav" || n.tag === "header" ? "header" : "section") : n.tag === "nav" ? "nav" : n.tag === "form" ? "form" : "div";
    if (isRow(n) && flowKids(n).length >= 2) media.push(`.${cls}{flex-direction:column;align-items:stretch}.${cls}>*{flex:none!important;width:auto!important;max-width:100%!important}`);
    if (n.s.display === "grid") media.push(`.${cls}{grid-template-columns:1fr}`);
    if (tag === "form") return `<form class="${cls}"${da} data-form${o.email ? ` data-mail="${attr(o.email)}"` : ""} action="#" method="post">${inner}</form>`;
    return `<${tag} class="${cls}"${da}>${inner}</${tag}>`;
  };

  // the page root: a single wrapper holding the sections is looked through
  // the page wrapper (taller than two screens, several parts) is looked through; floating parts beside it stay as they are
  let sn = 0; const bodyHtml: string[] = [];
  for (const sec of site.sections) {
    const n = sec.root; const section = sec.id; if (section.startsWith("s")) sn++;
    if (n.s.position === "fixed" && n.r[1] < 0) n.s.top = "0px";
    const d: string[] = []; layoutDecl(n.s, d); typeDecl(n.s, d); lookDecl(n.s, d);
    if (n.s.position === "fixed" || n.s.position === "sticky") d.push(`position:${n.s.position}`, `top:${n.s.top && px(n.s.top) >= 0 ? n.s.top : "0px"}`, "left:0", "right:0", "z-index:50");
    else d.push("position:relative");
    const fk = flowKids(n); const bottom = fk.length ? Math.max(...fk.map((k) => k.r[1] + k.r[3])) : n.r[1]; const content = bottom - (fk.length ? Math.min(...fk.map((k) => k.r[1])) : n.r[1]) + px(n.s.paddingTop) + px(n.s.paddingBottom);
    if (n.r[3] > content + 12) d.push(`min-height:${n.r[3]}px`);
    d.push("overflow-x:clip");
    rules.set(section, d.join(";"));
    for (const k of bpKeys) { const m = site.responsive[k].nodes[n.id]; if (!m) continue; if (m.hidden) { setBp(k, section, "display:none"); continue; } const bd: string[] = []; layoutDecl(m.s, bd); typeDecl(m.s, bd, site.responsive[k].width); lookDecl(m.s, bd); if (n.s.position === "fixed" || n.s.position === "sticky") bd.push(`position:${n.s.position}`, "top:0", "left:0", "right:0", "z-index:50"); else bd.push("position:relative"); bd.push("overflow-x:clip"); setBp(k, section, bd.join(";")); }
    const inner = (n.c ?? []).map((k) => out(k, n, section, 1)).join("\n");
    const tag = section === "footer" ? "footer" : section === "header" ? "header" : "section";
    bodyHtml.push(`<${tag} class="${section}" data-section="${sec.type}">\n${inner}\n</${tag}>`);
  }

  const js = motionScript(site);
  // fonts: the families the page uses, from Google Fonts (italic where an italic run was seen)
  const fams = [...new Set(cap.fonts.map((f) => famOf(f)).filter((f) => f && !/^(sans-serif|serif|system-ui|monospace)$/i.test(f)))];
  // design tokens: values used across the page are written once in :root and used as var(--…) where they appear; one-off values stay as they are
  const tk = site.tokens; const colorVars = new Map<string, string>(); const fontVars = new Map<string, string>(); const radVars = new Map<string, string>();
  for (const [k, v] of Object.entries(tk.colors)) colorVars.set(v, `--color-${k}`);
  for (const [k, v] of Object.entries(tk.fonts)) fontVars.set(v, `--font-${k}`);
  for (const [k, v] of Object.entries(tk.radius)) radVars.set(v, `--radius-${k}`);
  const colorRe = /rgba?\([^)]*\)/g;
  const tokenize = (body: string, cls = "") => body.split(";").map((d) => {
    const i = d.indexOf(":"); if (i < 0) return d; const prop = d.slice(0, i), val = d.slice(i + 1);
    if (prop === "font-family") { const f = famOf(val); const v = fontVars.get(f); return v ? `font-family:var(${v})` : d; }
    if (prop === "background-color" && tk.colors.action && val === tk.colors.action && /-btn/.test(cls)) return "background-color:var(--color-action)";   // buttons follow the action colour
    if (prop === "border-radius" && radVars.has(val)) return `border-radius:var(${radVars.get(val)})`;
    return prop + ":" + val.replace(colorRe, (c) => (colorVars.has(c) ? `var(${colorVars.get(c)})` : c));
  }).join(";");
  const rootVars = [
    ...Object.entries(tk.colors).map(([k, v]) => `--color-${k}:${o.colors?.[k] ?? tk.client?.[k] ?? v}`),
    ...Object.entries(tk.fonts).map(([k, v]) => `--font-${k}:${stackOf(v)}`),
    ...Object.entries(tk.radius).map(([k, v]) => `--radius-${k}:${v}`),
    `--ease:${tk.motion.ease}`, `--dur:${tk.motion.dur}ms`, "--pic:#e7e1d8",
  ];
  const hoverCss = [...new Set(hoverRules)].map((j) => { const [host, target, prop, to, dur, ease] = JSON.parse(j) as [string, string, string, string, number, string];
    const cssProp = prop.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase()); const tcls = target ? nodeClass.get(target) : "";
    const sel = target && tcls ? `.${host}:hover .${tcls}` : `.${host}:hover`; const tsel = target && tcls ? `.${tcls}` : `.${host}`;
    return `${tsel}{transition:${cssProp} ${dur}ms ${safeEase(ease)}}${sel}{${cssProp}:${to}}`; });
  const css = [
    `:root{${rootVars.join(";")}}`,
    `*,*::before,*::after{box-sizing:border-box}`,
    `html{-webkit-font-smoothing:antialiased}`,
    `body{margin:0;background:var(--color-bg);font-family:${tk.fonts.body ? "var(--font-body)" : stackOf(cap.fonts.find((f) => !/^(sans-serif|serif)$/i.test(f)))};color:${tk.colors.text ? "var(--color-text)" : "#141210"}}`,
    `h1,h2,h3,h4,h5,h6,p{margin:0;font:inherit}`,
    `a{color:inherit;text-decoration:none}`,
    `button{font:inherit;color:inherit;border:0;background:none;cursor:pointer}`,
    `img{max-width:100%}`,
    `.strip-wrap{overflow:hidden;width:100%}`,
    `.js [data-a]:not([data-a-done]){opacity:0}`,
    `@keyframes strip{to{transform:translateX(-50%)}}`,
    `@keyframes spin{to{transform:rotate(360deg)}}`,
    `.logo-text{font-family:var(--font-heading, inherit);font-weight:700;line-height:1;white-space:nowrap;display:inline-block}`,
    `[data-s]{will-change:transform}`,
    `@media (prefers-reduced-motion:reduce){[class*="-strip"]{animation:none!important}}`,
    ...[...rules].map(([c, b]) => `.${c}{${tokenize(b, c)}}`),
    ...hoverCss,
    `@media (prefers-reduced-motion:reduce){*{transition:none!important}}`,
    ...(bpKeys.length ? bpKeys.map((k) => `@media (max-width:${site.responsive[k].edge}px){section,footer,header{min-height:0!important}${[...(bpRules.get(k) ?? [])].map(([c, b]) => `.${c}{${resetFor(rules.get(c) ?? "", b)}${tokenize(b, c)}}`).join("")}}`)
      : [`@media (max-width:809px){section,footer,header{min-height:0!important}[class*="-title"],[class*="-text"],[class*="-link"],[class*="-btn"],[class*="-label"]{white-space:normal!important}${media.join("")}}`]),
  ].join("\n");
  const fontLink = fams.length ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fams.map((f) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}${/fraunces|playfair|lora|garamond|cormorant/i.test(f) ? ":ital@0;1" : ""}`).join("&")}&display=swap">` : "";
  // a short version from the content of the two files, so a browser never keeps an old copy after an edit
  let hsh = 0; for (const ch of css + js) hsh = (hsh * 31 + ch.charCodeAt(0)) | 0; const ver = (hsh >>> 0).toString(36);
  const html = `<!doctype html>
<html lang="${o.lang ?? "en"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title ?? site.project.name)}</title>
${fontLink}
<link rel="stylesheet" href="css/style.css?v=${ver}">
<script>document.documentElement.classList.add("js")</script>
</head>
<body>
${bodyHtml.join("\n")}
<script src="js/script.js?v=${ver}"></script>
</body>
</html>
`;
  return { html, css, js, slots, stats: { sections: sn, classes: rules.size, nodes, rules: rules.size + media.length } };
}

/** The placeholder picture: a soft block with a small picture mark, used until a real photo is chosen. */
export const PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><rect width="400" height="300" fill="#e7e1d8"/><g fill="none" stroke="#b9afa2" stroke-width="6"><rect x="170" y="125" width="60" height="50" rx="6"/><circle cx="186" cy="142" r="6"/><path d="M174 170l18-16 12 10 8-6 14 12"/></g></svg>`;
