/* APP SCREENS IN CODE (16 Dec 2026, owner on Ledgerly from Accretion: "dashboard content want to change real to the content that research, and AI fix
   that; style same"). A template's app-screen PICTURES (task cards, a phone screen) carry the template's own words baked in ("Design onboarding flow").
   The AI looks at each picture once and rebuilds it as plain HTML with inline styles: the same layout, colours and sizes, with words written for the
   client's product from the research. Small profile pictures become initials circles (no people). The picture's box keeps its size; the screen is drawn
   at the picture's own size and scaled to fit (SCREEN_JS). */
import sharp from "sharp";
import { askJSON } from "./aijson";
import { parseDocument } from "htmlparser2";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openBrowser } from "../rendercheck";

export const SCREEN_JS = `
/* app screens drawn in code: each is drawn at its picture's size and scaled to its box */
(function () { var els = document.querySelectorAll("[data-own-screen]"); if (!els.length) return;
  function fit() { els.forEach(function (b) { var i = b.firstElementChild; if (!i) return; var w = +b.getAttribute("data-sw") || 1, h = +b.getAttribute("data-sh") || 1;
    var s = Math.min(b.clientWidth / w, (b.clientHeight || b.clientWidth * h / w) / h); i.style.transform = "scale(" + s + ")"; }); }
  fit(); addEventListener("resize", fit); addEventListener("load", fit); if (window.ResizeObserver) els.forEach(function (b) { new ResizeObserver(fit).observe(b); });
})();
`;

