import { parseDocument } from "htmlparser2";
import type { AnyNode, Element } from "domhandler";
import type { DraftFile } from "@/db/schema";

/* Ready-made looks for a website's forms, chosen in the editor (Form style): Classic, Rounded, Pill, Underline, Filled, Card, Dark, Minimal.
   The form gets data-fs="<look>" (and, when chosen, its button colour as --fs-a); the page gets one <style data-cms-formstyles> block
   holding the rules of the looks its forms use. The block is made again from the page on every change, so it never stacks up. */

export const FORM_STYLES = ["classic", "rounded", "pill", "underline", "filled", "card", "dark", "minimal"] as const;
export type FormStyle = (typeof FORM_STYLES)[number];

const FIELD = `input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]):not([type=range]):not([name=_gotcha]),textarea,select`;
const BUTTON = `button,input[type=submit]`;
/** The rules of one look. The attribute is written twice so the look wins over a site's ordinary form rules without !important. */
function rules(s: FormStyle): string {
  const F = (sel: string) => sel.split(",").map((x) => `form[data-fs="${s}"][data-fs] ${x}`).join(",");
  const base = `${F(FIELD)}{display:block;width:100%;box-sizing:border-box;font:inherit;margin:6px 0 14px;padding:12px 14px;transition:border-color .15s,box-shadow .15s,background .15s}`
    + `${F(FIELD.replace(/,/g, ":focus,") + ":focus")}{outline:0;border-color:var(--fs-a,#2563eb);box-shadow:0 0 0 3px color-mix(in srgb,var(--fs-a,#2563eb) 22%,transparent)}`
    + `${F("label")}{display:block;font-weight:600;font-size:.92em}`
    + `${F(BUTTON)}{font:inherit;font-weight:600;padding:12px 24px;cursor:pointer;border:0;background:var(--fs-a,#2563eb);color:#fff;transition:filter .15s,transform .15s}`
    + `${F(BUTTON.replace(/,/g, ":hover,") + ":hover")}{filter:brightness(.93)}${F(BUTTON.replace(/,/g, ":active,") + ":active")}{transform:translateY(1px)}`;
  const own: Record<FormStyle, string> = {
    classic: `${F(FIELD)}{border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#111827}${F(BUTTON)}{border-radius:6px}`,
    rounded: `${F(FIELD)}{border:1px solid #e2e8f0;border-radius:14px;background:#f8fafc;color:#111827}${F(BUTTON)}{border-radius:14px}`,
    pill: `${F(FIELD)}{border:1px solid #d4d4d8;border-radius:999px;background:#fff;color:#111827;padding:12px 20px}${F("textarea")}{border-radius:22px}${F(BUTTON)}{border-radius:999px;padding:12px 28px}`,
    underline: `${F(FIELD)}{border:0;border-bottom:2px solid #cbd5e1;border-radius:0;background:transparent;color:inherit;padding:10px 2px}${F(FIELD.replace(/,/g, ":focus,") + ":focus")}{box-shadow:none}`
      + `${F(BUTTON)}{background:transparent;color:var(--fs-a,#2563eb);border:2px solid var(--fs-a,#2563eb);border-radius:4px}`,
    filled: `${F(FIELD)}{border:1px solid transparent;border-radius:10px;background:#eef2f6;color:#111827}${F(BUTTON)}{border-radius:10px}`,
    card: `form[data-fs="card"][data-fs]{background:#fff;color:#111827;padding:28px;border-radius:18px;box-shadow:0 10px 40px rgba(15,23,42,.12)}${F(FIELD)}{border:1px solid #e2e8f0;border-radius:10px;background:#fff;color:#111827}${F(BUTTON)}{border-radius:10px;width:100%}`,
    dark: `form[data-fs="dark"][data-fs]{background:#111827;color:#f9fafb;padding:28px;border-radius:16px}${F(FIELD)}{border:1px solid #374151;border-radius:10px;background:#1f2937;color:#f9fafb}${F("::placeholder")}{color:#9ca3af}${F(BUTTON)}{border-radius:10px}`,
    minimal: `${F(FIELD)}{border:1px solid color-mix(in srgb,currentColor 28%,transparent);border-radius:4px;background:transparent;color:inherit}${F(BUTTON)}{background:transparent;color:inherit;border:1px solid currentColor;border-radius:4px}`,
  };
  return base + own[s];
}

/* Field layouts, chosen in the editor (Form style → Field layout): how a form's fields sit, whatever its look. Choosing one marks the
   form's field boxes (data-fb), its rows of fields (data-fr) and the element holding them (data-fc), so these few rules can place them
   on any website's form; the form gets data-fl="<layout>". On a phone every layout is one field per line. */
