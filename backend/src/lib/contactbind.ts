import { parseDocument } from "htmlparser2";
import type { AnyNode, Element } from "domhandler";
import type { z } from "zod";
import type { DraftFile } from "@/db/schema";
import type { briefSchema } from "./aibrief";

/* Makes the contact details in a copied or generated website the client's own, without asking the AI. A reference's
   phone, email, WhatsApp, social icons, map and form action are often outside the normal text the rewrite sees: they
   live in href/src/action attributes, JSON-LD, or the form itself. This pass binds every one of them to the brief, and
   removes a contact link the client did not supply, so a visitor can never tap the template maker's number or inbox.
   It never touches words that are not contact details. */

type Brief = z.infer<typeof briefSchema>;
export type ContactBrief = Partial<Pick<Brief, "phone" | "email" | "whatsapp" | "address" | "social" | "name" | "about" | "notes">>;

/** A map SEARCH link (not a link to someone's pinned place) whose search words all come from the client's own name, address or description,
    such as a search for the client's town. It points at no other business, so it is the client's. */
export function ownMapSearch(u: string, b: ContactBrief): boolean {
  let q = ""; try { const x = new URL(u); q = x.searchParams.get("query") ?? x.searchParams.get("q") ?? decodeURIComponent((/\/maps\/search\/([^/?]+)/i.exec(x.pathname)?.[1] ?? "").replace(/\+/g, " ")); } catch { return false; }
  const words = q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1); if (!words.length) return false;
  const own = [b.name, b.address, b.about, b.notes].filter(Boolean).join(" ").toLowerCase();
  return words.every((w) => own.includes(w));
}
export type ContactResult = { files: DraftFile[]; changed: number; notes: string[] };
type Edit = { start: number; end: number; text: string };

const isEl = (n: AnyNode): n is Element => n.type === "tag" || n.type === "script" || n.type === "style";
const pos = (n: AnyNode) => n as unknown as { startIndex: number | null; endIndex: number | null };
const flat = (s: string) => s.replace(/\s+/g, " ").trim();
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Attribute values are read back decoded, so a URL we wrote as ...&amp;query=... compares equal to the raw map link. */
const unesc = (s: string) => s.replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;/g, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">");
const digits = (s: string) => s.replace(/\D/g, "");
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const URLS = /(?:https?:\/\/|www\.)[^\s,;]+|[a-z0-9-]+(?:\.[a-z0-9-]+)+\/[^\s,;]*/gi;

const SOCIAL: [RegExp, string][] = [
  [/(^|\.)facebook\.com$/i, "facebook"], [/(^|\.)instagram\.com$/i, "instagram"], [/(^|\.)(twitter\.com|x\.com)$/i, "x"],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/i, "youtube"], [/(^|\.)linkedin\.com$/i, "linkedin"], [/(^|\.)tiktok\.com$/i, "tiktok"],
  [/(^|\.)pinterest\.com$/i, "pinterest"], [/(^|\.)wa\.me$|(^|\.)whatsapp\.com$/i, "whatsapp"],
  [/(^|\.)telegram\.me$|(^|\.)t\.me$/i, "telegram"], [/(^|\.)vimeo\.com$/i, "vimeo"],
  [/(^|\.)threads\.net$/i, "threads"], [/(^|\.)snapchat\.com$/i, "snapchat"], [/(^|\.)linktr\.ee$/i, "linktree"],
  [/(^|\.)behance\.net$/i, "behance"], [/(^|\.)dribbble\.com$/i, "dribbble"],
];

