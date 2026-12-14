// Run: npx tsx --env-file=.env.local scripts/build-times.ts   (the last AI builds: when, how many steps, how long, how they ended)
import { desc } from "drizzle-orm";
import { db, schema } from "../src/db";
(async () => {
  const rows = await db.select({ id: schema.siteDrafts.id, created: schema.siteDrafts.createdAt, source: schema.siteDrafts.source }).from(schema.siteDrafts).orderBy(desc(schema.siteDrafts.createdAt)).limit(25);
  for (const r of rows) {
    const c = (r.source as Record<string, unknown>).claude as Record<string, unknown> | undefined; if (!c) continue;
    const pick = Object.fromEntries(Object.entries(c).filter(([, v]) => typeof v !== "object" || v === null).map(([k, v]) => [k, typeof v === "string" ? v.slice(0, 60) : v]));
    console.log(r.id, r.created.toISOString().slice(0, 16), JSON.stringify(pick).slice(0, 400));
  }
  process.exit(0);
})();
