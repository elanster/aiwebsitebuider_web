import test from "node:test";
import assert from "node:assert/strict";
import { applyEdit } from "../src/lib/agent";

const page = `<h1 class="hero">Fresh bread</h1>\n<p class="hero">Daily</p>`;
test("edit_file changes one exact place", () => {
  const r = applyEdit(page, "Fresh bread", "Fresh bread and cakes", false);
  assert.ok(!("error" in r)); assert.equal(r.content, page.replace("Fresh bread", "Fresh bread and cakes")); assert.equal(r.count, 1);
});
test("edit_file refuses text that is missing or not unique", () => {
  assert.match((applyEdit(page, "Stale", "x", false) as { error: string }).error, /not found/);
  assert.match((applyEdit(page, 'class="hero"', 'class="top"', false) as { error: string }).error, /appears 2 times/);
  const all = applyEdit(page, 'class="hero"', 'class="top"', true); assert.ok(!("error" in all)); assert.equal(all.count, 2); assert.ok(!all.content.includes("hero"));
});
test("edit_file keeps $ signs as written and never empties a file", () => {
  const r = applyEdit("price: X", "X", "$5 and $&", false); assert.ok(!("error" in r)); assert.equal(r.content, "price: $5 and $&");
  assert.match((applyEdit("abc", "abc", "", false) as { error: string }).error, /empty/);
});
