import { test } from "node:test";
import assert from "node:assert/strict";
import { sectionDiff } from "../src/lib/inspector";
import type { BpSection } from "../src/lib/refblueprint";

const base = (): BpSection => ({
  i: 1, y: 0, h: 800, tag: "section", cls: "", ground: "#ffffff", dark: false, gradient: false, layout: "two columns",
  eyebrow: "Features", heading: { tag: "h2", text: "Fast", size: 56, weight: 700, accents: ["fast"], align: "left" }, lead: "Short text",
  groups: [{ n: 3, w: 380, h: 420, has: ["image", "title"], sample: "Card" }], media: ["phone"], controls: ["tabs: 3"], motion: ["fade up", "marquee"], buttons: ["Start"],
});

test("matching sections give no differences", () => {
  assert.deepEqual(sectionDiff(base(), base()), []);
});

test("height, ground, heading, card count and motion differences are measured", () => {
  const mine: BpSection = { ...base(), h: 1400, dark: true, ground: "#111111", heading: undefined, groups: [{ n: 2, w: 370, h: 400, has: ["title"], sample: "x" }], motion: ["fade up"] };
  const d = sectionDiff(base(), mine).join("\n");
  assert.match(d, /Height: reference 800px, yours 1400px \(taller\)/);
  assert.match(d, /Ground: the reference is light/);
  assert.match(d, /Heading: the reference has a H2 heading/);
  assert.match(d, /reference has 3 blocks .* yours has 2/);
  assert.match(d, /Motion the reference section has and yours lacks: marquee/);
});

test("a missing card group, label, controls and pictures are named", () => {
  const mine: BpSection = { ...base(), eyebrow: undefined, groups: [], controls: [], media: [] };
  const d = sectionDiff(base(), mine).join("\n");
  assert.match(d, /yours has no group like it/);
  assert.match(d, /Label above the heading/);
  assert.match(d, /Controls the reference has and yours lacks: tabs/);
  assert.match(d, /Pictures and mock-ups: the reference has 1, yours 0/);
});
