import { test } from "node:test";
import assert from "node:assert/strict";
import { bindContacts } from "../src/lib/contactbind";

const page = (body: string) => [{ path: "index.html", content: `<!doctype html><html><body>${body}</body></html>` }];

test("a map button the client has no map for goes whole, never a loose icon", () => {
  const r = bindContacts(page(`<div class="btn-row"><a class="btn" href="https://maps.google.com/?q=Other+Place">Open in Google Maps <svg viewBox="0 0 14 14"><path d="M3 11L11 3"/></svg></a><a class="btn" href="contact.html">Contact us</a></div>`) as never, {});
  const html = (r.files[0] as { content: string }).content;
  assert.ok(!html.includes("Open in Google Maps") && !html.includes("<svg"), html);
  assert.ok(html.includes("Contact us"));
});

test("a contact row whose only value was the template's email goes with it", () => {
  const r = bindContacts(page(`<ul class="info"><li><strong>Address</strong>14 Beach Road</li><li><strong>Email</strong><a href="mailto:hi@template.com">hi@template.com</a></li></ul>`) as never, {});
  const html = (r.files[0] as { content: string }).content;
  assert.ok(!html.includes("Email") && html.includes("14 Beach Road"), html);
});

test("a link word inside a sentence still keeps its text", () => {
  const r = bindContacts(page(`<p>Questions? <a href="mailto:hi@template.com">Write to us</a> any time.</p>`) as never, {});
  const html = (r.files[0] as { content: string }).content;
  assert.ok(html.includes("Write to us") && !html.includes("mailto:"), html);
});

test("leftovers saved by older builds are cleaned up (the Grace Harbour pages)", () => {
  const arrow = `<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11L11 3M5 3h6v6"/></svg>`;
  const body = `<ul class="visit"><li><span class="ico"><svg aria-hidden="true"></svg></span><div><strong>Address</strong>14 Beach Road</div></li> <li><span class="ico"><svg aria-hidden="true"></svg></span><div><strong>Email</strong></div></li></ul>
<div class="btn-row">Open in Google Maps ${arrow}<a class="btn" href="contact.html">Contact us</a></div>
<div class="contact-tile"><h2>Address</h2><p>14 Beach Road</p>Open in Google Maps</div> <div class="contact-tile"><span class="ico"><svg aria-hidden="true"></svg></span><h2>Email</h2><p>Write to us any time.</p></div> <div class="contact-tile"><h2>Parking</h2><p>Free parking.</p><a href="events.html">What's on</a></div>
<h2>Ask us anything</h2><p class="lead">The quickest way to reach us is by email at . You can also write your message here: it opens in your own email app, ready to send.</p>
<div class="btn-row"><a class="btn" href="contact.html">Plan your visit ${arrow}</a>Open in Google Maps</div><ul><li>Free parking beside the hall</li> <li></li></ul>
<h3>Directions</h3><p>Turn left at the church.</p>`;
  const r = bindContacts(page(body) as never, { address: "14 Beach Road" });
  const html = (r.files[0] as { content: string }).content;
  assert.ok(!html.includes("Open in Google Maps"), "no loose link words");
  assert.equal((html.match(/M3 11L11 3/g) ?? []).length, 1, "only the arrow inside the real button is left");
  assert.ok(!/<strong>Email<\/strong>/.test(html) && !/<h2>Email<\/h2>/.test(html), "no channel label with nothing to reach");
  assert.ok(!/email at \./.test(html) && !/write your message here/.test(html), "no sentence pointing at a missing address or form");
  assert.ok(!/<li>\s*<\/li>/.test(html), "no empty list item");
  for (const kept of ["14 Beach Road", "Contact us", "Parking", "What's on", "Ask us anything", "<h3>Directions</h3>", "Turn left at the church."]) assert.ok(html.includes(kept), kept);
  assert.ok(r.notes.some((n) => /leftover/.test(n)));
});
