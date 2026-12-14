import { test } from "node:test";
import assert from "node:assert/strict";
import { KIT, buildKit, placeKitHead, pickKit, pruneKit } from "../src/lib/motionkit";
import { pickReferenceShots } from "../src/lib/refscan";

test("the kit's stylesheet loads before the site's own, so the site's rules win", () => {
  const head = `<meta charset="utf-8">\n<link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet">\n<link rel="stylesheet" href="css/style.css">\n<link rel="icon" href="favicon.svg">`;
  const out = placeKitHead(head, `<link rel="stylesheet" href="css/kit.css">`);
  assert.ok(out.indexOf("css/kit.css") < out.indexOf("css/style.css"), "kit first");
  assert.ok(out.indexOf("fonts.googleapis") < out.indexOf("css/kit.css"), "other links before it are untouched");
  assert.equal(placeKitHead(head, ""), head);
  assert.ok(placeKitHead("<title>x</title>", "<link k>").startsWith("<link k>"), "no site stylesheet: the kit link goes first");
});

test("kit modules the pages do not use are not shipped", () => {
  const k = buildKit(pickKit(["reveal", "tabs", "marquee", "menu"]));
  const page = (body: string) => ({ path: "index.html", content: `<!doctype html><html><head><link rel="stylesheet" href="css/kit.css"></head><body>${body}<script src="js/kit.js"></script></body></html>` });
  // only reveal and marquee are used
  const r = pruneKit([page(`<p data-reveal="rise">a</p><div data-marquee><div class="marquee-track"><span>x</span></div></div>`), ...k.files]);
  assert.deepEqual(r.removed.sort(), ["menu", "tabs"]);
  const js = r.files.find((f) => f.path === "js/kit.js")!.content;
  assert.ok(js.includes("function reveal(") && js.includes("function marquee(") && !js.includes("function tabs(") && !js.includes("function menu("));
  assert.ok(r.files.find((f) => f.path === "index.html")!.content.includes("js/kit.js"), "the tags stay when something is used");
  // nothing used: files and tags go
  const none = pruneKit([page(`<p>plain</p>`), ...k.files]);
  assert.ok(!none.files.some((f) => /kit\.(js|css)$/.test(f.path)));
  assert.ok(!none.files.find((f) => f.path === "index.html")!.content.includes("kit."), "the tags are removed too");
  // only product blocks used: the stylesheet stays, the script goes
  const ui = pruneKit([page(`<div class="ui-window">x</div>`), ...k.files]);
  assert.ok(ui.files.some((f) => f.path === "css/kit.css") && !ui.files.some((f) => f.path === "js/kit.js"));
  // everything used: unchanged
  const all = KIT.map((m) => (({ countdown: "data-countdown", aurora: "data-aurora", glow: "data-glow", floaters: "data-floaters", gridmove: "data-gridmove", waves: "data-waves", rays: "data-rays", particles: "data-particles", draw: "data-draw", drift: "data-drift", scrollwords: "data-scrollwords", dust: "data-dust", shader: "data-shader", scene: "data-scene", orbitlogos: "data-logo-orbit", logoswap: "data-logo-swap", democursor: "data-demo-cursor", accordion: "data-accordion", bigtitle: "data-bigtitle", pixels: "data-pixels", slidein: "data-from", poly: "data-poly", dock: "data-dock", mockscreen: "data-mockscreen", layerstack: "data-layerstack", isocube: "data-isocube", reveal: "data-reveal", scramble: "data-scramble", tabs: "data-tabs", marquee: "data-marquee", menu: "data-menu", stepper: "data-stepper", filter: "data-filter-group", counters: "data-count", bars: "data-bar", parallax: "data-parallax", header: "data-header", typing: "data-typing", flow: "data-flow", spark: "data-spark", dots: "data-dots", orbit: "data-orbit", ruler: "data-ruler", art: "data-art", stagger: "data-stagger", tilt: "data-tilt", spotlight: "data-spotlight", mesh: "data-mesh", words: "data-words", hscroll: "data-hscroll", compare: "data-compare", magnetic: "data-magnetic", maskreveal: "data-mask", scrollcolor: "data-ground", progress: "data-progress", preloader: "data-preloader", carousel: "data-carousel", edges: "data-edges", faq: "data-faq", hidenav: "data-hide-nav", hover: "data-hover", videobg: "data-video-bg", grow: "data-grow", lines: "data-lines", letters: "data-letters", scrub: "data-scrub", pointer: "data-pointer", stack: "data-stack", floatfx: "data-float", roll: "data-roll", cursor: "data-cursor", pagefade: "data-page-fade", hoverimg: "data-hoverimg", lottie: "data-lottie" }) as Record<string, string>)[m.id]).map((a) => `<i ${a}></i>`).join("");
  const full = buildKit(KIT); assert.deepEqual(pruneKit([page(all), ...full.files]).removed, []);
});

