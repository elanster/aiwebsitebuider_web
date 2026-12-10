import test from "node:test";
import assert from "node:assert/strict";
import { addPage, menuOf } from "../src/lib/pagemanager";
import type { DraftFile } from "../src/db/schema";

const filler = "Mowing, edging and feeding, weekly or every two weeks, with every job priced in writing before we start. ".repeat(8);
const home = `<!doctype html><html><head><title>Home | Greenleaf</title></head><body>
<header class="site-header"><a class="logo" href="index.html">Greenleaf</a><nav class="nav"><ul>
  <li><a href="index.html">Home</a></li>
  <li><a href="index.html#services">Services</a></li>
  <li><a href="contact.html">Contact</a></li>
</ul></nav></header>
<section class="hero"><div class="hero-photo"><img src="images/a.jpg" alt="Garden"></div><h1 id="hero-title">Gardens designed and cared for</h1>
  <p class="lead">A small family team for homes and businesses.</p><a class="link" href="#services">See our services</a></section>
<section class="section services" id="services"><h2>Our services</h2><p>${filler}</p></section>
<section class="cta-sec"><h2>Ready for a garden you can enjoy?</h2><p>${filler}</p><a class="btn" href="contact.html">Get a quote</a></section>
<footer><p>Greenleaf</p></footer>
</body></html>`;
const contact = home.replace("<title>Home | Greenleaf</title>", "<title>Contact | Greenleaf</title>");
const site = (): DraftFile[] => [{ path: "index.html", content: home }, { path: "contact.html", content: contact }];

test("a new page takes the home page's own hero as its banner, with the page name as the heading", () => {
  const r = addPage(site(), {}, { title: "Services", template: "services", nav: true, status: "published" });
  assert.ok(r.ok); const page = r.files.find((f) => f.path === "services.html")!.content;
  assert.match(page, /<section class="hero">/);
  assert.match(page, /<h1 id="hero-title">Services<\/h1>/);
  assert.match(page, /<p class="lead">What we can do for you, and how to get started\.<\/p>/);
  assert.doesNotMatch(page, /Gardens designed and cared for/);
  assert.doesNotMatch(page, /max-width:1100px;margin:0 auto;padding:72px/, "no plain white heading band");
});

test("a new page uses the site's own services and call-to-action sections, not a library design", () => {
  const r = addPage(site(), {}, { title: "Services", template: "services", nav: true, status: "published" });
  assert.ok(r.ok); const page = r.files.find((f) => f.path === "services.html")!.content;
  assert.match(page, /<section class="section services" id="services"><h2>Our services<\/h2>/);
  assert.match(page, /<section class="cta-sec">/);
  assert.match(page, /href="#services">See our services/, "the banner link stays on the page that now has the services block");
});

test("adding a page whose name is already in the menu as a jump link repoints that link instead of listing the name twice", () => {
  const r = addPage(site(), {}, { title: "Services", template: "services", nav: true, status: "published" });
  assert.ok(r.ok);
  for (const f of r.files) {
    const nav = /<nav\b[\s\S]*?<\/nav>/.exec(f.content)![0];
    assert.equal((nav.match(/>Services</g) ?? []).length, 1, `${f.path} lists Services once`);
    assert.match(nav, /href="services\.html">Services</);
  }
  assert.deepEqual(menuOf(r.files).map((m) => m.label), ["Home", "Services", "Contact"]);
});

test("a site without a hero still gets a plain heading", () => {
  const plain = home.replace(/<section class="hero">[\s\S]*?<\/section>/, "").replace(/class="section services"/, 'class="section services"');
  const r = addPage([{ path: "index.html", content: plain }], {}, { title: "Questions", template: "faq", nav: false, status: "published" });
  assert.ok(r.ok); assert.match(r.files.find((f) => f.path === "questions.html")!.content, /<h1[^>]*>Questions<\/h1>/);
});
