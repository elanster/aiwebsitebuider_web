import { test } from "node:test";
import assert from "node:assert/strict";
import { listPages, menuOf, menuParents, nestInMenu } from "../src/lib/pagemanager";

const nav = (cur: string) => `<header class="site-header"><a class="logo" href="index.html">Name</a><nav aria-label="Main"><ul class="menu">${[["index.html", "Home"], ["about.html", "About"], ["team.html", "Our team"], ["history.html", "History"], ["contact.html", "Contact"]].map(([h, l]) => `<li><a class="nav-link" href="${h}"${h === cur ? ' aria-current="page"' : ""}>${l}</a></li>`).join("")}</ul></nav></header>`;
const site = () => ["index.html", "about.html", "team.html", "history.html", "contact.html"].map((p) => ({ path: p, content: `<!doctype html><html><head><title>${p}</title></head><body>${nav(p)}<main id="main"><h1>${p}</h1></main></body></html>` }));

test("a page put under another page sits in that page's dropdown on every page", () => {
  let r = nestInMenu(site(), "team.html", "about.html"); assert.ok(r.ok); let files = r.ok ? r.files : [];
  r = nestInMenu(files, "history.html", "about.html"); assert.ok(r.ok); files = r.ok ? r.files : [];
  assert.deepEqual(menuParents(files), { "team.html": "about.html", "history.html": "about.html" });
  for (const p of ["index.html", "contact.html"]) {
    const html = files.find((f) => f.path === p)!.content;
    assert.equal((html.match(/data-menu-button/g) ?? []).length, 1, p);
    assert.ok(/<button[^>]*class="nav-link"[^>]*>About<\/button>/.test(html), "the button looks like the other menu words");
    assert.equal((html.match(/href="team\.html"/g) ?? []).length, 1, "team is listed once, inside the dropdown");
  }
  assert.ok(files.some((f) => f.path === "js/kit.js" && f.content.includes("function menu(")), "the dropdown script comes along");
  assert.equal(listPages(files, {}).find((p) => p.path === "team.html")?.under, "about.html");
  assert.deepEqual(menuOf(files).map((m) => m.path), ["index.html", "about.html", "team.html", "history.html", "contact.html"]);
});

test("moving the last sub-page back out turns the dropdown into a plain link again", () => {
  let r = nestInMenu(site(), "team.html", "about.html"); let files = r.ok ? r.files : [];
  r = nestInMenu(files, "team.html", null); assert.ok(r.ok); files = r.ok ? r.files : [];
  const html = files.find((f) => f.path === "index.html")!.content;
  assert.ok(!html.includes("data-menu-button") && html.includes('href="about.html"') && html.includes('href="team.html"'), html);
  assert.deepEqual(menuParents(files), {});
});

test("two levels deep and a page under itself are refused", () => {
  const r = nestInMenu(site(), "team.html", "about.html"); const files = r.ok ? r.files : [];
  assert.equal(nestInMenu(files, "history.html", "team.html").ok, false);
  assert.equal(nestInMenu(files, "about.html", "about.html").ok, false);
});
