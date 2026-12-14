import { test } from "node:test";
import assert from "node:assert/strict";
import { canvasLook } from "../src/lib/refcomponents";

const W = 360, H = 180;
const field = () => new Uint8Array(W * H).fill(18);

test("faint flowing lines across a canvas are read as lines", () => {
  const px = field();
  for (let k = 0; k < 14; k++) for (let x = 0; x < W; x++) { const y = Math.round(80 + k * 6 + 14 * Math.sin(x / 50 + k * 0.2)); if (y >= 0 && y < H) px[y * W + x] = 38; }
  assert.equal(canvasLook(px, W, H), "lines");
});

test("soft round spots are read as dust, and an empty canvas as nothing", () => {
  const px = field();
  for (let k = 0; k < 40; k++) { const cx = (k * 97) % W, cy = (k * 53) % H, r = 3 + (k % 4); for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r && cx + x >= 0 && cx + x < W && cy + y >= 0 && cy + y < H) px[(cy + y) * W + cx + x] = 90; }
  assert.equal(canvasLook(px, W, H), "dust");
  assert.equal(canvasLook(field(), W, H), null);
});

test("a soft colour field with film grain on it (a shader hero like Sola's) is read as a glow, not dust", () => {
  const px = new Uint8Array(W * H); let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x - W * 0.3, y - H * 0.2) / W; const v = 230 - 150 * Math.min(1, d * 1.4) + (rnd() - 0.5) * 2.5; px[y * W + x] = Math.max(0, Math.min(255, Math.round(v))); }
  assert.equal(canvasLook(px, W, H), "glow");
});
