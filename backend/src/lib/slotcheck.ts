import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Brief } from "./aibrief";
import { isProductIndex, parseProductIndex } from "./productindex";
import { openBrowser } from "./rendercheck";
import { readBlueprint, type BpSection, type Blueprint } from "./refblueprint";
import { BOT_WALL_PROBE } from "./botwall";

/* THE SLOT CHECK (docs/product-index-plan.md, gap 2): before a site is planned, every section of the REFERENCE is compared with what the CLIENT really has.
   A build used to leave this to the AI, which quietly dropped every section it had no content for: a reference with eight sections became a site with four, and
   nobody was told why or what to supply. Now each reference section becomes a slot with one of three states:
   - FILLED: the client has content of that kind (an about text, dated events, talks, people, services, questions...);
   - SWAP:   the client has something that can stand in for it (the weekly times as dated cards);
   - MISSING: nothing real exists. The slot is STILL BUILT with clearly marked sample content (nothing is invented as fact) and ONE question is asked, so the client knows what to send; the client deletes any section they do not want.
   No AI is used. The kinds are read from the reference's own structure and wording, so any reference works, not only churches. */

export type SlotKind = "hero" | "highlights" | "welcome" | "dated-cards" | "people-cards" | "tiles" | "steps" | "cta-split" | "faq" | "pricing" | "testimonials" | "contact" | "footer" | "other";
export type Slot = { n: number; kind: SlotKind; heading: string; shows: string; status: "filled" | "swap" | "missing"; with?: string; question?: string };

