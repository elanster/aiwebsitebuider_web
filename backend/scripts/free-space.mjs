// Frees database space taken by pictures. Safe by default: without --apply it only REPORTS what it would save.
//   npm run db:free-space                 report only, changes nothing
//   npm run db:free-space -- --apply      makes the changes (take a backup in Supabase first: they cannot be undone)
//   add --days=7 to include things deleted 7+ days ago (default 30; --days=0 = everything already deleted)
//   add --vacuum-full to also hand the space back to Supabase (locks the media and draft tables for a few minutes)
//
// What it does:
//  1. Library pictures still in use: saved again smaller (at most 2000 px, WebP, camera/GPS details removed), the same way new
//     uploads are now saved (src/lib/shrinkimage.ts). GIFs are left alone; a picture is only replaced when the new file is smaller.
//  2. Pictures deleted from the library 30+ days ago: the file is emptied, ONLY when no article, page, section, saved version or
//     draft still mentions it (Git publishing may still need a deleted picture that a live article uses).
//  3. Drafts deleted 30+ days ago: removed with their history, ONLY when they have no form messages (those would go with them).
import pg from "pg";
import sharp from "sharp";

const APPLY = process.argv.includes("--apply"), VACUUM_FULL = process.argv.includes("--vacuum-full");
const dayArg = process.argv.find((a) => a.startsWith("--days="));   // --days=0: also what was deleted today
const DAYS = dayArg ? Math.max(0, Number(dayArg.slice(7)) || 0) : 30, MAX_SIDE = 2000, MIN_BYTES = 150_000;   // pictures already under 150 KB are left as they are
const url = process.env.DATABASE_URL || undefined;
const local = /localhost|127\.0\.0\.1|host=\//.test(url ?? "");
const c = new pg.Client({ connectionString: url, ssl: local ? undefined : { rejectUnauthorized: false }, connectionTimeoutMillis: 10_000 });
const mb = (n) => (n / 1048576).toFixed(1) + " MB";

async function shrink(buf, type) {
  const { data, info } = await sharp(buf, { failOn: "none" }).rotate().resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: type === "image/png" ? 90 : 80, effort: 4 }).toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

// Tables whose rows may mention a picture by its id (in text, HTML or JSON). Missing tables are skipped.
const MENTIONS = ["blogs", "pages", "page_sections", "content_versions", "site_drafts", "site_draft_versions", "websites"];

try {
  await c.connect();
  console.log(APPLY ? "APPLYING changes.\n" : "REPORT ONLY (nothing is changed). Add --apply to make the changes.\n");
  const before = (await c.query(`select pg_database_size(current_database()) as n`)).rows[0].n;
  console.log("Database size now:", mb(Number(before)));

  // ---- 1. pictures in use, saved again smaller
  const live = (await c.query(`select id, mime_type from media where deleted_at is null and data is not null and mime_type <> 'image/gif' and length(data) > $1 order by id`, [MIN_BYTES])).rows;
  let s1 = 0, n1 = 0, failed = 0;
  for (const { id, mime_type } of live) {
    const { rows: [r] } = await c.query(`select data from media where id = $1`, [id]);   // one at a time: pictures are big
    try {
      const out = await shrink(r.data, mime_type);
      if (out.data.length >= r.data.length) continue;
      s1 += r.data.length - out.data.length; n1++;
      if (APPLY) await c.query(`update media set data = $2, mime_type = 'image/webp', size = $3, width = $4, height = $5 where id = $1`, [id, out.data, out.data.length, out.width, out.height]);
    } catch (e) { failed++; console.warn(`  could not shrink ${id}: ${e.message}`); }
  }
  console.log(`\n1. Pictures in use: ${n1} of ${live.length} large pictures ${APPLY ? "were" : "can be"} made smaller, saving ${mb(s1)}.${failed ? ` (${failed} left as they are)` : ""}`);

  // ---- 2. deleted pictures nobody mentions any more
  const gone = (await c.query(`select id, length(data) as n from media where deleted_at < now() - make_interval(days => $1) and data is not null`, [DAYS])).rows;
  const tables = [];
  for (const t of MENTIONS) if ((await c.query(`select to_regclass($1) as r`, ["public." + t])).rows[0].r) tables.push(t);
  const used = new Set();
  if (gone.length) for (const t of tables) {
    const { rows } = await c.query(`select id from unnest($1::text[]) as id where exists (select 1 from ${t} x where x::text like '%' || id || '%')`, [gone.map((g) => g.id)]);
    for (const r of rows) used.add(r.id);
  }
  const free = gone.filter((g) => !used.has(g.id)); const s2 = free.reduce((a, g) => a + Number(g.n), 0);
  if (APPLY && free.length) await c.query(`update media set data = null where id = any($1::text[])`, [free.map((g) => g.id)]);
  console.log(`2. Deleted pictures: ${free.length} ${APPLY ? "were" : "can be"} emptied, saving ${mb(s2)}. ${used.size} kept because something still uses them.`);

  // ---- 3. deleted drafts without form messages
  const drafts = (await c.query(`select d.id, coalesce((select sum(length(b::text)) from site_draft_blobs b where b.draft_id = d.id), 0)
      + coalesce((select sum(length(v::text)) from site_draft_versions v where v.draft_id = d.id), 0) + length(d.files::text) as n
    from site_drafts d where d.deleted_at < now() - make_interval(days => $1)
      and not exists (select 1 from form_submissions f where f.draft_id = d.id)`, [DAYS])).rows;
  const kept = (await c.query(`select count(*)::int as n from site_drafts d where d.deleted_at < now() - make_interval(days => $1)
      and exists (select 1 from form_submissions f where f.draft_id = d.id)`, [DAYS])).rows[0].n;
  const s3 = drafts.reduce((a, d) => a + Number(d.n), 0);
  if (APPLY && drafts.length) await c.query(`delete from site_drafts where id = any($1::text[])`, [drafts.map((d) => d.id)]);
  console.log(`3. Deleted drafts: ${drafts.length} ${APPLY ? "were" : "can be"} removed, about ${mb(s3)}. ${kept} kept because they have form messages.`);

  console.log(`\nTotal ${APPLY ? "freed" : "that can be freed"}: about ${mb(s1 + s2 + s3)}.`);
  if (APPLY) {
    if (VACUUM_FULL) {
      console.log("Handing the space back (VACUUM FULL)...");
      for (const t of ["media", "site_draft_blobs", "site_draft_versions", "site_drafts"]) await c.query(`vacuum full ${t}`);
      const after = (await c.query(`select pg_database_size(current_database()) as n`)).rows[0].n;
      console.log("Database size now:", mb(Number(after)));
    } else {
      for (const t of ["media", "site_draft_blobs", "site_draft_versions", "site_drafts"]) await c.query(`vacuum ${t}`);
      console.log("The space is free for new data. Run again with --apply --vacuum-full at a quiet time to make the database itself smaller.");
    }
  }
} catch (e) {
  console.error("Free space failed:", e.message);
  process.exitCode = 1;
} finally {
  await c.end().catch(() => {});
}
