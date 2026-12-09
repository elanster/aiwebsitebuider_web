import test from "node:test";
import assert from "node:assert/strict";
import { addStandardPages, finishBuild, seoDefaults } from "../src/lib/sitestandard";
import { publishProblems } from "../src/lib/publishcheck";
import { hasArticleList, renderArticle, renderList } from "../src/lib/articlepage";
import { readSeo } from "../src/lib/siteseo";
import type { DraftFile } from "../src/db/schema";

const home = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Home | Ironworks</title><meta name="description" content="Gym">
<meta property="og:title" content="Home"><link rel="canonical" href="https://x.com/"><link rel="stylesheet" href="css/site.css"></head>
<body class="dark"><header><nav><a href="index.html">Home</a><a href="about.html">About</a></nav></header>
<main><section><img src="images/hero.jpg" alt="Lifters"><img src="images/logo.png"></section></main>
<footer><p>© Ironworks</p></footer><script src="js/site.js"></script><script>initHero()</script></body></html>`;
const files: DraftFile[] = [{ path: "index.html", content: home }, { path: "about.html", content: home.replace("Home | ", "About | ") }, { path: "images/hero.jpg", content: "eA==", b64: true }];
const brief = { name: "Ironworks Strength Club", kind: "Gym or fitness", about: "A strength gym in Austin.", phone: "+1 512 600 1234", email: "hi@ironworks.fit", address: "12 Lamar Blvd, Austin", social: "https://instagram.com/ironworks" };

test("adds blog, article, privacy and 404 pages in the site's design", () => {
  const r = addStandardPages(files, brief, "Ironworks");
  for (const p of ["blog.html", "article.html", "privacy.html", "404.html"]) assert.ok(r.files.some((f) => f.path === p), p);
  assert.equal(r.added.length, 4);
  const blog = r.files.find((f) => f.path === "blog.html")!.content;
  assert.match(blog, /<header>/); assert.match(blog, /css\/site\.css/); assert.match(blog, /js\/site\.js/); assert.match(blog, /<body class="dark">/);
  assert.doesNotMatch(blog, /initHero/, "inline scripts of the home page are not copied");
  assert.doesNotMatch(blog, /canonical|og:title/, "page-specific tags are not copied");
  assert.match(blog, /<title>Blog \| Ironworks Strength Club<\/title>/);
  assert.match(r.files.find((f) => f.path === "404.html")!.content, /noindex/);
  assert.match(r.files.find((f) => f.path === "privacy.html")!.content, /hi@ironworks\.fit/);
});

test("the blog and article pages work with the CMS publisher", () => {
  const r = addStandardPages(files, brief, "Ironworks");
  const blog = r.files.find((f) => f.path === "blog.html")!.content, art = r.files.find((f) => f.path === "article.html")!.content;
  assert.ok(hasArticleList(blog));
  assert.match(renderList(blog, [], () => null), /data-cms-list="articles"/);
  const out = renderArticle(art, { slug: "a", title: "First post", excerpt: "Hi", seo: {}, category: null, content: "<p>Body</p>" } as never, [], { siteUrl: "", asset: () => null });
  assert.match(out, /<h1>First post<\/h1>/); assert.match(out, /<p>Body<\/p>/);
});

test("every page's footer links to the privacy page, once", () => {
  const r = addStandardPages(files, brief, "Ironworks");
  const about = r.files.find((f) => f.path === "about.html")!.content;
  assert.equal((about.match(/privacy\.html/g) ?? []).length, 1);
  const again = addStandardPages(r.files, brief, "Ironworks");
  assert.equal(again.added.length, 0, "nothing added twice");
  assert.equal((again.files.find((f) => f.path === "about.html")!.content.match(/privacy\.html/g) ?? []).length, 1);
});

test("an existing blog or privacy page is left alone", () => {
  const own: DraftFile[] = [...files, { path: "news.html", content: home }, { path: "privacy-policy.html", content: home }];
  const r = addStandardPages(own, brief, "Ironworks");
  assert.ok(!r.files.some((f) => f.path === "blog.html" || f.path === "privacy.html"));
});

test("SEO panel is filled from the answers, and filled fields win", () => {
  const s = seoDefaults(readSeo({}), files, brief, "Ironworks");
  assert.equal(s.business.name, "Ironworks Strength Club"); assert.equal(s.business.type, "HealthClub");
  assert.equal(s.business.phone, "+1 512 600 1234"); assert.equal(s.business.sameAs, "https://instagram.com/ironworks");
  assert.equal(s.shareImage, "images/hero.jpg", "the hero picture, not the logo");
  const own = seoDefaults(readSeo({ seo: { business: { name: "Own Name" }, shareImage: "images/x.jpg" } }), files, brief, "Ironworks");
  assert.equal(own.business.name, "Own Name"); assert.equal(own.shareImage, "images/x.jpg");
  assert.equal(seoDefaults(readSeo({}), files, { kind: "Art gallery and space" }, "G").business.type, "LocalBusiness", "spa is not space");
});

test("finishBuild marks the draft as completed", () => {
  const r = finishBuild(files, { brief }, "Ironworks");
  assert.equal(r.source.complete, 1); assert.equal(r.source.seo.business.name, "Ironworks Strength Club");
});

test("publish check finds sample text, one line per text", () => {
  const filler = (t: string) => `<html><body><p>${t}</p><footer><a href="tel:555-0123">x</a> Call +1 (555) 123-4567</footer></body></html>`;
  const p = publishProblems([{ path: "index.html", content: filler("Lorem ipsum dolor") }, { path: "about.html", content: filler("Mail hello@example.com") }], {}).filter((x) => x.id === "filler");
  const msgs = p.map((x) => x.message).join("\n");
  assert.match(msgs, /Lorem ipsum/i); assert.match(msgs, /hello@example\.com/); assert.match(msgs, /555\) 123-4567” is still on index\.html and about\.html|555\) 123-4567” is still on index\.html, about\.html/);
  assert.equal(p.filter((x) => /123-4567/.test(x.message)).length, 1);
  assert.equal(publishProblems([{ path: "index.html", content: "<html><body><p>Call +1 512 600 1234</p></body></html>" }], {}).filter((x) => x.id === "filler").length, 0);
});