/** What a section says it is (its heading and the small label above it). The first match wins, so "Take your next step" is a call to action, not a list of steps. */
const SAYS: [SlotKind, RegExp][] = [
  ["dated-cards", /\bevents?\b|what'?s on|upcoming|calendar|\bdates?\b/i],
  ["people-cards", /sermon|\bmessages?\b|\btalks?\b|speaker|podcast|\bwatch\b|\bmedia\b|\bvideos?\b|\bteam\b|\bstaff\b|\bpeople\b|\bmeet\b/i],
  ["tiles", /ministr|\bgroups?\b|get involved|what we do|\bservices?\b|programm?es?|\bcourses?\b|\bclasses\b/i],
  ["testimonials", /testimonial|\bstories\b|\bstory\b|\breviews?\b|what (people|they|clients) say/i],
  ["faq", /\bfaq\b|questions?/i],
  ["pricing", /pricing|\bplans\b|donate|giving|\bgive\b/i],
  ["contact", /contact|\b(get|book|request|schedule) (a )?demo\b|talk to sales|find us|visit us|location|directions|\baddress\b/i],
  ["cta-split", /next step|get started|\bjoin\b|\bready\b|connect with|plan your visit|hesitate/i],
  ["steps", /how it works|\bsteps\b|\bprocess\b/i],
  ["welcome", /welcome|\bcompany\b|\babout\b|who we are|our story|mission|vision|\bbelie/i],
];

/** The kind of one reference section: its wording first, then its structure (what is repeated in it, whether it has pictures and buttons). */
export function classifySection(s: BpSection, isLast: boolean): SlotKind {
  if (/footer/i.test(`${s.tag} ${s.cls}`) || (isLast && s.dark && !s.heading)) return "footer";
  if (s.i === 1 && (/^h1$/i.test(s.heading?.tag ?? "") || !s.groups.length)) return "hero";   // the blueprint reports tag names in capitals ("H1")
  const said = `${s.heading?.text ?? ""} ${s.eyebrow ?? ""}`.trim();
  if (said) for (const [kind, re] of SAYS) if (re.test(said)) return kind;
  const g = s.groups[0];
  if (g) {
    if (g.has.includes("picture") && g.has.includes("numbers")) return "dated-cards";
    if (g.has.includes("picture")) return "tiles";
    if (g.n >= 2 && !s.heading) return "highlights";
    if (g.n >= 2) return "tiles";
  }
  if (s.media.length && s.buttons.length) return s.i <= 3 ? "welcome" : "cta-split";
  return "other";
}

const SHOWS: Record<SlotKind, string> = {
  hero: "an opening with a big heading, a short line and the main actions", highlights: "a row of short text cards (news, announcements)", welcome: "a welcome: a heading, a paragraph and a picture",
  "dated-cards": "cards with a date, a title and a picture (events)", "people-cards": "cards with a person or a talk: picture, title, speaker, date and a play link", tiles: "a grid of picture tiles, one for each group or service",
  steps: "numbered steps", "cta-split": "a closing invitation: a heading, a paragraph, a picture and one button", faq: "questions that open to show answers", pricing: "plans, prices or ways to give",
  testimonials: "quotes from real people", contact: "how to reach and find them", footer: "the footer: link groups, contacts and legal line", other: "a section of its own",
};
const ASK: Partial<Record<SlotKind, string>> = {
  highlights: "Do you have news or announcements to show at the top of the page (a title and one line each)?",
  "dated-cards": "Which events or dates are coming up (title, date, time and place for each)?",
  "people-cards": "Do you have talks, videos, customer stories or people to list (a title, who it is by or about, a date and a link)?",
  tiles: "Which groups, services or product areas should get their own tile (a name and one line each)?",
  steps: "What are the steps a new visitor or customer goes through (a title and one line each)?",
  faq: "Which questions do visitors ask you most, and what are the answers?",
  pricing: "Which prices, plans or ways to give do you want to show?",
  testimonials: "Is there a quote you may publish, with the person's name?",
  contact: "What phone, email and address should visitors use?",
  welcome: "How would you introduce yourself in two or three sentences?",
};

export type ClientContent = { about: string; weekly: string[]; offers: string[]; announcements: string[]; events: string[]; talks: string[]; people: string[]; steps: string[]; faq: string[]; proof: string[]; giving: boolean; contact: boolean };

const TIME = /\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*\b|\b\d{1,2}[:.]\d{2}\b|\b\d{1,2}\s?(am|pm)\b/i;
const lines = (s?: string) => (s ?? "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const splitItems = (s?: string) => (s ?? "").split(/[;\n]+/).map((x) => x.trim()).filter(Boolean);
const uniq = (a: string[]) => [...new Set(a.filter(Boolean))];

/** What the client really has, from the form and (when there is one) their index file. Nothing here is guessed. */
export function contentFrom(brief: Partial<Pick<Brief, "about" | "services" | "features" | "phone" | "email" | "address" | "notes">>, existing = ""): ClientContent {
  const items = lines(brief.services);
  const c: ClientContent = { about: (brief.about ?? "").trim(), weekly: items.filter((x) => TIME.test(x)), offers: items.filter((x) => !TIME.test(x)), announcements: [], events: [], talks: [], people: [], steps: [], faq: [], proof: [],
    giving: (brief.features ?? []).some((f) => /giv|donat/i.test(f)), contact: !!(brief.address || brief.phone || brief.email) };
  if (existing && isProductIndex(existing)) {
    const ix = parseProductIndex(existing).index;
    c.offers.push(...ix.features.map((f) => f.name));
    c.weekly.push(...Object.values(ix.times ?? {}).filter(Boolean));
    c.people.push(...ix.people.map((p) => p.name));
    c.steps.push(...ix.steps.map((s) => s.title));
    c.faq.push(...ix.faq.map((q) => q.q));
    if (ix.proof?.testimonials?.trim()) c.proof.push(ix.proof.testimonials.trim());
    for (const [k, v] of Object.entries(ix.extra ?? {})) {
      const rows = splitItems(v); if (!rows.length) continue;
      if (/announce|news|notice/i.test(k)) c.announcements.push(...rows);
      else if (/event|what'?s on|calendar/i.test(k)) c.events.push(...rows);
      // whole words only: "Growth stage - Series A-C" is an audience, not a sermon series, and a "message" can be anything
      else if (/\b(sermons?|talks?|podcasts?|videos?|media)\b|\bsermon series\b/i.test(k)) c.talks.push(...rows);
      else if (/giv|donat/i.test(k)) c.giving = true;
    }
    if (ix.contact?.address || ix.contact?.phone || ix.contact?.email) c.contact = true;
  }
  // Quotes and questions written in the client's own words (the notes on the form, or the text of their current site) count too: before, only an
  // index file's own FAQ and proof sections did, so a site whose quotes and answers were pasted in was told it had none.
  const own = [brief.notes ?? "", existing].join("\n");
  c.proof.push(...quotesIn(own)); c.faq.push(...questionsIn(own));
  c.offers = uniq(c.offers); c.weekly = uniq(c.weekly); c.proof = uniq(c.proof); c.faq = uniq(c.faq);
  return c;
}

/** Quoted sentences of at least five words ("…", “…” or '…'): what customers said, as the client wrote it down. */
export function quotesIn(text: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  // a quote opens after a space, colon or bracket with a capital letter and closes before a space or punctuation, so the apostrophes of
  // "don't" and "team's" are never read as quote marks
  for (const m of text.matchAll(/(?:^|[\s:(])["“']([A-Z][^"“”\n]{18,320}?)["”'](?=[\s,.;:)]|$)/gm)) {
    const q = m[1].trim(); const key = q.toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (q.split(/\s+/).length >= 5 && /[a-z]/.test(q) && !seen.has(key)) { seen.add(key); out.push(q.slice(0, 120)); }
  }
  return out.slice(0, 12);
}

/** Questions that come with an answer: a line (or a sentence) ending in "?" followed by an answer on the same line or the next one. */
export function questionsIn(text: string): string[] {
  const out: string[] = []; const ls = lines(text);
  ls.forEach((l, i) => {
    const m = /^(?:[#\-*\d.)\s]*)(.{8,160}?\?)\s*(.*)$/.exec(l); if (!m) return;
    const words = m[1].split(/\s+/).length; if (words < 3 || words > 25 || /["“”]/.test(m[1])) return;   // a quoted question inside a heading is not an FAQ
    const answer = m[2].trim() || (ls[i + 1] && !/\?\s*$/.test(ls[i + 1]) ? ls[i + 1] : "");
    if (answer.split(/\s+/).length >= 3) out.push(m[1].trim());
  });
  return out.slice(0, 12);
}

/** Every section of the reference as a slot, in the reference's order, with what the client's own content can do with it. */
export function slotCheck(bp: Pick<Blueprint, "sections">, c: ClientContent): Slot[] {
  const some = (a: string[]) => a.slice(0, 6).join("; ");
  let weekly = [...c.weekly];
  return bp.sections.map((s, i): Slot => {
    const kind = classifySection(s, i === bp.sections.length - 1);
    const base = { n: i + 1, kind, heading: s.heading?.text ?? "", shows: SHOWS[kind] };
    const filled = (w: string): Slot => ({ ...base, status: "filled", with: w });
    const swap = (w: string): Slot => ({ ...base, status: "swap", with: w });
    const missing = (): Slot => ({ ...base, status: "missing", question: ASK[kind] });
    switch (kind) {
      case "hero": case "footer": return filled(kind === "hero" ? "the name, one line about them and the main action" : "the name, contacts and links");
      case "welcome": return c.about.length >= 30 ? filled("their own introduction") : missing();
      case "cta-split": return c.contact || c.about ? filled("an invitation with their main action") : missing();
      case "contact": return c.contact ? filled("their phone, email and address") : missing();
      case "highlights": return c.announcements.length ? filled(some(c.announcements)) : missing();
      case "dated-cards": if (c.events.length) return filled(some(c.events)); if (weekly.length) { const w = weekly; weekly = []; return swap(`their regular times as cards: ${some(w)}`); } return missing();
      case "people-cards": if (c.talks.length) return filled(some(c.talks)); return c.people.length ? swap(`their people: ${some(c.people)}`) : missing();
      case "tiles": if (c.offers.length >= 2) return filled(some(c.offers)); if (weekly.length >= 2) { const w = weekly; weekly = []; return swap(`their regular services: ${some(w)}`); } return missing();
      case "steps": return c.steps.length >= 2 ? filled(some(c.steps)) : missing();
      case "faq": return c.faq.length >= 2 ? filled(some(c.faq)) : missing();
      case "pricing": return c.giving ? swap("their way of giving") : missing();
      case "testimonials": return c.proof.length ? filled(some(c.proof)) : missing();
      default: return { ...base, status: "missing", question: s.heading?.text ? `What belongs in the reference's "${s.heading.text}" section for you?` : undefined };
    }
  });
}

/** The section count the client's content can support on the home page (every reference section: the client deletes what they do not want; the footer is not counted). */
export const supportedSections = (slots: Slot[]) => slots.filter((s) => s.kind !== "footer").length;

/** The slots as the planner reads them. */
export function slotText(slots: Slot[]): string {
  if (!slots.length) return "";
  const rows = slots.map((s) => `${s.n}. ${s.kind}${s.heading ? ` ("${s.heading}")` : ""}: ${SHOWS[s.kind]} -> ${s.status.toUpperCase()}${s.with ? `: ${s.with}` : s.question ? `: nothing real to put here yet (${s.question})` : ""}`);
  const left = slots.filter((s) => s.status === "missing").length, ok = slots.length - left;
  return `REFERENCE SLOTS (the reference has ${slots.length} sections, read from its live page in order; ${ok} can be filled or swapped with the client's own content, ${left} cannot):\n${rows.join("\n")}\nHow to use this: keep the reference's order and layout for every FILLED or SWAP slot (a SWAP uses the client's own equivalent named after the colon); a MISSING slot is STILL BUILT: keep the reference's layout, picture slots and background for it and fill it with clearly marked SAMPLE CONTENT about THIS business (generic and plausible, each block marked data-sample with a small visible "Sample" tag), because the client deletes what they do not want and must never have to ask for a missing section; its question goes in "missing". Never state a made-up fact as real, and never copy the reference's words. Where a slot's description above talks about events, sermons or talks and the business is something else (a software product, a shop), build the same layout with the business's own kind of item instead (a use case, a feature screen, a team role, a customer story). The home page can carry up to ${supportedSections(slots)} sections from this list, so use them, and the home page needs AT LEAST 10 sections in all: add sections from the client's own content (each service on its own, times and place, how it works, why choose them, photos, questions with given answers, visit and contact, a closing invitation) after the reference's slots.`;
}

/** The questions the client has to answer to get the sections that are still missing, and a one-line summary. */
export function slotNotes(slots: Slot[]): string[] {
  if (!slots.length) return [];
  const f = slots.filter((s) => s.status === "filled").length, w = slots.filter((s) => s.status === "swap").length, m = slots.filter((s) => s.status === "missing");
  return [`Slot check: the reference has ${slots.length} sections. Your content fills ${f}, can stand in for ${w}, and has nothing for ${m.length}.`,
    ...m.filter((s) => s.question).map((s) => `To get the reference's ${s.kind.replace("-", " ")} section${s.heading ? ` ("${s.heading}")`: ""}: ${s.question}`)];
}

export type RefMenuItem = { name: string; href: string };
export type Reference = { bp: Blueprint; menu: RefMenuItem[] };
const cache = new Map<string, { at: number; ref: Reference }>();

/** The links of the reference's own menu: same-site pages, in order, with the words the menu uses. */
const MENU_SCRIPT = String.raw`(function(){var out=[],seen={};var root=document.querySelector('header nav, nav, header')||document;var as=root.querySelectorAll('a[href]');for(var i=0;i<as.length;i++){var a=as[i],t=(a.textContent||'').replace(/\s+/g,' ').trim();if(!t||t.length>32)continue;var u;try{u=new URL(a.href,location.href)}catch(e){continue}if(u.origin!==location.origin)continue;if(u.hash&&u.pathname===location.pathname&&u.pathname!=='/')continue;var k=u.pathname;if(seen[k])continue;seen[k]=1;out.push({name:t,href:k})}return JSON.stringify(out.slice(0,24))})()`;

/** The reference's blueprint (its sections) and its menu (its pages), read in one real-browser pass and kept six hours. Null when no browser is installed or the page cannot be read. */
export async function readReference(url: string): Promise<Reference | null> {
  const hit = cache.get(url); if (hit && Date.now() - hit.at < 6 * 3_600_000) return hit.ref;
  let dir = "";
  try {
    dir = await mkdtemp(join(tmpdir(), "refslots-"));
    const b = await openBrowser(join(dir, "p"), true); if (!b) return null;
    try {
      const { bp } = await readBlueprint(b, url, "reference"); if (!bp.sections.length) return null;
      // a security check or a marketplace launcher is not the reference: its one "hero" must never become the slot list the new site is built from
      try { const w = (await b.cdp.send("Runtime.evaluate", { expression: BOT_WALL_PROBE, returnByValue: true }, b.sessionId, 15_000)) as { result?: { value?: boolean } }; if (w.result?.value) return null; } catch { /* the page is read as before */ }
      let menu: RefMenuItem[] = [];
      try { const r = (await b.cdp.send("Runtime.evaluate", { expression: MENU_SCRIPT, returnByValue: true }, b.sessionId, 15_000)) as { result?: { value?: string } }; menu = JSON.parse(r.result?.value ?? "[]"); } catch { menu = []; }
      const ref = { bp, menu }; cache.set(url, { at: Date.now(), ref }); return ref;
    } finally { await b.close(); }
  } catch { return null; } finally { if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

/* THE PAGE CHECK: the same comparison for the reference's PAGES. A reference menu such as Home, Sermons, Events, Ministries, About, Contact, Give lists nine pages; the form
   asked for four, so the other five were never even mentioned. Each reference page is matched with the pages the client chose, or with their content, or marked missing with a question. */
export type PageKind = SlotKind | "home" | "skip";
export type PageSlot = { name: string; href: string; kind: PageKind; status: "have" | "can-add" | "swap" | "missing" | "skip"; with?: string; question?: string };

export function classifyPageName(name: string, href = ""): PageKind {
  const n = name.trim();
  if (/^(home|index|start)$/i.test(n) || href === "/") return "home";
  if (/home video|video home|alternate home|^(log ?in|sign ?in|cart|checkout|search|privacy|terms|404|style ?guide|licen[sc]es?|changelog|instructions|password|careers?|jobs|press|newsroom|resources|partners?|docs|documentation|status)\b/i.test(n)) return "skip";
  for (const [kind, re] of SAYS) if (re.test(n)) return kind;
  return "other";
}

const PAGE_ASK: Partial<Record<SlotKind, string>> = {
  "people-cards": "Which talks, videos, stories or people should this page list (title or name, role, date, link)?", "dated-cards": "Which events should this page list (title, date, time, place)?",
  tiles: "Which groups, services or product areas should this page describe (a name and a short text each)?", pricing: "Which prices or plans should this page show?",
  "cta-split": "What should a new visitor do next (the steps, and the main action)?", faq: "Which questions and answers belong on this page?", testimonials: "Which quotes may you publish, and who said them?",
  welcome: "How would you introduce yourself on this page?", contact: "Which phone, email and address should this page show?",
};

/** Framer and Webflow menus print each label twice for their rolling hover ("Our ServicesOur Services"): keep one copy. */
export function undoubled(t: string): string {
  if (t.length < 4) return t;
  const h = t.length / 2;
  if (Number.isInteger(h) && t.slice(0, h) === t.slice(h)) return t.slice(0, h).trim();
  const m = /^(.+?)\s+\1$/.exec(t); return m ? m[1] : t;
}

/** The reference's pages against the pages the client chose and the content they have. */
export function pageCheck(menu: RefMenuItem[], chosen: string[], c: ClientContent): PageSlot[] {
  const have = new Set<PageKind>(chosen.map((p) => classifyPageName(p)).filter((k) => k !== "other"));
  let weekly = [...c.weekly]; const done = new Set<string>();
  const seen = new Set<string>();
  const clean = menu.map((m) => ({ ...m, name: undoubled(m.name.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "").replace(/\s+/g, " ").trim()) }))
    .filter((m) => { const k = m.name.toLowerCase(); if (!m.name || seen.has(k)) return false; seen.add(k); return true; });
  return clean.map((m): PageSlot => {
    const kind = classifyPageName(m.name, m.href); const base = { name: m.name, href: m.href, kind };
    if (kind === "skip") return { ...base, status: "skip" };
    if (kind === "home" || have.has(kind) || chosen.some((p) => p.trim().toLowerCase() === m.name.trim().toLowerCase())) return { ...base, status: "have" };
    if (kind !== "other" && done.has(kind)) return { ...base, status: "have", with: "covered by the page of the same kind above" };
    done.add(kind);
    const add = (w: string): PageSlot => ({ ...base, status: "can-add", with: w }), swap = (w: string): PageSlot => ({ ...base, status: "swap", with: w });
    const none = (): PageSlot => ({ ...base, status: "missing", question: PAGE_ASK[kind as SlotKind] ?? `What should the "${m.name}" page contain?` });
    const some = (a: string[]) => a.slice(0, 6).join("; ");
    switch (kind) {
      case "welcome": return c.about.length >= 30 ? add("their introduction") : none();
      case "contact": return c.contact ? add("their phone, email and address") : none();
      case "tiles": if (c.offers.length >= 2) return add(some(c.offers)); if (weekly.length >= 2) { const w = weekly; weekly = []; return swap(`their regular services: ${some(w)}`); } return none();
      case "dated-cards": if (c.events.length) return add(some(c.events)); if (weekly.length) { const w = weekly; weekly = []; return swap(`their regular times: ${some(w)}`); } return none();
      case "people-cards": if (c.talks.length) return add(some(c.talks)); return c.people.length ? swap(`their people: ${some(c.people)}`) : none();
      case "pricing": return c.giving ? add("their way of giving") : none();
      case "cta-split": return c.steps.length >= 2 || c.about.length >= 30 ? add("what to do next, from their own steps or introduction") : none();
      case "faq": return c.faq.length >= 2 ? add(some(c.faq)) : none();
      case "testimonials": return c.proof.length ? add(c.proof[0]) : none();
      default: return none();
    }
  });
}

/** What to tell the client about the reference's pages, and the questions that would get the missing ones. */
export function pageNotes(pages: PageSlot[], chosen: string[]): string[] {
  const real = pages.filter((p) => p.status !== "skip"); if (!real.length) return [];
  const extra = real.filter((p) => p.status === "can-add" || p.status === "swap"), miss = real.filter((p) => p.status === "missing");
  return [`Page check: the reference's menu has ${real.length} pages and you chose ${chosen.length}.${extra.length ? ` Your content could also fill: ${extra.map((p) => p.name).join(", ")}.` : ""}${miss.length ? ` Nothing real yet for: ${miss.map((p) => p.name).join(", ")}.` : ""}`,
    ...miss.filter((p) => p.question).map((p) => `To get the "${p.name}" page: ${p.question}`)];
}

/** The page names to build when the client asks to match the reference: their own pages, then every reference page their content can fill (eight at most). */
export function matchedPages(chosen: string[], pages: PageSlot[], max = 8): string[] {
  const add = pages.filter((p) => p.status === "can-add" || p.status === "swap").map((p) => p.name);
  return uniq([...chosen, ...add]).slice(0, max);
}
