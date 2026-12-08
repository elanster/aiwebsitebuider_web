import { test } from "node:test";
import assert from "node:assert/strict";
import { applySeo, businessJsonLd, checkFile, cleanSeo, EMPTY_SEO, generateFile, makeLlms, openingHours, readSeo, seoChecks, stripSeoBlock, type SeoSettings } from "../src/lib/siteseo";
import { cachedFeed, feedBlock, igNeedsRefresh, parseYouTube, parseYouTubeRss, seal, unseal, wireFeeds, ytKey } from "../src/lib/feeds";
import { LIVEFEED_EL } from "../src/lib/livefeed";
import { ELEMENT_LIBRARY, renderElement } from "../src/lib/elements";

const page = (title: string, desc = "") => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>${desc ? `<meta name="description" content="${desc}">` : ""}<link rel="canonical" href="https://old.example/x"></head><body><h1>${title}</h1></body></html>`;
const FILES = [{ path: "index.html", content: page("Home | Glow", "Makeup and skincare in Leeds.") }, { path: "about.html", content: page("About | Glow", "Who we are.") }, { path: "404.html", content: page("Not found") }];
const seo = (patch: Partial<SeoSettings> = {}, biz: Partial<SeoSettings["business"]> = {}): SeoSettings => ({ ...EMPTY_SEO, ...patch, business: { ...EMPTY_SEO.business, ...biz } });

test("SEO: cleanSeo normalises the address, keeps only the code from a pasted meta tag, and refuses bad values", () => {
  const r = cleanSeo(seo({ siteUrl: "www.glow.com/", google: '<meta name="google-site-verification" content="abc_DEF-123" />', ga4: "g-ab12cd34ef" }));
  assert.ok(r.ok); if (!r.ok) return;
  assert.equal(r.seo.siteUrl, "https://www.glow.com"); assert.equal(r.seo.google, "abc_DEF-123"); assert.equal(r.seo.ga4, "G-AB12CD34EF");
  assert.equal(cleanSeo(seo({ ga4: "UA-123" })).ok, false);
  assert.equal(cleanSeo(seo({ siteUrl: "not a url" })).ok, false);
  assert.equal(cleanSeo(seo({ headCode: "<html><body>x</body></html>" })).ok, false);
  assert.equal(cleanSeo(seo({}, { email: "nope" })).ok, false);
});

test("SEO: applySeo writes one block per page, replaces the old canonical, and saving twice does not stack", () => {
  const s = seo({ siteUrl: "https://glow.com", google: "g123", ga4: "G-ABCDE12345", headCode: "<script src=\"https://chat.example/w.js\"></script>" }, { name: "Glow", phone: "0113 000" });
  const once = applySeo(FILES, s); const twice = applySeo(once, s);
  assert.deepEqual(twice, once);
  const home = once[0].content, about = once[1].content;
  assert.match(about, /<link rel="canonical" href="https:\/\/glow\.com\/about\.html">/);
  assert.match(home, /<link rel="canonical" href="https:\/\/glow\.com\/">/);
  assert.doesNotMatch(home, /old\.example/);
  assert.match(home, /google-site-verification" content="g123"/);
  assert.match(home, /googletagmanager\.com\/gtag\/js\?id=G-ABCDE12345/);
  assert.match(home, /application\/ld\+json/); assert.doesNotMatch(about, /application\/ld\+json/);   // business details on the home page only
  assert.match(about, /chat\.example\/w\.js/);
  assert.equal((home.match(/cms-seo:/g) ?? []).length, 1);
  assert.doesNotMatch(stripSeoBlock(home), /cms-seo|gtag/);
  // empty settings take the block away again
  assert.doesNotMatch(applySeo(once, seo()).map((f) => f.content).join(""), /cms-seo/);
});

test("SEO: business JSON-LD has the address, opening hours and safe script content", () => {
  assert.deepEqual(openingHours("Mon-Fri 9:00-17:30\nSat 10am-2pm\nwhenever"), ["Mo-Fr 09:00-17:30", "Sa 10:00-14:00"]);
  const ld = JSON.parse(businessJsonLd(seo({ siteUrl: "https://glow.com" }, { type: "BeautySalon", name: "Glow </script>", city: "Leeds", postcode: "LS1", hours: "Mon-Sat 9-18", sameAs: "https://instagram.com/glow javascript:x" })).replace(/<\\\//g, "</"));
  assert.equal(ld["@type"], "BeautySalon"); assert.equal(ld.address.addressLocality, "Leeds"); assert.deepEqual(ld.openingHours, ["Mo-Sa 09:00-18:00"]);
  assert.deepEqual(ld.sameAs, ["https://instagram.com/glow"]);
  assert.doesNotMatch(businessJsonLd(seo({}, { name: "a</script>" })), /<\/script>/);
  assert.equal(JSON.parse(businessJsonLd(seo({}, { type: "Photographer", name: "P" })))["@type"], "ProfessionalService");
  assert.equal(businessJsonLd(seo()), "");
});

test("AEO: llms.txt, sitemap and robots are made from the pages (404 and noindex pages left out)", () => {
  const s = seo({ siteUrl: "https://glow.com" }, { name: "Glow", phone: "0113 000" });
  const llms = makeLlms(FILES, s, "Glow draft");
  assert.match(llms, /^# Glow\n/); assert.match(llms, /> Makeup and skincare in Leeds\./); assert.match(llms, /- \[About\]\(https:\/\/glow\.com\/about\.html\): Who we are\./); assert.doesNotMatch(llms, /404/);
  const map = generateFile("sitemap.xml", FILES, s, "Glow"); assert.equal(typeof map, "string");
  assert.match(map as string, /<loc>https:\/\/glow\.com\/<\/loc>/); assert.doesNotMatch(map as string, /404/);
  assert.deepEqual(generateFile("sitemap.xml", FILES, seo(), "Glow"), { error: "A sitemap may only hold full addresses, so first fill in the website's address above and save." });
  assert.match(generateFile("robots.txt", FILES, s, "Glow", { blockAi: true }) as string, /Sitemap: https:\/\/glow\.com\/sitemap\.xml[\s\S]*|GPTBot/);
  assert.equal(checkFile("robots.txt", "<html>"), "robots.txt is plain text (lines like User-agent: * and Allow: /), not HTML.");
  assert.equal(checkFile("sitemap.xml", "<urlset></urlset>"), null);
  assert.ok(seoChecks(FILES, s).some((c) => c.level === "warn" && /llms\.txt is missing/.test(c.text)));
  assert.equal(readSeo({ seo: { siteUrl: "https://x.com", business: { name: "X" } } }).business.type, "LocalBusiness");
});

test("Feeds: YouTube addresses are understood (channel, @handle, playlist) and other sites refused", () => {
  assert.deepEqual(parseYouTube("https://www.youtube.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw"), { kind: "channel", id: "UC_x5XG1OV2P6uZZ5FSM9Ttw" });
  assert.deepEqual(parseYouTube("youtube.com/@GoogleDevelopers/videos"), { kind: "handle", id: "GoogleDevelopers" });
  assert.deepEqual(parseYouTube("@glow.beauty"), { kind: "handle", id: "glow.beauty" });
  assert.deepEqual(parseYouTube("https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG"), { kind: "playlist", id: "PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG" });
  assert.equal(parseYouTube("https://evil.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw"), null);
  assert.equal(ytKey({ kind: "playlist", id: "PLabcdefghijk" }), "ytpl.PLabcdefghijk");
});

test("Feeds: the RSS reader takes id, title, date and marks Shorts as reels", () => {
  const xml = `<feed><entry><yt:videoId>abcdefghijk</yt:videoId><title>Tips &amp; tricks</title><link rel="alternate" href="https://www.youtube.com/shorts/abcdefghijk"/><published>2026-12-01T10:00:00+00:00</published></entry>
