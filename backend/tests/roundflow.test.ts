import test from "node:test";
import assert from "node:assert/strict";
import { roundBuild } from "../src/lib/roundbuild";
import type { PageCam } from "../src/lib/claudebuild";

// A whole round build against a fake AI (no real request, no cost): the design, the pages written at the same time, the review of every page, and an extra
// fix round only for a check that still fails.
test("the round build designs, writes every page, reviews each one and fixes only what still fails", async () => {
  const env = { ...process.env };
  process.env.ANTHROPIC_API_KEY = "test"; process.env.AI_BATCH = "0"; delete process.env.GEMINI_API_KEY; delete process.env.OPENAI_COMPAT_API_KEY; delete process.env.AI_PROVIDER;
  const seen: string[] = []; const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (!String(url).includes("api.anthropic.com/v1/messages")) return realFetch(url, init);
    const body = JSON.parse(String(init!.body)) as { messages: { content: unknown }[] };
    const last = JSON.stringify(body.messages[body.messages.length - 1].content);
    let text = "NO CHANGES";
    if (last.includes("ROUND 1: DESIGN")) { seen.push("design"); text = `=== PLAN ===\n{"kit":["reveal"],"libraries":[],"photos":[],"pages":[{"file":"index.html"},{"file":"about.html"}]}\n=== END PLAN ===\n=== FILE: shell.html ===\n<!doctype html><html lang="en"><head><title>{{TITLE}}</title><meta name="description" content="{{DESCRIPTION}}">{{KIT_HEAD}}<link rel="stylesheet" href="css/style.css">{{PAGE_CSS}}</head><body><header><nav><a href="index.html">Home</a><a href="about.html">About</a></nav></header>{{MAIN}}<footer>Footer</footer>{{KIT_BODY}}<script src="js/script.js"></script></body></html>\n=== END FILE ===\n=== FILE: css/style.css ===\nbody{margin:0}\n=== END FILE ===\n=== FILE: js/script.js ===\nconsole.log(1)\n=== END FILE ===`; }
    else if (last.includes("ROUND 2: WRITE THE PAGE index.html")) { seen.push("page:index"); text = `TITLE: Home\nDESCRIPTION: Home page\n<main><h1>Welcome</h1></main>`; }
    else if (last.includes("ROUND 2: WRITE THE PAGE about.html")) { seen.push("page:about"); text = `TITLE: About\nDESCRIPTION: About page\n<main><h1>About</h1><p>BROKEN</p></main>\n=== FILE: css/page-about.css ===\n.a{}\n=== END FILE ===`; }
    else if (last.includes("REVIEW AND FIX THE PAGE about.html")) { seen.push("fix:about"); text = `=== EDIT: main.html ===\n<<<<<<< FIND\n<p>BROKEN</p>\n=======\n<p>Fixed</p>\n>>>>>>> REPLACE\n=== END EDIT ===`; }
    else if (last.includes("REVIEW AND FIX THE PAGE index.html")) seen.push("fix:index");
    else if (last.includes("Reply with the single word OK")) { seen.push("warm"); text = "OK"; }
    return new Response(JSON.stringify({ content: [{ type: "text", text }], stop_reason: "end_turn", usage: { input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 1000, cache_creation_input_tokens: 10 } }), { status: 200 });
  }) as typeof fetch;
  try {
    const cam = { look: async () => ({ text: "seen", images: [] }), close: async () => {} } as unknown as PageCam;
    const r = await roundBuild({
      system: "rules", task: "build it", refImages: [], refLabels: [], partners: new Map(), files: [], cam, credits: [], onStep: () => {},
      plan: { pages: [{ title: "Home", file: "index.html", sections: [], purpose: "home" }, { title: "About", file: "about.html", sections: [], purpose: "about" }], refNav: [] },
      checks: (fs) => (fs.find((f) => f.path === "about.html")?.content.includes("BROKEN") ? [{ status: "fail", label: "about.html", detail: "broken text" }] : []),
      browserChecks: async () => [],
    });
    assert.equal(r.error, undefined);
    assert.deepEqual(seen.filter((s) => s !== "warm").slice(0, 3).sort(), ["design", "page:about", "page:index"]); assert.equal(seen[1], "warm", "the warm-up comes right before the pages");
    assert.ok(seen.includes("fix:index") && seen.includes("fix:about"), "every page is reviewed once");
    assert.equal(seen.filter((s) => s.startsWith("fix:")).length, 2, "no extra round once every check passes");
    assert.ok(r.notes.some((n) => /Every check passes/.test(n)));
    const about = r.files.find((f) => f.path === "about.html")!.content;
    assert.match(about, /<p>Fixed<\/p>/); assert.match(about, /<footer>Footer<\/footer>/); assert.match(about, /css\/page-about\.css/); assert.match(about, /js\/kit\.js/);
    assert.ok(r.files.some((f) => f.path === "js/kit.js")); assert.ok(!r.files.some((f) => f.path === "shell.html"));
    assert.ok(seen.includes("warm"), "the shared design is put in the cache before the pages"); assert.equal(seen.filter((s) => s === "warm").length, 1, "one warm-up while the design is unchanged");
    assert.equal(r.requests, 6); assert.equal(r.usage.calls, 6); assert.equal(r.usage.cacheWrite, 60);
  } finally { globalThis.fetch = realFetch; process.env = env; }
});
