import { z } from "zod";
import { parseDocument } from "htmlparser2";
import type { AnyNode, Element } from "domhandler";
import type { DraftFile } from "@/db/schema";
import { embedSrc } from "./elements";
import { pageCss, topRules } from "./formstyle";

/* "Use a video instead": a picture on the page (a banner photo, a background picture) becomes a video, from a YouTube or Vimeo link,
   a link to a video file (.mp4 / .webm), or a video file uploaded from the computer (kept in the draft under videos/).
   - background: plays by itself, silent, looping, with no controls (the usual banner video);
   - player: shows a play button, with sound.
   A picture (<img>) is swapped for the video in its place, keeping its class, id, size and style; the picture is kept on the video
   (data-cms-was) so "Use the picture again" brings it back exactly, and it is the still frame shown before a video file plays.
   The website's own rules for that picture ("img" in its CSS) are copied for the video into one <style data-cms-videos> block.
   A block with a background picture keeps it, and gets the video behind its content, covering it. */

export const VIDEO_MODES = ["background", "player"] as const;
export type VideoMode = (typeof VIDEO_MODES)[number];
export const VIDEO_MAX_BYTES = 6_000_000;
export const videoUploadSchema = z.object({
  name: z.string().max(80).default("video"),
  type: z.enum(["video/mp4", "video/webm"]),
  b64: z.string().min(8).max(Math.ceil(VIDEO_MAX_BYTES / 3) * 4 + 4).regex(/^[A-Za-z0-9+/=]+$/),
});
export type VideoUpload = z.infer<typeof videoUploadSchema>;

type Result = { ok: true; files: DraftFile[] } | { ok: false; error: string };
const isEl = (n: AnyNode): n is Element => n.type === "tag" || n.type === "script" || n.type === "style";
const at = (n: AnyNode) => n as unknown as { startIndex: number | null; endIndex: number | null };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The element at the editor's path (each step checked against its tag name). */
function find(html: string, path: number[], tags: string[]): Element | null {
  if (!path.length || path.length !== tags.length || path.length > 40) return null;
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  const body = (function f(ns: AnyNode[]): Element | null { for (const n of ns) { if (!isEl(n)) continue; if (n.name === "body") return n; const r = f(n.children); if (r) return r; } return null; })(doc.children);
  let cur = body; if (!cur) return null;
  for (let d = 0; d < path.length; d++) { const next: Element | undefined = cur.children.filter(isEl)[path[d]]; if (!next || next.name !== tags[d]) return null; cur = next; }
  return cur;
}
/** Where an element's opening tag ends. */
function openEnd(html: string, start: number): number {
  let q = "", i = start; for (; i < html.length; i++) { const ch = html[i]; if (q) { if (ch === q) q = ""; } else if (ch === '"' || ch === "'") q = ch; else if (ch === ">") break; }
  return i;
}
const attr = (e: Element, n: string) => e.attribs[n] ?? "";

