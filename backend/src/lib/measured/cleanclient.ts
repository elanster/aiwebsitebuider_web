/* The client's own website from a clean copy (cssclone.ts): research first (the field, real competitors, the words customers search for, their
   questions), then the words of every slot written for the client, the demo cards included (each card's demo becomes an example of the
   client's own work), then stock photos chosen from the words beside each picture, the client's logo or name, and the client's main colour on
   the filled buttons. The reference's words, photos and logo never stay. */
import sharp from "sharp";
import { askAI } from "../ai";
import { askJSON } from "./aijson";
import { findStockPhotos } from "../stockphotos";
import { researchIndex, type Research } from "../indexresearch";
import type { FormBrief } from "../productindex";
import { fitPhotos, type Client } from "./personalize";
import type { CleanCapture } from "./cssclone";
import type { DemoTrack } from "./demorec";

/** links: where the site's buttons go (signup, login, demo = booking page, linkedin, x, youtube, instagram, facebook, blog, terms, privacy, …) */
export type CleanClient = Client & { page?: string; domain?: string; logo?: { path: string; b64: string }; form?: Partial<FormBrief>; email?: string; links?: Record<string, string> };

/** Buttons and links that go nowhere (the reference's sign-up, log-in, demo, social and page links) get the client's own address, chosen by what they say. */
export function clientLinks(html: string, client: CleanClient): { html: string; open: string[] } {
  const L = client.links ?? {}; const open = new Set<string>();
  const mail = client.email ?? (client.domain ? "hello@" + client.domain : "");
  const RULES: Array<[RegExp, string[]]> = [
    [/\b(log ?in|sign ?in)\b/i, ["login"]], [/\b(demo|talk to sales|contact sales|book a call|book)\b/i, ["demo", "contact"]],
    [/\b(start|sign ?up|get started|try|free|join)\b/i, ["signup"]], [/linkedin/i, ["linkedin"]], [/\b(x|twitter)\b/i, ["x", "twitter"]],
    [/youtube/i, ["youtube"]], [/instagram/i, ["instagram"]], [/facebook/i, ["facebook"]], [/\bblog\b/i, ["blog"]], [/\bterms\b/i, ["terms"]],
    [/\bprivacy\b/i, ["privacy"]], [/\bsecurity\b/i, ["security"]], [/\babout\b/i, ["about"]], [/\bcontact\b/i, ["contact"]], [/\bcareers?\b/i, ["careers"]]];
  const out = html.replace(/<a\b([^>]*)\shref="(#[^"]*)"([^>]*)>([\s\S]*?)<\/a>/g, (m, pre, href, post, inner) => {
    const text = (inner.replace(/<[^>]+>/g, " ") + " " + ((pre + post).match(/aria-label="([^"]*)"/)?.[1] ?? "")).replace(/\s+/g, " ").trim();
    for (const [re, keys] of RULES) { if (!re.test(text)) continue;
      // a link to a part of the page stays, unless it is an account or demo button (the reference's "Log in" went to its own pricing part)
      if (href !== "#" && !(keys[0] === "login" || keys[0] === "signup" || keys[0] === "demo") ) return m;
      if (href !== "#" && !keys.map((k) => L[k]).find(Boolean)) {
        // 17 Dec (Ledgerly): a sign-up button whose part of the page is NOT about plans or contact (the template's "Start free" jumped to its reviews) leads to the pricing page instead
        if (keys[0] === "signup" && html.includes('href="pricing.html"')) { const id = href.slice(1); const at = id ? html.indexOf('id="' + id + '"') : -1;
          const near = at >= 0 ? html.slice(at, at + 6000).replace(/<[^>]+>/g, " ") : ""; if (at >= 0 && !/pric|plan|per month|\/ ?mo\b|contact|sign ?up|get started|start free/i.test(near)) { open.add("signup"); return "<a" + pre + ' href="pricing.html"' + post + ">" + inner + "</a>"; } }
        return m; }
      const url = keys.map((k) => L[k]).find(Boolean) ?? (keys.includes("demo") || keys.includes("contact") ? (mail ? "mailto:" + mail : "") : "");
      // 17 Dec (Ledgerly): 28 "Get started" / "Start free" buttons did nothing (href="#") until the owner gives a sign-up address. Until then they lead to the pricing page or part, else the contact email
      const fb = (keys[0] === "signup" || keys[0] === "login") ? (html.includes('href="pricing.html"') ? "pricing.html" : /id="pricing"/.test(html) ? "#pricing" : mail ? "mailto:" + mail : "") : "";
      if (!url) { open.add(keys[0]); if (!fb || fb === href) return m; return "<a" + pre + ' href="' + fb + '"' + post + ">" + inner + "</a>"; }
      const ext = /^https?:/.test(url) ? ' target="_blank" rel="noopener"' : "";
      return "<a" + pre + ' href="' + url.replace(/"/g, "&quot;") + '"' + ext + post + ">" + inner + "</a>"; }
    return m; });
  return { html: out, open: [...open] };
}
export type CleanClientResult = { head: string; seo: Record<string, string>; html: string; css: string; demos: DemoTrack[]; images: Array<{ path: string; b64: string }>; research?: Research; answers: Record<string, string>; requests: number; missing: string[]; notes: string[] };

const SYSTEM = `You write the words of ONE web page for a real business, slot by slot. The page's design comes from a reference site; each slot is a place for text with a job.
Rules:
- Use the business facts given. Never invent prices, awards, addresses or claims about the business that are not in the facts.
  A slot that needs a fact the business does not have gets a short, believable EXAMPLE the owner edits later, never a [bracket] placeholder:
  a statistic, counter or result gets a modest example number for a business of this size (8+ years, 120+ projects, 98%, 6 weeks); a customer quote
  gets an example quote about this business's own service; a person's name gets a first name and initial ("Sarah M."); their role gets a plain role
  ("Café owner, Leeds"). An awards list gets the business's own milestones or services instead of awards. These examples are listed for the owner to replace.
- The reference text is shown ONLY so you understand the slot's job and length. Never reuse its words, product names, brand name or facts.
- Use the research: put the search words customers use into headings and lines where they read naturally; answer the customers' questions; cover what competitors' sites miss. Never name a competitor.
- DEMO slots (group "demo ..."): a card or a dashboard shows a small live example of the product at work (a chat, a task list, a form being filled). Rewrite it as the same kind of example of THIS business's own work, step by step, short like the reference (app labels 1-3 words, messages one short line). Times and counters may stay as plain times ("2:41 PM", "42s").
- Pricing plans: every plan has its OWN name (a ladder like Free, Starter, Pro, Agency); two plans never share a name, a price or a feature list, and a free plan says Free.
- Keep each text close to the given length (chars); headings short and strong; buttons 1-3 words; labels 1-4 words.
- Cards and list items in one section are DIFFERENT items, even when the reference repeats the same text in them: give each its own heading and its own description (one per service, feature or step from the facts), and each card's button names that card's own item. Never give two headings or two descriptions on one page the same text.
- Same language as the facts unless a language is given. No emojis. Plain text, no markup.
Reply with ONE JSON object only: {"<slot id>": "<text>", ...} covering every id you were given.`;

const jsonOf = (t: string): Record<string, string> => { const a = t.indexOf("{"), b = t.lastIndexOf("}"); if (a < 0 || b <= a) throw new Error("no JSON object"); return JSON.parse(t.slice(a, b + 1)); };
const words = (s: string) => /[A-Za-zÀ-￿]{2,}/.test(s);

/** The demo texts (typed text, changed labels, rows added as HTML), each once: typing (a value that grows into a longer one at the same place) counts as its final text only. */
function demoTexts(demos: DemoTrack[], page: string[] = []): { finals: string[]; prefixOf: Map<string, string> } {
  const finals = new Set<string>(); const prefixOf = new Map<string, string>();
  for (const d of demos) {
    // every text the demo shows (typed text and the text inside rows it adds): one that a longer one of the same demo starts with is a typing step
    const vs = new Set<string>();
    for (const e of d.events) {
      if (e[2] === "text") { const t = e[3].trim(); if (t) vs.add(t); }
      else if (e[2] === "html") for (const m of (">" + e[3] + "<").matchAll(/>([^<>]+)</g)) { const t = m[1].trim(); if (t) vs.add(t); }
    }
    const all = [...vs, ...page.filter((p) => [...vs].some((v) => p.length > v.length && p.startsWith(v)))];
    for (const v of all) {
      // the demo's own longer text first; a page text only for a step long enough not to match by chance ("wa" is not the start of "was 3h")
      const own = [...vs].filter((x) => x.length > v.length && x.startsWith(v)).sort((a, b) => b.length - a.length)[0];
      const longer = own ?? (v.length >= 6 ? all.filter((x) => x.length > v.length && x.startsWith(v)).sort((a, b) => b.length - a.length)[0] : undefined);
      if (page.includes(v)) continue;
      if (longer && longer.length - v.length < 90 && !/…$/.test(v)) prefixOf.set(v, longer); else if (words(v)) finals.add(v);
    }
  }
  for (const k of prefixOf.keys()) finals.delete(k);
  return { finals: [...finals], prefixOf };
}
/** a short id from the text itself, so a saved answer always belongs to the same text */
const idOf = (p: string, t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return p + (h >>> 0).toString(36); };

