import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { glowTheme } from "../src/lib/measured/cleanflow";

// 16 Dec (Ledgerly from Accretion): the template's accent is orange; its see-through orange glow stayed orange on a teal site
test("a see-through glow in the template's own orange accent takes the brand hue", async () => {
  const W = 64, px = Buffer.alloc(W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; const on = y > 20; px[i] = 255; px[i + 1] = 98; px[i + 2] = 7; px[i + 3] = on ? 255 : 0; }
  const png = await sharp(px, { raw: { width: W, height: W, channels: 4 } }).png().toBuffer();
  assert.notEqual(await glowTheme(png, "#0c636c", "rgb(255, 98, 7)"), png);
  assert.equal(await glowTheme(png, "#0c636c"), png, "without the template accent, warm hues stay protected");
});

test("an orange PHOTO (many tones, no see-through part) keeps its colours", async () => {
  const W = 64, px = Buffer.alloc(W * W * 3);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; const r = 60 + ((x * 3 + y * 2) % 195); px[i] = r; px[i + 1] = Math.round(r * 0.3) + ((x * 5 + y * 11) % 24); px[i + 2] = (x * y) % 30; }
  const jpg = await sharp(px, { raw: { width: W, height: W, channels: 3 } }).jpeg().toBuffer();
  assert.equal(await glowTheme(jpg, "#0c636c", "rgb(255, 98, 7)"), jpg);
});
