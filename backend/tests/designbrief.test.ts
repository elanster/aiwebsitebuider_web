import { test } from "node:test";
import assert from "node:assert/strict";
import { designBrief, briefFor, sectionKind } from "../src/lib/designbrief";
import { cardHover, cardLines, readCardLine } from "../src/lib/refcards";
import type { Scan } from "../src/lib/refscan";

const block = (o: Partial<Scan["blocks"][number]>): Scan["blocks"][number] => ({ y: 0, h: 600, bg: "#ffffff", dark: false, headings: 1, buttons: 0, images: 0, svgs: 0, canvases: 0, videos: 0, cols: 1, sticky: 0, ...o });
// shaped like the live Sola measurement (data/briefs/sola.json): a shader hero, picture cards, serif headings, mono labels
const scan: Scan = {
  styled: 236, anim: 4, trans: 40, pictures: 14, videos: 0, height: 11000, sticky: 0, fixed: 1, panels: 3, h3: 32, canvases: [{ y: 50, w: 1026, h: 807 }],
  families: [{ family: "Inter", count: 40, upper: 0, size: "14px", weight: "400", tracking: "normal" }, { family: "Roboto Mono", count: 12, upper: 12, size: "12px", weight: "500", tracking: "0.5px" }],
  h1: { size: "48px", weight: "400", tracking: "-0.96px", family: "Hedvig Letters Serif" }, body: { size: "14px", family: "Inter" },
  blocks: [block({ h: 765, canvases: 1, buttons: 2 }), block({ images: 4, cols: 2 }), block({ cols: 3, headings: 4 }), block({ cols: 2, images: 1 }), block({ headings: 1 }), block({ headings: 1, buttons: 1 }), block({ dark: true, bg: "#021b42", headings: 1 })],
};
const card = { count: 13, groups: 5, radius: 16, border: "none", shadow: "none" as const, padding: 0, ground: "same" as const, picture: true, widthPx: 652, titlePx: 32, hover: "it lifts, tilts or scales, its shadow changes" };
const facts = ["COMPONENTS SEEN ON THE REFERENCE (build them with the kit's ready components, same style, not a fresh invention):", "- glow: the reference has a large canvas with a soft field of glowing colour that drifts on its own and leans toward the mouse; use data-glow.", "- marquee: the reference has a ticker; add one.",
  "FRAME LINES MEASURED ON THE REFERENCE:", "- horizontal hairlines: 9 full-width line(s) (7 on section edges): put a 1px border-top.", ...cardLines(card)].join("\n");

test("the card facts line is read back exactly", () => {
  assert.deepEqual(readCardLine(cardLines(card).join("\n")), card);
  assert.equal(readCardLine("nothing here"), undefined);
  const b = { tf: "none", sh: "none", bg: "rgb(255, 255, 255)", bd: "rgb(0, 0, 0)" };
  assert.equal(cardHover(b, { ...b, tf: "matrix(1, 0, 0, 1, 0, -4)" }), "it lifts, tilts or scales");
  assert.equal(cardHover(b, b), "no change"); assert.equal(cardHover(b, null), "not observed");
});

test("the brief turns the scan into the banner, cards, fonts, frame and motion each agent needs", () => {
  const b = designBrief(scan, facts, { stops: 6, total: 80, byKind: { fade: { n: 30, dist: 0, ms: 1600 }, left: { n: 10, dist: 24, ms: 2000 } } });
  assert.deepEqual(b.banner, { type: "glow", ground: "light", heightPx: 765, why: "a soft glow field that follows the mouse was seen" });
  assert.equal(b.cards?.radius, 16); assert.equal(b.cards?.picture, true);
  assert.deepEqual(b.fonts.heading, { family: "Hedvig Letters Serif", sizePx: 48, weight: "400", tracking: "-0.96px" });
  assert.deepEqual(b.fonts.label, { family: "Roboto Mono", sizePx: 12, uppercase: true });
  assert.deepEqual(b.components, ["glow", "marquee"]);
  assert.deepEqual(b.frame, { hairlines: true, ticks: false, diamonds: false });
  assert.deepEqual([b.motion.amount, b.motion.entranceMs, b.motion.distancePx, b.motion.kinds], ["rich", 1700, 24, ["fade", "left"]]);   // distance: only the elements that travel (a fade has none)
  assert.deepEqual(b.sections.map((s) => s.kind), ["banner", "gallery", "card-grid", "split", "statement", "cta", "footer"]);
  assert.equal(b.page.stickyHeader, true); assert.deepEqual(b.notObserved, []);
});

test("nothing is guessed when the reference could not be measured", () => {
  const b = designBrief(undefined, "");
  assert.equal(b.banner.type, "type"); assert.equal(b.cards, undefined); assert.equal(b.motion.amount, "none");
  assert.ok(b.notObserved.some((n) => /could not be measured/.test(n)));
});

test("each agent gets only its own part of the brief", () => {
  const b = designBrief(scan, facts, null);
  const motion = JSON.parse(briefFor(b, "motion").split("\n")[1]);
  assert.deepEqual(Object.keys(motion), ["motion", "banner", "cardHover", "components"]);
  assert.ok(!("sections" in JSON.parse(briefFor(b, "banner").split("\n")[1])));
  assert.equal(JSON.parse(briefFor(b, "components").split("\n")[1]).cards.radius, 16);
  assert.equal(sectionKind(block({ videos: 1 }), 3, 8), "showcase");
});

test("the vector style line is read back exactly and joins the brief", async () => {
  const { vectorLines, readVectorLine } = await import("../src/lib/refvectors");
  const v = { icons: 24, iconStyle: "line" as const, iconStrokePx: 1.5, iconSizePx: 20, iconColours: 1, art: 3, artStyle: "mixed" as const, artColours: 4, gradients: true, animated: 2, decor: 1, svgImages: 0 };
  assert.deepEqual(readVectorLine(vectorLines(v).join("\n")), v);
  assert.deepEqual(designBrief(scan, vectorLines(v).join("\n"), null).vectors, v);
  assert.deepEqual(vectorLines({ ...v, icons: 0, art: 0 }), []);
});

test("a picture that zooms inside a still card counts as the card's hover", () => {
  const b = { tf: "none", sh: "none", bg: "x", bd: "y", img: "none|none" };
  assert.equal(cardHover(b, { ...b, img: "matrix(1.05, 0, 0, 1.05, 0, 0)|none" }), "its picture zooms or changes tone");
});

test("entrance kinds fall back to the study's measured entrance lines", async () => {
  const { entranceKinds, designBrief } = await import("../src/lib/designbrief");
  const facts = `MEASURED ENTRANCE MOTION on the reference, element by element:
- span (56 elements) fades in: use data-reveal="fade"
- div.a (6 elements) rises up from below by 30px while fading, about 400ms: use data-from="down" data-dist="30"
- div.b (2 elements) rises up from below by 20px while fading, about 650ms: use data-from="down" data-dist="20"
- div.c (1 element) drops in from above by 40px, about 550ms: use data-from="up" data-dist="40"`;
  assert.deepEqual(entranceKinds(facts), [["fade", { n: 56, dist: 0, ms: 0 }], ["down", { n: 8, dist: 30, ms: 650 }], ["up", { n: 1, dist: 40, ms: 550 }]]);
  const b = designBrief(undefined, facts, null);
  assert.deepEqual(b.motion.kinds, ["fade", "down", "up"]);
  assert.equal(b.motion.entranceMs, 639, "the time is averaged only over the rows that measured one");
  assert.equal(b.motion.distancePx, 31);
});
