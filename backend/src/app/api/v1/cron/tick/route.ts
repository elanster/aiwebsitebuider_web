import { timingSafeEqual } from "node:crypto";
import { and, eq, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { gitScheduledDue } from "@/lib/gitpublish";
import { purgeDeletedDrafts } from "@/lib/purge";

/* The timed tick: work that must happen on time even when nobody has the CMS open.
   Today: articles whose scheduled time has passed are written to Git-published websites, and websites whose last
   Git write failed are tried again (at most every 10 minutes).

   Call it every few minutes with the header  Authorization: Bearer <CRON_SECRET>.
   - Vercel Cron sends that header itself when CRON_SECRET is set in the project's environment variables.
     Note: on Vercel's Hobby plan a cron job may run at most once a day; every few minutes needs a paid plan.
   - Any outside scheduler (GitHub Actions, cron-job.org, a server's crontab) can call it the same way.
   Without CRON_SECRET set, the tick is switched off and says so (it never runs unprotected). */

export const maxDuration = 300;   // the Git writes run after the answer is sent and need this long to finish

function allowed(req: Request): boolean {
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 16) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? ""), want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function GET(req: Request) {
  if (!(process.env.CRON_SECRET ?? "")) return Response.json({ ok: false, error: "The tick is off: set CRON_SECRET (16+ characters) on the server." }, { status: 503 });
  if (!allowed(req)) return Response.json({ ok: false, error: "Not allowed" }, { status: 401 });
  try {
    const scheduledSites = await gitScheduledDue({ limit: 50, retryFailed: true });
    // After they are written: scheduled articles whose time has passed are now plainly Published (JOB-03), so lists and filters agree.
    const B = schema.blogs;
    const published = await db.update(B).set({ status: "PUBLISHED", publishedAt: sql`coalesce(${B.publishedAt}, ${B.scheduledAt})` })
      .where(and(eq(B.status, "SCHEDULED"), lte(B.scheduledAt, new Date()), isNull(B.deletedAt))).returning({ id: B.id });
    const purgedDrafts = await purgeDeletedDrafts().catch((e) => { console.error("draft purge failed", e); return 0; });
    return Response.json({ ok: true, scheduledSites, published: published.length, purgedDrafts, at: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("cron tick failed", e);
    return Response.json({ ok: false, error: "The tick could not finish; it will try again next time." }, { status: 500 });
  }
}
