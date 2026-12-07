import { test } from "node:test";
import assert from "node:assert/strict";
import { SECTION_LIBRARY } from "../src/lib/sections";
import { formSecrets, hasFillableField, MAILTO_NOTE, unreachableEndpoint, wireForms } from "../src/lib/forminbox";
import { isSearchForm } from "../src/lib/contactbind";
import { embedSrc } from "../src/lib/elements";
import { siteTypeOf } from "../src/lib/prompts";
import { isLiveNow } from "../src/lib/public";
import { GitError, gitProblem } from "../src/lib/github";
import { formMessageEmail, sendEmail, validEmail } from "../src/lib/email";

/* Fixes from the product audit (docs/audit/functionality/ELANSTER_COMPLETE_PRODUCT_AUDIT.md). Each test names its issue ID. */

const EP = "https://cms.example.com/api/v1/forms/KEY";

test("FRM-04/05: every library form that is not a search box reaches the inbox with named fields", () => {
  const bad: string[] = []; const seen = new Set<string>();
  for (const t of SECTION_LIBRARY) for (const v of t.variants) {
    const base = v.id.replace(/-(dark|tint|d|t)$/, "");
    if (seen.has(base) || !/<form\b/i.test(v.html)) continue; seen.add(base);
    const out = wireForms([{ path: "index.html", content: v.html }], EP).files[0].content;
    for (const m of out.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/gi)) {
      if (isSearchForm(m[0]) || /action="services\.html"/.test(m[0])) continue;   // wd7: a search box (COM-06, still open)
      const named = [...m[1].matchAll(/<(input|textarea|select)\b[^>]*>/gi)].filter((f) => /\bname=/.test(f[0]) && !/name="_/.test(f[0]) && !/type="(submit|hidden)"/.test(f[0])).length;
      if (!m[0].includes(EP)) bad.push(`${base}: not wired`); else if (!named) bad.push(`${base}: no named fields`);
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(seen.size >= 15, "the library still has its forms");
});

test("FRM-21: a form with only a button (a shop's Cart) is not turned into a message form", () => {
  assert.equal(hasFillableField(`<button type="submit">Cart</button>`), false);
  assert.equal(hasFillableField(`<input type="hidden" name="x"><input type="submit">`), false);
  assert.equal(hasFillableField(`<input name="email">`), true);
  assert.equal(hasFillableField(`<select name="guests"></select>`), true);
  const r = wireForms([{ path: "index.html", content: `<form class="d-flex"><button class="btn" type="submit">Cart</button></form>` }], EP);
  assert.equal(r.wired, 0);
});

test("FRM-13: the 'opens your email app' note is replaced once the form posts to the inbox", () => {
  const html = `<form action="mailto:a@b.co" method="post"><input name="email"><button>Send</button><p>${MAILTO_NOTE}</p></form>`;
  const out = wireForms([{ path: "contact.html", content: html }], EP).files[0].content;
  assert.ok(!out.includes(MAILTO_NOTE));
  assert.ok(out.includes("We will get back to you soon."));
  // a page whose forms are not wired keeps its text
  const other = `<form action="https://formspree.io/f/x" method="post"><input name="email"></form><p>${MAILTO_NOTE}</p>`;
  assert.ok(wireForms([{ path: "a.html", content: other }], EP).files[0].content.includes(MAILTO_NOTE));
});

test("FRM-16: search boxes are recognised and left alone", () => {
  assert.equal(isSearchForm(`<form role="search"><input name="x"></form>`), true);
  assert.equal(isSearchForm(`<form><input type="search" name="x"></form>`), true);
  assert.equal(isSearchForm(`<form action="/results"><input name="q"></form>`), true);
  assert.equal(isSearchForm(`<form method="post"><input name="q"></form>`), false);
  assert.equal(isSearchForm(`<form><input name="email"><textarea name="message"></textarea></form>`), false);
});

test("FRM-03: a local or private form address is flagged before publishing", () => {
  for (const u of ["http://localhost:3001/api/v1/forms/k", "https://127.0.0.1/x", "https://192.168.1.4/x", "https://10.0.0.2/x", "https://172.20.1.1/x", "https://cms.local/x", "http://cms.example.com/x", "https://backend/x"])
    assert.equal(unreachableEndpoint(u), true, u);
  assert.equal(unreachableEndpoint("https://elanster-cms-five.vercel.app/api/v1/forms/k"), false);
  assert.equal(unreachableEndpoint("https://172.32.0.1/x"), false);
});

test("FRM-15 / SEC-02: form keys survive a sign-in secret change, and production never uses a default secret", () => {
  const prev = { ...process.env };
  try {
    process.env.SESSION_SECRET = "a".repeat(40); delete process.env.FORM_SIGNING_SECRET;
    const env = { SESSION_SECRET: "a".repeat(40) };
    assert.deepEqual(formSecrets(env), ["a".repeat(40)]);
    assert.deepEqual(formSecrets({ FORM_SIGNING_SECRET: "f".repeat(20), SESSION_SECRET: "a".repeat(40) }), ["f".repeat(20), "a".repeat(40)]);
    assert.throws(() => formSecrets({ NODE_ENV: "production" }));
    assert.deepEqual(formSecrets({ NODE_ENV: "development" }), ["dev-secret-change-me"]);
  } finally { process.env = prev; }
});

test("FEED-01: YouTube playlists and channel addresses embed; @handles and other hosts do not", () => {
  assert.equal(embedSrc("https://www.youtube.com/playlist?list=PL590L5WQmH8fJ54F369BLDSqIwcs-TCfs"), "https://www.youtube-nocookie.com/embed/videoseries?list=PL590L5WQmH8fJ54F369BLDSqIwcs-TCfs");
  assert.equal(embedSrc("https://www.youtube.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw"), "https://www.youtube-nocookie.com/embed/videoseries?list=UU_x5XG1OV2P6uZZ5FSM9Ttw");
  assert.equal(embedSrc("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL590L5WQmH8fJ54F369BLDSqIwcs-TCfs"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ", "a video in a playlist stays that video");
  assert.equal(embedSrc("https://www.youtube.com/@somechannel"), null);
  assert.equal(embedSrc("https://www.youtube.com/playlist?list=<script>"), null);
  assert.equal(embedSrc("https://evil.example/playlist?list=PL590L5WQmH8fJ54F369BLDSqIwcs-TCfs"), null);
});

test("GEN-01: 'care' businesses are not all healthcare", () => {
  for (const k of ["pet care", "kids daycare", "car care detailing", "skincare shop"]) assert.notEqual(siteTypeOf(k).id, "healthcare", k);
  for (const k of ["dental clinic", "home care for seniors", "urgent care centre", "aged care home", "physiotherapy"]) assert.equal(siteTypeOf(k).id, "healthcare", k);
});

test("CMS-23: a scheduled article is live once its time has passed", () => {
  const now = new Date("2026-12-07T10:00:00Z");
  assert.equal(isLiveNow({ status: "PUBLISHED", scheduledAt: null }, now), true);
  assert.equal(isLiveNow({ status: "SCHEDULED", scheduledAt: new Date("2026-12-07T09:59:00Z") }, now), true);
  assert.equal(isLiveNow({ status: "SCHEDULED", scheduledAt: new Date("2026-12-07T10:01:00Z") }, now), false);
  assert.equal(isLiveNow({ status: "SCHEDULED", scheduledAt: null }, now), false);
  assert.equal(isLiveNow({ status: "DRAFT", scheduledAt: null }, now), false);
});

test("PUB-08: GitHub failures become plain instructions, never the raw reply", () => {
  assert.match(gitProblem(new GitError("Writing: Bad credentials", 401)).message, /renew/);
  assert.equal(gitProblem(new GitError("x", 404)).status, 404);
  assert.match(gitProblem(new GitError("The branch changed while publishing", 422)).message, /try again/);
  assert.match(gitProblem(new GitError("GITHUB_TOKEN is not set on the server")).message, /not set up/);
  assert.doesNotMatch(gitProblem(new GitError("Writing: secret detail", 500)).message, /secret detail/);
});

test("FRM-01: form alert email text and sending (with a stand-in for the email service)", async () => {
  const m = formMessageEmail("Bloom Café", "/contact.html", { name: "Ana", email: "ana@example.com", message: "Table for 4?" });
  assert.match(m.subject, /Ana/); assert.match(m.text, /message: Table for 4\?/); assert.equal(m.replyTo, "ana@example.com");
  assert.equal(validEmail("owner@bloom.cafe"), true); assert.equal(validEmail("no"), false);
  const prev = { ...process.env };
  try {
    delete process.env.RESEND_API_KEY; delete process.env.EMAIL_FROM;
    assert.equal((await sendEmail({ to: "a@b.co", subject: "s", text: "t" })).sent, false, "off without settings");
    process.env.RESEND_API_KEY = "test-key"; process.env.EMAIL_FROM = "Forms <forms@example.com>";
    let sent: { url: string; body: Record<string, unknown>; auth: string } | null = null;
    const fake = (async (url: string, init: RequestInit) => { sent = { url, body: JSON.parse(String(init.body)), auth: String((init.headers as Record<string, string>).Authorization) }; return new Response(JSON.stringify({ id: "em_1" }), { status: 200 }); }) as unknown as typeof fetch;
    const r = await sendEmail({ to: "owner@bloom.cafe", subject: "Hi\r\nBcc: x", text: "t", replyTo: "ana@example.com" }, fake);
    assert.deepEqual(r, { sent: true, id: "em_1" });
    assert.equal(sent!.url, "https://api.resend.com/emails"); assert.equal(sent!.auth, "Bearer test-key");
    assert.equal(sent!.body.subject, "Hi Bcc: x", "no header injection through the subject");
    assert.deepEqual(sent!.body.to, ["owner@bloom.cafe"]); assert.equal(sent!.body.reply_to, "ana@example.com");
    const failing = (async () => new Response("no", { status: 500 })) as unknown as typeof fetch;
    assert.equal((await sendEmail({ to: "owner@bloom.cafe", subject: "s", text: "t" }, failing)).sent, false);
    const down = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
    assert.equal((await sendEmail({ to: "owner@bloom.cafe", subject: "s", text: "t" }, down)).sent, false, "never throws");
  } finally { process.env = prev; }
});
