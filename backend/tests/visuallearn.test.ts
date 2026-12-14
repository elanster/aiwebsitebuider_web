import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readDiffs } from "../src/lib/visualcheck";
import { recordLessons, readLessons, setLesson, lessonsText, readyToApprove, sameRule } from "../src/lib/lessons";

test("the visual check's answer is read safely: known sections only, plain text, capped", () => {
  const text = `Here you go {"diffs":[{"section":1,"severity":"high","what":"Reference hero is a framed rounded panel; ours is full width","fix":"Inset the hero in a rounded panel with 16px margin","pattern":"a dark SaaS hero is a framed rounded panel inset from the page edges"},{"section":9,"severity":"low","what":"x","fix":"y"},{"section":2,"what":"<script>bad</script> grey panels","fix":"use light grey panels"},{"section":3,"what":"","fix":"z"}]}`;
  const d = readDiffs(text, [1, 2, 3]);
  assert.equal(d.length, 2);
  assert.equal(d[0].severity, "high"); assert.match(d[0].pattern, /framed rounded panel/);
  assert.equal(d[1].severity, "medium"); assert.doesNotMatch(d[1].what, /[<>]/);
  assert.deepEqual(readDiffs("no json here", [1]), []);
  assert.deepEqual(readDiffs('{"diffs":"nope"}', [1]), []);
});

test("lessons: seen again across builds, ready after 2 sightings and a kept repair, used only after approval", () => {
  const file = join(mkdtempSync(join(tmpdir(), "lessons-")), "lessons.json");
  const rule = "a dark SaaS hero is a framed rounded panel inset from the page edges, with a customer logo row under it";
  assert.ok(sameRule(rule, "A dark SaaS hero is a framed, rounded panel inset from the page edges with a logo row under it"));
  assert.ok(!sameRule(rule, "testimonials move in a slow horizontal strip"));
  recordLessons([{ kind: "saas", slot: "banner", rule, helped: false }], "https://a.example/", { file, now: "2026-12-11" });
  assert.equal(lessonsText("saas", ["banner"], file), "", "a candidate never reaches the agents");
  recordLessons([{ kind: "saas", slot: "banner", rule: "A dark SaaS hero is a framed, rounded panel inset from the page edges with a logo row under it", helped: true }], "https://b.example/", { file, now: "2026-12-12" });
  const [l] = readLessons(file);
  assert.equal(readLessons(file).length, 1); assert.equal(l.seen, 2); assert.equal(l.helped, 1); assert.deepEqual(l.refs, ["a.example", "b.example"]);
  assert.ok(readyToApprove(l));
  assert.ok(setLesson(l.id, true, file));
  assert.match(lessonsText("saas", ["banner", "faq"], file), /LEARNED RULES[\s\S]*\[banner\] a dark SaaS hero/);
  assert.equal(lessonsText("restaurant", ["banner"], file), "", "a rule learned on SaaS sites stays with SaaS sites");
  assert.equal(lessonsText("saas", ["faq"], file), "", "a hero rule does not reach a page with no hero slot");
  recordLessons([{ kind: "saas", slot: "faq", rule: "short", helped: true }], "https://c.example/", { file });
  assert.equal(readLessons(file).length, 1, "a rule too short to mean anything is not kept");
});

test("a check that names one page goes only to that page's writer", async () => {
  const { problemsFromChecks } = await import("../src/lib/owners");
  const [a, b] = problemsFromChecks([
    { id: "holes", status: "warn", label: "Empty holes", detail: "index.html: 308px of empty space at 10280px down" },
    { id: "contrast", status: "fail", label: "Contrast", detail: "index.html: low contrast; pricing.html: low contrast" },
  ]);
  assert.equal(a.page, "index.html");
  assert.equal(b.page, undefined, "a check naming two pages stays with both");
});

test("motion by code never staggers the children of a kit component that moves them itself", async () => {
  const { motionByCode } = await import("../src/lib/teamplan");
  const out = motionByCode('<div data-slot="logos" data-slot-id="index-4"><div class="c-orbit" data-logo-orbit><span class="lo-i">A</span></div></div><div data-slot="card-grid" data-slot-id="index-5"><div class="c-rail"><article>x</article></div></div>', { kinds: ["fade", "left"], perSection: 6 });
  assert.match(out, /<div data-reveal="fade" class="c-orbit" data-logo-orbit>/);
  assert.match(out, /<div data-stagger="left" data-stagger-step="90" class="c-rail">/);
});

