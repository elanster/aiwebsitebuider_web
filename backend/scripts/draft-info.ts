// Run: npx tsx --env-file=.env.local scripts/draft-info.ts <draft id>   (when a draft was made, its pages and its build notes)
import { eq } from "drizzle-orm";
import { db, schema } from "../src/db";
const [id] = process.argv.slice(2);
(async () => {
  const [d] = await db.select().from(schema.siteDrafts).where(eq(schema.siteDrafts.id, id));
  if (!d) { console.log("no such draft"); process.exit(0); }
  const s = d.source as Record<string, unknown>; const brief = s.brief as { pages?: unknown[]; name?: string } | undefined;
  console.log("created", d.createdAt, "| updated", d.updatedAt);
  console.log("pages in brief:", JSON.stringify(brief?.pages)?.slice(0, 600));
  console.log("files:", (d.files as { path: string }[]).map((f) => f.path).filter((p) => p.endsWith(".html")).join(", "));
  console.log("source keys:", Object.keys(s).join(", "));
  process.exit(0);
})();
