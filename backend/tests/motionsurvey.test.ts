import { test } from "node:test";
import assert from "node:assert/strict";
import { KIT, buildKit, kitNeeds, pickKit, pruneKit } from "../src/lib/motionkit";
import { SURVEY_KIT, SURVEY_TRIGGERS } from "../src/lib/motionkit-survey";
import { SECTION_LIBRARY } from "../src/lib/sections";
import { PACK_J } from "../src/lib/sectionpack-j";
import { checkFiles } from "../src/lib/aisite";
import { evalInSite } from "../src/lib/rendercheck";
import { motionScript, motionThemeFrom, motionThemePrompt, kindOfWords, type CapturedMotion } from "../src/lib/refmotion";

test("survey kit: every module is in the kit, has a trigger, and is safe", () => {
  for (const m of SURVEY_KIT) {
    assert.ok(KIT.some((k) => k.id === m.id), `${m.id} is in the kit`);
    assert.deepEqual(kitNeeds(`<div ${SURVEY_TRIGGERS[m.id]}="x"></div>`), [m.id]);
    assert.ok(!/eval\s*\(|new Function|document\.write|innerHTML|webgl/i.test(m.js), `${m.id} has unsafe code`);
  }
  const k = buildKit(pickKit(SURVEY_KIT.map((m) => m.id)));
  const ok = checkFiles([{ path: "index.html", content: "<!doctype html><title>x</title>" }, ...k.files]);
  assert.ok(ok.ok, ok.ok ? "" : ok.error);
});

test("pruneKit reads whole attributes: data-floaters does not keep the float module", () => {
  const k = buildKit(pickKit(["floatfx", "floaters"]));
  const page = { path: "index.html", content: `<!doctype html><html><head><link rel="stylesheet" href="css/kit.css"></head><body><div data-floaters></div><script src="js/kit.js"></script></body></html>` };
  assert.deepEqual(pruneKit([page, ...k.files]).removed, ["floatfx"]);
});

test("pack J: the new sections are in the library and drive the new modules", () => {
  const all = Object.values(PACK_J).flat();
  const need = new Set(all.flatMap((v) => kitNeeds(v.html)));
  for (const id of ["letters", "scrub", "pointer", "stack", "floatfx", "roll", "reveal"]) assert.ok(need.has(id), `a pack-J section uses ${id}`);
  for (const style of ["blur", "blur-rise", "flip"]) assert.ok(all.some((v) => v.html.includes(`data-reveal="${style}"`)), `a section uses the ${style} entrance`);
  const lib = SECTION_LIBRARY.flatMap((t) => t.variants.map((v) => v.id));
  for (const v of all) assert.ok(lib.includes(v.id), `${v.id} is in the section library`);
});

const SCENARIO = `(async function(){var out={},sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})},$=function(s){return document.querySelector(s)};
var h=$('[data-letters]');out.label=h.getAttribute('aria-label');out.chars=h.querySelectorAll('.lt-c').length;out.mode=h.classList.contains('lt-blur');
await sleep(1400);out.shownAfter=getComputedStyle(h.querySelector('.lt-c')).opacity;out.blurIn=$('#bl').classList.contains('is-in');
var b=$('[data-roll]');out.roll=b.querySelectorAll('.roll-t').length;out.rollLabel=b.getAttribute('aria-label');
out.float=getComputedStyle($('[data-float]')).animationName;
var sc=$('[data-scrub]');out.scrubStart=parseFloat(sc.style.scale);sc.scrollIntoView({block:'center'});await sleep(400);out.scrubLater=parseFloat(sc.style.scale);
var st=$('[data-stack]');st.scrollIntoView({block:'start'});window.scrollBy(0,700);await sleep(400);out.stackFirst=parseFloat(st.children[0].style.scale||'1');
var area=$('[data-pointer]');area.scrollIntoView({block:'center'});await sleep(200);var r=area.getBoundingClientRect();
area.dispatchEvent(new PointerEvent('pointermove',{clientX:r.left+r.width*.95,clientY:r.top+r.height*.95,bubbles:true}));await sleep(900);out.layer=$('[data-depth]').style.transform;
return out;})()`;

test("survey kit in a real browser: letters, blur, roll, float, scrub, stack, pointer", async (t) => {
  const k = buildKit(pickKit(["reveal", ...SURVEY_KIT.map((m) => m.id)]));
  const card = (n: number) => `<article style="height:260px;background:#eee;border:1px solid #ccc">card ${n}</article>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>survey</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="css/kit.css"></head><body style="margin:0">
<h1 data-letters="blur">Hello world</h1><p id="bl" data-reveal="blur">focus</p><a href="#x" data-roll>Start now</a><span data-float="bob">badge</span>
<div style="height:1400px"></div><div data-scrub="scale .8 1" style="height:300px;background:#999">picture</div>
<div style="height:600px"></div><div data-stack style="--stack-top:0px">${[1, 2, 3, 4].map(card).join("")}</div><div style="height:900px"></div>
<section data-pointer style="height:500px;position:relative"><div data-depth="40" style="position:absolute;left:20px;top:20px;width:80px;height:80px;background:#555"></div></section><div style="height:800px"></div>
<script src="js/kit.js"></script></body></html>`;
  const r = await evalInSite([{ path: "index.html", content: html }, ...k.files], SCENARIO, { width: 1280, height: 800 });
  if (!r.available) return t.skip("no Chrome or Edge on this machine");
  assert.ok(!r.error, r.error);
  const o = r.value as Record<string, string | number | boolean>;
  assert.equal(o.label, "Hello world", "screen readers get the whole heading"); assert.equal(o.chars, 10, "one span per letter, spaces kept out");
  assert.equal(o.mode, true, "the blur style is on"); assert.equal(o.shownAfter, "1", "the letters come in once seen"); assert.equal(o.blurIn, true);
  assert.equal(o.roll, 2, "the button words are doubled for the roll"); assert.equal(o.rollLabel, "Start now");
  assert.equal(o.float, "fl-bob");
  assert.ok((o.scrubLater as number) > (o.scrubStart as number), `scale follows the scroll (${o.scrubStart} → ${o.scrubLater})`);
  assert.ok((o.stackFirst as number) < 1, `the card underneath shrinks (${o.stackFirst})`);
  assert.match(String(o.layer), /translate3d\((?!0px, 0px)/, "the layer moved with the pointer");
});

test("the reference study sees blur-in, scroll-linked scale, mouse layers, split letters and card stacks", async (t) => {
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>ref</title><style>body{margin:0}.st>div{position:sticky;top:0;height:200px;background:#ddd}</style></head><body>
<h1 id="h">${"Animated".split("").map((c) => `<span><span>${c}</span></span>`).join("")}</h1>
<section id="area" style="height:400px;position:relative"><div class="l" style="position:absolute;left:600px;top:20px;width:60px;height:60px;background:#888"></div><div class="l" style="position:absolute;left:800px;top:120px;width:60px;height:60px;background:#888"></div></section>
<div id="sc" style="height:300px;background:#999;margin-top:600px"></div><div class="st" style="margin-top:400px"><div>a</div><div>b</div><div>c</div></div><div style="height:2600px"></div>
<script>document.getElementById('h').animate([{opacity:0,filter:'blur(10px)'},{opacity:1,filter:'blur(0px)'}],{duration:800});
addEventListener('scroll',function(){var e=document.getElementById('sc'),r=e.getBoundingClientRect();e.style.transform='scale('+(0.8+Math.max(0,Math.min(1,(innerHeight-r.top)/innerHeight))*0.2).toFixed(3)+')'});
document.getElementById('area').addEventListener('pointermove',function(ev){[].forEach.call(document.querySelectorAll('.l'),function(l,i){l.style.transform='translate('+(ev.clientX/50*(i+1)).toFixed(1)+'px,0)'})});</script></body></html>`;
  const steps = [300, 600, 900, 1200, 1500].map((y) => `scrollTo(0,${y});await sleep(120);${motionScript("scroll")};`).join("");
  const moves = [[100, 100], [200, 150], [300, 200]].map(([x, y]) => `scrollTo(0,0);await sleep(350);document.getElementById('area').dispatchEvent(new PointerEvent('pointermove',{clientX:${x},clientY:${y},bubbles:true}));await sleep(30);`).join("");
  const expr = `(async function(){var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})};${motionScript("load")};${steps}${moves}return ${motionScript("final")};})()`;
  const r = await evalInSite([{ path: "index.html", content: page }], expr, { width: 1280, height: 800 });
  if (!r.available) return t.skip("no Chrome or Edge on this machine");
  assert.ok(!r.error, r.error);
  const c = r.value as CapturedMotion;
  assert.ok((c.hints.blur ?? 0) >= 1, "blur-in"); assert.ok((c.hints.scrub ?? 0) >= 1, "scroll-linked scale"); assert.ok((c.hints.pointer ?? 0) >= 2, "layers moved by the pointer");
  assert.ok((c.hints.letters ?? 0) >= 8, "split letters"); assert.ok((c.hints.stack ?? 0) >= 1, "sticky card stack");
  const kinds = motionThemeFrom(c).effects.map((e) => e.kind);
  for (const k of ["blur-in", "scrub", "pointer", "letters", "stack"]) assert.ok(kinds.includes(k as never), `theme has ${k}`);
  const prompt = motionThemePrompt(motionThemeFrom(c));
  for (const a of ['data-reveal="blur"', "data-scrub", "data-pointer", "data-letters", "data-stack"]) assert.ok(prompt.includes(a), `the build is told to use ${a}`);
});

test("the client's words name the survey effects", () => {
  assert.equal(kindOfWords("headline that appears letter by letter"), "letters");
  assert.equal(kindOfWords("blur in on scroll"), "blur-in");
  assert.equal(kindOfWords("stacked cards"), "stack");
  assert.equal(kindOfWords("pictures follow the mouse"), "pointer");
  assert.equal(kindOfWords("image scales up on scroll"), "scrub");
});
