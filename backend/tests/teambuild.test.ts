import { test } from "node:test";
import assert from "node:assert/strict";
import { teamBuild, readPatches, OWNS } from "../src/lib/teambuild";
import { planSlots, slotKindOf, designTokens, componentBatches } from "../src/lib/teamplan";
import { designBrief } from "../src/lib/designbrief";
import type { askAI } from "../src/lib/ai";

const brief = { name: "Harbor & Vale", kind: "business", color: "#1f6f5c", pages: ["Home", "About"], services: "Design, Build", language: "en", phone: "+44 20 7946 0000", email: "hello@harborvale.test" } as never;
const ref = { slug: "sola", name: "Sola", url: "https://sola.framer.media/" } as never;
const file = (p: string, c: string) => `=== FILE: ${p} ===\n${c}\n=== END FILE ===`;

test("sections become slots by their role; every page opens with a banner slot", () => {
  assert.equal(slotKindOf("Pricing: three plans side by side"), "pricing");
  assert.equal(slotKindOf("Questions: answered from the brief"), "faq");
  assert.equal(slotKindOf("Story: how we began"), undefined);
  const p = planSlots([{ file: "index.html", name: "Home", sections: ["Hero: name and promise", "Services: cards", "Story: text"] }, { file: "about.html", name: "About", sections: ["Our story"] }]);
  assert.deepEqual(p[0].sections.map((s) => s.slot?.key ?? "-"), ["index-banner", "index-1", "-"]);
  assert.deepEqual(p[1].sections.map((s) => s.slot?.key ?? "-"), ["about-banner", "-"], "a page without a hero gets a page head first");
  assert.equal(componentBatches(p).flat().length, 1);
});

