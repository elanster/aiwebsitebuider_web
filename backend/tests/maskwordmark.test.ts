import { test } from "node:test";
import assert from "node:assert/strict";
import { maskWordmarks } from "../src/lib/measured/cleanflow";

const paths = Array.from({ length: 6 }, (_, i) => `<path d=\\"M ${i} 0 L 10 10 Z\\"/>`).join("");
const wide = `.foot { aspect-ratio: 4.16667 / 1; background-color: var(--brand-x); mask: url("data:image/svg+xml,<svg display=\\"block\\" viewBox=\\"0 0 100 24\\" xmlns=\\"http://www.w3.org/2000/svg\\">${paths}</svg>") alpha no-repeat; }`;
const icon = `.tick { background-color: #fff; mask: url("data:image/svg+xml,<svg viewBox=\\"0 0 24 24\\" xmlns=\\"http://www.w3.org/2000/svg\\"><path d=\\"M1 1L2 2\\"/></svg>") alpha; }`;

test("a wide CSS-mask wordmark (the template's name) becomes the client's name as text", () => {
  const files = [{ path: "css/style.css", content: `${wide}\n${icon}` }];
  assert.equal(maskWordmarks(files as never, "Ledgerly"), 1);
  const css = files[0].content;
  assert.match(css, /\.foot::after\{content:"Ledgerly"/);
  assert.match(css, /color:var\(--brand-x\)/);
  assert.doesNotMatch(css, /\.foot[^}]*mask:/);
  assert.match(css, /\.tick \{ background-color: #fff; mask: url/, "a small icon mask stays");
});
test("a page with no mask wordmark is not changed", () => { const files = [{ path: "css/style.css", content: icon }]; assert.equal(maskWordmarks(files as never, "Ledgerly"), 0); assert.equal(files[0].content, icon); });

import { maskMarks } from "../src/lib/measured/cleanflow";
const sq = `<svg viewBox=\\"0 0 24 24\\" xmlns=\\"http://www.w3.org/2000/svg\\"><path d=\\"M1 1L9 9Z\\"/></svg>`;
test("the template's logo mark (a square mask in the home link) becomes the client's monogram everywhere it is used", () => {
  const css = `.p-box-4 { background-color: #fff; mask: url("data:image/svg+xml,${sq}") alpha no-repeat; }\n.side-ico { width: 20px; background-color: #aaa; mask: url("data:image/svg+xml,${sq}") alpha; }\n.other { background-color: #aaa; mask: url("data:image/svg+xml,<svg viewBox=\\"0 0 24 24\\"><path d=\\"M5 5L6 6Z\\"/></svg>") alpha; }`;
  const files = [{ path: "css/style.css", content: css }, { path: "index.html", content: `<nav><a href="#top"><div class="p-box-4"></div><p>Ledgerly</p></a></nav>` }];
  assert.equal(maskMarks(files as never, "Ledgerly"), 2);
  const out = files[0].content!;
  assert.match(out, /\.p-box-4::after\{content:"L"/); assert.match(out, /\.side-ico::after\{content:"L"/);
  assert.match(out, /\.other \{[^}]*mask: url/, "a different shape stays");
});

import sharp from "sharp";
import { wordmarks } from "../src/lib/measured/cleanflow";
test("a wide glow (many colours) is not mistaken for the template's name, flat lettering is", async () => {
  const W = 1200, H = 300;
  const glow = Buffer.alloc(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; const d = Math.hypot((x - W / 2) / (W / 2), (y - H) / H); glow[o] = x % 256; glow[o + 1] = (y * 3) % 256; glow[o + 2] = 200; glow[o + 3] = d < 0.8 ? 255 : 0; }
  const ink = Buffer.alloc(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; const on = y > 100 && y < 220 && (x % 140) < 70; ink[o] = 40; ink[o + 1] = 40; ink[o + 2] = 40; ink[o + 3] = on ? 255 : 0; }
  const a = await sharp(glow, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(); const b = await sharp(ink, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  const mk = (p: string, buf: Buffer) => ({ path: p, b64: buf.toString("base64") });
  const html = `<img src="assets/media/glow.png" style="x:1"><img src="assets/media/ink.png" style="x:2">`;
  const files = [{ path: "css/style.css", content: "" }, { path: "index.html", content: html }, mk("assets/media/glow.png", a), mk("assets/media/ink.png", b)];
  assert.equal(await wordmarks(files as never, "Ledgerly"), 1);
  assert.match((files[1] as { content: string }).content, /glow\.png/); assert.doesNotMatch((files[1] as { content: string }).content, /ink\.png/);
});

test("a row of partner-logo masks becomes different example client names; the footer name stays the client's", () => {
  const wideSvg = (k: number) => `<svg viewBox=\\"0 0 130 33\\" xmlns=\\"http://www.w3.org/2000/svg\\">${Array.from({ length: 6 }, (_, i) => `<path d=\\"M ${i + k} 0 L 9 9 Z\\"/>`).join("")}</svg>`;
  const rule = (c: string, k: number) => `.${c} { aspect-ratio: 4 / 1; background-color: #888; mask: url("data:image/svg+xml,${wideSvg(k)}") alpha; }`;
  const css = [rule("s1-box-1", 1), rule("s1-box-2", 2), rule("s1-box-3", 3), rule("s9-box-1", 9)].join("\n");
  const files = [{ path: "css/style.css", content: css }];
  assert.equal(maskWordmarks(files as never, "Ledgerly"), 4);
  const out = files[0].content;
  const names = [...out.matchAll(/\.s1-box-\d::after\{content:"([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(names).size, 3, "three different names");
  assert.match(out, /\.s9-box-1::after\{content:"Ledgerly"/);
});
