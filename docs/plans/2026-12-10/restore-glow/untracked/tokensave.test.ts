import { test } from "node:test";
import assert from "node:assert/strict";
import { dropDuplicateEntrances, kitManual } from "../src/lib/claudebuild";
import { pickKit } from "../src/lib/motionkit";

test("kit manual: whole manual on the first call, then only the new modules' lines", () => {
  const sent = new Set<string>();
  const first = kitManual(pickKit(["reveal", "stagger"]), sent);
  assert.match(first, /MOTION KIT ALREADY LOADED/); assert.match(first, /- reveal:/); assert.match(first, /- stagger:/);
  const second = kitManual(pickKit(["reveal", "stagger", "filter"]), sent);
  assert.doesNotMatch(second, /MOTION KIT ALREADY LOADED/); assert.doesNotMatch(second, /- reveal:/);
  assert.match(second, /- filter: /); assert.ok(second.length < first.length / 2);
  assert.match(kitManual(pickKit(["reveal"]), sent), /already described/);
  // a new agent conversation (the set cleared) gets the whole manual again
  sent.clear(); assert.match(kitManual(pickKit(["filter"]), sent), /MOTION KIT ALREADY LOADED/);
});

test("the entrance list measured on the reference is sent once, not twice", () => {
  const facts = "Fonts: Inter\nMEASURED ENTRANCE MOTION on the reference, element by element (side): vary the sides:\n- span (14 elements) fades in: use data-reveal=\"fade\"\n- div (4 elements) rises: use data-from=\"down\"\n\nBLUEPRINT stays";
  const theme = "MOTION THEME\n- ENTRANCES MEASURED ON THE REFERENCE, element by element: use these\n  * span fades in";
  const out = dropDuplicateEntrances(facts, theme);
  assert.doesNotMatch(out, /MEASURED ENTRANCE MOTION|span \(14 elements\)/); assert.match(out, /Fonts: Inter/); assert.match(out, /BLUEPRINT stays/);
  // without a list in the motion theme, the scan's list is the only one and stays
  assert.equal(dropDuplicateEntrances(facts, "MOTION THEME\n- No entrance or scroll effects"), facts);
});

test("rewrite hint: the share of a rewritten file's lines that were already there", async () => {
  const { unchangedShare } = await import("../src/lib/claudebuild");
  const page = Array.from({ length: 40 }, (_, i) => `<p>line ${i}</p>`).join("\n");
  assert.equal(unchangedShare(page, page), 1);
  assert.ok(unchangedShare(page, page.replace("<p>line 3</p>", "<p>new</p>")) > 0.95);
  assert.equal(unchangedShare(page, "<h1>All new</h1>\n<p>other</p>"), 0);
  // a repeated line counts only as often as it was there before
  assert.equal(unchangedShare("<li>a</li>", "<li>a</li>\n<li>a</li>"), 0.5);
});