test("tokens take the reference's type and card look with the client's colour as the accent", () => {
  const db = designBrief({ styled: 0, anim: 0, trans: 0, pictures: 0, videos: 0, families: [], height: 900, sticky: 0, fixed: 0, canvases: [], blocks: [{ y: 0, h: 700, bg: "#fffefa", dark: false, headings: 1, buttons: 1, images: 0, svgs: 0, canvases: 0, videos: 0, cols: 1, sticky: 0 }], h1: { size: "48px", weight: "400", tracking: "-0.96px", family: "Hedvig Letters Serif" }, body: { size: "14px", family: "Inter" } },
    "CARD STYLE MEASURED ON THE REFERENCE (13 cards in 5 group(s); x): radius 16px; border none; shadow none; padding 0px; ground same; picture cards; width about 652px; card title 32px; on hover: no change.", { stops: 1, total: 1, byKind: { fade: { n: 5, dist: 0, ms: 1200 } } });
  const t = designTokens(db, "#1F6F5C");
  assert.match(t.css, /--accent:#1f6f5c;/); assert.match(t.css, /--ground:#fffefa;/); assert.match(t.css, /--radius:16px;/); assert.match(t.css, /--motion-ms:1200ms;/);
  assert.match(t.css, /--font-head:"Hedvig Letters Serif", Georgia/); assert.match(t.css, /--body:15px;/, "never below 15px body text");
  assert.equal(t.fontsHref, "https://fonts.googleapis.com/css2?family=Hedvig+Letters+Serif&family=Inter:wght@300..700&display=swap");
});

test("motion patches are read safely and agents may only write their own files", () => {
  assert.deepEqual(readPatches('ok {"patches":[{"page":"*","selector":".card","attrs":{"data-reveal":"rise","x":5}},{"selector":3}]}'), [{ selector: ".card", attrs: { "data-reveal": "rise" }, max: 60 }]);
  assert.deepEqual(readPatches("not json"), []);
  assert.equal(OWNS.layout("about.html", { page: "about.html" }), true); assert.equal(OWNS.layout("index.html", { page: "about.html" }), false);
  assert.equal(OWNS.banner("slots/index-banner.html", {}), true); assert.equal(OWNS.banner("slots/index-2.html", {}), false);
  assert.equal(OWNS.shell("css/tokens.css", {}), false);
});

test("the team build runs its agents at the same time, merges by code, routes problems to owners and repairs them", async () => {
  let active = 0, peak = 0; const seen: string[] = []; let componentRepairs = 0;
  const ask: typeof askAI = async (opts) => {
    active++; peak = Math.max(peak, active); await new Promise((r) => setTimeout(r, 15));
    try {
      const msg = opts.messages[0].content; const who = /^AGENT: (.+)$/m.exec(msg)?.[1] ?? "?"; seen.push(who);
      const reply = (text: string) => ({ text, truncated: false });
      if (who === "plan") return reply(JSON.stringify({ design: "Serif headings, picture cards, a soft glow hero.", libs: [], motion: ["reveal"], missing: [], pages: [
        { file: "index.html", name: "Home", title: "Harbor & Vale | Design and build", description: "Design and build studio.", purpose: "home", sections: ["Hero: name and promise", "Services: two picture cards", "Story: who we are", "FAQ: questions from the brief"] },
        { file: "about.html", name: "About", title: "About | Harbor & Vale", description: "About the studio.", purpose: "about", sections: ["Page head: about", "Story: our approach"] }] }));
      if (who === "shell") return reply([file("css/base.css", ".wrap{max-width:var(--wrap);margin:0 auto;padding:0 var(--gutter)}" + ".sec{padding:var(--space-section) 0}".repeat(12)), file("js/main.js", "document.documentElement.classList.add('js');"), file("_head.html", '<meta name="viewport" content="width=device-width, initial-scale=1">\n<link rel="stylesheet" href="css/style.css">'), file("_header.html", '<header class="site-header"><a href="index.html">Harbor &amp; Vale</a><nav><ul>{{NAV}}</ul></nav></header>'), file("_footer.html", '<footer><p>Harbor &amp; Vale</p><a href="tel:+442079460000">+44 20 7946 0000</a></footer>'), file("favicon.svg", '<svg xmlns="http://www.w3.org/2000/svg"/>'), file("css/tokens.css", ":root{--accent:red}")].join("\n"));
      if (who.startsWith("layout ")) {
        const page = who.slice(7); const slots = [...msg.matchAll(/write exactly: (<div data-slot="[^"]+" data-slot-id="([^"]+)"><\/div>)/g)];
        const keep = slots.filter((m) => !(page === "index.html" && m[2] === "index-3"));   // the home page writer forgets the FAQ slot
        return reply(file(page, keep.map((m, i) => i === 0 ? `<section class="sec">${m[1]}</section>` : `<section class="sec"><div class="wrap"><h2>Section ${i}</h2>${m[1]}</div></section>`).join("\n") + `\n<section class="sec"><div class="wrap"><h2>Our story</h2><p>Harbor &amp; Vale designs and builds homes.</p></div></section>`));
      }
      if (who === "banner") return reply([...msg.matchAll(/^- slots\/([\w-]+-banner)\.html/gm)].map((m) => file(`slots/${m[1]}.html`, `<div class="b-hero" data-glow><h1>Harbor &amp; Vale</h1><a class="btn btn--primary" href="about.html">About us</a></div>`)).concat(file("css/banner.css", ".b-hero{min-height:80vh}")).join("\n"));
      if (who.startsWith("components ")) { const keys = [...msg.matchAll(/^- slots\/([\w-]+)\.html/gm)].map((m) => m[1]); const css = /CSS FILE: (\S+)/.exec(msg)![1];
        return reply(keys.filter((k) => k !== "index-1").map((k) => file(`slots/${k}.html`, `<div class="c-grid"><article class="card">Sample <span class="sample-tag">Sample</span></article></div>`)).concat(file(css, ".c-grid{display:grid}"), file("slots/about-banner.html", "<p>not mine</p>")).join("\n")); }
      if (who === "motion") return reply('{"patches":[{"page":"*","selector":".card","attrs":{"data-reveal":"rise"}},{"page":"*","selector":"a","attrs":{"href":"https://evil.test"}}]}');
      if (who === "repair components") { componentRepairs++; return reply(file("slots/index-1.html", `<div class="c-grid"><article class="card">Design</article><article class="card">Build</article></div>`)); }
      return reply("nothing to change");
    } finally { active--; }
  };
  const steps: string[] = [];
  const r = await teamBuild(ref, brief, { onStep: (s) => steps.push(s), deps: { ask, system: "SYSTEM", libs: false, intel: async () => ({ facts: "" }), motion: async () => null, life: async () => null, pictures: async () => ({ files: [], assets: [], notes: [] }), check: async () => [] } });

  const home = r.files.find((f) => f.path === "index.html")!.content;
  const about = r.files.find((f) => f.path === "about.html")!.content;
  // C ran at the same time: shell, two page writers, the banner and the component batch overlapped
  assert.ok(peak >= 4, `agents overlapped (peak ${peak})`);
  assert.ok(seen.indexOf("plan") < seen.indexOf("shell") && seen.indexOf("motion") > seen.indexOf("banner"), "plan first, motion after the merge");
  // D: merged by code
  assert.match(home, /data-slot-id="index-banner"><div class="b-hero" data-glow><h1>Harbor &amp; Vale<\/h1>/);
  assert.match(about, /data-slot-id="about-banner"><div class="b-hero"/, "the components agent's write to a banner slot was refused");
  assert.match(home, /data-slot-id="index-3"><div class="c-grid">/, "the forgotten FAQ slot was put back by code and filled");
  assert.match(home, /<article class="card" data-reveal="rise">/); assert.doesNotMatch(home, /evil\.test/, "motion cannot set href");
  assert.match(home, /href="css\/tokens\.css">\n<link rel="stylesheet" href="css\/base\.css">\n<link rel="stylesheet" href="css\/banner\.css">\n<link rel="stylesheet" href="css\/components-1\.css">/);
  assert.doesNotMatch(home, /css\/style\.css/, "the shell's own stylesheet link is dropped"); assert.match(home, /<li><a href="about\.html">About<\/a><\/li>/);
  assert.match(r.files.find((f) => f.path === "css/tokens.css")!.content, /--accent:#1f6f5c/, "the shell could not overwrite the tokens");
  // E/F: the empty services slot went to the components owner, was repaired, and the round was kept
  assert.ok(componentRepairs >= 1);
  assert.match(home, /data-slot-id="index-1"><div class="c-grid"><article class="card" data-reveal="rise">Design/);
  assert.ok(r.notes.some((n) => /Repair round 1 kept/.test(n)), r.notes.join("\n"));
  assert.ok(r.notes.some((n) => /left out the slot|outside its own part/.test(n)) || r.notes.some((n) => /were not used/.test(n)));
  assert.ok(r.notes.some((n) => /^Agents: .*shell ok/.test(n)) && r.notes.some((n) => /^Build time/.test(n)));
  assert.ok(steps.some((s) => /agents writing at the same time/.test(s)) && steps.some((s) => /agents done/.test(s)));
  assert.deepEqual(r.plan.pages.map((p) => p.file), ["index.html", "about.html"]);
  if (process.env.SHOW_NOTES) console.log(steps.join("\n") + "\n---\n" + r.notes.join("\n"));
});

test("what the browser compares on the home page is repaired on the home page only", async () => {
  const asked: string[] = []; let checks = 0;
  const ask: typeof askAI = async (opts) => {
    const msg = opts.messages[0].content; const who = /^AGENT: (.+)$/m.exec(msg)?.[1] ?? "?"; asked.push(who);
    const reply = (text: string) => ({ text, truncated: false });
    if (who === "plan") return reply(JSON.stringify({ design: "x", libs: [], motion: [], missing: [], pages: [{ file: "index.html", name: "Home", title: "Harbor & Vale | Design and build", description: "Design and build studio.", purpose: "home", sections: ["Hero", "Story: who we are"] }, { file: "about.html", name: "About", title: "About | Harbor & Vale", description: "About.", purpose: "about", sections: ["Page head", "Story"] }] }));
    if (who.startsWith("layout ")) { const page = who.slice(7); const slot = /write exactly: (<div[^>]+><\/div>)/.exec(msg)![1]; return reply(file(page, `<section class="sec">${slot}</section>\n<section class="sec"><div class="wrap"><h2>Story</h2><p>Harbor &amp; Vale.</p></div></section>`)); }
    if (who === "banner") return reply([...msg.matchAll(/^- slots\/([\w-]+-banner)\.html/gm)].map((m) => file(`slots/${m[1]}.html`, "<div class=\"b-hero\"><h1>Harbor &amp; Vale</h1></div>")).join("\n"));
    if (who === "shell") return reply([file("css/base.css", ".wrap{max-width:var(--wrap)}" + ".sec{padding:var(--space-section) 0}".repeat(12)), file("_header.html", '<header class="site-header"><nav><ul>{{NAV}}</ul></nav></header>'), file("_footer.html", "<footer><p>Harbor &amp; Vale</p></footer>")].join("\n"));
    if (who === "motion") return reply('{"patches":[]}');
    return reply("nothing to change");
  };
  const r = await teamBuild(ref, brief, { deps: { ask, system: "S", libs: false, intel: async () => ({ facts: "" }), motion: async () => null, life: async () => null, pictures: async () => ({ files: [], assets: [], notes: [] }),
    check: async () => (checks++ ? [] : [{ id: "section-2-pictures", severity: "high", what: "Section 2 has no picture", fix: "Add one." }]) } });
  assert.ok(asked.includes("repair layout index.html"), asked.join(", "));
  assert.ok(!asked.includes("repair layout about.html"), "the About page is not asked to fix a home-page finding");
  assert.ok(r.files.some((f) => f.path === "about.html"));
});
