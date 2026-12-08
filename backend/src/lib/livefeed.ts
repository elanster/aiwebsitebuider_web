import { formKey } from "@/lib/forminbox";
import { cachedFeed, feedBlock, fetchInstagram, fetchYouTube, igOf, parseYouTube, resolveHandle, unseal, ytKey, type FeedItem, type FeedLayout } from "@/lib/feeds";
import type { ElementType } from "@/lib/elements";

/* The "Live feed" element: the latest YouTube videos or Instagram posts and Reels, refreshed on the live site by itself (lib/feeds.ts).
   Adding it needs the network (to look up the channel and take the first items), so the editor's add route calls liveFeedHtml
   instead of the element library's quick, offline render. The library entry below only draws the picker's preview. */

const SAMPLE: FeedItem[] = ["jNQXAC9IJRE", "kJQP7kiw5Fk", "9bZkp7q19f0", "dQw4w9WgXcQ", "fJ9rUzIMcZQ", "hT_nvWreIhg"].map((id, i) => ({
  id, title: ["Sunday service highlights", "Behind the scenes", "How we work", "A quick tour", "Meet the team", "Our story"][i], url: `https://www.youtube.com/watch?v=${id}`, image: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, at: new Date(Date.UTC(2026, 10, 28 - i * 5)).toISOString(), kind: "video" }));

const layoutOf = (v: string): FeedLayout => (v === "lf2" ? "row" : "grid");
/* The picker's picture of a style: plain inline styles only (some sites' CSS turns <style> and <script> inside the body into visible text there). */
const pickerPreview = (layout: FeedLayout, title: string, count: number) => {
  const card = (it: FeedItem) => `<a href="${it.url}" style="display:flex;flex-direction:column;gap:8px;color:inherit;text-decoration:none;${layout === "row" ? "flex:0 0 300px" : ""}"><span style="position:relative;display:block;aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:#ddd"><img src="${it.image}" alt="" style="width:100%;height:100%;object-fit:cover;display:block"><span style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:rgba(0,0,0,.6);color:#fff">&#9654;</span></span><b style="font-size:16px">${it.title}</b><span style="font-size:13px;opacity:.65">28 Nov 2026</span></a>`;
  const list = SAMPLE.slice(0, count).map(card).join("");
  return `<section style="padding:48px 24px"><div style="max-width:1160px;margin:0 auto">${title ? `<h2 style="margin:0 0 22px;font-size:32px">${title.replace(/</g, "&lt;")}</h2>` : ""}<div style="${layout === "row" ? "display:flex;gap:18px;overflow:hidden" : "display:grid;grid-template-columns:repeat(3,1fr);gap:18px"}">${list}</div></div></section>`;
};
const opts = (p: Record<string, string>) => ({ count: Number(p.count) || 6, title: (p.title ?? "").trim().slice(0, 80) });

export const LIVEFEED_EL: ElementType = {
  key: "livefeed", label: "Live feed (updates itself)", category: "Social",
  hint: "Shows your latest YouTube videos, or your latest Instagram posts and Reels, and keeps them up to date on the live website by itself: no editing and no republishing. For YouTube, paste the channel or playlist address. For Instagram, connect the account first (Connect, in the editor's left bar; Business or Creator accounts only).",
  sample: { network: "youtube", source: "https://www.youtube.com/@YouTube", title: "Latest videos", count: "6" },
  fields: [
    { key: "network", label: "Show posts from", type: "select", options: ["youtube", "instagram"], default: "youtube" },
    { key: "source", label: "YouTube channel or playlist address (for YouTube)", type: "text", placeholder: "https://www.youtube.com/@yourchannel" },
    { key: "title", label: "Heading (optional)", type: "text", placeholder: "Latest videos" },
    { key: "count", label: "How many to show", type: "select", options: ["3", "4", "6", "8", "9", "12"], default: "6" },
  ],
  variants: [
    { id: "lf1", name: "Grid", description: "The latest items in an even grid; new ones appear first.", render: (p) => ({ html: pickerPreview("grid", opts(p).title, Math.min(6, opts(p).count)), files: [] }) },
    { id: "lf2", name: "Swipe row", description: "One row you swipe or scroll sideways.", render: (p) => ({ html: pickerPreview("row", opts(p).title, Math.min(6, opts(p).count)), files: [] }) },
  ],
};

/** The block for a page: checks the source, takes the first items (so the page is complete straight away) and points the block at this CMS. */
export async function liveFeedHtml(variant: string, p: Record<string, string>, ctx: { draftId: string; source: unknown; base: string }): Promise<{ html: string } | { error: string }> {
  const layout = layoutOf(variant); const { count, title } = opts(p);
  if ((p.network ?? "youtube") === "instagram") {
    const c = igOf(ctx.source);
    if (!c) return { error: "Connect the Instagram account first: press Connect in the editor's left bar, then add the feed again." };
    const token = unseal(c.tokenEnc); if (!token) return { error: "The Instagram connection cannot be read any more. Connect it again." };
    let items: FeedItem[] = [];
    try { items = (await cachedFeed(`ig.${ctx.draftId}`, () => fetchInstagram(token))).items; } catch (e) { return { error: (e as Error).message } ; }
    return { html: feedBlock(items, { key: `ig.${formKey(ctx.draftId)}`, base: ctx.base, count, layout, title, profile: `https://www.instagram.com/${c.username}/`, network: "instagram" }) };
  }
  let src = parseYouTube(p.source ?? "");
  if (!src) return { error: "Paste a YouTube channel address (youtube.com/@name or youtube.com/channel/UC…) or a playlist address (with list= in it). A single video belongs in the YouTube video element." };
  let profile = (p.source ?? "").trim();
  if (src.kind === "handle") {
    const id = await resolveHandle(src.id).catch(() => null);
    if (!id) return { error: `YouTube did not find the channel @${src.id}. Check the name, or open the channel and paste its address from the browser.` };
    profile = `https://www.youtube.com/@${src.id}`; src = { kind: "channel", id };
  } else profile = src.kind === "channel" ? `https://www.youtube.com/channel/${src.id}` : `https://www.youtube.com/playlist?list=${src.id}`;
  const key = ytKey(src);
  let items: FeedItem[];
  try { items = (await cachedFeed(key, () => fetchYouTube(key))).items; } catch (e) { return { error: (e as Error).message } ; }
  if (!items.length) return { error: "That channel or playlist has no public videos yet." };
  return { html: feedBlock(items, { key, base: ctx.base, count, layout, title, profile, network: "youtube" }) };
}
