import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chooseBlock, renderBlock, blockSection, cardVars, surfaceOf, BLOCKS_CSS, type Block, type BlockKind } from "../src/lib/blocks";
import { planBlocks, wordsPrompt, readWords, blocksHtml, photoNeeds } from "../src/lib/blockwords";
import type { BpSection } from "../src/lib/refblueprint";

const bp = (n: string) => JSON.parse(readFileSync(`tests/fixtures/${n}-blueprint.json`, "utf8")) as { sections: BpSection[] };
const balanced = (html: string) => { const st: string[] = []; for (const m of html.matchAll(/<(\/?)([a-z0-9]+)[^>]*?(\/?)>/gi)) { const t = m[2].toLowerCase(); if (/^(img|br|hr|input|meta|link|source)$/.test(t) || m[3]) continue; if (m[1]) { if (st.pop() !== t) return false; } else st.push(t); } return st.length === 0; };

test("blocks are chosen by code from the measured reference sections", () => {
  const gym = planBlocks(bp("progym").sections).map((b) => b.params.kind);
  assert.deepEqual(gym, ["hero", "split", "cards", "rows", "band", "cards", "pricing", "quotes", "cards", "form"]);
  const kora = planBlocks(bp("kora").sections).map((b) => b.params.kind);
  assert.equal(kora[0], "hero"); assert.equal(kora[1], "stack"); assert.equal(kora[6], "pricing"); assert.equal(kora[7], "form");
});

test("cards copy the reference's measured card look, in the client's theme", () => {
  const kora = planBlocks(bp("kora").sections)[1].params;
  assert.equal(kora.look?.radius, 40); assert.equal(kora.look?.pad, 60);
  const v = cardVars(kora.look, kora.ground);
  assert.equal(v["--c-radius"], "40px"); assert.equal(v["--c-pad"], "60px"); assert.equal(v["--c-title"], "30px"); assert.equal(v["--c-btn-radius"], "40px");
  assert.equal(v["--c-bg"], "var(--surface)"); // a cream surface on a light page is the theme's surface tone, never the reference's colour
  assert.equal(surfaceOf("none"), "transparent");
  assert.match(surfaceOf("#2f6b3a", "#ffffff") ?? "", /var\(--accent\)/);
  const gymCards = planBlocks(bp("progym").sections)[5].params;
  assert.equal(gymCards.photo, true); assert.equal(gymCards.carousel, true); assert.equal(gymCards.look?.pic?.ratio, 0.73);
});

