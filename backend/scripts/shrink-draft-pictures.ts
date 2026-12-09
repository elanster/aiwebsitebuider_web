/* Makes the pictures inside draft websites smaller, keeping every draft. Safe by default: without --go it only REPORTS.
   Each picture keeps its file name and its kind (a .jpg stays a JPEG, a .png stays a PNG), so pages, preview, publishing and
   History work as before. It is only made smaller: at most 2000 px wide or tall, saved again at good web quality, camera/GPS details
   dropped. A picture is only replaced when the new file is at least 10% smaller. GIF, SVG, icons and fonts are left alone.

   npm run drafts:shrink-pictures                    report only, changes nothing
   npm run drafts:shrink-pictures -- --go            makes the change, one draft at a time (take a Supabase backup first)
   add --draft <id> to do one draft, --skip <id> to leave one out
   Drafts changed in the last 10 minutes are skipped (someone may be working on them); run it again later for those.

   How the pictures are stored (lib/drafthistory.ts): once per draft in site_draft_blobs, keyed by a hash of the content; the draft row
   and its History versions keep only {hash} references. A smaller picture gets a new hash, so per draft (in one transaction, with the
   draft row locked so a save waits): new blobs are added, every reference in the row and the versions is switched, the old blobs removed.
   Older rows that still carry pictures inside the row are made smaller in place. */
import { createHash } from "node:crypto";
import sharp from "sharp";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { VersionFile } from "@/db/schema";

const GO = process.argv.includes("--go");
const argOf = (k: string) => process.argv.flatMap((a, i, all) => (a === k && all[i + 1] ? [all[i + 1]] : []));
const only = new Set(argOf("--draft")), skip = new Set(argOf("--skip"));
const MAX_SIDE = 2000, MIN_BYTES = 80_000, MIN_GAIN = 0.1, BUSY_MS = 10 * 60_000;
const sha = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 40);   // the same key drafthistory.ts uses
const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;
const rowsOf = <T>(r: unknown) => (r as { rows: T[] }).rows;

/** The smaller copy of one picture (base64 in, base64 out), or null to keep it as it is. */
async function smaller(b64: string): Promise<string | null> {
  const buf = Buffer.from(b64, "base64");
  if (buf.length < MIN_BYTES) return null;
  let fmt: string | undefined;
  try { fmt = (await sharp(buf).metadata()).format; } catch { return null; }   // a font or something else: not a picture
  if (fmt !== "jpeg" && fmt !== "png" && fmt !== "webp") return null;
  const img = sharp(buf, { failOn: "none" }).rotate().resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true });
  const out = await (fmt === "jpeg" ? img.jpeg({ quality: 80, mozjpeg: true }) : fmt === "png" ? img.png({ compressionLevel: 9, effort: 8 }) : img.webp({ quality: 80, effort: 4 })).toBuffer();
  return out.length <= buf.length * (1 - MIN_GAIN) ? out.toString("base64") : null;
}

type Draft = { id: string; name: string; deleted: boolean; updated: Date };

(async () => {
  console.log(GO ? "MAKING draft pictures smaller.\n" : "REPORT ONLY (nothing is changed). Add --go to make the change.\n");
  const drafts = rowsOf<Draft>(await db.execute(sql`select id, name, deleted_at is not null as deleted, updated_at as updated from site_drafts order by id`))
    .filter((d) => (!only.size || only.has(d.id)) && !skip.has(d.id));
  let before = 0, after = 0, pics = 0, busy = 0;

  for (const d of drafts) {
    if (GO && Date.now() - new Date(d.updated).getTime() < BUSY_MS) { busy++; console.log(`skipped ${d.name}: changed in the last 10 minutes`); continue; }
    try {
      let b = 0, a = 0, n = 0;
      await db.transaction(async (tx) => {
        if (GO) await tx.execute(sql`select id from site_drafts where id = ${d.id} for update`);   // a save of this draft waits until we are done
        // 1. pictures in the blobs table (one at a time: they are big)
        const hashes = rowsOf<{ hash: string }>(await tx.execute(sql`select hash from site_draft_blobs where draft_id = ${d.id}`)).map((r) => r.hash);
        const swap = new Map<string, string>();
        for (const h of hashes) {
          const [r] = rowsOf<{ content: string }>(await tx.execute(sql`select content from site_draft_blobs where draft_id = ${d.id} and hash = ${h}`));
          const s = await smaller(r.content).catch(() => null);
          if (!s) continue;
          const nh = sha(s); b += r.content.length; a += s.length; n++;
          if (GO) { await tx.execute(sql`insert into site_draft_blobs (draft_id, hash, content) values (${d.id}, ${nh}, ${s}) on conflict do nothing`); swap.set(h, nh); }
        }
        // 2. the draft row: switch references, and make pictures still kept inside the row smaller
        const [row] = rowsOf<{ files: VersionFile[] }>(await tx.execute(sql`select files from site_drafts where id = ${d.id}`));
        let changed = false;
        const files: VersionFile[] = [];
        for (const f of row.files) {
          if (f.hash && swap.has(f.hash)) { files.push({ ...f, hash: swap.get(f.hash)! }); changed = true; continue; }
          if (f.b64 && !f.hash && f.content) {
            const s = await smaller(f.content).catch(() => null);
            if (s) { b += f.content.length; a += s.length; n++; files.push({ ...f, content: s }); changed = true; continue; }
          }
          files.push(f);
        }
        if (GO && changed) await tx.execute(sql`update site_drafts set files = ${JSON.stringify(files)}::jsonb where id = ${d.id}`);   // "last changed" stays as it was
        // 3. History versions: switch references
        if (GO && swap.size) {
          for (const v of rowsOf<{ id: string; files: VersionFile[] }>(await tx.execute(sql`select id, files from site_draft_versions where draft_id = ${d.id}`))) {
            if (!v.files.some((f) => f.hash && swap.has(f.hash))) continue;
            const nf = v.files.map((f) => (f.hash && swap.has(f.hash) ? { ...f, hash: swap.get(f.hash)! } : f));
            await tx.execute(sql`update site_draft_versions set files = ${JSON.stringify(nf)}::jsonb where id = ${v.id}`);
          }
          // 4. the old, larger copies are no longer used
          for (const old of swap.keys()) await tx.execute(sql`delete from site_draft_blobs where draft_id = ${d.id} and hash = ${old}`);
        }
      });
      before += b; after += a; pics += n;
      if (n) console.log(`${GO ? "done   " : "can do "} ${d.name}${d.deleted ? " (deleted)" : ""}: ${n} pictures, ${mb(b)} -> ${mb(a)}`);
    } catch (e) {
      const c = (e as { cause?: { message?: string } }).cause;
      console.log(`FAILED ${d.name}: ${(c?.message ?? (e as Error).message).slice(0, 200)} (nothing changed in this draft)`);
    }
  }
  console.log(`\n${pics} pictures in ${drafts.length} drafts: ${mb(before)} -> ${mb(after)}, ${GO ? "saved" : "would save"} ${mb(before - after)}.${busy ? ` ${busy} drafts skipped (in use); run again later.` : ""}`);
  if (GO) console.log("Run  npm run db:free-space -- --apply --vacuum-full  at a quiet time to make the database itself smaller.");
  setTimeout(() => process.exit(0), 300);
})();
