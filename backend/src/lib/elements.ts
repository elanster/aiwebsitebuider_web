/* Elements a person can insert into a draft page, next to the ready-made sections (sections.ts): a button, a picture, social links.
   Like the sections they are inline-styled with the site's own CSS variables (with plain fallbacks), so they fit any generated site.
   Unlike sections they take the person's own details (button text and link, social addresses), which are checked here:
   text is escaped and every link must be http(s), mailto, tel or a link inside the site. A picture adds a real file to the draft
   (images/image-N.svg), so clicking it in the preview replaces it like any other picture. */

import { ICONS } from "./iconset";
import { ICONS_MORE } from "./iconlib";
import { MAILTO_NOTE } from "./forminbox";
import { LIVEFEED_EL } from "./livefeed";

export type Field = { key: string; label: string; type: "text" | "url" | "urls" | "select" | "icon"; placeholder?: string; options?: string[]; default?: string };
export type Rendered = { html: string; files: { path: string; content: string }[] } | { error: string };
export type ElementVariant = { id: string; name: string; description: string; render: (p: Record<string, string>, taken: Set<string>) => Rendered };
export type ElementType = { key: string; label: string; category: "Media" | "Social" | "Buttons" | "Icons" | "Maps" | "Forms" | "Utility"; hint?: string; fields: Field[]; variants: ElementVariant[]; /** example answers used only to draw each style in the picker */ sample?: Record<string, string> };