/** What a pasted address or an uploaded file plays: a video file, or a YouTube / Vimeo player. */
type Source = { kind: "file"; src: string } | { kind: "youtube"; src: string; id: string } | { kind: "vimeo"; src: string };
function fromLink(raw: string): Source | { error: string } {
  const t = raw.trim();
  if (/^https:\/\/[^\s"'<>]+\.(mp4|webm|mov)(\?[^\s"'<>]*)?$/i.test(t)) return { kind: "file", src: t };
  const e = embedSrc(t);
  if (e?.startsWith("https://www.youtube-nocookie.com/embed/")) return { kind: "youtube", src: e, id: /\/embed\/([\w-]{11})$/.exec(e)?.[1] ?? "" };
  if (e?.startsWith("https://player.vimeo.com/video/")) return { kind: "vimeo", src: e };
  return { error: "Paste a YouTube or Vimeo video address, or a link to a video file ending in .mp4 or .webm. Or upload a video file." };
}
/** The player address with the settings for each way of playing. */
function playerSrc(s: Exclude<Source, { kind: "file" }>, mode: VideoMode): string {
  const q = (p: string) => s.src + (s.src.includes("?") ? "&" : "?") + p;
  if (s.kind === "youtube") return mode === "background" ? q(`autoplay=1&mute=1&loop=1&controls=0&playsinline=1&rel=0&modestbranding=1${s.id ? `&playlist=${s.id}` : ""}`) : q("rel=0");
  return mode === "background" ? q("background=1&autoplay=1&muted=1&loop=1") : s.src;
}
const styleWith = (style: string, add: string) => { const s = style.trim().replace(/;+\s*$/, ""); return s ? `${s};${add}` : add; };

function mediaHtml(s: Source, mode: VideoMode, o: { label: string; poster?: string; keep: string; style: string }): string {
  const bg = mode === "background";
  const name = o.label ? ` aria-label="${esc(o.label)}"` : bg ? ' aria-hidden="true"' : "";
  if (s.kind === "file") {
    const play = bg ? ' autoplay muted loop playsinline preload="auto"' : ' controls playsinline preload="metadata"';
    return `<video data-cms-video="${mode}" src="${esc(s.src)}"${play}${o.poster ? ` poster="${esc(o.poster)}"` : ""}${name}${o.keep} style="${esc(o.style)}"></video>`;
  }
  return `<iframe data-cms-video="${mode}" src="${esc(playerSrc(s, mode))}" title="${esc(o.label || "Video")}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"${bg ? ' tabindex="-1"' : ""}${o.keep} style="${esc(o.style)}"></iframe>`;
}

/** Turns the selected picture into a video. `link` is a pasted address; `file` an uploaded video (one of the two). */
export function pictureToVideo(files: DraftFile[], page: string, path: number[], tags: string[], mode: VideoMode, link: string, file: VideoUpload | null): Result & { video?: string } {
  if (!(VIDEO_MODES as readonly string[]).includes(mode)) return { ok: false, error: "Choose how the video plays." };
  const f = files.find((x) => x.path === page && !x.b64); if (!f) return { ok: false, error: "That page was not found." };
  let html = f.content;
  const el = find(html, path, tags); if (!el) return { ok: false, error: "That picture could not be found any more. Click it again." };
  let out = files; let src: Source;
  if (file) {
    const bytes = Math.floor(file.b64.replace(/=+$/, "").length * 3 / 4);
    if (bytes > VIDEO_MAX_BYTES) return { ok: false, error: "That video is larger than 6 MB. Use a shorter or smaller clip (a banner video of 10 to 20 seconds is usually enough)." };
    const ext = file.type === "video/webm" ? "webm" : "mp4";
    const taken = new Set(files.map((x) => x.path));
    const safe = file.name.toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "video";
    let n = 1, vp = `videos/${safe}.${ext}`; while (taken.has(vp)) vp = `videos/${safe}-${++n}.${ext}`;
    out = [...files, { path: vp, content: file.b64, b64: true }];
    const dir = page.includes("/") ? page.slice(0, page.lastIndexOf("/") + 1).split("/").filter(Boolean).length : 0;
    src = { kind: "file", src: "../".repeat(dir) + vp };
  } else {
    const l = fromLink(link); if ("error" in l) return { ok: false, error: l.error }; src = l;
  }

  if (el.name === "img") {
    // a picture inside <picture> is swapped together with its <picture>
    const target = el.parent && isEl(el.parent) && el.parent.name === "picture" ? el.parent : el;
    const s = at(target).startIndex, e = at(target).endIndex; if (s == null || e == null) return { ok: false, error: "That picture could not be found any more. Click it again." };
    const was = html.slice(s, e + 1);
    const keep = ["class", "id", "width", "height"].map((a) => (attr(el, a) ? ` ${a}="${esc(attr(el, a))}"` : "")).join("") + ` data-cms-was="${esc(was)}"`;
    const fit = src.kind === "file" ? "display:block;max-width:100%;object-fit:cover" : `display:block;border:0;width:100%;max-width:100%;aspect-ratio:16/9;height:auto${mode === "background" ? ";pointer-events:none" : ""}`;
    const media = mediaHtml(src, mode, { label: attr(el, "alt"), poster: attr(el, "src"), keep, style: styleWith(attr(el, "style"), fit) });
    html = html.slice(0, s) + media + html.slice(e + 1);
  } else {
    // a block with a background picture: the video goes behind its content and covers it; the block's own style is kept to undo
    if (mode !== "background") return { ok: false, error: "A background picture can only become a background video. To show a video with a play button, add a YouTube or Vimeo video from Add." };
    const s = at(el).startIndex; if (s == null) return { ok: false, error: "That part of the page could not be found any more. Click it again." };
    const old = el.children.filter(isEl).find((k) => k.attribs["data-cms-video"] != null);
    if (old) { const a = at(old).startIndex!, b = at(old).endIndex!; html = html.slice(0, a) + html.slice(b + 1).replace(/^\n/, ""); }
    const again = find(html, path, tags)!; const st = at(again).startIndex!; const oe = openEnd(html, st);
    let open = html.slice(st, oe + 1);
    const style = attr(again, "style"); const hasBox = again.attribs["data-cms-vbox"] != null;
    const base = hasBox ? again.attribs["data-cms-vbox"] : style;
    open = open.replace(/\sstyle\s*=\s*("[^"]*"|'[^']*')/i, "").replace(/\sdata-cms-vbox\s*=\s*("[^"]*"|'[^']*')/i, "");
    const add = /(^|;)\s*position\s*:/i.test(base) ? "isolation:isolate;overflow:hidden" : "position:relative;isolation:isolate;overflow:hidden";
    open = open.replace(/^<([a-z0-9-]+)/i, `<$1 data-cms-vbox="${esc(base)}" style="${esc(styleWith(base, add))}"`);
    const cover = src.kind === "file" ? "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1;pointer-events:none"
      : "position:absolute;top:50%;left:50%;width:max(100%,177.78vh);height:max(100%,56.25vw);transform:translate(-50%,-50%);border:0;z-index:-1;pointer-events:none";
    const media = mediaHtml(src, "background", { label: "", keep: "", style: cover });
    html = html.slice(0, st) + open + media + html.slice(oe + 1);
  }
  html = withVideoLook(out, page, html);
  return { ok: true, files: out.map((x) => (x === f ? { ...x, content: html } : x)), video: src.kind === "file" ? src.src : undefined };
}

/** "Use a picture instead": the video made by pictureToVideo goes and the picture (or the block's own style) comes back; a video the site was built with gives way to its still picture (poster). */
export function videoToPicture(files: DraftFile[], page: string, path: number[], tags: string[]): Result {
  const f = files.find((x) => x.path === page && !x.b64); if (!f) return { ok: false, error: "That page was not found." };
  let html = f.content;
  const el = find(html, path, tags); if (!el) return { ok: false, error: "That video could not be found any more. Click it again." };
  const s = at(el).startIndex, e = at(el).endIndex; if (s == null || e == null) return { ok: false, error: "That video could not be found any more. Click it again." };
  if (el.attribs["data-cms-was"] != null) html = html.slice(0, s) + el.attribs["data-cms-was"] + html.slice(e + 1);
  else if (el.attribs["data-cms-video"] != null && el.parent && isEl(el.parent) && el.parent.attribs["data-cms-vbox"] != null) {
    const p = el.parent; const ps = at(p).startIndex!; const oe = openEnd(html, ps);
    const base = p.attribs["data-cms-vbox"];
    let open = html.slice(ps, oe + 1).replace(/\sstyle\s*=\s*("[^"]*"|'[^']*')/i, "").replace(/\sdata-cms-vbox\s*=\s*("[^"]*"|'[^']*')/i, "");
    if (base) open = open.replace(/^<([a-z0-9-]+)/i, `<$1 style="${esc(base)}"`);
    html = html.slice(0, ps) + open + html.slice(oe + 1, s) + html.slice(e + 1);
  } else if (el.name === "video" && /^[^\s"<>]+\.(jpe?g|png|webp|avif|gif|svg)(\?[^\s"<>]*)?$/i.test(attr(el, "poster").trim())) {
    // a video the site was built with (a hero or banner video) that shows a still picture first: that picture takes its place,
    // filling the same frame, and the video's own pause button goes with it
    const keep = ["class", "id", "width", "height"].filter((k) => attr(el, k)).map((k) => ` ${k}="${esc(attr(el, k))}"`).join("");
    const own = attr(el, "style") ? `;${esc(attr(el, "style"))}` : "";
    const img = `<img src="${esc(attr(el, "poster").trim())}" alt="${esc(attr(el, "aria-label") || attr(el, "title"))}"${keep} style="width:100%;height:100%;object-fit:cover;display:block${own}">`;
    const cuts: [number, number, string][] = [[s, e, img]];
    const box = el.parent && isEl(el.parent) ? el.parent : null;
    if (box) for (const c of box.children) { const cs = at(c).startIndex, ce = at(c).endIndex; if (isEl(c) && c !== el && c.attribs["data-video-toggle"] != null && cs != null && ce != null) cuts.push([cs, ce, ""]); }
    cuts.sort((x, y) => y[0] - x[0]);   // from the end backwards, so earlier positions stay right
    for (const [a, b, put] of cuts) html = html.slice(0, a) + put + html.slice(b + 1);
  } else return { ok: false, error: "This video has no picture to go back to. To change it, paste a new address above, or remove it and add a picture." };
  html = withVideoLook(files, page, html);
  return { ok: true, files: files.map((x) => (x === f ? { ...x, content: html } : x)) };
}

/** The website's rules for pictures ("… img"), copied for the videos that took a picture's place. */
export function videoRules(css: string): string {
  const seen = new Set<string>(); let out = "";
  for (const [sel, body] of topRules(css)) {
    if (!body || /[{}<]/.test(body)) continue;
    const made = sel.split(",").map((x) => x.trim()).flatMap((x) => {
      const m = /(^|[\s>+~])img((?::[\w-]+(?:\([^)]*\))?)*)\s*$/i.exec(x); if (!m || /::/.test(m[2])) return [];
      return [x.slice(0, m.index) + m[1] + "[data-cms-was]" + m[2]];
    });
    const rule = made.length ? `${[...new Set(made)].join(",")}{${body}}` : "";
    if (rule && !seen.has(rule)) { seen.add(rule); out += rule; }
  }
  return out;
}
export function withVideoLook(files: DraftFile[], page: string, html: string): string {
  html = html.replace(/<style data-cms-videos>[\s\S]*?<\/style>\n?/gi, "");
  if (!/\sdata-cms-was\s*=/.test(html)) return html;
  const rules = videoRules(pageCss(files, page, html)); if (!rules) return html;
  const block = `<style data-cms-videos>${rules}</style>\n`;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${block}</head>`) : block + html;
}