export const FIELD_LAYOUTS = ["stacked", "inline", "columns", "compact"] as const;
export type FieldLayout = (typeof FIELD_LAYOUTS)[number];
const CONTROL = "input:not([type=radio]):not([type=checkbox]):not([type=hidden]),select,textarea";
function layoutRules(l: FieldLayout): string {
  const L = `form[data-fl="${l}"][data-fl]`;
  const box = `${L} [data-fb]:not(fieldset),${L}[data-fb]:not(fieldset)`;
  const ctl = CONTROL.split(",").map((c) => `${L} [data-fb] ${c}`).join(",");
  const full = `${ctl}{width:100%!important;max-width:none!important;box-sizing:border-box}`;
  const one = `${L} [data-fr]{display:grid!important;grid-template-columns:minmax(0,1fr)!important}`;
  switch (l) {
    case "stacked": return `${one}${box}{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:6px}${full}`;
    case "inline": return `@media (min-width:600px){${one}${box}{display:grid!important;grid-template-columns:minmax(110px,30%) minmax(0,1fr)!important;align-items:center;column-gap:16px;row-gap:4px}`
      + `${L} [data-fb]:not(fieldset)>:not(label):not(input):not(select):not(textarea){grid-column:2}${L} [data-fb]:has(textarea){align-items:start}`
      + `${L} [data-fb]:not(fieldset) label,${ctl}{margin-top:0!important;margin-bottom:0!important}}${full}`;
    case "columns": {
      const C = `${L} [data-fc],${L}[data-fc]`;
      const kids = (s: string) => C.split(",").map((c) => `${c}>${s}`).join(",");
      return `@media (min-width:600px){${C}{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;column-gap:18px!important;align-items:start}`
        + `${kids(":not([data-fb]):not([data-fr])")},${kids("[data-fb]:has(textarea)")},${kids("fieldset")}{grid-column:1/-1}${L} [data-fr]{display:contents!important}}${full}`;
    }
    case "compact": return `${box}{gap:3px!important;margin-top:0!important;margin-bottom:10px!important}${L} label{font-size:.9em}`
      + `${CONTROL.split(",").slice(0, 2).map((c) => `${L} ${c}`).join(",")}{padding-top:7px!important;padding-bottom:7px!important;min-height:0!important;margin-top:2px!important;margin-bottom:0!important}${L} textarea{min-height:84px!important;margin-top:2px!important}`;
  }
}

const isEl = (n: AnyNode): n is Element => n.type === "tag" || n.type === "script" || n.type === "style";
const at =(n: AnyNode) => n as unknown as { startIndex: number | null; endIndex: number | null };
const MARK = "data-cms-formstyles";
const BLOCK_RE = /[ \t]*<style data-cms-formstyles>[\s\S]*?<\/style>\n?/g;