/** only plain markup with inline styles: no scripts, events, links out, pictures or forms */
export function cleanScreenHtml(h: string): string {
  return h
    .replace(/<(script|style|iframe|object|embed|link|meta|form|input|textarea|select|video|audio)\b[\s\S]*?(<\/\1>|\/?>)/gi, "")
    .replace(/<img\b[^>]*>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s(href|src|srcset|action|xlink:href)\s*=\s*("[^"]*"|'[^']*')/gi, "")
    .replace(/url\(\s*['"]?(?!data:)[^)]*\)/gi, "none")
    .replace(/javascript:/gi, "");
}

type ClientInfo = { name: string; facts?: string; kind?: string };

/** APP SCREENS THAT ARE VIDEOS (18 Dec 2026, owner on Ledgerly: "I want the dashboard all in code, in the same style"). The tab panels of the template play product videos
 *  (its task boards), so every tab showed the template's product. One picture is taken from each such video (a browser plays it and a frame is drawn), the video tag becomes a
 *  temporary picture that points at that frame, and codeScreens() then rebuilds it as plain HTML with the client's words (same look). restore() puts the original video back
 *  for any that could not be rebuilt. Only videos inside a tab region are taken (FLOW_VIDEO_SCREENS=all: every video; =0: none). */
export async function videosToFrames(html: string, log: (m: string) => void): Promise<{ html: string; frames: Record<string, string>; n: number; restore: (h: string) => string }> {
  const none = { html, frames: {}, n: 0, restore: (h: string) => h };
  const mode = process.env.FLOW_VIDEO_SCREENS; if (mode === "0") return none;
  const norm = (u: string) => u.replace(/&amp;/g, "&");
  const urls = new Set<string>();
  const walk = (nodes: unknown[], inTab: boolean) => { for (const n of nodes as Array<{ type: string; name?: string; attribs?: Record<string, string>; children?: unknown[] }>) {
    if (n.type !== "tag") continue;
    const a = n.attribs ?? {}; const tab = inTab || "data-tabg" in a || "data-tabf" in a;
    if (n.name === "video" && (tab || mode === "all") && /^https?:/i.test(a.src ?? "")) urls.add(norm(a.src));
    if (n.children) walk(n.children, tab); } };
  walk(parseDocument(html).children as unknown[], false);
  const list = [...urls].slice(0, 8); if (!list.length) return none;
  const dir = await mkdtemp(join(tmpdir(), "elanster-vid-")); const b = await openBrowser(join(dir, "p"), true).catch(() => null);
  if (!b) { log("APP SCREEN VIDEOS: no browser, the template's videos stay"); await rm(dir, { recursive: true, force: true }).catch(() => {}); return none; }
  const frames: Record<string, string> = {}, fake = new Map<string, string>(); let i = 0;
  try {
    await b.cdp.send("Page.navigate", { url: "about:blank" }, b.sessionId);
    for (const u of list) {
      try {
        // the file is downloaded here and played from a blob in the page, so the template's host cannot block the frame (cross-origin canvas)
        const res = await fetch(u, { signal: AbortSignal.timeout(30000) }); if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer()); if (buf.length > 14_000_000) throw new Error("file too big");
        const expr = `(async()=>{const bin=atob(${JSON.stringify(buf.toString("base64"))}),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);
          const v=document.createElement("video");v.muted=true;v.preload="auto";v.src=URL.createObjectURL(new Blob([a],{type:"video/mp4"}));document.body.appendChild(v);
          await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(new Error("cannot play"));setTimeout(()=>no(new Error("timeout")),20000)});
          v.currentTime=Math.min((v.duration||0)*0.35,3);await new Promise(r=>{v.onseeked=r;setTimeout(r,4000)});
          const c=document.createElement("canvas");c.width=v.videoWidth;c.height=v.videoHeight;c.getContext("2d").drawImage(v,0,0);const d=c.toDataURL("image/jpeg",0.85);v.remove();return d})()`;
        const r = await b.cdp.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }, b.sessionId, 60_000) as { result?: { value?: string } };
        const d = r.result?.value; if (!d || d.length < 2000) throw new Error("no frame");
        const key = `https://video.local/${i++}.png`; frames[key] = d; fake.set(u, key);
      } catch (e) { log(`APP SCREEN VIDEO: ${u.split("/").pop()} not read (${(e as Error).message.slice(0, 60)}), the video stays`); }
    }
  } finally { await b.close().catch(() => {}); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
  if (!fake.size) return none;
  const originals = new Map<string, string>();
  const out = html.replace(/<video\b([^>]*)>(?:\s*<\/video>)?/gi, (tag, at: string) => {
    const src = norm(at.match(/\ssrc="([^"]*)"/)?.[1] ?? ""); const key = fake.get(src); if (!key) return tag;
    const own = `${key}?${originals.size}`; originals.set(own, tag); const st = at.match(/\sstyle="([^"]*)"/)?.[1] ?? "display:block;width:100%;height:100%";
    return `<img src="${own}" alt="" style="${st}">`; });
  const restore = (h: string) => h.replace(/<img\b[^>]*\ssrc="(https:\/\/video\.local\/\d+\.png\?\d+)"[^>]*>/g, (t, k: string) => originals.get(k) ?? t);
  return { html: out, frames, n: fake.size, restore };
}

export async function codeScreens(html: string, screens: Set<string>, client: ClientInfo, research: string, log: (m: string) => void, notes: string[], opts?: { inline?: Record<string, string> }): Promise<{ html: string; requests: number; made: number }> {
  if (!screens.size || process.env.FLOW_SCREEN_AI === "0") return { html, requests: 0, made: 0 };
  const base = (u: string) => u.replace(/&amp;/g, "&").split("?")[0];
  const tags = [...html.matchAll(/<img\b[^>]*\ssrc="(https?:[^"]+)"[^>]*>/g)].filter((m) => screens.has(base(m[1])));
  const srcs = [...new Set(tags.map((m) => base(m[1])))].slice(0, 14);
  if (!srcs.length) return { html, requests: 0, made: 0 };
  const made = new Map<string, { html: string; w: number; h: number }>(); let requests = 0;
  await Promise.all(srcs.map(async (src) => {
    try {
      const small = /framerusercontent\.com\/images\//.test(src) ? src + "?scale-down-to=1024" : src;
      let buf: Buffer;
      if (opts?.inline?.[src]) buf = Buffer.from(opts.inline[src].replace(/^data:[^,]*,/, ""), "base64");   // a picture read from a canvas of the template
      else { const r0 = await fetch(small, { signal: AbortSignal.timeout(15000) }); if (!r0.ok) throw new Error(`HTTP ${r0.status}`); buf = Buffer.from(await r0.arrayBuffer()); } const m = await sharp(buf).metadata(); const w = m.width ?? 0, h = m.height ?? 0; if (w < 60 || h < 40) return;
      const jpg = await sharp(buf).flatten({ background: "#ffffff" }).resize({ width: Math.min(1024, w), withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
      requests++;
      const r = await askJSON<{ html?: string; label?: string }>({
        system: `You rebuild a picture of an app screen from a website template as HTML, for a client's own website. Copy the picture's LOOK exactly: the same layout, boxes, rounded corners, borders, colours, font sizes and weights, spacing, pills and tags, icons (simple inline SVG shapes) and counters, at the picture's size of ${w}x${h} px (the outer element is exactly ${w}px wide and ${h}px tall, overflow hidden). Change every WORD to fit the client's product (from the facts given): real task, item, client or status names that this product would show; dates, numbers and labels that make sense. Small round profile pictures become circles with two initials. Use ONLY elements with inline style attributes (div, span, p, svg, path, circle, rect, line): no classes, no <style>, no pictures, no links, no scripts. The font is inherited (font-family:inherit). Answer only JSON: {"html":"<div style=...>...</div>","label":"<5-10 words saying what the screen shows>"}`,
        messages: [{ role: "user", content: `Client: ${client.name}${client.kind ? ` (${client.kind})` : ""}.\nWhat it does: ${(client.facts ?? "").slice(0, 600)}\nResearch: ${research.slice(0, 1200)}\nThe picture (${w}x${h} px) is attached.`, images: [{ type: "image/jpeg" as const, b64: jpg.toString("base64") }] }],
        maxTokens: 6000, tier: "main",
      });
      const out = cleanScreenHtml(String(r.value.html ?? "")).trim();
      if (out.length > 80 && out.length < 60000) made.set(src, { html: out, w, h });
      void r.value.label;
    } catch (e) { log(`APP SCREEN: ${src.split("/").pop()} not rebuilt (${(e as Error).message.slice(0, 60)})`); }
  }));
  if (!made.size) return { html, requests, made: 0 };
  let n = 0;
  const outHtml = html.replace(/<img\b[^>]*\ssrc="(https?:[^"]+)"[^>]*>/g, (tag, s) => {
    const k = made.get(base(s)); if (!k) return tag; n++;
    const style = (tag.match(/\sstyle="([^"]*)"/)?.[1] ?? "display:block;width:100%;height:100%").replace(/object-[a-z]+:[^;]*;?/g, "");
    const pic = tag.match(/\sdata-pic="([^"]*)"/)?.[1];
    return `<div data-own-screen${/video\.local/.test(s) ? " data-fromvideo" : ""} data-sw="${k.w}" data-sh="${k.h}"${pic ? ` data-pic="${pic}"` : ""} role="img" aria-label="${client.name} app screen" style="${style};position:relative;overflow:hidden;border-radius:inherit"><div style="position:absolute;left:0;top:0;width:${k.w}px;height:${k.h}px;transform-origin:0 0;font-family:inherit">${k.html}</div></div>`;
  });
  const msg = `APP SCREENS (AI): ${made.size} template app-screen pictures rebuilt in code with ${client.name}'s own words (${n} places), same look.`; log(msg); notes.push(msg);
  return { html: outHtml, requests, made: n };
}
