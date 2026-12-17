import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mirrorSections, motionByCode, planSlots, componentBatches, measuredTypeCss } from "../src/lib/teamplan";
import { integrationsIn, safeSvg, slugOf, brandLogos } from "../src/lib/brandlogos";
import { revertOwners } from "../src/lib/teambuild";
import { productScreens } from "../src/lib/vectorart";
import { classifySection } from "../src/lib/slotcheck";
import { routeProblems } from "../src/lib/owners";

const sola = JSON.parse(readFileSync("tests/fixtures/sola-blueprint.json", "utf8"));

test("the home page mirrors every section of the reference, in order, with its measured layout and no reference words", () => {
  const m = mirrorSections({ sections: sola }, { hasPricing: true });
  assert.equal(m.length, 13);
  assert.deepEqual(m.map((x) => x.kind), ["banner", "steps", "statement", "card-grid", "logos", "card-grid", "timeline", "trust", "pricing", "story", "quotes", "faq", "posts"]);
  assert.deepEqual(m.filter((x) => x.sample).map((x) => x.kind), ["logos", "timeline", "trust", "story", "quotes", "posts"], "what the brief cannot fill is built as marked sample, not dropped");
  assert.match(m[3].blueprint, /left heading, 2 columns; a small label above the heading; h2 at 48px; 4 picture or screen frame\(s\) \(501x501/);
  assert.match(m[5].blueprint, /bleed off the page edges/);
  for (const x of m) assert.doesNotMatch(x.blueprint, /outage|Sola|stack you already|Boltshift/i, "the reference's words never reach the agents as layout");
  const plan = planSlots([{ file: "index.html", name: "Home", sections: ["ignored"], mirror: m }, { file: "pricing.html", name: "Pricing", sections: ["Page head", "Pricing: plans"] }]);
  assert.equal(plan[0].sections.length, 13); assert.equal(plan[0].sections[0].slot?.key, "index-banner"); assert.equal(plan[0].sections[12].slot?.key, "index-12");
  assert.ok(plan[0].sections.every((s) => s.slot && s.blueprint), "every mirrored section is a slot with its blueprint");
  assert.ok(componentBatches(plan).flat().find((b) => b.key === "index-3")?.blueprint?.includes("501x501"));
});

test("the blueprint's capital tag names no longer hide the hero", () => {
  assert.equal(classifySection(sola[0], false), "hero");
});

test("measured motion is applied by code: headings from the measured side, component items staggered, agents' own motion kept", () => {
  const html = `<section><div data-slot="banner" data-slot-id="index-banner"><h1>Hi</h1></div></section><section><h2>Features</h2><div data-slot="card-grid" data-slot-id="index-1"><div class="c-grid"><article>a</article></div></div></section><section><h2 data-reveal="fade">Kept</h2><div data-slot="faq" data-slot-id="index-2"><div class="c-faq" data-stagger="fade"></div></div></section>`;
  const out = motionByCode(html, { kinds: ["fade", "down"], distancePx: 30 });
  assert.match(out, /<h2 data-from="down" data-dist="30">Features/);
  assert.match(out, /<h2 data-reveal="fade">Kept/);
  assert.match(out, /data-slot-id="index-1"><div data-stagger="rise" data-stagger-step="90" class="c-grid">/);
  assert.match(out, /<div class="c-faq" data-stagger="fade">/);
  assert.doesNotMatch(out, /index-banner"><h1 data-/);
  assert.equal(motionByCode(html, { kinds: [] }), html);
  assert.match(motionByCode(html, { kinds: ["left", "right"], distancePx: 200 }), /<h2 data-from="left" data-dist="60">/, "distance is kept between 10 and 60");
});

test("integration logos: only apps the brief names, only plain SVG, nothing when the network fails", async () => {
  assert.deepEqual(integrationsIn("Taskloom integrates with Slack, Jira and GitHub. It syncs to Google Drive."), ["Slack", "Jira", "GitHub", "Google Drive"]);
  assert.deepEqual(integrationsIn("We help small agencies run projects."), []);
  assert.equal(slugOf("Google Drive"), "googledrive"); assert.equal(slugOf("Notion"), "notion");
  assert.equal(safeSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z" fill="#0052CC"/></svg>'), true);
  assert.equal(safeSvg('<svg onload="alert(1)"><path d="M0 0"/></svg>'), false);
  assert.equal(safeSvg('<svg><script>x</script><path d="M0 0"/></svg>'), false);
  assert.equal(safeSvg("<html><body>404</body></html>"), false);
  const ok = (async (u: string) => new Response(/jira/.test(u) ? '<svg xmlns="http://www.w3.org/2000/svg"><path fill="#0052CC" d="M0 0h1"/></svg>' : "nope", { status: /jira/.test(u) ? 200 : 404 })) as unknown as typeof fetch;
  const got = await brandLogos(["Jira", "Unknownapp"], ok);
  assert.deepEqual(got.map((l) => [l.name, l.path, l.colour]), [["Jira", "images/logos/jira.svg", "#0052CC"]]);
  assert.deepEqual(await brandLogos(["Jira"], (async () => { throw new Error("offline"); }) as unknown as typeof fetch), []);
});

test("product screens are our own drawings with no words or figures", () => {
  const s = productScreens("#4f46e5");
  assert.equal(s.length, 6);
  for (const x of s) { assert.match(x.content, /^<svg /); assert.doesNotMatch(x.content, /<text|<image|href=/); assert.match(x.content, /#4f46e5/); }
});

test("a repair is undone owner by owner, and section findings go to the slot that built them", () => {
  const old = { tokens: { css: "a", fonts: [], fontsHref: "", motionMs: 700 }, shell: { css: "", js: "", head: "", header: "", footer: "", extra: [] }, bannerCss: "b0", componentCss: { "css/components-1.css": "c0" }, pages: new Map([["index.html", { html: "p0", css: "" }]]), fills: { "index-banner": "B0", "index-1": "C0" }, patches: [] };
  const next = { ...old, bannerCss: "b1", componentCss: { "css/components-1.css": "c1" }, pages: new Map([["index.html", { html: "p1", css: "" }]]), fills: { "index-banner": "B1", "index-1": "C1", "index-2": "C2" } };
  const m = revertOwners(next, old, ["components"]);
  assert.equal(m.fills["index-banner"], "B1"); assert.equal(m.bannerCss, "b1"); assert.equal(m.pages.get("index.html")!.html, "p1");
  assert.equal(m.fills["index-1"], "C0"); assert.equal(m.fills["index-2"], undefined); assert.equal(m.componentCss["css/components-1.css"], "c0");
  const r = routeProblems([{ id: "compare-section-4-pictures", severity: "high", what: "no pictures", slot: "index-3", owner: "components", page: "index.html" }]);
  assert.equal(r[0].owner, "components"); assert.equal(r[0].problems[0].slot, "index-3");
});

test("a calm reference (few entrances per section) gets one entrance per block, not every item staggered", () => {
  const html = `<section><h2>Features</h2><div data-slot="card-grid" data-slot-id="index-1"><div class="c-grid"><article>a</article><article>b</article></div></div></section>`;
  const calm = motionByCode(html, { kinds: ["fade", "right", "left"], distancePx: 14, perSection: 20 / 13 });
  assert.match(calm, /data-slot-id="index-1"><div data-reveal="fade" class="c-grid">/);
  assert.doesNotMatch(calm, /data-stagger/);
  assert.match(calm, /<h2 data-from="right" data-dist="14">/, "headings still enter the measured way");
  assert.match(motionByCode(html, { kinds: ["down"], perSection: 8 }), /data-stagger="rise"/, "a busy reference keeps the item-by-item stagger");
});

test("the reference's measured heading sizes are enforced by code after the agents' stylesheets", () => {
  const css = measuredTypeCss(48, [{ key: "index-1", h2Px: 48 }, { key: "index-2", h2Px: 32 }, { key: "index-3" }]);
  assert.match(css, /h1,\.h1\{font-size:clamp\(33px,3\.33vw,48px\)\}/);
  assert.match(css, /section:has\(\[data-slot-id="index-2"\]\) h2:not\(\.lo-i \*\)\{font-size:clamp\(22px,2\.22vw,32px\)\}/);
  assert.doesNotMatch(css, /index-3/);
  assert.equal(measuredTypeCss(undefined, []), "");
});

test("icons written by name are drawn from the open-source sets, once", async () => {
  const { drawIcons } = await import("../src/lib/teamplan");
  const r = drawIcons('<h3><span class="ic big" data-icon="shield"></span>Safe</h3><i data-icon="no-such-icon"></i><span data-icon="clock"/>');
  assert.equal(r.drawn, 2); assert.deepEqual(r.unknown, ["no-such-icon"]);
  assert.match(r.html, /<svg class="ic big" data-icon="shield" viewBox="0 0 48 48"[^>]*>.+?<\/svg>Safe/);
  assert.match(r.html, /<svg class="ic" data-icon="clock"/);
  assert.equal(drawIcons(r.html).html, r.html);   // running twice changes nothing
});

test("colours outside the client's theme are moved to it, theme tints stay", async () => {
  const { themeOnly } = await import("../src/lib/brand");
  const files = [{ path: "css/tokens.css", content: ":root{--accent:#4f46e5;--ground:#fffefa;--ink:#131229;--line:#e6e5e1}" },
    { path: "css/components-1.css", content: ".a{color:#5eead4;background:#1f1f22}.b{background:#7a68ff;border:1px solid #fff}.c{color:var(--accent-2,#5eead4);background:var(--bg)}" }];
  const r = themeOnly(files as never); const css = r.files[1].content;
  assert.doesNotMatch(css, /#5eead4|#1f1f22|--accent-2|--bg\b/);
  assert.match(css, /#7a68ff/);   // a violet in the accent's own hue family stays
  assert.match(css, /var\(--ground\)/);
  assert.match(css, /#fff/);
});

test("3D icons are fetched once from the open-source set; an unknown one is left out, not broken", async () => {
  const { fetch3d, apply3d } = await import("../src/lib/teamplan");
  const png = Buffer.concat([Buffer.from([0x89]), Buffer.from("PNG"), Buffer.alloc(900)]);
  const seen: string[] = [];
  const fake = (async (u: string) => { seen.push(u); return /rocket_3d/.test(u) ? new Response(png) : new Response("no", { status: 404 }); }) as unknown as typeof fetch;
  const got = await fetch3d(["rocket", "Rocket", "no such thing"], fake);
  assert.equal(seen.length, 2);
  const out = apply3d([{ path: "index.html", content: '<p><img data-icon3d="rocket" alt="Launch"><img data-icon3d="no such thing" alt="x"></p>' } as never], got);
  const html = out.find((f) => f.path === "index.html")!.content;
  assert.match(html, /<img src="images\/3d\/rocket\.png" data-icon3d="rocket" loading="lazy" width="96" height="96" alt="Launch">/);
  assert.doesNotMatch(html, /no such thing/);
  assert.ok(out.some((f) => f.path === "images/3d/rocket.png" && f.b64));
});

test("a template sales page is swapped for the page its Home link opens; a normal home page is kept", async () => {
  const { realHomeUrl } = await import("../src/lib/botwall");
  const page = (html: string) => (async () => new Response(html, { status: 200 })) as unknown as typeof fetch;
  const sales = `<a href="/home"><img src="l.svg"></a><a href="/home">Home</a><h1>Architecture X Webflow Template</h1><a href="https://webflow.com/x">Buy template</a><a href="#pages">Explore pages</a>`;
  assert.equal(await realHomeUrl("https://demo.webflow.io/", page(sales)), "https://demo.webflow.io/home");
  assert.equal(await realHomeUrl("https://studio.example/", page(`<a href="/">Home</a><h1>We design calm homes</h1>`)), "https://studio.example/");
  assert.equal(await realHomeUrl("https://demo.webflow.io/", page(`<a href="https://other.site/home">Home</a> Buy template`)), "https://demo.webflow.io/", "never another site");
});

test("a studio's reference sections get studio names, never product screens", async () => {
  const { mirrorSections } = await import("../src/lib/teamplan");
  const base = (JSON.parse(readFileSync("tests/fixtures/sola-blueprint.json", "utf8")) as { sections?: unknown[] } & unknown[]);
  const one = ((base as { sections?: unknown[] }).sections ?? base)[1] as Record<string, unknown>;
  const sec = (heading: string, media: string[]) => ({ ...one, eyebrow: "/ 01", heading: { ...(one.heading as object), text: heading }, groups: [], media }) as never;
  const m = mirrorSections({ sections: [sec("We are a fine architecture firm", ["picture 1400x700"]), sec("About our firm", ["picture 700x600"]), sec("Our portfolio", ["picture 700x410", "picture 700x410"]), sec("A quiet room", ["picture 1100x660"]), sec("Get in touch today to get a free project quote.", []), sec("What our clients say", ["picture 900x570"])] }, { screens: false });
  assert.deepEqual(m.map((x) => x.text.split(":")[0]), ["Hero", "About", "Projects", "Picture beside text", "Call to action", "Testimonials"]);
  assert.ok(!m.some((x) => x.kind === "dashboard"));
});

test("the reference's side lines and inner column lines are drawn by code in a team build (no style.css)", async () => {
  const { addMissingRails } = await import("../src/lib/rails");
  const { frameLines } = await import("../src/lib/refframe");
  const facts = frameLines({ rails: { left: 89, right: 1351, width: 1, color: "#e6e6e6", tall: 9000, inner: [0.331, 0.669] } } as never).join("\n");
  assert.match(facts, /inner columns: rails 0\.331,0\.669/);
  assert.match(facts, /DRAWN BY CODE/);
  const files = [{ path: "css/tokens.css", content: ":root{}" }, { path: "css/base.css", content: ".wrap{max-width:1200px;border-inline:1px solid #ddd}" }];
  const r = addMissingRails(files as never, facts);
  assert.equal(r.added, true);
  const base = r.files.find((f) => f.path === "css/base.css")!.content;
  assert.match(base, /html::after\{[^}]*border-inline:1px solid/);
  assert.match(base, /33\.10% 0\/1px 100%/);
  assert.match(base, /66\.90% 0\/1px 100%/);
  assert.doesNotMatch(base, /\.wrap\{[^}]*border-inline/);   // the agents' broken per-section lines give way
  assert.equal(addMissingRails(r.files, facts).added, false);   // safe to run twice
});

test("code-drawn column lines never mix with lines an agent drew on body::before", async () => {
  const { addMissingRails } = await import("../src/lib/rails");
  const { frameLines } = await import("../src/lib/refframe");
  const facts = frameLines({ rails: { left: 89, right: 1351, width: 1, color: "#e6e6e6", tall: 9000, inner: [0.33, 0.67] } } as never).join("\n");
  const agent = "body::before,body::after{content:\"\";position:absolute;top:0;bottom:0;width:1px;background:rgb(128 128 128 / .28)}";
  const r = addMissingRails([{ path: "css/base.css", content: agent }] as never, facts);
  const css = r.files[0].content;
  assert.equal(r.added, true);
  assert.doesNotMatch(css.slice(agent.length), /body::/);   // nothing added to the agent's pseudo-elements
  assert.match(css, /html::after\{[^}]*background:linear-gradient/);   // only the inner lines are added
  assert.doesNotMatch(css.slice(agent.length), /border-inline/);   // the outer pair is the agent's
});

test("a split ground under a picture that crosses it reaches the slot agent", async () => {
  const { blueprintLine } = await import("../src/lib/teamplan");
  const bp = JSON.parse(readFileSync(new URL("./fixtures/sola-blueprint.json", import.meta.url), "utf8"));
  const sec = { ...(bp.sections ?? bp)[0], edges: ["SPLIT GROUND: the lower 400px of this section is a full-width dark band (rgb(2, 2, 2)), and the big picture (1467x815) sits across the colour change. Build it: a band behind the content."] };
  assert.match(blueprintLine(sec), /SPLIT GROUND: the lower 400px.*Build it/);
});

test("a pinned scroll block reaches the agent as one scene or stack, with the kit attribute to use", async () => {
  const { blueprintLine } = await import("../src/lib/teamplan");
  const base = { i: 1, y: 0, h: 5970, tag: "div", cls: "", ground: "#fcfcfa", dark: false, gradient: false, layout: "1 column", groups: [], media: [], controls: [], motion: [], buttons: [] };
  assert.match(blueprintLine({ ...base, pin: { kind: "scene", stages: 7, stickyH: 900 } }), /PINNED SCENE[\s\S]*data-scene="7"/);
  assert.match(blueprintLine({ ...base, pin: { kind: "stack", stages: 5, stickyH: 900 } }), /PINNED STACK[\s\S]*data-stack/);
  assert.doesNotMatch(blueprintLine(base), /PINNED/);
});

test("variable and display font names load their plain Google family; heading tracking is set by code", async () => {
  const { googleFont, measuredTypeCss } = await import("../src/lib/teamplan");
  assert.equal(googleFont("Manrope Variable"), "Manrope");
  assert.equal(googleFont("Inter Display"), "Inter");
  assert.equal(googleFont("Playfair Display"), "Playfair Display");
  assert.match(measuredTypeCss(80, [], { tracking: "-3.2px", weight: "400" }), /h1,\.h1\{[^}]*letter-spacing:-0\.040em;font-weight:400\}/);
});

test("life check: a lively reference against a still build sends hover to components and movement to motion", async () => {
  const { compareLife } = await import("../src/lib/lifecheck");
  const kora = { hoverProbed: 16, hoverReacted: 9, hoverMoved: 9, idleMoving: 1, scrollLinked: 188, pointerFollow: 23, splitHeadings: 6 };
  const ours = { hoverProbed: 16, hoverReacted: 2, hoverMoved: 0, idleMoving: 0, scrollLinked: 33, pointerFollow: 0, splitHeadings: 0 };
  const g = compareLife(kora, ours);
  assert.deepEqual(g.map((x) => x.id), ["life-hover", "life-hover-move", "life-scroll", "life-pointer", "life-split"]);
  assert.equal(g.find((x) => x.id === "life-hover")!.owner, "components");
  assert.equal(g.find((x) => x.id === "life-scroll")!.owner, "motion");
  assert.deepEqual(compareLife(kora, kora), []);
  assert.deepEqual(compareLife(kora, null), []);
});

test("life by code: word-by-word headings and photo drift only where the reference has them", async () => {
  const { lifeByCode, lifeTraits } = await import("../src/lib/teamplan");
  const t = lifeTraits({ hoverProbed: 16, hoverReacted: 9, scrollLinked: 188, splitHeadings: 6 });
  assert.deepEqual(t, { split: true, hover: true, scroll: true, scrollHeavy: true, pointer: false });
  const html = '<h2 data-from="down" data-dist="10">Our work</h2><h2 data-letters>Keep</h2><figure class="c1-x media"><img src="a.jpg" alt=""></figure>';
  const out = lifeByCode(html, t);
  assert.match(out, /<h2 data-words>Our work<\/h2>/);
  assert.match(out, /<h2 data-letters>Keep<\/h2>/);
  assert.match(out, /<img data-parallax="0.08" src="a.jpg"/);
  assert.equal(lifeByCode(html, lifeTraits({ hoverProbed: 16, hoverReacted: 1, scrollLinked: 3, splitHeadings: 0 })), html);
});

test("a Services page is never compared with the reference's Terms of Service page", async () => {
  const { matchInnerPages } = await import("../src/lib/refinner");
  const m = matchInnerPages([{ file: "services.html", name: "Services" }, { file: "about.html", name: "About" }], ["https://ref.example/terms-of-service", "https://ref.example/about"]);
  assert.deepEqual(m.map((x) => x.file), ["about.html"]);
});

test("the badge-hiding script used on reference screenshots parses", async () => {
  const { BADGES } = await import("../src/lib/visualcheck");
  assert.doesNotThrow(() => new Function(BADGES));
});

test("repairs answered with small edits are laid over the full files", async () => {
  const { withEdits, parseFiles } = await import("../src/lib/aisite");
  const css = ".a{color:red}\n" + ".b{margin:0}\n".repeat(2000) + ".z{padding:0}";
  const answer = "=== EDIT: css/base.css ===\n<<<<<<< FIND\n.a{color:red}\n=======\n.a{color:blue}\n>>>>>>> REPLACE\n=== END EDIT ===\n=== EDIT: missing.css ===\n<<<<<<< FIND\nx\n=======\ny\n>>>>>>> REPLACE\n=== END EDIT ===";
  const out = parseFiles(withEdits(answer, { "css/base.css": css }));
  assert.equal(out.length, 1);
  assert.ok(out[0].content.startsWith(".a{color:blue}"));
  assert.ok(out[0].content.endsWith(".z{padding:0}"), "the tail the agent never saw stays");
  // a file sent whole wins over edits to it
  const whole = parseFiles(withEdits("=== FILE: css/base.css ===\n.new{}\n=== END FILE ===\n" + answer, { "css/base.css": css }));
  assert.equal(whole.length, 1); assert.equal(whole[0].content, ".new{}");
});

test("queue-mode calls are priced as the paid model would charge", async () => {
  const { estimateUsage, priceOf } = await import("../src/lib/ai");
  const u = estimateUsage("s".repeat(4000), [{ role: "user", content: "c".repeat(40_000), images: [{ type: "image/jpeg", b64: "" }] }], "o".repeat(32_000));
  assert.equal(u.input, 11_000 + 700); assert.equal(u.output, 8000);
  const usd = priceOf("queue~claude-sonnet-5-5", u)!;
  assert.ok(usd > 0.1 && usd < 0.11, String(usd));
});

test("life by code: scroll-linked cards and entrances, never in the hero or a pinned scene", async () => {
  const { cardLife, lifeTraits } = await import("../src/lib/teamplan");
  const html = `<section class="sec p-index-hero"><article class="b-card">h</article></section>
<section class="sec"><div class="sec-head"><h2>t</h2></div><p class="lede" data-from="left" data-dist="10">l</p>
<div data-stack><article class="c1-svc">s</article></div><ul><li class="c1-row">r</li></ul><figure class="x media"><img src="a.jpg"></figure></section>`;
  const o = cardLife(html, { scroll: true, scrollHeavy: true, pointer: true });
  assert.match(o, /<article class="b-card">/);                        // hero untouched
  assert.match(o, /<article class="c1-svc">/);                        // pinned pile untouched
  assert.match(o, /<p class="lede" data-scrub="x -30 0; opacity \.15 1">/);
  assert.match(o, /<div data-scrub="y 36 0; opacity \.3 1" class="sec-head">/);
  assert.match(o, /<li data-scrub="y 36 0[^"]*" class="c1-row">/);
  assert.match(o, /<figure data-scrub="scale \.94 1; opacity \.55 1" data-tilt data-tilt-max="5" class="x media">/);
  assert.deepEqual(lifeTraits({ hoverProbed: 16, hoverReacted: 9, scrollLinked: 188, splitHeadings: 6, pointerFollow: 20 }), { split: true, hover: true, scroll: true, scrollHeavy: true, pointer: true });
});

test("a dark reference gets a dark page ground, readable accent text and default contract styles", async () => {
  const { designTokens, CONTRACT_CSS } = await import("../src/lib/teamplan");
  const sec = (ground: "dark" | "light", bg: string) => ({ index: 0, kind: "section", ground, bg, heightPx: 800, cols: 1, images: 0 });
  const b = { page: { heightPx: 9000, sections: 5, darkSections: 5, panels: 0, stickyHeader: true }, fonts: {}, sections: [sec("dark", "#020202"), sec("dark", "#020202"), sec("dark", "#020202"), sec("dark", "#020202"), sec("dark", "#020202")], banner: { type: "photo", ground: "dark", heightPx: 880, why: "" }, motion: {}, cards: null } as never;
  const t = designTokens(b, "#2563eb");
  assert.match(t.css, /--ground:#020202/);
  assert.match(t.css, /--ink:#f5f5f2/);
  const at = /--accent-text:(#[0-9a-f]{6})/.exec(t.css)?.[1];
  assert.ok(at && at !== "#2563eb", "accent text is lightened on black");
  assert.match(CONTRACT_CSS, /:where\(\.sec--dark\)\{background:var\(--dark\)/);
});
