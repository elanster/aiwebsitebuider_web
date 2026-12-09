/** Makes an uploaded picture smaller before it is saved (the database holds the file, so every byte counts).
 *  - Turned the right way up (phone photos), at most 2000 px wide or tall, saved as WebP.
 *  - Camera details (EXIF, GPS) are dropped: smaller, and the place a photo was taken is not published.
 *  - GIF is kept as it is (it may move); if the smaller file is not actually smaller, the original is kept. */
export const MAX_SIDE = 2000;

export async function shrinkImage(data: Buffer, type: string): Promise<{ data: Buffer; type: string; width?: number; height?: number }> {
  if (type === "image/gif") return { data, type };
  try {
    const sharp = (await import("sharp")).default;
    const { data: out, info } = await sharp(data, { failOn: "none" }).rotate()
      .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: type === "image/png" ? 90 : 80, effort: 4 })   // logos and drawings (PNG) keep sharper edges
      .toBuffer({ resolveWithObject: true });
    if (out.length < data.length) return { data: out, type: "image/webp", width: info.width, height: info.height };
    const meta = await sharp(data).metadata();
    return { data, type, width: meta.width, height: meta.height };
  } catch (e) {
    console.error("[shrinkImage] kept the original:", (e as Error).message);
    return { data, type };
  }
}
