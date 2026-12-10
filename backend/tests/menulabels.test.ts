import { test } from "node:test";
import assert from "node:assert/strict";
import { undoubled } from "../src/lib/slotcheck";

test("menu labels printed twice for a rolling hover are read once", () => {
  assert.equal(undoubled("Our ServicesOur Services"), "Our Services");
  assert.equal(undoubled("About About"), "About");
  assert.equal(undoubled("Contact"), "Contact");
  assert.equal(undoubled("Home"), "Home");
  assert.equal(undoubled("Blog"), "Blog");
});