/** The research step alone (one AI request with web search). It needs only the brief, so the flow starts it while the reference is still being captured. */
export async function cleanResearch(client: CleanClient): Promise<{ research?: Research; requests: number; note: string }> {
  try {
    const form: FormBrief = { name: client.name, kind: client.kind ?? "business", about: client.facts.slice(0, 2000), language: client.language, ...(client.form ?? {}) } as FormBrief;
    const r = await researchIndex(form, "", { search: true, kits: false });
    return { research: r.research, requests: 1, note: `Research: ${r.research.keywords.length} search words, ${r.research.customerQuestions.length} customer questions, ${r.research.competitors.length} competitors${r.searched ? " (web search)" : " (no web search)"}.` };
  } catch (e) { return { requests: 1, note: `Research skipped: ${(e as Error).message.slice(0, 140)}` }; }
}

export async function applyCleanClient(cap: CleanCapture, demos0: DemoTrack[], client: CleanClient, o: { research?: boolean | Research; photos?: boolean | ((id: string) => boolean); noPeople?: boolean; batch?: number; answers?: Record<string, string> } = {}): Promise<CleanClientResult> {
  const notes: string[] = []; const missing: string[] = []; let requests = 0;
  // 1. research: the field, competitors, search words, customer questions (one AI request with web search)
  let research: Research | undefined = typeof o.research === "object" ? o.research : undefined;
  if (o.research === true || o.research === undefined) { const r = await cleanResearch(client); research = r.research; requests += r.requests; notes.push(r.note); }
  const researchText = research ? `<research>
Field: ${research.field}
Customers: ${research.customers.join("; ")}
Search words customers use: ${research.keywords.join(", ")}
Customer questions: ${research.customerQuestions.join(" | ")}
What competitor sites show: ${research.competitorSections.join("; ")}
What competitor sites miss: ${research.competitors.map((c) => c.missing).filter(Boolean).join("; ")}
Trust signals that fit: ${research.trustSignals.join("; ")}
</research>` : "";

  // 2. the slot list: page text by section (cards' demos as their own groups), then the demo texts
  const { finals, prefixOf } = demoTexts(demos0, cap.slots.map((x) => x.ref));
  const pageRefs = new Set(cap.slots.map((s) => s.ref));
  const attrRe = /\s(aria-label|title|placeholder)="([^"]*[A-Za-z]{2,}[^"]*)"/g; const attrTexts = new Set<string>();
  for (const m of cap.html.matchAll(attrRe)) attrTexts.add(m[2]);
  for (const d of demos0) for (const e of d.events) if (e[2] === "html") for (const m of e[3].matchAll(attrRe)) attrTexts.add(m[2]);
  const attrSlots = [...attrTexts].filter((t) => !pageRefs.has(t)).map((t) => ({ id: idOf("a", t), ref: t }));
  const demoSlots = finals.filter((t) => !pageRefs.has(t)).map((t) => ({ id: idOf("d", t), ref: t }));
  const lines: string[] = [];
  const groupOf = (s: CleanCapture["slots"][number]) => (s.demo ? `${s.sec} demo ${s.demo.split(".")[0]}` : s.sec);
  let last = "";
  // SEO: the page's title, description and main search phrase, written with the words (search words from the research)
  lines.push("# SEO for this page (search results and link previews)", "seo.title | page title for Google: brand + main search phrase | 60 | ", "seo.description | meta description: what it is, for whom, why; includes the main search phrase | 155 | ", "seo.keyphrase | the one search phrase this page should rank for (from the research) | 40 | ", "seo.ogtitle | title for link previews on WhatsApp, LinkedIn, X | 70 | ");
  // each distinct reference text is asked once (the desktop, tablet and phone versions repeat it): the same words then show at every width
  // a text the reference repeats is asked once ONLY when the repeat is a copy (a marquee track drawn twice, the menu again in the footer): its neighbour
  // repeats too. Cards that share one placeholder text under DIFFERENT headings (Spabes: five services, one description) are separate items and
  // each is asked on its own (15 Dec: before, all five cards got the same words)
  const idx = new Map(cap.slots.map((x, k) => [x.id, k]));
  const firstOf = new Map<string, string>(); const seen = (s: CleanCapture["slots"][number]) => { const f = firstOf.get(s.ref); if (!f) { firstOf.set(s.ref, s.id); return false; }
    const i = idx.get(s.id)!, j = idx.get(f)!; const near = (k: number) => [cap.slots[k - 1]?.ref, cap.slots[k + 1]?.ref].join("\u0001");
    if (near(i) === near(j)) return true;   // a copy: same text around it
    // 17 Dec (Ledgerly): two plan names ("Basic", "Basic") with the same text under different cards got ONE answer, so two cards shared a name. A HEADING is merged by this loose rule only when it sits right beside its twin
    const head = /^h[1-4]$/.test(cap.slots[i].job);
    if (Math.abs(i - j) <= 2 || (!head && cap.slots[i - 1]?.ref === cap.slots[j - 1]?.ref)) return true;   // a hover copy ("Start a project" twice, a row drawn again for its hover): one text
    return false; };
  const shareOf = (s: CleanCapture["slots"][number]) => { const f = firstOf.get(s.ref); if (!f || f === s.id) return s.id; const i = idx.get(s.id)!, j = idx.get(f)!;
    return [cap.slots[i - 1]?.ref, cap.slots[i + 1]?.ref].join("\u0001") === [cap.slots[j - 1]?.ref, cap.slots[j + 1]?.ref].join("\u0001") || Math.abs(i - j) <= 2 || (!/^h[1-4]$/.test(cap.slots[i].job) && cap.slots[i - 1]?.ref === cap.slots[j - 1]?.ref) ? f : s.id; };
  // a sentence the page shows one word per piece (a quote that comes in word by word): asked once as the whole sentence; the answer goes in the
  // first piece and the others stay empty (asking word by word gives words that make no sentence)
  // 16 Dec (Ember from Aveline): a heading shown letter by letter lost its word spaces ("C OOK EDOVEROPEN FI RE"): the new letters were poured one per
  // piece across the template's words. Which piece starts a word is read from the page (a space or a line break between two pieces), the writer
  // is told how many words the heading has, and each new word goes into one template word
  const wordStarts = (ids: string[]): boolean[] => ids.map((id, k) => { if (!k) return true; const a = cap.html.indexOf(`{{${ids[k - 1]}}}`), b = cap.html.indexOf(`{{${id}}}`); if (a < 0 || b < a) return false;
    const mid = cap.html.slice(a, b); return /<\/(h[1-6]|p|div|li)>|<br\b/i.test(mid) || /\s/.test(mid.replace(/<[^>]*>/g, "").replace(/\{\{t\d+\}\}/g, "")); });
  const runRest = new Set<string>(); const runOf = new Map<string, string>(); const letterRun = new Map<string, string[]>(); const runText = new Map<string, string>(); const runCopy = new Map<string, string>();
  for (let i = 0; i < cap.slots.length;) { let j = i; const one = (x: CleanCapture["slots"][number]) => !x.demo && !/\s/.test(x.ref.trim()) && x.ref.trim().length <= 24 && (!/^\d+$/.test(x.ref.trim()) || (/^\d$/.test(x.ref.trim()) && cap.slots[i].ref.trim().length === 1 && /\p{L}/u.test(cap.slots[i].ref)));   // a number (01, 02) means a numbered list, not a sentence
    // single letters and whole words never share a run: letters right after a word ("studio." then W-e-l-o-v-e) start their own (15 Dec)
    const single = (x: CleanCapture["slots"][number]) => x.ref.trim().length === 1;
    while (j < cap.slots.length && one(cap.slots[j]) && cap.slots[j].sec === cap.slots[i].sec && single(cap.slots[j]) === single(cap.slots[i])) j++;
    // the same letter-by-letter text drawn twice in a row (a grey copy under a coloured one): the second half is the copy
    if (j - i >= 10 && single(cap.slots[i])) { const h = Math.floor((j - i) / 2); const a = cap.slots.slice(i, i + h).map((x) => x.ref.trim()).join(""), b = cap.slots.slice(i + h, j).map((x) => x.ref.trim()).join(""); if ((j - i) % 2 === 0 && a === b) j = i + h; }
    const w = cap.slots.slice(i, j).map((x) => x.ref.trim());
    // rolling text ("Home Home Home": one link written 3 times for its hover) is separate links, not a sentence
    const rolling = !w.every((x) => x.length === 1) && w.some((x, k) => k > 0 && x === w[k - 1]);   // "ff" in "difference" is spelling, not a hover copy (15 Dec)
    // a heading shown letter by letter: asked as the whole text, its letters spread back over the pieces
    const letters = w.every((x) => x.length === 1) && w.filter((x) => /\p{L}/u.test(x)).length >= w.length * 0.6;   // a column of digits (a rolling counter) is not a text
    // labels side by side ("Studio Price $49 Monthly Yearly", "Q1 Q2 Q3") are not a sentence: a sentence has small lowercase words
    const sentence = w.filter((x) => /^[a-z]/.test(x)).length >= w.length * 0.4;
    if (j - i >= 5 && !rolling && (letters || sentence)) { const text = w.join(letters ? "" : " "); const twin = runText.get(text);
      // the same letter-by-letter text drawn again (for its animation) takes the first one's words, and is not asked twice
      if (twin && letters) { runCopy.set(cap.slots[i].id, twin); letterRun.set(cap.slots[i].id, cap.slots.slice(i, j).map((x) => x.id)); for (let k = i; k < j; k++) runRest.add(cap.slots[k].id); }
      else { runText.set(text, cap.slots[i].id); runOf.set(cap.slots[i].id, text); if (letters) letterRun.set(cap.slots[i].id, cap.slots.slice(i, j).map((x) => x.id)); for (let k = i + 1; k < j; k++) runRest.add(cap.slots[k].id); } }
    i = Math.max(j, i + 1); }
  // a slot that is only a sign (%, +, ×, /) is a unit of the number next to it: kept as the reference has it, never rewritten
  const sym = (t: string) => !!t.trim() && !/[\p{L}\p{N}]/u.test(t);
  for (const s of cap.slots) { if (runRest.has(s.id)) continue; if (runOf.has(s.id)) { lines.push(`${s.id} | ${letterRun.has(s.id) ? `whole heading (shown letter by letter; write it as plain words, exactly ${wordStarts(letterRun.get(s.id)!).filter(Boolean).length} words)` : "whole sentence (shown word by word; write the full sentence here)"} | ${runOf.get(s.id)!.length} | ${(letterRun.has(s.id) ? ((ids) => { const st = wordStarts(ids); return ids.map((id, k) => (k && st[k] ? " " : "") + (cap.slots.find((x) => x.id === id)?.ref.trim() ?? "")).join(""); })(letterRun.get(s.id)!) : runOf.get(s.id)!).slice(0, 200)}`); continue; } if (sym(s.ref)) continue; if (seen(s)) continue; const g = groupOf(s); if (g !== last) { lines.push(`# ${g.startsWith("s") ? "section " : ""}${g}`); last = g; } const nx = cap.slots[cap.slots.indexOf(s) + 1]; const after = nx && nx.sec === s.sec && sym(nx.ref) && nx.ref.trim().length <= 2 ? ` (the page adds "${nx.ref.trim()}" right after it: leave it out)` : "";   /* 16 Dec (Physioxi): "10+" next to the template's own "+" showed "10++" */
    lines.push(`${s.id} | ${s.job} | ${s.ref.length} | ${s.ref.replace(/\s+/g, " ").slice(0, 120)}${after}`); }
  if (attrSlots.length) { lines.push("# labels read aloud by screen readers (describe the element for this business)"); for (const a of attrSlots) lines.push(`${a.id} | label | ${a.ref.length} | ${a.ref.slice(0, 120)}`); }
  if (demoSlots.length) { lines.push("# demo texts that appear while the demos play (same demos as above)"); for (const d of demoSlots) lines.push(`${d.id} | demo | ${d.ref.length} | ${d.ref.slice(0, 120)}`); }
  // batches by whole groups, about `batch` slots each
  // slots already answered (an earlier run of the same page) are not asked again
  const pre = o.answers ?? {}; for (let i = lines.length - 1; i >= 0; i--) { const id = lines[i].split(" | ")[0]; if (!lines[i].startsWith("#") && id in pre) lines.splice(i, 1); }
  for (let i = lines.length - 1; i >= 0; i--) if (lines[i].startsWith("#") && (i === lines.length - 1 || lines[i + 1].startsWith("#"))) lines.splice(i, 1);
  const size = o.batch ?? 110; const batches: string[][] = [[]]; let n = 0;
  for (const l of lines) { if (l.startsWith("#") && n >= size) { batches.push([]); n = 0; } batches[batches.length - 1].push(l); if (!l.startsWith("#")) n++; }
  const facts = `<business name="${client.name}"${client.kind ? ` kind="${client.kind}"` : ""}${client.language ? ` language="${client.language}"` : ""}>\n${client.facts.slice(0, 20_000)}\n</business>\n${client.page ? `<page>These are the words of the ${client.page} page of this site, not the home page: every slot is written for a visitor who opened the ${client.page} page (its heading names it; its sections cover what that page is for). The reference page shown is the template's own ${client.page} page.</page>\n` : ""}${researchText}`;
  const answers: Record<string, string> = { ...pre };
  if (!lines.length) batches.length = 0;
  for (let i = 0; i < batches.length; i += 3) {
    await Promise.all(batches.slice(i, i + 3).map(async (b, j) => {
      const user = `${facts}\n<slots part="${i + j + 1} of ${batches.length}">\nid | job | length | reference (job and length only)\n${b.join("\n")}\n</slots>`;
      for (let attempt = 0; attempt < 2; attempt++) {
        requests++;
        try { const r = await askAI({ system: SYSTEM, messages: [{ role: "user", content: user }], maxTokens: 12000, tier: "main" }); Object.assign(answers, jsonOf(r.text)); return; }
        catch (e) { if (attempt === 1) notes.push(`Words part ${i + j + 1} failed: ${(e as Error).message.slice(0, 120)}`); }
      }
    }));
  }
  // 3. words into the page: a slot the writer missed is left empty (never the reference's words)
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const textOf = new Map<string, string>();
  for (const id of runRest) answers[id] = "";
  // a heading shown letter by letter: its letters back in the pieces, one each (spaces dropped; extra letters go in the last piece)
  const fillOf = new Map<string, string>();
  for (const [first, ids] of letterRun) { const words = (answers[runCopy.get(first) ?? first] ?? "").trim().split(/\s+/).filter(Boolean); const st = wordStarts(ids);
    const groups: string[][] = []; ids.forEach((id, k) => { if (st[k] || !groups.length) groups.push([]); groups[groups.length - 1].push(id); });
    // more words than template words: the last ones share the last template word (with their spaces); fewer: the template words left over stay empty
    const per = groups.map((_, g) => g < groups.length - 1 ? words[g] ?? "" : words.slice(g).join(" "));
    groups.forEach((g, gi) => { const ch = [...per[gi]]; g.forEach((id, k) => fillOf.set(id, k < g.length - 1 ? ch[k] ?? "" : ch.slice(k).join(""))); }); }   // the whole heading stays in the answers (saved for the next build); the letters only go into the page
  const letterIds = new Set([...letterRun.values()].flat());
  for (const s of cap.slots) if (sym(s.ref) && !runRest.has(s.id)) fillOf.set(s.id, s.ref.trim());
  for (const s of cap.slots) { const v = fillOf.has(s.id) ? fillOf.get(s.id) : runRest.has(s.id) || runOf.has(s.id) ? answers[s.id] : answers[shareOf(s)]; if (typeof v === "string" && !fillOf.has(s.id)) answers[s.id] = v; if ((typeof v !== "string" || !v.trim()) && !(runRest.has(s.id) && !letterIds.has(s.id))) missing.push(s.id); textOf.set(s.ref, typeof v === "string" ? v.trim() : ""); }
  for (const d of demoSlots) { const v = answers[d.id]; if (typeof v !== "string" || !v.trim()) missing.push(d.id); textOf.set(d.ref, typeof v === "string" ? v.trim() : ""); }
  for (const a of attrSlots) { const v = answers[a.id]; textOf.set(a.ref, typeof v === "string" ? v.trim() : ""); }
  const attrFix = (h: string) => h.replace(attrRe, (m, k, v) => ` ${k}="${esc(textOf.get(v) ?? v).replace(/"/g, "&quot;")}"`);
  let html = attrFix(cap.html).replace(/\{\{(t\d+)\}\}/g, (_, id) => esc((fillOf.get(id) ?? answers[id] ?? "").trim()));
  // a number written with its own "+" or "%" where the template already draws that mark right after it ("10+" then "+"): the written one goes
  html = html.replace(/(\d)([+%])((?:\s*<\/[a-z0-9]+>)*(?:\s*<[a-z0-9]+\b[^>]*>)+\s*)\2(?=\s*<)/gi, "$1$3$2");
  // the demos: typed text grows into the client's line; rows added as HTML get the client's words
  // a price the client has not given (the reference's prices, also in recorded switches like Monthly/Yearly) becomes a placeholder
  const PRICE = /^[$€£₹]\s?\d[\d,.]*(\s*\/\s*\w+)?$|^\d[\d,.]*\s?(USD|EUR|INR|AED)$/i;
  const swap = (t: string) => { const k = t.trim(); if (PRICE.test(k) && !client.facts.includes(k)) return t.replace(k, "[Price]"); if (!words(k)) return t; if (textOf.has(k)) return t.replace(k, textOf.get(k)!); const full = prefixOf.get(k); if (full && textOf.has(full)) { const nw = textOf.get(full)!; return nw.slice(0, Math.round((k.length / full.length) * nw.length)); } return ""; };
  const demos: DemoTrack[] = demos0.map((d) => ({ ...d, events: d.events.map((e0) => { const e = (e0[2] === "html" ? [e0[0], e0[1], e0[2], attrFix(e0[3])] : e0) as DemoTrack["events"][number]; return (e[2] === "text" ? [e[0], e[1], e[2], swap(e[3])] : e[2] === "html" ? [e[0], e[1], e[2], (">" + e[3] + "<").replace(/>([^<>]+)</g, (m, t) => ">" + esc(swap(t)) + "<").slice(1, -1)] : e) as DemoTrack["events"][number]; }) }));
  // the image alt texts of the reference describe its photos: the client's photos get their own below
  html = html.replace(/(<img[^>]*?)\salt="[^"]*"/g, '$1 alt=""');

  const email = client.facts.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0]; const phone = client.facts.match(/\+?\d[\d\s-]{7,}\d/)?.[0];
  html = html.replace(/href="mailto:[^"]*"/g, email ? `href="mailto:${email}"` : 'href="#"').replace(/href="tel:[^"]*"/g, phone ? `href="tel:${phone.replace(/[\s-]/g, "")}"` : 'href="#"');
  // 4. logo: the client's logo file, else the client's name as text
  const logoHtml = client.logo ? `<img src="${client.logo.path}" alt="${esc(client.name)}" class="logo-img">` : esc(client.name);
  // a home link that also shows the name as text: the mark becomes the client's logo file, or nothing (the name is already there)
  html = html.replace(/<a\b[^>]*>(?:(?!<\/a>)[\s\S])*?\{\{logo\}\}(?:(?!<\/a>)[\s\S])*?<\/a>/g, (link) => { const other = link.replace(/<[^>]+>/g, "").replace("{{logo}}", "").trim(); return link.replace("{{logo}}", client.logo ? logoHtml : other ? "" : logoHtml); });
  html = html.replace(/\{\{logo\}\}/g, logoHtml);
  const images: CleanClientResult["images"] = client.logo ? [client.logo] : [];

  // 5. photos: one query per picture from the client's words beside it (asked after the words, so it matches them)
  // which pictures get a stock photo: all, none, or the ones o.photos picks (a licensed template keeps its shapes, vectors and background)
  // client logos ("Businesses we work with"): no stock photo fits a logo, so each gets a simple name logo drawn as SVG, in the template's logo size,
  // with an example name the owner replaces with the real client's logo file (16 Dec: the row showed grey placeholder boxes)
  const logoIds = new Set<string>(); { const rows = new Map<string, typeof cap.pics>(); for (const p of cap.pics) { const k = `${p.sec}|${Math.round((p.h || 0) / 6)}`; rows.set(k, [...(rows.get(k) ?? []), p]); }
    for (const p of cap.pics) { const wide = !!p.w && !!p.h && p.h <= 70 && p.w / p.h >= 2.5; const row = rows.get(`${p.sec}|${Math.round((p.h || 0) / 6)}`) ?? []; if (/logo/i.test(p.alt ?? "") || (wide && row.filter((q) => q.w && q.h && q.w / q.h >= 2.5).length >= 3)) logoIds.add(p.id); } }
  const picsAll = cap.pics.filter((p) => !logoIds.has(p.id)); const want0 = typeof o.photos === "function" ? o.photos : () => o.photos !== false; const want = (id: string) => !logoIds.has(id) && want0(id);
  const dark = themeOf([cap.css, html], client, cap).dark;
  // the same template picture drawn again (Framer draws a section once per screen size; a marquee repeats its row) is a copy: it is not asked,
  // searched or checked on its own and takes the first one's photo (15 Dec, Agenciex: 28 footer tiles drawn 3 times became 84 places)
  const copyOf = new Map<string, string>(); { const firstRef = new Map<string, string>(); for (const p of picsAll) { if (!p.ref || !want(p.id)) continue; const f0 = firstRef.get(p.ref); if (f0) copyOf.set(p.id, f0); else firstRef.set(p.ref, p.id); } }
  if (picsAll.some((p) => want(p.id))) { const cap2 = { ...cap, pics: picsAll.filter((p) => want(p.id) && !copyOf.has(p.id)) };
    const needPics = cap2.pics.some((p) => !(p.id in answers));
    const beside = (id: string) => { const at = html.indexOf(`data-pic="${id}"`); if (at < 0) return ""; const near = (html.slice(Math.max(0, at - 6000), at).replace(/^[^<]*>/, "") + " " + html.slice(at, at + 6000)).replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/^[^<]*>/, " ").replace(/<[^>]*>/g, " ").replace(/<[^>]*$/, " ").replace(/[^{}]*\{[^{}]*\}/g, " ").replace(/^[^{}]*\}/, " ").replace(/\s+/g, " ").trim(); return near.slice(Math.max(0, near.length / 2 - 140), near.length / 2 + 140); };
    const pl = cap2.pics.map((p) => `${p.id} | ${p.sec} | picture ${p.w || "?"}x${p.h || "?"}${p.w && p.w <= 48 ? " (small: a face or an object)" : ""}${/background|bg\b/i.test(p.alt ?? "") || (p.sec <= "s1" && !p.w) ? " (BACKGROUND behind the page's text)" : ""} | beside: ${beside(p.id)}`);
    const user = `${facts}\n<slots part="pictures">\nid | section | size | the page's words around it\n${pl.join("\n")}\n</slots>\nFor each picture id: a 2-5 word stock-photo search query showing what the words around it say, for this business (${o.noPeople ? "objects and places" : "real people and places"}, no brand names). A BACKGROUND picture sits behind text: ask for a calm, dark, simple picture (dark abstract light, dark office at night, blurred city lights), never a busy scene.${o.noPeople ? " NO PEOPLE: no persons, faces, hands or crowds; show objects, devices, screens, places, desks or abstract light." : ""}${dark ? " The page is DARK: every query asks for a dark, low-key, moody picture that sits well on black (add words like dark, night, low light)." : ""} Reply with ONE JSON object {"<id>": "<query>"}.`;
    for (let attempt = 0; attempt < 2 && needPics; attempt++) { requests++; try { const r = await askAI({ system: SYSTEM, messages: [{ role: "user", content: user }], maxTokens: 3000, tier: "main" }); Object.assign(answers, jsonOf(r.text)); break; } catch (e) { if (attempt === 1) notes.push(`Picture queries failed: ${(e as Error).message.slice(0, 120)}`); } }
    const byQuery = new Map<string, typeof cap2.pics>(); for (const p of cap2.pics) { const q = answers[p.id]?.trim(); if (q) byQuery.set(q, [...(byQuery.get(q) ?? []), p]); }
    const srcOf = new Map<string, { src: string; alt: string }>(); const pool: Array<{ content: string; q: string }> = []; const heldBy = new Map<string, string>();
    const put = async (p: (typeof cap2.pics)[number], content: string, alt: string) => {
      try {
        const w = Math.min(1600, Math.max(64, (p.w || 800) * 2)), h = Math.min(1600, Math.max(64, (p.h || 600) * 2));
        const buf = await sharp(Buffer.from(content, "base64")).resize(w, h, { fit: "cover" }).webp({ quality: 74 }).toBuffer();
        const path = `assets/images/${p.id}.webp`; const had = images.findIndex((x) => x.path === path); if (had >= 0) images.splice(had, 1);
        images.push({ path, b64: buf.toString("base64") }); srcOf.set(p.id, { src: path, alt }); heldBy.set(p.id, content); return true;
      } catch { return false; }
    };
    // wider searches keep the trade word, so a short query never drifts off-topic ("towel" alone found a cat, 15 Dec)
    const trade = (client.kind ?? "").toLowerCase().split(/[^a-z]+/).find((w) => w.length > 2 && !/^(and|the|for|salon|studio|shop|company|services?|beauty)$/.test(w)) ?? "";
    const wider = (q: string) => { const w = q.split(/\s+/).filter((x) => x && !/^(and|with|in|on|of|the|a)$/i.test(x)); const t = (x: string) => (trade && !x.toLowerCase().includes(trade) ? trade + " " + x : x);
      return [...new Set([q, t(w.slice(-2).join(" ")), t(w.slice(0, 2).join(" ")), ...w.map((x) => t(x)), client.kind ?? ""].filter((x) => x.trim().length > 2))]; };
    // a dark photo (a resort pool at night for "spa pool with soft light") is the wrong mood: refused unless the search asks for night
    const bright = async (ps: Awaited<ReturnType<typeof findStockPhotos>>, q: string) => { if (/\b(night|dark|evening|moody)\b/i.test(q)) return ps; const ok: typeof ps = [];
      for (const p of ps) { try { const st = await sharp(Buffer.from(p.content, "base64")).stats(); const [r, g, b] = [0, 1, 2].map((k) => (st.channels[k] ?? st.channels[0]).mean); if (0.2126 * r + 0.7152 * g + 0.0722 * b >= 70) ok.push(p); } catch { ok.push(p); } } return ok; };
    // every query is searched at the same time (15 Dec: one after another took minutes); the photos are then placed in page order
    // each search keeps going through its wider forms until it has a few more photos than places (15 Dec: stopping at the first hit left 5 photos for 18 places)
    const search = async (q: string, n: number) => { const got: Awaited<ReturnType<typeof findStockPhotos>> = []; const have = new Set<string>();
      for (const tq of wider(q)) { if (got.length >= n + 2) break; try { for (const p of await bright(await fitPhotos(await findStockPhotos(tq, n + 3, client.kind, { noPeople: !!o.noPeople })), q)) { const k = p.content.slice(0, 4000); if (!have.has(k)) { have.add(k); got.push(p); } } } catch { /* next, wider query */ } }
      return got; };
    const look = async (c: string) => { try { const px = await sharp(Buffer.from(c, "base64")).resize(8, 8, { fit: "fill" }).greyscale().raw().toBuffer(); const m = px.reduce((x, y) => x + y, 0) / px.length; return [...px].map((v) => (v > m ? "1" : "0")).join(""); } catch { return c.slice(0, 64); } };
    const sameLook = (x: string, y: string) => { let d = 0; for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) d++; return d <= 8; };
    const usedPh = new Set<string>(); const usedLook: string[] = [];
    const found = await Promise.all([...byQuery].map(([q, ps]) => search(q, ps.length)));
    for (const [qi, [q, ps]] of [...byQuery].entries()) {
      const photos = found[qi];
      for (const ph of photos) pool.push({ content: ph.content, q });
      for (let k = 0; k < ps.length; k++) {
        // the same photo in two places looks like a mistake: take this search's first photo no other place has yet (the same stock photo is often
        // found by two searches), and only repeat one when the search found nothing new
        let fresh: (typeof photos)[number] | undefined; for (const p of photos) { const h = await look(p.content); if (!usedLook.some((u) => sameLook(u, h))) { fresh = p; break; } } const ph = fresh;   // no repeat: a place with no new photo is filled from the wide pool below (15 Dec: one photo was repeated in 35 places)
        if (ph && (await put(ps[k], ph.content, q))) { usedPh.add(ph.content.slice(0, 4000)); usedLook.push(await look(ph.content)); } }
    }
    const general: { content: string; q: string }[] = []; let generalDone = false;
    const getGeneral = async () => { if (generalDone) return general; generalDone = true; const gq = [`${trade} workspace`, "desk workspace", "notebook on desk", "office interior", "coffee cup on table", "indoor plant", "bookshelf", "modern architecture", "paper texture", "city street"].filter((x) => x.trim().length > 3);
      for (const list of await Promise.all(gq.map(async (q) => { try { return (await bright(await fitPhotos(await findStockPhotos(q, 8, client.kind, { noPeople: !!o.noPeople })), q)).map((m) => ({ content: m.content, q })); } catch { return []; } }))) general.push(...list); return general; };
    // a place none of whose searches found a photo takes one from the wide pool, a photo no other place has (it is then checked like the others)
    { const empty = cap2.pics.filter((p) => !srcOf.has(p.id)); if (empty.length) { const g = await getGeneral(); for (const p of empty) { for (const x of g) { const h = await look(x.content); if (usedLook.some((u) => sameLook(u, h))) continue; if (await put(p, x.content, answers[p.id] ?? x.q)) { usedLook.push(h); usedPh.add(x.content.slice(0, 4000)); } break; } } } }
    let reused = 0; for (const p of cap2.pics.filter((p) => !srcOf.has(p.id))) { if (!pool.length) break; const ph = pool.find((x) => !usedPh.has(x.content.slice(0, 4000))) ?? pool[(reused * 3 + 1) % pool.length]; if (await put(p, ph.content, ph.q)) { usedPh.add(ph.content.slice(0, 4000)); reused++; } }
    if (reused) notes.push(`${reused} picture places reuse a photo found for another place.`);
    // 5b. PHOTO CHECK (15 Dec): tags cannot say what a photo shows (a "spa day" photo that is just the words SPA DAY, a foot, a cat tagged "slippers").
    // The AI sees every chosen photo on one numbered sheet; each one it calls off gets another photo (a spare from the searches, else a new, wider
    // search), and the swapped-in photos are checked again, up to 3 rounds. "The same photo" is judged by look (an 8x8 picture hash), not by bytes:
    // one stock photo comes in different sizes from different searches.
    const offTo: string[] = []; let calledOff = 0, swapped = 0; const stillBad = new Map<string, string>();
    if (process.env.FLOW_PHOTO_CHECK !== "0" && heldBy.size) {
      let toCheck = [...heldBy.keys()];
      for (let round = 0; round < 3 && toCheck.length; round++) {
        const ids = toCheck; const W = 240, H = 180, cols = 6; const tiles: { input: Buffer; left: number; top: number }[] = [];
        for (const [k, id] of ids.entries()) { const im = images.find((x) => x.path === `assets/images/${id}.webp`); if (!im) continue; const left = (k % cols) * W, top = Math.floor(k / cols) * (H + 24);
          tiles.push({ input: await sharp(Buffer.from(im.b64, "base64")).resize(W - 6, H, { fit: "cover" }).toBuffer(), left, top },
            { input: Buffer.from(`<svg width="${W}" height="24"><rect width="${W}" height="24" fill="#fff"/><text x="4" y="18" font-size="17" font-family="Arial" font-weight="bold">${id}</text></svg>`), left, top: top + H }); }
        const sheet = await sharp({ create: { width: cols * W, height: Math.ceil(ids.length / cols) * (H + 24), channels: 3, background: "#fff" } }).composite(tiles).jpeg({ quality: 70 }).toBuffer();
        const others = round ? `\nThese replace photos called off before; the site's other photos (not shown) are fine. ` : "";
        const sys = `You check the stock photos picked for a client's website before it is handed over. The business: ${client.name}, ${client.kind ?? ""}. The sheet shows each photo with its place id; the list gives what each place should show.${others}
Call a photo BAD when it: shows a person or any part of one (hands, feet, face, body)${o.noPeople ? "" : " where the place does not ask for people"}; has words, letters, a logo or a brand name in it; shows an animal; is an empty or blurred background, a blank mock-up or a texture with no subject; is dark or gloomy; does not fit the business or the place; or is the same photo, or nearly the same, as an earlier id (keep the first, call the later ones BAD).
For each BAD photo also give a NEW stock photo search (2-4 plain words, a thing or a place, no people) that would find a fitting photo for that place, different from the words in the list.
Answer only JSON: {"bad": {"<id>": {"why": "<short reason>", "search": "<new search>"}}}. {"bad": {}} when every photo is fine.`;
        let bad: Record<string, string> = {}; const newSearch = new Map<string, string>();
        // 2500 tokens and a second try (16 Dec, Dentelle: 23 photos with a reason and a new search each did not fit in 800, the answer broke off and the check was skipped)
        try { const r = await askJSON<{ bad?: Record<string, string | { why?: string; search?: string }> }>({ system: sys, messages: [{ role: "user", content: `Places:\n${ids.map((id) => `${id} | ${srcOf.get(id)?.alt ?? ""}`).join("\n")}`, images: [{ type: "image/jpeg", b64: sheet.toString("base64") }] }], maxTokens: 2500, tier: "main" });
          requests += r.requests; const raw = r.value.bad ?? {};
          bad = {}; for (const [id, v] of Object.entries(raw)) { bad[id] = typeof v === "string" ? v : v.why ?? "off"; if (typeof v === "object" && v.search) newSearch.set(id, v.search); } } catch (e) { notes.push(`Photo check did not run (${(e as Error).message.slice(0, 80)}).`); break; }
        for (const id of ids) stillBad.delete(id);
        for (const [id, why] of Object.entries(bad)) { if (heldBy.has(id)) { offTo.push(await look(heldBy.get(id)!)); stillBad.set(id, String(why).slice(0, 60)); calledOff++; } }
        const next: string[] = [];
        // every called-off place searches at the same time (15 Dec: one after another, with many searches each, took over 10 minutes); each place gets
        // its new search plus 2 wider forms, 6 results each; the picks are then made one by one so two places never take the same photo
        const offIds = Object.keys(bad).filter((id) => heldBy.has(id) && cap2.pics.some((x) => x.id === id));
        // a last, wide pool of calm, generic photos (a desk, a plant, a shelf), searched once: a place whose own searches find nothing still gets a
        // photo instead of the template's or a blank (15 Dec, Agenciex: Pixabay refused downloads and 32 places were left empty)
        if (offIds.length) await getGeneral();
        const fresh = await Promise.all(offIds.map(async (id) => { const ns = newSearch.get(id) ?? srcOf.get(id)?.alt ?? ""; const got: { content: string; q: string }[] = [];
          await Promise.all([ns, ...wider(ns).slice(1, 3)].map(async (tq) => { try { for (const m of await bright(await fitPhotos(await findStockPhotos(tq, 6, client.kind, { noPeople: !!o.noPeople })), tq)) got.push({ content: m.content, q: tq }); } catch { /* next */ } }));
          return got; }));
        for (const [n, id] of offIds.entries()) { const p = cap2.pics.find((x) => x.id === id)!;
          const taken = await Promise.all([...heldBy.entries()].filter(([k]) => k !== id).map(([, c]) => look(c)));
          const ok = async (c: string) => { const h = await look(c); return !taken.some((t) => sameLook(t, h)) && !offTo.some((t) => sameLook(t, h)); };
          let pick: { content: string; q: string } | undefined; for (const x of [...fresh[n], ...pool, ...general]) if (await ok(x.content)) { pick = x; break; }
          for (const x of fresh[n]) pool.push(x);
          if (pick && (await put(p, pick.content, srcOf.get(id)?.alt ?? pick.q))) { swapped++; next.push(id); } }
        toCheck = next;
      }
      // a place whose last photo was called off and got none better: hand it over as a placeholder rather than a wrong photo; the gate stops on it
      // 16 Dec: never hand over an empty spot; a place with no fitting photo of its own reuses an approved photo from another place
      const goodIds = [...srcOf.keys()].filter((k) => !stillBad.has(k));
      for (const [k, [id]] of [...stillBad].entries()) { const im = images.findIndex((x) => x.path === `assets/images/${id}.webp`); if (im >= 0) images.splice(im, 1); heldBy.delete(id);
        const g = goodIds.length ? srcOf.get(goodIds[(k * 7 + 3) % goodIds.length]) : undefined; if (g) srcOf.set(id, g); else srcOf.delete(id); }
      notes.push(`Photo check: ${calledOff} photos called off, ${swapped} swapped${stillBad.size ? `; PHOTO STILL NEEDED: ${[...stillBad].map(([id, w]) => `${id} (${w})`).join(", ")}` : "; every photo passed"}.`);
    }
    for (const [c, f0] of copyOf) { const s0 = srcOf.get(f0); if (s0) srcOf.set(c, s0); }
    html = html.replace(/<img([^>]*?)data-pic="(i\d+)"([^>]*)>/g, (m, a, id, b) => { const s = srcOf.get(id); if (!s) return m; return `<img${(a + b).replace(/\s(src|alt)="[^"]*"/g, "")} data-pic="${id}" src="${s.src}" alt="${esc(s.alt)}">`.replace(/\s+>/, ">"); });
    const left = cap2.pics.filter((p) => !srcOf.has(p.id)).length; if (left) notes.push(`${left} pictures kept the placeholder (no stock photo found).`);
  }

  if (logoIds.size) { const darkPage = themeOf([cap.css, html], client, cap).dark; const ink = darkPage ? "#e8e8e8" : "#3a3a3a";
    const NAMES = ["Hartley & Co.", "AIRE", "Moss + Fern", "Kiln Studio", "HOLT", "Ridge Supply", "Brook & Mill", "Oakline", "Fernwood", "Northgate"];
    const MARKS = ["circle", "none", "square", "none", "dot", "diamond", "none", "circle", "square", "none"]; let k = 0; const made = new Map<string, string>();
    for (const p of cap.pics.filter((q) => logoIds.has(q.id))) { const ref = p.ref ?? p.id; let path = made.get(ref);
      if (!path) { const i = k++ % NAMES.length; const name = NAMES[i], mark = MARKS[i]; const H = 40, fs0 = 22, serif = i % 3 === 1;
        const tw = Math.round(name.length * fs0 * (name === name.toUpperCase() ? 0.72 : 0.56)); const mw = mark === "none" ? 0 : 34; const W = tw + mw + 4;
        const icon = mark === "circle" ? `<circle cx="13" cy="20" r="11" fill="none" stroke="${ink}" stroke-width="3"/>` : mark === "square" ? `<rect x="3" y="10" width="20" height="20" rx="4" fill="${ink}"/>` : mark === "dot" ? `<circle cx="13" cy="20" r="8" fill="${ink}"/>` : mark === "diamond" ? `<rect x="5" y="12" width="16" height="16" transform="rotate(45 13 20)" fill="none" stroke="${ink}" stroke-width="3"/>` : "";
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><title>Example client logo: replace with the real logo</title>${icon}<text x="${mw}" y="28" font-family="${serif ? "Georgia, 'Times New Roman', serif" : "'Helvetica Neue', Arial, sans-serif"}" font-size="${fs0}" font-weight="${serif ? 400 : 700}" letter-spacing="${name === name.toUpperCase() ? 3 : 0}" fill="${ink}">${esc(name)}</text></svg>`;
        path = `assets/images/client-logo-${k}.svg`; made.set(ref, path); images.push({ path, b64: Buffer.from(svg).toString("base64") }); }
      const alt = "Client logo (example)"; html = html.replace(new RegExp(`<img([^>]*?)data-pic="${p.id}"([^>]*)>`), (m, a, b) => `<img${(a + b).replace(/\s(src|alt|srcset)="[^"]*"/g, "")} data-pic="${p.id}" src="${path}" alt="${alt}">`.replace(/\s+>/, ">").replace(/object-fit:\s*cover/, "object-fit:contain").replace(/^<img[^>]*>$/, (t) => /object-fit/.test(t) ? t : /\sstyle="/.test(t) ? t.replace(/\sstyle="([^"]*)"/, (_m, st) => ` style="${st};object-fit:contain"`) : t.replace(/^<img/, '<img style="object-fit:contain"'))); }   // one style attribute only: a second one is ignored by the browser (the logo showed at its own size)
    notes.push(`EXAMPLE LOGOS: ${made.size} client logos were drawn with example names (assets/images/client-logo-*.svg). Replace each file with a real client's logo, or remove the row.`); }

  // 6. the client's main colour on the filled buttons (the reference's button classes, measured on its live page)
  // 6. the theme: one palette at the top of the CSS; the reference's accent colours in the CSS, the page and the demos point to it
  const theme = themeOf([cap.css, html], client, cap);
  const css = theme.root + theme.fix(cap.css);
  html = theme.fix(html);
  for (const d of demos) for (const e of d.events) if (e[2] !== "text") e[3] = theme.fix(e[3]);
  if (theme.accent !== null) notes.push(`Theme: the reference's accent colour (hue ~${theme.accent * 30}°) now follows --brand.`);
  // 7. SEO head: title, description, link previews, structured data (the organisation, the FAQ as an FAQ page)
  const seo: Record<string, string> = {}; for (const k of ["title", "description", "keyphrase", "ogtitle"]) seo[k] = (answers["seo." + k] ?? "").trim();
  if (!seo.title) seo.title = client.name; if (!seo.description) { const first = cap.slots.find((x) => x.job === "text"); seo.description = first ? (answers[first.id] ?? "") : ""; }
  const at = (t: string) => esc(t).replace(/"/g, "&quot;");
  const hero = images.find((im) => /images\/i\d/.test(im.path))?.path;
  const url = client.domain ? `https://${client.domain.replace(/^https?:\/\//, "").replace(/\/$/, "")}/` : "";
  // FAQ pairs: a question (ends with "?") followed by its answer text, in page order, each once
  const faq: Array<{ q: string; a: string }> = []; const seenQ = new Set<string>();
  cap.slots.forEach((x, i) => { const q = (answers[x.id] ?? "").trim(); if (!/\?$/.test(q) || x.demo || /^h[12]$/.test(x.job) || seenQ.has(q)) return; const nx = cap.slots.slice(i + 1, i + 4).find((y) => y.job === "text" && !y.demo); const a = nx ? (answers[nx.id] ?? "").trim() : ""; if (a.length > 30) { faq.push({ q, a }); seenQ.add(q); } });
  const ld: object[] = [{ "@context": "https://schema.org", "@type": "Organization", name: client.name, ...(url ? { url } : {}), ...(email ? { email } : {}), ...(client.kind ? { description: seo.description } : {}) }];
  if (/software|app|platform|saas|tool/i.test(client.kind ?? "")) ld.push({ "@context": "https://schema.org", "@type": "SoftwareApplication", name: client.name, applicationCategory: "BusinessApplication", description: seo.description, ...(url ? { url } : {}) });
  if (faq.length >= 2) ld.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) });
  const head = [
    `<title>${esc(seo.title)}</title>`,
    `<meta name="description" content="${at(seo.description)}">`,
    url ? `<link rel="canonical" href="${url}">` : "",
    `<meta property="og:type" content="website">`, `<meta property="og:site_name" content="${at(client.name)}">`,
    `<meta property="og:title" content="${at(seo.ogtitle || seo.title)}">`, `<meta property="og:description" content="${at(seo.description)}">`,
    hero ? `<meta property="og:image" content="${url}${hero}">` : "", url ? `<meta property="og:url" content="${url}">` : "",
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="theme-color" content="${client.colors?.primary ?? "#ffffff"}">`,
    ...ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`),
  ].filter(Boolean).join("\n");
  // checks: one main heading, every photo described, the search phrase used in the main heading or the first lines
  const h1 = (html.match(/<h1\b/g) ?? []).length; if (h1 !== 1) notes.push(`SEO: ${h1} main headings (h1) on the page; one is best.`);
  const noAlt = (html.match(/<img(?![^>]*\salt="[^"]+")[^>]*data-pic=/g) ?? []).length; if (noAlt) notes.push(`SEO: ${noAlt} photos without a description (alt).`);
  if (seo.keyphrase && !html.toLowerCase().includes(seo.keyphrase.toLowerCase().split(" ")[0])) notes.push(`SEO: the search phrase "${seo.keyphrase}" is not in the page's words.`);
  notes.push(`SEO: title, description, link preview tags, ${ld.length} structured data blocks${faq.length >= 2 ? ` (FAQ with ${faq.length} questions)` : ""}.`);
  return { head, seo, html, css, demos, images, research, requests, missing, notes, answers };
}

