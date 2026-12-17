/* Step 10, AI FIX: what the check found broken (a button that changes nothing, a hover with no look, a form that goes nowhere, an error) goes to the AI
   with only the code around it: the element's HTML, the CSS rules that name its classes, and what its click or hover replays. The AI answers with exact
   find-and-replace edits to index.html, css/style.css and js/script.js; each edit is applied only when its text is found exactly once, and the check runs again.
   One request per round, kept small (about 10k tokens), so the whole build stays inside its budget. */
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join } from "path";
import { askAI } from "../ai";
import type { SiteCheck } from "./sitecheck";

export type FixEdit = { file: string; find: string; replace: string; why?: string };
export type FixResult = { asked: number; applied: FixEdit[]; skipped: Array<FixEdit & { reason: string }>; notes: string[] };

const FILES = ["index.html", "css/style.css", "js/script.js"];
const cut = (t: string, n: number) => (t.length > n ? t.slice(0, n) + " …" : t);

/** the nth element (page order) whose class list holds `cls`, as written in the HTML */
function elementHtml(html: string, cls: string, nth: number): string {
  const re = new RegExp(`<([a-zA-Z][\\w-]*)\\b[^>]*\\bclass="(?:[^"]*\\s)?${cls.replace(/[-]/g, "\\-")}(?:\\s[^"]*)?"[^>]*>`, "g");
  let m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(html))) { if (i++ < nth) continue;
    const tag = m[1], start = m.index; let depth = 0; const t = new RegExp(`<(/?)${tag}\\b[^>]*?(/?)>`, "g"); t.lastIndex = start;
    for (let x: RegExpExecArray | null; (x = t.exec(html));) { if (x[2]) { if (!depth) return html.slice(start, t.lastIndex); continue; } depth += x[1] ? -1 : 1; if (!depth) return html.slice(start, t.lastIndex); }
    return html.slice(start, start + 1500); }
  return "";
}

/** the replayed click and hover tracks of one place, from the page's script */
function tracksOf(js: string, cls: string, nth: number): string[] {
  const key = `"a":["${cls}",${nth}]`; const out: string[] = [];
  for (let i = js.indexOf(key); i >= 0 && out.length < 3; i = js.indexOf(key, i + 1)) { const s = js.lastIndexOf("{\"w\":", i); const e = js.indexOf("]]}", i); if (s >= 0 && e > 0) out.push(js.slice(s, e + 3)); }
  return out;
}

const SYSTEM = `You fix a static website (index.html, css/style.css, js/script.js) that a tester found broken. Answer with JSON only:
{"edits":[{"file":"index.html|css/style.css|js/script.js","find":"exact text copied from the code shown","replace":"new text","why":"one line"}],"notes":["what you could not fix and why"]}
Rules: "find" must be copied exactly from the code shown and be long enough to occur only once in its file. Change as little as possible. Never remove an animation,
a hover look or a click effect: make it work. Keep the client's words, colours (var(--brand), --brand-dark, --brand-soft, --brand-deep, --brand-ink) and photos. Do not add
libraries. How the page script works: clicks and hovers are replayed from recorded tracks {w,h,a,e}: "a" is the place [class, copy number, ...child path] of the button
(h:1 = hover), "e" lists [state, place, kind, value] changes (kind class|style|text|html; state 0 = on/hover-in, 1 = off/hover-out). find(place) takes the copy-number-th
shown element with that class. A hover with no visible look can get one in css/style.css with :hover (use the theme colours). A button whose recorded change cannot be
found can be fixed in the track or with a small CSS/JS addition.`;

