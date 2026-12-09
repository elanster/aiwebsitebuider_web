import type { DraftFile } from "@/db/schema";
import { admin, fail, json } from "@/lib/http";
import { loadDraft } from "@/lib/draftcache";

type Ctx = { params: Promise<{ id: string }> };
const SIDE = 640;   // the card shows the page about 300 px wide: pictures 640 px wide are sharp enough, and a fraction of the size

/* The draft's files for a small preview card (the home screen): the same pages, styles and scripts, with every photo shrunk to at most
   640 px in its own format. A card used to download the whole draft, every photo at full size (up to 17 MB each). The result is kept
   with the draft's cached row, so it is made again only after the draft changes. */
const g = globalThis as unknown as { draftThumbs?: WeakMap<object, Promise<DraftFile[]>> };
const made = (g.draftThumbs ??= new WeakMap());

async function small(f: DraftFile): Promise<DraftFile> {
  const type = /\.jpe?g$/i.test(f.path) ? "jpeg" : /\.png$/i.test(f.path) ? "png" : /\.webp$/i.test(f.path) ? "webp" : /\.avif$/i.test(f.path) ? "avif" : "";
  if (!f.b64 || !type || f.content.length < 60_000) return f;
  try {
    const sharp = (await import("sharp")).default;
    let img = sharp(Buffer.from(f.content, "base64"), { failOn: "none" }).rotate().resize(SIDE, SIDE * 2, { fit: "inside", withoutEnlargement: true });
    // PNG photos barely shrink as PNG: the card gets WebP (keeps transparency). Browsers read a picture's real format from its content,
    // so the .png name in the page does not matter. The draft's own files are never changed.
    img = type === "jpeg" ? img.jpeg({ quality: 62, mozjpeg: true }) : type === "avif" ? img.avif({ quality: 45 }) : img.webp({ quality: 60 });
    const out = await img.toBuffer();
    return out.length < f.content.length * 0.75 ? { ...f, content: out.toString("base64") } : f;
  } catch { return f; }
}

export const GET = admin<Ctx>(async (_r, c) => {
  const d = await loadDraft((await c.params).id); if (!d) return fail("Not found", 404);
  let p = made.get(d);
  if (!p) { p = Promise.all((d.files as DraftFile[]).filter((f) => !/\.(mp4|webm|mov)$/i.test(f.path)).map(small)); made.set(d, p); p.catch(() => made.delete(d)); }
  return json({ files: await p });
}, { superOnly: true });
