import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAttrPatch, cleanFill, fillSlots, listSlots } from "../src/lib/slots";
import { ownerOf, routeProblems, splitId, problemsFromChecks } from "../src/lib/owners";
import { limiter, runAgent, runAgents } from "../src/lib/agentpool";
import { agentUsageText, startUsageTally, withAgent, currentAgent } from "../src/lib/ai";
import { StoppedError } from "../src/lib/aijob";

const page = `<section class="hero"><div data-slot="banner"></div></section>
<section><h2>Services</h2><div data-slot="card-grid"><!-- filled by components --></div></section>
<section><div data-slot="card-grid"><p>kept</p></div></section>
<section><div data-slot="logos" data-slot-id="trusted"><div><div>nested</div></div></div><img src="a.jpg" alt=""></section>`;

test("slots are listed in order, with repeated kinds numbered and ids preferred", () => {
  const s = listSlots(page);
  assert.deepEqual(s.map((x) => x.key), ["banner", "card-grid", "card-grid-2", "trusted"]);
  assert.equal(s[3].inner, "<div><div>nested</div></div>", "nested elements of the same tag do not end the slot early");
});

test("fills go into their slots; empty and unknown ones are reported", () => {
  const r = fillSlots(page, { banner: "<h1>Hello</h1>", trusted: "<ul><li>Sample</li></ul>", pricing: "<p>x</p>" });
  assert.deepEqual(r.filled, ["banner", "trusted"]);
  assert.deepEqual(r.empty, ["card-grid"], "a slot holding only a comment is a hole; card-grid-2 already has content");
  assert.deepEqual(r.unknown, ["pricing"]);
  assert.match(r.html, /<div data-slot="banner"><h1>Hello<\/h1><\/div>/);
  assert.match(r.html, /data-slot-id="trusted"><ul><li>Sample<\/li><\/ul><\/div><img/);
  assert.match(r.html, /<p>kept<\/p>/);
});

test("a fill cannot carry scripts, event handlers, javascript: links or a page frame", () => {
  const dirty = `<main><a href="javascript:alert(1)" onclick="x()">a</a><script>bad()</script><img src=x onerror=y></main>`;
  const c = cleanFill(dirty);
  assert.doesNotMatch(c, /script|onclick|onerror|javascript:|<main/i);
  assert.match(c, /<a href="#">a<\/a>/);
});

test("a quoted > inside an attribute does not confuse the slot finder", () => {
  const h = `<div data-slot="banner" title="a > b"><span>x</span></div><p>after</p>`;
  assert.equal(fillSlots(h, { banner: "<b>y</b>" }).html, `<div data-slot="banner" title="a > b"><b>y</b></div><p>after</p>`);
});

test("attribute patches add data-* attributes by selector and refuse anything else", () => {
  const h = `<div data-slot="features"><article class="card big">A</article><article class="card">B</article></div><article class="card">C</article>`;
  const r = applyAttrPatch(h, [
    { selector: '[data-slot="features"] .card', attrs: { "data-reveal": "rise", "data-delay": "120" } },
    { selector: ".card.big", attrs: { "data-tilt": "" } },
    { selector: ".card", attrs: { class: "evil" } },
    { selector: "div > .card", attrs: { "data-x": "1" } },
  ]);
  assert.equal(r.applied[0].count, 2, "only the cards inside the features slot");
  assert.match(r.html, /<article class="card big" data-reveal="rise" data-delay="120" data-tilt>A/);
  assert.match(r.html, /<\/div><article class="card">C/, "the card outside the slot is untouched");
  assert.deepEqual(r.refused.map((x) => x.why.split(":")[0]), ["attribute(s) not allowed", "selector not understood"]);
});

test("a patch replaces an existing attribute, removes with null, escapes values and keeps self-closing tags", () => {
  const h = `<img data-reveal="fade" src="a.jpg" alt="x"/><p data-old='1'>t</p>`;
  const r = applyAttrPatch(h, [{ selector: "img", attrs: { "data-reveal": 'say "hi"' } }, { selector: "p", attrs: { "data-old": null } }]);
  assert.equal(r.html, `<img data-reveal="say &quot;hi&quot;" src="a.jpg" alt="x"/><p>t</p>`);
});

