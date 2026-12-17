/* LOOK CHECK (16 Dec): the last look at the copy next to the reference, done by the AI with its eyes.
   The template's home page and the copy's home page are opened at desktop width; each page block (section) is photographed on both,
   in page order, and shown to the AI side by side with a short list of the copy's parts in that block. The AI names what does not look like
   the reference (a missing part, an empty area, parts piled up, unreadable text) and gives plain CSS for the copy's parts; the fixes go into
   the stylesheet. Words, photos, names and the brand colour are meant to differ and are not reported. One AI request per site. */
import { mkdtemp, mkdir, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import sharp from "sharp";
import { openBrowser } from "../rendercheck";
import { askAI, type AIImage } from "../ai";

type F = { path: string; content?: string; b64?: string | boolean };
type Part = { id: string; sel: string; tag: string; text: string; w: number; h: number; color: string; bg: string; fs: string; display: string };
type Block = { y: number; h: number; parts: Part[] };

const W = 1440, MAX_BLOCKS = 10;

/** Runs in the page: scrolls through it (entrances play), then lists the page blocks in order and, for the copy, the visible parts of each. */
const BLOCKS = (withParts: boolean) => String.raw`(async () => {
  const H = () => document.documentElement.scrollHeight; for (let y = 0; y < H(); y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
  scrollTo(0, 0); await new Promise((r) => setTimeout(r, 600));
  const vw = innerWidth; const abs = (e) => { const r = e.getBoundingClientRect(); return { y: r.top + scrollY, h: r.height, w: r.width }; };
  const all = [...document.querySelectorAll("body section, body footer, body header, body main > div, body [data-framer-name] ")];
  let blocks = all.filter((e) => { const r = abs(e); return r.w >= vw * 0.85 && r.h >= 120 && getComputedStyle(e).display !== "none"; });
  blocks = blocks.filter((e) => !blocks.some((o) => o !== e && o.contains(e)));
  // no page-level sections: the element with the most full-width children holds the page's blocks (16 Dec, Dentelle)
  if (blocks.length < 3) { let best = [], bestN = 0; for (const e of document.querySelectorAll("body *")) { const kids = [...e.children].filter((c) => { const r = abs(c); return r.w >= vw * 0.85 && r.h >= 120; }); if (kids.length > bestN) { bestN = kids.length; best = kids; } } if (bestN >= 3) blocks = best; }
  blocks.sort((a, b) => abs(a).y - abs(b).y);
  const out = []; let k = 0;
  const sel = (e) => { const p = []; for (let n = e; n && n !== document.body; n = n.parentElement) { const i = [...n.parentElement.children].indexOf(n) + 1; p.unshift(n.tagName.toLowerCase() + ":nth-child(" + i + ")"); } return "body>" + p.join(">"); };
  for (const b of blocks.slice(0, ${MAX_BLOCKS})) { const r = abs(b); const parts = [];
    if (${withParts}) { for (const e of b.querySelectorAll("*")) { if (parts.length >= 50) break; const q = e.getBoundingClientRect(); if (q.width < 8 || q.height < 8) continue; const cs = getComputedStyle(e);
      const own = [...e.childNodes].filter((t) => t.nodeType === 3).map((t) => t.nodeValue.trim()).join(" ").trim();
      const filled = cs.backgroundColor !== "rgba(0, 0, 0, 0)" && q.width * q.height > 4000;
      /* 17 Dec: the parts that DRAW the look (a glow layer, a gradient back, a canvas, a drawing, a picture frame) are listed too, so the AI can fix them (the dome, the glow box and the footer name were out of its reach) */ const area = q.width * q.height, deco = area > 6000 && (cs.backgroundImage !== "none" || /^(canvas|svg|video)$/i.test(e.tagName) || cs.filter !== "none" || cs.mixBlendMode !== "normal"); if (!own && !filled && !deco && e.tagName !== "IMG") continue;
      parts.push({ id: "b" + out.length + "p" + (k++), sel: sel(e), tag: e.tagName.toLowerCase(), text: own.slice(0, 40) || (deco ? "(" + (e.tagName === "CANVAS" || e.tagName === "VIDEO" || e.tagName.toLowerCase() === "svg" ? e.tagName.toLowerCase() : cs.backgroundImage !== "none" ? "gradient or picture back" : "layer with a filter or blend") + ")" : ""), w: Math.round(q.width), h: Math.round(q.height), color: cs.color, bg: cs.backgroundColor, fs: cs.fontSize, display: cs.display }); } }
    out.push({ y: Math.round(r.y), h: Math.round(Math.min(r.h, 1600)), parts }); }
  return JSON.stringify({ H: H(), blocks: out });
})()`;

const SYSTEM = `You compare a website COPY with the REFERENCE it was copied from, one page block at a time. Each picture shows the reference on the LEFT and the copy on the RIGHT.
The copy is MEANT to have different words, photos, logos, names and its own brand colour. Never report those.
GAP RULES (each one is a gap found in real builds; go through ALL of them for every block, and name the rule number in "problem"):
R1 A card, panel or screen that the reference fills (step pills, rays, lines, charts, a drawing, a dashboard) is empty or flat in the copy.
R2 An icon, vector, arrow, glow or grid line the reference draws is missing, the wrong size, or turned the wrong way (mirrored or upside down).
R3 The reference's template name, logo or product name is still visible (nav, footer, big drawn name, logo row, screens, card text).
R4 A customer-logo row shows the same name more than once, or real company logos (it must show made-up example logos), or it does not scroll/slide like the reference row does (the scrolling animation must stay).
R5 Two pricing plans, tabs, cards or list items carry the same name or the same text.
R6 A button, pill or label has no text or its text cannot be read on its back (same colour as the back, too small, cut off).
R7 A tab group, switch, slider or accordion looks closed or empty: no active tab, no panel shown, no items.
R8 People or photos: a face or picture is cut, stretched, repeated in a row, or a picture frame is empty.
R9 Colours: the copy uses the template's old accent colour where the reference's buttons, links or highlights should take the brand colour, or a dark section became white or the other way round.
R10 Layout: parts overlap, a row became a column, a gap or a margin is much bigger or smaller than the reference, a section is cut off, text runs out of its box.
R11 Text drawn as a picture (a wordmark, a headline, numbers) shows the template's words.
R12 A screen or phone mock-up shows words that are not about the client's business, or the reference's screen is missing.
R14 A glow, spark or particle area (also the big glow arch above a closing call-to-action) (a box with a glowing edge and floating sparks around a centre logo, drawn on a canvas or as a picture) is dark, flat or missing, or does not move like the reference. Tool/integration pills must name the client's own kind of tools (made up if needed), never the reference's real brands (GitHub, Figma, Jira...), but keep the same pills, icons and animation.
R13 A section is empty (large area of only the background) where the reference has content.
Report only what makes the copy look broken or unlike the reference's design: a part that is missing or invisible, an empty area where the reference has content, parts piled on top of each other, a row that became a column, text that cannot be read on its background, a part far too big or too small, a background band that is missing.
For each problem you can fix with CSS, give a fix for one of the copy's parts listed under the picture (use its id). The list includes the parts that DRAW the look (glow layers, gradient backs, canvases, drawings, picture frames, marked in brackets): a picture shown as a thin strip, a glow layer covering only a corner or a dark patch over a glow are fixed on those parts (height/aspect-ratio/width/opacity/transform/filter/mix-blend-mode). Allowed properties: display, visibility, opacity, color, background-color, width, height, max-width, min-height, margin, padding, gap, flex-direction, flex-wrap, justify-content, align-items, transform, position, top, left, right, bottom, overflow, font-size, line-height, text-align, object-fit, z-index.
Answer with JSON only: {"blocks":[{"n":1,"ok":true}|{"n":2,"ok":false,"problem":"short plain words","fixes":[{"id":"b2p14","css":"display:flex;flex-direction:row"}]}]}`;

const ALLOWED = /^(display|visibility|opacity|color|background-color|width|height|max-width|min-height|margin(-\w+)?|padding(-\w+)?|gap|flex-direction|flex-wrap|justify-content|align-items|transform|position|top|left|right|bottom|overflow|font-size|line-height|text-align|object-fit|z-index|aspect-ratio|filter|mix-blend-mode|object-position|background-size|background-position|border-radius|min-width|max-height|inset|flex|flex-shrink|flex-grow|transform-origin)$/;

// the reference's blocks are not found the same way (its parts are drawn differently), so its pictures are taken at the same places
// on the page as the copy's blocks, scaled to its own page height (at: the copy's blocks and page height)
async function shoot(cdp: { send: (m: string, p?: object, s?: string, t?: number) => Promise<unknown>; on: (e: string, f: () => void) => () => void }, sessionId: string, url: string, withParts: boolean, at?: { H: number; blocks: Block[] }): Promise<{ H: number; blocks: Block[]; pics: Buffer[] }> {
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
  const loaded = new Promise<void>((res) => { const off = cdp.on("Page.loadEventFired", () => { off(); res(); }); setTimeout(() => { off(); res(); }, 30_000); });
  await cdp.send("Page.navigate", { url }, sessionId); await loaded; await new Promise((r) => setTimeout(r, 2500));
  const v = (await cdp.send("Runtime.evaluate", { expression: BLOCKS(withParts), awaitPromise: true, returnByValue: true, timeout: 120_000 }, sessionId, 130_000)) as { result?: { value?: string } };
  const got = JSON.parse(v.result?.value ?? "{}") as { H: number; blocks: Block[] }; const k = at ? got.H / at.H : 1;
  const blocks = at ? at.blocks.map((b) => ({ y: Math.round(b.y * k), h: Math.round(b.h * k), parts: [] })) : got.blocks; const pics: Buffer[] = [];
  for (const b of blocks) {
    const s = (await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 70, captureBeyondViewport: true, clip: { x: 0, y: b.y, width: W, height: Math.max(60, b.h), scale: 1 } }, sessionId, 60_000)) as { data: string };
    pics.push(await sharp(Buffer.from(s.data, "base64")).resize({ width: 560 }).jpeg({ quality: 70 }).toBuffer());
  }
  return { H: got.H, blocks, pics };
}

