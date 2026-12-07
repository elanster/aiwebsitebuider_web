import { desc, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { admin, json } from "@/lib/http";
import { matchTaste } from "@/lib/tastematch";

/** The references the latest drafts were built from, newest first, so the next build of the same kind picks another one that fits as well. */
async function recentReferences(): Promise<string[]> {
  try {
    const rows = await db.select({ source: schema.siteDrafts.source }).from(schema.siteDrafts).where(isNull(schema.siteDrafts.deletedAt)).orderBy(desc(schema.siteDrafts.createdAt)).limit(40);
    return rows.map((r) => (r.source as { reference?: { slug?: unknown } } | null)?.reference?.slug).filter((s): s is string => typeof s === "string");
  } catch { return []; }   // no history: the ranking still varies at random among equally good references
}

/** Design taste discovery: the customer's visual answers in, the best real references of the library out, each with the reasons it matches (lib/tastematch.ts). No AI call.
    Among references that fit almost equally well, the one recent drafts used least comes first, so two church sites do not get the same design. */
export const POST = admin(async (req) => json(matchTaste(await req.json().catch(() => ({})), undefined, 5, undefined, { recent: await recentReferences(), random: Math.random })), { superOnly: true });
