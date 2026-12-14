// Run: npx tsx --env-file=.env.local scripts/draft-source.ts <draft id>   (a draft's saved source: how it was made)
import { eq } from "drizzle-orm";
import { db, schema } from "../src/db";
const [id] = process.argv.slice(2);
(async () => {
  const [d] = await db.select().from(schema.siteDrafts).where(eq(schema.siteDrafts.id, id));
  const s = (d?.source ?? {}) as Record<string, unknown>;
  for (const [k, v] of Object.entries(s)) console.log(`${k}: ${JSON.stringify(v).slice(0, 6000)}`);
  const files = (d?.files ?? []) as { path: string; content: string }[];
  console.log("files:", files.map((f) => `${f.path} ${f.content.length}`).join(", "));
  const idx = files.find((f) => f.path === "index.html")?.content ?? "";
  console.log("index head:", idx.slice(0, 900).replace(/\s+/g, " "));
  process.exit(0);
})();
