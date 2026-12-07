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

/** Points the site's message forms at the CMS inbox. The email the form used to open is kept as data-mailto, for the owner to see. */
export function wireForms(files: DraftFile[], endpoint: string): { files: DraftFile[]; wired: number } {
  let wired = 0;
  const out = files.map((f) => {
    if (f.b64 || !/\.html?$/i.test(f.path) || !/<form\b/i.test(f.content)) return f;
    const before = wired;
    let content = f.content.replace(/<form\b[^>]*>/gi, (open, at: number) => {
      if (!inboxForm(open, endpoint)) return open;
      const close = f.content.indexOf("</form>", at);
      if (!hasFillableField(f.content.slice(at + open.length, close < 0 ? undefined : close))) return open;
      const was = (attr(open, "action") ?? "").trim();
      let tag = setAttr(setAttr(open, "action", endpoint), "method", "post");
      tag = dropAttr(tag, "enctype");
      if (/^mailto:/i.test(was) && !/\sdata-mailto\s*=/i.test(tag)) tag = tag.replace(/^<form\b/i, `<form data-mailto="${was.replace(/^mailto:/i, "").split("?")[0].replace(/"/g, "")}"`);
      wired++;
      return tag + HONEYPOT;
    });
    if (wired > before) content = content.split(MAILTO_NOTE).join(INBOX_NOTE);
    return content === f.content ? f : { ...f, content };
  });
  return { files: out, wired };
}

/** Cleans what a visitor sent: at most 30 fields, names up to 60 characters, values up to 5,000; files and the honeypot are dropped. */
export function cleanFields(entries: [string, unknown][]): { fields: Record<string, string>; spam: boolean } {
  const fields: Record<string, string> = {}; let spam = false;
  for (const [k, v] of entries) {
    if (typeof v !== "string") continue;
    if (k === "_gotcha") { if (v.trim()) spam = true; continue; }
    const name = k.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60); if (!name || name.startsWith("_")) continue;
    if (Object.keys(fields).length >= 30 && !(name in fields)) break;
    const val = v.replace(/\u0000/g, "").slice(0, 5000);
    fields[name] = name in fields ? `${fields[name]}, ${val}`.slice(0, 5000) : val;
  }
  return { fields, spam };
}
