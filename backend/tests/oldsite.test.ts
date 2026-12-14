import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeOldSite, type ImportedSite } from "../src/lib/siteimport";

const old: ImportedSite = { host: "old.example.org", pages: [{ title: "Home", url: "https://old.example.org/" }, { title: "About", url: "https://old.example.org/about" }], existing: "We make boards for agencies.",
  color: "#225588", phone: "+1 555 0100", email: "hi@old.example.org", address: "1 Main St", logo: { name: "logo.png", type: "image/png", b64: "AAAA" },
  images: Array.from({ length: 8 }, (_, i) => ({ name: `p${i}.jpg`, type: "image/jpeg" as const, b64: "BBBB" })), notes: [] };

test("the old website fills only what the form left empty", () => {
  const d = { brief: { phone: "", email: "typed@client.test", address: "" }, existing: "", images: [{ name: "mine.jpg", type: "image/jpeg" as const, b64: "CCCC" }], colors: [] as string[] };
  const m = mergeOldSite(d, old);
  assert.equal(m.brief.phone, "+1 555 0100");
  assert.equal(m.brief.email, "typed@client.test");   // the form wins
  assert.equal(m.existing, "We make boards for agencies.");
  assert.equal(m.logo?.name, "logo.png");
  assert.equal(m.images.length, 6); assert.equal(m.images[0].name, "mine.jpg");
  assert.deepEqual(m.colors, ["#225588"]);
  assert.match(m.notes[0], /old\.example\.org.*phone, address, the words of 2 page\(s\), the logo, 5 photo\(s\), the main colour/);
});

test("words the client already gave are never replaced by the old site", () => {
  const m = mergeOldSite({ brief: { phone: "1", email: "e", address: "a" }, existing: "My own words", images: [], colors: ["#000000"] }, old);
  assert.equal(m.existing, "My own words"); assert.deepEqual(m.colors, ["#000000"]); assert.equal(m.brief.phone, "1");
});
