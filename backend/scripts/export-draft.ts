// Run: npx tsx --env-file=.env.local scripts/export-draft.ts <draft id> <folder>   (writes a draft's files to a folder, to open it locally)
import { eq } from "drizzle-orm";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { db, schema } from "../src/db";
import type { VersionFile } from "../src/db/schema";
import { hydrateFiles } from "../src/lib/drafthistory";
const [id, out] = process.argv.slice(2);
(async () => {
  const [d] = await db.select().from(schema.siteDrafts).where(eq(schema.siteDrafts.id, id));
  if (!d || !out) { console.log("usage: <draft id> <folder>"); process.exit(1); }
  // pictures and fonts are kept apart in site_draft_blobs (the row only holds their hash): fill them in, or they are written as empty files
  const files = (await hydrateFiles(d.id, d.files as VersionFile[])) as { path: string; content: string; b64?: boolean }[];
  for (const f of files) {
    if (/^https?:/i.test(f.content) && !f.b64) continue;
    const p = join(out, f.path); mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, f.b64 ? Buffer.from(f.content, "base64") : f.content);
  }
  console.log(`${files.length} files written to ${out}`);
  process.exit(0);
})();
