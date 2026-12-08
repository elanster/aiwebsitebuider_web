import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import type { DraftFile } from "@/db/schema";
import { admin, fail, json } from "@/lib/http";
import { loadDraft } from "@/lib/draftcache";
import { forgetFeed, igMe, igOf, seal, type IgConnection } from "@/lib/feeds";

type Ctx = { params: Promise<{ id: string }> };

/** Live feeds on this draft's pages, and the Instagram account connected to it (never the token itself). */
function status(source: unknown, files: DraftFile[]) {
  const c = igOf(source);
  const feeds: { page: string; key: string; network: string }[] = [];
  for (const f of files) if (!f.b64 && /\.html?$/i.test(f.path)) for (const m of f.content.matchAll(/data-cms-feed="([^"]+)"/g)) feeds.push({ page: f.path, key: m[1], network: m[1].startsWith("ig.") ? "Instagram" : "YouTube" });
  const days = c ? Math.round((Date.parse(c.expiresAt) - Date.now()) / 86_400_000) : null;
  return { instagram: c ? { username: c.username, connectedAt: c.connectedAt, expiresAt: c.expiresAt, daysLeft: days, lastOkAt: c.lastOkAt ?? null, lastError: c.lastError || null } : null, feeds,
    cmsPublicUrl: process.env.CMS_PUBLIC_URL || null };
}

export const GET = admin<Ctx>(async (_r, c) => {
  const d = await loadDraft((await c.params).id); if (!d) return fail("Not found", 404);
  return json(status(d.source, d.files as DraftFile[]));
}, { superOnly: true });

const body = z.union([
  z.object({ op: z.literal("instagram"), token: z.string().trim().min(20).max(600) }),
  z.object({ op: z.literal("disconnect") }),
]);

/** Connects an Instagram Business or Creator account with a long-lived access token (checked with Instagram first), or removes it. */
export const PUT = admin<Ctx>(async (req, c) => {
  const cur = await loadDraft((await c.params).id); if (!cur) return fail("Not found", 404);
  const d = body.parse(await req.json());
  const src = (cur.source ?? {}) as { feeds?: Record<string, unknown> };
  let feeds = { ...(src.feeds ?? {}) };
  if (d.op === "disconnect") { delete feeds.instagram; forgetFeed(`ig.${cur.id}`); }
  else {
    let me; try { me = await igMe(d.token); } catch (e) { return fail((e as Error).message, 422); }
    const now = new Date().toISOString();
    // A token from the Instagram API with Instagram Login lasts about 60 days; it is renewed by itself before then (api/v1/feeds).
    const conn: IgConnection = { username: me.username, userId: me.userId, tokenEnc: seal(d.token), connectedAt: now, expiresAt: new Date(Date.now() + 59 * 86_400_000).toISOString(), lastOkAt: now, lastError: "" };
    feeds = { ...feeds, instagram: conn }; forgetFeed(`ig.${cur.id}`);
  }
  const source = { ...src, feeds };
  await db.update(schema.siteDrafts).set({ source, updatedAt: new Date() }).where(eq(schema.siteDrafts.id, cur.id));
  return json({ ok: true, ...status(source, cur.files as DraftFile[]) });
}, { superOnly: true });
