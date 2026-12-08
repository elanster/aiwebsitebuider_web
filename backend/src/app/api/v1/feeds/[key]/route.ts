import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { readFormKey } from "@/lib/forminbox";
import { cachedFeed, fetchInstagram, fetchYouTube, igNeedsRefresh, igOf, refreshInstagram, seal, unseal, type IgConnection } from "@/lib/feeds";

/* Public: the latest items of one live feed, for the block on a published website (lib/feeds.ts).
   yt.<channel id> and ytpl.<playlist id> read YouTube's public RSS; ig.<signed draft key> reads the Instagram account connected to
   that draft (the key is signed, like the form keys, so nobody can read another site's connection by guessing ids).
   Answers are kept for 15 minutes here and may be cached by the browser and CDN for 5. */

export const maxDuration = 20;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" };
const ok = (data: unknown) => Response.json(data, { headers: { ...CORS, "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=86400" } });
const no = (message: string, status: number) => Response.json({ error: message, items: [] }, { status, headers: { ...CORS, "Cache-Control": "public, max-age=60" } });

export function OPTIONS() { return new Response(null, { status: 204, headers: CORS }); }

// A light limit per visitor and minute, kept in memory (each answer is cached anyway).
const hits = new Map<string, { n: number; t: number }>();
function tooMany(req: Request): boolean {
  const ip = (req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim(); const now = Date.now();
  const h = hits.get(ip); if (!h || now - h.t > 60_000) { hits.set(ip, { n: 1, t: now }); if (hits.size > 5000) hits.clear(); return false; }
  return ++h.n > 60;
}

async function saveConnection(draftId: string, patch: Partial<IgConnection>) {
  const [row] = await db.select({ source: schema.siteDrafts.source }).from(schema.siteDrafts).where(eq(schema.siteDrafts.id, draftId));
  const src = (row?.source ?? {}) as { feeds?: { instagram?: IgConnection } }; const cur = src.feeds?.instagram; if (!cur) return;
  await db.update(schema.siteDrafts).set({ source: { ...src, feeds: { ...(src.feeds ?? {}), instagram: { ...cur, ...patch } } } }).where(eq(schema.siteDrafts.id, draftId));
}

export async function GET(req: Request, { params }: { params: Promise<{ key: string }> }) {
  if (tooMany(req)) return no("Too many requests", 429);
  const key = decodeURIComponent((await params).key);
  try {
    if (/^yt(pl)?\.[\w-]{12,70}$/.test(key)) return ok(await cachedFeed(key, () => fetchYouTube(key)));
    if (key.startsWith("ig.")) {
      const draftId = readFormKey(key.slice(3)); if (!draftId) return no("This feed is not connected.", 404);
      const result = await cachedFeed(`ig.${draftId}`, async () => {
        const [row] = await db.select({ source: schema.siteDrafts.source }).from(schema.siteDrafts).where(and(eq(schema.siteDrafts.id, draftId), isNull(schema.siteDrafts.deletedAt)));
        const c = igOf(row?.source); if (!c) throw new Error("No Instagram account is connected to this website.");
        let token = unseal(c.tokenEnc); if (!token) throw new Error("The Instagram connection cannot be read. Connect it again.");
        if (igNeedsRefresh(c)) {
          try { const r = await refreshInstagram(token); token = r.token; await saveConnection(draftId, { tokenEnc: seal(r.token), expiresAt: r.expiresAt, refreshedAt: new Date().toISOString() }); }
          catch (e) { await saveConnection(draftId, { lastError: (e as Error).message }); }
        }
        try { const items = await fetchInstagram(token); await saveConnection(draftId, { lastOkAt: new Date().toISOString(), lastError: "" }); return items; }
        catch (e) { await saveConnection(draftId, { lastError: (e as Error).message }); throw e; }
      });
      return ok(result);
    }
    return no("Unknown feed", 404);
  } catch (e) {
    return no((e as Error).message || "The feed could not be read.", 502);
  }
}