test("a shared prefix joins into the text for providers without a cache, the agent line kept first", async () => {
  const { joinPrefix } = await import("../src/lib/ai");
  const m = joinPrefix({ role: "user", prefix: "CLIENT BRIEF\nName: X", content: "AGENT: banner\nBANNERS TO WRITE: one" });
  assert.equal(m.content, "AGENT: banner\nCLIENT BRIEF\nName: X\n\nBANNERS TO WRITE: one");
  assert.equal(m.prefix, undefined);
  assert.equal(joinPrefix({ role: "user", prefix: "P", content: "plain" }).content, "P\n\nplain");
});

test("the header, the menu and the footer go to the shell agent", async () => {
  const { ownerOf } = await import("../src/lib/owners");
  for (const id of ["section-footer", "compare-section-footer", "render-menu", "behave-menus", "section-navbar"]) assert.equal(ownerOf(id), "shell", id);
  assert.equal(ownerOf("section-faq"), "components");
});

test("the match score per section is read safely and averaged", async () => {
  const { readScores, matchOf } = await import("../src/lib/visualcheck");
  const sc = readScores('{"scores":{"1":6,"2":"8.46","5":12,"99":7,"40":9},"diffs":[]}', [1, 2, 5, 99]);
  assert.deepEqual([...sc.entries()], [[1, 6], [2, 8.5], [5, 10], [99, 7]]);
  assert.equal(matchOf(sc), 7.9);
  assert.equal(matchOf(readScores("no json", [1])), null);
});

test("a picture named with the wrong file type is pointed at the real file", async () => {
  const { fixPictureNames } = await import("../src/lib/freshbuild");
  const files = [{ path: "index.html", content: '<img src="images/story-1.jpg" alt="x"><img src="images/gone.png" alt="y">' }, { path: "css/site.css", content: ".a{background:url(../images/story-1.jpg)}" }, { path: "images/story-1.webp", content: "", b64: "AA" }];
  const r = fixPictureNames(files as never);
  assert.equal(r.fixed, 2);
  assert.match(r.files[0].content, /images\/story-1\.webp/); assert.match(r.files[0].content, /images\/gone\.png/);
  assert.match(r.files[1].content, /\.\.\/images\/story-1\.webp/);
});

test("page-wide side lines go to the shell agent", async () => {
  const { ownerOf } = await import("../src/lib/owners");
  assert.equal(ownerOf("compare-frame-rails"), "shell");
  assert.equal(ownerOf("index.html:compare-frame-rails"), "shell");
});

test("browser use tests go to the agent that owns them", async () => {
  const { ownerOf } = await import("../src/lib/owners");
  assert.equal(ownerOf("motion-test"), "motion");
  assert.equal(ownerOf("behave-tabs"), "motion");
  assert.equal(ownerOf("behave-menus"), "shell");
});

test("a finding that names several pages goes to each page writer with only its own part", async () => {
  const { problemsFromChecks, ownerOf } = await import("../src/lib/owners");
  const ps = problemsFromChecks([{ id: "render-space", status: "warn", label: "No empty holes", detail: "index.html: 337px of empty space at 3272px down. contact.html at 390px: 300px of empty space." }]);
  assert.deepEqual(ps.map((p) => [p.page, p.fix]), [["index.html", "index.html: 337px of empty space at 3272px down."], ["contact.html", "contact.html at 390px: 300px of empty space."]]);
  assert.equal(ownerOf(ps[0].id), ownerOf("render-space"));
});

test("side lines drawn by code are never asked of an agent again", async () => {
  const { addMissingRails, railsDrawnByCode } = await import("../src/lib/rails");
  const facts = "- vertical rails: the content column has a 1px line on its left and right edge (98px and 1343px on a 1440px screen)";
  const files = [{ path: "css/base.css", content: "body{margin:0}" }] as Parameters<typeof railsDrawnByCode>[0];
  assert.equal(railsDrawnByCode(files), false);
  assert.equal(railsDrawnByCode(addMissingRails(files, facts).files), true);
});
