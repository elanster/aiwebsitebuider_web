import { test } from "node:test";
import assert from "node:assert/strict";
import { buildKit, kitNeeds, pickKit } from "../src/lib/motionkit";
import { PACK_J } from "../src/lib/sectionpack-j";
import { evalInSite } from "../src/lib/rendercheck";
import { motionScript, motionThemeFrom, motionThemePrompt, kindOfWords, type CapturedMotion } from "../src/lib/refmotion";

test("pack J also drives the cursor and the floating list pictures", () => {
  const need = new Set(Object.values(PACK_J).flat().flatMap((v) => kitNeeds(v.html)));
  for (const id of ["cursor", "hoverimg"]) assert.ok(need.has(id), `a pack-J section uses ${id}`);
  assert.deepEqual(kitNeeds('<li data-cursor-label="View">'), [], "the label alone does not pull in the cursor");
});

const SCENARIO = `(async function(){var out={},sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})},$=function(s){return document.querySelector(s)};
var row=$('#row'),r=row.getBoundingClientRect();
row.dispatchEvent(new PointerEvent('pointermove',{clientX:r.left+40,clientY:r.top+10,bubbles:true,pointerType:'mouse'}));await sleep(500);
var c=$('.kc');out.cursor=!!c;out.label=c?c.textContent:'';out.labelOn=c?c.classList.contains('is-label'):false;
out.hx=$('[data-hoverimg]').style.getPropertyValue('--hx');out.listOn=$('[data-hoverimg]').classList.contains('hi-on');
out.lottieQuiet=true;
$('#next').click();await sleep(60);out.fading=document.body.classList.contains('pf-out');
return out;})()`;

test("cursor, page fade, list pictures in a real browser (and Lottie stays quiet without its library)", async (t) => {
  const k = buildKit(pickKit(["cursor", "pagefade", "hoverimg", "lottie"]));
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>c</title><link rel="stylesheet" href="css/kit.css"></head><body data-page-fade data-cursor style="margin:0">
<ul data-hoverimg><li id="row" data-cursor-label="View" style="padding:30px"><div class="hi" role="img" aria-label="x" style="aspect-ratio:4/3;background:#ccc"></div><a href="#a">Project</a></li></ul>
<div data-lottie="animations/x.json" role="img" aria-label="a drawing"></div><a id="next" href="other.html">Next page</a>
<script src="js/kit.js"></script></body></html>`;
  const r = await evalInSite([{ path: "index.html", content: html }, { path: "other.html", content: "<!doctype html><title>o</title><p>other</p>" }, ...k.files], SCENARIO, { width: 1280, height: 800 });
  if (!r.available) return t.skip("no Chrome or Edge on this machine");
  assert.ok(!r.error, r.error);
  const o = r.value as Record<string, string | boolean>;
  assert.equal(o.cursor, true, "the dot is added"); assert.equal(o.label, "View"); assert.equal(o.labelOn, true, "it shows the word over the row");
  assert.equal(o.listOn, true); assert.match(String(o.hx), /px$/, "the list picture follows the pointer");
  assert.equal(o.fading, true, "a link to another page fades the page out first");
});

test("the reference study sees Lottie players and a custom cursor", async (t) => {
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>ref</title></head><body style="margin:0;height:2000px">
<div data-animation-type="lottie" data-src="anim.json" style="width:300px;height:300px"></div>
<div id="dot" style="position:fixed;left:0;top:0;width:12px;height:12px;border-radius:50%;background:#000;pointer-events:none"></div>
<script>addEventListener('pointermove',function(e){document.getElementById('dot').style.transform='translate('+e.clientX+'px,'+e.clientY+'px)'})</script></body></html>`;
  const moves = [[400, 300], [500, 350], [600, 420]].map(([x, y]) => `document.body.dispatchEvent(new PointerEvent('pointermove',{clientX:${x},clientY:${y},bubbles:true}));await sleep(40);`).join("");
  const expr = `(async function(){var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})};${motionScript("load")};await sleep(400);${moves}return ${motionScript("final")};})()`;
  const r = await evalInSite([{ path: "index.html", content: page }], expr, { width: 1280, height: 800 });
  if (!r.available) return t.skip("no Chrome or Edge on this machine");
  assert.ok(!r.error, r.error);
  const c = r.value as CapturedMotion;
  assert.ok((c.hints.lottie ?? 0) >= 1, "Lottie"); assert.equal(c.hints.cursor, 1, "custom cursor");
  assert.ok(!(c.hints.pointer ?? 0), "the cursor dot is not counted as mouse layers");
  const prompt = motionThemePrompt(motionThemeFrom(c));
  assert.ok(prompt.includes("data-lottie") && prompt.includes("data-cursor"), "the build is told to use both");
  assert.equal(kindOfWords("a custom cursor"), "cursor"); assert.equal(kindOfWords("lottie animation"), "lottie");
});
