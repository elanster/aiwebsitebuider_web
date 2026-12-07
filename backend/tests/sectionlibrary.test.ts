import { test } from "node:test";
import assert from "node:assert/strict";
import type { DraftFile } from "../src/db/schema";
import { SECTION_LIBRARY, findVariant } from "../src/lib/sections";
import { placeSection } from "../src/lib/sectioninsert";
import { repairPage } from "../src/lib/sectionfix";
import { sectionChecks } from "../src/lib/sectioncheck";

const KEYS = ["blank", "welcome", "events", "talks", "ministries", "news", "next", "products", "promote", "restaurant", "resume", "navbar", "hero", "how", "cta", "features", "contact", "gallery", "team", "testimonials", "pricing", "faq", "footer", "saas"];
const all = SECTION_LIBRARY.flatMap((t) => t.variants.map((v) => ({ type: t.key, ...v })));
const PAGE = `<!doctype html><html lang="en"><head><title>x</title></head><body><header><nav><a href="a.html">Old</a></nav></header><main><h1>Old hero</h1><p>Page text.</p></main><footer><a href="x">Old footer</a></footer></body></html>`;
const status = (html: string) => Object.fromEntries(sectionChecks([{ path: "index.html", content: html }] as DraftFile[]).map((c) => [c.id, c.status]));

test("every section type offers at least four layouts, with unique ids and real descriptions", () => {
  assert.deepEqual(SECTION_LIBRARY.map((t) => t.key).sort(), [...KEYS].sort());
  for (const t of SECTION_LIBRARY) {
    assert.ok(t.variants.length >= 4, `${t.key} has only ${t.variants.length} layouts`);
    assert.equal(new Set(t.variants.map((v) => v.id)).size, t.variants.length, `${t.key}: duplicate ids`);
    for (const v of t.variants) assert.ok(v.name.length > 3 && v.description.length > 20 && v.html.length > 100, `${t.key}/${v.id}: incomplete`);
  }
  assert.ok(findVariant("hero", "h3") && findVariant("footer", "r4") && findVariant("navbar", "n4") && findVariant("team", "p4"));
});

test("every layout is well-formed HTML and nothing is unsafe", () => {
  for (const v of all) {
    for (const tag of ["div", "section", "ul", "ol", "li", "nav", "header", "footer", "figure", "dl", "a", "span", "p", "form", "label", "button"]) {
      const open = (v.html.match(new RegExp(`<${tag}[\\s>]`, "g")) ?? []).length, close = (v.html.match(new RegExp(`</${tag}>`, "g")) ?? []).length;
      assert.equal(open, close, `${v.type}/${v.id}: ${open} <${tag}> but ${close} </${tag}>`);
    }
    assert.ok(!/<script[^>]+src|javascript:|\beval\s*\(|new Function|document\.write|\son[a-z]+\s*=/i.test(v.html), `${v.type}/${v.id}: unsafe code`);
    if (/<script/i.test(v.html)) assert.equal(v.type, "navbar", `${v.type}/${v.id}: only the navbar may carry a script`);
    assert.ok(!/<h1/i.test(v.html) || v.type === "hero", `${v.type}/${v.id}: only a hero may carry an h1`);
  }
});

test("a hero has exactly one h1; steps are a real ordered list; a footer is a footer with links", () => {
  for (const v of SECTION_LIBRARY.find((t) => t.key === "hero")!.variants) assert.equal((v.html.match(/<h1[\s>]/g) ?? []).length, 1, `hero/${v.id}`);
  for (const v of SECTION_LIBRARY.find((t) => t.key === "how")!.variants) assert.match(v.html, /<ol[\s>]/, `how/${v.id} must be an <ol>`);
  for (const v of SECTION_LIBRARY.find((t) => t.key === "footer")!.variants) {
    assert.equal((v.html.match(/<footer[\s>]/g) ?? []).length, 1, `footer/${v.id}`);
    assert.ok((v.html.match(/<a\s/g) ?? []).length >= 2, `footer/${v.id}: needs links`);
  }
});

test("every navbar layout, placed on a page, passes the navbar check (labelled nav, skip link, menu button)", () => {
  for (const v of SECTION_LIBRARY.find((t) => t.key === "navbar")!.variants) {
    const r = placeSection(PAGE, v.html, "header"); assert.ok(r.inserted && r.replaced, `navbar/${v.id}`);
    const html = repairPage("index.html", r.html).html;
    assert.equal(status(html)["section-navbar"], "ok", `navbar/${v.id}: ${sectionChecks([{ path: "index.html", content: html }] as DraftFile[]).find((c) => c.id === "section-navbar")!.detail}`);
    assert.match(html, /<main id="main">/, `navbar/${v.id}: the skip link needs a target`);
    assert.ok(!/Old<\/a>/.test(html), "the old header is gone");
    assert.match(html, /Page text\./, "the page content is kept");
    assert.equal((html.match(/class="(sx|hx)-skip"/g) ?? []).length, 1, `navbar/${v.id}: one skip link only`);
  }
});

test("every footer layout, placed on a page, replaces the old footer and passes the footer check", () => {
  for (const v of SECTION_LIBRARY.find((t) => t.key === "footer")!.variants) {
    const r = placeSection(PAGE, v.html, "footer"); assert.ok(r.inserted && r.replaced, `footer/${v.id}`);
    assert.ok(!/Old footer/.test(r.html) && /Page text\./.test(r.html));
    assert.equal(status(r.html)["section-footer"], "ok", `footer/${v.id}`);
  }
});

test("placing sections: a hero goes to the top of main; missing header or footer are added; no body means no place", () => {
  const hero = placeSection(PAGE, "<section>HERO</section>", "top");
  assert.ok(hero.inserted && !hero.replaced); assert.match(hero.html, /<main>\s*<section>HERO<\/section>\s*<h1>Old hero/);
  const bare = `<html><body><main>M</main></body></html>`;
  assert.match(placeSection(bare, "<header>H</header>", "header").html, /<body>\s*<header>H<\/header>\s*<main>/);
  assert.match(placeSection(bare, "<footer>F</footer>", "footer").html, /<\/main>\s*<footer>F<\/footer>\s*<\/body>/);
  assert.equal(placeSection("just text", "<header>H</header>", "header").inserted, false);
  // the header with the nav is the one replaced, not an earlier decorative one
  const two = `<body><header class="promo">Sale</header><header><nav><a href="a">A</a></nav></header><main>M</main></body>`;
  assert.match(placeSection(two, "<header>NEW</header>", "header").html, /<header class="promo">Sale<\/header><header>NEW<\/header><main>/);
});

test("repair gives an existing skip link a place to land, and leaves a page that already has one alone", () => {
  const r = repairPage("a.html", `<html><body><a class="x" href="#main">Skip to content</a><nav aria-label="Main"><a href="a">A</a></nav><main>M</main></body></html>`);
  assert.match(r.html, /<main id="main">/);
  const ok = repairPage("a.html", `<html><body><a href="#main">Skip to content</a><nav aria-label="Main"><a href="a">A</a></nav><main id="main">M</main></body></html>`);
  assert.deepEqual(ok.fixed, []);
});
