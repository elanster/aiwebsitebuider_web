import test from "node:test";
import assert from "node:assert/strict";
import { applyFixes, assemblePage, groupProblems, pageCssPath, parsePagePart, parsePlan } from "../src/lib/roundbuild";
import { formatUsage, usageCost, priceOf } from "../src/lib/buildestimate";

const SHELL = `<!doctype html><html><head><title>{{TITLE}}</title><meta name="description" content="{{DESCRIPTION}}">{{KIT_HEAD}}<link rel="stylesheet" href="css/theme.css"><link rel="stylesheet" href="css/style.css">{{PAGE_CSS}}{{LIBS_HEAD}}</head>
<body><header><nav><a href="index.html">Home</a><a href="about.html">About</a></nav></header>{{MAIN}}<footer>f</footer>{{LIBS_BODY}}{{KIT_BODY}}<script src="js/script.js"></script></body></html>`;

test("the plan is read from the design answer, and a broken plan is empty lists", () => {
  const p = parsePlan(`x\n=== PLAN ===\n{"kit":["reveal"],"libraries":[],"photos":[{"query":"bread","count":2},{"nope":1}],"pages":[{"file":"index.html"}]}\n=== END PLAN ===`);
  assert.deepEqual(p.kit, ["reveal"]); assert.equal(p.photos.length, 1); assert.equal(p.pages[0].file, "index.html");
  assert.deepEqual(parsePlan("=== PLAN ===\n{bad\n=== END PLAN ==="), { kit: [], libraries: [], photos: [], pages: [] });
});

test("a page answer gives its title, description, <main> and requests", () => {
  const p = parsePagePart(`TITLE: About us\nDESCRIPTION: Who we are\n<main><h1>About</h1></main>\n=== REQUESTS ===\nShow opening hours: MET\n=== END REQUESTS ===`)!;
  assert.equal(p.title, "About us"); assert.equal(p.main, "<main><h1>About</h1></main>"); assert.deepEqual(p.requests, ["Show opening hours: MET"]);
  assert.equal(parsePagePart("TITLE: x\nno main here"), null);
});

test("a page is the shell with its own parts, the modules linked and its menu link marked", () => {
  const h = assemblePage(SHELL, "about.html", { title: "About & us", description: "d", main: "<main>M</main>", requests: [] }, { kitHead: `<link rel="stylesheet" href="css/kit.css">`, kitBody: `<script src="js/kit.js"></script>`, pageCss: true });
  assert.match(h, /<title>About &amp; us<\/title>/); assert.match(h, /<main>M<\/main>/);
  assert.ok(h.indexOf("css/kit.css") < h.indexOf("css/style.css"), "kit css before the site css");
  assert.ok(h.indexOf("js/kit.js") < h.indexOf("js/script.js"));
  assert.match(h, new RegExp(pageCssPath("about.html").replace(/[./]/g, "\\$&")));
  assert.match(h, /aria-current="page" href="about.html"/); assert.doesNotMatch(h, /aria-current="page" href="index.html"/);
  assert.doesNotMatch(h, /\{\{/);
});

test("a shell that forgot a placeholder still gets the part in the right place", () => {
  const h = assemblePage(`<html><head><link rel="stylesheet" href="css/style.css"></head><body><header></header><footer></footer><script src="js/script.js"></script></body></html>`, "index.html",
    { title: "Home", description: "d", main: "<main>M</main>", requests: [] }, { kitHead: `<link rel="stylesheet" href="css/kit.css">`, kitBody: `<script src="js/kit.js"></script>` });
  assert.match(h, /<title>Home<\/title>/); assert.match(h, /<main>M<\/main>\n<footer>/); assert.ok(h.indexOf("css/kit.css") < h.indexOf("css/style.css")); assert.ok(h.indexOf("js/kit.js") < h.indexOf("js/script.js"));
});

test("problems go to their page, and header, footer and site-wide ones to the shared files", () => {
  const g = groupProblems([
    { status: "fail", label: "about.html", detail: "no h1" },
    { status: "warn", label: "Phone menu", detail: "the header menu does not open" },
    { status: "fail", label: "Contrast", detail: "low contrast" },
    { status: "ok", label: "fine", detail: "" },
  ], ["index.html", "about.html"]);
  assert.deepEqual([...g.byPage.keys()], ["about.html"]); assert.equal(g.shared.length, 2);
});

test("fix answers change only allowed files, and a FIND that does not match is reported, not guessed", () => {
  const m = new Map([["main.html", "<main><h1>Old</h1></main>"], ["css/page-about.css", ""]]);
  const r = applyFixes(m, `=== EDIT: main.html ===\n<<<<<<< FIND\n<h1>Old</h1>\n=======\n<h1>New</h1>\n>>>>>>> REPLACE\n=== END EDIT ===\n=== EDIT: main.html ===\n<<<<<<< FIND\nmissing\n=======\nx\n>>>>>>> REPLACE\n=== END EDIT ===\n=== FILE: css/style.css ===\nbody{}\n=== END FILE ===`, (p) => m.has(p));
  assert.equal(m.get("main.html"), "<main><h1>New</h1></main>"); assert.deepEqual(r.changed, ["main.html"]); assert.equal(r.missed.length, 1); assert.ok(!m.has("css/style.css"));
});

test("the cost counts cache writes at 1.25x and Batch requests at half price", () => {
  const p = priceOf("claude-sonnet-5-5")!;
  // 1M input of which 0.5M cache read and 0.2M cache write, 0.1M output
  const full = usageCost(p, { input: 1_000_000, cached: 500_000, cacheWrite: 200_000, output: 100_000, calls: 1 });
  assert.equal(Math.round(full * 1000) / 1000, Math.round((0.3 * 3 + 0.2 * 3.75 + 0.5 * 0.3 + 0.1 * 15) * 1000) / 1000);
  const u = { input: 1_000_000, cached: 500_000, cacheWrite: 200_000, output: 100_000, calls: 2, batch: { input: 1_000_000, cached: 500_000, cacheWrite: 200_000, output: 100_000, calls: 2 } };
  assert.equal(Math.round(usageCost(p, u) * 1000), Math.round((full / 2) * 1000));
  assert.match(formatUsage(u, "claude-sonnet-5-5"), /2 of the requests at the half Batch price/);
  // a one-hour cache write costs 2x the input price
  assert.equal(Math.round(usageCost(p, { input: 1_000_000, cached: 0, cacheWrite: 1_000_000, cacheWrite1h: 1_000_000, output: 0, calls: 1 }) * 100), 600);
});
