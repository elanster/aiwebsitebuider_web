import { test } from "node:test";
import assert from "node:assert/strict";
import { addPageFromReference } from "../src/lib/refpage";
import { menuOf } from "../src/lib/pagemanager";

const page = (p: string, main: string) => `<!doctype html><html><head><title>${p} | Grace Harbour</title><link rel="stylesheet" href="css/style.css"></head><body><header class="site-header"><a class="logo" href="index.html">Grace Harbour</a><nav aria-label="Main"><a class="nav-link" href="index.html">Home</a><a class="nav-link" href="about.html">About</a></nav></header><main id="main">${main}</main><footer class="site-footer">Footer</footer></body></html>`;
const site = () => [
  { path: "index.html", content: page("Home", "<h1>Welcome</h1><p>Home text that is long enough.</p>") },
  { path: "about.html", content: page("About", "<h1>About</h1>") },
  { path: "css/style.css", content: ":root{--accent:#0f766e}.card{border-radius:12px}" },
  { path: "images/photo-1.jpg", content: "x", b64: true },
];
const shot = (label: string) => ({ type: "image/jpeg" as const, b64: "AAAA", label });

test("a page is written from the content, laid out like the reference page, inside the site's own shell", async () => {
  let seen = { user: "", images: 0 };
  const r = await addPageFromReference(site(), {}, { title: "Plan your visit", refUrl: "https://example.com/visit", content: "Sunday services at 10am. Parking behind the hall. Children's corner.", nav: true, status: "published" }, {
    scan: async () => ({ available: true, shots: [shot("top"), shot("scrolled 1"), shot("phone top")], facts: "3 sections: split hero, three cards, map band" }),
    ask: async (o) => { seen = { user: o.user, images: o.images.length }; return "=== FILE: plan-your-visit.html ===\n<html><body><main><h1>Plan your visit</h1><section class=\"split\" data-reveal=\"rise\"><img src=\"images/photo-1.jpg\" alt=\"The hall\"><p>Sunday services at 10am, with parking behind the hall.</p></section></main></body></html>\n=== END FILE ===\n=== FILE: css/plan-your-visit.css ===\n.split{display:grid;grid-template-columns:1fr 1fr}\n=== END FILE ==="; },
  });
  assert.ok(r.ok, r.ok ? "" : r.error);
  if (!r.ok) return;
  assert.equal(r.path, "plan-your-visit.html");
  assert.ok(seen.user.includes("3 sections: split hero") && seen.user.includes("Sunday services at 10am") && seen.user.includes(".card{border-radius:12px}") && seen.user.includes("images/photo-1.jpg"));
  assert.equal(seen.images, 2, "the desktop pictures of the reference are shown, not the phone one");
  const html = r.files.find((f) => f.path === "plan-your-visit.html")!.content;
  assert.ok(/<main id="main">\s*<h1>Plan your visit<\/h1>/.test(html), "the AI's page is the main area");
  assert.equal((html.match(/<header\b/g) ?? []).length, 1, "the site's header, once");
  assert.ok(html.includes('href="css/plan-your-visit.css"') && r.files.some((f) => f.path === "css/plan-your-visit.css"));
  assert.ok(r.files.some((f) => f.path === "js/kit.js"), "the motion it uses comes along");
  assert.ok(menuOf(r.files).some((m) => m.path === "plan-your-visit.html"), "it is in the menu");
});

test("a reference that cannot be opened adds nothing and says why", async () => {
  const r = await addPageFromReference(site(), {}, { title: "Visit", refUrl: "https://example.com/x", content: "Some content for the page here.", nav: false, status: "draft" }, {
    scan: async () => ({ available: false, shots: [], facts: "", error: "timeout" }), ask: async () => { throw new Error("not called"); },
  });
  assert.ok(!r.ok && /could not be opened \(timeout\)/.test(r.error));
});
