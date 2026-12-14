import { test } from "node:test";
import assert from "node:assert/strict";
import { applyResearch, MISSING_HEAD, RESEARCH_HEAD, researchIndex, researchSchema } from "../src/lib/indexresearch";
import { indexFromForm, parseProductIndex } from "../src/lib/productindex";
import { parseRequests } from "../src/lib/claudebuild";
import { wantsBlock } from "../src/lib/claudeprompt";

const form = { name: "Spotless Kochi", kind: "cleaning company", about: "End-of-tenancy and deep cleaning for flats in Kochi.", services: "Deep cleaning\nMove-out cleaning", phone: "+91 98470 00000", language: "English" };

const reply = JSON.stringify({
  field: "an end-of-tenancy cleaning company in Kochi",
  customerQuestions: ["Do you bring your own products?", "Are your cleaners insured?"],
  competitorSections: ["Checklist of what is cleaned", "Areas served"],
  keywords: ["deep cleaning Kochi"],
  trustSignals: ["Insurance", "Before and after photos"],
  suggestions: [
    { section: "9. FAQ", kind: "faq", text: "Do you bring your own products?", why: "most asked" },
    { section: "3. Services", kind: "wording", text: "Prices from ₹1500 per flat", why: "invented price must be dropped" },
  ],
  gaps: [{ section: "5. Times and places", fact: "Opening hours", question: "What days and hours do you work?", ifMissing: "hide" }],
});

