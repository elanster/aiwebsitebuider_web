import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanScreenHtml, SCREEN_JS } from "../src/lib/measured/screencode";

test("a rebuilt app screen keeps its inline styles and loses scripts, events, links and pictures", () => {
  const out = cleanScreenHtml(`<div style="width:300px"><script>alert(1)</script><img src="x.png"><a href="http://evil" onclick="x()"><span style="color:red">Invoice #IN107</span></a><div style="background:url(http://evil/x.png)"></div></div>`);
  assert.match(out, /Invoice #IN107/);
  assert.match(out, /style="width:300px"/);
  assert.doesNotMatch(out, /<script|<img|onclick|href=|evil/);
});
test("the fitting script is valid JavaScript", () => { assert.doesNotThrow(() => new Function(SCREEN_JS)); });
