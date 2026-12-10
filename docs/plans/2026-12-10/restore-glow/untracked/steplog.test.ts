import { test } from "node:test";
import assert from "node:assert/strict";
import { IMAGE_TOKENS, StepLog, THINK_TOKENS, anthropicParts, stepCost, stepTable, tok } from "../src/lib/steplog";

test("step cost: cache reads, cache writes (1.25x) and output at Sonnet 5.5 prices", () => {
  // 1M read ($0.10) + 1M write ($2.50) + 1M fresh input ($2) + 1M output ($10)
  assert.equal(stepCost({ input: 3e6, read: 1e6, write: 1e6, output: 1e6 }, "claude-sonnet-5-5").toFixed(2), "14.60");
});

test("anthropic parts: task, thinking, whole files in write_file calls, results by tool, pictures", () => {
  const p = anthropicParts("SYS", [
    { role: "user", content: [{ type: "image" }, { type: "text", text: "TASK!" }] },
    { role: "assistant", content: [{ type: "thinking", thinking: "hmm" }, { type: "text", text: "ok" }, { type: "tool_use", id: "a", name: "write_file", input: { path: "x", content: "y".repeat(100) } }] },
    { role: "user", content: [{ type: "tool_result", tool_use_id: "a", content: [{ type: "text", text: "Saved" }, { type: "image" }] }] },
  ]);
  assert.equal(p.system, 3); assert.equal(p.task, 5); assert.equal(p.taskImages, 1); assert.equal(p.thinking, 3); assert.equal(p.said, 2);
  assert.ok(p.callArgs.write_file > 100); assert.equal(p.results.write_file, 5); assert.equal(p.images, 1);
});

test("queue estimate: the conversation grows with files and results, the cache reads all but the newest results", () => {
  const log = new StepLog("main", "s".repeat(3500), "t".repeat(3500), 2);
  const e1 = log.queued(1);
  assert.equal(e1.input, tok(7000) + 2 * IMAGE_TOKENS); assert.equal(e1.read, 0); assert.equal(e1.write, e1.input);
  log.after(1, e1, { said: 350, calls: [{ name: "write_file", chars: 35000 }] }, [{ name: "write_file", chars: 350, images: 1 }]);
  const e2 = log.queued(2);
  // step 2 also carries the file it wrote (the real API keeps it), the result, one picture and one step of thinking
  assert.equal(e2.input, e1.input + tok(350 + 35000 + 350) + IMAGE_TOKENS + THINK_TOKENS);
  // the cache holds step 1's input except its results (they lose their picture on step 2)
  assert.equal(e2.read, e1.input - (tok(350) + IMAGE_TOKENS)); assert.equal(e2.write, e2.input - e2.read);
  log.after(2, e2, { said: 0, calls: [] }, []);
  assert.equal(log.recs.length, 2); assert.ok(log.recs.every((r) => r.estimated));
  assert.match(stepTable(log.recs), /STEP LOG \(ESTIMATED[^\n]*2 request\(s\)/);
  assert.match(stepTable(log.recs), /calls: write_file 10k/);
});