/** A fake Anthropic answer: the research call never reaches the network. */
function withFakeAI<T>(texts: string[], fn: () => Promise<T>): Promise<T> {
  const saved = { fetch: globalThis.fetch, key: process.env.ANTHROPIC_API_KEY, gem: process.env.GEMINI_API_KEY, prov: process.env.AI_PROVIDER, kits: process.env.RESEARCH_KITS };
  process.env.ANTHROPIC_API_KEY = "test"; delete process.env.GEMINI_API_KEY; delete process.env.AI_PROVIDER;
  process.env.RESEARCH_KITS = "0";   // the research kits are read from GitHub with fetch, which this test has replaced: keep the test offline and its calls countable
  const bodies: unknown[] = [];
  globalThis.fetch = (async (_u: unknown, init?: { body?: string }) => {
    bodies.push(JSON.parse(init?.body ?? "{}"));
    const text = texts.shift() ?? texts[0] ?? "";
    return new Response(JSON.stringify({ content: [{ type: "web_search_tool_result", content: [{ url: "https://example.org/cleaning-faq", title: "Cleaning FAQ" }] }, { type: "text", text }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 } }), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return fn().finally(() => { if (saved.kits === undefined) delete process.env.RESEARCH_KITS; else process.env.RESEARCH_KITS = saved.kits; globalThis.fetch = saved.fetch; process.env.ANTHROPIC_API_KEY = saved.key; if (saved.gem) process.env.GEMINI_API_KEY = saved.gem; if (saved.prov) process.env.AI_PROVIDER = saved.prov; if (!saved.key) delete process.env.ANTHROPIC_API_KEY; }).then((r) => { (withFakeAI as unknown as { last: unknown[] }).last = bodies; return r; });
}

test("research: with no index it starts from the form, searches the web, drops suggestions that state facts, and lists gaps", async () => {
  const r = await withFakeAI([reply], () => researchIndex(form));
  assert.match(r.base, /^# PRODUCT INDEX — Spotless Kochi/);
  assert.equal(r.searched, true);
  assert.equal(r.sources[0].url, "https://example.org/cleaning-faq");
  assert.equal(r.suggestions.length, 1, "the suggestion with a price is dropped");
  assert.ok(r.notes.some((n) => /dropped/.test(n)));
  assert.ok(r.gaps.some((g) => g.fact === "Opening hours" && g.source === "research"));
  const sent = (withFakeAI as unknown as { last: { tools?: { type: string }[] }[] }).last[0];
  assert.equal(sent.tools?.[0].type, "web_search_20250305", "web search is switched on for Anthropic");
});

test("research: a reply that is not JSON is retried once, then reported", async () => {
  const ok = await withFakeAI(["sorry, here you go", reply], () => researchIndex(form));
  assert.equal(ok.research.field, "an end-of-tenancy cleaning company in Kochi");
  await assert.rejects(withFakeAI(["no json", "still no json"], () => researchIndex(form)), /usable form/);
});

test("apply: answers go into their section, research under 17, unanswered gaps under 18, and the index still parses", () => {
  const base = indexFromForm(form);
  const research = researchSchema.parse(JSON.parse(reply));
  const text = applyResearch({ base, research, accepted: [{ section: "9. FAQ", kind: "faq", text: "Do you bring your own products?" }],
    answers: [{ gap: { section: "5. Times and places", fact: "Area served" }, answer: "Kochi and Aluva\n## injected heading" }],
    missing: [{ section: "5. Times and places", fact: "Opening hours", ifMissing: "hide" }, { section: "5", fact: "Area served", ifMissing: "hide" }] });
  assert.ok(text.includes(RESEARCH_HEAD) && text.includes(MISSING_HEAD));
  assert.match(text, /- Area served: Kochi and Aluva ## injected heading/, "an answer stays on one line and cannot add a heading");
  assert.ok(!/\n## injected/.test(text));
  assert.match(text, /- Opening hours \(5\. Times and places\): leave it out/);
  assert.ok(!/- Area served \(5\)/.test(text), "an answered gap is not listed as missing");
  const again = applyResearch({ base: text, research, missing: [] });
  assert.equal(again.split(RESEARCH_HEAD).length, 2, "applying twice keeps one research section");
  const parsed = parseProductIndex(text);
  assert.equal(parsed.index.contact.phone, "+91 98470 00000", "the client's facts are untouched");
});

test("client requests: the agent's MET / NOT MET list is read, and the words lead the prompt", () => {
  const r = parseRequests("Done.\n\nCLIENT REQUESTS\n1. Big photo of the building at the top — MET (hero)\n2. **No dark colours** — NOT MET: the reference footer is dark\n\nComponent map...");
  assert.deepEqual(r.map((x) => [x.request, x.met]), [["Big photo of the building at the top", true], ["No dark colours", false]]);
  assert.match(wantsBlock("Make the prayer form easy to find"), /highest priority[\s\S]*Make the prayer form easy to find[\s\S]*CLIENT REQUESTS/);
  assert.equal(wantsBlock(""), "");
});

test("apply: an answer about a section the index does not have yet creates that section, in order, and the section stops being listed as empty", () => {
  const base = indexFromForm(form);
  const text = applyResearch({ base, research: {}, answers: [{ gap: { section: "5. Times and places", fact: "Opening hours" }, answer: "Mon to Sat, 9 to 6" }, { gap: { section: "9. FAQ", fact: "Answer to 'Do I need a referral?'" }, answer: "No referral needed" }],
    missing: [{ section: "", fact: "5 Times and places", ifMissing: "swap" }, { section: "", fact: "4 How it works", ifMissing: "swap" }, { section: "", fact: "9 FAQ", ifMissing: "swap" }] });
  const heads = [...text.matchAll(/^## (\d{1,2})\./gm)].map((m) => Number(m[1]));
  assert.deepEqual(heads, [...heads].sort((a, b) => a - b), "sections stay in numeric order");
  assert.match(text, /## 5\. Times and places\n- Opening hours: Mon to Sat, 9 to 6/);
  assert.match(text, /## 9\. FAQ\n### Do I need a referral\?\nNo referral needed/);
  const missing = text.split("## 18.")[1] ?? "";
  assert.ok(!/5 Times and places/.test(missing) && !/9 FAQ/.test(missing), "answered sections are not listed as missing");
  assert.match(missing, /4 How it works/, "a section nobody answered is still missing");
  assert.equal(parseProductIndex(text).index.times["opening hours"], "Mon to Sat, 9 to 6", "the index reader finds the hours as times");
});

test("research: a competitor is kept only when the search returned its website", async () => {
  const withComps = JSON.stringify({ ...JSON.parse(reply), competitors: [
    { name: "Example Cleaners", url: "https://www.example.org/", shows: "a clear checklist", missing: "no prices" },
    { name: "Made Up Ltd", url: "https://made-up-cleaners.test/", shows: "x", missing: "y" }] });
  const r = await withFakeAI([withComps], () => researchIndex(form));
  assert.deepEqual(r.research.competitors.map((c) => c.name), ["Example Cleaners"]);
  assert.ok(r.notes.some((n) => /1 competitor\(s\) were left out/.test(n)));
});
