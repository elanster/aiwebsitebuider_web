import { test } from "node:test";
import assert from "node:assert/strict";
import { KIT, buildKit, kitCatalog, pickKit, pruneKit } from "../src/lib/motionkit";
import { checkFiles } from "../src/lib/aisite";
import { evalInSite } from "../src/lib/rendercheck";

/* The "wow" modules: each one's trigger attribute (how pruneKit and the AI find it) and whether it animates. */
const WOW: Record<string, string> = { tilt: "data-tilt", spotlight: "data-spotlight", mesh: "data-mesh", words: "data-words", hscroll: "data-hscroll", compare: "data-compare", magnetic: "data-magnetic", maskreveal: "data-mask", scrollcolor: "data-ground", progress: "data-progress" };
const WOW_IDS = Object.keys(WOW);
const ORIGINAL = ["reveal", "stagger", "stepper", "tabs", "filter", "counters", "bars", "marquee", "parallax", "header", "typing", "flow", "spark", "dots", "orbit", "ruler", "menu", "scramble", "art"];
const page = (body: string) => ({ path: "index.html", content: `<!doctype html><html><head><link rel="stylesheet" href="css/kit.css"></head><body>${body}<script src="js/kit.js"></script></body></html>` });

test("wow kit: ids are unique, kebab-case, and every wow module is complete", () => {
  const ids = KIT.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length, "ids are unique");
  for (const id of ids) assert.match(id, /^[a-z]+(-[a-z]+)*$/, `${id} is kebab-case`);
  for (const id of WOW_IDS) {
    const m = KIT.find((k) => k.id === id);
    assert.ok(m, `${id} exists`);
    for (const f of ["use", "doc", "js", "css"] as const) assert.ok(m[f].trim().length > 20, `${id}.${f} is not empty`);
    assert.ok(m.js.includes(`function ${id}(`), `${id}.js defines function ${id}() (pruneKit finds modules by that)`);
    assert.ok(m.doc.includes(WOW[id]), `${id}.doc names ${WOW[id]}`);
  }
  assert.ok(WOW_IDS.length >= 8);
});

test("wow kit: every script parses, css braces balance, animated css honours reduced motion", () => {
  for (const m of KIT) {
    assert.doesNotThrow(() => new Function(m.js), `${m.id}.js parses`);
    const css = m.css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/"[^"]*"/g, '""');
    assert.equal(css.split("{").length, css.split("}").length, `${m.id}.css braces balance`);
  }
  assert.doesNotThrow(() => new Function(buildKit(KIT).files[0].content), "the whole kit.js parses");
  for (const id of WOW_IDS) {
    const m = KIT.find((k) => k.id === id)!;
    if (/animation|transition/.test(m.css)) assert.match(m.css, /prefers-reduced-motion\s*:\s*reduce/, `${id} animates, so its css has a reduced-motion rule`);
    // a hex colour may only appear as the fallback of a custom property (",#2563eb)"); the mask's neutral "#000" is not a visible colour
    assert.ok(!/[^,]#[0-9a-f]{3,8}\b/i.test(m.css.replace(/linear-gradient\(#000 0 0\)/g, "")), `${id}.css has no hard-coded colour outside var() fallbacks`);
  }
});

