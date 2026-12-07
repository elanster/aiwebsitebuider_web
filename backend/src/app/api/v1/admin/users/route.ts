import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { accessibleWebsiteIds } from "@/lib/auth";
import { admin, json } from "@/lib/http";

/** People who can be chosen as an article author: everyone for a Super Admin; otherwise only the people who work on the
    same websites as the person asking (so one customer never sees another customer's staff). */
export const GET = admin(async (_req, _c, user) => {
  const active = and(eq(schema.users.active, true), isNull(schema.users.deletedAt));
  if (user.role === "SUPER_ADMIN") {
    return json(await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(active).orderBy(asc(schema.users.name)));
  }
  const ids = await accessibleWebsiteIds(user);
  if (ids === "all" || !ids.length) return json([{ id: user.id, name: user.name }]);
  const rows = await db.selectDistinct({ id: schema.users.id, name: schema.users.name }).from(schema.users)
    .innerJoin(schema.websiteUsers, eq(schema.websiteUsers.userId, schema.users.id))
    .where(and(active, inArray(schema.websiteUsers.websiteId, ids))).orderBy(asc(schema.users.name));
  return json(rows);
});
