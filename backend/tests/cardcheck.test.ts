import { test } from "node:test";
import assert from "node:assert/strict";
import { compareCards } from "../src/lib/cardcheck";

const sola = { count: 13, groups: 5, radius: 16, border: "none", shadow: "none" as const, padding: 0, ground: "same" as const, picture: true, widthPx: 652, titlePx: 32, hover: "no change" };
test("the card check names each way our cards differ from the reference's", () => {
  const g = compareCards(sola, { ...sola, count: 17, radius: 12, padding: 20, ground: "lighter", picture: false, widthPx: 316, titlePx: 0 });
  assert.deepEqual(g.map((x) => x.id).sort(), ["card-ground", "card-picture", "card-title", "card-width"]);
  assert.match(g.find((x) => x.id === "card-width")!.fix, /652px wide: 2 per row/);
});
test("matching cards give no differences; a page without cards is one finding", () => {
  assert.deepEqual(compareCards(sola, { ...sola, radius: 18, widthPx: 600 }), []);
  assert.equal(compareCards(sola, null)[0].id, "card-missing");
});
