import { test } from "node:test";
import assert from "node:assert/strict";
import { motionGaps, type PageMotion, type MotionEl } from "../src/lib/measured/motiongap";
import { referenceReport, type ClickTest } from "../src/lib/measured/clicktest";

/* 18 Dec (Ledgerly): three gaps that were measuring the wrong thing, not the site. */
const el = (key: string, y: number, fx: MotionEl["fx"]): MotionEl => ({ key, tag: "a", text: key, y, fx });
const page = (els: MotionEl[], tags: Record<string, number> = {}): PageMotion => ({ url: "x", height: 5000, els, tags, head: {} });

test("a renamed menu word is not a lost sticky when the copy's menu stays on screen too", () => {
  const ref = page([el("Integrations", 20, ["sticky"])]); const mine = page([el("Integrations", 900, []), el("Payments", 20, ["sticky"])]);
  assert.equal(motionGaps(ref, mine).gaps.filter((g) => g.fx === "sticky").length, 0);
});
test("a sticky part below the menu is still lost when the copy does not keep it", () => {
  const ref = page([el("Pinned card", 800, ["sticky"])]); const mine = page([el("Pinned card", 800, []), el("Payments", 20, ["sticky"])]);
  assert.equal(motionGaps(ref, mine).gaps.filter((g) => g.fx === "sticky").length, 1);
});
const ct = (ok: Record<string, number>, working: number, tried: number, page?: string): ClickTest => ({ page, width: 1440, tried, working: Array(working).fill("x"), dead: [], moving: [], brokenLinks: [], errors: [], bySec: Object.fromEntries(Object.entries(ok).map(([k, v]) => [k, { ok: v, tried: 5 }])) } as ClickTest);
test("click parts are compared one by one only when both pages have the same number of blocks", () => {
  const ref = ct({ "2": 2, "4": 1 }, 3, 36); const copy = ct({ "1": 6, "2": 0, "3": 9 }, 15, 24, "index.html");
  const r = Object.assign([copy], { reference: ref }); // 2 blocks vs 3 blocks: the copy has more responding parts in total
  assert.ok(referenceReport(r).every((l) => !/^\s+part /.test(l)));
});
test("a copy that responds less in total than the reference is still named when the block counts differ", () => {
  const ref = ct({ "1": 9 }, 9, 20); const copy = ct({ "1": 1, "2": 1 }, 2, 24, "index.html");
  const r = Object.assign([copy], { reference: ref });
  assert.ok(referenceReport(r).some((l) => /part all of the page: 9 respond on the reference, 2 on the copy/.test(l)));
});
