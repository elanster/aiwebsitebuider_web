/* Keeps deleted drafts as ZIP files on this computer, so they no longer need space in the database. Safe by default.

   npm run drafts:archive                    writes a ZIP for every deleted draft into backend/archive/drafts/, deletes NOTHING
   npm run drafts:archive -- --delete        also removes from the database each draft whose ZIP was written and read back correctly

   Each ZIP holds the website's files (pages, styles, scripts, pictures, fonts) as they were when the draft was deleted, plus
   _draft.json (name, kind, how it was made, dates). Open index.html from the ZIP to see the site, or upload the files anywhere.
   Not kept: the draft's History (undo steps).
   Left alone, always: drafts that are not deleted, and deleted drafts that still have form messages (those messages stay in the CMS).
   The CMS also removes deleted drafts by itself 30 days after they were deleted (lib/purge.ts); this does it now, with a copy kept. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { DraftFile, VersionFile } from "@/db/schema";
import { hydrateFiles } from "@/lib/drafthistory";
import { zip } from "@/lib/zip";

const DELETE = process.argv.includes("--delete");
const DIR = join(process.cwd(), "archive", "drafts");
const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;
type Row = { id: string; name: string; kind: string; source: unknown; website_id: string | null; created_at: Date; deleted_at: Date; files: VersionFile[] };

/** Reads the ZIP back and checks it lists every file with the right size (the writer stores files uncompressed). */
function zipOk(path: string, files: { path: string; content: Buffer }[]): boolean {
  const z = readFileSync(path); let at = 0, n = 0;
  while (at + 30 <= z.length && z.readUInt32LE(at) === 0x04034b50) {
    const size = z.readUInt32LE(at + 18), nameLen = z.readUInt16LE(at + 26), extra = z.readUInt16LE(at + 28);
    const name = z.subarray(at + 30, at + 30 + nameLen).toString("utf8"), want = files[n];
    if (!want || want.path !== name || want.content.length !== size) return false;
    at += 30 + nameLen + extra + size; n++;
  }
  return n === files.length;
}

(async () => {
  mkdirSync(DIR, { recursive: true });
  const rows = (await db.execute(sql`SELECT d.id, d.name, d.kind, d.source, d.website_id, d.created_at, d.deleted_at, d.files FROM site_drafts d
    WHERE d.deleted_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM form_submissions f WHERE f.draft_id = d.id) ORDER BY d.deleted_at`) as unknown as { rows: Row[] }).rows;
  console.log(`${rows.length} deleted drafts without form messages. ${DELETE ? "Writing ZIPs, then removing each one from the database." : "Writing ZIPs only (nothing is deleted)."}\n`);
  let written = 0, removed = 0, bytes = 0;
  for (const r of rows) {
    const files = (await hydrateFiles(r.id, r.files)) as DraftFile[];
    const out = files.filter((f) => !/(^|\/)\.\.(\/|$)/.test(f.path) && !f.path.startsWith("/") && f.path !== "_draft.json")
      .map((f) => ({ path: f.path, content: f.b64 ? Buffer.from(f.content, "base64") : Buffer.from(f.content, "utf8") }));
    const missing = files.filter((f) => f.b64 && !f.content).length;
    out.push({ path: "_draft.json", content: Buffer.from(JSON.stringify({ id: r.id, name: r.name, kind: r.kind, source: r.source, websiteId: r.website_id,
      createdAt: r.created_at, deletedAt: r.deleted_at, archivedAt: new Date(), missingPictures: missing }, null, 2)) });
    const safe = r.name.normalize("NFKD").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 50) || "draft";
    const path = join(DIR, `${new Date(r.deleted_at).toISOString().slice(0, 10)}-${safe}-${r.id.slice(0, 8)}.zip`);
    const body = zip(out); writeFileSync(path, body); bytes += body.length;
    const ok = zipOk(path, out); if (ok) written++;
    let note = ok ? "ZIP checked" : "ZIP CHECK FAILED, kept in the database";
    if (missing) note += `, ${missing} picture(s) were already missing`;
    if (DELETE && ok) {
      const del = await db.execute(sql`DELETE FROM site_drafts d WHERE d.id = ${r.id} AND d.deleted_at IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM form_submissions f WHERE f.draft_id = d.id) RETURNING d.id`);
      if ((del as unknown as { rows: unknown[] }).rows.length) { removed++; note += ", removed from the database"; }
    }
    console.log(`  ${r.name.slice(0, 40).padEnd(40)} ${mb(body.length).padStart(8)}  ${note}`);
  }
  console.log(`\n${written} of ${rows.length} ZIPs written and checked (${mb(bytes)}) in ${DIR}`);
  console.log(DELETE ? `${removed} drafts removed from the database. Run "npm run db:free-space -- --vacuum-full" to give the space back.`
    : `Nothing was deleted. Keep the ZIPs safe (copy them to another drive), then run with -- --delete to free the database.`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
