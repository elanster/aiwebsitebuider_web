import { test } from "node:test";
import assert from "node:assert/strict";
import { findLogo, logoInfo, setLogoHeight, setLogoImage, setLogoText } from "../src/lib/sitelogo";

const page = (title: string) => `<html><head></head><body><header class="site-header"><a class="logo" href="index.html" aria-label="Glow, home">Glow<i aria-hidden="true"></i></a><nav><a href="about.html">About</a></nav></header><main><h1>${title}</h1><p class="brand-story">${"long text ".repeat(20)}</p></main></body></html>`;
const files = () => [{ path: "index.html", content: page("Home") }, { path: "blog/post.html", content: page("Post") }, { path: "about.html", content: page("About") }];
const PNG = { name: "My Logo.png", type: "image/png" as const, b64: "iVBORw0KGgoAAAANSUhEUg==" };
// body > header(0) > a(0); the <i> inside the logo is a(0) > i(0)
const LOGO = [0, 0], LOGO_T = ["header", "a"];

test("logo: found from the logo or from inside it, never from the nav or a long brand text", () => {
  assert.equal(findLogo(page("x"), LOGO, LOGO_T)?.name, "Glow");
  assert.equal(findLogo(page("x"), [0, 0, 0], ["header", "a", "i"])?.name, "Glow");
  assert.equal(findLogo(page("x"), [0, 1, 0], ["header", "nav", "a"]), null);
  assert.equal(findLogo(page("x"), [1, 1], ["main", "p"]), null);
  assert.equal(findLogo(page("x"), [0, 0], ["header", "nav"]), null);   // tags must match
  assert.deepEqual(logoInfo(page("x"), LOGO, LOGO_T), { name: "Glow", isImage: false, height: 44 });
});

test("logo: a picture in place of the text on every page, resized, then back to the text", () => {
  const r = setLogoImage(files(), "index.html", LOGO, LOGO_T, PNG, 60); assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.changed, 3);
  const img = r.files.find((f) => f.path === "images/my-logo.png"); assert.ok(img?.b64);
  const home = r.files.find((f) => f.path === "index.html")!.content, post = r.files.find((f) => f.path === "blog/post.html")!.content;
  assert.match(home, /<a class="logo" href="index.html" aria-label="Glow, home" data-cms-logo-text="Glow&lt;i aria-hidden=&quot;true&quot;&gt;&lt;\/i&gt;"><img src="images\/my-logo.png" alt="Glow" data-cms-logo-img style="height:60px;/);
  assert.match(post, /<img src="..\/images\/my-logo.png"/);
  assert.deepEqual(logoInfo(home, LOGO, LOGO_T), { name: "Glow", isImage: true, height: 60 });

  const s = setLogoHeight(r.files, "about.html", LOGO, LOGO_T, 32); assert.ok(s.ok);
  if (!s.ok) return;
  assert.equal(s.files.filter((f) => /height:32px/.test(f.content)).length, 3);

  const again = setLogoImage(s.files, "index.html", [0, 0, 0], ["header", "a", "img"], { ...PNG, name: "new.png" }); assert.ok(again.ok);
  if (!again.ok) return;
  assert.match(again.files.find((f) => f.path === "index.html")!.content, /<img src="images\/new.png" alt="Glow"/);
  assert.equal((again.files.find((f) => f.path === "index.html")!.content.match(/data-cms-logo-text=/g) ?? []).length, 1);
  assert.equal(again.files.some((f) => f.path === "images/my-logo.png"), false);   // the old logo picture is no longer used

  const t = setLogoText(again.files, "index.html", LOGO, LOGO_T); assert.ok(t.ok);
  if (!t.ok) return;
  for (const f of files()) assert.equal(t.files.find((x) => x.path === f.path)!.content, f.content);
  assert.equal(t.files.some((f) => f.path.startsWith("images/")), false);
});

test("logo: refusals", () => {
  assert.equal(setLogoImage(files(), "index.html", [1, 0], ["main", "h1"], PNG).ok, false);
  assert.equal(setLogoText(files(), "index.html", LOGO, LOGO_T).ok, false);
  assert.equal(setLogoHeight(files(), "index.html", LOGO, LOGO_T, 50).ok, false);
  assert.equal(setLogoImage(files(), "index.html", LOGO, LOGO_T, { name: "x.svg", type: "image/svg+xml", b64: Buffer.from("<svg><script>alert(1)</script></svg>").toString("base64") }).ok, false);
});
