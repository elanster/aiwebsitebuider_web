import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/* Live feeds: a block on a published website that shows the latest YouTube videos or Instagram posts and Reels, and keeps
   itself up to date with no editing and no republishing.
   - The block is written into the page with the items as they were when it was added (so it works with no JavaScript,
     and keeps showing the last good items if the CMS cannot be reached).
   - A small script in the block asks the CMS for the latest items each time the page is opened: GET /api/v1/feeds/<source>.
   - The CMS fetches them from the source and keeps them for 15 minutes, so a busy site never hits YouTube or Instagram on every visit.
   YouTube needs no key: it uses the channel's or playlist's public RSS feed (the latest 15 videos).
   Instagram needs the account to be a Business or Creator account and an access token from the Instagram API with Instagram
   Login. The token is kept encrypted in the CMS (never in the page) and is renewed before it runs out (about 60 days). */

export type FeedItem = { id: string; title: string; url: string; image: string; at: string; kind: "video" | "reel" | "image" | "album" };
export type FeedResult = { items: FeedItem[]; at: string; stale?: boolean };

/* ---------------- YouTube ---------------- */

export type YtSource = { kind: "channel"; id: string } | { kind: "playlist"; id: string } | { kind: "handle"; id: string };
const CHANNEL_RE = /^UC[\w-]{22}$/; const PLAYLIST_RE = /^(PL|UU|OL|FL|LL|RD)[\w-]{10,64}$/; const HANDLE_RE = /^[\w.-]{3,30}$/;
/** What a pasted YouTube address points at: a channel (UC… id), a playlist, or an @handle that still has to be looked up. */
export function parseYouTube(raw: string): YtSource | null {
  const s = raw.trim();
  if (CHANNEL_RE.test(s)) return { kind: "channel", id: s };
  if (/^@[\w.-]{3,30}$/.test(s)) return { kind: "handle", id: s.slice(1) };
  let u: URL; try { u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s); } catch { return null; }
  if (!/(^|\.)youtube\.com$/i.test(u.hostname)) return null;
  const list = u.searchParams.get("list"); if (list && PLAYLIST_RE.test(list)) return { kind: "playlist", id: list };
  const ch = /^\/channel\/(UC[\w-]{22})/.exec(u.pathname); if (ch) return { kind: "channel", id: ch[1] };
  const h = /^\/@([\w.-]{3,30})/.exec(u.pathname); if (h) return { kind: "handle", id: h[1] };
  return null;
}
/** The feed key used in the page and in the CMS address: yt.<channel id> or ytpl.<playlist id>. */
export const ytKey = (s: YtSource) => (s.kind === "playlist" ? `ytpl.${s.id}` : `yt.${s.id}`);

const UA = "Mozilla/5.0 (compatible; ElansterCMS/1.0; +https://elanster.com)";
async function get(url: string, ms = 8000): Promise<Response> {
  return fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "en", Cookie: "CONSENT=YES+1" }, signal: AbortSignal.timeout(ms), redirect: "follow", cache: "no-store" });
}

/** An @handle → its channel id (UC…), read from the channel's public page. No API key is needed. */
export async function resolveHandle(handle: string): Promise<string | null> {
  if (!HANDLE_RE.test(handle)) return null;
  const r = await get(`https://www.youtube.com/@${encodeURIComponent(handle)}`); if (!r.ok) return null;
  const html = await r.text();
  const m = /<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/.exec(html) ?? /"externalId":"(UC[\w-]{22})"/.exec(html) ?? /"channelId":"(UC[\w-]{22})"/.exec(html);
  return m ? m[1] : null;
}