test("the kit tells the AI which colour variables it reads and where it loads", () => {
  const d = buildKit(KIT).doc;
  for (const v of ["--bg", "--bg-alt", "--ink", "--muted", "--line", "--accent", "--on-accent", "--radius", "--mono"]) assert.ok(d.includes(v), `${v} is named`);
  assert.match(d, /loads BEFORE css\/style\.css/);
});

test("a call that takes only a few pictures gets representative ones, not repeated frames", () => {
  const labels = ["desktop, top of the page", "desktop, scrolled to 14% of the page", "desktop, the same view 0.7 s later (something moves here)", "desktop, the same view 1.5 s later (something moves here)", "desktop, scrolled to 43% of the page", "desktop, scrolled to 100% of the page", "phone, top of the page"];
  const shots = labels.map((_, i) => `img${i}`);
  assert.deepEqual(pickReferenceShots(shots, labels, 4), ["img0", "img4", "img5", "img6"]);
  assert.deepEqual(pickReferenceShots(shots, labels, 2), ["img0", "img4"]);
  assert.deepEqual(pickReferenceShots([], [], 4), []);
});

test("pruneKit never hands back the caller's own array (the pipeline empties and refills its list)", () => {
  const k = buildKit(pickKit(["reveal"]));
  const input = [{ path: "index.html", content: `<p data-reveal="rise">a</p><script src="js/kit.js"></script>` }, ...k.files];
  const r = pruneKit(input); assert.notEqual(r.files, input); assert.equal(r.files.length, input.length);
  assert.notEqual(pruneKit([{ path: "index.html", content: "x" }]).files.length, 0);
});

test("a text-brief site gets the motion kit linked on every page, and only the modules its pages use", async () => {
  const { shipKit, siteMotionNote, BRIEF_KIT } = await import("../src/lib/motionkit");
  const pg = (body: string) => `<!doctype html><html><head><link rel="stylesheet" href="css/style.css"></head><body>${body}</body></html>`;
  const files = [{ path: "index.html", content: pg(`<section data-reveal="rise"><ul data-stagger="rise"><li>a</li></ul></section>`) }, { path: "blog/post.html", content: pg(`<h1 data-words>Hi</h1>`) }, { path: "css/style.css", content: "body{}" }];
  const r = shipKit(files, pickKit(BRIEF_KIT));
  const home = r.files.find((f) => f.path === "index.html")!.content, post = r.files.find((f) => f.path === "blog/post.html")!.content;
  assert.ok(home.indexOf("css/kit.css") < home.indexOf("css/style.css") && home.includes('<script src="js/kit.js">'), "linked before the site's stylesheet, script at the end");
  assert.ok(post.includes('href="../css/kit.css"') && post.includes('src="../js/kit.js"'), "paths fit a page in a folder");
  assert.deepEqual([...r.used].sort(), ["reveal", "stagger", "words"].sort(), "only the modules the pages use are shipped");
  assert.equal(shipKit(r.files, pickKit(BRIEF_KIT)).files.find((f) => f.path === "index.html")!.content.match(/kit\.js/g)!.length, 1, "running it again does not link twice");
  const note = siteMotionNote(r.files);
  assert.ok(/data-reveal/.test(note) && /data-words/.test(note) && !/data-tilt/.test(note), "a change is told the motion this site really ships");
  assert.equal(siteMotionNote([{ path: "index.html", content: pg("") }]), "", "nothing to say about a site without motion");
});
