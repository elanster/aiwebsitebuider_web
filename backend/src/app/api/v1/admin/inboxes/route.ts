import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { admin, json } from "@/lib/http";
import { emailReady } from "@/lib/email";

/** Every website inbox this person may read, with how many messages are unread.
    Super Admin: all published websites plus drafts that already have messages. Website Admin: the websites they manage. Editor: none. */
export const GET = admin(async (_req, _c, user) => {
  const D = schema.siteDrafts, W = schema.websites, F = schema.formSubmissions;
  let siteIds: string[] | null = null;   // null = no limit (Super Admin)
  if (user.role !== "SUPER_ADMIN") {
    if (user.role !== "WEBSITE_ADMIN") return json({ items: [], emailReady: emailReady() });
    const rows = await db.select({ id: schema.websiteUsers.websiteId }).from(schema.websiteUsers).where(eq(schema.websiteUsers.userId, user.id));
    siteIds = rows.map((r) => r.id);
    if (!siteIds.length) return json({ items: [], emailReady: emailReady() });
  }
  const counts = db.select({ draftId: F.draftId, total: sql<number>`count(*)::int`.as("total"), unread: sql<number>`count(*) filter (where ${F.readAt} is null)::int`.as("unread"), last: sql<Date>`max(${F.createdAt})`.as("last") })
    .from(F).groupBy(F.draftId).as("c");
  const scope = siteIds ? and(isNull(D.deletedAt), inArray(D.websiteId, siteIds)) : and(isNull(D.deletedAt), sql`(${D.websiteId} is not null or ${counts.total} > 0)`);
  const rows = await db.select({ id: D.id, name: D.name, websiteId: D.websiteId, site: W.name, domain: W.domain, total: sql<number>`coalesce(${counts.total}, 0)`, unread: sql<number>`coalesce(${counts.unread}, 0)`, last: counts.last })
    .from(D).leftJoin(counts, eq(counts.draftId, D.id)).leftJoin(W, and(eq(W.id, D.websiteId), isNull(W.deletedAt)))
    .where(siteIds ? and(scope, isNotNull(W.id)) : scope).orderBy(desc(sql`coalesce(${counts.last}, ${D.updatedAt})`)).limit(200);
  return json({ items: rows.map((r) => ({ ...r, name: r.site || r.name })), emailReady: emailReady() });
});
