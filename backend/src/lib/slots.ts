import { Parser } from "htmlparser2";

/* Merge by code for the team build (MULTI-AGENT-FLOW §3, §4 phase D). The layout agent writes each page's skeleton with SLOTS:
     <div data-slot="banner"></div>  <section data-slot="card-grid" data-slot-id="services-grid"></section>
   and the other agents fill them (banner, components, images, text) or only add attributes (motion). Nobody edits another agent's
   markup and no AI call is spent on merging, so agents can work at the same time without clashing.
   Everything here is plain parsing with htmlparser2: nested elements, void tags and quoted ">" inside attributes are handled. */

export type Slot = { key: string; kind: string; start: number; end: number; inner: string };

/** The slots of one page, in document order. A slot's key is its data-slot-id, or its kind ("banner"), or kind-N when the kind repeats
    ("card-grid", "card-grid-2"). start/end are the offsets of the slot's INNER content. A slot with no closing tag is skipped. */
export function listSlots(html: string): Slot[] {
  type Open = { name: string; slot?: { kind: string; id?: string; innerStart: number } };
  const stack: Open[] = []; const found: { kind: string; id?: string; start: number; end: number }[] = [];

  const parser: Parser = new Parser({
    onopentag(name, attrs) {
      const kind = attrs["data-slot"]?.trim();
      stack.push({ name, slot: kind ? { kind, id: attrs["data-slot-id"]?.trim() || undefined, innerStart: parser.endIndex + 1 } : undefined });
    },
    onclosetag(name, implied) {
      const o = stack.pop(); if (!o?.slot) return;
      if (implied || o.name !== name) return;   // a void tag or a tag closed by the parser: no inner content to replace
      found.push({ kind: o.slot.kind, id: o.slot.id, start: o.slot.innerStart, end: parser.startIndex });
    },
  }, { decodeEntities: false, lowerCaseTags: true, lowerCaseAttributeNames: true, recognizeSelfClosing: true });
  parser.write(html); parser.end();
  found.sort((a, b) => a.start - b.start);
  const seen = new Map<string, number>();
  return found.map((f) => {
    const n = (seen.get(f.kind) ?? 0) + 1; seen.set(f.kind, n);
    return { key: f.id ?? (n === 1 ? f.kind : `${f.kind}-${n}`), kind: f.kind, start: f.start, end: f.end, inner: html.slice(f.start, f.end) };
  });
}

/** An agent's answer is markup for INSIDE a slot: never a script, an inline event handler or a javascript: address, and never another
    page's frame (html, head, body, main). */
