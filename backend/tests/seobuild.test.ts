import { test } from "node:test";
import assert from "node:assert/strict";
import { briefTerms, duplicateTitles, seoHead, seoProblems } from "../src/lib/seobuild";

test("the client's main terms come from what they offer, never invented", () => {
  assert.deepEqual(briefTerms("Shared project boards; Automatic weekly status reports; Time tracking per task"), ["project boards", "status reports", "time tracking"]);
});

test("titles and descriptions are fitted at a word and the social tags added once", () => {
  const long = "Taskloom: project management for small agencies with shared boards and weekly reports";
  const h = seoHead('<html><head><title>x</title><meta name="description" content="old"></head><body></body></html>', { file: "index.html", title: long, description: "d".repeat(10) }, "Taskloom");
  const t = /<title>([^<]*)<\/title>/.exec(h)![1];
  assert.ok(t.length <= 60 && t.endsWith("…") && !/\s…$/.test(t), t);
  assert.equal((h.match(/name="description"/g) ?? []).length, 1);
  assert.match(h, /property="og:title"/);
  assert.equal(seoHead(h, { file: "index.html", title: "Short", description: "D" }, "T").match(/og:title/g)!.length, 1, "running it twice never stacks tags");
});

test("a page's outline is read in order and a heading problem names its slot", () => {
  const html = '<head><title>Pricing | Taskloom</title></head><body><h1>Plans</h1><section><div data-slot="faq" data-slot-id="pricing-2"><h4>Billing</h4></div></section><img src="a.jpg"><a href="index.html">Home</a></body>';
  const ps = seoProblems("pricing.html", html, { terms: ["project boards"], pages: ["index.html", "pricing.html", "about.html"] });
  const ids = ps.map((p) => p.id);
  assert.deepEqual(ids, ["seo-heading-skip", "seo-terms", "seo-alt", "seo-links"]);
  assert.equal(ps[0].slot, "pricing-2");
  assert.match(ps[3].what, /about\.html/);
  assert.equal(duplicateTitles([{ file: "a.html", html: "<title>Same</title>" }, { file: "b.html", html: "<title>same</title>" }]).length, 1);
});

test("the search phrases the field research found are read back from the index, in order", async () => {
  const { researchedKeywords } = await import("../src/lib/seobuild");
  const ix = "## 3. Services\n- boards\n\n## 17. Field research\n### Words people search with\n- Agency project management software\n- client status report template\n### What makes customers trust a business like this\n- reviews";
  assert.deepEqual(researchedKeywords(ix), ["agency project management software", "client status report template"]);
  assert.deepEqual(researchedKeywords("nothing"), []);
});

test("a competitor the search did not return is never kept", async () => {
  const { applyResearch } = await import("../src/lib/indexresearch");
  const text = applyResearch({ base: "## 1. Name\nTaskloom\n", research: { competitors: [{ name: "Teamwork", url: "https://www.teamwork.com/", shows: "agency focus", missing: "no weekly report" }] } });
  assert.match(text, /Competitors found in the search[\s\S]*Teamwork \(https:\/\/www\.teamwork\.com\/\): does well: agency focus; lacks: no weekly report/);
});