/** The page's form-look block, made from the looks its forms use now (none → no block). */
export function withFormStyles(html: string): string {
  html = html.replace(BLOCK_RE, "");
  const used = [...new Set([...html.matchAll(/<form\b[^>]*\sdata-fs\s*=\s*["']?([a-z]+)/gi)].map((m) => m[1].toLowerCase()))].filter((s): s is FormStyle => (FORM_STYLES as readonly string[]).includes(s));
  const lays = [...new Set([...html.matchAll(/<form\b[^>]*\sdata-fl\s*=\s*["']?([a-z]+)/gi)].map((m) => m[1].toLowerCase()))].filter((s): s is FieldLayout => (FIELD_LAYOUTS as readonly string[]).includes(s));
  const chs = [...new Set([...html.matchAll(/<form\b[^>]*\sdata-fo\s*=\s*["']?([a-z]+)/gi)].map((m) => m[1].toLowerCase()))].filter((s): s is ChoiceStyle => (CHOICE_STYLES as readonly string[]).includes(s));
  if (!used.length && !lays.length && !chs.length) return html;
  const block = `<style ${MARK}>${used.map(rules).join("")}${lays.map(layoutRules).join("")}${chs.map(choiceRules).join("")}</style>\n`;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${block}</head>`) : block + html;
}

/** The form the editor's selection means: the form itself, the form a field is in, or the one form inside a selected box. */
function findForm(html: string, path: number[], tags: string[]): Element | null {
  if (!path.length || path.length !== tags.length || path.length > 40) return null;
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  const body = (function find(ns: AnyNode[]): Element | null { for (const n of ns) { if (!isEl(n)) continue; if (n.name === "body") return n; const f = find(n.children); if (f) return f; } return null; })(doc.children);
  let cur = body; if (!cur) return null; let form: Element | null = null;
  for (let d = 0; d < path.length; d++) { const next: Element | undefined = cur.children.filter(isEl)[path[d]]; if (!next || next.name !== tags[d]) return null; cur = next; if (cur.name === "form") form = cur; }
  if (form) return form;
  const inside: Element[] = []; (function walk(ns: AnyNode[]) { for (const n of ns) if (isEl(n)) { if (n.name === "form") inside.push(n); else walk(n.children); } })(cur.children);
  return inside.length === 1 ? inside[0] : null;
}

const COLOR = /^#[0-9a-f]{3,8}$/i;
/** Gives the selected form a look ("site" = back to the website's own look) and, optionally, its button colour. */
export function setFormStyle(files: DraftFile[], page: string, path: number[], tags: string[], look: string, accent = ""): { ok: true; files: DraftFile[] } | { ok: false; error: string } {
  if (look !== "site" && !(FORM_STYLES as readonly string[]).includes(look)) return { ok: false, error: "That form style is not available." };
  if (accent && !COLOR.test(accent)) return { ok: false, error: "The button colour must be a colour code like #2563eb." };
  const f = files.find((x) => x.path === page && !x.b64); if (!f) return { ok: false, error: "That page was not found." };
  const form = findForm(f.content, path, tags); if (!form) return { ok: false, error: "Select a form, or a field inside one, to change its style." };
  const s = at(form).startIndex; if (s == null) return { ok: false, error: "That form could not be found any more. Click it again." };
  let q = "", i = s; for (; i < f.content.length; i++) { const ch = f.content[i]; if (q) { if (ch === q) q = ""; } else if (ch === '"' || ch === "'") q = ch; else if (ch === ">") break; }
  let open = f.content.slice(s, i + 1).replace(/\sdata-fs\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  // the button colour lives in the form's style attribute as --fs-a
  open = open.replace(/(\sstyle\s*=\s*")([^"]*)"/i, (_m, pre: string, css: string) => { const rest = css.split(";").map((x) => x.trim()).filter((x) => x && !/^--fs-a\s*:/i.test(x)); return rest.length ? `${pre}${rest.join(";")}"` : ""; });
  if (look !== "site") {
    open = open.replace(/^<form\b/i, `<form data-fs="${look}"`);
    if (accent) open = /\sstyle\s*=\s*"/i.test(open) ? open.replace(/(\sstyle\s*=\s*")/i, `$1--fs-a:${accent};`) : open.replace(/^<form\b/i, `<form style="--fs-a:${accent}"`);
  }
  const html = withDropdownLook(files, page, withFormStyles(f.content.slice(0, s) + open + f.content.slice(i + 1)));
  return { ok: true, files: files.map((x) => (x === f ? { ...x, content: html } : x)) };
}
/** The look and button colour a form has now (for the editor's picker). */
export function formStyleOf(openTag: string): { look: string; accent: string } {
  return { look: /\sdata-fs\s*=\s*["']?([a-z]+)/i.exec(openTag)?.[1] ?? "site", accent: /--fs-a\s*:\s*(#[0-9a-f]{3,8})/i.exec(openTag)?.[1] ?? "" };
}

/* Add field: a new field in a website's form, made like the form's own fields (the same box around it, the same label and input
   classes, the same indentation), so it takes the website's design. Choice buttons and tick-box lists copy the form's own group of
   choices when it has one (the same chips), and two fields in a row copy the form's own row. Each name comes from its label and is
   kept unique, so each field is its own line in Enquiries. It goes after the form's last field, before the send button. */
export const FIELD_TYPES = ["text", "email", "tel", "number", "date", "time", "textarea", "select", "checkbox", "radio", "checkboxes"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];
/** The kinds that can sit two in a row. */
export const ROW_TYPES = ["text", "email", "tel", "number", "date", "time", "select"] as const;
export type NewField = { type: FieldType; label: string; required?: boolean; placeholder?: string; options?: string[]; second?: NewField | null };

const escHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const kids = (e: Element) => e.children.filter(isEl);
function descendants(e: Element): Element[] { const out: Element[] = []; (function walk(n: Element) { for (const k of kids(n)) { out.push(k); walk(k); } })(e); return out; }
/** A field a visitor types into or picks from (not a hidden, tick, choice or button input). */
const typable = (e: Element) => e.name === "textarea" || e.name === "select"
  || (e.name === "input" && !/^(hidden|checkbox|radio|submit|button|reset|image|range|file)$/i.test(e.attribs.type ?? "text") && e.attribs.name !== "_gotcha");
/** The form's send button. */
const isSend = (e: Element) => (e.name === "button" && !/^(button|reset)$/i.test(e.attribs.type ?? "")) || (e.name === "input" && /^submit$/i.test(e.attribs.type ?? ""));
const choice = (e: Element) => e.name === "input" && /^(radio|checkbox)$/i.test(e.attribs.type ?? "");
const named = (e: Element) => (e.name === "input" || e.name === "textarea" || e.name === "select") && !!e.attribs.name;
const cls = (e: Element | null | undefined) => (e?.attribs.class ? ` class="${escHtml(e.attribs.class)}"` : "");
const MANY = new Set<FieldType>(["select", "radio", "checkboxes"]);
/* Choices on a form with none of its own: a tick or a dot beside its words. Websites often make every input full width and every label a bold
   block, which would put the dot far from its words, so these set their own small layout. */
const TICK_LABEL = ' style="display:flex;align-items:center;gap:8px;font-weight:inherit;margin:0 0 6px;cursor:pointer"';
const TICK_INPUT = ' style="width:auto;height:auto;margin:0;flex:none"';
const clean = (s: string, n: number) => s.replace(/\s+/g, " ").trim().slice(0, n);
/** An element holding two or more field boxes side by side (each child holds exactly one field). */
const isRow = (e: Element) => e.name !== "label" && e.name !== "form" && kids(e).length >= 2 && kids(e).every((k) => typable(k) || descendants(k).filter(typable).length === 1) && kids(e).filter((k) => !typable(k)).length >= 2;

export function addFormField(files: DraftFile[], page: string, path: number[], tags: string[], spec: NewField): { ok: true; files: DraftFile[]; name: string; names: string[] } | { ok: false; error: string } {
  if (spec.second?.second) return { ok: false, error: "A row holds two fields." };
  const specs = spec.second ? [spec, spec.second] : [spec];
  for (const s of specs) {
    if (!(FIELD_TYPES as readonly string[]).includes(s.type)) return { ok: false, error: "That kind of field is not available." };
    if (!clean(s.label, 80)) return { ok: false, error: "Give the field a label, for example: Date of birth." };
    if (MANY.has(s.type) && (s.options ?? []).map((o) => clean(o, 80)).filter(Boolean).length < 2) return { ok: false, error: "A list of choices needs at least two choices, one per line." };
    if (spec.second && !(ROW_TYPES as readonly string[]).includes(s.type)) return { ok: false, error: "Two fields in a row can be short text, email, phone, number, date, time or a drop-down list." };
  }
  const f = files.find((x) => x.path === page && !x.b64); if (!f) return { ok: false, error: "That page was not found." };
  const form = findForm(f.content, path, tags); if (!form) return { ok: false, error: "Select a form, or a field inside one, to add a field to it." };
  const all = descendants(form);

  // names from the labels that no other field of the form uses (never one starting with "_", which the CMS keeps for itself), and ids no other element has
  const used = new Set(all.filter(named).map((e) => e.attribs.name.toLowerCase()));
  const ids = new Set([...f.content.matchAll(/\sid\s*=\s*["']([^"']+)/gi)].map((m) => m[1]));
  const nameFor = (label: string) => {
    const base = label.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s-]+/g, "_").replace(/^_+/, "").slice(0, 40) || "field";
    let name = base; for (let n = 2; used.has(name); n++) name = `${base}_${n}`; used.add(name);
    let id = `f-${name.replace(/_/g, "-")}`; for (let n = 2; ids.has(id); n++) id = `f-${name.replace(/_/g, "-")}-${n}`; ids.add(id);
    return { name, id };
  };

  // the form's own last field: its control, the box around it (the highest element holding only that one field) and its label
  const controls = all.filter(typable); const last = controls[controls.length - 1] ?? null;
  let box: Element | null = null;
  if (last) for (let p = last.parent as Element | null; p && p !== form && isEl(p); p = p.parent as Element | null) { if (descendants(p).filter(typable).length !== 1) break; if (p.name !== "label") box = p; }   // a label around its input is the label, not the box
  const scope = box ?? form;
  let lab: Element | null = null;
  for (let p = last?.parent as Element | null; p && p !== form && isEl(p); p = p.parent as Element | null) if (p.name === "label") { lab = p; break; }
  if (!lab && last?.attribs.id) lab = descendants(scope).find((e) => e.name === "label" && e.attribs.for === last.attribs.id) ?? null;
  const wraps = !!(lab && last && descendants(lab).includes(last));
  // the form's own row of fields, and its own group of choices (the label around each choice, the text inside it, the group's title)
  const row = all.find(isRow) ?? null;
  const firstChoice = all.find(choice) ?? null;
  let optLab: Element | null = null;
  for (let p = firstChoice?.parent as Element | null; p && p !== form && isEl(p); p = p.parent as Element | null) if (p.name === "label") { optLab = p; break; }
  const group = firstChoice ? (all.find((e) => e.name === "fieldset" && descendants(e).includes(firstChoice)) ?? null) : null;
  const legend = group ? (kids(group).find((e) => e.name === "legend") ?? null) : null;
  const span = optLab ? (kids(optLab).find((e) => e.name === "span") ?? null) : null;

  const auto: Partial<Record<FieldType, string>> = { email: ' inputmode="email" autocomplete="email"', tel: ' inputmode="tel" autocomplete="tel"', number: ' inputmode="decimal"' };
  const made: string[] = [];
  // a form with a field layout: the new boxes and rows are marked like its others, so the layout places them too
  const laid = "data-fl" in form.attribs; const fb = laid ? " data-fb" : ""; const fr = laid ? " data-fr" : "";
  /** One field, as lines at indentation `ind`, made like the form's own. */
  const fieldHtml = (s: NewField, ind: string): string => {
    const { name, id } = nameFor(clean(s.label, 80)); made.push(name);
    const text = escHtml(clean(s.label, 80)); const req = s.required ? " required" : "";
    const options = (s.options ?? []).map((o) => clean(o, 80)).filter(Boolean).slice(0, 30);
    if (s.type === "radio" || s.type === "checkboxes") {
      const type = s.type === "radio" ? "radio" : "checkbox";
      const opts = options.map((o, i) => `${ind}  <label${optLab ? cls(optLab) : TICK_LABEL}><input type="${type}" name="${name}" value="${escHtml(o)}"${type === "radio" && i === 0 ? req : ""}${optLab ? "" : TICK_INPUT}>${span ? `<span${cls(span)}>${escHtml(o)}</span>` : ` ${escHtml(o)}`}</label>`).join("\n");
      const open = group ? `<fieldset${cls(group)}${fb}>` : `<fieldset${cls(box)}${fb} style="border:0;padding:0;margin:0;min-width:0">`;
      // the question: the form's own group title, else written like the form's own labels
      const title = group ? `<legend${cls(legend)}>${text}</legend>` : lab && !wraps ? `<legend style="padding:0"><label${cls(lab)}>${text}</label></legend>` : `<legend style="padding:0">${text}</legend>`;
      return `${ind}${open}\n${ind}  ${title}\n${opts}\n${ind}</fieldset>`;
    }
    const ph = s.placeholder?.trim() ? ` placeholder="${escHtml(s.placeholder.trim().slice(0, 120))}"` : "";
    const ccls = s.type === "checkbox" ? "" : cls(last);
    const control = s.type === "textarea" ? `<textarea id="${id}" name="${name}"${ccls}${ph}${req}></textarea>`
      : s.type === "select" ? `<select id="${id}" name="${name}"${ccls}${req}><option value="">Choose…</option>${options.map((o) => `<option>${escHtml(o)}</option>`).join("")}</select>`
      : s.type === "checkbox" ? `<input id="${id}" name="${name}" type="checkbox" value="Yes"${req}${TICK_INPUT}>`
      : `<input id="${id}" name="${name}" type="${s.type}"${auto[s.type] ?? ""}${ccls}${ph}${req}>`;
    const pair = s.type === "checkbox" ? `<label for="${id}"${TICK_LABEL}>${control} ${text}</label>`
      : wraps ? `<label${cls(lab)}>${text} ${control}</label>` : `<label for="${id}"${cls(lab)}>${text}</label>${control}`;
    const mine = s.type === "checkbox" ? "" : fb;   // a single tick box is not a field box a layout places
    return box ? `${ind}<${box.name}${cls(box)}${mine}>\n${ind}  ${pair}\n${ind}</${box.name}>` : mine ? `${ind}<div${mine}>${pair}</div>` : `${ind}${pair}`;
  };
  const block = (ind: string) => !spec.second ? fieldHtml(spec, ind)
    : `${ind}${row ? `<${row.name}${cls(row)}${fr}>` : `<div${fr} style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px">`}\n${fieldHtml({ ...spec, second: null }, ind + "  ")}\n${fieldHtml(spec.second, ind + "  ")}\n${ind}</${row ? row.name : "div"}>`;

  // where it goes (after the last field, or after the row it sits in), and the indentation of that line
  let anchor: Element | null = box ?? (wraps ? lab : last);
  // a group of choices after the last typed field (choice buttons added earlier, say) counts as the last field
  const lastChoice = all.filter(choice).pop();
  if (lastChoice) {
    let g: Element | null = null;
    for (let p = lastChoice.parent as Element | null; p && p !== form && isEl(p); p = p.parent as Element | null) { if (descendants(p).some((e) => typable(e) || isSend(e))) break; g = p; }
    if (g && (at(g).endIndex ?? -1) > (anchor ? at(anchor).endIndex ?? -1 : -1)) anchor = g;
  }
  if (anchor && row && descendants(row).includes(anchor)) anchor = row;
  const indentOf = (i: number) => /^[ \t]*/.exec(f.content.slice(f.content.lastIndexOf("\n", i - 1) + 1, i))?.[0] ?? "";   // the line's own indentation
  let pos: number | null; let out: string;
  const end = anchor ? at(anchor).endIndex : null;
  if (anchor && end != null) {
    pos = end + 1; out = `\n${block(indentOf(at(anchor).startIndex ?? 0))}`;
  } else {
    // no field yet: before the send button, else at the end of the form
    const btn = all.find((e) => (e.name === "button" && !/^(button|reset)$/i.test(e.attribs.type ?? "")) || (e.name === "input" && /^submit$/i.test(e.attribs.type ?? "")));
    pos = btn ? at(btn).startIndex : at(form).endIndex != null ? f.content.lastIndexOf("</form>", (at(form).endIndex ?? 0) + 1) : null;
    if (pos == null || pos < 0) return { ok: false, error: "That form could not be found any more. Click it again." };
    const ind = indentOf(pos); const b = block(ind).slice(ind.length);
    out = !spec.second && spec.type !== "radio" && spec.type !== "checkboxes" ? `<p>${b}</p>\n${ind}` : `${b}\n${ind}`;
  }
  const html = withDropdownLook(files, page, f.content.slice(0, pos) + out + f.content.slice(pos));
  return { ok: true, name: made[0], names: made, files: files.map((x) => (x === f ? { ...x, content: html } : x)) };
}

/** The boxes of a form's fields (the highest element around one field), its rows (an element holding two or more of them) and the element
    holding them all. A field with no box of its own is given one: its label and box are wrapped together, so a layout can place them. */
function fieldParts(form: Element) {
  const all = descendants(form);
  const boxes: Element[] = []; const wrap: { from: Element; to: Element }[] = [];
  for (const c of all.filter(typable)) {
    let b: Element | null = null;
    for (let p = c.parent as Element | null; p && p !== form && isEl(p); p = p.parent as Element | null) { if (descendants(p).filter(typable).length !== 1 || descendants(p).some(isSend)) break; b = p; }
    if (b) { if (!boxes.includes(b)) boxes.push(b); continue; }
    // no box: the label just before it (for=its id), wrapped together with it
    const sib = (c.parent as Element).children; const i = sib.indexOf(c);
    let j = i - 1; while (j >= 0 && sib[j].type === "text" && !(sib[j] as unknown as { data: string }).data.trim()) j--;
    const l = sib[j] as Element | undefined;
    if (l && isEl(l) && l.name === "label" && (!l.attribs.for || l.attribs.for === c.attribs.id)) wrap.push({ from: l, to: c });
  }
  for (const g of all.filter((e) => e.name === "fieldset" && descendants(e).some(choice) && !descendants(e).some(typable))) boxes.push(g);
  const rows = all.filter((e) => !boxes.includes(e) && kids(e).filter((k) => boxes.includes(k)).length >= 2 && kids(e).every((k) => boxes.includes(k)));
  // the element holding every box and row: the lowest one around them all
  const tops = boxes.map((b) => { let x: Element = b; while (x.parent && x.parent !== form && rows.includes(x.parent as Element)) x = x.parent as Element; return x; });
  let holder: Element = form;
  if (tops.length) { const chain = (e: Element) => { const out: Element[] = []; for (let p = e.parent as Element | null; p && isEl(p); p = p.parent as Element | null) { out.push(p); if (p === form) break; } return out; };
    const first = chain(tops[0]); holder = first.find((p) => tops.every((t) => chain(t).includes(p))) ?? form; }
  return { boxes, rows, holder, wrap };
}

/** Gives the selected form a field layout ("site" = the website's own again), marking its field boxes so the layout can place them. */
export function setFormLayout(files: DraftFile[], page: string, path: number[], tags: string[], layout: string): { ok: true; files: DraftFile[] } | { ok: false; error: string } {
  if (layout !== "site" && !(FIELD_LAYOUTS as readonly string[]).includes(layout)) return { ok: false, error: "That field layout is not available." };
  const f = files.find((x) => x.path === page && !x.b64); if (!f) return { ok: false, error: "That page was not found." };
  const form = findForm(f.content, path, tags); if (!form) return { ok: false, error: "Select a form, or a field inside one, to change how its fields sit." };
  const s = at(form).startIndex; if (s == null) return { ok: false, error: "That form could not be found any more. Click it again." };
  const edits: { pos: number; text: string }[] = [];
  const mark = (e: Element, attr: string) => { if (e !== form && !(attr in e.attribs) && at(e).startIndex != null) edits.push({ pos: at(e).startIndex! + 1 + e.name.length, text: ` ${attr}` }); };
  const parts = fieldParts(form);
  if (layout !== "site") {
    parts.boxes.forEach((b) => mark(b, "data-fb")); parts.rows.forEach((r) => mark(r, "data-fr")); mark(parts.holder, "data-fc");
    for (const w of parts.wrap) { const a = at(w.from).startIndex, b = at(w.to).endIndex; if (a != null && b != null) { edits.push({ pos: a, text: "<div data-fb>" }); edits.push({ pos: b + 1, text: "</div>" }); } }
  }
  let q = "", i = s; for (; i < f.content.length; i++) { const ch = f.content[i]; if (q) { if (ch === q) q = ""; } else if (ch === '"' || ch === "'") q = ch; else if (ch === ">") break; }
  let open = f.content.slice(s, i + 1).replace(/\sdata-fl\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/\sdata-fc\b(?!\s*=)/gi, "");
  if (layout !== "site") open = open.replace(/^<form\b/i, `<form data-fl="${layout}"${parts.holder === form ? " data-fc" : ""}`);
  let html = f.content;
  for (const e of edits.sort((a, b) => b.pos - a.pos)) html = html.slice(0, e.pos) + e.text + html.slice(e.pos);
  html = withDropdownLook(files, page, withFormStyles(html.slice(0, s) + open + html.slice(i + 1)));
  return { ok: true, files: files.map((x) => (x === f ? { ...x, content: html } : x)) };
}
/** The field layout a form has now (for the editor's picker). */
export const formLayoutOf = (openTag: string) => /\sdata-fl\s*=\s*["']?([a-z]+)/i.exec(openTag)?.[1] ?? "site";

/* Choice style, chosen in the editor (Form style → Choice style): how a form's choice buttons and tick boxes look, whatever its look.
   The looks above style typing boxes and the button only, so choices kept the browser's small dots. The form gets data-fo="<style>";
   the colour is the form's own button colour (--fs-a). Each choice stays a real radio or tick box underneath, for keyboards and screen readers. */
export const CHOICE_STYLES = ["plain", "chips", "cards", "buttons"] as const;
export type ChoiceStyle = (typeof CHOICE_STYLES)[number];
function choiceRules(s: ChoiceStyle): string {
  const O = `form[data-fo="${s}"][data-fo]`; const A = "var(--fs-a,#2563eb)";
  // a choice: a label around a choice button, or around a tick box that sits with other tick boxes (a lone "I agree" box is left alone)
  const opts = [`${O} label:has(> input[type=radio])`, `${O} label:has(> input[type=checkbox]):is(:has(+ label > input[type=checkbox]), label + label)`];
  const opt = (x = "") => opts.map((o) => o + x).join(",");
  const groups = [`${O} :is(fieldset,div,p,li,ul,span):has(> label > input[type=radio])`, `${O} :is(fieldset,div,p,li,ul,span):has(> label > input[type=checkbox]):has(> label + label > input[type=checkbox])`].join(",");
  const hide = `${opt(" > input")}{position:absolute!important;opacity:0!important;width:1px!important;height:1px!important;margin:0!important;pointer-events:none}${opt()}{position:relative}`;
  const dot = `${opt(" > input")}{width:18px!important;height:18px!important;margin:0!important;flex:none;accent-color:${A}}`;
  const focus = `${opt(":has(> input:focus-visible)")}{outline:2px solid ${A};outline-offset:2px}`;
  const base = `${opt()}{margin:0!important;cursor:pointer;line-height:1.25;transition:background .15s,border-color .15s,color .15s,box-shadow .15s}${focus}`;
  const edge = "1px solid color-mix(in srgb,currentColor 24%,transparent)";
  switch (s) {
    case "plain": return `${groups}{display:flex!important;flex-direction:column;gap:10px!important}${base}${opt()}{display:flex!important;align-items:center;gap:10px;font-weight:400;width:auto!important}${dot}`;
    case "chips": return `${groups}{display:flex!important;flex-wrap:wrap;gap:8px!important}${base}${hide}${opt()}{display:inline-flex!important;align-items:center;padding:9px 18px!important;border:${edge};border-radius:999px;font-weight:500;width:auto!important}`
      + `${opt(":has(> input:checked)")}{background:${A}!important;border-color:${A}!important;color:#fff!important}${opt(":hover")}{border-color:${A}}`;
    case "cards": return `${groups}{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px!important}${base}${opt()}{display:flex!important;align-items:center;gap:10px;padding:14px 16px!important;border:${edge};border-radius:12px;font-weight:500;width:auto!important}${dot}`
      + `${opt(":has(> input:checked)")}{border-color:${A}!important;background:color-mix(in srgb,${A} 9%,transparent)!important;box-shadow:0 0 0 1px ${A}}${opt(":hover")}{border-color:${A}}`;
    case "buttons": return `${groups}{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:6px!important}${base}${hide}${opt()}{display:flex!important;justify-content:center;align-items:center;text-align:center;padding:11px 12px!important;border:${edge};border-radius:8px;font-weight:600;width:auto!important}`
      + `${opt(":has(> input:checked)")}{background:${A}!important;border-color:${A}!important;color:#fff!important}${opt(":hover")}{border-color:${A}}`;
  }
}

/** Gives the selected form's choices a style ("site" = the website's own again), and optionally the colour of the chosen ones. */
export function setFormChoices(files: DraftFile[], page: string, path: number[], tags: string[], style: string, accent = ""): { ok: true; files: DraftFile[] } | { ok: false; error: string } {
  if (style !== "site" && !(CHOICE_STYLES as readonly string[]).includes(style)) return { ok: false, error: "That choice style is not available." };
  if (accent && !COLOR.test(accent)) return { ok: false, error: "The colour must be a colour code like #2563eb." };
  const f = files.find((x) => x.path === page && !x.b64); if (!f) return { ok: false, error: "That page was not found." };
  const form = findForm(f.content, path, tags); if (!form) return { ok: false, error: "Select a form, or a field inside one, to change its choices." };
  if (style !== "site" && !descendants(form).some(choice)) return { ok: false, error: "This form has no choice buttons or tick boxes yet. Add some with Add a field, then pick their style." };
  const s = at(form).startIndex; if (s == null) return { ok: false, error: "That form could not be found any more. Click it again." };
  let q = "", i = s; for (; i < f.content.length; i++) { const ch = f.content[i]; if (q) { if (ch === q) q = ""; } else if (ch === '"' || ch === "'") q = ch; else if (ch === ">") break; }
  let open = f.content.slice(s, i + 1).replace(/\sdata-fo\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  if (style !== "site") open = open.replace(/^<form\b/i, `<form data-fo="${style}"`);
  // the colour is shared with the form's button colour (--fs-a); it changes only when one is given
  if (accent) {
    open = open.replace(/(\sstyle\s*=\s*")([^"]*)"/i, (_m, pre: string, css: string) => { const rest = css.split(";").map((x) => x.trim()).filter((x) => x && !/^--fs-a\s*:/i.test(x)); return rest.length ? `${pre}${rest.join(";")}"` : ""; });
    open = /\sstyle\s*=\s*"/i.test(open) ? open.replace(/(\sstyle\s*=\s*")/i, `$1--fs-a:${accent};`) : open.replace(/^<form\b/i, `<form style="--fs-a:${accent}"`);
  }
  const html = withDropdownLook(files, page, withFormStyles(f.content.slice(0, s) + open + f.content.slice(i + 1)));
  return { ok: true, files: files.map((x) => (x === f ? { ...x, content: html } : x)) };
}
/** The choice style a form has now (for the editor's picker). */
export const formChoicesOf = (openTag: string) => /\sdata-fo\s*=\s*["']?([a-z]+)/i.exec(openTag)?.[1] ?? "site";

/* Drop-downs that look like the website's own boxes. Many websites style only their text boxes (".form input, .form textarea"), so a
   drop-down added to the form would keep the browser's plain grey look. The website's own rules for text boxes are copied for drop-downs
   into one <style data-cms-selects> block, made again on every form change; a page with no drop-down in a form gets none. */
const SELECTS = "data-cms-selects";
const TEXTY = /\[type\s*=\s*["']?(radio|checkbox|hidden|submit|button|reset|range|file|image|color)/i;
/** The page's own CSS: its style blocks (not ours) and the stylesheets it links to that are in the draft. */
export function pageCss(files: DraftFile[], page: string, html: string): string {
  const own = [...html.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi)].filter((m) => !/data-cms-/i.test(m[1])).map((m) => m[2]);
  const dir = page.includes("/") ? page.slice(0, page.lastIndexOf("/") + 1) : "";
  const linked = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]).filter((t) => /rel\s*=\s*["']?stylesheet/i.test(t))
    .map((t) => /href\s*=\s*["']([^"'#?]+)/i.exec(t)?.[1] ?? "").filter((h) => h && !/^(https?:)?\/\//i.test(h))
    .map((h) => { const parts = (h.startsWith("/") ? h.slice(1) : dir + h).split("/"); const out: string[] = []; for (const p of parts) { if (p === "..") out.pop(); else if (p && p !== ".") out.push(p); } return out.join("/"); })
    .map((p) => files.find((x) => x.path === p && !x.b64)?.content ?? "");
  return [...linked, ...own].join("\n");
}
/** The top-level rules (not inside @media and the like), as selector and declarations. */
export function topRules(css: string): [string, string][] {
  css = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: [string, string][] = []; let depth = 0, start = 0, sel = "";
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === "{") { if (depth === 0) { sel = css.slice(start, i).trim(); start = i + 1; } depth++; }
    else if (ch === "}") { depth--; if (depth === 0) { if (sel && !sel.startsWith("@")) out.push([sel, css.slice(start, i).trim()]); start = i + 1; } if (depth < 0) depth = 0; }
    else if (ch === ";" && depth === 0) start = i + 1;
  }
  return out;
}
export function dropdownRules(css: string): string {
  const rules = topRules(css); const have = new Set(rules.flatMap(([s]) => s.split(",").map((x) => x.trim())));
  let out = "";
  for (const [sel, body] of rules) {
    if (!body || /[{}<]/.test(body)) continue;
    const made = sel.split(",").map((x) => x.trim()).filter((x) => !TEXTY.test(x)).flatMap((x) => {
      // the last "input" in the selector, standing for the box itself (".form input", ".form input:focus", "input[type=email]")
      const m = /(^|[\s>+~(])input((?:\[[^\]]*\]|:[\w-]+(?:\([^)]*\))?)*)\s*$/i.exec(x); if (!m) return [];
      const rest = m[2].replace(/\[[^\]]*\]/g, ""); // a type is about text boxes; a state (:focus, :hover) carries over
      if (/::?placeholder|::?-webkit|:autofill/i.test(rest)) return [];
      const v = x.slice(0, m.index) + m[1] + "select" + rest; return have.has(v) ? [] : [v];
    });
    if (made.length) out += `${[...new Set(made)].join(",")}{${body}}`;
  }
  return out;
}
export function withDropdownLook(files: DraftFile[], page: string, html: string): string {
  html = html.replace(/<style data-cms-selects>[\s\S]*?<\/style>\n?/gi, "");
  if (!/<form\b[\s\S]*?<select\b[\s\S]*?<\/form>/i.test(html)) return html;
  const rules = dropdownRules(pageCss(files, page, html)); if (!rules) return html;
  const block = `<style ${SELECTS}>${rules}</style>\n`;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${block}</head>`) : block + html;
}
