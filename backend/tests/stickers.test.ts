import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STICKER_NAMES, addStickers, decorGaps, sticker, stickerFor } from "../src/lib/stickers";
import { cleanSvg } from "../src/lib/draftassets";
import { blueprintText } from "../src/lib/refblueprint";
import { imageRules } from "../src/lib/imageplan";
import { VECTOR_TEXT } from "../src/lib/iconset";

test("every sticker is clean SVG in every look and uses the brand colour", () => {
  let withBrand = 0;
  for (const n of STICKER_NAMES) for (const look of ["sticker", "flat", "line"] as const) {
    const s = sticker(n, { color: "#F2A33A", look, face: true });
    assert.ok(cleanSvg(s).ok, `${n} ${look}`);
    if (look === "sticker" && /#f2a33a/.test(s)) withBrand++;
  }
  assert.ok(STICKER_NAMES.length >= 35);
  assert.ok(withBrand >= STICKER_NAMES.length - 6, `${withBrand} use the brand colour`);
});

test("subjects map to stickers by name, alias or a word inside", () => {
  assert.equal(stickerFor("sun"), "sun");
  assert.equal(stickerFor("Coffee"), "cup");
  assert.equal(stickerFor("paper plane"), "plane");
  assert.equal(stickerFor("a smiling sun"), "sun");
  assert.equal(stickerFor("earth yellow"), "planet");
  assert.equal(stickerFor("unicorn"), null);
});

test("addStickers writes one file per sticker, reports misses and is repeatable", () => {
  const r = addStickers([], { subjects: ["sun", "sunshine", "unicorn", "leaf"], color: "#16a34a", look: "line" });
  assert.deepEqual(r.files.map((f) => f.path).sort(), ["images/sticker-leaf-line.svg", "images/sticker-sun-line.svg"]);
  assert.deepEqual(r.missing, ["unicorn"]);
  assert.equal(r.made.find((m) => m.name === "leaf")?.float, "sway");
  const again = addStickers(r.files, { subjects: ["sun"], color: "#16a34a", look: "line" });
  assert.equal(again.files.length, 2);
});

test("decorGaps names missing drawings, edges and card shapes", () => {
  const ref = { stickers: ["sun 112px (upper centre, by the heading)", "3 unnamed drawings (140px): see"], edges: ["top edge: curved shape, 76px tall"], groups: [{ has: ["picture", "a coloured shape behind it"] }] };
  const g = decorGaps(ref, { stickers: [], edges: [], groups: [{ has: ["picture"] }] });
  assert.match(g, /4 small drawing/); assert.match(g, /top edge/); assert.match(g, /coloured shapes/);
  assert.equal(decorGaps(ref, { stickers: ["a", "b", "c"], edges: ["top edge: wave"], groups: [{ has: ["a coloured shape behind it"] }] }), "");
});

test("the blueprint text shows drawings and edges", () => {
  const t = blueprintText({ url: "x", height: 900, libs: [], sections: [{ i: 1, y: 0, h: 600, tag: "section", cls: "", ground: "#ffffff", dark: false, gradient: false, layout: "centred heading", groups: [], media: [], stickers: ["sun 112px (upper centre, by the heading)"], edges: ["bottom edge: curved shape, 76px tall"], controls: [], motion: [], buttons: [] }] });
  assert.match(t, /small drawings \(stickers\): sun 112px/); assert.match(t, /bottom edge: curved/);
});

test("every tool the prompts name exists in the build agent", () => {
  const src = readFileSync(new URL("../src/lib/claudebuild.ts", import.meta.url), "utf8");
  const have = new Set([...src.matchAll(/\{ name: "([a-z_]+)"/g)].map((m) => m[1]));
  const text = [imageRules("none"), imageRules("service"), imageRules("things"), VECTOR_TEXT].join("\n");
  const named = new Set([...text.matchAll(/\b((?:add|find|look|read|run|test|compare)_[a-z_]+)\b/g)].map((m) => m[1]));
  for (const n of named) assert.ok(have.has(n), `the prompt names ${n}, which is not a tool`);
  assert.ok(named.has("add_stickers") && named.has("add_illustration"));
});

test("moving backgrounds: a gap when the reference moves and the site does not", () => {
  const ref = { moving: ["a drawing (sun) floats (moved by script, endless)"], groups: [] };
  assert.match(decorGaps(ref, { groups: [] }), /background moves/);
  assert.equal(decorGaps(ref, { groups: [] }, '<img data-float="bob" src="x.svg">'), "");
  assert.equal(decorGaps(ref, { moving: ["a drawing (sun) floats (2s a cycle, endless)"], groups: [] }), "");
});

test("an edge drawn by the neighbouring section counts", () => {
  const ref = { edges: ["top edge: curved shape, 76px tall"], groups: [] };
  assert.match(decorGaps(ref, { groups: [] }), /top edge/);
  assert.equal(decorGaps(ref, { groups: [] }, "", { prevEdges: ["bottom edge: curved shape, 90px tall"] }), "");
  assert.match(decorGaps(ref, { groups: [] }, "", { prevEdges: ["top edge: curved shape, 90px tall"] }), /top edge/);
});
