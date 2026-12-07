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