const unxml = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").trim();
/** Reads YouTube's RSS (Atom) feed: one item per <entry>, newest first. */
export function parseYouTubeRss(xml: string): FeedItem[] {
  const out: FeedItem[] = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1]; const id = /<yt:videoId>([\w-]{11})<\/yt:videoId>/.exec(e)?.[1]; if (!id) continue;
    const title = unxml(/<title>([\s\S]*?)<\/title>/.exec(e)?.[1] ?? "").slice(0, 200);
    const at = /<published>([^<]+)<\/published>/.exec(e)?.[1] ?? "";
    const short = /<link[^>]+href="https:\/\/www\.youtube\.com\/shorts\//.test(e);
    out.push({ id, title, url: `https://www.youtube.com/watch?v=${id}`, image: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, at, kind: short ? "reel" : "video" });
  }
  return out;
}
export async function fetchYouTube(key: string): Promise<FeedItem[]> {
  const [kind, id] = key.split(".", 2);
  const q = kind === "ytpl" && PLAYLIST_RE.test(id) ? `playlist_id=${id}` : kind === "yt" && CHANNEL_RE.test(id) ? `channel_id=${id}` : null;
  if (!q) throw new Error("Not a YouTube channel or playlist");
  const r = await get(`https://www.youtube.com/feeds/videos.xml?${q}`);
  if (!r.ok) throw new Error(r.status === 404 ? "YouTube does not know this channel or playlist (it may be private or deleted)." : `YouTube answered ${r.status}.`);
  return parseYouTubeRss(await r.text());
}

/* ---------------- Instagram (API with Instagram Login) ---------------- */

const IG = "https://graph.instagram.com";
export type IgAccount = { userId: string; username: string };
export async function igMe(token: string): Promise<IgAccount> {
  const r = await get(`${IG}/me?fields=user_id,username&access_token=${encodeURIComponent(token)}`);
  const j = (await r.json().catch(() => ({}))) as { user_id?: string; id?: string; username?: string; error?: { message?: string } };
  if (!r.ok || !j.username) throw new Error(igError(j.error?.message));
  return { userId: String(j.user_id ?? j.id ?? ""), username: j.username };
}
function igError(m?: string): string {
  if (!m) return "Instagram did not accept the token.";
  if (/expired|session has been invalidated|validating access token/i.test(m)) return "The Instagram connection has run out or was removed. Connect again with a new token.";
  if (/decrypt|cannot parse access token|invalid oauth|malformed/i.test(m)) return "Instagram does not recognise that token. Copy it again from Meta for Developers (Instagram → API setup with Instagram login → Generate token) and paste the whole token.";
  return `Instagram said: ${m.slice(0, 160)}`;
}
export async function fetchInstagram(token: string, limit = 12): Promise<FeedItem[]> {
  const r = await get(`${IG}/me/media?fields=id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp&limit=${Math.min(25, limit)}&access_token=${encodeURIComponent(token)}`);
  const j = (await r.json().catch(() => ({}))) as { data?: Record<string, string>[]; error?: { message?: string } };
  if (!r.ok || !Array.isArray(j.data)) throw new Error(igError(j.error?.message));
  return j.data.filter((m) => /^https:\/\/(www\.)?instagram\.com\//.test(m.permalink ?? "")).map((m) => {
    const video = m.media_type === "VIDEO"; const image = video ? m.thumbnail_url : m.media_url;
    return { id: m.id, title: (m.caption ?? "").replace(/\s+/g, " ").slice(0, 200), url: m.permalink, image: /^https:\/\//.test(image ?? "") ? image : "", at: m.timestamp ?? "",
      kind: m.media_product_type === "REELS" || video ? "reel" : m.media_type === "CAROUSEL_ALBUM" ? "album" : "image" } as FeedItem;
  });
}
/** A long-lived token can be renewed once it is a day old; the new one lasts about 60 days. */
export async function refreshInstagram(token: string): Promise<{ token: string; expiresAt: string }> {
  const r = await get(`${IG}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`);
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: { message?: string } };
  if (!r.ok || !j.access_token) throw new Error(igError(j.error?.message));
  return { token: j.access_token, expiresAt: new Date(Date.now() + (j.expires_in ?? 5_184_000) * 1000).toISOString() };
}

/** What a draft keeps about its Instagram connection (source.feeds.instagram). The token is encrypted. */
export type IgConnection = { username: string; userId: string; tokenEnc: string; expiresAt: string; connectedAt: string; refreshedAt?: string; lastOkAt?: string; lastError?: string };
export const igOf = (source: unknown): IgConnection | null => {
  const c = (source as { feeds?: { instagram?: IgConnection } } | null)?.feeds?.instagram; return c && typeof c.tokenEnc === "string" ? c : null;
};
/** Should the token be renewed now? (less than 10 days left, and at least a day since the last renewal) */
export const igNeedsRefresh = (c: IgConnection, now = Date.now()) => Date.parse(c.expiresAt) - now < 10 * 86_400_000 && now - Date.parse(c.refreshedAt ?? c.connectedAt) > 86_400_000;

