import { test } from "node:test";
import assert from "node:assert/strict";
import { KIT, buildKit, kitNeeds, pickKit } from "../src/lib/motionkit";
import { EXTRA_KIT, EXTRA_TRIGGERS } from "../src/lib/motionkit-extra";
import { withSmoothMotion, SECTION_LIBRARY } from "../src/lib/sections";
import { PACK_I } from "../src/lib/sectionpack-i";
import { videoFile } from "../src/lib/elements";
import { checkFiles } from "../src/lib/aisite";
import { evalInSite } from "../src/lib/rendercheck";
import { motionScript, motionThemeFrom, motionThemePrompt, kindOfWords, type CapturedMotion } from "../src/lib/refmotion";

test("extra kit: every module is in the kit, has a trigger, and is safe", () => {
  for (const m of EXTRA_KIT) {
    assert.ok(KIT.some((k) => k.id === m.id), `${m.id} is in the kit`);
    assert.ok(EXTRA_TRIGGERS[m.id], `${m.id} has a trigger`);
    assert.deepEqual(kitNeeds(`<div ${EXTRA_TRIGGERS[m.id]}></div>`), [m.id]);
    assert.ok(!/eval\s*\(|new Function|document\.write|innerHTML/i.test(m.js), `${m.id} has unsafe code`);
    // WebGL only in the shader banner (11 Dec): our own small shader, nothing loaded from outside, paused off screen, a CSS fallback without WebGL
    if (m.id !== "shader") assert.ok(!/webgl/i.test(m.js), `${m.id} uses WebGL`);
  }
  const k = buildKit(pickKit(EXTRA_KIT.map((m) => m.id)));
  const ok = checkFiles([{ path: "index.html", content: "<!doctype html><title>x</title>" }, ...k.files]);
  assert.ok(ok.ok, ok.ok ? "" : ok.error);
  assert.deepEqual(kitNeeds('<p data-hover-note="x">'), [], "a look-alike attribute does not pull in a module");
});

test("withSmoothMotion: questions slide, strips fade at the ends, nothing else changes", () => {
  const v = { id: "x", name: "x", html: '<section class="q"><details><summary>A</summary><p>B</p></details></section><div data-marquee data-speed="20"></div>' };
  const out = withSmoothMotion(v as never) as typeof v;
  assert.match(out.html, /<section data-faq class="q">/);
  assert.match(out.html, /data-marquee data-edges data-speed="20"/);
  assert.equal(withSmoothMotion(out as never), out, "running it twice changes nothing");
  const plain = { id: "y", name: "y", html: "<section><p>Hi</p></section>" };
  assert.equal(withSmoothMotion(plain as never), plain);
  assert.equal((withSmoothMotion({ ...plain, html: '<div data-marquee-item data-edges></div>' } as never) as typeof v).html, '<div data-marquee-item data-edges></div>');
});

test("pack I: the new sections are in the library and drive the new modules", () => {
  const all = Object.values(PACK_I).flat();
  const need = new Set(all.flatMap((v) => kitNeeds(v.html)));
  for (const id of ["lines", "videobg", "grow", "hover", "faq", "edges"]) assert.ok(need.has(id), `a pack-I section uses ${id}`);
  const lib = SECTION_LIBRARY.flatMap((t) => t.variants.map((v) => v.id));
  for (const v of all) assert.ok(lib.includes(v.id), `${v.id} is in the section library`);
  const nav = SECTION_LIBRARY.find((t) => t.key === "navbar");
  assert.ok(nav?.variants.some((v) => /<header data-hide-nav/.test(v.html)), "a navbar that hides while scrolling down");
  for (const v of all) assert.ok(!/<video[^>]*\ssrc=/.test(v.html), "no made-up video address");
});

test("videoFile: only plain video files", () => {
  assert.equal(videoFile("videos/hero.mp4"), "videos/hero.mp4");
  assert.equal(videoFile("https://cdn.example.com/a/clip.webm?v=2"), "https://cdn.example.com/a/clip.webm?v=2");
  for (const bad of ["http://x.com/a.mp4", "javascript:alert(1)//.mp4", "../secret.mp4", "hero.mp4\" onerror=\"x", "https://youtube.com/watch?v=1", "", "a b.mp4"]) assert.equal(videoFile(bad), null, bad);
});

const SCENARIO = `(async function(){var out={},sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})},$=function(s){return document.querySelector(s)};
var det=$('details');det.querySelector('summary').click();await sleep(700);out.open=det.open;out.h=det.getBoundingClientRect().height;
det.querySelector('summary').click();await sleep(700);out.closed=!det.open;
window.scrollTo(0,600);await sleep(250);window.scrollTo(0,1200);await sleep(400);out.hidden=$('[data-hide-nav]').classList.contains('is-hidden');
window.scrollTo(0,700);await sleep(400);out.back=!$('[data-hide-nav]').classList.contains('is-hidden');
$('[data-grow]').scrollIntoView({block:'end'});await sleep(300);out.growStart=parseFloat($('[data-grow]').style.getPropertyValue('--grow'));
window.scrollBy(0,500);await sleep(300);out.growLater=parseFloat($('[data-grow]').style.getPropertyValue('--grow'));
out.mask=getComputedStyle($('[data-edges]')).maskImage||getComputedStyle($('[data-edges]')).webkitMaskImage;
$('[data-lines]').scrollIntoView();await sleep(400);out.canvas=!!$('[data-lines] canvas');
return out;})()`;

test("extra kit in a real browser: FAQ slides, menu hides and returns, picture grows, edges fade, lines draw", async (t) => {
  const k = buildKit(pickKit(EXTRA_KIT.map((m) => m.id)));
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>extra</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="css/kit.css"></head><body style="margin:0">
<header data-hide-nav style="position:sticky;top:0;height:60px;background:#fff">menu <a href="#a">A</a></header>
<section data-faq><details><summary>Question<span class="faq-i"></span></summary><p style="margin:0;height:120px">Answer</p></details></section>
<div data-marquee data-edges style="width:400px"><span>a</span><span>b</span></div>
<div style="height:1600px">gap</div>
<section style="height:900px"><div data-grow="30" style="height:500px"><img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" style="width:100%;height:100%"></div></section>
<section data-lines style="height:400px;position:relative"></section>
<div style="height:1200px">end</div>
<script src="js/kit.js"></script></body></html>`;
  const r = await evalInSite([{ path: "index.html", content: html }, ...k.files], SCENARIO, { width: 1280, height: 800 });
  if (!r.available) return t.skip("no Chrome or Edge on this machine");
  assert.ok(!r.error, r.error);
  const o = r.value as Record<string, number | boolean | string>;
  assert.equal(o.open, true, "the question opens"); assert.ok((o.h as number) > 100, "to its full height"); assert.equal(o.closed, true, "and closes again");
  assert.equal(o.hidden, true, "the menu slides away while scrolling down"); assert.equal(o.back, true, "and comes back on the way up");
  assert.ok((o.growLater as number) > (o.growStart as number), `the picture grows with the scroll (${o.growStart} → ${o.growLater})`);
  assert.match(String(o.mask), /gradient/, "the strip fades at its ends");
  assert.equal(o.canvas, true, "the lines draw on a canvas");
});

test("the reference study sees the new effects while scrolling (a single frame never shows them) and asks the build for them", async (t) => {
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>ref</title><style>body{margin:0}
header{position:fixed;top:0;left:0;right:0;height:64px;background:#fff;transition:transform .2s}header.up{transform:translateY(-110%)}
.strip{mask-image:linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent);-webkit-mask-image:linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent)}
.pic{height:500px;background:#888;clip-path:inset(var(--i,30%))}</style></head><body>
<header>menu</header><div style="height:120px"></div><div class="strip">logos</div><canvas width="1200" height="400" style="width:100%;height:400px;display:block"></canvas>
<video muted loop autoplay playsinline style="width:100%;height:300px;display:block"></video>
<details><summary>Q</summary>A</details><div style="height:900px"></div><div class="pic"><img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" style="width:100%;height:100%;display:block"></div><div style="height:2000px"></div>
<script>var last=0;addEventListener('scroll',function(){var y=scrollY;document.querySelector('header').classList.toggle('up',y>last&&y>100);last=y;var p=document.querySelector('.pic'),r=p.getBoundingClientRect();p.style.setProperty('--i',Math.max(0,Math.min(30,30*r.top/innerHeight))+'%')})</script></body></html>`;
  const steps = [600, 1200, 1800].map((y) => `scrollTo(0,${y});await sleep(450);${motionScript("scroll")};`).join("");
  const expr = `(async function(){var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})};${motionScript("load")};${steps}return ${motionScript("final")};})()`;
  const r = await evalInSite([{ path: "index.html", content: page }], expr, { width: 1280, height: 800 });
  if (!r.available) return t.skip("no Chrome or Edge on this machine");
  assert.ok(!r.error, r.error);
  const c = r.value as CapturedMotion;
  assert.ok((c.hints.edges ?? 0) >= 1, "faded edges"); assert.ok((c.hints.canvas ?? 0) >= 1, "a big canvas"); assert.ok((c.hints.video ?? 0) >= 1, "a background video");
  assert.ok((c.hints.accordion ?? 0) >= 1, "questions"); assert.equal(c.hints.hidenav, 1, "the menu left while scrolling down"); assert.ok((c.hints.grow ?? 0) >= 1, "the picture grew with the scroll");
  const theme = motionThemeFrom(c); const kinds = theme.effects.map((e) => e.kind);
  for (const k of ["edges", "hide-nav", "video-bg", "grow", "canvas-bg", "accordion"]) assert.ok(kinds.includes(k as never), `theme has ${k}`);
  const prompt = motionThemePrompt(theme);
  for (const a of ["data-edges", "data-hide-nav", "data-video-bg", "data-grow", "data-lines", "data-faq"]) assert.ok(prompt.includes(a), `the build is told to use ${a}`);
});

test("a plain page shows none of the new effects, and the client's words name them", () => {
  const plain: CapturedMotion = { libs: [], anims: [], transitions: [], keyframes: [], gsap: [], triggers: [], hints: { reveal: 0, split: 0, marquee: 0, counter: 0, typing: 0, scramble: 0, parallax: 0, sticky: 0 } };
  assert.deepEqual(motionThemeFrom(plain).effects, []);
  assert.equal(kindOfWords("fade the edges softly"), "edges");
  assert.equal(kindOfWords("a header that hides on scroll"), "hide-nav");
  assert.equal(kindOfWords("video background hero"), "video-bg");
  assert.equal(kindOfWords("flowing lines like a shader"), "canvas-bg");
  assert.equal(kindOfWords("smooth FAQ"), "accordion");
});
