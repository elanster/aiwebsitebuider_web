import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { cleanFields, emailField, isTestMark, nextPage, readFormKey, SENT_TEXT } from "@/lib/forminbox";
import { hit, ipOf } from "@/lib/ratelimit";
import { after } from "next/server";
import { autoReplyEmail, emailReady, formMessageEmail, sendEmail, validEmail } from "@/lib/email";
import { alertAddress, inboxDraft } from "@/lib/inboxaccess";

export const maxDuration = 30;   // room for the alert email after the answer is sent

/* Public: a visitor's message from a website built in the CMS. Kept in the draft's form inbox (form_submissions).
   A normal form post gets a short thank-you page with a link back; a fetch() with Accept: application/json gets JSON. */

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Accept" };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function reply(req: Request, ok: boolean, message: string, status: number, next?: string | null) {
  if ((req.headers.get("accept") ?? "").includes("application/json")) return Response.json({ ok, message }, { status, headers: CORS });
  // a plain post with a thank-you page on the same website goes there (the visitor never sees a CMS page)
  if (ok && next) return new Response(null, { status: 303, headers: { ...CORS, Location: next } });
  const back = req.headers.get("referer"); const link = back && /^https?:\/\//i.test(back) ? `<p><a href="${esc(back)}">Back to the website</a></p>` : "";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${ok ? "Message sent" : "Message not sent"}</title>
<style>body{font:16px/1.6 system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f6f4;color:#1c1c1c}main{max-width:460px;padding:32px 24px;text-align:center}h1{font-size:24px;margin:0 0 8px}a{color:inherit}</style></head>
<body><main><h1>${ok ? "Thank you" : "Sorry"}</h1><p>${esc(message)}</p>${link}</main></body></html>`;
  return new Response(html, { status, headers: { ...CORS, "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" } });
}

export function OPTIONS() { return new Response(null, { status: 204, headers: CORS }); }

export async function POST(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const draftId = readFormKey((await params).key);
  if (!draftId) return reply(req, false, "This form is not connected to an inbox.", 404);
  if (Number(req.headers.get("content-length") ?? 0) > 64_000) return reply(req, false, "The message is too long.", 413);
  // at most 10 messages per visitor per site in 10 minutes (the address is only used, hashed, as the counter's key and is not kept with the message)
  const who = createHash("sha256").update(ipOf(req)).digest("hex").slice(0, 24);
  if (await hit(`form:${draftId}:${who}`, 10, 10 * 60_000)) return reply(req, false, "Too many messages in a short time. Please try again later.", 429);
  let entries: [string, unknown][] = [];
  try {
    const type = req.headers.get("content-type") ?? "";
    if (type.includes("application/json")) { const j = await req.json(); if (j && typeof j === "object") entries = Object.entries(j as Record<string, unknown>).map(([k, v]) => [k, typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : null]); }
    else entries = [...(await req.formData()).entries()];
  } catch { return reply(req, false, "The message could not be read.", 400); }
  const { fields, spam, meta } = cleanFields(entries);
  if (spam) return reply(req, true, SENT_TEXT[meta.kind], 200);   // a bot filled the hidden field: answer as if sent, keep nothing
  if (!Object.values(fields).some((v) => v.trim())) return reply(req, false, "The form was empty.", 422);
  const missing = meta.req.filter((n) => !(fields[n] ?? "").trim());
  if (missing.length) return reply(req, false, `Please fill in: ${missing.map((n) => n.replace(/[_-]+/g, " ")).join(", ")}.`, 422);
  const visitor = emailField(fields);
  if (visitor && !validEmail(visitor)) return reply(req, false, "Please check the email address: it does not look complete.", 422);
  const [draft] = await db.select({ id: schema.siteDrafts.id, deletedAt: schema.siteDrafts.deletedAt }).from(schema.siteDrafts).where(eq(schema.siteDrafts.id, draftId));
  if (!draft) return reply(req, false, "This form is not connected to an inbox.", 404);
  // a deleted site's inbox can no longer be opened, so say so instead of keeping messages nobody will read
  if (draft.deletedAt) return reply(req, false, "This form is no longer taking messages. Please contact the business another way.", 410);
  let page = meta.page; if (!page) try { const r = req.headers.get("referer"); if (r) page = new URL(r).pathname.slice(0, 200); } catch { /* no page */ }
  // sent from the editor's Preview with Test forms on: kept, marked as a test, and no email goes out (FRM-06)
  const test = isTestMark(draftId, meta.test);
  if (test) { await db.insert(schema.formSubmissions).values({ draftId, page: `${page || "/"} (test)`, fields }); return reply(req, true, SENT_TEXT[meta.kind], 200); }
  const [saved] = await db.insert(schema.formSubmissions).values({ draftId, page, fields }).returning({ id: schema.formSubmissions.id });
  // tell the owner by email after answering the visitor (a slow or failing email service never delays or loses the message: it is already saved)
  after(async () => {
    try {
      const d = await inboxDraft(draftId); const to = d ? alertAddress(d) : "";
      if (!d || !to || !emailReady()) return;
      const r = await sendEmail({ to, ...formMessageEmail(d.name, page, fields) });
      if (!r.sent) console.error("form alert email not sent", saved?.id, r.reason);
    } catch (e) { console.error("form alert email failed", e); }
    // the visitor's thank-you email, when the owner switched it on: at most one a day per address and 50 a day per website, so bots cannot use it to send mail
    try {
      const d = await inboxDraft(draftId);
      if (!d?.autoReplyOn || !visitor || !emailReady()) return;
      const addr = createHash("sha256").update(visitor.toLowerCase()).digest("hex").slice(0, 24);
      if (await hit(`autoreply:${draftId}`, 50, 86_400_000) || await hit(`autoreply:${draftId}:${addr}`, 1, 86_400_000)) return;
      const r = await sendEmail({ to: visitor, ...autoReplyEmail(d.name, d.autoReplyText, alertAddress(d)) });
      if (!r.sent) console.error("auto-reply not sent", saved?.id, r.reason);
    } catch (e) { console.error("auto-reply failed", e); }
  });
  return reply(req, true, SENT_TEXT[meta.kind], 200, nextPage(meta.next, req.headers.get("referer")));
}