/* ---------------- secrets ---------------- */

function keyOf(env: Record<string, string | undefined> = process.env): Buffer {
  const secret = env.FEED_SECRET || env.SESSION_SECRET;
  if (!secret) throw new Error("FEED_SECRET or SESSION_SECRET must be set to keep connection tokens.");
  return createHash("sha256").update("elanster-feeds:" + secret).digest();
}
export function seal(plain: string, env?: Record<string, string | undefined>): string {
  const iv = randomBytes(12); const c = createCipheriv("aes-256-gcm", keyOf(env), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}
export function unseal(sealed: string, env?: Record<string, string | undefined>): string | null {
  try { const [iv, tag, body] = sealed.split(".").map((x) => Buffer.from(x, "base64url")); const d = createDecipheriv("aes-256-gcm", keyOf(env), iv); d.setAuthTag(tag); return Buffer.concat([d.update(body), d.final()]).toString("utf8"); }
  catch { return null; }
}

/* ---------------- the cache ---------------- */

const TTL = 15 * 60_000; const cache = new Map<string, { at: number; result: FeedResult }>(); const inflight = new Map<string, Promise<FeedResult>>();
/** The items for a feed key, from the cache when they are less than 15 minutes old. When the source fails, the last good items are
    returned marked stale; only a feed that never worked throws. */
export async function cachedFeed(key: string, load: () => Promise<FeedItem[]>, now = Date.now()): Promise<FeedResult> {
  const hit = cache.get(key); if (hit && now - hit.at < TTL) return hit.result;
  let p = inflight.get(key);
  if (!p) {
    p = load().then((items) => { const result = { items, at: new Date(now).toISOString() }; cache.set(key, { at: now, result }); if (cache.size > 500) cache.delete(cache.keys().next().value as string); return result; })
      .catch((e) => { if (hit) return { ...hit.result, stale: true }; throw e; })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return p;
}
export const forgetFeed = (key: string) => { cache.delete(key); };

/* ---------------- the block written into the page ---------------- */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export type FeedLayout = "grid" | "row";
export type FeedOptions = { key: string; base: string; count: number; layout: FeedLayout; title: string; profile: string; network: "youtube" | "instagram" };

const fmtDate = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); };
/** One card, the same markup the script below builds in the browser. */
export function feedCard(it: FeedItem): string {
  const tall = it.kind === "reel";
  return `<a class="cmsf-i${tall ? " cmsf-tall" : ""}" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer"><span class="cmsf-p">${it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy" decoding="async">` : ""}${it.kind === "video" || it.kind === "reel" ? '<span class="cmsf-play" aria-hidden="true">&#9654;</span>' : ""}</span><span class="cmsf-t">${esc(it.title || "View post")}</span>${it.at ? `<span class="cmsf-d">${esc(fmtDate(it.at))}</span>` : ""}</a>`;
}

const CSS = `.cmsf{padding:48px 24px}.cmsf>div{max-width:1160px;margin:0 auto}.cmsf h2{margin:0 0 6px;font-size:clamp(24px,3vw,34px)}.cmsf-h{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:12px;margin-bottom:22px}.cmsf-h a{font-weight:600}
.cmsf-l{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:18px}.cmsf[data-layout=row] .cmsf-l{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:10px}.cmsf[data-layout=row] .cmsf-i{flex:0 0 min(300px,80%);scroll-snap-align:start}
.cmsf-i{display:flex;flex-direction:column;gap:8px;color:inherit;text-decoration:none}.cmsf-p{position:relative;display:block;aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:rgba(127,127,127,.15)}.cmsf-tall .cmsf-p{aspect-ratio:9/16;max-height:440px}
.cmsf-p img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .3s}.cmsf-i:hover .cmsf-p img{transform:scale(1.04)}.cmsf-play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:rgba(0,0,0,.6);color:#fff;font-size:18px}
.cmsf-t{font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.cmsf-d{font-size:13px;opacity:.65}@media (prefers-reduced-motion:reduce){.cmsf-p img{transition:none}}`;

/* The browser part: asks the CMS for the latest items and rebuilds the list with DOM calls (never innerHTML with fetched text).
   It only runs once per page, for every live feed on it; a failed request leaves the items already in the page. */
const SCRIPT = `(function(){if(window.__cmsFeeds)return;window.__cmsFeeds=1;function el(t,c){var e=document.createElement(t);if(c)e.className=c;return e}
function card(it){var a=el("a","cmsf-i"+(it.kind==="reel"?" cmsf-tall":""));if(!/^https:\\/\\//.test(it.url))return null;a.href=it.url;a.target="_blank";a.rel="noopener noreferrer";var p=el("span","cmsf-p");
if(/^https:\\/\\//.test(it.image||"")){var i=el("img");i.src=it.image;i.alt="";i.loading="lazy";p.appendChild(i)}if(it.kind==="video"||it.kind==="reel"){var g=el("span","cmsf-play");g.setAttribute("aria-hidden","true");g.textContent="\\u25B6";p.appendChild(g)}
a.appendChild(p);var t=el("span","cmsf-t");t.textContent=it.title||"View post";a.appendChild(t);if(it.at){var d=new Date(it.at);if(!isNaN(d)){var s=el("span","cmsf-d");s.textContent=d.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});a.appendChild(s)}}return a}
function run(){[].forEach.call(document.querySelectorAll("[data-cms-feed]"),function(b){var base=b.getAttribute("data-cms-feed-base"),n=+b.getAttribute("data-count")||6,l=b.querySelector(".cmsf-l");if(!base||!l)return;
fetch(base.replace(/\\/+$/,"")+"/api/v1/feeds/"+encodeURIComponent(b.getAttribute("data-cms-feed")),{mode:"cors"}).then(function(r){return r.ok?r.json():null}).then(function(j){if(!j||!j.items||!j.items.length)return;var f=document.createDocumentFragment();
j.items.slice(0,n).forEach(function(it){var c=card(it);if(c)f.appendChild(c)});if(f.childNodes.length){l.textContent="";l.appendChild(f);b.setAttribute("data-updated",j.at||"")}}).catch(function(){})})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",run);else run()})();`;

/** The whole block: heading, the items as they are now, and the script that keeps them fresh on the live site. */
export function feedBlock(items: FeedItem[], o: FeedOptions): string {
  const count = Math.max(1, Math.min(12, o.count || 6));
  const follow = o.profile ? `<a href="${esc(o.profile)}" target="_blank" rel="noopener noreferrer">${o.network === "youtube" ? "See all on YouTube" : "Follow on Instagram"} &rarr;</a>` : "";
  const head = o.title || follow ? `<div class="cmsf-h">${o.title ? `<h2>${esc(o.title)}</h2>` : "<span></span>"}${follow}</div>` : "";
  const list = items.slice(0, count).map(feedCard).join("") || `<p>${o.network === "youtube" ? "The latest videos appear here." : "The latest posts appear here."}</p>`;
  return `<section class="cmsf" data-cms-feed="${esc(o.key)}" data-cms-feed-base="${esc(o.base)}" data-count="${count}" data-layout="${o.layout}" aria-label="${o.network === "youtube" ? "Latest videos" : "Latest Instagram posts"}"><style style="display:none">${CSS}</style><div>${head}<div class="cmsf-l">${list}</div></div><script style="display:none">${SCRIPT}</script></section>`;
}

/** At publish: every live feed asks this CMS address (the public one, like the forms do) for its items. */
export function wireFeeds<T extends { path: string; content: string; b64?: boolean }>(files: T[], base: string): { files: T[]; wired: number } {
  let wired = 0; const b = base.replace(/\/+$/, "");
  const out = files.map((f) => {
    if (f.b64 || !/\.html?$/i.test(f.path) || !f.content.includes("data-cms-feed=")) return f;
    const content = f.content.replace(/(<section\b[^>]*\bdata-cms-feed="[^"]*"[^>]*\bdata-cms-feed-base=")[^"]*(")/g, (_m, a: string, z: string) => { wired++; return a + esc(b) + z; });
    return content === f.content ? f : { ...f, content };
  });
  return { files: out, wired };
}
