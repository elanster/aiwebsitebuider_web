import { createHmac, timingSafeEqual } from "node:crypto";
import type { DraftFile } from "@/db/schema";

/* Form inbox: a website built in the CMS has no server of its own, so its contact and booking forms post to the CMS
   (/api/v1/forms/<key>), which keeps each message in `form_submissions` for the owner to read in the draft's Inbox.
   The key is the draft id signed with the server secret, so nobody can post into another site's inbox by guessing ids. */

/* Which secrets sign form keys. FORM_SIGNING_SECRET (optional) signs new keys, so the sign-in secret can be changed later without
   breaking forms already on live websites; keys signed with SESSION_SECRET keep working. Without any secret, a fixed
   development value is used on a developer's computer only: in production the form refuses instead of using a guessable key. */
export function formSecrets(env: Record<string, string | undefined> = process.env): string[] {
  const list = [env.FORM_SIGNING_SECRET, env.SESSION_SECRET].filter((s): s is string => !!s && s.length >= 16);
  if (list.length) return list;
  if (env.NODE_ENV === "production") throw new Error("SESSION_SECRET (or FORM_SIGNING_SECRET) must be set");
  return ["dev-secret-change-me"];
}
const sig = (id: string, secret: string) => createHmac("sha256", secret).update(`form:${id}`).digest("base64url").slice(0, 16);

export function formKey(draftId: string): string { return `${draftId}.${sig(draftId, formSecrets()[0])}`; }
/** The hidden mark a form gets in the editor's Preview (Test forms): its messages are kept marked as tests and send no emails.
    It is signed, so a visitor of the live website cannot add it to hide a message from the owner's alert. */
export function testMark(draftId: string): string { return sig(`test:${draftId}`, formSecrets()[0]); }
export function isTestMark(draftId: string, v: string): boolean {
  const a = Buffer.from(v);
  return !!v && formSecrets().some((s) => { const b = Buffer.from(sig(`test:${draftId}`, s)); return a.length === b.length && timingSafeEqual(a, b); });
}
export function readFormKey(key: string): string | null {
  const m = /^([A-Za-z0-9_-]{6,64})\.([A-Za-z0-9_-]{16})$/.exec(key); if (!m) return null;
  const a = Buffer.from(m[2]);
  return formSecrets().some((s) => { const b = Buffer.from(sig(m[1], s)); return a.length === b.length && timingSafeEqual(a, b); }) ? m[1] : null;
}

/** Would visitors of a live website be unable to reach this form address? True for a computer-local or private-network
    address (localhost, 127.x, 10.x, 192.168.x, 172.16-31.x, *.local, plain http). The publish check reports it. */
export function unreachableEndpoint(endpoint: string): boolean {
  let u: URL; try { u = new URL(endpoint); } catch { return true; }
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (u.protocol !== "https:") return true;
  return h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h === "::1" || h === "0.0.0.0"
    || /^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || !h.includes(".");
}

/** The address forms post to. CMS_PUBLIC_URL wins (the CMS's public address); else the address this request came in on. */
export function formEndpoint(draftId: string, origin: string): string {
  const base = (process.env.CMS_PUBLIC_URL || origin).replace(/\/+$/, "");
  return `${base}/api/v1/forms/${formKey(draftId)}`;
}

/* The small script a page with message forms gets: the form is sent in the background, so the visitor stays on the website and reads the answer
   under the button (FRM-14); it also says how long the page was open, so a bot that sends at once is caught (FRM-10). Without JavaScript the form still posts normally.
   It listens on the whole page before anything else does and stops the event there, so a site script that would also open an email app
   (mailto:) or send the form elsewhere does not run as well: the CMS inbox is where the message goes. */
