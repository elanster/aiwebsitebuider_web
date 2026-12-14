// Run: npx tsx --env-file=.env.local scripts/draft-brief.ts <draft id> <folder>   (writes the brief a draft was built from, as brief.json, and an empty existing.txt)
import { eq } from "drizzle-orm";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { db, schema } from "../src/db";
const [id, dir] = process.argv.slice(2);
(async () => {
  const [d] = await db.select().from(schema.siteDrafts).where(eq(schema.siteDrafts.id, id));
  const s = d?.source as { brief?: unknown } | undefined;
  writeFileSync(join(dir, "brief.json"), JSON.stringify(s?.brief ?? {}, null, 1)); writeFileSync(join(dir, "existing.txt"), "");
  console.log("written"); process.exit(0);
})();