<entry><yt:videoId>ABCDEFGHIJK</yt:videoId><title>Full service</title><link rel="alternate" href="https://www.youtube.com/watch?v=ABCDEFGHIJK"/><published>2026-11-01T10:00:00+00:00</published></entry></feed>`;
  const items = parseYouTubeRss(xml);
  assert.equal(items.length, 2); assert.equal(items[0].title, "Tips & tricks"); assert.equal(items[0].kind, "reel"); assert.equal(items[1].kind, "video");
  assert.equal(items[1].image, "https://i.ytimg.com/vi/ABCDEFGHIJK/hqdefault.jpg");
});

test("Feeds: the block escapes titles, and publish points it at the public CMS address", () => {
  const html = feedBlock([{ id: "1", title: '<img src=x onerror=alert(1)>', url: "https://www.youtube.com/watch?v=abcdefghijk", image: "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg", at: "2026-12-01T00:00:00Z", kind: "video" }],
    { key: "yt.UC_x5XG1OV2P6uZZ5FSM9Ttw", base: "http://localhost:3001", count: 6, layout: "grid", title: "Latest", profile: "https://www.youtube.com/@x", network: "youtube" });
  assert.doesNotMatch(html, /<img src=x/); assert.match(html, /&lt;img src=x/);
  assert.match(html, /data-cms-feed="yt\.UC_x5XG1OV2P6uZZ5FSM9Ttw"/);
  const { files, wired } = wireFeeds([{ path: "index.html", content: `<body>${html}</body>` }, { path: "a.css", content: "x" }], "https://cms.example.com/");
  assert.equal(wired, 1); assert.match(files[0].content, /data-cms-feed-base="https:\/\/cms\.example\.com"/);
});

test("Feeds: tokens are sealed (AES-GCM) and a wrong secret cannot open them; renewal timing", () => {
  const env = { SESSION_SECRET: "s".repeat(40) };
  const sealed = seal("IGAAtoken123", env); assert.doesNotMatch(sealed, /IGAAtoken/); assert.equal(unseal(sealed, env), "IGAAtoken123");
  assert.equal(unseal(sealed, { SESSION_SECRET: "t".repeat(40) }), null);
  const now = Date.parse("2026-12-08T00:00:00Z");
  assert.equal(igNeedsRefresh({ username: "a", userId: "1", tokenEnc: "", connectedAt: "2026-10-15T00:00:00Z", expiresAt: "2026-12-13T00:00:00Z" }, now), true);
  assert.equal(igNeedsRefresh({ username: "a", userId: "1", tokenEnc: "", connectedAt: "2026-12-01T00:00:00Z", expiresAt: "2027-01-30T00:00:00Z" }, now), false);
});

test("Feeds: the cache keeps the last good items when the source fails", async () => {
  const t0 = Date.parse("2026-12-08T00:00:00Z");
  const a = await cachedFeed("test.k", async () => [{ id: "1", title: "A", url: "https://x", image: "", at: "", kind: "video" }], t0);
  assert.equal(a.items.length, 1);
  const b = await cachedFeed("test.k", async () => { throw new Error("down"); }, t0 + 20 * 60_000);
  assert.equal(b.stale, true); assert.equal(b.items[0].title, "A");
  await assert.rejects(cachedFeed("test.none", async () => { throw new Error("down"); }, t0));
});

test("Feeds: the Live feed element is in the picker and draws a preview", () => {
  assert.ok(ELEMENT_LIBRARY.includes(LIVEFEED_EL));
  const r = renderElement("livefeed", "lf2", { title: "Latest videos" }, new Set());
  assert.ok("html" in r); if ("html" in r) { assert.match(r.html, /display:flex/); assert.match(r.html, /Latest videos/); }
});

test("Scripts: cleanSeo keeps good snippets, skips empty ones and refuses whole pages or plain text", () => {
  const sc = (code: string, extra: Partial<SeoSettings["scripts"][number]> = {}) => seo({ scripts: [{ id: "a1", name: "Chat", code, place: "body", on: true, ...extra }] });
  const ok = cleanSeo(seo({ scripts: [
    { id: "a1", name: "Chat", code: "  <script src=\"https://chat.example/w.js\"></script> ", place: "body", on: true },
    { id: "bad id!", name: "", code: "<header>hi</header><script>x()</script>", place: "head", on: false },
    { id: "e", name: "Empty", code: "   ", place: "head", on: true },
  ] }));
  assert.ok(ok.ok);
  if (!ok.ok) return;
  assert.equal(ok.seo.scripts.length, 2);
  assert.equal(ok.seo.scripts[0].code, "<script src=\"https://chat.example/w.js\"></script>");
  assert.equal(ok.seo.scripts[1].name, "Script 2");
  assert.match(ok.seo.scripts[1].id, /^[\w-]{1,20}$/);
  assert.equal(ok.seo.scripts[1].on, false);
  assert.equal(cleanSeo(sc("<html><body><script></script></body></html>")).ok, false);
  assert.equal(cleanSeo(sc("</head><script></script>")).ok, false);
  assert.equal(cleanSeo(sc("gtag('config')")).ok, false);
  assert.equal(cleanSeo(sc("<script>" + "x".repeat(20001) + "</script>")).ok, false);
});

test("Scripts: head scripts go in the SEO block, body scripts before </body>, off ones nowhere, and saving twice does not stack", () => {
  const s = seo({ scripts: [
    { id: "h", name: "Pixel", code: "<script>pixel()</script>", place: "head", on: true },
    { id: "b", name: "Chat", code: "<script src=\"https://chat.example/w.js\"></script>", place: "body", on: true },
    { id: "o", name: "Old", code: "<script>old()</script>", place: "head", on: false },
  ] });
  const once = applySeo(FILES, s), twice = applySeo(once, s);
  for (const html of [once[0].content, twice[0].content]) {
    const head = html.slice(0, html.indexOf("</head>")), body = html.slice(html.indexOf("<body>"));
    assert.equal(head.split("pixel()").length - 1, 1);
    assert.equal(body.split("chat.example").length - 1, 1);
    assert.ok(body.indexOf("chat.example") < body.indexOf("</body>"));
    assert.doesNotMatch(html, /old\(\)/);
    assert.match(head, /<!-- Pixel -->/);
  }
  assert.equal(twice[0].content, once[0].content);
  const off = applySeo(once, seo());
  assert.doesNotMatch(off[0].content, /pixel\(\)|chat\.example|cms-scripts/);
  assert.equal(readSeo({ seo: s }).scripts.length, 3);
});
