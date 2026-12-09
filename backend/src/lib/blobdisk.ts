/* A disk copy of draft pictures (site_draft_blobs), so they are read from the database once, not after every restart.
   Safe because a blob never changes: its name is a hash of its content (lib/drafthistory.ts checks the hash when reading it back).
   The folder is the system temp folder unless BLOB_CACHE_DIR says otherwise; it can be deleted at any time (pictures are then
   read from the database again). On a host without a writable disk every call quietly does nothing. */
import { mkdir, readFile, readdir, stat, writeFile, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DIR = process.env.BLOB_CACHE_DIR || join(tmpdir(), "cms-draft-blobs");
const MAX_BYTES = 400 * 1024 * 1024;   // fits Vercel's 512 MB /tmp; beyond this, new pictures are simply not kept on disk
const VALID = /^[0-9a-f]{40}$/;
const g = globalThis as unknown as { blobDisk?: { ready?: Promise<boolean>; bytes: number } };
const state = (g.blobDisk ??= { bytes: 0 });

function ready(): Promise<boolean> {
  return (state.ready ??= (async () => {
    try {
      await mkdir(DIR, { recursive: true });
      for (const f of await readdir(DIR)) state.bytes += (await stat(join(DIR, f)).catch(() => ({ size: 0 }))).size;
      return true;
    } catch { return false; }
  })());
}

export async function diskGet(hash: string): Promise<string | null> {
  if (!VALID.test(hash) || !(await ready())) return null;
  try { return await readFile(join(DIR, hash), "utf8"); } catch { return null; }
}

export function diskPut(hash: string, content: string): void {
  if (!VALID.test(hash)) return;
  void (async () => {
    if (!(await ready()) || state.bytes + content.length > MAX_BYTES) return;
    const tmp = join(DIR, `${hash}.${process.pid}.tmp`);
    try { await writeFile(tmp, content, "utf8"); await rename(tmp, join(DIR, hash)); state.bytes += content.length; } catch { /* no disk: fine */ }
  })();
}
