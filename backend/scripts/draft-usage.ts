// Run: npx tsx --env-file=.env.local scripts/draft-usage.ts <draft id>   (the AI usage notes a build saved: tokens, requests, cost)
import { eq } from "drizzle-orm";
import { db, schema } from "../src/db";
const [id] = process.argv.slice(2);
(async () => {
  const [d] = await db.select().from(schema.siteDrafts).where(eq(schema.siteDrafts.id, id));
  const txt = JSON.stringify(d?.source ?? {});
  for (const m of txt.matchAll(/[^"\\]{0,80}(tokens|AI used|cost|\$\d)[^"\\]{0,160}/gi)) console.log(m[0]);
  process.exit(0);
})();