test("every problem goes to the agent that owns it", () => {
  const cases: [string, string][] = [
    ["compare-space-narrow", "layout"], ["about.html:compare-frame-rails", "shell"], ["compare-motion-reveal-time", "motion"],
    ["render-sharp", "images"], ["pictures", "images"], ["slop-pills", "components"], ["compare-component-logos", "components"],
    ["contrast", "tokens"], ["label-font", "tokens"], ["desc", "seo"], ["verify-claims", "text"], ["render-errors", "build"],
    ["render-space", "layout"], ["compare-section-3-ground", "layout"], ["something-new", "layout"], ["section-hero", "banner"],
  ];
  for (const [id, o] of cases) assert.equal(ownerOf(id), o, id);
  assert.deepEqual(splitId("services.html:compare-sections"), { page: "services.html", id: "compare-sections" });
});

test("routing groups by owner, heaviest first, keeps the page and drops owners with only low problems", () => {
  const r = routeProblems([
    { id: "about.html:compare-space-narrow", severity: "high", what: "squeezed" },
    { id: "compare-space-band", severity: "medium", what: "band" },
    { id: "compare-motion-reveal-time", severity: "medium", what: "slow" },
    { id: "heading-size", severity: "low", what: "size" },
  ]);
  assert.deepEqual(r.map((x) => [x.owner, x.weight]), [["layout", 4], ["motion", 1]]);
  assert.deepEqual(r[0].pages.sort(), ["about.html", "all"]);
  assert.deepEqual(problemsFromChecks([{ id: "a", status: "ok", label: "", detail: "" }, { id: "b", status: "fail", label: "B", detail: "d" }]).map((p) => p.severity), ["high"]);
});

test("the limiter never runs more than n calls at once and keeps order", async () => {
  const lim = limiter(2); let peak = 0, now = 0; const order: number[] = [];
  await Promise.all([1, 2, 3, 4, 5].map((i) => lim(async () => { now++; peak = Math.max(peak, now); await new Promise((r) => setTimeout(r, 10)); order.push(i); now--; })));
  assert.equal(peak, 2); assert.deepEqual(order, [1, 2, 3, 4, 5]);
});

test("an agent retries once, then falls back; a slow agent times out without blocking the others", async () => {
  let n = 0;
  const flaky = await runAgent({ agent: "text", run: async () => { if (++n < 2) throw new Error("busy"); return "ok"; } });
  assert.deepEqual([flaky.ok, flaky.value, flaky.attempts], [true, "ok", 2]);
  const t0 = Date.now();
  const rs = await runAgents<string>([
    { agent: "banner", run: () => new Promise((r) => setTimeout(() => r("late"), 2000)), timeoutMs: 40, retries: 0, fallback: () => "default banner" },
    { agent: "images", run: async () => "pictures" },
    { agent: "motion", run: async () => { throw new Error("bad json"); }, retries: 0 },
  ]);
  assert.ok(Date.now() - t0 < 1000, "the slow agent did not hold up the batch");
  assert.deepEqual(rs.map((r) => [r.agent, r.ok, r.fallback, r.value]), [["banner", false, true, "default banner"], ["images", true, false, "pictures"], ["motion", false, false, undefined]]);
  assert.match(rs[0].error ?? "", /longer than/);
});

test("Stop is never retried or replaced by a fallback", async () => {
  let calls = 0;
  await assert.rejects(runAgent({ agent: "layout", run: async () => { calls++; throw new StoppedError(); }, fallback: () => "x" }), StoppedError);
  assert.equal(calls, 1);
});

test("the agent name follows its async work, for the per-agent cost report", async () => {
  const seen = await withAgent("components", async () => { await new Promise((r) => setTimeout(r, 1)); return currentAgent(); });
  assert.equal(seen, "components"); assert.equal(currentAgent(), undefined);
  const t = startUsageTally(); t.priced = true;
  t.agents = { banner: { calls: 2, input: 40_000, output: 6_000, cached: 30_000, dollars: 0.14 }, text: { calls: 1, input: 9_000, output: 3_000, cached: 0, dollars: 0.05 } };
  assert.equal(agentUsageText(t), "banner: 2 calls, 40k in (30k cached), 6k out, about 0.14; text: 1 call, 9k in (0k cached), 3k out, about 0.05");
});