/** The look check: returns notes for the build, and adds the AI's CSS fixes to css/style.css. */
export async function lookCheck(files: F[], reference: string, log: (m: string) => void = () => {}): Promise<string[]> {
  const { createServer } = await import("http");
  const TYPES: Record<string, string> = { html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", svg: "image/svg+xml", webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", mp4: "video/mp4", woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf" };
  const byPath = new Map(files.map((f) => [f.path.replace(/^\/+/, ""), f]));
  const server = createServer((req, res) => {
    const p = decodeURIComponent((req.url ?? "/").split("?")[0]).replace(/^\/+/, "") || "index.html"; const f = byPath.get(p);
    if (!f) { res.writeHead(404); res.end(); return; }
    const body = typeof f.b64 === "string" ? Buffer.from(f.b64, "base64") : f.b64 === true ? Buffer.from(f.content ?? "", "base64") : Buffer.from(f.content ?? "", "utf8");
    res.writeHead(200, { "content-type": TYPES[p.split(".").pop()!.toLowerCase()] ?? "application/octet-stream" }); res.end(body);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
  const dir = await mkdtemp(join(tmpdir(), "elanstercms-look-"));
  try {
    await mkdir(join(dir, "b"), { recursive: true }); const b = await openBrowser(join(dir, "b"), true);   // the reference is a live page
    if (!b) return ["LOOK CHECK: no browser on this server, so the copy was not compared with the reference by eye."];
    let ref: { H: number; blocks: Block[]; pics: Buffer[] }, copy: { H: number; blocks: Block[]; pics: Buffer[] };
    try { copy = await shoot(b.cdp as never, b.sessionId, base + "index.html", true); ref = await shoot(b.cdp as never, b.sessionId, reference, false, copy); }
    finally { await b.close(); }
    const n = Math.min(ref.blocks.length, copy.blocks.length); if (!n) return ["LOOK CHECK: no page blocks found to compare."];
    log(`look check: ${n} page blocks, asking the AI`);
    // one picture per block: reference on the left, copy on the right, 1120 wide
    const images: AIImage[] = []; let listing = "";
    for (let i = 0; i < n; i++) {
      const [l, r] = [ref.pics[i], copy.pics[i]]; const [ml, mr] = await Promise.all([sharp(l).metadata(), sharp(r).metadata()]); const h = Math.min(900, Math.max(ml.height ?? 100, mr.height ?? 100));
      const sheet = await sharp({ create: { width: 1130, height: h, channels: 3, background: "#ffffff" } }).composite([{ input: await sharp(l).resize({ width: 560, height: h, fit: "contain", position: "top", background: "#fff" }).toBuffer(), left: 0, top: 0 }, { input: await sharp(r).resize({ width: 560, height: h, fit: "contain", position: "top", background: "#fff" }).toBuffer(), left: 570, top: 0 }]).jpeg({ quality: 70 }).toBuffer();
      images.push({ type: "image/jpeg", b64: sheet.toString("base64") });
      listing += `\nBlock ${i + 1} (picture ${i + 1}). The copy's parts:\n` + copy.blocks[i].parts.map((p) => `${p.id} | ${p.tag} | "${p.text}" | ${p.w}x${p.h} | color ${p.color} | bg ${p.bg} | ${p.fs} | ${p.display}`).join("\n");
    }
    const r = await askAI({ system: SYSTEM, messages: [{ role: "user", content: `${n} page blocks, in page order.${listing}`, images }], maxTokens: 3000, tier: "main" });
    const m = (r.text ?? "").match(/\{[\s\S]*\}/); if (!m) return ["LOOK CHECK: the AI's answer could not be read."];
    const ans = JSON.parse(m[0]) as { blocks?: Array<{ n: number; ok: boolean; problem?: string; fixes?: Array<{ id: string; css: string }> }> };
    const selOf = new Map(copy.blocks.flatMap((bl) => bl.parts.map((p) => [p.id, p.sel] as const)));
    let rules = ""; let fixedN = 0; const lines: string[] = [];
    for (const bl of ans.blocks ?? []) { if (bl.ok) continue; lines.push(`   block ${bl.n}: ${bl.problem ?? "looks different"}`);
      for (const fx of bl.fixes ?? []) { const sel = selOf.get(fx.id); if (!sel) continue;
        const decl = fx.css.split(";").map((d) => d.trim()).filter(Boolean).map((d) => { const [k, ...v] = d.split(":"); return [k.trim().toLowerCase(), v.join(":").trim()]; })
          .filter(([k, v]) => ALLOWED.test(k) && v && !/[{}<>]|url\(|expression/i.test(v)).map(([k, v]) => `${k}:${v.replace(/\s*!important/i, "")} !important`).join(";");
        if (decl) { rules += `${sel}{${decl}}\n`; fixedN++; } } }
    const css = files.find((f) => f.path === "css/style.css"); if (rules && css) css.content += `\n/* look check: the AI's fixes after comparing each page block with the reference */\n${rules}`;
    const bad = (ans.blocks ?? []).filter((x) => !x.ok).length;
    return [`LOOK CHECK (desktop home page, ${n} blocks side by side with the reference): ${bad ? `${bad} blocks looked different, ${fixedN} CSS fixes applied` : "every block looks like the reference"}.`, ...lines];
  } finally { server.close(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
