import { createHash } from "node:crypto";
import { and, asc, desc, eq, gt, inArray, isNull, lt, sql } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { db as defaultDb, schema } from "@/db";
import { diskGet, diskPut } from "@/lib/blobdisk";
import type { DraftFile, VersionFile } from "@/db/schema";

/* Undo / redo / restore for a draft. Every change to a draft's files goes through commitDraft(), which saves the NEW state as a
   numbered version (the first change also saves the original). The draft remembers which version it is at (historySeq), so:
   - Undo / Redo move one step back / forward; Restore jumps to any listed version.
   - A new change after an undo drops the steps that were undone (like any editor).
   - The newest 30 versions are kept. Pictures are stored once per draft in site_draft_blobs and referenced by hash.
   The draft row itself (site_drafts.files) also keeps pictures as {hash} references, so a save sends only the changed text to the
   database, not every photo again (that made each save take 10-18 s on a slow upload link). hydrateFiles() puts the pictures back
   when a draft is read (lib/draftcache.ts); a row written by older code, with the pictures inline, is read as it is. */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = PgDatabase<any, any, any>;
export const MAX_VERSIONS = 30;
const COALESCE_MS = 90_000;

export type DraftRow = { id: string; files: DraftFile[]; historySeq: number | null };
const sha = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 40);
const V = schema.siteDraftVersions, B = schema.siteDraftBlobs, D = schema.siteDrafts;

/* Pictures known to be in the blobs table, with their content. A blob never changes once stored (its key is a hash of the content),
   so after the first read it is kept, and the database is not asked for it again. Every picture read from the database counts
   against the database's monthly data-out (egress) allowance, and reading each draft's pictures again after every restart used it up:
   - In memory, shared by every route of this server (on globalThis: each route may load its own copy of this module). Bounded by
     size; the oldest go first.
   - On disk (lib/blobdisk.ts), so a restart, a code change in development or another route bundle finds them without the database. */
const BLOB_CACHE_BYTES = 192 * 1024 * 1024;
const shared = globalThis as unknown as { draftBlobCache?: { map: Map<string, string>; bytes: number } };
const mem = (shared.draftBlobCache ??= { map: new Map<string, string>(), bytes: 0 });
const blobCache = mem.map;
const bkey = (draftId: string, hash: string) => `${draftId}|${hash}`;
function remember(draftId: string, hash: string, content: string, toDisk = true) {
  const k = bkey(draftId, hash); if (blobCache.has(k)) return;
  blobCache.set(k, content); mem.bytes += content.length;
  while (mem.bytes > BLOB_CACHE_BYTES && blobCache.size > 1) { const [old, c] = blobCache.entries().next().value as [string, string]; blobCache.delete(old); mem.bytes -= c.length; }
  if (toDisk) diskPut(hash, content);
}
/* What this server last wrote into each draft row's files, with the database's own fingerprint of it (md5 of the stored text, returned
   by the write). The draft cache (lib/draftcache.ts) asks for that fingerprint when a draft changed: when it matches, the files are
   taken from here instead of reading the whole row again (100-220 KB per edit). A match proves the row holds exactly these files. */
const written = ((globalThis as unknown as { draftWritten?: Map<string, { fm: string; stored: VersionFile[] }> }).draftWritten ??= new Map());
function noteWritten(draftId: string, r: { fm: string | null }[], stored: VersionFile[]) {
  const fm = r[0]?.fm; if (!fm) { written.delete(draftId); return; }
  written.delete(draftId); written.set(draftId, { fm, stored });
  while (written.size > 50) written.delete(written.keys().next().value as string);
}
/** The files this server last wrote to the draft, if the row still holds exactly them (fingerprint `fm` from the database). */
export function lastWritten(draftId: string, fm: string | null | undefined): VersionFile[] | undefined {
  const w = written.get(draftId); return w && fm && w.fm === fm ? w.stored : undefined;
}
const FM = { fm: sql<string | null>`md5(${schema.siteDrafts.files}::text)` };