const canon = (u: string) => { try { const x = new URL(u); return `${x.hostname.replace(/^www\./i, "").toLowerCase()}${x.pathname.replace(/\/+$/, "").toLowerCase()}${x.search.toLowerCase()}`; } catch { return u.trim().toLowerCase(); } };
const socialKey = (u: string): string | null => { try { const x = new URL(u); return SOCIAL.find(([re]) => re.test(x.hostname))?.[1] ?? null; } catch { return null; } };
const isMap = (u: string) => { try { const x = new URL(u); return /(^|\.)(google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl|openstreetmap\.org|mapquest\.com|waze\.com)$/i.test(x.hostname) && (/\/maps(\/|$|\?)/i.test(x.pathname) || /maps\./i.test(x.hostname) || /goo\.gl$/i.test(x.hostname)) || /openstreetmap\.org|mapquest\.com|waze\.com/i.test(x.hostname); } catch { return false; } };
const isWhatsApp = (u: string) => { try { return /(^|\.)(wa\.me|whatsapp\.com)$/i.test(new URL(u).hostname); } catch { return false; } };
const emailOf = (h: string) => h.replace(/^mailto:/i, "").split("?")[0].trim().toLowerCase();
const sameEmail = (a: string, b: string) => emailOf(a) === emailOf(b);
/** A search box: role="search", a type="search" field, or a GET form whose only text field is a search term (q, s, search, query). */
export function isSearchForm(formHtml: string): boolean {
  const open = /^<form\b[^>]*>/i.exec(formHtml)?.[0] ?? "";
  if (/\brole\s*=\s*["']?search/i.test(open) || /<input\b[^>]*\btype\s*=\s*["']?search/i.test(formHtml)) return true;
  if (/\bmethod\s*=\s*["']?post/i.test(open)) return false;
  const named = [...formHtml.matchAll(/<(?:input|textarea|select)\b[^>]*\bname\s*=\s*["']?([\w-]+)/gi)].map((m) => m[1].toLowerCase()).filter((n) => !n.startsWith("_"));
  return named.length > 0 && named.every((n) => /^(q|s|search|query|keywords?|term)$/.test(n));
}
const samePhone = (a: string, b: string) => { const x = digits(a), y = digits(b); return !!x && !!y && (x === y || (x.length >= 7 && y.length >= 7 && x.slice(-7) === y.slice(-7))); };
const sameUrl = (a: string, b: string) => canon(a) === canon(b);

function socialLinks(b: ContactBrief): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of (b.social ?? "").matchAll(URLS)) {
    let raw = m[0].trim();
    if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
    const key = socialKey(raw);
    if (key && !out.has(key)) out.set(key, raw);
  }
  return out;
}
function waLink(b: ContactBrief): string {
  const v = (b.whatsapp ?? "").trim(); if (!v) return "";
  if (/^https?:\/\//i.test(v)) return isWhatsApp(v) ? v : "";
  const d = digits(v); return d.length >= 7 ? `https://wa.me/${d}` : "";
}
function mapLink(b: ContactBrief): string {
  return b.address?.trim() ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address.trim())}` : "";
}
function phoneHref(v: string): string { return `tel:${v.trim().replace(/[^\d+]/g, "")}`; }
function setAttr(tag: string, name: string, value: string | null): string {
  const re = new RegExp(`(\\s${name}\\s*=\\s*)(["'])([^"']*)\\2`, "i");
  if (value === null) return tag.replace(re, "");
  if (re.test(tag)) return tag.replace(re, (_m, p: string) => `${p}"${esc(value)}"`);
  return tag.replace(/^<([a-z0-9-]+)/i, (_m, n: string) => `<${n} ${name}="${esc(value)}"`);
}
function applyEdits(html: string, edits: Edit[]): string {
  const seen = new Set<string>();
  const outer = edits.filter((e) => { const k = `${e.start}:${e.end}`; if (seen.has(k)) return false; seen.add(k); return !edits.some((o) => o !== e && o.start <= e.start && o.end >= e.end && (o.start < e.start || o.end > e.end)); });
  let out = html; for (const e of [...outer].sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return out;
}
const innerOf = (tag: string, name: string) => tag.replace(new RegExp(`^<${name}\\b[^>]*>`, "i"), "").replace(new RegExp(`</${name}>$`, "i"), "");

function reference(files: DraftFile[]) {
  const phones = new Set<string>(), emails = new Set<string>(), socials = new Set<string>(), maps = new Set<string>(), forms = new Set<string>();
  for (const f of files) {
    if (f.b64 || !/\.html?$/i.test(f.path)) continue;
    for (const m of f.content.matchAll(/\s(?:href|src|action)\s*=\s*(["'])([^"']*)\1/gi)) {
      const v = unesc(m[2].trim()); if (!v) continue;
      if (/^tel:/i.test(v)) { const p = digits(v); if (p.length >= 5) phones.add(p); }
      else if (/^mailto:/i.test(v)) { const e = emailOf(v); if (e) emails.add(e); }
      else if (/^https?:\/\//i.test(v) || /^\/\//.test(v)) {
        const u = /^\/\//.test(v) ? `https:${v}` : v;
        const k = socialKey(u); if (k) socials.add(k);
        if (isMap(u)) maps.add(u);
      }
      if (v === "#" || v === "") forms.add(v);
    }
    for (const m of f.content.matchAll(EMAIL)) emails.add(m[0].toLowerCase());
  }
  return { phones, emails, socials, maps, forms };
}

function fallbackContact(b: ContactBrief): string {
  const bits: string[] = [];
  if (b.phone?.trim()) bits.push(`<a href="${esc(phoneHref(b.phone))}">${esc(b.phone.trim())}</a>`);
  if (b.email?.trim()) bits.push(`<a href="mailto:${esc(b.email.trim())}">${esc(b.email.trim())}</a>`);
  if (b.address?.trim()) bits.push(esc(b.address.trim()));
  // with nothing to show, the line is a note to the editor, not website text: data-cms-fallback makes the publish gate (publishcheck.ts) stop it going live
  return bits.length ? `<p class="contact-fallback">Contact us: ${bits.join(" · ")}</p>` : `<p class="contact-fallback" data-cms-fallback="contact">Add your contact details in the editor.</p>`;
}

/** Bind every contact link in the pages to the client's brief. A link the client did not supply is removed (social, map, WhatsApp) or unwrapped
    (a word like “Call us” keeps its text but loses the wrong address). A form with no client email becomes a plain contact line. */
/* What removing a contact link can leave on a page (and did, in sites saved before the link was removed whole): the link's words on their own
   ("Open in Google Maps" and its arrow icon, drawn as big as its box), a row or tile that only names a channel ("Email") with nothing to reach,
   an empty list item, a sentence pointing at an address that is not there ("email us at ."), and words about a message form that was taken out. */
const CHANNEL_WORDS = /^(open in (google )?maps?|get directions|view (it )?(on )?(the |a )?map|see (it )?on (the |a )?map|find us on (google )?maps|email us|e-mail us|send (us )?an? (e-?mail|message)|call us|call now|whatsapp( us)?|message us( on whatsapp)?|chat on whatsapp)$/i;
const CHANNEL_LABEL = /^(e-?mail|email address|phone|telephone|tel|call|call us|whatsapp|mobile)$/i;
const HOLLOW = /\s(?:at|to|on|via|is|:)\s*[.,;!?](?=\s|$)/;
const FORM_TALK = /\b(write your message here|message here|the form (below|here)|fill (in|out) (the|this) form|opens in your own email app)\b/i;
const sentences = (s: string) => s.split(/(?<=[.!?])\s+/);

export function tidyContactLeftovers(html: string): { html: string; fixed: number } {
  let fixed = 0; let cur = html;
  for (let round = 0; round < 6; round++) {
    const doc = parseDocument(cur, { withStartIndices: true, withEndIndices: true });
    const edits: Edit[] = []; const hasForm = /<form\b/i.test(cur);
    const span = (n: AnyNode) => { const p = pos(n); return p.startIndex != null && p.endIndex != null ? { start: p.startIndex, end: p.endIndex + 1 } : null; };
    const textOf = (n: AnyNode): string => (n.type === "text" ? (n as unknown as { data: string }).data : isEl(n) && !/^(script|style|svg)$/i.test(n.name) ? n.children.map(textOf).join(" ") : "");
    const inLink = (n: AnyNode) => { for (let e = n.parent as AnyNode | null; e; e = e.parent as AnyNode | null) if (isEl(e) && /^(a|button|script|style|template)$/i.test(e.name)) return true; return false; };
    const taken = (s: { start: number; end: number }) => edits.some((e) => !(s.end <= e.start || s.start >= e.end));
    const add = (s: { start: number; end: number } | null, text = "") => { if (s && !taken(s)) { edits.push({ ...s, text }); fixed++; } };
    const walk = (n: AnyNode) => {
      if (n.type === "text" && !inLink(n)) {
        const raw = (n as unknown as { data: string }).data; const words = flat(unesc(raw)); const s = span(n); if (!s || !words) return;
        const holder = n.parent && isEl(n.parent as AnyNode) ? (n.parent as Element).name : "";
        if (CHANNEL_WORDS.test(words) && !/^(h[1-6]|strong|b|dt|label|legend|th|caption|figcaption|option|title)$/i.test(holder)) {
          // the loose words, and a decorative icon right after them
          const sib = n.parent && isEl(n.parent as AnyNode) ? (n.parent as Element).children : []; const i = sib.indexOf(n as never); let end = s.end;
          for (let k = i + 1; k < sib.length; k++) { const x = sib[k]; if (x.type === "text" && !flat((x as unknown as { data: string }).data)) continue; if (isEl(x) && x.name === "svg" && /aria-hidden/i.test(cur.slice(span(x)!.start, span(x)!.start + 300).split(">")[0])) end = span(x)!.end; break; }
          add({ start: s.start, end });
          return;
        }
        const parts = sentences(raw); const keep = parts.filter((t) => !HOLLOW.test(" " + t) && (hasForm || !FORM_TALK.test(t)));
        if (keep.length !== parts.length) {
          const par = n.parent as AnyNode | null; const alone = par && isEl(par) && par.children.filter((c) => c.type !== "text" || flat((c as unknown as { data: string }).data)).length === 1;
          if (!keep.length && alone && /^(p|li|span|small)$/i.test((par as Element).name)) add(span(par!)); else add(s, keep.join(" "));
        }
        return;
      }
      if (!isEl(n) || /^(script|style|svg|template)$/i.test(n.name)) return;
      if (n.name === "li" && !flat(textOf(n)) && !/<(img|svg|input|iframe|video|picture|a)\b/i.test(cur.slice(span(n)?.start ?? 0, span(n)?.end ?? 0))) { add(span(n)); return; }
      // a heading or bold label that only names a channel, in a row or tile with nothing to reach it by: the whole row or tile goes
      if (/^(strong|b|dt|h[2-6]|span)$/i.test(n.name) && CHANNEL_LABEL.test(flat(textOf(n)))) {
        let up = n.parent as AnyNode | null;
        for (let k = 0; up && isEl(up) && k < 3; k++, up = up.parent as AnyNode | null) {
          if (!(up.name === "li" || /\b(tile|card|item|row|info|contact|detail)/i.test(up.attribs.class ?? ""))) continue;
          const r = span(up); if (!r) break; const inner = cur.slice(r.start, r.end); const txt = flat(textOf(up));
          if (!/@|\d{5}|\+\d/.test(txt.replace(/\s/g, "")) && !/<(a|form|button|iframe|input)\b/i.test(inner) && txt.split(" ").length <= 12) add(r);
          break;
        }
      }
      n.children.forEach(walk);
    };
    doc.children.forEach(walk);
    if (!edits.length) break;
    cur = applyEdits(cur, edits);
  }
  return { html: cur, fixed };
}

export function bindContacts(files: DraftFile[], brief: ContactBrief): ContactResult {
  const notes: string[] = []; const ref = reference(files);
  const socials = socialLinks(brief), wa = waLink(brief), map = mapLink(brief);
  const phone = (brief.phone ?? "").trim(), mail = (brief.email ?? "").trim();
  let changed = 0, links = 0, removedSocial = 0, formsBound = 0, formsRemoved = 0, ld = 0, tidied = 0;

  const out = files.map((f) => {
    if (f.b64 || !/\.html?$/i.test(f.path)) return f;
    const doc = parseDocument(f.content, { withStartIndices: true, withEndIndices: true });
    const edits: Edit[] = []; const dead: { start: number; end: number }[] = [];
    const insideDead = (p: { start: number; end: number }) => dead.some((d) => d.start <= p.start && d.end >= p.end);
    const at = (n: AnyNode) => { const p = pos(n); return p.startIndex != null && p.endIndex != null ? { start: p.startIndex, end: p.endIndex + 1, tag: f.content.slice(p.startIndex, p.endIndex + 1) } : null; };

    const walk = (n: AnyNode) => {
      if (!isEl(n)) return;
      const p = at(n); if (!p) { n.children.forEach(walk); return; }
      if (insideDead(p)) return;

      if (n.name === "form") {
        if (isSearchForm(p.tag)) return;   // a search box is not a contact form: leave it as it is
        if (mail) {
          const action = unesc((n.attribs.action ?? "").trim());
          if (!sameEmail(action, mail)) {
            const open = /^<form\b[^>]*>/i.exec(p.tag)?.[0] ?? p.tag;
            let tag = setAttr(open, "action", `mailto:${mail}`);
            tag = setAttr(tag, "method", "post"); tag = setAttr(tag, "enctype", "text/plain");
            if (!/\bname\s*=\s*["']subject["']/i.test(tag)) tag = tag.replace(/^<form\b[^>]*>/i, (o) => `${o}<input type="hidden" name="subject" value="Website enquiry">`);
            edits.push({ start: p.start, end: p.start + open.length, text: tag }); formsBound++; changed++;
          }
        } else {
          edits.push({ start: p.start, end: p.end, text: fallbackContact(brief) }); dead.push(p); formsRemoved++; changed++;
        }
        return;
      }

      if (n.name === "a") {
        const href = unesc((n.attribs.href ?? "").trim()); if (!href) return;
        const label = flat(p.tag.replace(/<[^>]*>/g, " "));
        const set = (target: string) => { if (target && !sameUrl(href, target)) { const open = /^<a\b[^>]*>/i.exec(p.tag)?.[0] ?? p.tag; edits.push({ start: p.start, end: p.start + open.length, text: setAttr(open, "href", target) }); links++; changed++; } };
        // a link whose visible words ARE an address (a phone number, an email) must show the client's address too, not only point at it
        const relabel = (target: string, text: string) => { const open = /^<a\b[^>]*>/i.exec(p.tag)?.[0] ?? p.tag; edits.push({ start: p.start, end: p.end, text: setAttr(open, "href", target) + esc(text) + "</a>" }); links++; changed++; };
        // a button (its class, or an icon inside) goes whole: unwrapped it would leave loose words and an icon with no size, drawn as big as its box.
        // a row that only held this address under a short label ("Email") goes with it, so no empty label is left behind
        const buttonLike = /\bclass\s*=\s*["'][^"']*\b(btn|button|cta)/i.test(/^<a\b[^>]*>/i.exec(p.tag)?.[0] ?? "") || /<(svg|img)\b/i.test(p.tag);
        const row = (): { start: number; end: number } | null => {
          let up = n.parent as AnyNode | null;
          for (let k = 0; up && isEl(up) && k < 3; k++, up = up.parent as AnyNode | null) {
            if (!/^(li|dd|tr|p)$/.test(up.name) && !/\b(item|row|info|contact|detail)/i.test(up.attribs.class ?? "")) continue;
            const r = at(up); if (!r || (r.tag.match(/<a\b/gi) ?? []).length !== 1) return null;
            const rest = flat(r.tag.replace(p.tag, " ").replace(/<[^>]*>/g, " ")); return rest.length <= 24 ? r : null;
          }
          return null;
        };
        // its words stay only when the link sits inside a sentence ("find us on Google Maps, beside the hall"); a link that stood alone
        // ("Open in Google Maps" in a button row) unwrapped became loose words with nothing to click
        const inSentence = (() => { const par = n.parent as AnyNode | null; if (!par || !isEl(par) || !/^(p|span|li|dd|td|small|em|strong|label|figcaption|blockquote)$/.test(par.name)) return false; const r = at(par); if (!r) return false; return flat(r.tag.replace(p.tag, " ").replace(/<[^>]*>/g, " ")).split(" ").filter(Boolean).length >= 3; })();
        const drop = (always = false) => {
          if (!always && !buttonLike && label && !/[\d@]/.test(label) && inSentence) edits.push({ start: p.start, end: p.end, text: innerOf(p.tag, "a") });
          else { const r = buttonLike ? null : row(); if (r) { edits.push({ start: r.start, end: r.end, text: "" }); dead.push(r); } else edits.push({ start: p.start, end: p.end, text: "" }); removedSocial++; }
          changed++;
        };
        if (/^tel:/i.test(href)) { if (phone) { if (/^[\s()+\d.\-]{5,}$/.test(label)) relabel(phoneHref(phone), phone); else if (!samePhone(href, phone)) set(phoneHref(phone)); } else drop(); return; }
        if (/^mailto:/i.test(href)) { if (mail) { if (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(label)) relabel(`mailto:${mail}`, mail); else if (!sameEmail(href, mail)) set(`mailto:${mail}`); } else drop(); return; }
        if (/^https?:\/\//i.test(href) || /^\/\//.test(href)) {
          const url = /^\/\//.test(href) ? `https:${href}` : href;
          if (isWhatsApp(url)) { if (wa) { if (!sameUrl(href, wa)) set(wa); } else drop(true); return; }
          if (isMap(url)) { if (map) { if (!sameUrl(href, map)) set(map); } else drop(); return; }
          const key = socialKey(url);
          if (key) { const given = socials.get(key); if (given) { if (!sameUrl(href, given)) set(given); } else drop(true); return; }
        }
        return;
      }

      if (n.name === "iframe") {
        const src = unesc((n.attribs.src ?? "").trim());
        if (src && isMap(src)) {
          if (map) { if (!sameUrl(src, map)) { edits.push({ start: p.start, end: p.end, text: setAttr(p.tag, "src", map) }); links++; changed++; } }
          else { edits.push({ start: p.start, end: p.end, text: "" }); links++; changed++; }
          return;
        }
      }

      if (n.name === "script" && /application\/ld\+json/i.test(n.attribs.type ?? "")) {
        const child = n.children.find((c) => c.type === "text");
        const cp = child ? pos(child) : null;
        if (cp?.startIndex == null || cp.endIndex == null) return;
        const body = f.content.slice(cp.startIndex, cp.endIndex + 1);
        try {
          const value = JSON.parse(body) as unknown;
          const next = ldClean(value, brief, [...socials.values()]);
          const text = JSON.stringify(next);
          if (text !== JSON.stringify(value)) { edits.push({ start: cp.startIndex, end: cp.endIndex + 1, text }); ld++; changed++; }
        } catch { /* malformed structured data is left alone */ }
        return;
      }

      n.children.forEach(walk);
    };
    doc.children.forEach(walk);

    // Visible reference emails and phone numbers become the client's. Scripts and styles are never searched.
    if (mail || phone) {
      const walkText = (n: AnyNode, code: boolean) => {
        if (n.type === "text") {
          const p = pos(n); if (p.startIndex == null || p.endIndex == null || code) return;
          let text = f.content.slice(p.startIndex, p.endIndex + 1); const before = text;
          if (mail && ref.emails.size) text = text.replace(EMAIL, (m) => (ref.emails.has(m.toLowerCase()) ? mail : m));
          // the client's OWN number is never rewritten (it was already put in by the AI: rewriting it doubled its "+"), and a "+" in front of a reference number goes with it
          if (phone) for (const d of ref.phones) { if (d.length < 7 || d === digits(phone)) continue; const re = new RegExp(`${phone.trim().startsWith("+") ? "\\+?[\\s]*" : ""}${d.split("").join("[\\s().-]*")}`, "g"); text = text.replace(re, phone); }
          if (text !== before) { edits.push({ start: p.startIndex, end: p.endIndex + 1, text }); changed++; }
          return;
        }
        if (!isEl(n)) return;
        n.children.forEach((c) => walkText(c, code || /^(script|style)$/i.test(n.name)));
      };
      doc.children.forEach((c) => walkText(c, false));
    }

    const bound = edits.length ? applyEdits(f.content, edits) : f.content;
    const t = tidyContactLeftovers(bound); if (t.fixed) { changed += t.fixed; tidied += t.fixed; }
    return t.html === f.content ? f : { ...f, content: t.html };
  });
  if (tidied) notes.push(`${tidied} leftover(s) of removed contact links were cleaned up (loose link words and arrows, empty contact rows, sentences pointing at an address that is not there).`);

  if (links) notes.push(`${links} contact link(s) now use your own phone, email, WhatsApp, map or social address.`);
  if (removedSocial) notes.push(`${removedSocial} contact link(s) the reference had (social, map or WhatsApp) were removed because you did not give that address.`);
  if (formsBound) notes.push(`${formsBound} contact form(s) now open an email to ${mail}.`);
  if (formsRemoved) notes.push(`${formsRemoved} contact form(s) were replaced with your contact details because no email was given.`);
  if (ld) notes.push(`${ld} structured-data block(s) (search-engine contact details) were updated.`);
  return { files: out, changed, notes };
}

function ldClean(value: unknown, b: ContactBrief, social: string[]): unknown {
  if (Array.isArray(value)) return value.map((v) => ldClean(v, b, social));
  if (!value || typeof value !== "object") return value;
  const o = { ...(value as Record<string, unknown>) };
  if ("telephone" in o) { if (b.phone?.trim()) o.telephone = b.phone.trim(); else delete o.telephone; }
  if ("email" in o) { if (b.email?.trim()) o.email = b.email.trim(); else delete o.email; }
  if ("address" in o) {
    const addr = b.address?.trim();
    if (!addr) delete o.address;
    else if (typeof o.address === "string") o.address = addr;
    else if (o.address && typeof o.address === "object" && !Array.isArray(o.address)) o.address = { ...(o.address as Record<string, unknown>), streetAddress: addr };
    else o.address = { "@type": "PostalAddress", streetAddress: addr };
  }
  if ("sameAs" in o) { if (social.length) o.sameAs = social; else delete o.sameAs; }
  for (const [k, v] of Object.entries(o)) if (v && typeof v === "object") o[k] = ldClean(v, b, social);
  return o;
}

/** Every contact address that is not the client's. Used by the Full check. */
export function strayContacts(files: DraftFile[], brief: ContactBrief): string[] {
  const issues: string[] = []; const socials = socialLinks(brief), wa = waLink(brief), map = mapLink(brief);
  const phone = (brief.phone ?? "").trim(), mail = (brief.email ?? "").trim();
  const seen = new Set<string>();
  const add = (where: string, what: string) => { const k = `${where}|${what}`; if (!seen.has(k)) { seen.add(k); issues.push(`${where} → ${what}`); } };
  for (const f of files) {
    if (f.b64 || !/\.html?$/i.test(f.path)) continue;
    for (const m of f.content.matchAll(/\s(?:href|src|action)\s*=\s*(["'])([^"']*)\1/gi)) {
      const v = unesc(m[2].trim()); if (!v) continue;
      if (/^tel:/i.test(v)) { if (!phone || !samePhone(v, phone)) add(f.path, v); continue; }
      if (/^mailto:/i.test(v)) { if (!mail || !sameEmail(v, mail)) add(f.path, v); continue; }
      if (v === "#" || v === "") { if (m[0].toLowerCase().includes("action")) add(f.path, `form action=${v || "empty"}`); continue; }
      if (/^https?:\/\//i.test(v) || /^\/\//.test(v)) {
        const u = /^\/\//.test(v) ? `https:${v}` : v;
        if (isWhatsApp(u)) { if (!wa || !sameUrl(u, wa)) add(f.path, v); continue; }
        if (isMap(u)) { if ((!map || !sameUrl(u, map)) && !ownMapSearch(u, brief)) add(f.path, v); continue; }
        const key = socialKey(u);
        if (key) { const given = socials.get(key); if (!given || !sameUrl(u, given)) add(f.path, v); }
      }
    }
    const text = f.content.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ");
    for (const m of text.matchAll(EMAIL)) if (!mail || m[0].toLowerCase() !== mail.toLowerCase()) add(f.path, m[0]);
  }
  return issues;
}

export function contactCheck(files: DraftFile[], brief: ContactBrief): { status: "ok" | "fail"; detail: string; issues: string[] } {
  const issues = strayContacts(files, brief);
  return issues.length
    ? { status: "fail", detail: `${issues.length} contact address(es) are not ones you gave (${issues.slice(0, 3).join(", ")}). “Fix texts and phones with AI” binds them to your details.`, issues }
    : { status: "ok", detail: "Every phone, email, WhatsApp, map, social link and form is one you gave.", issues };
}
