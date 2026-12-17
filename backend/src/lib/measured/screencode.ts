/* APP SCREENS IN CODE (16 Dec 2026, owner on Ledgerly from Accretion: "dashboard content want to change real to the content that research, and AI fix
   that; style same"). A template's app-screen PICTURES (task cards, a phone screen) carry the template's own words baked in ("Design onboarding flow").
   The AI looks at each picture once and rebuilds it as plain HTML with inline styles: the same layout, colours and sizes, with words written for the
   client's product from the research. Small profile pictures become initials circles (no people). The picture's box keeps its size; the screen is drawn
   at the picture's own size and scaled to fit (SCREEN_JS). */
import sharp from "sharp";
import { askJSON } from "./aijson";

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
    return `<div data-own-screen data-sw="${k.w}" data-sh="${k.h}"${pic ? ` data-pic="${pic}"` : ""} role="img" aria-label="${client.name} app screen" style="${style};position:relative;overflow:hidden;border-radius:inherit"><div style="position:absolute;left:0;top:0;width:${k.w}px;height:${k.h}px;transform-origin:0 0;font-family:inherit">${k.html}</div></div>`;
  });
  const msg = `APP SCREENS (AI): ${made.size} template app-screen pictures rebuilt in code with ${client.name}'s own words (${n} places), same look.`; log(msg); notes.push(msg);
  return { html: outHtml, requests, made: n };
}
