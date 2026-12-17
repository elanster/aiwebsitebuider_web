/* Live motion recording (src/lib/measured/liverec.ts): recorded parts are found in the captured HTML and replayed by valid script. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { tagLive, liveScript } from "../src/lib/measured/liverec";

const html = `<div class="s1-box-1"><h2 class="txt">{{t1}}</h2></div><div class="s1-box-1"><h2 class="txt">{{t2}}</h2></div>` +
  `<div class="s2-box-4" data-enter="3"><p>{{t3}}</p></div><div class="s3-box-9"><img src="https://framerusercontent.com/images/AbCdEf1234567890.png?w=1" data-pic="i1"></div>`;
const cap = { rename: { "framer-aaa": "s1-box-1", "framer-bbb": "s2-box-4", "framer-ccc": "s3-box-9" }, slots: [{ id: "t1", ref: "Stories by" }, { id: "t2", ref: "Other words" }, { id: "t3", ref: "Footer" }] };
const look = (o: number, t = "none", f = "none") => [o, t, f] as [number, string, string];

test("a scroll-linked part is found by its class and first words; only the matching twin is marked", () => {
  const r = tagLive(html, { d: [{ tag: "div", cls: ["framer-aaa"], leaf: "t:stories by", s: [[400, look(1, "matrix(0.5, 0, 0, 0.5, 0, 441)")], [-400, look(1)]] }], m: [] }, cap);
  assert.equal(r.marked, 1);
  assert.match(r.html, /<div data-mo="m1" class="s1-box-1"><h2 class="txt">\{\{t1\}\}/);
  assert.ok(r.motion.m1.d?.s);
});

test("a part the flow already animates (data-enter) keeps that; a picture part is found by its file", () => {
  const r = tagLive(html, { d: [{ tag: "div", cls: ["framer-bbb"], leaf: "t:footer", e: [look(0, "matrix(1, 0, 0, 1, 0, 80)"), look(1), 600, 0] },
    { tag: "div", cls: ["framer-ccc"], leaf: "i:AbCdEf12345678", e: [look(0), look(1), 600, 0] }], m: [] }, cap);
  assert.equal(r.marked, 1);
  assert.match(r.html, /<div data-mo="m\d+" data-mo-h class="s3-box-9">/);
  assert.doesNotMatch(r.html, /s2-box-4" data-enter="3" data-mo/);
});

test("a part with a plain entrance that moves with the scroll takes the recorded scroll motion (Ledgerly testimonial columns)", () => {
  const r = tagLive(html, { d: [{ tag: "div", cls: ["framer-bbb"], leaf: "t:footer", s: [[400, look(1, "matrix(1, 0, 0, 1, 0, -100)")], [-400, look(1, "matrix(1, 0, 0, 1, 0, 40)")]] }], m: [] }, cap);
  assert.equal(r.marked, 1);
  assert.match(r.html, /<div data-mo="m\d+" class="s2-box-4">/);
  assert.match(r.html, /<p data-enter="3">/);   // its card takes over the fade-in
  assert.doesNotMatch(r.html, /class="s2-box-4" data-enter|data-mo-enter/);
});

test("gradient stops that move (a glow or a faint name uncovered) are replayed by valid script", () => {
  const js = liveScript({ m1: { d: { e: [[1, "none", "none", [103, 116]], [1, "none", "none", [0, 60]], 600, 0] } }, m2: { d: { s: [[400, [1, "none", "none", [-75, 0]]], [-400, [1, "none", "none", [0, 100]]]] } } });
  assert.match(js, /\[103,116\]/);
  assert.doesNotThrow(() => new Function(js));
});

test("the replay script is valid JavaScript, and empty without motion", () => {
  assert.equal(liveScript({}), "");
  const js = liveScript({ m1: { d: { s: [[400, look(1, "matrix(0.5, 0, 0, 0.5, 0, 441)")], [-400, look(1, "none", "blur(14px)")]] } }, m2: { m: { e: [look(0), look(1), 600, 120] } } });
  assert.doesNotThrow(() => new Function(js));
});
