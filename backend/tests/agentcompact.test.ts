import test from "node:test";
import assert from "node:assert/strict";
import { compactHistory } from "../src/lib/agent";

type J = Record<string, unknown>;
const page = "<html>" + "x".repeat(20_000) + "</html>";
const step = (i: number): J[] => [
  { role: "assistant", content: [{ type: "thinking", thinking: "plan", signature: "sig" }, { type: "tool_use", id: `t${i}`, name: "write_file", input: { path: `p${i}.html`, content: page } }] },
  { role: "user", content: [{ type: "tool_result", tool_use_id: `t${i}`, content: [{ type: "text", text: "report ".repeat(1000) }] }] },
];
const history = (n: number): J[] => [{ role: "user", content: [{ type: "text", text: "TASK ".repeat(20_000) }] }, ...Array.from({ length: n }, (_, i) => step(i)).flat()];
const sizeOf = (m: J[]) => JSON.stringify(m).length;

test("a short history is left alone", () => {
  const m = history(2); const before = JSON.stringify(m);
  assert.equal(compactHistory(m), false); assert.equal(JSON.stringify(m), before);
});

test("a long history is shortened once, keeping the task and the newest step", () => {
  const m = history(8); const task = JSON.stringify(m[0]); const newest = JSON.stringify(m.slice(-2)); const before = sizeOf(m);
  assert.equal(compactHistory(m), true);
  const rest = (x: J[]) => sizeOf(x.slice(1)); assert.ok(rest(m) < (before - task.length) / 3, `${rest(m)} vs ${before - task.length}`);
  assert.equal(JSON.stringify(m[0]), task, "the task is never shortened");
  assert.equal(JSON.stringify(m.slice(-2)), newest, "the newest step is untouched");
  const old = (m[1].content as J[])[1] as { input: { path: string; content: string } };
  assert.equal(old.input.path, "p0.html"); assert.match(old.input.content, /saved; use read_file/);
  assert.equal(((m[1].content as J[])[0] as { signature: string }).signature, "sig", "thinking blocks are kept");
  // nothing changes again until the history grows past the limit again: the prompt cache stays valid
  const after = JSON.stringify(m); compactHistory(m); assert.equal(JSON.stringify(m), after);
});
