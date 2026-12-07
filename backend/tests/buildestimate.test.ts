import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { estimateBuild, formatUsage } from "../src/lib/buildestimate";
import { addUsage, runAgent } from "../src/lib/agent";
import { budgetFor } from "../src/lib/pageplan";

const KEYS = ["AI_PRICE_INPUT", "AI_PRICE_OUTPUT", "AI_PRICE_CACHED_INPUT", "CLAUDE_MODE_STEPS", "CLAUDE_MODE_MINUTES"];
const withEnv = async (env: Record<string, string>, f: () => unknown | Promise<unknown>) => {
  const old = Object.fromEntries(KEYS.map((k) => [k, process.env[k]])); for (const k of KEYS) delete process.env[k]; Object.assign(process.env, env);
  try { await f(); } finally { for (const k of KEYS) { if (old[k] === undefined) delete process.env[k]; else process.env[k] = old[k]; } }
};

test("the estimate grows with the pages, stays inside the budget cap and low is below high", async () => {
  await withEnv({}, () => {
    const a = estimateBuild({ pages: 1, model: "claude-opus-5-5" }), b = estimateBuild({ pages: 4, model: "claude-opus-5-5" }), c = estimateBuild({ pages: 400, model: "claude-opus-5-5" });
    assert.ok(b.cost.high > a.cost.high && b.minutes.high > a.minutes.high && b.tokens.input > a.tokens.input);
    for (const e of [a, b, c]) { assert.ok(e.cost.low < e.cost.high); assert.ok(e.minutes.low < e.minutes.high); assert.ok(e.cost.known); }
    assert.equal(b.steps, budgetFor(4, { steps: 60, minutes: 40 }).steps);
    assert.equal(c.steps, 160, "the cap of the budget rule holds for a huge site");
    assert.ok(c.minutes.high <= 150);
    assert.match(b.basis, /^About \d+ to \d+ steps for 4 pages/);
  });
});

test("the base budget comes from CLAUDE_MODE_STEPS and an unknown model gives no cost", async () => {
  await withEnv({ CLAUDE_MODE_STEPS: "100" }, () => {
    assert.equal(estimateBuild({ pages: 1 }).steps, 100);
    const e = estimateBuild({ pages: 3, model: "some-new-model" });
    assert.equal(e.cost.known, false); assert.equal(e.cost.low, 0); assert.equal(e.cost.high, 0);
    assert.match(e.basis, /not known/);
  });
});

test("price overrides from the environment are used, even for an unknown model", async () => {
  await withEnv({}, () => {
    const base = estimateBuild({ pages: 2, model: "claude-sonnet-5-5" });
    process.env.AI_PRICE_INPUT = "30"; process.env.AI_PRICE_OUTPUT = "150";
    const dear = estimateBuild({ pages: 2, model: "claude-sonnet-5-5" }), other = estimateBuild({ pages: 2, model: "my-model" });
    assert.ok(dear.cost.high > base.cost.high * 5);
    assert.equal(other.cost.known, true); assert.ok(other.cost.high > 0);
  });
});

test("formatUsage: with a known price, without one, and with nothing used", async () => {
  await withEnv({}, () => {
    const u = { input: 1_203_400, output: 96_000, cached: 940_000, calls: 41 };
    assert.match(formatUsage(u, "claude-sonnet-5-5"), /^AI used: 41 requests, 1,203,400 input tokens \(940,000 read from cache\), 96,000 output tokens, about \$\d+\.\d\d$/);
    assert.equal(formatUsage(u, "mystery"), "AI used: 41 requests, 1,203,400 input tokens (940,000 read from cache), 96,000 output tokens");
    assert.equal(formatUsage({ input: 0, output: 0, cached: 0, calls: 0 }, "claude-sonnet-5-5"), "AI used: 0 requests, 0 input tokens, 0 output tokens");
    assert.match(formatUsage(undefined), /not recorded/);
  });
});

test("addUsage sums replies and ignores missing or odd numbers", () => {
  const u = { input: 0, output: 0, cached: 0, calls: 0 };
  addUsage(u, { input: 100, output: 10, cached: 80 }); addUsage(u, { input: undefined, output: NaN, cached: -5 }); addUsage(u);
  assert.deepEqual(u, { input: 100, output: 10, cached: 80, calls: 3 });
});

test("runAgent in queue mode reports how many requests it made", async () => {
  const dir = mkdtempSync(join(tmpdir(), "usage-"));
  const old = { p: process.env.AI_PROVIDER, d: process.env.AI_QUEUE_DIR }; Object.assign(process.env, { AI_PROVIDER: "queue", AI_QUEUE_DIR: dir });
  try {
    // the test plays the AI: it answers the one request with plain text, which ends the run
    const answerer = (async () => {
      let name = ""; for (let t = 0; t < 200 && !name; t++) { name = readdirSync(dir).find((n) => n.endsWith(".request.json")) ?? ""; if (!name) await new Promise((r) => setTimeout(r, 50)); }
      writeFileSync(join(dir, name.replace(".request.json", ".response.txt")), "All done.");
    })();
    const r = await runAgent({ system: "s", task: "t", tools: [], maxSteps: 3 }); await answerer;
    assert.equal(r.stopped, "done");
    assert.ok(r.usage && r.usage.calls > 0, "the request was counted");
    assert.equal(r.usage.calls, 1);
    assert.equal(r.usage.input, 0);
  } finally { if (old.p === undefined) delete process.env.AI_PROVIDER; else process.env.AI_PROVIDER = old.p; if (old.d === undefined) delete process.env.AI_QUEUE_DIR; else process.env.AI_QUEUE_DIR = old.d; rmSync(dir, { recursive: true, force: true }); }
});

test("the time shown matches real builds: a 4-page build that took 20 minutes is inside the range, not under it", () => {
  const e = estimateBuild({ pages: 4, hasSkills: true, model: "claude-opus-5-5" });
  assert.ok(e.minutes.low <= 20 && e.minutes.high >= 20 && e.minutes.high <= 35, `${e.minutes.low} to ${e.minutes.high}`);
  const five = estimateBuild({ pages: 5, hasSkills: true, model: "claude-opus-5-5" });
  assert.ok(five.minutes.low <= 27 && five.minutes.high >= 27, `${five.minutes.low} to ${five.minutes.high}`);
});
