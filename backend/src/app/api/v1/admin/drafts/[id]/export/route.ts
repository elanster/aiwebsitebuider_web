import type { DraftFile } from "@/db/schema";
import { admin, fail } from "@/lib/http";
import { loadDraft } from "@/lib/draftcache";
import { zip } from "@/lib/zip";

/** The draft website as a ZIP of its real files (pages, styles, scripts, pictures, fonts): a backup, or to open or host it anywhere. */
export const GET = admin<{ params: Promise<{ id: string }> }>(async (_r, c) => {
  const d = await loadDraft((await c.params).id); if (!d) return fail("Not found", 404);
  const files = (d.files as DraftFile[]).filter((f) => !/(^|\/)\.\.(\/|$)/.test(f.path) && !f.path.startsWith("/"))
    .map((f) => ({ path: f.path, content: f.b64 ? Buffer.from(f.content, "base64") : Buffer.from(f.content, "utf8") }));
  const name = d.name.normalize("NFKD").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 60) || "website";
  return new Response(new Uint8Array(zip(files)), { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${name}.zip"`, "Cache-Control": "private, no-store" } });
}, { superOnly: true });
