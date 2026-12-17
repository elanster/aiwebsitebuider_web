import { test } from "node:test";
import assert from "node:assert/strict";
import { positionTargets, applyMotionFix } from "../src/lib/measured/motionfix";
import type { PageMotion, MotionEl } from "../src/lib/measured/motiongap";

const el = (o: Partial<MotionEl>): MotionEl => ({ key: "k", tag: "h2", text: "", y: 0, fx: [], path: "0", x: 100, w: 600, h: 60, ...o });
const page = (els: MotionEl[], height = 4000): PageMotion => ({ url: "", height, els, tags: {}, head: {} });

test("a part the reference animates is found in the copy by place, not by words", () => {
  const ref = page([el({ key: "ref words", text: "All your work", y: 1000, fx: ["enter"] })]);
  const mine = page([el({ key: "my words", text: "Send invoices", y: 1010, path: "2>1", fx: [] }), el({ key: "far", y: 2500, path: "3" })]);
  const r = positionTargets(ref, mine);
  assert.deepEqual(r.targets.map((t) => t.path), ["2>1"]);
  assert.equal(r.unmatched.length, 0);
});
test("a part that already moves, or sits elsewhere, gets no fix", () => {
  const ref = page([el({ key: "a", y: 1000, fx: ["enter"] }), el({ key: "b", y: 3000, fx: ["enter"] })]);
  const mine = page([el({ key: "x", y: 1000, path: "1", fx: ["enter"] })]);
  const r = positionTargets(ref, mine);
  assert.equal(r.targets.length, 0); assert.equal(r.unmatched.length, 1);
});
test("applyMotionFix adds the style once and replaces the script block each round", () => {
  const files = [{ path: "css/style.css", content: "a{}" }, { path: "js/script.js", content: "(function(){})();" }];
  applyMotionFix(files, ["1>2"]); applyMotionFix(files, ["3"]);
  assert.equal((files[0].content!.match(/data-auto-in\]\{opacity:0/g) ?? []).length, 1);
  assert.equal((files[1].content!.match(/motion fixer: entrances/g) ?? []).length, 1);
  assert.match(files[1].content!, /"1>2","3"/);
});