const V = (n: string, f: string) => `var(--${n}, ${f})`;
const muted = V("muted", "#667085"), text = V("text", "#101828"), border = V("border", "#e4e7ec"), surface = V("surface", "#f6f6f6"), primary = V("primary", "#2563eb"), accent = V("accent", "#2563eb"), bg = V("background", "#fff");

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** A link that cannot run code: http(s), mailto, tel, an anchor, or a path inside the site. Anything else becomes "#". */
export function safeUrl(raw: string | undefined): string {
  const u = (raw ?? "").trim(); if (!u) return "#";
  if (/^https?:\/\/[^\s"'<>]+$/i.test(u) || /^mailto:[^\s"'<>]+$/i.test(u) || /^tel:[+\d\s().-]+$/i.test(u) || /^#[\w-]*$/.test(u) || /^[\w./-]+\.html?(#[\w-]*)?$/i.test(u) || /^\/[\w./-]*$/.test(u)) return u;
  if (/^[\w.-]+\.[a-z]{2,}(\/[^\s"'<>]*)?$/i.test(u)) return "https://" + u;   // "example.com/page" typed without https://
  return "#";
}
const ext = (u: string) => /^https?:/i.test(u) ? ` target="_blank" rel="noopener noreferrer"` : "";
const align = (p: Record<string, string>) => (["left", "center", "right"].includes(p.align) ? p.align : "center");
const wrap = (inner: string, p: Record<string, string>, pad = "28px 24px") => `<div style="padding:${pad};text-align:${align(p)};background:${bg}"><div style="max-width:1100px;margin:0 auto">${inner}</div></div>`;
const freePath = (taken: Set<string>, base: string, e: string) => { let n = 1, p = `${base}-${n}.${e}`; while (taken.has(p)) p = `${base}-${++n}.${e}`; taken.add(p); return p; };

/* ---------------- button ---------------- */
const base = "display:inline-flex;align-items:center;gap:10px;padding:13px 24px;font-weight:600;text-decoration:none;line-height:1.2";
const ARROW = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const button = (style: string, arrow = false) => (p: Record<string, string>): Rendered => {
  const label = (p.label ?? "").trim().slice(0, 60); if (!label) return { error: "Write the button text." };
  const url = safeUrl(p.url);
  return { html: wrap(`<a href="${esc(url)}"${ext(url)} style="${base};${style}">${esc(label)}${arrow ? ARROW : ""}</a>`, p), files: [] };
};
const BUTTON: ElementType = {
  key: "button", label: "Button", category: "Buttons",
  fields: [{ key: "label", label: "Button text", type: "text", placeholder: "Plan your visit", default: "Plan your visit" }, { key: "url", label: "Link", type: "url", placeholder: "https://… or #contact" }, { key: "align", label: "Position", type: "select", options: ["left", "center", "right"], default: "center" }],
  variants: [
    { id: "b1", name: "Solid", description: "Filled with the brand colour.", render: button(`background:${primary};color:#fff;border-radius:10px`) },
    { id: "b2", name: "Outline", description: "A line around the text, no fill.", render: button(`border:1.5px solid ${text};color:${text};border-radius:10px`) },
    { id: "b3", name: "Pill", description: "Fully rounded ends.", render: button(`background:${primary};color:#fff;border-radius:999px;padding:13px 28px`) },
    { id: "b4", name: "With an arrow", description: "Solid, with a small drawn arrow after the text.", render: button(`background:${text};color:${bg};border-radius:10px`, true) },
    { id: "b5", name: "Text link", description: "Just the words, underlined, no box.", render: button(`color:${text};padding:6px 0;border-bottom:2px solid ${primary};border-radius:0`, true) },
    { id: "b6", name: "Gradient", description: "A smooth blend from the brand colour to the accent colour.", render: button(`background:linear-gradient(135deg,${primary},${accent});color:#fff;border-radius:12px`) },
    { id: "b7", name: "Soft tint", description: "A pale brand tint with brand-coloured text.", render: button(`background:color-mix(in srgb, ${primary} 12%, ${bg});color:${primary};border-radius:12px`) },
    { id: "b8", name: "Black pill", description: "A dark, fully rounded button.", render: button(`background:${text};color:${bg};border-radius:999px;padding:13px 30px`) },
    { id: "b9", name: "Outline pill", description: "A rounded outline, no fill.", render: button(`border:1.5px solid ${primary};color:${primary};border-radius:999px;padding:13px 30px`) },
    { id: "b10", name: "Hard shadow", description: "A bold outline with a solid offset shadow, playful and clear.", render: button(`background:${bg};color:${text};border:2px solid ${text};border-radius:10px;box-shadow:4px 4px 0 ${text}`) },
    { id: "b11", name: "Sharp square", description: "Square corners for a stricter look.", render: button(`background:${primary};color:#fff;border-radius:0;letter-spacing:.04em;text-transform:uppercase;font-size:14px`) },
    { id: "b12", name: "Big call to action", description: "Larger and heavier, for the main action of a page.", render: button(`background:${primary};color:#fff;border-radius:16px;padding:18px 36px;font-size:19px;box-shadow:0 18px 30px -18px ${primary}`, true) },
  ],
};

/* ---------------- picture ---------------- */
const placeholderSvg = (w: number, h: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#e9ecf0"/><g fill="none" stroke="#9aa3b2" stroke-width="${Math.max(3, Math.round(w / 220))}" stroke-linecap="round" stroke-linejoin="round" transform="translate(${w / 2 - w * 0.09} ${h / 2 - w * 0.06}) scale(${w / 700})"><rect x="0" y="0" width="126" height="84" rx="10"/><circle cx="34" cy="26" r="9"/><path d="M0 70l34-26 26 20 22-14 44 30"/></g></svg>`;
const RATIOS: Record<string, [number, number]> = { wide: [1600, 900], standard: [1200, 900], square: [1000, 1000] };
const ratioOf = (p: Record<string, string>) => RATIOS[p.ratio] ?? RATIOS.wide;
const picture = (mode: "full" | "narrow" | "two" | "caption" | "circle" | "shadow" | "three" | "bleed" | "tilt") => (p: Record<string, string>, taken: Set<string>): Rendered => {
  const [w, h] = mode === "circle" ? [1000, 1000] as [number, number] : ratioOf(p); const alt = esc((p.alt ?? "").trim().slice(0, 140) || "Describe this picture");
  const n = mode === "two" ? 2 : mode === "three" ? 3 : 1;
  // while the picker draws a style, the picture is an inline drawing (no file); a real element gets a real file the person can replace
  const files = POSTERS ? [] : Array.from({ length: n }, () => ({ path: freePath(taken, "images/image", "svg"), content: placeholderSvg(w, h) }));
  const src = (i: number) => (POSTERS ? "data:image/svg+xml;utf8," + encodeURIComponent(placeholderSvg(w, h)) : files[i].path);
  const img = (i: number, radius: string, extra = "") => `<img src="${src(i)}" width="${w}" height="${h}" alt="${alt}" loading="lazy" style="display:block;width:100%;height:auto;border-radius:${radius};${extra}">`;
  const cap = (p.alt ?? "").trim().slice(0, 140);
  const html = mode === "full" ? wrap(img(0, "16px"), p, "24px")
    : mode === "narrow" ? wrap(`<div style="max-width:720px;margin:0 auto">${img(0, "16px")}</div>`, p, "24px")
    : mode === "two" ? wrap(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px">${[0, 1].map((i) => img(i, "14px")).join("")}</div>`, p, "24px")
    : mode === "three" ? wrap(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px">${[0, 1, 2].map((i) => img(i, "14px")).join("")}</div>`, p, "24px")
    : mode === "caption" ? wrap(`<figure style="margin:0"><div style="border-radius:24px;overflow:hidden">${img(0, "0")}</div><figcaption style="margin-top:12px;color:${muted};font-size:15px">${cap || "A caption that says what the picture shows"}</figcaption></figure>`, p, "24px")
    : mode === "circle" ? wrap(`<div style="max-width:340px;margin:0 auto">${img(0, "50%")}</div>`, p, "24px")
    : mode === "shadow" ? wrap(`<div style="max-width:860px;margin:0 auto;padding:12px;background:${bg};border:1px solid ${border};border-radius:24px;box-shadow:0 36px 70px -36px rgba(0,0,0,.45)">${img(0, "14px")}</div>`, p, "32px 24px")
    : mode === "tilt" ? wrap(`<div style="max-width:760px;margin:0 auto;transform:rotate(-2deg);padding:12px 12px 36px;background:#fff;border-radius:6px;box-shadow:0 24px 50px -26px rgba(0,0,0,.5)">${img(0, "2px")}</div>`, p, "40px 24px")
    : `<div style="background:${bg}">${img(0, "0")}</div>`;
  return { html, files };
};
const PICTURE: ElementType = {
  key: "image", label: "Picture", category: "Media",
  fields: [{ key: "alt", label: "What the picture shows", type: "text", placeholder: "Families arriving on a Sunday morning" }, { key: "ratio", label: "Shape", type: "select", options: ["wide", "standard", "square"], default: "wide" }],
  variants: [
    { id: "i1", name: "Full width", description: "Spans the page, rounded corners.", render: picture("full") },
    { id: "i2", name: "Narrow, centred", description: "A calmer, narrower picture in the middle.", render: picture("narrow") },
    { id: "i3", name: "Two side by side", description: "Two pictures in a row.", render: picture("two") },
    { id: "i4", name: "Three in a row", description: "Three pictures side by side.", render: picture("three") },
    { id: "i5", name: "With a caption", description: "A large rounded picture with a caption underneath.", render: picture("caption") },
    { id: "i6", name: "Circle", description: "A round picture, good for a person or a logo.", render: picture("circle") },
    { id: "i7", name: "Framed with a shadow", description: "A picture in a white frame that lifts off the page.", render: picture("shadow") },
    { id: "i8", name: "Photo print", description: "A slightly tilted print with a white border.", render: picture("tilt") },
    { id: "i9", name: "Edge to edge", description: "The picture runs the full width of the page, no margins.", render: picture("bleed") },
  ],
};

/* ---------------- social links ---------------- */
const S = `fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
const svg = (inner: string) => `<svg width="22" height="22" viewBox="0 0 24 24" ${S} aria-hidden="true">${inner}</svg>`;
// Simple drawn marks in one stroke weight (not the networks' official logos).
const NETWORKS: { key: string; label: string; placeholder: string; icon: string }[] = [
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/yourpage", icon: svg(`<path d="M14 8h2.5V4.5H14A3.5 3.5 0 0 0 10.5 8v2H8v3.5h2.5V20H14v-6.5h2.5L17 10h-3V8.5c0-.3.2-.5.5-.5z"/>`) },
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/yourname", icon: svg(`<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.8" cy="7.2" r=".6" fill="currentColor"/>`) },
  { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/@yourchannel", icon: svg(`<rect x="3" y="6" width="18" height="12" rx="4"/><path d="M10.5 9.6v4.8l4-2.4z" fill="currentColor"/>`) },
  { key: "x", label: "X", placeholder: "https://x.com/yourname", icon: svg(`<path d="M5 4.5h4.2l9.8 15H14.8z"/><path d="M18.6 4.5l-5.8 6.6M11.2 12.9l-5.8 6.6"/>`) },
  { key: "tiktok", label: "TikTok", placeholder: "https://tiktok.com/@yourname", icon: svg(`<path d="M13.5 4v10.5a3.3 3.3 0 1 1-3.3-3.3"/><path d="M13.5 4c.3 2.4 1.9 4 4.5 4.2"/>`) },
  { key: "pinterest", label: "Pinterest", placeholder: "https://pinterest.com/yourname", icon: svg(`<circle cx="12" cy="12" r="8.5"/><path d="M11 9.5c2.6-1.2 5 .3 4.4 2.9-.4 1.8-2.4 2.6-3.6 1.6M11.6 11l-1.9 8"/>`) },
  { key: "threads", label: "Threads", placeholder: "https://threads.net/@yourname", icon: svg(`<path d="M16.5 8.5C15.6 6 13.9 5 12 5c-3.6 0-6 2.8-6 7s2.4 7 6 7c2.7 0 5-1.6 5-4.2 0-2.3-2-3.6-4.4-3.6-1.9 0-3.1 1-3.1 2.2s1 2 2.4 2c2.3 0 3.4-2 3.1-5"/>`) },
  { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/company/yours", icon: svg(`<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 11v5M8.5 8.2v.1M12 16v-5M12 13c0-1.4 1-2.2 2.2-2.2s1.8.8 1.8 2.2v3"/>`) },
  { key: "whatsapp", label: "WhatsApp", placeholder: "+44 7700 900123 or https://wa.me/…", icon: svg(`<path d="M5 19l1.2-3.6A7.5 7.5 0 1 1 9 18.2z"/><path d="M9.5 9.5c.3 2 2 3.8 4.2 4.6l1.3-1.3-1.8-1-.8.7c-.8-.4-1.5-1.1-1.8-1.9l.7-.8-1-1.8z"/>`) },
  { key: "email", label: "Email", placeholder: "hello@yourchurch.org", icon: svg(`<rect x="3.5" y="5.5" width="17" height="13" rx="3"/><path d="M4.5 8l7.5 5.5L19.5 8"/>`) },
];
const social = (mode: "round" | "plain" | "pills" | "square" | "dark" | "stack" | "big" | "ghost") => (p: Record<string, string>): Rendered => {
  const items = NETWORKS.map((n) => { const raw = (p[n.key] ?? "").trim(); if (!raw) return null; const url = n.key === "email" && !/^mailto:/i.test(raw) ? safeUrl(`mailto:${raw}`)
    : n.key === "whatsapp" && /^\+?[\d\s().-]{7,20}$/.test(raw) ? safeUrl(`https://wa.me/${raw.replace(/\D/g, "")}`)   // a phone number becomes a WhatsApp chat link
    : safeUrl(raw); return url === "#" ? null : { n, url }; }).filter(Boolean) as { n: (typeof NETWORKS)[number]; url: string }[];
  if (!items.length) return { error: "Add at least one valid link, for example your Facebook or YouTube address." };
  const a = (n: (typeof NETWORKS)[number], url: string, style: string, label: boolean) => `<a href="${esc(url)}"${ext(url)} aria-label="${n.label}" style="display:inline-flex;align-items:center;gap:8px;text-decoration:none;color:${text};${style}">${n.icon}${label ? `<span style="font-weight:600;font-size:15px">${n.label}</span>` : ""}</a>`;
  const row = (inner: string) => `<div style="display:flex;gap:${mode === "plain" || mode === "ghost" ? 22 : 12}px;flex-wrap:wrap;justify-content:${align(p) === "left" ? "flex-start" : align(p) === "right" ? "flex-end" : "center"}">${inner}</div>`;
  const STYLES: Record<string, string> = {
    round: `width:46px;height:46px;justify-content:center;border:1px solid ${border};border-radius:50%;background:${surface}`,
    pills: `padding:10px 16px;border:1px solid ${border};border-radius:999px`,
    square: `width:46px;height:46px;justify-content:center;border:1px solid ${border};border-radius:12px;background:${surface}`,
    dark: `width:46px;height:46px;justify-content:center;border-radius:50%;background:${text};color:${bg}`,
    stack: `flex-direction:column;gap:6px;padding:14px 20px;border:1px solid ${border};border-radius:16px;background:${surface}`,
    big: `padding:12px 20px;border-radius:999px;background:${primary};color:#fff`,
    ghost: `padding-bottom:4px;border-bottom:2px solid ${primary}`,
    plain: "",
  };
  return { html: wrap(row(items.map((i) => a(i.n, i.url, STYLES[mode], ["pills", "stack", "big", "ghost"].includes(mode))).join("")), p), files: [] };
};
const SOCIAL: ElementType = {
  key: "social", label: "Social links", category: "Social", sample: { facebook: "https://facebook.com/yourpage", instagram: "https://instagram.com/yourname", youtube: "https://youtube.com/@yourchannel", x: "https://x.com/yourname", tiktok: "https://tiktok.com/@yourname" },
  fields: [...NETWORKS.map((n): Field => ({ key: n.key, label: n.label, type: "url", placeholder: n.placeholder })), { key: "align", label: "Position", type: "select", options: ["left", "center", "right"], default: "center" }],
  variants: [
    { id: "l1", name: "Round icon buttons", description: "A row of circles, one icon each.", render: social("round") },
    { id: "l2", name: "Plain icons", description: "Just the icons, no frames.", render: social("plain") },
    { id: "l3", name: "Labelled pills", description: "Icon and name inside a rounded outline.", render: social("pills") },
    { id: "l4", name: "Rounded squares", description: "Icons in soft square tiles.", render: social("square") },
    { id: "l5", name: "Dark circles", description: "Solid dark circles with light icons.", render: social("dark") },
    { id: "l6", name: "Stacked tiles", description: "Icon above the name, inside a small card.", render: social("stack") },
    { id: "l7", name: "Brand-colour pills", description: "Solid brand-colour pills with the network name.", render: social("big") },
    { id: "l8", name: "Underlined names", description: "Icon and name with a brand-colour underline.", render: social("ghost") },
  ],
};

/* ---------------- media embeds ----------------
   Only addresses from the named services are accepted, and each is rebuilt into that service's own embed address, so a person
   can never put another site (or a script) in a frame. */
const host = (u: URL, ...names: string[]) => names.some((n) => u.hostname === n || u.hostname.endsWith("." + n));
const parse = (raw: string): URL | null => { try { const u = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`); return u.protocol === "https:" || u.protocol === "http:" ? u : null; } catch { return null; } };
const EMBED: Record<string, { name: string; example: string; to: (u: URL) => string | null; h: number }> = {
  youtube: { name: "YouTube", example: "https://www.youtube.com/watch?v=…", h: 56.25, to: (u) => {
    let id = "";
    if (host(u, "youtu.be")) id = u.pathname.slice(1).split("/")[0];
    else if (host(u, "youtube.com", "youtube-nocookie.com")) id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)?.[1] ?? "";
    if (/^[\w-]{11}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
    if (!host(u, "youtube.com", "youtube-nocookie.com")) return null;
    // a playlist (sermons, episodes) plays in one player and shows new videos added to it without any change to the site
    const list = u.searchParams.get("list") ?? "";
    if (/^(PL|UU|FL|OL|LL)[\w-]{10,40}$/.test(list)) return `https://www.youtube-nocookie.com/embed/videoseries?list=${list}`;
    // a channel address (/channel/UC…) becomes the channel's uploads list (UU…), so the newest uploads appear by themselves.
    // @handle addresses are not accepted: turning a handle into a channel id needs the YouTube Data API.
    const ch = u.pathname.match(/^\/channel\/UC([\w-]{22})(?:\/|$)/)?.[1];
    return ch ? `https://www.youtube-nocookie.com/embed/videoseries?list=UU${ch}` : null; } },
  vimeo: { name: "Vimeo", example: "https://vimeo.com/123456789", h: 56.25, to: (u) => {
    if (!host(u, "vimeo.com")) return null; const id = u.pathname.match(/\/(?:video\/)?(\d{5,12})(?:\/|$)/)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null; } },
  spotify: { name: "Spotify", example: "https://open.spotify.com/playlist/…", h: 0, to: (u) => {
    if (!host(u, "spotify.com")) return null; const m = u.pathname.match(/\/(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{10,30})/);
    return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}` : null; } },
  soundcloud: { name: "SoundCloud", example: "https://soundcloud.com/artist/track", h: 0, to: (u) => {
    if (!host(u, "soundcloud.com") || u.pathname.split("/").filter(Boolean).length < 2) return null;   // user/track
    return `https://w.soundcloud.com/player/?url=${encodeURIComponent(`https://soundcloud.com${u.pathname}`)}&color=%232563eb&auto_play=false`; } },
  applemusic: { name: "Apple Music", example: "https://music.apple.com/…", h: 0, to: (u) => (host(u, "music.apple.com") && u.pathname.length > 6 ? `https://embed.music.apple.com${u.pathname}${u.search}` : null) },
  podcasts: { name: "Apple Podcasts", example: "https://podcasts.apple.com/…", h: 0, to: (u) => (host(u, "podcasts.apple.com") && u.pathname.length > 6 ? `https://embed.podcasts.apple.com${u.pathname}${u.search}` : null) },
  // Reels and short videos are tall (9:16), so they get a portrait frame
  instagram: { name: "Instagram Reel", example: "https://www.instagram.com/reel/…", h: 170, to: (u) => {
    if (!host(u, "instagram.com")) return null; const m = u.pathname.match(/^\/(reel|reels|p|tv)\/([\w-]{5,40})/);
    return m ? `https://www.instagram.com/${m[1] === "reels" ? "reel" : m[1]}/${m[2]}/embed` : null; } },
  tiktok: { name: "TikTok", example: "https://www.tiktok.com/@name/video/…", h: 177.78, to: (u) => {
    if (!host(u, "tiktok.com")) return null; const id = u.pathname.match(/\/video\/(\d{8,25})/)?.[1] ?? u.pathname.match(/^\/embed\/(?:v2\/)?(\d{8,25})/)?.[1];
    return id ? `https://www.tiktok.com/embed/v2/${id}` : null; } },
};
const PORTRAIT = new Set(["instagram", "tiktok"]);
const AUDIO_H: Record<string, number> = { spotify: 352, soundcloud: 166, applemusic: 450, podcasts: 450 };
const embed = (kind: string, narrow: boolean, portrait = false, card = false) => (p: Record<string, string>): Rendered => {
  const e = EMBED[kind]; const u = parse(p.url ?? ""); const src = u ? e.to(u) : null;
  if (!src) return { error: `Paste a ${e.name} address, for example ${e.example}` };
  const title = `${e.name} player`; const tall = portrait || PORTRAIT.has(kind);
  if (POSTERS) { const f = e.h ? vFrame({ kind: tall ? "tiktok" : "youtube", src: "/embed/" + (kind === "youtube" ? (src.split("/embed/")[1] ?? "").slice(0, 11) : "dQw4w9WgXcQ") }, 0) : `<div style="display:flex;align-items:center;gap:14px;height:${Math.min(AUDIO_H[kind], 160)}px;padding:0 18px;border-radius:14px;background:${surface};border:1px solid ${border}"><span style="width:64px;height:64px;border-radius:10px;background:${primary};flex:none"></span><span style="flex:1"><b style="display:block">${esc(e.name)}</b><span style="display:block;height:6px;border-radius:3px;background:${border};margin-top:12px"><span style="display:block;width:40%;height:100%;border-radius:3px;background:${primary}"></span></span></span></div>`; return { html: wrap(`<div style="${tall ? "max-width:360px" : narrow ? "max-width:720px" : ""};margin:0 auto${card ? `;padding:14px;border-radius:22px;background:${surface};border:1px solid ${border}` : ""}">${f}</div>`, p, "24px"), files: [] }; }
  const width = tall ? "max-width:360px;margin:0 auto" : narrow ? "max-width:720px;margin:0 auto" : "";
  const frame = e.h
    ? `<div style="${width}${card ? `;padding:14px;border-radius:22px;background:${surface};border:1px solid ${border}` : ""}"><div style="position:relative;padding-top:${tall ? Math.max(e.h, 177.78) : e.h}%;border-radius:16px;overflow:hidden;background:${surface}"><iframe src="${esc(src)}" title="${title}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div></div>`
    : `<div style="${width || "max-width:720px;margin:0 auto"}"><iframe src="${esc(src)}" title="${title}" loading="lazy" allow="autoplay; encrypted-media; fullscreen" referrerpolicy="strict-origin-when-cross-origin" style="display:block;width:100%;height:${AUDIO_H[kind]}px;border:0;border-radius:14px"></iframe></div>`;
  return { html: wrap(frame, p, "24px"), files: [] };
};
const embedType = (kind: string, hint: string): ElementType => ({
  key: kind, label: EMBED[kind].name, category: "Media", hint,
  sample: { url: ({ youtube: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", instagram: "https://www.instagram.com/reel/Cabcde12345/", tiktok: "https://www.tiktok.com/@name/video/7234567890123456789", spotify: "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M", applemusic: "https://music.apple.com/us/album/example/1708308989", podcasts: "https://podcasts.apple.com/us/podcast/example/id1200361736" } as Record<string, string>)[kind] ?? EMBED[kind].example },
  fields: [{ key: "url", label: `${EMBED[kind].name} address`, type: "url", placeholder: EMBED[kind].example }],
  variants: PORTRAIT.has(kind)
    ? [{ id: "m1", name: "Portrait player", description: "A tall 9:16 player in the middle, like on a phone.", render: embed(kind, true) }]
    : EMBED[kind].h
    ? [{ id: "m1", name: "Full width", description: "Spans the page, rounded corners.", render: embed(kind, false) }, { id: "m2", name: "Narrow, centred", description: "A calmer, narrower player.", render: embed(kind, true) },
      ...(kind === "youtube" ? [{ id: "m3", name: "Portrait (Shorts)", description: "A tall 9:16 player for YouTube Shorts.", render: embed(kind, true, true) }] : []),
      { id: "m4", name: "Framed card", description: "The player inside a soft rounded card.", render: embed(kind, true, false, true) }]
    : [{ id: "m1", name: "Player", description: `The ${EMBED[kind].name} player, centred.`, render: embed(kind, true) }],
});

/* ---------------- icons ---------------- */
const ICON_SIZE: Record<string, number> = { small: 40, medium: 72, large: 120 };
/** Every motion is plain CSS inside the element itself (no script, no library), so it runs in any draft and stops for people who ask for less motion. */
const ICON_MOTION: [string, string, string, string][] = [   // id, name, description, css for .ic-a
  ["i1", "Still", "The icon, with no movement.", ""],
  ["i2", "Draws itself", "The lines draw themselves once when the page opens.", ".ic-a svg *{stroke-dasharray:1;stroke-dashoffset:1;animation:ic-draw 1.6s ease forwards}@keyframes ic-draw{to{stroke-dashoffset:0}}"],
  ["i3", "Floats", "Drifts gently up and down.", ".ic-a svg{animation:ic-float 3.2s ease-in-out infinite}@keyframes ic-float{50%{transform:translateY(-10px)}}"],
  ["i4", "Pulses", "Grows and shrinks softly.", ".ic-a svg{animation:ic-pulse 2s ease-in-out infinite}@keyframes ic-pulse{50%{transform:scale(1.14)}}"],
  ["i5", "Spins slowly", "Turns round slowly, all the time.", ".ic-a svg{animation:ic-spin 8s linear infinite}@keyframes ic-spin{to{transform:rotate(360deg)}}"],
  ["i6", "Bounces", "Hops up and lands, again and again.", ".ic-a svg{animation:ic-bounce 1.4s cubic-bezier(.3,0,.4,1) infinite}@keyframes ic-bounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-18px)}}"],
  ["i7", "Wiggles on hover", "Stays still until the pointer comes near.", ".ic-a svg{transition:transform .3s}.ic-a:hover svg{animation:ic-wig .5s ease 1}@keyframes ic-wig{25%{transform:rotate(-12deg)}75%{transform:rotate(12deg)}}"],
];
const ICONS_EL: ElementType = {
  key: "icon", label: "Icons", category: "Icons", hint: "Pick an icon, then pick how it moves.",
  fields: [
    { key: "icon", label: "Icon", type: "icon", default: "star" },
    { key: "label", label: "Text under the icon (optional)", type: "text", placeholder: "Fast delivery" },
    { key: "size", label: "Size", type: "select", options: ["small", "medium", "large"], default: "medium" },
  ],
  variants: ICON_MOTION.map(([id, name, description, css]) => ({ id, name, description, render: (p: Record<string, string>): Rendered => {
    const svg = ICONS[p.icon] ?? ICONS_MORE[p.icon]; if (!svg) return { error: "Pick an icon first." };
    const px = ICON_SIZE[p.size] ?? 72; const label = p.label.trim();
    const inner = svg.replace(/<(path|circle|line|polyline|polygon|rect|ellipse)\b/g, (m) => m + (css.includes("ic-draw") ? ' pathLength="1"' : ""));
    return { html: `<div class="ic-a" style="padding:24px;text-align:center;background:${bg};color:${text}"><style>${css}@media (prefers-reduced-motion:reduce){.ic-a svg,.ic-a svg *{animation:none!important;stroke-dashoffset:0!important}}</style><svg viewBox="0 0 48 48" width="${px}" height="${px}" fill="none" stroke="${primary}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${esc(label || p.icon)}" style="display:inline-block;overflow:visible">${inner}</svg>${label ? `<p style="margin:10px 0 0;font-weight:600">${esc(label)}</p>` : ""}</div>`, files: [] };
  } })),
};

/* ---------------- video gallery (YouTube, Instagram Reels, TikTok, Vimeo): 50+ styles ---------------- */
const VIDEO_KINDS = ["youtube", "vimeo", "instagram", "tiktok"] as const;
type VItem = { kind: string; src: string; caption: string };
/** One video per line: "address | short caption (optional)". Only YouTube, Vimeo, Instagram and TikTok addresses are accepted; each is rebuilt into that service's own embed address. */
function videoList(raw: string): { items: VItem[]; bad: string[] } {
  const items: VItem[] = []; const bad: string[] = [];
  for (const line of raw.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12)) {
    const [addr, ...rest] = line.split("|"); const u = parse(addr.trim()); let hit: VItem | null = null;
    if (u) for (const k of VIDEO_KINDS) { const src = EMBED[k].to(u); if (src) { hit = { kind: k, src, caption: rest.join("|").trim().slice(0, 90) }; break; } }
    if (hit) items.push(hit); else bad.push(addr.trim().slice(0, 60));
  }
  return { items, bad };
}
/** While the picker draws a style, players are replaced by a poster picture (a free YouTube thumbnail), so fifty previews do not start fifty players. Real elements always get the real player. */
let POSTERS = false;
const POSTER_IDS = ["dQw4w9WgXcQ", "jNQXAC9IJRE", "9bZkp7q19f0", "kJQP7kiw5Fk", "M7lc1UVf-VE"];
const vFrame = (v: { kind: string; src: string }, i: number, extra = "") => {
  const tall = PORTRAIT.has(v.kind); const pad = tall ? 177.78 : 56.25;
  if (POSTERS) {
    const id = v.kind === "youtube" ? v.src.split("/embed/")[1]?.slice(0, 11) : POSTER_IDS[i % POSTER_IDS.length];
    return `<div style="position:relative;padding-top:${pad}%;border-radius:14px;overflow:hidden;background:${surface};${extra}"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"><span aria-hidden="true" style="position:absolute;inset:0;display:grid;place-items:center"><span style="width:52px;height:52px;border-radius:50%;background:rgba(0,0,0,.55);display:grid;place-items:center"><svg width="20" height="20" viewBox="0 0 20 20"><path d="M6 3.5v13l11-6.5z" fill="#fff"/></svg></span></span>${tall ? `<span style="position:absolute;left:10px;top:10px;background:rgba(0,0,0,.55);color:#fff;font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px">${v.kind === "tiktok" ? "TikTok" : "Reel"}</span>` : ""}</div>`;
  }
  return `<div style="position:relative;padding-top:${pad}%;border-radius:14px;overflow:hidden;background:${surface};${extra}"><iframe src="${esc(v.src)}" title="${EMBED[v.kind].name} video ${i + 1}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>`;
};

type VSkin = { id: string; name: string; says: string; bg: string; fg: string; sub: string; wrap: (frame: string, cap: string, sub: string) => string };
const capHtml = (cap: string, sub: string, bold = false) => cap ? `<p style="margin:8px 2px 0;font-size:14px;line-height:1.4;color:${sub};${bold ? "font-weight:600" : ""}">${esc(cap)}</p>` : "";
const VSKINS: VSkin[] = [
  { id: "clean", name: "Clean", says: "plain rounded videos with a caption underneath", bg: bg, fg: text, sub: muted, wrap: (f, c, s) => `<div>${f}${capHtml(c, s)}</div>` },
  { id: "card", name: "Soft card", says: "each video inside a bordered card with the caption in bold", bg: bg, fg: text, sub: text, wrap: (f, c, s) => `<div style="border:1px solid ${border};border-radius:20px;padding:10px;background:${surface}">${f}${capHtml(c, s, true)}</div>` },
  { id: "dark", name: "Dark stage", says: "a dark band with the videos lit up on it", bg: `color-mix(in srgb, ${primary} 18%, #0b0f14)`, fg: "#fff", sub: "rgba(255,255,255,.78)", wrap: (f, c, s) => `<div style="border:1px solid rgba(255,255,255,.14);border-radius:20px;padding:8px;background:rgba(255,255,255,.05)">${f}${capHtml(c, s)}</div>` },
  { id: "bold", name: "Bold outline", says: "thick outlines with a hard offset shadow", bg: `color-mix(in srgb, ${accent} 12%, ${bg})`, fg: text, sub: text, wrap: (f, c, s) => `<div style="border:3px solid ${text};border-radius:8px;box-shadow:6px 6px 0 ${text};padding:8px;background:${bg}">${f}${capHtml(c, s, true)}</div>` },
  { id: "tint", name: "Tinted pill", says: "very round corners on a soft brand tint", bg: `color-mix(in srgb, ${primary} 8%, ${bg})`, fg: text, sub: muted, wrap: (f, c, s) => `<div style="border-radius:30px;padding:12px;background:${bg};box-shadow:0 20px 40px -28px rgba(0,0,0,.45)">${f}${capHtml(c, s)}</div>` },
  { id: "glass", name: "Frosted glass", says: "frosted panels on a soft colour wash", bg: `linear-gradient(135deg, color-mix(in srgb, ${primary} 22%, ${bg}), color-mix(in srgb, ${accent} 20%, ${bg}))`, fg: text, sub: muted, wrap: (f, c, s) => `<div style="border-radius:22px;padding:10px;background:rgba(255,255,255,.55);border:1px solid rgba(255,255,255,.7);backdrop-filter:blur(8px)">${f}${capHtml(c, s)}</div>` },
  { id: "neon", name: "Neon glow", says: "a black stage with a glowing brand edge", bg: "#07080d", fg: "#fff", sub: "rgba(255,255,255,.75)", wrap: (f, c, s) => `<div style="border-radius:16px;padding:8px;background:#0e1018;box-shadow:0 0 0 1px ${primary},0 0 26px color-mix(in srgb, ${primary} 55%, transparent)">${f}${capHtml(c, s, true)}</div>` },
  { id: "paper", name: "Paper print", says: "warm paper with soft printed photos", bg: "#f6f0e6", fg: "#2b2418", sub: "#6b5f4b", wrap: (f, c, s) => `<div style="background:#fffdf8;padding:10px 10px 14px;border-radius:4px;box-shadow:0 12px 24px -14px rgba(60,40,10,.5)">${f}${capHtml(c, s, true)}</div>` },
  { id: "overlay", name: "Caption on top", says: "the caption sits over the bottom of the video", bg: bg, fg: text, sub: "#fff", wrap: (f, c) => `<div style="position:relative;border-radius:14px;overflow:hidden">${f}${c ? `<div style="position:absolute;left:0;right:0;bottom:0;padding:26px 14px 12px;background:linear-gradient(transparent,rgba(0,0,0,.75));color:#fff;font-weight:600;font-size:14px;pointer-events:none">${esc(c)}</div>` : ""}</div>` },
  { id: "editorial", name: "Editorial line", says: "thin rules and small capital captions", bg: bg, fg: text, sub: muted, wrap: (f, c, s) => `<div style="border-top:2px solid ${text};padding-top:10px">${f}${c ? `<p style="margin:10px 0 0;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:${s}">${esc(c)}</p>` : ""}</div>` },
];

type VLayout = { id: string; name: string; says: string; body: (cells: string[], items: VItem[], sk: VSkin, uid: string, cap: (i: number) => string) => string };
const hasTall = (items: VItem[]) => items.some((v) => PORTRAIT.has(v.kind));
const VLAYOUTS: VLayout[] = [
  { id: "grid", name: "Grid", says: "all the videos in an even grid", body: (c, it) => `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(${hasTall(it) ? 220 : 300}px,1fr));gap:16px;align-items:start">${c.join("")}</div>` },
  { id: "featured", name: "Featured and list", says: "the first video large with the others in a column", body: (c) => `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;align-items:start"><div style="grid-column:span 2;min-width:0">${c[0]}</div><div style="display:grid;gap:12px;min-width:0">${c.slice(1).join("") || ""}</div></div>` },
  { id: "snap", name: "Swipe row", says: "a row you swipe sideways, each video snapping into place", body: (c, it) => `<div style="display:flex;gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:12px" tabindex="0" role="region" aria-label="Videos, scroll sideways">${c.map((x, i) => `<div style="flex:0 0 ${PORTRAIT.has(it[i].kind) ? "min(240px,70%)" : "min(340px,82%)"};scroll-snap-align:start">${x}</div>`).join("")}</div>` },
  { id: "ticker", name: "Auto ticker", says: "videos glide past on their own and pause on hover", body: (c, it, sk, uid) => { const set = (hid: boolean) => c.map((x, i) => `<div${hid ? ' aria-hidden="true"' : ""} style="flex:0 0 ${PORTRAIT.has(it[i].kind) ? 220 : 320}px;margin-right:16px">${x}</div>`).join(""); const dur = Math.max(16, c.length * 6);
    return `<style>@keyframes ${uid}{to{transform:translateX(-50%)}}.${uid}:hover .${uid}t{animation-play-state:paused}@media (prefers-reduced-motion:reduce){.${uid}{overflow-x:auto!important}.${uid}t{animation:none!important}}</style><div class="${uid}" style="overflow:hidden"><div class="${uid}t" style="display:flex;width:max-content;animation:${uid} ${dur}s linear infinite">${set(false)}${set(true)}</div></div>`; } },
  { id: "stories", name: "Round stories", says: "round story-style players in a row", body: (c, it) => `<div style="display:flex;gap:18px;overflow-x:auto;padding:8px 2px 14px" tabindex="0" role="region" aria-label="Video stories, scroll sideways">${it.map((v, i) => `<div style="flex:0 0 150px;text-align:center"><div style="border-radius:50%;padding:4px;background:conic-gradient(${primary},${accent},${primary})"><div style="position:relative;padding-top:100%;border-radius:50%;overflow:hidden;background:${bg}">${vFrame(v, i, "position:absolute;inset:0;padding-top:0;border-radius:0;height:100%").replace("padding-top:177.78%", "").replace("padding-top:56.25%", "")}</div></div>${v.caption ? `<div style="font-size:13px;margin-top:8px">${esc(v.caption.slice(0, 22))}</div>` : ""}</div>`).join("")}</div>` },
  { id: "masonry", name: "Staggered columns", says: "videos of different heights packed in columns", body: (c) => `<div style="columns:260px;column-gap:16px">${c.map((x) => `<div style="break-inside:avoid;margin-bottom:16px">${x}</div>`).join("")}</div>` },
  { id: "stack", name: "Big stack", says: "one large video after another, centred", body: (c, it) => `<div style="display:grid;gap:28px;justify-items:center">${c.map((x, i) => `<div style="width:100%;max-width:${PORTRAIT.has(it[i].kind) ? 340 : 820}px">${x}</div>`).join("")}</div>` },
  { id: "phones", name: "Phone frames", says: "reels shown inside phone bodies", body: (c, it) => `<div style="display:flex;gap:22px;overflow-x:auto;justify-content:${it.length < 4 ? "center" : "flex-start"};padding:10px 4px 16px" tabindex="0" role="region" aria-label="Reels, scroll sideways">${it.map((v, i) => `<div style="flex:0 0 230px"><div style="border:9px solid #0b0f14;border-radius:34px;background:#0b0f14;overflow:hidden;box-shadow:0 26px 50px -28px rgba(0,0,0,.6)"><div style="position:relative;padding-top:177.78%;background:#000;border-radius:24px;overflow:hidden">${(PORTRAIT.has(v.kind) ? vFrame(v, i) : vFrame({ ...v, kind: v.kind }, i)).replace("padding-top:177.78%", "padding-top:0").replace("padding-top:56.25%", "padding-top:0").replace("position:relative;", "position:absolute;inset:0;")}</div></div>${v.caption ? `<div style="font-size:13px;margin-top:10px;text-align:center">${esc(v.caption)}</div>` : ""}</div>`).join("")}</div>` },
  { id: "alt", name: "Video and words", says: "each video beside its caption, flipping sides", body: (c, it, sk) => `<div style="display:grid;gap:36px">${c.map((x, i) => `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:28px;align-items:center"><div style="min-width:0;max-width:${PORTRAIT.has(it[i].kind) ? 320 : 640}px;${i % 2 ? "order:2" : ""}">${x}</div><div><h3 style="margin:0 0 8px;font-size:clamp(20px,2.4vw,28px)">${esc(it[i].caption || "Video " + (i + 1))}</h3><p style="margin:0;color:${sk.sub}">Add a sentence here about what this video shows.</p></div></div>`).join("")}</div>` },
  { id: "fan", name: "Tilted trio", says: "videos at playful angles that straighten on hover", body: (c) => `<style>.vfan>div{transition:transform .3s}.vfan>div:hover{transform:rotate(0) translateY(-6px)!important}@media (prefers-reduced-motion:reduce){.vfan>div{transition:none}}</style><div class="vfan" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:22px;align-items:start;padding:10px 0">${c.map((x, i) => `<div style="transform:rotate(${i % 2 ? 2 : -2}deg)">${x}</div>`).join("")}</div>` },
];
const tickerBody = (c: string[], it: VItem[], uid: string, dir: string, each: number, wide: number, narrow: number) => { const set = (hid: boolean) => c.map((x, i) => `<div${hid ? ' aria-hidden="true"' : ""} style="flex:0 0 ${PORTRAIT.has(it[i].kind) ? narrow : wide}px;margin-right:16px">${x}</div>`).join(""); const dur = Math.max(20, c.length * each);
  return `<style>@keyframes ${uid}{to{transform:translateX(-50%)}}.${uid}:hover .${uid}t{animation-play-state:paused}@media (prefers-reduced-motion:reduce){.${uid}{overflow-x:auto!important}.${uid}t{animation:none!important}}</style><div class="${uid}" style="overflow:hidden"><div class="${uid}t" style="display:flex;width:max-content;animation:${uid} ${dur}s linear infinite ${dir}">${set(false)}${set(true)}</div></div>`; };
const VLAYOUTS2: VLayout[] = [
  { id: "pair", name: "Side by side", says: "two big videos next to each other", body: (c) => `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:24px;align-items:start">${c.join("")}</div>` },
  { id: "compact", name: "Compact wall", says: "many small videos close together", body: (c) => `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px;align-items:start">${c.join("")}</div>` },
  { id: "herostrip", name: "Hero and strip", says: "one wide video on top and the rest in a strip below", body: (c) => `<div style="display:grid;gap:18px"><div style="max-width:880px;margin:0 auto;width:100%">${c[0]}</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;align-items:start">${c.slice(1).join("")}</div></div>` },
  { id: "list", name: "Playlist rows", says: "rows with a small video and its title, like a playlist", body: (c, it, sk) => `<div style="display:grid;gap:14px">${c.map((x, i) => `<div style="display:grid;grid-template-columns:minmax(150px,260px) 1fr;gap:18px;align-items:center"><div style="min-width:0">${x}</div><div><span style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:${sk.sub}">Video ${i + 1}</span><h3 style="margin:4px 0 0;font-size:clamp(17px,2vw,22px)">${esc(it[i].caption || "Video " + (i + 1))}</h3></div></div>`).join("")}</div>` },
  { id: "stairs", name: "Staircase", says: "videos stepping down like stairs", body: (c) => `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:20px;align-items:start">${c.map((x, i) => `<div style="margin-top:${(i % 3) * 28}px">${x}</div>`).join("")}</div>` },
  { id: "numbered", name: "Numbered", says: "each video with a big number beside it", body: (c) => `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:22px;align-items:start">${c.map((x, i) => `<div style="display:flex;gap:14px;align-items:flex-start"><span style="font-size:clamp(36px,5vw,56px);font-weight:800;line-height:1;color:${primary}">${String(i + 1).padStart(2, "0")}</span><div style="flex:1;min-width:0">${x}</div></div>`).join("")}</div>` },
  { id: "tworow", name: "Two-row swipe", says: "two rows you swipe sideways together", body: (c, it) => `<div style="display:grid;grid-auto-flow:column;grid-template-rows:repeat(2,auto);grid-auto-columns:${hasTall(it) ? 200 : 300}px;gap:14px;overflow-x:auto;padding-bottom:12px" tabindex="0" role="region" aria-label="Videos, scroll sideways">${c.join("")}</div>` },
  { id: "tickrev", name: "Slow reverse ticker", says: "big videos gliding the other way, slowly", body: (c, it, sk, uid) => tickerBody(c, it, uid, "reverse", 10, 400, 260) },
  { id: "mosaic", name: "Mosaic", says: "one big video with small ones filling the corners", body: (c) => `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;align-items:start"><div style="grid-column:span 2">${c[0]}</div>${c.slice(1).map((x) => `<div>${x}</div>`).join("")}</div>` },
  { id: "widenarrow", name: "Wide and narrow", says: "wide and narrow videos mixed in rows", body: (c) => `<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start">${c.map((x, i) => `<div style="flex:${i % 4 === 0 || i % 4 === 3 ? "2 1 380px" : "1 1 200px"};min-width:0">${x}</div>`).join("")}</div>` },
];
/** The reels gallery takes the layouts that suit tall videos; the YouTube gallery takes all twenty. */
const REEL_LAYOUTS = [0, 2, 3, 4, 5, 7, 9, 16, 15, 17].map((i) => [...VLAYOUTS, ...VLAYOUTS2][i]);

const videos = (layout: VLayout, skin: VSkin) => (p: Record<string, string>): Rendered => {
  const { items, bad } = videoList(p.urls ?? "");
  if (!items.length) return { error: "Paste at least one YouTube, Vimeo, Instagram or TikTok video address, one on each line." };
  if (bad.length) return { error: `These are not supported video addresses: ${bad.join(", ")}. Use YouTube, Vimeo, Instagram or TikTok links.` };
  const uid = "vd" + Math.random().toString(36).slice(2, 7); const title = (p.title ?? "").trim().slice(0, 80);
  const head = title ? `<h2 style="margin:0 0 24px;font-size:clamp(24px,3vw,34px);text-align:${align(p) === "center" ? "center" : "left"};color:${skin.fg}">${esc(title)}</h2>` : "";
  const cells = items.map((v, i) => skin.wrap(vFrame(v, i), v.caption, skin.sub));
  const body = layout.body(cells, items, skin, uid, (i) => items[i].caption);
  return { html: `<div style="padding:clamp(28px,5vw,56px) 24px;background:${skin.bg};color:${skin.fg}"><div style="max-width:1100px;margin:0 auto">${head}${body}</div></div>`, files: [] };
};
const VIDEOS_EL: ElementType = {
  key: "videos", label: "Video & reels gallery", category: "Media",
  hint: "Paste video links, one on each line (YouTube, Instagram Reels, TikTok, Vimeo). Add a short caption after a | sign if you like. 50 styles: pick a layout and a look. The pictures in the list use sample thumbnails; your page plays your real videos.",
  sample: { title: "Watch our latest videos", align: "left", urls: "https://www.youtube.com/watch?v=dQw4w9WgXcQ | Behind the scenes\nhttps://www.instagram.com/reel/Cabcde12345/ | Our newest reel\nhttps://www.youtube.com/watch?v=jNQXAC9IJRE | A quick tour\nhttps://www.instagram.com/reel/Cabcde12346/ | Meet the team\nhttps://www.youtube.com/watch?v=9bZkp7q19f0 | The big launch" },
  fields: [{ key: "title", label: "Heading (optional)", type: "text", placeholder: "Watch our latest videos" }, { key: "urls", label: "Video addresses, one on each line (address | caption)", type: "urls", placeholder: "https://www.youtube.com/watch?v=… | Caption" }, { key: "align", label: "Heading position", type: "select", options: ["left", "center"], default: "left" }],
  variants: VLAYOUTS.flatMap((l, li) => VSKINS.slice(0, 5).map((s, si): ElementVariant => ({ id: `s${String(li * 5 + si + 1).padStart(2, "0")}`, name: `${l.name} · ${s.name}`, description: `${l.says[0].toUpperCase()}${l.says.slice(1)}; ${s.says}.`, render: videos(l, s) }))),
};
/** Takes only the named kinds of link, so a reels gallery never ends up holding a YouTube video by mistake. */
const only = (kinds: string[], what: string, r: (p: Record<string, string>) => Rendered) => (p: Record<string, string>): Rendered => {
  const { items } = videoList(p.urls ?? "");
  if (items.some((v) => !kinds.includes(v.kind))) return { error: `This gallery only takes ${what} links. Use the Video & reels gallery to mix services.` };
  return r(p);
};
const galleryFields = (ph: string): ElementType["fields"] => [{ key: "title", label: "Heading (optional)", type: "text", placeholder: "Watch our latest videos" }, { key: "urls", label: "Video addresses, one on each line (address | caption)", type: "urls", placeholder: ph }, { key: "align", label: "Heading position", type: "select", options: ["left", "center"], default: "left" }];
const gallery = (layouts: VLayout[], prefix: string, kinds: string[], what: string): ElementVariant[] => layouts.flatMap((l, li) => VSKINS.map((s, si): ElementVariant => ({ id: `${prefix}${String(li * VSKINS.length + si + 1).padStart(3, "0")}`, name: `${l.name} · ${s.name}`, description: `${l.says[0].toUpperCase()}${l.says.slice(1)}; ${s.says}.`, render: only(kinds, what, videos(l, s)) })));
const REELS_EL: ElementType = {
  key: "reels", label: "Reels gallery (100 styles)", category: "Media",
  hint: "Paste Instagram Reel or TikTok links, one on each line. Add a short caption after a | sign if you like. 100 styles: 10 layouts, each in 10 looks. The list uses sample thumbnails; your page plays your real reels.",
  sample: { title: "Our latest reels", align: "left", urls: "https://www.instagram.com/reel/Cabcde12345/ | Behind the scenes\nhttps://www.tiktok.com/@name/video/7234567890123456789 | Quick tip\nhttps://www.instagram.com/reel/Cabcde12346/ | Meet the team\nhttps://www.tiktok.com/@name/video/7234567890123456790 | New arrivals\nhttps://www.instagram.com/reel/Cabcde12347/ | A day with us" },
  fields: galleryFields("https://www.instagram.com/reel/… | Caption"),
  variants: gallery(REEL_LAYOUTS, "r", ["instagram", "tiktok"], "Instagram Reel or TikTok"),
};
const YT_EL: ElementType = {
  key: "ytgallery", label: "YouTube gallery (200 styles)", category: "Media",
  hint: "Paste YouTube video links, one on each line. Add a short caption after a | sign if you like. 200 styles: 20 layouts, each in 10 looks. The list uses sample thumbnails; your page plays your real videos.",
  sample: { title: "Watch our latest videos", align: "left", urls: "https://www.youtube.com/watch?v=dQw4w9WgXcQ | Behind the scenes\nhttps://www.youtube.com/watch?v=jNQXAC9IJRE | A quick tour\nhttps://www.youtube.com/watch?v=9bZkp7q19f0 | The big launch\nhttps://www.youtube.com/watch?v=kJQP7kiw5Fk | Our story\nhttps://www.youtube.com/watch?v=M7lc1UVf-VE | Tips and tricks\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ | Customer stories" },
  fields: galleryFields("https://www.youtube.com/watch?v=… | Caption"),
  variants: gallery([...VLAYOUTS, ...VLAYOUTS2], "y", ["youtube"], "YouTube"),
};

/* ---------------- social feed (posts from many networks) ---------------- */
const FEED_NETS: { key: string; hosts: string[] }[] = [
  { key: "instagram", hosts: ["instagram.com"] }, { key: "tiktok", hosts: ["tiktok.com"] }, { key: "youtube", hosts: ["youtube.com", "youtu.be"] },
  { key: "facebook", hosts: ["facebook.com", "fb.watch", "fb.com"] }, { key: "x", hosts: ["x.com", "twitter.com"] }, { key: "threads", hosts: ["threads.net", "threads.com"] },
  { key: "pinterest", hosts: ["pinterest.com", "pin.it"] }, { key: "linkedin", hosts: ["linkedin.com"] },
];
type FeedItem = { key: string; label: string; icon: string; url: string; src: string | null; tall: boolean; caption: string };
/** One post per line: "address | short caption (optional)". Only the named networks are accepted. Instagram, TikTok and YouTube play inside the page (rebuilt into their own embed address); the others become a link card. */
function feedList(raw: string): { items: FeedItem[]; bad: string[] } {
  const items: FeedItem[] = []; const bad: string[] = [];
  for (const line of raw.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12)) {
    const [addr, ...rest] = line.split("|"); const u = parse(addr.trim()); const net = u ? FEED_NETS.find((n) => host(u, ...n.hosts)) : undefined;
    if (!u || !net) { bad.push(addr.trim().slice(0, 60)); continue; }
    const meta = NETWORKS.find((n) => n.key === net.key)!; const src = EMBED[net.key]?.to(u) ?? null;
    items.push({ key: net.key, label: meta.label, icon: meta.icon, url: u.href, src, tall: PORTRAIT.has(net.key), caption: rest.join("|").trim().slice(0, 90) });
  }
  return { items, bad };
}
const feedTile = (it: FeedItem, extra = "", hidden = false) => `<a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer"${hidden ? ' aria-hidden="true" tabindex="-1"' : ""} style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;min-height:170px;padding:18px;border:1px solid ${border};border-radius:16px;background:${surface};color:${text};text-decoration:none;box-sizing:border-box;${extra}"><span style="display:flex;align-items:center;gap:8px;font-weight:700;color:${primary}">${it.icon}${it.label}</span><span style="font-size:15px;line-height:1.4">${it.caption ? esc(it.caption) : "See this post"}</span><span style="font-size:13px;color:${muted}">View post &rarr;</span></a>`;
const feedPost = (it: FeedItem, i: number) => it.src
  ? `<div>${vFrame({ kind: it.key, src: it.src }, i)}${it.caption ? `<p style="margin:8px 2px 0;font-size:14px;color:${muted}">${esc(it.caption)}</p>` : ""}</div>` : feedTile(it);
const feed = (mode: "swipe" | "marquee" | "marquee2" | "grid" | "masonry" | "stories" | "featured" | "profile") => (p: Record<string, string>): Rendered => {
  const { items, bad } = feedList(p.urls ?? "");
  if (!items.length) return { error: "Paste at least one post address from Instagram, TikTok, YouTube, Facebook, X, Threads, Pinterest or LinkedIn, one on each line." };
  if (bad.length) return { error: `These are not supported addresses: ${bad.join(", ")}. Use links from Instagram, TikTok, YouTube, Facebook, X, Threads, Pinterest or LinkedIn.` };
  const id = "fd" + Math.random().toString(36).slice(2, 7); const title = (p.title ?? "").trim().slice(0, 80);
  const head = title && mode !== "profile" ? `<h2 style="margin:0 0 24px;font-size:clamp(24px,3vw,34px);text-align:${align(p)}">${esc(title)}</h2>` : "";
  const secs = ({ slow: 9, medium: 5.5, fast: 3 } as Record<string, number>)[p.speed] ?? 5.5; const dur = Math.max(14, Math.round(items.length * secs));
  const row = (list: FeedItem[], dir: "normal" | "reverse") => { const set = (hid: boolean) => list.map((it) => feedTile(it, "flex:0 0 260px;margin-right:16px", hid)).join("");
    return `<div class="${id}" style="overflow:hidden"><div class="${id}t" style="display:flex;width:max-content;animation:${id} ${dur}s linear infinite ${dir}">${set(false)}${set(true)}</div></div>`; };
  const css = `<style>@keyframes ${id}{to{transform:translateX(-50%)}}.${id}:hover .${id}t{animation-play-state:paused}@media (prefers-reduced-motion:reduce){.${id}{overflow-x:auto!important}.${id}t{animation:none!important}}</style>`;
  const rail = (inner: string, label: string) => `<div style="display:flex;gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:12px" tabindex="0" role="region" aria-label="${label}, scroll sideways">${inner}</div>`;
  let body = "";
  if (mode === "swipe") body = rail(items.map((it, i) => `<div style="flex:0 0 ${it.tall ? "min(300px,78%)" : "min(420px,86%)"};scroll-snap-align:start">${feedPost(it, i)}</div>`).join(""), "Social posts");
  else if (mode === "marquee") body = css + row(items, "normal");
  else if (mode === "marquee2") { const h = Math.ceil(items.length / 2); const a = items.slice(0, h), b = items.slice(h).length ? items.slice(h) : items; body = css + `<div style="display:grid;gap:16px">${row(a, "normal")}${row(b, "reverse")}</div>`; }
  else if (mode === "grid") body = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(${items.some((x) => x.tall) ? 220 : 280}px,1fr));gap:16px;align-items:start">${items.map(feedPost).join("")}</div>`;
  else if (mode === "masonry") body = `<div style="columns:260px;column-gap:16px">${items.map((it, i) => `<div style="break-inside:avoid;margin-bottom:16px">${feedPost(it, i)}</div>`).join("")}</div>`;
  else if (mode === "stories") body = `<div style="display:flex;gap:18px;overflow-x:auto;padding:6px 2px 12px" tabindex="0" role="region" aria-label="Social stories, scroll sideways">${items.map((it) => `<a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer" style="flex:0 0 auto;width:92px;text-align:center;text-decoration:none;color:${text}"><span style="display:grid;place-items:center;width:84px;height:84px;margin:0 auto 8px;border-radius:50%;background:conic-gradient(${primary},${border},${primary});padding:3px"><span style="display:grid;place-items:center;width:100%;height:100%;border-radius:50%;background:${bg};color:${primary}">${it.icon}</span></span><span style="display:block;font-size:13px;line-height:1.3">${esc(it.caption.slice(0, 22) || it.label)}</span></a>`).join("")}</div>`;
  else if (mode === "featured") body = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;align-items:start"><div style="grid-column:span 2;min-width:0;max-width:${items[0].tall ? "340px" : "none"}">${feedPost(items[0], 0)}</div><div style="display:grid;gap:12px;min-width:0">${items.slice(1).map((it) => feedTile(it, "min-height:0")).join("") || `<p style="color:${muted};margin:0">Add more posts to fill this list.</p>`}</div></div>`;
  else { const prof = safeUrl(p.profile); const name = title || "Follow us";
    body = `<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:22px"><span style="display:grid;place-items:center;width:64px;height:64px;border-radius:50%;background:${surface};border:1px solid ${border};color:${primary}">${items[0].icon}</span><div style="flex:1;min-width:180px"><h2 style="margin:0;font-size:clamp(22px,2.6vw,30px)">${esc(name)}</h2><p style="margin:2px 0 0;color:${muted}">Latest posts</p></div>${prof !== "#" ? `<a href="${esc(prof)}"${ext(prof)} style="${base};background:${primary};color:#fff;border-radius:999px">Follow</a>` : ""}</div>${rail(items.map((it, i) => `<div style="flex:0 0 ${it.tall ? "min(260px,70%)" : "min(340px,80%)"};scroll-snap-align:start">${feedPost(it, i)}</div>`).join(""), "Social posts")}`; }
  return { html: wrap(head + body, { ...p, align: "left" }, "32px 24px"), files: [] };
};
const FEED_EL: ElementType = {
  key: "feed", label: "Social feed", category: "Social",
  sample: { title: "Follow us @yourname", profile: "https://instagram.com/yourname", urls: "https://www.youtube.com/watch?v=jNQXAC9IJRE | Our first video\nhttps://www.instagram.com/reel/Cabcde12345/ | Behind the scenes reel\nhttps://www.tiktok.com/@name/video/7234567890123456789 | Quick tip of the day\nhttps://www.youtube.com/watch?v=kJQP7kiw5Fk | Watch the full story\nhttps://www.facebook.com/page/posts/1 | Our grand opening weekend\nhttps://x.com/name/status/1 | Behind the scenes with the team\nhttps://www.linkedin.com/posts/name-1 | We are hiring" }, hint: "Paste post links, one on each line. Add a short caption after a | sign if you like. Instagram, TikTok and YouTube play inside the page; the other networks show a link card. The page cannot read your account by itself, so you choose which posts to show.",
  fields: [{ key: "title", label: "Heading (optional)", type: "text", placeholder: "Follow us @yourname" }, { key: "urls", label: "Post addresses, one on each line (address | caption)", type: "urls", placeholder: "https://www.instagram.com/reel/… | Behind the scenes" },
    { key: "profile", label: "Your profile link for the Follow button (optional)", type: "url", placeholder: "https://instagram.com/yourname" }, { key: "speed", label: "Scrolling speed (moving styles)", type: "select", options: ["slow", "medium", "fast"], default: "medium" }],
  variants: [
    { id: "fd1", name: "Swipe carousel", description: "A row you swipe or scroll sideways, each post snaps into place.", render: feed("swipe") },
    { id: "fd2", name: "Auto-scrolling ticker", description: "Cards glide by on their own and pause when the pointer is over them.", render: feed("marquee") },
    { id: "fd3", name: "Two-row ticker", description: "Two rows gliding in opposite directions.", render: feed("marquee2") },
    { id: "fd4", name: "Grid", description: "All the posts in an even grid.", render: feed("grid") },
    { id: "fd5", name: "Masonry columns", description: "Posts of different heights packed in columns.", render: feed("masonry") },
    { id: "fd6", name: "Stories row", description: "Round story-style bubbles with a ring, each opens the post.", render: feed("stories") },
    { id: "fd7", name: "Featured post and list", description: "One big post beside a short list.", render: feed("featured") },
    { id: "fd8", name: "Profile header and carousel", description: "Your name and a Follow button above a swipe row.", render: feed("profile") },
  ],
};

/* ---------------- map ---------------- */
/** A Google Maps embed needs no key when built from an address or a pasted maps link. Only google.com/maps addresses and plain addresses are accepted. */
function mapSrc(raw: string): string | null {
  const t = raw.trim(); if (!t) return null;
  const u = /^https?:\/\//i.test(t) ? parse(t) : null;
  if (u) {
    if (!host(u, "google.com", "maps.app.goo.gl", "goo.gl") ) return null;
    const q = u.searchParams.get("q") ?? u.pathname.match(/\/maps\/place\/([^/@]+)/)?.[1]?.replace(/\+/g, " ");
    if (!q) return null; try { return `https://www.google.com/maps?q=${encodeURIComponent(decodeURIComponent(q))}&output=embed`; } catch { return null; }
  }
  if (t.length < 4 || t.length > 200 || /[<>"]/.test(t)) return null;
  return `https://www.google.com/maps?q=${encodeURIComponent(t)}&output=embed`;
}
const MAPDRAW = (h: number) => `<div role="img" aria-label="Map preview" style="position:relative;height:${h}px;border-radius:14px;overflow:hidden;background:#e8eef0"><svg width="100%" height="100%" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="200" fill="#e8eef0"/><path d="M0 150 Q120 110 230 140 T400 100 V200 H0Z" fill="#cfe3ee"/><rect x="250" y="20" width="110" height="60" rx="8" fill="#d7e8d0"/><g stroke="#fff" stroke-width="9" fill="none"><path d="M-10 60 L410 90"/><path d="M120 -10 L160 210"/><path d="M300 -10 L240 210"/></g><g stroke="#f6d68a" stroke-width="5" fill="none"><path d="M-10 120 L410 40"/></g><g fill="#fff" opacity=".7"><rect x="170" y="20" width="50" height="28" rx="4"/><rect x="40" y="80" width="60" height="30" rx="4"/><rect x="320" y="110" width="50" height="30" rx="4"/></g></svg><svg width="34" height="44" viewBox="0 0 34 44" aria-hidden="true" style="position:absolute;left:50%;top:50%;margin:-40px 0 0 -17px"><path d="M17 43C17 43 2 27 2 16a15 15 0 0 1 30 0c0 11-15 27-15 27Z" fill="#e5483b"/><circle cx="17" cy="16" r="6" fill="#fff"/></svg></div>`;
const mapFrame = (src: string, h: number, name: string) => POSTERS ? MAPDRAW(h) : `<iframe src="${esc(src)}" title="Map: ${esc(name)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" style="display:block;width:100%;height:${h}px;border:0;border-radius:14px;background:${surface}"></iframe>`;
const details = (p: Record<string, string>) => {
  const n = (p.name ?? "").trim(), a = (p.address ?? "").trim().replace(/^https?:\/\/\S+$/i, ""), ph = (p.phone ?? "").trim(), hrs = (p.hours ?? "").trim();
  return `<div style="display:grid;gap:10px;align-content:center"><h2 style="margin:0;font-size:clamp(22px,2.6vw,30px)">${esc(n || "Find us")}</h2>${a ? `<p style="margin:0">${esc(a)}</p>` : ""}${ph ? `<p style="margin:0"><a href="tel:${esc(ph.replace(/[^+\d]/g, ""))}" style="color:${primary}">${esc(ph)}</a></p>` : ""}${hrs ? `<p style="margin:0;color:${muted}">${esc(hrs)}</p>` : ""}<a href="${esc(safeUrl(mapSrc(p.address ?? "")?.replace("&output=embed", "") ?? ""))}" target="_blank" rel="noopener noreferrer" style="color:${primary};font-weight:600">Get directions</a></div>`;
};
const map = (layout: "full" | "split" | "cards" | "overlay" | "dark" | "right") => (p: Record<string, string>): Rendered => {
  const first = (p.address ?? "").split("\n")[0] ?? ""; const src = mapSrc(layout === "cards" ? first : p.address ?? "");
  if (!src) return { error: "Type an address, or paste a Google Maps link, for example https://www.google.com/maps/place/…" };
  const name = (p.name ?? "").trim() || "location";
  if (layout === "overlay") return { html: wrap(`<div style="position:relative">${mapFrame(src, 460, name)}<div style="position:absolute;left:20px;top:20px;max-width:min(320px,calc(100% - 40px));padding:18px 20px;border-radius:16px;background:${bg};color:${text};box-shadow:0 10px 30px rgba(0,0,0,.18)">${details(p)}</div></div>`, p, "24px"), files: [] };
  if (layout === "dark") return { html: wrap(`<div style="border-radius:20px;overflow:hidden;background:#12161f;color:#fff">${mapFrame(src, 360, name).replace("border-radius:14px", "border-radius:0")}<div style="padding:20px 24px;display:flex;flex-wrap:wrap;gap:12px 32px;align-items:center;justify-content:space-between"><div style="font-size:20px;font-weight:700">${esc((p.name ?? "").trim() || "Find us")}</div><div style="color:#b9c0cf">${esc((p.address ?? "").split("\n")[0].replace(/^https?:\/\/\S+$/i, ""))}${(p.hours ?? "").trim() ? " · " + esc(p.hours.trim()) : ""}</div></div></div>`, p, "24px"), files: [] };
  if (layout === "right") return { html: wrap(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px;align-items:stretch"><div style="min-width:0">${mapFrame(src, 380, name)}</div><div style="min-width:0">${details(p)}</div></div>`, p, "40px 24px"), files: [] };
  if (layout === "full") return { html: wrap(mapFrame(src, 440, name), p, "24px"), files: [] };
  if (layout === "split") return { html: wrap(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px;align-items:stretch"><div style="min-width:0">${details(p)}</div><div style="min-width:0">${mapFrame(src, 380, name)}</div></div>`, p, "40px 24px"), files: [] };
  const places = (p.address ?? "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 6);
  return { html: wrap(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px">${places.map((pl, i) => { const s2 = mapSrc(pl); return s2 ? `<div style="border:1px solid ${border};border-radius:16px;overflow:hidden;background:${surface}">${mapFrame(s2, 200, pl).replace("border-radius:14px", "border-radius:0")}<div style="padding:14px"><b>${esc(i === 0 && (p.name ?? "").trim() ? p.name.trim() : "Location " + (i + 1))}</b><div style="color:${muted};font-size:14px">${esc(pl.replace(/^https?:\/\/\S+$/i, "Map link"))}</div></div></div>` : ""; }).join("")}</div>`, p, "32px 24px"), files: [] };
};
const MAP_EL: ElementType = {
  key: "map", label: "Google map", category: "Maps", sample: { name: "Our studio", address: "12 Example Street, Austin, Texas", phone: "+1 555 0100", hours: "Mon to Fri, 9 to 5" }, hint: "Type an address or paste a Google Maps link. For several locations, use the third style and put one address on each line.",
  fields: [{ key: "name", label: "Place name (optional)", type: "text", placeholder: "Our studio" }, { key: "address", label: "Address or Google Maps link (one per line for several places)", type: "urls", placeholder: "12 Example Street, Austin, Texas" }, { key: "phone", label: "Phone (optional)", type: "text" }, { key: "hours", label: "Opening hours (optional)", type: "text", placeholder: "Mon to Fri, 9 to 5" }],
  variants: [
    { id: "p1", name: "Full width map", description: "A wide interactive map.", render: map("full") },
    { id: "p2", name: "Split: details and map", description: "Your address, phone and hours beside the map.", render: map("split") },
    { id: "p3", name: "Location cards", description: "One small map card for each address (up to 6).", render: map("cards") },
    { id: "p4", name: "Map with floating card", description: "Your details sit in a card on top of the map.", render: map("overlay") },
    { id: "p5", name: "Dark footer bar", description: "A rounded map with a dark bar for name, address and hours.", render: map("dark") },
    { id: "p6", name: "Map left, details right", description: "The map first, your details beside it.", render: map("right") },
  ],
};

/* ---------------- forms ---------------- */
/** Two ways to connect a form. "email app": the form opens the visitor's email app with the message filled in (nothing is stored). "form service": the form posts to a form-collection service the person signs up for
    (Formspree, Web3Forms, Getform, FormSubmit, Basin, FormBold, Zapier or Make webhooks). The service stores the message and emails the owner. Only those named hosts over https are accepted. */
const FORM_HOSTS = ["formspree.io", "getform.io", "api.web3forms.com", "formsubmit.co", "usebasin.com", "formbold.com", "submit-form.com", "hooks.zapier.com", "hook.make.com", "hook.eu1.make.com", "hook.eu2.make.com", "hook.us1.make.com", "hook.us2.make.com"];
type FormField = [string, string, string, boolean];
const FORM_KINDS: Record<string, { title: string; button: string; fields: FormField[] }> = {
  contact: { title: "Send us a message", button: "Send message", fields: [["name", "Your name", "text", true], ["email", "Your email", "email", true], ["message", "Message", "textarea", true]] },
  newsletter: { title: "Get our newsletter", button: "Subscribe", fields: [["email", "Your email", "email", true]] },
  demo: { title: "Request a demo", button: "Request a demo", fields: [["name", "Your name", "text", true], ["email", "Work email", "email", true], ["company", "Company", "text", false], ["message", "What would you like to see?", "textarea", false]] },
  booking: { title: "Book a visit", button: "Book now", fields: [["name", "Your name", "text", true], ["email", "Your email", "email", true], ["date", "Preferred date", "date", true], ["message", "Anything we should know?", "textarea", false]] },
  quote: { title: "Ask for a quote", button: "Ask for a quote", fields: [["name", "Your name", "text", true], ["email", "Your email", "email", true], ["message", "What do you need?", "textarea", true]] },
  support: { title: "Get support", button: "Send request", fields: [["name", "Your name", "text", true], ["email", "Your email", "email", true], ["topic", "What do you need help with?", "text", true], ["message", "Describe the problem", "textarea", true]] },
  feedback: { title: "Share your feedback", button: "Send feedback", fields: [["name", "Your name (optional)", "text", false], ["email", "Your email (optional)", "email", false], ["message", "Your feedback", "textarea", true]] },
  rsvp: { title: "Reserve your place", button: "RSVP", fields: [["name", "Your name", "text", true], ["email", "Your email", "email", true], ["guests", "Number of guests", "number", true], ["message", "Dietary needs or notes", "textarea", false]] },
  callback: { title: "Request a call back", button: "Call me back", fields: [["name", "Your name", "text", true], ["phone", "Phone number", "tel", true], ["time", "Best time to call", "text", false]] },
  waitlist: { title: "Join the waiting list", button: "Join the list", fields: [["name", "Your name", "text", false], ["email", "Your email", "email", true]] },
};
const EMAIL_RE = /^[^\s@"'<>]+@[^\s@"'<>]+\.[a-z]{2,}$/i;
/** Where the form sends its answers, or a plain-words error. */
function formTarget(p: Record<string, string>): { action: string; method: string; extra: string; note: string } | { error: string } {
  if (p.connect === "form service") {
    const u = parse(p.endpoint ?? "");
    if (!u || u.protocol !== "https:" || !host(u, ...FORM_HOSTS)) return { error: "Paste the form address your form service gave you (it starts with https://formspree.io/…, https://api.web3forms.com/…, https://getform.io/…, https://formsubmit.co/… and so on)." };
    const key = (p.key ?? "").trim(); const thanks = safeUrl(p.thanks);
    const extra = `<input type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;opacity:0;height:0;width:0">`
      + (/^[\w-]{8,64}$/.test(key) ? `<input type="hidden" name="access_key" value="${esc(key)}">` : "")
      + (thanks !== "#" ? `<input type="hidden" name="_next" value="${esc(thanks)}"><input type="hidden" name="redirect" value="${esc(thanks)}">` : "");
    return { action: esc(u.href), method: "post", extra, note: "Your message is sent securely and the team is notified by email." };
  }
  const to = (p.to ?? "").trim(); if (!EMAIL_RE.test(to)) return { error: "Type the email address that should receive the messages." };
  return { action: `mailto:${esc(to)}?subject=${encodeURIComponent((p.title ?? "").trim() || "Website message")}`, method: "post", extra: ` `, note: MAILTO_NOTE };
}
const ph = (label: string, style: string) => `<div role="img" aria-label="Placeholder ${label}" style="background:${surface};${style}"></div>`;
const form = (layout: "minimal" | "split" | "card" | "inline" | "dark" | "twocol" | "imgleft" | "imgright" | "imgbg" | "imgtop" | "imground") => (p: Record<string, string>): Rendered => {
  const t = formTarget(p); if ("error" in t) return t;
  const k = FORM_KINDS[p.kind] ?? FORM_KINDS.contact; const title = (p.title ?? "").trim().slice(0, 80) || k.title; const button = (p.button ?? "").trim().slice(0, 40) || k.button;
  const id = "f" + Math.random().toString(36).slice(2, 7); const dark = layout === "dark";
  const fg = dark ? bg : text, mu = dark ? "rgba(255,255,255,.72)" : muted, field = dark ? "rgba(255,255,255,.1)" : bg, line = dark ? "rgba(255,255,255,.28)" : border;
  const input = `width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid ${line};border-radius:10px;font:inherit;background:${field};color:${fg}`;
  const list: FormField[] = [...k.fields]; if (p.phone === "yes" && !list.some((f) => f[0] === "phone")) list.splice(list.length > 1 ? list.length - 1 : list.length, 0, ["phone", "Phone number", "tel", false]);
  const cell = (key: string, label: string, type: string, req: boolean) => `<div style="display:grid;gap:6px${type === "textarea" && layout === "twocol" ? ";grid-column:1/-1" : ""}"><label for="${id}-${key}" style="font-weight:600;font-size:14px">${label}${req ? " *" : ""}</label>${type === "textarea" ? `<textarea id="${id}-${key}" name="${key}" rows="4"${req ? " required" : ""} style="${input}"></textarea>` : `<input id="${id}-${key}" name="${key}" type="${type}"${type === "number" ? ' min="1"' : ""}${req ? " required" : ""}${type === "email" ? ' autocomplete="email"' : type === "tel" ? ' autocomplete="tel"' : ""} style="${input}">`}</div>`;
  const consent = p.consent === "yes" ? `<label style="display:flex;gap:10px;align-items:flex-start;font-size:14px;color:${mu};${layout === "twocol" ? "grid-column:1/-1" : ""}"><input type="checkbox" name="consent" value="yes" required style="margin-top:3px"> <span>I agree to be contacted about my request. *</span></label>` : "";
  const btn = `<button type="submit" style="${base};background:${dark ? bg : primary};color:${dark ? text : "#fff"};border:0;border-radius:999px;cursor:pointer;justify-self:start;font:inherit;font-weight:600">${esc(button)}</button>`;
  const noteP = `<p style="margin:0;font-size:13px;color:${mu};${layout === "twocol" ? "grid-column:1/-1" : ""}">${t.note}</p>`;
  const grid = layout === "twocol" ? "grid-template-columns:repeat(auto-fit,minmax(220px,1fr))" : "";
  const inner = layout === "inline"
    ? `<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end">${list.map((f) => `<div style="flex:1 1 200px">${cell(...f)}</div>`).join("")}<div>${btn}</div></div>${consent}${noteP}`
    : list.map((f) => cell(...f)).join("") + consent + btn + noteP;
  const f = `<form action="${t.action}" method="${t.method}"${t.action.startsWith("mailto:") ? ' enctype="text/plain"' : ""} style="display:grid;gap:14px;position:relative;${grid}">${t.extra.trim()}${inner}</form>`;
  const h = `<h2 style="margin:0 0 6px;font-size:clamp(22px,2.8vw,32px)">${esc(title)}</h2>`;
  if (layout === "split") return { html: wrap(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:32px;align-items:start;text-align:left"><div>${h}<p style="color:${muted}">Tell us a little and we will reply by email.</p></div><div>${f}</div></div>`, p, "56px 24px"), files: [] };
  if (layout === "card") return { html: wrap(`<div style="max-width:560px;margin:0 auto;text-align:left;background:${surface};border:1px solid ${border};border-radius:20px;padding:28px">${h}${f}</div>`, p, "40px 24px"), files: [] };
  if (layout === "dark") return { html: `<div style="padding:56px 24px;background:${text};color:${bg}"><div style="max-width:620px;margin:0 auto;text-align:left">${h}${f}</div></div>`, files: [] };
  if (layout === "imgleft" || layout === "imgright") return { html: wrap(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:36px;align-items:center;text-align:left"><div style="min-width:0;${layout === "imgright" ? "order:2" : ""}">${ph("form picture", "aspect-ratio:4/5;border-radius:28px;width:100%")}</div><div style="min-width:0">${h}${f}</div></div>`, p, "48px 24px"), files: [] };
  if (layout === "imgbg") return { html: `<div style="position:relative;padding:64px 24px;overflow:hidden">${ph("form background picture", "position:absolute;inset:0;border:0")}<div aria-hidden="true" style="position:absolute;inset:0;background:rgba(10,14,20,.55)"></div><div style="position:relative;max-width:520px;margin:0 auto;text-align:left;background:${bg};color:${text};border-radius:24px;padding:28px;box-shadow:0 30px 60px -30px rgba(0,0,0,.6)">${h}${f}</div></div>`, files: [] };
  if (layout === "imgtop") return { html: wrap(`<div style="max-width:560px;margin:0 auto;text-align:left;border:1px solid ${border};border-radius:24px;overflow:hidden;background:${bg}">${ph("form header picture", "aspect-ratio:16/7;width:100%;border:0")}<div style="padding:26px 28px 30px">${h}${f}</div></div>`, p, "40px 24px"), files: [] };
  if (layout === "imground") return { html: wrap(`<div style="max-width:520px;margin:0 auto;text-align:center">${ph("round photo", "width:112px;height:112px;border-radius:50%;margin:0 auto 14px")}<div style="text-align:left">${h}${f}</div></div>`, p, "48px 24px"), files: [] };
  if (layout === "twocol") return { html: wrap(`<div style="max-width:760px;margin:0 auto;text-align:left">${h}<div style="height:12px"></div>${f}</div>`, p, "48px 24px"), files: [] };
  if (layout === "inline") return { html: wrap(`<div style="max-width:860px;margin:0 auto;text-align:left">${h}<div style="height:10px"></div>${f}</div>`, p, "40px 24px"), files: [] };
  return { html: wrap(`<div style="max-width:520px;margin:0 auto;text-align:left">${h}${f}</div>`, p, "40px 24px"), files: [] };
};
const FORM_EL: ElementType = {
  key: "form", label: "Form", category: "Forms", sample: { to: "hello@example.com" },
  hint: "Choose how the answers reach you. Email app: the visitor's email app opens with the message ready (nothing is stored). Form service: sign up free at Formspree, Web3Forms, Getform or FormSubmit, paste the form address they give you, and the service stores every message and emails you.",
  fields: [{ key: "kind", label: "Kind of form", type: "select", options: Object.keys(FORM_KINDS), default: "contact" },
    { key: "connect", label: "How answers reach you", type: "select", options: ["email app", "form service"], default: "email app" },
    { key: "to", label: "Email that receives messages (for email app)", type: "text", placeholder: "hello@yourbusiness.com" },
    { key: "endpoint", label: "Form service address (for form service)", type: "url", placeholder: "https://formspree.io/f/your-id" },
    { key: "key", label: "Access key (Web3Forms only, optional)", type: "text" },
    { key: "thanks", label: "Thank-you page after sending (optional)", type: "url", placeholder: "thanks.html" },
    { key: "phone", label: "Also ask for a phone number?", type: "select", options: ["no", "yes"], default: "no" },
    { key: "consent", label: "Add a consent checkbox?", type: "select", options: ["no", "yes"], default: "no" },
    { key: "title", label: "Heading (optional)", type: "text" }, { key: "button", label: "Button text (optional)", type: "text" }],
  variants: [
    { id: "f1", name: "Minimal", description: "A simple centred form.", render: form("minimal") },
    { id: "f2", name: "Split", description: "Heading on the left, form on the right.", render: form("split") },
    { id: "f3", name: "Card", description: "The form inside a soft card.", render: form("card") },
    { id: "f4", name: "One row", description: "Fields and button side by side, best for newsletters.", render: form("inline") },
    { id: "f5", name: "Dark panel", description: "A dark band with light text.", render: form("dark") },
    { id: "f6", name: "Two columns", description: "Short fields side by side, message across the full width.", render: form("twocol") },
    { id: "f7", name: "Picture left", description: "A tall picture on the left, the form on the right.", render: form("imgleft") },
    { id: "f8", name: "Picture right", description: "The form on the left, a tall picture on the right.", render: form("imgright") },
    { id: "f9", name: "Over a full picture", description: "A photo fills the band and the form sits on it in a white card.", render: form("imgbg") },
    { id: "f10", name: "Picture on top", description: "A wide picture across the top of a form card.", render: form("imgtop") },
    { id: "f11", name: "Round photo", description: "A round photo above the heading, then the form.", render: form("imground") },
  ],
};

/* ---------------- utility ---------------- */
const DIVIDER: ElementType = {
  key: "divider", label: "Divider", category: "Utility", fields: [],
  variants: [
    { id: "d1", name: "Thin line", description: "A light line across the page.", render: () => ({ html: `<div style="padding:8px 24px;background:${bg}"><hr style="max-width:1100px;margin:0 auto;border:0;border-top:1px solid ${border}"></div>`, files: [] }) },
    { id: "d2", name: "Short rule", description: "A short, bold line.", render: () => ({ html: `<div style="padding:16px 24px;background:${bg}"><hr style="width:64px;margin:0 auto;border:0;border-top:4px solid ${primary};border-radius:4px"></div>`, files: [] }) },
    { id: "d3", name: "Dotted line", description: "A dotted line across the page.", render: () => ({ html: `<div style="padding:8px 24px;background:${bg}"><hr style="max-width:1100px;margin:0 auto;border:0;border-top:2px dotted ${border}"></div>`, files: [] }) },
  ],
};
const SPACER: ElementType = {
  key: "spacer", label: "Spacer", category: "Utility", fields: [],
  variants: [["s1", "Small", 32], ["s2", "Medium", 72], ["s3", "Large", 128]].map(([id, name, h]) => ({ id: id as string, name: name as string, description: `${h}px of empty space.`, render: (): Rendered => ({ html: `<div aria-hidden="true" style="height:${h}px;background:${bg}"></div>`, files: [] }) })),
};

/** A video file for a <video> element (a background video): an https address or a path on the site, ending .mp4, .webm, .mov or .m4v; null for anything else. */
export function videoFile(raw: string): string | null {
  const s = raw.trim(); if (!s || s.length > 500 || /["'<>\s\\]/.test(s)) return null;
  const path = s.split(/[?#]/)[0];
  if (!/\.(mp4|webm|mov|m4v)$/i.test(path)) return null;
  if (/^https:\/\//i.test(s)) { try { return new URL(s).protocol === "https:" ? s : null; } catch { return null; } }
  return /^[a-z0-9][\w./-]*$/i.test(s) && !s.includes("..") ? s : null;
}

/** The embed address for a pasted link from any of the supported services (to change a video or player that is already on the page), or null. */
export function embedSrc(raw: string): string | null {
  const u = parse(raw); if (!u) return null;
  for (const e of Object.values(EMBED)) { const s = e.to(u); if (s) return s; }
  return null;
}

export const ELEMENT_LIBRARY: ElementType[] = [
  BUTTON, PICTURE,
  embedType("youtube", "Paste the video's address from the browser."), embedType("vimeo", "Paste the video's address."),
  embedType("spotify", "Paste a track, album, playlist or podcast link."), embedType("soundcloud", "Paste a track link."),
  embedType("applemusic", "Paste an album or playlist link."), embedType("podcasts", "Paste a show or episode link."),
  embedType("instagram", "Paste the address of a Reel or post (the account must be public)."), embedType("tiktok", "Paste the address of a TikTok video."),
  VIDEOS_EL, REELS_EL, YT_EL, SOCIAL, FEED_EL, LIVEFEED_EL, ICONS_EL, MAP_EL, FORM_EL, DIVIDER, SPACER,
];

/** Checks the person's details and returns the HTML (and any new files) for one element, or a plain-words error. */
export function renderElement(type: string, variant: string, params: Record<string, string>, taken: Set<string>): Rendered {
  const t = ELEMENT_LIBRARY.find((x) => x.key === type); const v = t?.variants.find((x) => x.id === variant);
  if (!t || !v) return { error: "That element was not found." };
  const p: Record<string, string> = {}; for (const f of t.fields) p[f.key] = String(params[f.key] ?? f.default ?? "").slice(0, 1500);
  return v.render(p, taken);
}
/** A picture of one style for the picker: the style drawn with the type's example answers (or its defaults). Styles that need a real address (a video, a map) or add files have none. */
const drawn = (t: ElementType, v: ElementVariant): string | undefined => {
  POSTERS = true;
  try { const p: Record<string, string> = {}; for (const f of t.fields) p[f.key] = String(t.sample?.[f.key] ?? f.default ?? ""); const r = v.render(p, new Set()); return "html" in r && !r.files.length ? r.html : undefined; } catch { return undefined; } finally { POSTERS = false; }
};
export const elementMeta = () => ELEMENT_LIBRARY.map((t) => ({ key: t.key, label: t.label, category: t.category, hint: t.hint ?? "", fields: t.fields, variants: t.variants.map((v) => ({ id: v.id, name: v.name, description: v.description, html: drawn(t, v) })) }));
