import { test } from "node:test";
import assert from "node:assert/strict";
import { scorecard, scorecardLines } from "../src/lib/measured/scorecard";

const good = ["LOOK CHECK (desktop home page, 9 blocks side by side with the reference): every block looks like the reference. [1 round]", "MOTION CHECK (home page, 2 widths): every motion of the reference is kept.",
  "CLICK TEST index.html 1440px: 58/58 respond", "CLICK TEST index.html 390px: 31/31 respond", "PEOPLE CHECK (AI): 14 pictures looked at, people in 10: they get a stock photo.", "QUALITY GATE: PASSED (every page opened)"];

test("a build with every check passing is FINISHED", () => { const s = scorecard(good); assert.equal(s.finished, true); assert.equal(s.passed, 7); assert.match(scorecardLines(s)[0], /FINISHED, 7\/7/); });
test("one lost motion makes it NOT FINISHED and names the line", () => {
  const s = scorecard(good.map((n) => (n.startsWith("MOTION") ? "MOTION CHECK (home page, 2 widths): NOT READY, 20 motions of the reference are lost." : n)));
  assert.equal(s.finished, false); assert.equal(s.lines.find((x) => x.key === "motion")!.pass, false); assert.match(scorecardLines(s)[0], /NOT FINISHED, 6\/7/);
});
test("a check that was not measured is never a pass", () => { const s = scorecard(good.filter((n) => !n.startsWith("MOTION"))); assert.equal(s.finished, false); assert.equal(s.lines.find((x) => x.key === "motion")!.pass, null); });
test("an icon pointing at a missing shape fails the assets line", () => { const s = scorecard([...good.slice(0, 5), "QUALITY GATE: NOT READY. Fix these:", "   icon missing (1): 23 icons point at a shape that is not on the page"]); assert.equal(s.lines.find((x) => x.key === "assets")!.pass, false); });
test("a dead click fails the clicks line", () => { const s = scorecard([...good, "   no response: Billed yearly"]); assert.equal(s.lines.find((x) => x.key === "clicks")!.pass, false); });
test("the repeating look check that still differs fails the look line", () => { const s = scorecard(["LOOK CHECK (desktop home page, 9 blocks): 2 blocks looked different, 3 CSS fixes applied [3 rounds, STILL DIFFERENT after the last round]"]); assert.equal(s.lines[0].pass, false); });
