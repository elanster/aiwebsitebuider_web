import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join } from "path";
import { KIT_RULEBOOK, KIT_RULEBOOK_RULES } from "../src/lib/kitbook.generated";
import { kitRubric, rulebookText } from "../src/lib/kituse";
import { PARTS, values } from "../scripts/kits-rulebook";

const DIR = join(__dirname, "..", "kits", "rulebook");

test("the generated rulebook matches the .md files (run npm run kits:rulebook after editing them)", () => {
  const md = PARTS.map((p) => readFileSync(join(DIR, `${p.file}.md`), "utf8").trim()).join("\n\n");
  assert.equal(KIT_RULEBOOK.replace(/\r/g, ""), md.replace(/\r/g, ""));
  assert.equal(KIT_RULEBOOK_RULES, (md.match(/\[[A-Z]{2}-\d{3}\]/g) ?? []).length);
});

test("every coverage entry points to a rule that exists", () => {
  for (const p of PARTS) {
    const book = readFileSync(join(DIR, `${p.file}.md`), "utf8"); const ids = new Set(book.match(/\[[A-Z]{2}-\d{3}\]/g)?.map((x) => x.slice(1, -1)));
    const c = JSON.parse(readFileSync(join(DIR, `${p.file}.coverage.json`), "utf8")) as { sources: Record<string, { kept_as: string[] }[]> };
    for (const k of p.kits) { const list = c.sources[`${k}.md`] ?? c.sources[k]; assert.ok(list?.length, `${p.file}: ${k} has no coverage`); for (const e of list) assert.ok(e.kept_as.length && e.kept_as.every((id) => ids.has(id)), `${p.file}: ${k} → ${e.kept_as}`); }
  }
});

test("builds get the rulebook: no outside script advice, the reference's motion wins", async () => {
  const k = await kitRubric(); assert.match(k.note, /merged rulebook/); assert.ok(k.text.length < 130_000);
  assert.match(rulebookText(), /measured layout, colours and motion win/);
  assert.doesNotMatch(KIT_RULEBOOK, /CDN script tag/i);
  assert.ok(values(KIT_RULEBOOK).includes("cubic-bezier(0.16,1,0.3,1)") || /cubic-bezier/.test(KIT_RULEBOOK), "easing curves kept");
});