export async function aiFix(dir: string, checks: SiteCheck[], o: { maxChars?: number } = {}): Promise<FixResult> {
  const read = (f: string) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), "utf8") : "");
  const html = read("index.html"), css = read("css/style.css"), js = read("js/script.js");
  const rules = css.match(/[^{}]+\{[^{}]*\}/g) ?? [];
  const parts: string[] = []; const seen = new Set<string>(); let asked = 0;
  for (const c of checks) {
    const w = c.width >= 1200 ? "desktop" : c.width >= 810 ? "tablet" : "phone";
    for (const [kind, list] of [["click", c.clicks.failed], ["hover", c.hovers.failed]] as const) for (const f of list) {
      const m = f.match(/@([\w-]+)#(\d+)$/); const k = m ? `${kind}:${m[1]}#${m[2]}` : `${kind}:${f}`;
      if (seen.has(k)) { const p = parts.find((x) => x.includes(`[${k}]`)); if (p && !p.includes(w)) parts[parts.indexOf(p)] = p.replace(/ at: /, ` at: ${w}, `); continue; }
      seen.add(k); asked++;
      let block = `## [${k}] ${kind} does not work at: ${w}\nTester: ${f.replace(/ @[\w-]+#\d+$/, "")}`;
      if (m) { const el = elementHtml(html, m[1], +m[2]); const cl = new Set((el.match(/class="([^"]*)"/)?.[1] ?? m[1]).split(/\s+/));
        const rs = rules.filter((r) => [...cl].some((x) => x && r.includes("." + x))).slice(0, 8).map((r) => cut(r.trim(), 320));
        block += `\nElement (index.html):\n${cut(el, 900)}\nCSS rules naming its classes:\n${rs.join("\n") || "(none)"}\nIts tracks (js/script.js):\n${tracksOf(js, m[1], +m[2]).map((t) => cut(t, 500)).join("\n") || "(none)"}`; }
      parts.push(block);
    }
    if (c.deadButtons.length) parts.push(`## [deadbuttons] buttons that look pressable but do nothing at ${w}: ${c.deadButtons.slice(0, 10).join(" | ")}. Link each to the right place (a page section, a client link) or make it do what its words say`);
    if (c.forms.noAction) parts.push(`## [forms] ${c.forms.noAction} form(s) go nowhere at ${w}: give each an action (the contact form uses action="mailto:..." method=post enctype=text/plain data-form)`);
    if (c.unreadable.length) parts.push(`## [unreadable] text hard to read at ${w} (text colour too close to the colour behind it): ${c.unreadable.slice(0, 12).join(" | ")}. Fix the colour or the background in css/style.css with the theme colours`);
    if (c.errors.length) parts.push(`## [errors] at ${w}: ${c.errors.slice(0, 5).join(" | ")}`);
    if (c.sideScroll > 2) parts.push(`## [sidescroll] the page scrolls sideways by ${c.sideScroll}px at ${w}`);
  }
  const notes: string[] = [];
  if (!parts.length) return { asked: 0, applied: [], skipped: [], notes };
  // forms and errors repeat per width: once is enough
  const uniq = [...new Set(parts.map((p) => p.replace(/ at (desktop|tablet|phone)/, "")))];
  let body = ""; for (const p of uniq) { if (body.length + p.length > (o.maxChars ?? 40_000)) { notes.push("more problems than fit in one request: the rest wait for the next round"); break; } body += p + "\n\n"; }
  const r = await askAI({ system: SYSTEM, messages: [{ role: "user", content: `The tester's findings, with the code around each:\n\n${body}` }], maxTokens: 6000, tier: "main" });
  let out: { edits?: FixEdit[]; notes?: string[] } = {};
  try { const t = r.text; out = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); } catch { notes.push("the AI's answer was not JSON: nothing applied"); }
  const files: Record<string, string> = {}; for (const f of FILES) files[f] = read(f);
  const applied: FixEdit[] = [], skipped: FixResult["skipped"] = [];
  for (const e of out.edits ?? []) {
    if (!(e.file in files)) { skipped.push({ ...e, reason: "unknown file" }); continue; }
    const n = e.find ? files[e.file].split(e.find).length - 1 : 0;
    if (n !== 1) { skipped.push({ ...e, reason: n ? `found ${n} times` : "not found" }); continue; }
    files[e.file] = files[e.file].replace(e.find, () => e.replace); applied.push(e);
  }
  for (const f of FILES) if (files[f] !== read(f)) writeFileSync(join(dir, f), files[f]);
  return { asked, applied, skipped, notes: [...notes, ...(out.notes ?? [])] };
}
