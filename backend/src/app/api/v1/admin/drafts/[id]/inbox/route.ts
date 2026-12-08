import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { loadDraft } from "@/lib/draftcache";
import { htmlPages, readMeta } from "@/lib/pagemanager";
import type { DraftFile } from "@/db/schema";
import { z } from "zod";
import { db, schema } from "@/db";
import { admin, fail, json } from "@/lib/http";
import { formEndpoint } from "@/lib/forminbox";
import { forgetDraft } from "@/lib/draftcache";
import { emailReady, validEmail } from "@/lib/email";
import { alertAddress, canOpenInbox, inboxDraft } from "@/lib/inboxaccess";
import type { SessionUser } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

/** The draft, when this person may read its messages (Super Admin, or a Website Admin of the website it was published as). */
async function open(id: string, user: SessionUser) {
  const d = await inboxDraft(id);
  if (!d) return { err: fail("Not found", 404) };
  if (!(await canOpenInbox(user, d))) return { err: fail("Only a Website Admin of this website can read its messages.", 403) };
  return { d };
}

/** The pages a visitor can be sent to after a form (a thank-you page). */
async function pageList(id: string): Promise<{ path: string; title: string }[]> {
  const d = await loadDraft(id); if (!d) return [];
  return htmlPages(d.files as DraftFile[]).filter((f) => !/(^|\/)(404|500)\.html?$/i.test(f.path)).map((f) => ({ path: f.path, title: readMeta(f.content).title.split(" | ")[0] || f.path }));
}

/** The messages visitors sent through this website's forms, newest first; the address its forms post to; where alerts go. */
export const GET = admin<Ctx>(async (req, c, user) => {
  const r = await open((await c.params).id, user); if (r.err) return r.err; const d = r.d;
  const items = await db.select().from(schema.formSubmissions).where(eq(schema.formSubmissions.draftId, d.id)).orderBy(desc(schema.formSubmissions.createdAt)).limit(500);
  return json({
    name: d.name, endpoint: formEndpoint(d.id, new URL(req.url).origin), unread: items.filter((i) => !i.readAt).length, items,
    published: !!d.websiteId, notifyEmail: d.notifyEmail, alertTo: alertAddress(d), emailReady: emailReady(), canManageSite: user.role === "SUPER_ADMIN", autoReply: { on: d.autoReplyOn, text: d.autoReplyText }, formThanks: d.formThanks, pages: await pageList(d.id),
  });
});

const patch = z.object({ ids: z.array(z.string().max(64)).min(1).max(500), read: z.boolean() });
/** Mark messages read or unread. */
export const PATCH = admin<Ctx>(async (req, c, user) => {
  const r = await open((await c.params).id, user); if (r.err) return r.err;
  const b = patch.parse(await req.json());
  await db.update(schema.formSubmissions).set({ readAt: b.read ? new Date() : null }).where(and(eq(schema.formSubmissions.draftId, r.d.id), inArray(schema.formSubmissions.id, b.ids)));
  return json({ ok: true });
});

const put = z.object({ notifyEmail: z.string().trim().max(254), autoReply: z.object({ on: z.boolean(), text: z.string().trim().max(2000) }).optional(), formThanks: z.string().max(200).optional() });
/** Where new-message emails go. Empty = the email given when the website was created. */
export const PUT = admin<Ctx>(async (req, c, user) => {
  const r = await open((await c.params).id, user); if (r.err) return r.err;
  const b = put.parse(await req.json());
  if (b.notifyEmail && !validEmail(b.notifyEmail)) return fail("That does not look like an email address.", 422);
  // only this one setting changes; the rest of the draft's settings stay exactly as they are
  await db.update(schema.siteDrafts).set({ source: sql`jsonb_set(coalesce(${schema.siteDrafts.source}, '{}'::jsonb), '{notifyEmail}', to_jsonb(${b.notifyEmail}::text))` }).where(eq(schema.siteDrafts.id, r.d.id));
  if (b.formThanks !== undefined) {
    if (b.formThanks && !(await pageList(r.d.id)).some((p) => p.path === b.formThanks)) return fail("Choose one of the website’s pages.", 422);
    await db.update(schema.siteDrafts).set({ source: sql`jsonb_set(coalesce(${schema.siteDrafts.source}, '{}'::jsonb), '{formThanks}', to_jsonb(${b.formThanks}::text))` }).where(eq(schema.siteDrafts.id, r.d.id));
  }
  if (b.autoReply) await db.update(schema.siteDrafts).set({ source: sql`jsonb_set(coalesce(${schema.siteDrafts.source}, '{}'::jsonb), '{autoReply}', ${JSON.stringify(b.autoReply)}::jsonb)` }).where(eq(schema.siteDrafts.id, r.d.id));
  forgetDraft(r.d.id);
  return json({ ok: true, notifyEmail: b.notifyEmail, alertTo: alertAddress({ ...r.d, notifyEmail: b.notifyEmail }), autoReply: b.autoReply ?? { on: r.d.autoReplyOn, text: r.d.autoReplyText } });
});

const del = z.object({ ids: z.array(z.string().max(64)).min(1).max(500) });
/** Delete messages (they cannot be brought back). */
export const DELETE = admin<Ctx>(async (req, c, user) => {
  const r = await open((await c.params).id, user); if (r.err) return r.err;
  const b = del.parse(await req.json());
  await db.delete(schema.formSubmissions).where(and(eq(schema.formSubmissions.draftId, r.d.id), inArray(schema.formSubmissions.id, b.ids)));
  return json({ ok: true });
});
