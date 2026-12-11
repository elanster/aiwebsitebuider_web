import { test } from "node:test";
import assert from "node:assert/strict";
import { setElementStyle } from "../src/lib/elementstyle";

const page = () => [{ path: "index.html", content: `<html><body><section><img class="doodle hero__sun" src="images/sticker-sun-line.svg" alt="" width="96" height="96"></section></body></html>` }];

test("a picture or drawing can be made smaller or bigger, keeping its shape, and reset", () => {
  const r = setElementStyle(page(), "index.html", [0, 0], ["section", "img"], { width: "64px", height: "auto" }); assert.ok(r.ok); if (!r.ok) return;
  assert.match(r.files[0].content, /<img class="doodle hero__sun"[^>]* style="width:64px;height:auto">/);
  const back = setElementStyle(r.files, "index.html", [0, 0], ["section", "img"], { width: "", height: "" }); assert.ok(back.ok); if (!back.ok) return;
  assert.doesNotMatch(back.files[0].content, /style=/);
  for (const bad of ["4px", "9999px", "120%", "calc(10px)", "10vw"]) assert.equal(setElementStyle(page(), "index.html", [0, 0], ["section", "img"], { width: bad }).ok, false, bad);
});