const FORM_JS_MARK = "data-cms-forms";
export const FORM_SCRIPT = `<script ${FORM_JS_MARK} style="display:none">(function(){var t0=Date.now();
var OK={message:'Thank you! Your message was sent. We will get back to you soon.',subscribe:'Thank you! You are subscribed.',booking:'Thank you! Your request was received. We will confirm it soon.'};
var LOOK={wait:['#f4f4f5','#a1a1aa','#27272a'],ok:['#ecfdf3','#16a34a','#14532d'],err:['#fef2f2','#dc2626','#7f1d1d']};
function hid(f,n,v){var i=f.querySelector('input[name="'+n+'"]');if(!i){i=document.createElement('input');i.type='hidden';i.name=n;f.appendChild(i);}i.value=v;}
function say(f,kind,text){var m=f.querySelector('.cms-form-msg');if(!m){m=document.createElement('div');m.className='cms-form-msg';m.setAttribute('role','status');m.setAttribute('aria-live','polite');f.appendChild(m);}
var c=LOOK[kind];m.style.cssText='margin:12px 0 0;padding:10px 14px;border-radius:10px;font:500 15px/1.45 inherit;text-align:left;background:'+c[0]+';border:1px solid '+c[1]+';color:'+c[2];m.textContent=(kind==='ok'?'\u2713 ':kind==='err'?'! ':'')+text;}
document.addEventListener('submit',function(e){var f=e.target;if(!f||!f.matches||!f.matches('form[data-cms-inbox]')||!window.fetch||!window.FormData)return;
e.preventDefault();e.stopImmediatePropagation();if(f.checkValidity&&!f.checkValidity()){if(f.reportValidity)f.reportValidity();return;}hid(f,'_t',String(Date.now()-t0));
var b=f.querySelector('[type=submit],button:not([type])');if(b)b.disabled=true;say(f,'wait','Sending\u2026');
fetch(f.action,{method:'POST',body:new FormData(f),headers:{Accept:'application/json'}}).then(function(r){return r.json().catch(function(){return{ok:r.ok,message:''};});})
.then(function(j){if(j.ok){f.reset();var nx=f.querySelector('input[name="_next"]');if(nx&&nx.value&&nx.value!=='#'){location.href=nx.value;return;}say(f,'ok',OK[f.getAttribute('data-cms-kind')]||j.message||OK.message);}
else say(f,'err',j.message||'The message could not be sent. Please try again.');})
.catch(function(){say(f,'err','The message could not be sent. Please check your connection and try again.');}).then(function(){if(b)b.disabled=false;});},true);})();</script>`;
const pageOf = (path: string) => "/" + path.replace(/(^|\/)index\.html?$/i, "$1");
const HONEYPOT = `<input type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">`;
const attr = (tag: string, name: string) => new RegExp(`\\s${name}\\s*=\\s*("[^"]*"|'[^']*'|[^\\s>]+)`, "i").exec(tag)?.[1]?.replace(/^["']|["']$/g, "") ?? null;
const setAttr = (tag: string, name: string, value: string) => {
  const re = new RegExp(`\\s${name}\\s*=\\s*("[^"]*"|'[^']*'|[^\\s>]+)`, "i");
  const v = ` ${name}="${value.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`;
  return re.test(tag) ? tag.replace(re, v) : tag.replace(/^<form\b/i, `<form${v}`);
};
const dropAttr = (tag: string, name: string) => tag.replace(new RegExp(`\\s${name}\\s*=\\s*("[^"]*"|'[^']*'|[^\\s>]+)`, "i"), "");

/** Should this form go to the inbox? Forms that open an email, post nowhere ("#", empty) or to a page of the site itself.
    A search form (GET) and a form that already posts to an outside service (a booking or payment provider) are left alone. */
export function inboxForm(openTag: string, endpoint: string): boolean {
  const method = (attr(openTag, "method") ?? "get").toLowerCase();
  const action = (attr(openTag, "action") ?? "").trim();
  if (action === endpoint) return false;
  if (/^mailto:/i.test(action)) return true;
  if (/role\s*=\s*["']?search/i.test(openTag)) return false;
  if (/^https?:\/\//i.test(action) || /^\/\//.test(action)) return false;
  return method === "post" || action === "" || action === "#";
}

/** The note an "email app" form shows under its button. Once the form posts to the inbox it is no longer true, so it is replaced. */
export const MAILTO_NOTE = "Sending opens your email app with the message ready to send to us.";
const INBOX_NOTE = "We will get back to you soon.";

/** Does the form have anything a visitor fills in? A form holding only a button (a "Cart" button, a sort toggle) is not a message form. */
export function hasFillableField(formBody: string): boolean {
  if (/<(textarea|select)\b/i.test(formBody)) return true;
  for (const m of formBody.matchAll(/<input\b[^>]*>/gi)) {
    const type = (attr(m[0], "type") ?? "text").toLowerCase();
    if (!["submit", "button", "hidden", "reset", "image"].includes(type)) return true;
  }
  return false;
}

/** What a form is for, from its fields: a login, sign-up or password form ("account": never sent to the inbox, passwords must not be kept),
    a newsletter sign-up (an email field and nothing else to write), a booking request (a date or time), or a message. */
export type FormKind = "account" | "subscribe" | "booking" | "message";
export function formKind(formBody: string): FormKind {
  if (/<input\b[^>]*\btype\s*=\s*["']?password/i.test(formBody)) return "account";
  const inputs = [...formBody.matchAll(/<(input|textarea|select)\b[^>]*>/gi)].map((m) => m[0]).filter((t) => !/^<input\b/i.test(t) || !["submit", "button", "hidden", "reset", "image", "checkbox", "radio"].includes((attr(t, "type") ?? "text").toLowerCase()));
  if (inputs.some((t) => /^<input\b/i.test(t) && /^(date|time|datetime-local)$/i.test(attr(t, "type") ?? "")) || inputs.some((t) => /\bname\s*=\s*["']?[^"'\s>]*(date|time|appointment|booking)/i.test(t))) return "booking";
  const emailOnly = inputs.length > 0 && inputs.every((t) => /^<input\b/i.test(t) && ((attr(t, "type") ?? "").toLowerCase() === "email" || /\bname\s*=\s*["']?e-?mail/i.test(t) || inputs.length > 1 && /\bname\s*=\s*["']?(first[-_ ]?)?name/i.test(t)));
  return emailOnly && inputs.length <= 2 && !/<textarea\b/i.test(formBody) ? "subscribe" : "message";
}
const relLink = (from: string, to: string) => "../".repeat(from.split("/").length - 1) + to.replace(/(^|\/)index\.html?$/i, "$1") || "./";

/** Points the site's message forms at the CMS inbox. The email the form used to open is kept as data-mailto, for the owner to see. */
export function wireForms(files: DraftFile[], endpoint: string, opts: { thanks?: string; test?: string } = {}): { files: DraftFile[]; wired: number; accountForms: string[] } {
  let wired = 0; const accountForms: string[] = [];
  const thanks = opts.thanks && files.some((x) => x.path === opts.thanks) ? opts.thanks : "";
  const out = files.map((f) => {
    if (f.b64 || !/\.html?$/i.test(f.path) || !/<form\b/i.test(f.content)) return f;
    const before = wired;
    let content = f.content.replace(/<form\b[^>]*>/gi, (open, at: number) => {
      if (!inboxForm(open, endpoint)) return open;
      const close = f.content.indexOf("</form>", at);
      const body = f.content.slice(at + open.length, close < 0 ? undefined : close);
      if (!hasFillableField(body)) return open;
      const kind = formKind(body);
      if (kind === "account") { if (!accountForms.includes(f.path)) accountForms.push(f.path); return open; }
      const was = (attr(open, "action") ?? "").trim();
      let tag = setAttr(setAttr(open, "action", endpoint), "method", "post");
      if (!/\sdata-cms-inbox\b/i.test(tag)) tag = tag.replace(/^<form\b/i, `<form data-cms-inbox data-cms-kind="${kind}"`);
      tag = dropAttr(tag, "enctype");
      if (/^mailto:/i.test(was) && !/\sdata-mailto\s*=/i.test(tag)) tag = tag.replace(/^<form\b/i, `<form data-mailto="${was.replace(/^mailto:/i, "").split("?")[0].replace(/"/g, "")}"`);
      wired++;
      // the fields the form marks as required, so the server can refuse a message without them even when sent with no script (FRM-11)
      const req = /name\s*=\s*["']?_req\b/i.test(body) ? [] : [...new Set([...body.matchAll(/<(?:input|select|textarea)\b[^>]*>/gi)].map((m) => m[0]).filter((t) => /\srequired\b/i.test(t) && !/\stype\s*=\s*["']?(hidden|submit|button|file|image|reset)\b/i.test(t)).map((t) => (attr(t, "name") ?? "").trim()).filter((n) => n && !n.startsWith("_")))].slice(0, 30);
      const next = thanks && thanks !== f.path && !/name\s*=\s*["']?_next\b/i.test(body) ? `<input type="hidden" name="_next" value="${relLink(f.path, thanks).replace(/"/g, "")}">` : "";
      return tag + HONEYPOT + `<input type="hidden" name="_page" value="${pageOf(f.path).replace(/"/g, "")}"><input type="hidden" name="_kind" value="${kind}">` + next + (req.length ? `<input type="hidden" name="_req" value="${req.join(",").replace(/"/g, "")}">` : "") + (opts.test ? `<input type="hidden" name="_test" value="${opts.test.replace(/[^\w-]/g, "")}">` : "");   // the page the message came from (FRM-20) and what the form is for
    });
    if (wired > before) {
      content = content.split(MAILTO_NOTE).join(INBOX_NOTE);
      if (!content.includes(FORM_JS_MARK)) { const at = content.search(/<\/body>(?![\s\S]*<\/body>)/i); content = at >= 0 ? content.slice(0, at) + FORM_SCRIPT + "\n" + content.slice(at) : content + FORM_SCRIPT; }
    }
    return content === f.content ? f : { ...f, content };
  });
  return { files: out, wired, accountForms };
}

export type FormMeta = { page: string; ms: number | null; next: string; kind: FormKind; test: string; req: string[] };
/** Cleans what a visitor sent: at most 30 fields, names up to 60 characters, values up to 5,000; files and the honeypot are dropped.
    Spam: the hidden field filled in, sent within 2.5 seconds of opening the page, or a message full of links. */
export function cleanFields(entries: [string, unknown][]): { fields: Record<string, string>; spam: boolean; meta: FormMeta } {
  const fields: Record<string, string> = {}; let spam = false; const meta: FormMeta = { page: "", ms: null, next: "", kind: "message", test: "", req: [] };
  for (const [k, v] of entries) {
    if (typeof v !== "string") continue;
    if (k === "_gotcha") { if (v.trim()) spam = true; continue; }
    if (k === "_page") { if (/^\/[\w./-]{0,199}$/.test(v)) meta.page = v; continue; }
    if (k === "_t") { const n = Number(v); if (Number.isFinite(n) && n >= 0) meta.ms = n; continue; }
    if (k === "_req") { meta.req = v.split(",").map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 30); continue; }
    if (k === "_test") { meta.test = v.slice(0, 64); continue; }
    if (k === "_next") { meta.next = v.trim().slice(0, 500); continue; }
    if (k === "_kind") { if (v === "subscribe" || v === "booking") meta.kind = v; continue; }
    const name = k.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60); if (!name || name.startsWith("_")) continue;
    if (Object.keys(fields).length >= 30 && !(name in fields)) break;
    const val = v.replace(/\u0000/g, "").slice(0, 5000);
    fields[name] = name in fields ? `${fields[name]}, ${val}`.slice(0, 5000) : val;
  }
  if (meta.ms !== null && meta.ms < 2500) spam = true;
  const all = Object.values(fields).join("\n");
  if ((all.match(/https?:\/\//gi) ?? []).length > 4 || /\[url=|<a\s+href=/i.test(all)) spam = true;
  return { fields, spam, meta };
}

/** The visitor's email address, when the form asked for one. */
export const emailField = (fields: Record<string, string>) => Object.entries(fields).find(([k]) => /^(e-?mail|your[-_ ]?e-?mail|email[-_ ]?address)$/i.test(k.trim()))?.[1]?.trim() ?? "";
/** Where a plain (no JavaScript) post goes after sending: the form's _next page, only on the same website the visitor came from. */
export function nextPage(next: string, referer: string | null): string | null {
  if (!next || next === "#" || !referer) return null;
  try { const from = new URL(referer); const to = new URL(next, from); return /^https?:$/.test(to.protocol) && to.host === from.host ? to.href : null; } catch { return null; }
}

/** What the visitor reads after sending, by the kind of form. */
export const SENT_TEXT: Record<FormKind, string> = { message: "Thank you! Your message was sent. We will get back to you soon.", subscribe: "Thank you! You are subscribed.", booking: "Thank you! Your request was received. We will confirm it soon.", account: "" };