test("wow kit: safe code, passes the site's file rules, catalogue stays one short line per module", () => {
  const k = buildKit(KIT);
  const ok = checkFiles([{ path: "index.html", content: "<!doctype html><title>x</title>" }, ...k.files]);
  assert.ok(ok.ok, ok.ok ? "" : ok.error);
  for (const f of k.files) assert.ok(!/eval\s*\(|new Function|document\.write|innerHTML|outerHTML|insertAdjacentHTML/.test(f.content), `${f.path} has unsafe code`);
  const lines = kitCatalog().split("\n");
  assert.equal(lines.length, KIT.length, "one line per module");
  for (const id of WOW_IDS) { const l = lines.find((x) => x.startsWith(`- ${id}:`)); assert.ok(l, `${id} is in the catalogue`); assert.ok(l.length < 190, `${id}'s catalogue line is short (${l.length})`); }
});

test("wow kit: buildKit contains every picked wow module and calls it after the page is parsed", () => {
  const k = buildKit(pickKit(WOW_IDS));
  const js = k.files.find((f) => f.path === "js/kit.js")!.content;
  for (const id of WOW_IDS) { assert.ok(js.includes(`function ${id}(`), `${id} is in kit.js`); assert.ok(js.includes(`${id}()`), `${id}() is called`); assert.ok(k.doc.includes(`- ${id}: `), `${id} is in the AI doc`); }
  assert.ok(js.includes("DOMContentLoaded"), "a script that runs early waits for the parsed page");
  assert.ok(js.indexOf("classList.add('js')") > js.indexOf("progress()"), "the js class comes after every module started");
});

test("wow kit: pruneKit keeps a module whose attribute is on a page and drops the rest", () => {
  const k = buildKit(pickKit(WOW_IDS));
  for (const id of WOW_IDS) {
    const r = pruneKit([page(`<div ${WOW[id]}="x">a</div>`), ...k.files]);
    assert.deepEqual(r.removed.sort(), WOW_IDS.filter((x) => x !== id).sort(), `only ${id} is kept`);
    const js = r.files.find((f) => f.path === "js/kit.js")!.content;
    assert.ok(js.includes(`function ${id}(`), `${id} stays in kit.js`);
    for (const o of WOW_IDS.filter((x) => x !== id)) assert.ok(!js.includes(`function ${o}(`), `${o} is gone`);
  }
  const all = pruneKit([page(WOW_IDS.map((id) => `<i ${WOW[id]}></i>`).join("")), ...k.files]);
  assert.deepEqual(all.removed, [], "all used: nothing removed");
  const none = pruneKit([page("<p>plain</p>"), ...k.files]);
  assert.ok(!none.files.some((f) => /kit\.(js|css)$/.test(f.path)), "none used: files go");
});

test("wow kit: size growth", () => {
  const sizes = (ids: string[]) => { const f = buildKit(KIT.filter((m) => ids.includes(m.id))).files; return { js: f.find((x) => x.path === "js/kit.js")!.content.length, css: f.find((x) => x.path === "css/kit.css")!.content.length }; };
  const before = sizes(ORIGINAL), after = sizes(KIT.map((m) => m.id));
  console.log(`kit.js ${before.js} -> ${after.js} bytes (+${after.js - before.js}), kit.css ${before.css} -> ${after.css} bytes (+${after.css - before.css}), doc ${buildKit(KIT).doc.length} chars`);
  // the whole kit; a site ships only the modules its pages use (pruneKit). Raised from 40k/24k for the Consilio-gap modules (motionkit-extra.ts) and the motion-survey modules (motionkit-survey.ts).
  // raised by 6k on 11 Dec for the WebGL shader banner and the integrations logo orbit (motionkit-extra.ts)
  // raised by 4k on 14 Dec for the pinned scroll scene (motionkit-survey.ts, Kora)
  assert.ok(after.js - before.js < 62_000, "kit.js grew by a reasonable amount");
  assert.ok(after.css - before.css < 34_000, "kit.css grew by a reasonable amount");
});

const BODY = `<style>:root{--bg:#ffffff;--ink:#111111;--accent:#2563eb}body{margin:0;background:var(--bg);color:var(--ink)}.card{width:62vw;height:200px;background:var(--bg-alt,#eee)}</style>
<div data-progress></div>
<section id="mesh" data-mesh style="height:300px"><h1 id="words" data-words>Make every second count</h1></section>
<div id="tilt" data-tilt style="width:300px;height:200px;margin:20px">card</div>
<div id="spot" data-spotlight style="display:grid;grid-template-columns:1fr 1fr;height:160px"><div>a</div><div>b</div></div>
<a id="mag" href="#" data-magnetic="0.4" style="margin:60px;display:inline-block;width:120px;height:40px">Go</a>
<div style="height:500px">gap</div>
<figure id="mask" data-mask="left" style="margin:0;height:200px;background:var(--accent)"></figure>
<div id="cmp" data-compare style="width:400px;height:200px"><div style="background:var(--accent)">before</div><div style="background:var(--ink)">after</div></div>
<section id="hs" data-hscroll><div class="hscroll-track"><div class="card">1</div><div class="card">2</div><div class="card">3</div><div class="card">4</div><div class="card">5</div></div></section>
<section id="dk" data-ground="dark" style="height:1000px">dark ground</section>
<div style="height:600px">end</div>`;

const SCENARIO = `(async function(){var out={},sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})},$=function(s){return document.querySelector(s)},raf=function(){return new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(r)})})};
out.js=document.documentElement.classList.contains('js');out.fine=matchMedia('(hover: hover) and (pointer: fine)').matches;
out.meshArmed=$('#mesh').classList.contains('is-armed');
await sleep(500);var w=$('#words');out.wordSpans=w.querySelectorAll('.kit-w').length;out.wordLabel=w.getAttribute('aria-label');out.wordText=w.textContent.replace(/\\s+/g,' ').trim();out.wordHidden=w.querySelectorAll('.kit-w[aria-hidden=true]').length;out.wordIn=w.classList.contains('is-in');
function ptr(el,type,fx,fy){var r=el.getBoundingClientRect();el.dispatchEvent(new PointerEvent(type,{clientX:r.left+r.width*fx,clientY:r.top+r.height*fy,pointerType:'mouse',bubbles:true}));}
var t=$('#tilt');ptr(t,'pointermove',.9,.2);await raf();out.tiltArmed=t.classList.contains('is-armed');out.tiltRy=parseFloat(t.style.getPropertyValue('--ry'));out.tiltRx=parseFloat(t.style.getPropertyValue('--rx'));t.dispatchEvent(new PointerEvent('pointerleave',{pointerType:'mouse'}));await raf();out.tiltReset=parseFloat(t.style.getPropertyValue('--ry'));
var s=$('#spot');ptr(s,'pointermove',.75,.5);await raf();out.spotCards=s.querySelectorAll('.kit-spot-card').length;out.spotMx=s.style.getPropertyValue('--mx');out.spotCardMx=s.children[1].style.getPropertyValue('--mx');
var m=$('#mag'),mr=m.getBoundingClientRect();window.dispatchEvent(new PointerEvent('pointermove',{clientX:mr.right+20,clientY:mr.top+mr.height/2,pointerType:'mouse',bubbles:true}));await raf();out.magTranslate=m.style.translate;
window.dispatchEvent(new PointerEvent('pointermove',{clientX:mr.right+400,clientY:mr.bottom+400,pointerType:'mouse',bubbles:true}));await raf();out.magAway=m.style.translate;
var c=$('#cmp');var rg=c.querySelector('input[type=range]');out.cmpRange=!!rg;out.cmpLabel=rg?rg.getAttribute('aria-label'):'';out.cmpStart=c.style.getPropertyValue('--pos');rg.value='20';rg.dispatchEvent(new Event('input',{bubbles:true}));out.cmpPos=c.style.getPropertyValue('--pos');out.cmpText=rg.getAttribute('aria-valuetext');
var mk=$('#mask');out.maskBefore=mk.classList.contains('is-wiped');mk.scrollIntoView({block:'center'});await sleep(500);out.maskAfter=mk.classList.contains('is-wiped');
var hs=$('#hs');out.hsStage=!!hs.querySelector('.kit-hs-stage');out.hsTall=hs.offsetHeight>innerHeight*1.5;hs.scrollIntoView({block:'start'});window.scrollBy(0,200);await sleep(300);out.hsMove=$('.hscroll-track').style.transform;out.hsProg=hs.style.getPropertyValue('--hs-progress');
var dk=$('#dk');dk.scrollIntoView({block:'center'});await sleep(500);out.groundNow=document.documentElement.getAttribute('data-ground-now');out.groundBg=document.documentElement.style.getPropertyValue('--bg');out.groundInk=document.documentElement.style.getPropertyValue('--ink');
window.scrollTo(0,document.documentElement.scrollHeight);await sleep(300);out.progress=parseFloat($('[data-progress]').style.getPropertyValue('--p'));
return out;})()`;

test("wow kit in a real browser: words, tilt, spotlight, magnetic, compare, maskreveal, hscroll, scrollcolor, progress, mesh", async (t) => {
  const k = buildKit(pickKit(WOW_IDS));
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>wow</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="css/kit.css"></head><body>${BODY}<script src="js/kit.js"></script></body></html>`;
  const r = await evalInSite([{ path: "index.html", content: html }, ...k.files], SCENARIO, { width: 1280, height: 800, timeoutMs: 90_000 });
  if (!r.available) return t.skip("no Chrome or Edge on this machine");
  assert.ok(!r.error, r.error);
  const o = r.value as Record<string, string | number | boolean>;
  assert.equal(o.js, true, "the kit started");
  assert.equal(o.meshArmed, true);
  assert.equal(o.wordSpans, 4, "the headline is split into its four words"); assert.equal(o.wordLabel, "Make every second count", "the full text is the accessible name");
  assert.equal(o.wordText, "Make every second count", "the visible text is unchanged"); assert.equal(o.wordHidden, 4); assert.equal(o.wordIn, true, "the words ran when seen");
  if (o.fine) {
    assert.equal(o.tiltArmed, true); assert.ok(Number(o.tiltRy) > 2, `the card leans toward the pointer (${o.tiltRy})`); assert.ok(Number(o.tiltRx) > 2); assert.equal(o.tiltReset, 0, "and levels out when the pointer leaves");
    assert.equal(o.spotCards, 2); assert.match(String(o.spotMx), /px$/); assert.match(String(o.spotCardMx), /px$/);
    assert.notEqual(o.magTranslate, "", "the button is pulled toward the pointer"); assert.ok(o.magAway === "0px 0px" || o.magAway === "0px" || o.magAway === "", `and released when the pointer is far (${o.magAway})`);
  } else t.diagnostic("pointer effects not tested: this browser reports a coarse pointer");
  assert.equal(o.cmpRange, true); assert.match(String(o.cmpLabel), /Before and After/); assert.equal(o.cmpStart, "50%"); assert.equal(o.cmpPos, "20%", "the slider moves the divider"); assert.match(String(o.cmpText), /20% Before, 80% After/);
  assert.equal(o.maskBefore, false, "a wipe waits until it is seen"); assert.equal(o.maskAfter, true, "and runs when it is seen");
  assert.equal(o.hsStage, true, "the gallery pinned"); assert.equal(o.hsTall, true, "with scroll room for the sideways travel"); assert.match(String(o.hsMove), /translate3d\(-/, "the track slides left"); assert.ok(Number(o.hsProg) > 0);
  assert.equal(o.groundNow, "dark"); assert.equal(o.groundBg, "#111111", "the dark ground is the site's own ink"); assert.equal(o.groundInk, "#ffffff");
  assert.ok(Number(o.progress) > 0.95, `the reading bar is full at the end (${o.progress})`);
});