export function cleanFill(html: string): string {
  return html
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, "").replace(/<script\b[^>]*\/?>/gi, "")
    .replace(/<\/?(?:html|head|body|main)\b[^>]*>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(\b(?:href|src|action|formaction)\s*=\s*["']?)\s*javascript:[^"'\s>]*/gi, "$1#");
}

export type FillResult = { html: string; filled: string[]; empty: string[]; unknown: string[] };
/** Puts each agent's markup into its slot (by key). `empty` lists slots nobody filled and that are still empty (the checker flags them as
    holes); `unknown` lists fills for slots the page does not have (the agent misread the plan). Slots already holding content keep it
    unless a fill is given. The data-slot markers stay on the page: repair rounds use them to send a slot back to its owner. */
export function fillSlots(html: string, fills: Record<string, string>): FillResult {
  const slots = listSlots(html); const keys = new Set(slots.map((s) => s.key));
  const filled: string[] = [], empty: string[] = [];
  let out = "", at = 0;
  // a fill for a slot nested inside another filled slot would be overwritten by the outer one: only outermost filled slots are written
  let skipUntil = -1;
  for (const s of slots) {
    if (s.start < skipUntil) continue;
    const f = fills[s.key];
    if (f === undefined) { if (!s.inner.replace(/<!--[\s\S]*?-->/g, "").trim()) empty.push(s.key); continue; }
    out += html.slice(at, s.start) + cleanFill(f); at = s.end; skipUntil = s.end; filled.push(s.key);
  }
  out += html.slice(at);
  return { html: out, filled, empty, unknown: Object.keys(fills).filter((k) => !keys.has(k)) };
}

/* Attribute patches: the motion agent's whole output ("this selector gets these attributes"). Only simple selectors are understood,
   which is all a patch needs: tag, #id, .class, [attr], [attr="value"], combined, with descendant spaces ("[data-slot=features] .card"). */
type Compound = { tag?: string; id?: string; classes: string[]; attrs: { name: string; value?: string }[] };
const parseCompound = (s: string): Compound | null => {
  const c: Compound = { classes: [], attrs: [] }; let rest = s;
  const tag = /^[a-z][a-z0-9-]*|^\*/i.exec(rest); if (tag) { if (tag[0] !== "*") c.tag = tag[0].toLowerCase(); rest = rest.slice(tag[0].length); }
  while (rest) {
    let m: RegExpExecArray | null;
    if ((m = /^#([\w-]+)/.exec(rest))) c.id = m[1];
    else if ((m = /^\.([\w-]+)/.exec(rest))) c.classes.push(m[1]);
    else if ((m = /^\[\s*([\w-]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+)))?\s*\]/.exec(rest))) c.attrs.push({ name: m[1].toLowerCase(), value: m[2] ?? m[3] ?? m[4] });
    else return null;
    rest = rest.slice(m[0].length);
  }
  return c;
};
export const parseSelector = (sel: string): Compound[] | null => {
  const parts = sel.trim().split(/\s+/).filter(Boolean); if (!parts.length || parts.some((p) => p === ">" || p === "+" || p === "~")) return null;
  const out: Compound[] = []; for (const p of parts) { const c = parseCompound(p); if (!c) return null; out.push(c); } return out;
};
const matches = (c: Compound, name: string, a: Record<string, string>) =>
  (!c.tag || c.tag === name) && (!c.id || a.id === c.id) &&
  c.classes.every((k) => (a.class ?? "").split(/\s+/).includes(k)) &&
  c.attrs.every((x) => x.name in a && (x.value === undefined || a[x.name] === x.value));
const matchesPath = (sel: Compound[], path: { name: string; attrs: Record<string, string> }[]) => {
  const self = path[path.length - 1]; if (!matches(sel[sel.length - 1], self.name, self.attrs)) return false;
  let i = sel.length - 2;
  for (let j = path.length - 2; j >= 0 && i >= 0; j--) if (matches(sel[i], path[j].name, path[j].attrs)) i--;
  return i < 0;
};

export type AttrPatch = { selector: string; attrs: Record<string, string | null>; max?: number };
export type PatchResult = { html: string; applied: { selector: string; count: number }[]; refused: { selector: string; why: string }[] };
const escAttr = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Applies attribute patches by code. `allow` says which attribute names an agent may set (the motion agent: data-* only); anything else is
    refused and reported, so an agent cannot change classes, links or text it does not own. Attribute value null removes the attribute. */
export function applyAttrPatch(html: string, patches: AttrPatch[], o: { allow?: RegExp } = {}): PatchResult {
  const allow = o.allow ?? /^data-[a-z0-9-]+$/;
  const refused: PatchResult["refused"] = []; const plans: { sel: Compound[]; p: AttrPatch; count: number }[] = [];
  for (const p of patches) {
    const sel = parseSelector(p.selector); if (!sel) { refused.push({ selector: p.selector, why: "selector not understood" }); continue; }
    const bad = Object.keys(p.attrs).filter((k) => !allow.test(k.toLowerCase())); if (bad.length) { refused.push({ selector: p.selector, why: `attribute(s) not allowed: ${bad.join(", ")}` }); continue; }
    plans.push({ sel, p, count: 0 });
  }
  const edits: { start: number; end: number; set: Record<string, string | null> }[] = [];
  const path: { name: string; attrs: Record<string, string> }[] = [];

  const parser: Parser = new Parser({
    onopentag(name, attrs) {
      path.push({ name, attrs });
      let set: Record<string, string | null> | undefined;
      for (const pl of plans) if ((pl.p.max === undefined || pl.count < pl.p.max) && matchesPath(pl.sel, path)) { pl.count++; set = { ...(set ?? {}), ...pl.p.attrs }; }
      if (set) edits.push({ start: parser.startIndex, end: parser.endIndex + 1, set });
    },
    onclosetag() { path.pop(); },
  }, { decodeEntities: false, lowerCaseTags: true, lowerCaseAttributeNames: true, recognizeSelfClosing: true });
  parser.write(html); parser.end();
  let out = html;
  for (const e of edits.sort((a, b) => b.start - a.start)) {
    let tag = out.slice(e.start, e.end);
    for (const [k0, v] of Object.entries(e.set)) {
      const k = k0.toLowerCase(); const re = new RegExp(`\\s${k.replace(/[-]/g, "\\-")}(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+))?(?=[\\s/>])`, "i");
      if (v === null) { tag = tag.replace(re, ""); continue; }
      const attr = v === "" ? ` ${k}` : ` ${k}="${escAttr(v)}"`;
      tag = re.test(tag) ? tag.replace(re, attr) : tag.replace(/\s*(\/?)>$/, `${attr}$1>`);
    }
    out = out.slice(0, e.start) + tag + out.slice(e.end);
  }
  return { html: out, applied: plans.map((pl) => ({ selector: pl.p.selector, count: pl.count })), refused };
}
