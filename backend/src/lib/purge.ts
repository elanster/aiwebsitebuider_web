import { sql } from "drizzle-orm";
import { db } from "@/db";

/** Deleting a draft only hides it, so it can be brought back for a while. After KEEP_DAYS it is removed for good, with its History and
 *  pictures (they go with it: site_draft_versions and site_draft_blobs cascade). A draft that still has form messages is always kept:
 *  removing it would remove the messages visitors sent (form_submissions cascade too).
 *  Runs from the timed tick, and at most every few hours from the drafts list, so it happens even where the tick is not set up. */
export const KEEP_DAYS = 30;
const EVERY_MS = 6 * 3600_000;
let last = 0;

export async function purgeDeletedDrafts(): Promise<number> {
  const r = await db.execute(sql`DELETE FROM site_drafts d
    WHERE d.deleted_at < now() - make_interval(days => ${KEEP_DAYS})
      AND NOT EXISTS (SELECT 1 FROM form_submissions f WHERE f.draft_id = d.id)
    RETURNING d.id`);
  const n = (r as unknown as { rows: unknown[] }).rows.length;
  if (n) console.log(`[purge] removed ${n} drafts deleted more than ${KEEP_DAYS} days ago`);
  return n;
}

/** The same, but at most once every 6 hours per server; never throws (a page must not fail because of the clean-up). */
export function purgeDeletedDraftsSometimes(): void {
  if (Date.now() - last < EVERY_MS) return;
  last = Date.now();
  purgeDeletedDrafts().catch((e) => console.error("[purge] failed:", (e as Error).message));
}
