import { test } from "node:test";
import assert from "node:assert/strict";
import { matchInnerPages, pageKind, siteLinks } from "../src/lib/refinner";

test("inner pages: the reference's own page of the same kind is found from its links, same site only", () => {
  const html = `<a href="/about-us">About</a><a href="https://x.framer.website/services/">Services</a><a href="/pricing#top">Pricing</a><a href="https://twitter.com/x">X</a><a href="/">Home</a><a href="/logo.png">l</a>`;
  const links = siteLinks(html, "https://x.framer.website/");
  assert.deepEqual(links.sort(), ["https://x.framer.website/about-us", "https://x.framer.website/pricing", "https://x.framer.website/services"]);
  const m = matchInnerPages([{ file: "index.html", name: "Home" }, { file: "our-services.html", name: "Our Services" }, { file: "about.html", name: "About" }, { file: "team.html", name: "Gallery" }], links);
  assert.deepEqual(m.map((x) => [x.file, x.url]), [["our-services.html", "https://x.framer.website/services"], ["about.html", "https://x.framer.website/about-us"]]);
  assert.equal(pageKind("Features"), "services");
  assert.equal(pageKind("Gallery"), undefined);
});