/* THEME: the client's colours as one palette at the top of the CSS. The reference's accent colour (its most used colourful hue; status
   greens, reds and ambers stay when another hue leads) and all its lighter and darker shades point to --brand, --brand-soft and
   --brand-dark, so changing --brand in one place re-colours the whole site; the main buttons take --brand with --brand-ink text. */
type RGB = [number, number, number, number];
const parseColor = (c: string): RGB | null => {
  let m = c.match(/^#([0-9a-f]{3,8})$/i);
  if (m) { let h = m[1]; if (h.length <= 4) h = [...h].map((x) => x + x).join(""); const n = (i: number) => parseInt(h.slice(i, i + 2), 16); return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1]; }
  m = c.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i);
  if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4]];
  return null;
};
const hslOf = ([r, g, b]: RGB) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return { h: 0, s: 0, l }; const d = mx - mn; const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: h * 60, s, l }; };
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g;
const inkOn = (hex: string) => { const c = parseColor(hex); if (!c) return "#fff"; return c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114 > 160 ? "#111" : "#fff"; };

export function themeOf(texts: string[], client: Pick<CleanClient, "colors">, cap: Pick<CleanCapture, "action" | "ctaBg">) {
  const main = client.colors?.primary; if (!main) return { root: "", fix: (t: string) => t, accent: null as number | null, dark: false };
  // the reference's accent hue: colourful colours by use, in 30° buckets
  const use = new Map<number, number>(); let baseL = 0.5;
  const BUILDER = /^(#3898ec|#0082f3|#2895f7|#4353ff|rgb\(56,\s*152,\s*236\))$/i;   // 15 Dec: Webflow's default blue (#3898EC) out-counted Spabes' orange
  for (const t of texts) for (const m of t.matchAll(COLOR_RE)) { if (BUILDER.test(m[0])) continue; const c = parseColor(m[0]); if (!c || c[3] < 0.3) continue; const h = hslOf(c); if (h.s < 0.35 || h.l < 0.15 || h.l > 0.92) continue; const b = Math.round(h.h / 30) % 12; use.set(b, (use.get(b) ?? 0) + 1); }
  const ranked = [...use].sort((a, b) => b[1] - a[1]);
  const status = (b: number) => { const h = b * 30; return h <= 15 || h >= 345 || (h >= 25 && h <= 55) || (h >= 85 && h <= 165); };   // red, amber, green: kept as status colours when another hue is used
  // the main button's fill is the surest sign of the accent (an orange-red CTA is the brand colour, not a status colour)
  const cta = cap.ctaBg ? parseColor(cap.ctaBg) : null; const ctaH = cta ? hslOf(cta) : null;
  const ctaB = ctaH && ctaH.s >= 0.35 && ctaH.l >= 0.15 && ctaH.l <= 0.92 ? Math.round(ctaH.h / 30) % 12 : null;
  // a status-looking hue (red, amber) that clearly dominates IS the accent (15 Dec: Spabes' orange was skipped as "amber" and Webflow's blue won)
  const top = ranked[0]; const other = ranked.find(([b]) => !status(b));
  const accent = ctaB ?? (top && (!status(top[0]) || !other || other[1] < top[1] * 0.4) ? top[0] : other?.[0]) ?? top?.[0] ?? null;
  // its real hue (the mean of the colours in that bucket and the next one over), and every colour within 22° of it follows the brand: one brand colour is
  // often written in two neighbouring 30° buckets (Spabes: #e66445 at 12°, #ff5e14 at 19°)
  const near = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  let accH = accent === null ? 0 : accent * 30; if (accent !== null) { let sx = 0, sy = 0; for (const t of texts) for (const m of t.matchAll(COLOR_RE)) { if (BUILDER.test(m[0])) continue; const c = parseColor(m[0]); if (!c) continue; const h = hslOf(c); if (h.s >= 0.35 && near(h.h, accent * 30) <= 30) { sx += Math.cos(h.h * Math.PI / 180); sy += Math.sin(h.h * Math.PI / 180); } } if (sx || sy) accH = (Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360; }
  // 16 Dec (Dentelle): the big banner gradient is blue while the small accents are orange; the gradient's hue is the template's brand too, so it follows --brand
  let gradH: number | null = null; { const gu = new Map<number, number[]>(); for (const t of texts) for (const g of t.matchAll(/(?:linear|radial|conic)-gradient\((?:[^()]|\([^()]*(?:\([^()]*\))?[^()]*\))*\)/g)) for (const m of g[0].matchAll(COLOR_RE)) { if (BUILDER.test(m[0])) continue; const c = parseColor(m[0]); if (!c || c[3] < 0.5) continue; const h = hslOf(c); if (h.s < 0.35 || h.l < 0.15 || h.l > 0.92) continue; const b = Math.round(h.h / 30) % 12; gu.set(b, [...(gu.get(b) ?? []), h.h]); }
    const best = [...gu].sort((x, y) => y[1].length - x[1].length)[0]; if (best && best[1].length >= 2 && near(best[0] * 30, accH) > 40) { let sx = 0, sy = 0; for (const v of best[1]) { sx += Math.cos(v * Math.PI / 180); sy += Math.sin(v * Math.PI / 180); } gradH = (Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360; } }
  // 16 Dec (Aigent, owner: "a dark site stays dark; every other colour takes the theme"): on a DARK template every strong colour follows the brand, whatever its
  // hue (Aigent's green glow and buttons were not the counted accent and stayed green). Set once the page is known to be dark (below); hueFix runs after that
  let anyHue = false;
  const isAccent = (h: { h: number; s: number; l?: number }) => h.s >= 0.35 && (anyHue || near(h.h, accH) <= 22 || (gradH !== null && near(h.h, gradH) <= 22));
  if (accent !== null) { const ls: number[] = []; for (const t of texts) for (const m of t.matchAll(COLOR_RE)) { const c = parseColor(m[0]); if (!c) continue; const h = hslOf(c); if (isAccent(h) && h.l >= 0.25 && h.l <= 0.75) ls.push(h.l); } ls.sort(); baseL = ls[Math.floor(ls.length / 2)] ?? 0.5; }
  const hueFix = (t: string) => accent === null ? t : t.replace(COLOR_RE, (m) => {
    const c = parseColor(m); if (!c) return m; const h = hslOf(c); if (!isAccent(h)) return m;
    // 16 Dec (Aigent): #01010e is "saturated blue" by its numbers (s 0.87) but reads as black; it is the page background of a dark template. Near-black
    // stays as it is (the same rule as the final correction, finalfix.ts toBrand): it had become --brand-dark and every section turned bright indigo
    // 16 Dec (Aigent, owner: "dark stays dark, the other colours take the theme"): a deep colour (a dark green button, a navy panel) keeps its own darkness and
    // only takes the brand's hue; --brand-dark is far lighter and turned dark panels bright. Near-black gets the brand's tint at its own lightness
    if (h.l < 0.25) { const bc = parseColor(main); if (bc) { const b = hslOf(bc); const v = `hsl(${Math.round(b.h)} ${Math.round(Math.min(h.s, Math.max(b.s, 0.35)) * 100)}% ${(h.l * 100).toFixed(1)}%)`; return c[3] < 1 ? `color-mix(in srgb, ${v} ${Math.round(c[3] * 100)}%, transparent)` : v; } return m; }
    // the banner gradient's colours keep their own lightness in the brand's hue, so its dark text stays readable (16 Dec, Dentelle: a deep violet under black text)
    if (gradH !== null && near(h.h, gradH) <= 22 && near(h.h, accH) > 22) { const bc = parseColor(main); if (bc) { const b = hslOf(bc); const v = `hsl(${Math.round(b.h)} ${Math.round(Math.min(b.s, Math.max(h.s, 0.45)) * 100)}% ${Math.round(h.l * 100)}%)`; return c[3] < 1 ? `color-mix(in srgb, ${v} ${Math.round(c[3] * 100)}%, transparent)` : v; } }
    // a very pale tint stays a pale tint (16 Dec, Agenciex: its #FFF6F3 cards and sections became full teal and their dark text could not be read)
    const v = h.l >= 0.9 ? "color-mix(in srgb, var(--brand) 7%, #fff)" : h.l > baseL + 0.2 || h.l >= 0.8 ? "var(--brand-soft)" : h.l < baseL - 0.08 ? "var(--brand-dark)" : "var(--brand)";
    return c[3] < 1 ? `color-mix(in srgb, ${v} ${Math.round(c[3] * 100)}%, transparent)` : v;
  });
  // a black theme: opaque near-black BACKGROUNDS (dark sections, dark cards, dark buttons) take the brand's deep shade; text colours stay as they are, so text stays readable
  const tokens = new Map<string, string>(); for (const t of texts) for (const m of t.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) if (!tokens.has(m[1])) tokens.set(m[1], m[2].trim());
  const darkBg = (v: string): boolean => { const c = parseColor(v.trim()); if (!c || c[3] < 0.9) return false; const h = hslOf(c); return h.s < 0.15 && h.l < 0.16; };
  const resolve = (v: string): string => { const m = v.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/); if (!m) return v; const t = tokens.get(m[1]); return t ? resolve(t) : m[2] ? resolve(m[2].trim()) : v; };
  const bgFix = (t: string) => t.replace(/(background(?:-color)?\s*:\s*)([^;}"]+)/g, (all, k, val) => {
    const v = val.trim(); if (darkBg(resolve(v))) return k + "var(--brand-deep)";
    return k + v.replace(/var\(\s*--[\w-]+\s*(?:,[^()]*(?:\([^()]*\))?[^()]*)?\)|#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g, (x: string) => (darkBg(resolve(x)) ? "var(--brand-deep)" : x));
  });
  // a dark site (most fills near-black): the brand colour is lifted a step so it reads on black; a deep brand colour on black is hard to read
  let darkN = 0, lightN = 0; for (const t of texts) for (const m of t.matchAll(/background(?:-color)?\s*:\s*([^;}"]+)/g)) { const c = parseColor(resolve(m[1].trim())); if (!c || c[3] < 0.9) continue; const l = hslOf(c).l; if (l < 0.16) darkN++; else if (l > 0.85) lightN++; }
  // the page's own background decides first: a white page with a few dark sections is a light site, even when the CSS has many dark rules
  // (16 Dec, Agenciex: counted as dark, so the brand was washed out to 62% and no longer matched the client's colour)
  let pageLight: boolean | null = null; for (const t of texts) { const m = t.match(/(?:^|\})\s*(?:html\s+)?body\s*\{[^}]*?background(?:-color)?\s*:\s*([^;}]+)/); if (m) { const c = parseColor(resolve(m[1].trim())); if (c && c[3] >= 0.9) { pageLight = hslOf(c).l > 0.6; break; } } }
  if (pageLight === true) darkN = 0;
  const ml = parseColor(main); const lift = darkN > lightN * 1.5 && ml && hslOf(ml).l < 0.45;
  // a dark site keeps the reference's neutral blacks (tinting every black section in the brand colour changes the design); a light site's dark parts take the brand's deep shade
  const isDark = darkN > lightN * 1.5; anyHue = isDark;
  // 16 Dec (Ledgerly from Accretion, owner: "dark stays dark, the other colours take the theme"): the reference's BLACK sections had become dark teal
  // (--brand-deep). Neutral blacks stay black on every site now; only coloured parts follow the brand. bgFix is kept for a later opt-in
  void bgFix; const fix = (t: string) => hueFix(t);
  const root = `/* THEME: change these to re-colour the whole site */
:root{--brand-base:${main};--brand:${lift ? "color-mix(in srgb, var(--brand-base) 62%, #fff)" : main};--brand-ink:${inkOn(main)};--brand-soft:color-mix(in srgb, var(--brand) 14%, #fff);--brand-dark:color-mix(in srgb, var(--brand) 78%, #000);--brand-deep:color-mix(in srgb, var(--brand) 34%, #050505)${client.colors?.secondary ? `;--brand-2:${client.colors.secondary}` : ""}${client.colors?.accent ? `;--accent:${client.colors.accent}` : ""}}
${cap.action.length ? `/* the main buttons */\n${cap.action.map((c) => "." + c.split(" ").join(".")).join(",")}{background-color:var(--brand) !important;color:var(--brand-ink)}\n${cap.action.map((c) => "." + c.split(" ").join(".") + " .txt").join(",")}{--t-text-color:var(--brand-ink) !important;color:var(--brand-ink) !important}` : ""}
`;
  return { root, fix, accent, dark: isDark };
}
