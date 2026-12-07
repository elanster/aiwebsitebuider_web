import { test } from "node:test";
import assert from "node:assert/strict";
import { matchTaste } from "../src/lib/tastematch";
import { allRefs } from "../src/lib/framerrefs";

const church = { kind: "Church", styles: ["Friendly and modern"], color: "Earthy and natural" };
const pick = (recent: string[], r = 0.5) => matchTaste(church, undefined, 5, undefined, { recent, random: () => r }).matches[0].slug;

test("without variety the ranking stays the same (the plain matcher is unchanged)", () => {
  assert.equal(matchTaste(church).matches[0].slug, matchTaste(church).matches[0].slug);
});

test("church sites do not all get the same reference: one recent drafts have not used comes first", () => {
  const plain = matchTaste(church).matches[0].slug;
  const first = pick([plain]);
  assert.notEqual(first, plain, "the reference just used is not picked again");
  const seen = [plain]; for (let i = 0; i < 6; i++) seen.unshift(pick(seen));
  assert.equal(new Set(seen).size, 7, `seven builds in a row, seven different references: ${seen.join(", ")}`);
  const m = matchTaste(church, undefined, 5, undefined, { recent: [plain] }).matches[0];
  assert.ok(m.purposeMatch && m.seeable, "still a church reference that can be opened");
  assert.ok(m.reasons.some((r) => /fit your answers almost equally well/.test(r)), "the reason says why it was chosen");
});

test("with no history the pick varies at random among equally good references", () => {
  const seq = (seed: number) => () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const picks = new Set([1, 2, 3, 4, 5, 6].map((n) => matchTaste(church, undefined, 5, undefined, { recent: [], random: seq(n) }).matches[0].slug));
  assert.ok(picks.size > 1, [...picks].join(", "));
});

test("variety never swaps in a reference made for another kind of site, however often the best one was used", () => {
  const all = allRefs(); const best = all.find((r) => r.slug === "church-emanu-church-religion-html-template")!;
  const others = all.filter((r) => r.preview && !/church|religio|faith|ministry/i.test(r.slug + r.name + r.categories.join(" "))).slice(0, 30);
  const r = matchTaste(church, [best, ...others], 5, undefined, { recent: [best.slug, best.slug, best.slug], random: () => 0 });
  assert.equal(r.matches[0].slug, best.slug);
});