test("every block renders balanced, placeholder-free markup with the measured variables", () => {
  const kinds: BlockKind[] = ["hero", "split", "cards", "stack", "rows", "band", "steps", "pricing", "quotes", "faq", "cta", "form", "strip", "stats", "logos"];
  for (const kind of kinds) {
    const b: Block = { key: "k", params: { kind, dark: false, align: "left", cols: 3, count: 3, photo: true, look: { radius: 24, bg: "#f4f4f4", border: "none", shadow: 0, pad: 32, align: "left", title: { px: 26, weight: 600, font: "X", upper: false, color: "#111" } } },
      content: { eyebrow: "E", heading: "Strong <coaching>", accent: "coaching", lede: "L", items: [{ title: "A", text: "a", points: ["x"] }, { title: "B" }, { title: "C" }], actions: [{ label: "Go", href: "contact.html" }] },
      photos: [{ src: "images/a.jpg", alt: "A" }, { src: "images/b.jpg", alt: "B" }, { src: "images/c.jpg", alt: "C" }] };
    const html = blockSection(b);
    assert.ok(balanced(html), `${kind} markup is balanced`);
    assert.ok(!/\[|\bundefined\b|NaN/.test(html), `${kind} has no placeholders`);
    assert.ok(!html.includes("<coaching>"), `${kind} escapes text`);
  }
  assert.match(renderBlock({ key: "c", params: { kind: "cards", dark: false, align: "left", cols: 3, count: 2, look: { radius: 24, bg: "none", border: "none", shadow: 0, pad: 0, align: "left" } }, content: { heading: "H", items: [{ title: "A" }, { title: "B" }] }, photos: [] }), /--c-radius:24px/);
  assert.match(BLOCKS_CSS, /var\(--c-radius/);
});

test("one words call fills the site; bad answers fall back to true content", () => {
  const blocks = planBlocks(bp("progym").sections);
  const { user } = wordsPrompt(blocks, "Ironside Gym: strength training.");
  assert.equal(user.match(/^index-\d+ —/gm)?.length, 10);
  const words = readWords('{"index-1":{"heading":"Get [stronger] now","items":[{"title":"Strength"}]},"index-8":{"items":[{"title":"Join 500+ members"}]}}', blocks, { name: "Ironside Gym", services: ["Strength training", "Coaching"] });
  assert.equal(words["index-1"].heading, "Get now"); // the bracketed placeholder is removed
  assert.equal(words["index-3"].items?.[0].title, "Strength training"); // steps the AI skipped: the client's own services
  assert.equal(words["index-8"].items?.length, 0); // an invented-looking figure is dropped
  const html = blocksHtml(blocks, words, (b) => Array.from({ length: photoNeeds(b) }, (_, i) => ({ src: `images/${b.key}-${i}.jpg`, alt: "x" })));
  assert.ok(!html.includes('data-block="index-8"'), "a reviews block with nothing honest to say is left out");
  assert.ok(html.includes('data-block="index-1"'));
});

test("the gym fixture's hero uses the measured kind of picture", () => {
  const p = chooseBlock(bp("progym").sections[0], 0);
  assert.equal(p.kind, "hero"); assert.equal(p.hero, "split"); assert.equal(p.count, 4);
});

test("BUILD_FLOW=blocks: the team build makes the home page from blocks and one words call, no page or component agents", async () => {
  const { teamBuild } = await import("../src/lib/teambuild");
  const bpG = bp("progym");
  const asked: string[] = []; const file = (p: string, c: string) => `=== FILE: ${p} ===\n${c}\n=== END FILE ===`;
  const ask = (async (opts: { messages: { content: string }[] }) => {
    const msg = opts.messages[0].content; const who = /^AGENT: (.+)$/m.exec(msg)?.[1] ?? "?"; asked.push(who);
    const reply = (text: string) => ({ text, truncated: false });
    if (who === "plan") return reply(JSON.stringify({ design: "Dark gym.", libs: [], motion: [], missing: [], pages: [{ file: "index.html", name: "Home", title: "Ironside Gym", description: "Strength gym.", purpose: "home", sections: ["Hero"] }] }));
    if (who === "shell") return reply([file("css/base.css", ".wrap{max-width:var(--wrap);margin:0 auto}" + ".sec{padding:var(--space-section) 0}".repeat(12)), file("js/main.js", "document.documentElement.classList.add('js');"), file("_head.html", '<meta name="viewport" content="width=device-width, initial-scale=1">'), file("_header.html", '<header class="site-header"><a href="index.html">Ironside</a><nav><ul>{{NAV}}</ul></nav></header>'), file("_footer.html", '<footer><p>Ironside Gym</p></footer>')].join("\n"));
    if (who === "words") return reply(JSON.stringify({ "index-banner": { heading: "Get stronger with real coaching", accent: "real coaching", lede: "Coached strength training.", actions: [{ label: "Book a free intro", href: "contact.html" }] }, "index-6": { heading: "Pick the way you train", items: [{ title: "Strength floor", text: "Racks and platforms." }, { title: "One-to-one", text: "Your own coach." }] } }));
    return reply("nothing to change");
  }) as never;
  const prev = process.env.BUILD_FLOW; process.env.BUILD_FLOW = "blocks";
  try {
    const r = await teamBuild({ slug: "progym", name: "Progym", url: "https://progym.framer.website/" } as never, { name: "Ironside Gym", kind: "gym", color: "#c8f169", pages: ["Home"], services: "Strength training, Personal coaching, Group classes", language: "en" } as never,
      { deps: { ask, system: "S", libs: false, intel: async () => ({ facts: "" }), motion: async () => null, life: async () => null, pictures: async () => ({ files: [], assets: [{ path: "images/gym-1.jpg", about: "gym" }], notes: [] }), reference: async () => ({ bp: bpG, menu: [] }), check: async () => [], shots: async () => [] } as never });
    const home = r.files.find((f) => f.path === "index.html")!.content;
    assert.ok(asked.includes("words"), asked.join(", "));
    assert.ok(!asked.some((a) => /^(layout|components|banner)\b/.test(a)), `no page, banner or component agents: ${asked.join(", ")}`);
    assert.match(home, /data-slot-id="index-banner"><div class="k-hero k-hero--split"/);
    assert.match(home, /<h1[^>]*class="k-hero__h"[^>]*>Get stronger with <span class="k-acc">real coaching<\/span><\/h1>/);
    assert.doesNotMatch(home, /class="k-quotes"><\/div>/, "an empty reviews block became service cards");
    assert.match(home, /data-block="index-6"/); assert.match(home, /k-cards--row/); assert.match(home, /--c-pic-ratio:0\.73/, "the reference's measured card shape");
    assert.match(home, /k-cards[\s\S]*Strength training/, "cards the words skipped show the client's own services");
    assert.ok(r.files.some((f) => f.path === "css/blocks.css") && /css\/blocks\.css/.test(home));
    assert.ok(r.notes.some((n) => /Code-first pages: 9 sections on 1 page\(s\); home page: 9 sections/.test(n)), r.notes.join("\n"));
  } finally { if (prev === undefined) delete process.env.BUILD_FLOW; else process.env.BUILD_FLOW = prev; }
});

test("gaps of 15 Dec: the reference footer is no section, the hero keeps its angled ribbon, inner pages share the home look, no soldiers for a gym", async () => {
  const { mirrorSections, isFooterSection } = await import("../src/lib/teamplan");
  const { innerBlocks, innerKind } = await import("../src/lib/blockwords");
  const { OFF_TRADE } = await import("../src/lib/stockphotos");
  const g = bp("progym");
  assert.equal(mirrorSections(g).length, g.sections.length - 1, "Progym's footer (a plain div with a one-field form) is left to the shell");
  assert.ok(isFooterSection(g.sections.at(-1)!, g.sections.length - 1, g.sections.length));
  assert.ok(!isFooterSection(g.sections[3], 3, g.sections.length));
  const home = planBlocks(g.sections.slice(0, -1));
  assert.equal(home[0].params.ribbon, true);
  const hero = renderBlock({ key: "h", params: home[0].params, content: { heading: "Get stronger", items: [{ title: "Strength" }, { title: "Coaching" }] }, photos: [{ src: "images/a.jpg", alt: "a" }] });
  assert.match(hero, /class="k-ribbon" aria-hidden="true"><div class="k-strip__track" data-marquee><span>Strength<\/span>/);
  const about = innerBlocks({ stem: "about", sections: [{ index: 0, text: "Page head: About" }, { index: 1, text: "Our coaches and trainers" }, { index: 2, text: "Membership prices" }, { index: 3, text: "Contact us to book" }] }, home, { dark: true, headPx: 128 });
  assert.deepEqual(about.map((b) => b.params.kind), ["hero", "cards", "pricing", "form"]);
  assert.equal(about[0].key, "about-banner"); assert.equal(about[0].params.align, "center"); assert.equal(about[0].params.headPx, 102);
  assert.equal(about[1].params.look, home.find((b) => b.params.kind === "cards")!.params.look, "an inner card section uses the card look measured on the home page");
  assert.equal(innerKind("Our story: how the gym began"), "split"); assert.equal(innerKind("Frequently asked questions"), "faq");
  assert.ok(OFF_TRADE.test("U.S. Army soldiers during a fitness test") && !OFF_TRADE.test("Woman workout in a gym"));
});
