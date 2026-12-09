/* Draft reads without the wait. A draft row carries every file of the site, pictures included (several MB), and the editor reads it
   from many routes at once when it opens (the draft, its sections, motion, blank pictures...). Reading the full row each time from a
   remote database took seconds per request and they queued behind each other. Here a tiny query (about 0.1 s) asks whether the draft
   changed since it was last read: its update time, its History step and a fingerprint of its settings; only a changed draft is read again.
   Concurrent reads of the same version share one database read. The cache lives in this server process and holds a few drafts. */
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { VersionFile } from "@/db/schema";
import { hydrateFiles } from "@/lib/drafthistory";

type Row = typeof schema.siteDrafts.$inferSelect;
const D = schema.siteDrafts;
const MAX = 12;
// On globalThis: every route of this server shares one cache (a route may load its own copy of this module), and it survives a
// code reload in development. Pictures themselves are also kept on disk (lib/drafthistory.ts, lib/blobdisk.ts).
const g = globalThis as unknown as { draftRowCache?: { cache: Map<string, { key: string; row: Row }>; inflight: Map<string, Promise<Row | undefined>> } };
const shared = (g.draftRowCache ??= { cache: new Map(), inflight: new Map() });
const cache = shared.cache, inflight = shared.inflight;

/** The draft (not deleted), from the cache when it has not changed since it was last read. */
export async function loadDraft(id: string): Promise<Row | undefined> {
  const [m] = await db.select({ u: D.updatedAt, seq: D.historySeq, src: sql<string>`md5(${D.source}::text)`, name: D.name, site: D.websiteId })
    .from(D).where(and(eq(D.id, id), isNull(D.deletedAt)));
  if (!m) { cache.delete(id); return undefined; }
  const key = [m.u?.getTime?.() ?? m.u, m.seq, m.src, m.name, m.site].join("|");
  const hit = cache.get(id);
  if (hit && hit.key === key) { cache.delete(id); cache.set(id, hit); return hit.row; }   // most recently used goes last
  const k = `${id}|${key}`; let p = inflight.get(k);
  if (!p) {
    p = db.select().from(D).where(and(eq(D.id, id), isNull(D.deletedAt))).then(async (r) => {
      const row = r[0];
      if (row) row.files = await hydrateFiles(row.id, row.files as VersionFile[]);   // the row keeps pictures as references (lib/drafthistory.ts)
      if (row) { cache.set(id, { key, row }); while (cache.size > MAX) cache.delete(cache.keys().next().value as string); }
      return row;
    }).finally(() => inflight.delete(k));
    inflight.set(k, p);
  }
  return p;
}

/** Forget a draft (after a write whose result the next read must see even within the same millisecond). */
export const forgetDraft = (id: string) => { cache.delete(id); };
