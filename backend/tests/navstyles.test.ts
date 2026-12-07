import { test } from "node:test";
import assert from "node:assert/strict";
import { NAV_STYLES } from "../src/lib/sectionpack-nav";
import { SECTION_LIBRARY } from "../src/lib/sections";
import { fillNavLinks } from "../src/lib/sitenav";
import { nestInMenu, menuParents } from "../src/lib/pagemanager";

test("there are 100 header styles, each a usable header with a menu box", () => {
  assert.equal(NAV_STYLES.length, 100);
  assert.equal(new Set(NAV_STYLES.map((v) => v.id)).size, 100, "ids are unique");
  for (const v of NAV_STYLES) {
    assert.ok(v.id.length <= 10, v.id);
    assert.ok(/^<header\b/.test(v.html) && v.html.endsWith("</header>"), v.id);
    for (const need of ["data-cms-navlinks", 'aria-label="Main"', "hx-skip", "aria-expanded", "aria-controls", "data-menu-button"]) assert.ok(v.html.includes(need), `${v.id} has ${need}`);
  }
  const nav = SECTION_LIBRARY.find((t) => t.key === "navbar")!;
  assert.ok(nav.variants.length >= 105, "the library lists the old headers and the new ones");
});

const nav = `<header><nav><a href="index.html">Home</a><a href="about.html">About</a><a href="team.html">Team</a><a href="contact.html">Contact</a></nav></header>`;
const site = () => ["index.html", "about.html", "team.html", "contact.html", "blog/post.html"].map((p) => ({ path: p, content: `<!doctype html><html><body>${p.startsWith("blog") ? "" : nav}<main id="main"></main></body></html>` }));

test("a header's sample links are replaced by the site's own menu, with dropdowns and the current page", () => {
  const r = nestInMenu(site(), "team.html", "about.html"); assert.ok(r.ok); const files = r.ok ? r.files : [];
  assert.deepEqual(menuParents(files), { "team.html": "about.html" });
  const h = NAV_STYLES[0].html;
  const onTeam = fillNavLinks(h, files, "team.html");
  assert.ok(!onTeam.includes("First service"), "sample links are gone");
  assert.ok(/<button[^>]*data-menu-button[^>]*data-current[^>]*>About<\/button>/.test(onTeam), "About becomes a dropdown, marked as where you are");
  assert.ok(/<a href="team\.html" aria-current="page">Team<\/a>/.test(onTeam));
  assert.ok(/class="hx-a" href="contact\.html">Contact/.test(onTeam));
  const deep = fillNavLinks(h, files, "blog/post.html");
  assert.ok(deep.includes('href="../contact.html"') && /hx-brand" href="\.\.\/index\.html"/.test(deep), "links work from a page in a folder");
  assert.ok(/hx-cta" href="\.\.\/contact\.html"/.test(deep));
  assert.equal((deep.match(/<\/nav>/g) ?? []).length, 1, "the header stays whole");
});
