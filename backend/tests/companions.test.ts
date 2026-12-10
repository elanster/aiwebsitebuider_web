import { test } from "node:test";
import assert from "node:assert/strict";
import { companionColours, companionHexes, companionText, referenceColours } from "../src/lib/companions";
import { themeCheck, type ClientTheme } from "../src/lib/clienttheme";
import type { Blueprint } from "../src/lib/refblueprint";

const sec = (i: number, ground: string, stickers: string[] = []) => ({ i, y: i * 600, h: 600, tag: "section", cls: "", ground, dark: false, gradient: false, layout: "", groups: [], media: [], stickers, controls: [], motion: [], buttons: [] });
const kids: Blueprint = { url: "x", height: 6000, libs: [], sections: [sec(1, "#fcf6ec", ["sun 110px (upper), line drawing in #fdc563", "earth 100px, drawing with some fill in #45b3df"]), sec(2, "#e3f5fd"), sec(3, "#ffe4eb", ["line 130px, line drawing in #fa9db7"]), sec(4, "#45b3df")] };

test("a many-coloured reference gives companions from its own hues, apart from the client's colour", () => {
  const c = companionColours("#f2a33a", referenceColours(kids));
  assert.equal(c.length, 2);
  assert.ok(c.some((x) => x.hue >= 190 && x.hue <= 210), "sky blue");
  assert.ok(c.some((x) => x.hue >= 330), "pink");
  assert.ok(c.every((x) => /^#[0-9a-f]{6}$/.test(x.mid) && /^#[0-9a-f]{6}$/.test(x.soft)));
  assert.match(companionText(c, "#f2a33a"), /--tone-1-soft/); assert.match(companionText(c, "#f2a33a"), /#f2a33a stays THE accent/);
});

test("a one-colour reference gives no companions", () => {
  const mono: Blueprint = { ...kids, sections: [sec(1, "#ffffff"), sec(2, "#f4f4f5"), sec(3, "#111111", ["x, line drawing in #2563eb"])] };
  assert.deepEqual(companionColours("#2563eb", referenceColours(mono)), []);
  assert.equal(companionText([], "#2563eb"), "");
});

test("the theme check accepts the companions and still flags other hues", () => {
  const c = companionColours("#f2a33a", referenceColours(kids));
  const t: ClientTheme = { colours: { primary: "#f2a33a" }, gradient: "", headingFont: "", bodyFont: "", headingWeight: "", radius: "", shadows: "", motion: { overall: "", speed: "", use: [], never: [], only: false } };
  const css = `:root{--accent:#f2a33a}.a{color:#f2a33a}.b{color:#f2a33a}.c{background:#f2a33a}${c.map((x) => `.s{background:${x.soft}}.t{background:${x.soft}}.u{background:${x.soft}}.v{color:${x.mid}}.w{color:${x.mid}}.x{color:${x.mid}}`).join("")}`;
  const files = [{ path: "css/style.css", content: css }, { path: "index.html", content: "<html></html>" }];
  assert.equal(themeCheck(files, t, companionHexes(c)).find((x) => x.id === "theme-foreign")?.status, "ok");
  assert.equal(themeCheck(files, t).find((x) => x.id === "theme-foreign")?.status, "warn");
});