function forgetBlob(draftId: string, hash: string) { const k = bkey(draftId, hash), c = blobCache.get(k); if (c !== undefined) { blobCache.delete(k); mem.bytes -= c.length; } }

/** Pictures and fonts (base64) become {hash} references; their content goes to the blobs table once. */
async function toStored(db: Db, draftId: string, files: DraftFile[]): Promise<VersionFile[]> {
  const bin = files.filter((f) => f.b64);
  const hashes = new Map(bin.map((f) => [f, sha(f.content)] as const));
  const unknown = new Set([...hashes.values()].filter((h) => !blobCache.has(bkey(draftId, h))));
  if (unknown.size) {
    const have = new Set((await db.select({ h: B.hash }).from(B).where(and(eq(B.draftId, draftId), inArray(B.hash, [...unknown])))).map((r) => r.h));
    const fresh = new Map<string, string>();
    for (const f of bin) { const h = hashes.get(f)!; if (unknown.has(h) && !have.has(h)) fresh.set(h, f.content); }
    // one picture per statement: 25 photos in one insert was a 20 MB statement that ran into the query time limit on a small database
    // 16 Dec: one failed insert lost a 10-minute build, and its error message held the whole 5 MB picture. Each picture is tried twice, and a failure
    // says which picture and why (the database's own reason), never the picture itself
    for (const [hash, content] of fresh) {
      for (let t = 1; ; t++) {
        try { await db.insert(B).values({ draftId, hash, content }).onConflictDoNothing(); break; } catch (e) {
          if (t < 2) { await new Promise((r) => setTimeout(r, 3000)); continue; }
          const why = String((e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message ?? e).slice(0, 300);
          const p = bin.find((f) => hashes.get(f) === hash)?.path ?? hash;
          throw new Error(`Saving the picture ${p} (${(content.length * 0.75 / 1e6).toFixed(1)} MB) failed: ${why}`);
        }
      }
    }
    for (const f of bin) { const h = hashes.get(f)!; if (unknown.has(h)) remember(draftId, h, f.content); }
  }
  return files.map((f) => (f.b64 ? { path: f.path, content: "", b64: true, hash: hashes.get(f)! } : { path: f.path, content: f.content }));
}

async function fromStored(db: Db, draftId: string, files: VersionFile[], lenient = false): Promise<DraftFile[]> {
  const need = [...new Set(files.filter((f) => f.hash).map((f) => f.hash!))];
  const blobs = new Map<string, string>();
  for (const h of need) { const c = blobCache.get(bkey(draftId, h)); if (c !== undefined) blobs.set(h, c); }
  for (const h of need) {   // then the disk copy; checked against its hash, so a damaged file is simply read from the database again
    if (blobs.has(h)) continue;
    const c = await diskGet(h); if (c !== null && sha(c) === h) { blobs.set(h, c); remember(draftId, h, c, false); }
  }
  const missing = need.filter((h) => !blobs.has(h));
  if (missing.length) for (const r of await db.select({ h: B.hash, c: B.content }).from(B).where(and(eq(B.draftId, draftId), inArray(B.hash, missing)))) { blobs.set(r.h, r.c); remember(draftId, r.h, r.c); }
  return files.map((f) => {
    if (!f.hash) return { path: f.path, content: f.content, ...(f.b64 ? { b64: true } : {}) };
    const c = blobs.get(f.hash);
    if (c === undefined) {
      if (!lenient) throw new Error("A picture in this version is no longer stored, so it cannot be restored.");
      console.error(`Draft ${draftId}: the picture ${f.path} is missing from site_draft_blobs.`); return { path: f.path, content: "", b64: true };
    }
    return { path: f.path, content: c, b64: true };
  });
}

/** Saves a draft's files the light way, WITHOUT a History version: pictures go to the blobs table once (by hash) and the row keeps only references.
    Every writer of `site_drafts.files` uses this (AI builds save often while they work): writing the pictures into the row sent the whole site (20-30 MB)
    on each save and overloaded the database. `set` adds other columns to the same update. */
export async function saveDraftFiles(draftId: string, files: DraftFile[], set: Partial<typeof D.$inferInsert> = {}, db: Db = defaultDb): Promise<void> {
  const stored = await toStored(db, draftId, files);
  noteWritten(draftId, await db.update(D).set({ updatedAt: new Date(), ...set, files: stored }).where(eq(D.id, draftId)).returning(FM), stored);
}

/** A draft row's files with its pictures put back (the row keeps them as {hash} references). A missing picture is logged, not thrown. */
export const hydrateFiles = (draftId: string, files: VersionFile[], db: Db = defaultDb): Promise<DraftFile[]> =>
  files.some((f) => f.hash) ? fromStored(db, draftId, files, true) : Promise.resolve(files as DraftFile[]);

const latestSeq = async (db: Db, draftId: string) => (await db.select({ s: V.seq }).from(V).where(eq(V.draftId, draftId)).orderBy(desc(V.seq)).limit(1))[0]?.s ?? 0;
const cursorOf = async (db: Db, cur: DraftRow) => cur.historySeq ?? (await latestSeq(db, cur.id));

/** Blobs no remaining version uses any more. */
async function dropOrphanBlobs(db: Db, draftId: string) {
  // Only the hashes come back (the database picks them out), not every version's pages: that was ~100 MB of data-out in 5 days.
  const r = await db.execute(sql`SELECT DISTINCT f->>'hash' AS h FROM site_draft_versions v, jsonb_array_elements(v.files) f WHERE v.draft_id = ${draftId} AND f ? 'hash'
    UNION SELECT DISTINCT f->>'hash' FROM site_drafts d, jsonb_array_elements(d.files) f WHERE d.id = ${draftId} AND f ? 'hash'`);   // the draft row too
  const used = new Set((r as unknown as { rows: { h: string | null }[] }).rows.map((x) => x.h).filter((h): h is string => !!h));
  const all = (await db.select({ h: B.hash }).from(B).where(eq(B.draftId, draftId))).map((r) => r.h);
  const gone = all.filter((h) => !used.has(h));
  if (gone.length) { await db.delete(B).where(and(eq(B.draftId, draftId), inArray(B.hash, gone))); for (const h of gone) forgetBlob(draftId, h); }
}

/** Saves a change: the draft's files become `files`, and the new state is recorded as a version.
    `coalesce`: a repeat of the same kind of change within 90 seconds updates the newest version instead of adding one (typing). */
export async function commitDraft(cur: DraftRow, files: DraftFile[], label: string, opts: { coalesce?: boolean; set?: Partial<typeof D.$inferInsert>; db?: Db } = {}): Promise<{ seq: number }> {
  const outer = opts.db ?? defaultDb;
  // Pictures first, outside the lock: a picture is stored by its content, so one stored by a change that is then refused is harmless
  // (the next clean-up removes it), and the lock is held only for the small writes below.
  const original = cur.historySeq == null ? await toStored(outer, cur.id, cur.files) : null;
  const stored = await toStored(outer, cur.id, files);
  /* Several people (or two tabs) may change the same draft at the same moment. Each change was made from the draft as it was when its
     request started; one made from an older state would drop the other's change, or clash on the version number ("Server error").
     The draft row is locked while the change is written, and a change made from an older state is refused with a clear message. */
  const r = await outer.transaction(async (db) => {
    const [now] = await db.select({ s: D.historySeq }).from(D).where(eq(D.id, cur.id)).for("update");
    if (!now) throw new DraftConflict("This draft no longer exists.");
    if ((now.s ?? null) !== (cur.historySeq ?? null)) throw new DraftConflict();
    return commitLocked(db, cur, stored, original, label, opts);
  });
  if (r.dropped) await dropOrphanBlobs(outer, cur.id);
  return { seq: r.seq };
}

/** A change refused because the draft was changed by someone else since this change started (HTTP 409). */
export class DraftConflict extends Error {
  status = 409;
  constructor(message = "Someone else changed this draft a moment ago, so this change was not saved. Reload the page to see the latest version, then try again.") { super(message); }
}

async function commitLocked(db: Db, cur: DraftRow, stored: VersionFile[], original: VersionFile[] | null, label: string, opts: { coalesce?: boolean; set?: Partial<typeof D.$inferInsert> }): Promise<{ seq: number; dropped: boolean }> {
  let cursor = await cursorOf(db, cur);
  if (cursor === 0) { // first recorded change: keep the original so it can be returned to
    await db.insert(V).values({ draftId: cur.id, seq: 1, label: "Original", files: original ?? await toStored(db, cur.id, cur.files) });
    cursor = 1;
  }
  let dropped = false;
  if (await latestSeq(db, cur.id) > cursor) { await db.delete(V).where(and(eq(V.draftId, cur.id), gt(V.seq, cursor))); dropped = true; }
  let seq = cursor + 1;
  const head = (await db.select({ label: V.label, at: V.createdAt }).from(V).where(and(eq(V.draftId, cur.id), eq(V.seq, cursor))))[0];
  if (opts.coalesce && cursor > 1 && head && head.label === label && Date.now() - head.at.getTime() < COALESCE_MS) {
    await db.update(V).set({ files: stored, createdAt: new Date() }).where(and(eq(V.draftId, cur.id), eq(V.seq, cursor))); seq = cursor;
  } else await db.insert(V).values({ draftId: cur.id, seq, label: label.slice(0, 120), files: stored });
  noteWritten(cur.id, await db.update(D).set({ ...opts.set, files: stored, historySeq: seq, updatedAt: new Date() }).where(eq(D.id, cur.id)).returning(FM), stored);   // pictures as references
  const cut = seq - MAX_VERSIONS;
  if (cut > 0) { await db.delete(V).where(and(eq(V.draftId, cur.id), lt(V.seq, cut + 1))); dropped = true; }
  return { seq, dropped };
}

export type VersionInfo = { seq: number; label: string; at: string };
export async function listHistory(cur: DraftRow, db: Db = defaultDb): Promise<{ versions: VersionInfo[]; cursor: number; canUndo: boolean; canRedo: boolean }> {
  const rows = await db.select({ seq: V.seq, label: V.label, at: V.createdAt }).from(V).where(eq(V.draftId, cur.id)).orderBy(asc(V.seq));
  const cursor = cur.historySeq ?? rows[rows.length - 1]?.seq ?? 0;
  return { versions: rows.map((r) => ({ seq: r.seq, label: r.label, at: r.at.toISOString() })), cursor, canUndo: rows.some((r) => r.seq < cursor), canRedo: rows.some((r) => r.seq > cursor) };
}

/** Moves the draft to another saved version. Nothing is deleted: Redo and Restore still work afterwards. */
export async function moveTo(cur: DraftRow, action: "undo" | "redo" | "restore", target?: number, db: Db = defaultDb): Promise<{ files: DraftFile[]; seq: number } | { error: string }> {
  const cursor = await cursorOf(db, cur);
  if (!cursor) return { error: "There is nothing to undo yet." };
  let want = target;
  if (action !== "restore") {
    const rows = await db.select({ s: V.seq }).from(V).where(eq(V.draftId, cur.id)).orderBy(asc(V.seq));
    want = action === "undo" ? rows.filter((r) => r.s < cursor).pop()?.s : rows.find((r) => r.s > cursor)?.s;
    if (want === undefined) return { error: action === "undo" ? "There is nothing to undo." : "There is nothing to redo." };
  }
  const row = (await db.select().from(V).where(and(eq(V.draftId, cur.id), eq(V.seq, want!))))[0];
  if (!row) return { error: "That version no longer exists." };
  let files: DraftFile[]; try { files = await fromStored(db, cur.id, row.files); } catch (e) { return { error: (e as Error).message }; }
  // only if nobody changed the draft since this request read it (several people may work on it at once)
  const w = await db.update(D).set({ files: row.files, historySeq: row.seq, updatedAt: new Date() })
    .where(and(eq(D.id, cur.id), cur.historySeq == null ? isNull(D.historySeq) : eq(D.historySeq, cur.historySeq))).returning(FM);   // pictures as references
  if (!w.length) return { error: new DraftConflict().message };
  noteWritten(cur.id, w, row.files);
  return { files, seq: row.seq };
}
