import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanFields, wireForms } from "../src/lib/forminbox";
import { briefOf, fillContent, hoursFor } from "../src/lib/sitecontent";

const EP = "https://cms.example/api/v1/forms/k1";

test("Forms: the required fields travel with the form, so the server can refuse an empty one (FRM-11)", () => {
  const html = '<form><input name="name" required><input type="email" name="email" required><input type="hidden" name="x" required><textarea name="msg"></textarea><button>Send</button></form>';
  const out = wireForms([{ path: "c.html", content: html }], EP).files[0].content;
  assert.match(out, /name="_req" value="name,email"/);
  assert.deepEqual(cleanFields([["name", "Ann"], ["_req", "name,email"]]).meta.req, ["name", "email"]);
  assert.deepEqual(cleanFields([["name", "Ann"]]).meta.req, []);
});

test("Opening hours from the business details fill a day-by-day list (GEN-09)", () => {
  const hours = "Mon-Fri 9:00-17:00\nSat 10:00-14:00";
  assert.equal(hoursFor("Monday to Friday", hours), "9:00-17:00");
  assert.equal(hoursFor("Saturday", hours), "10:00-14:00");
  assert.equal(hoursFor("Sunday", hours), "Closed");
  assert.equal(hoursFor("Hours", hours), null);
  const html = '<div><span>Monday to Friday</span><b>[hours]</b></div><div><span>Sunday</span><b>[hours]</b></div><p>Open [hours]</p>';
  const out = fillContent(html, { name: "", phone: "", email: "", address: "", hours, pages: [] });
  assert.match(out, /<span>Monday to Friday<\/span><b>9:00-17:00<\/b>/);
  assert.match(out, /<span>Sunday<\/span><b>Closed<\/b>/);
  assert.match(out, /Open Mon-Fri 9:00-17:00 · Sat 10:00-14:00/);
  // nothing typed: the placeholders stay for the owner to fill in
  assert.equal(fillContent("<b>[hours]</b>", { name: "", phone: "", email: "", address: "", pages: [] }), "<b>[hours]</b>");
});

test("The facts a draft keeps fall back to the SEO panel's business details (GEN-09)", () => {
  const b = briefOf({ brief: { name: "Typed name" }, seo: { business: { name: "Biz", phone: "0123", street: "1 High St", city: "Leeds", hours: "Mon-Fri 9-5" } } });
  assert.equal(b.name, "Typed name"); assert.equal(b.phone, "0123"); assert.equal(b.address, "1 High St, Leeds"); assert.equal(b.hours, "Mon-Fri 9-5");
  assert.equal(briefOf(null).name, "");
});

import { KIT, kitNeeds } from "../src/lib/motionkit";
import { SECTION_LIBRARY } from "../src/lib/sections";

/** Runs the countdown module on a fake element whose time text is given, at a fixed "now", and returns the four numbers it shows. */
function runCountdown(timeText: string, now: number): Record<string, string> {
  const shown: Record<string, string> = { d: "00", h: "00", m: "00", s: "00" };
  const slots = Object.fromEntries(Object.keys(shown).map((k) => [k, { set textContent(v: string) { shown[k] = v; } }]));
  const el = { classList: { toggle() {} }, querySelector: () => ({ textContent: timeText, getAttribute: () => "" }), querySelectorAll: (sel: string) => [slots[/data-cd="(\w)"/.exec(sel)![1]]] };
  const mod = KIT.find((k) => k.id === "countdown")!;
  const realNow = Date.now; Date.now = () => now;
  try { new Function("each", "setInterval", mod.js + ";countdown();")((_: string, fn: (e: unknown) => void) => fn(el), () => 0); } finally { Date.now = realNow; }
  return shown;
}

test("The countdown section counts down to the date written in it (BKG-05)", () => {
  const wb6 = SECTION_LIBRARY.flatMap((t) => t.variants).find((v) => v.id === "wb6")!;
  assert.ok(kitNeeds(wb6.html).includes("countdown")); assert.ok(!kitNeeds(wb6.html).includes("counters"));
  const start = new Date(2027, 5, 14, 18, 30).getTime();
  assert.deepEqual(runCountdown("14 Jun 2027, 18:30", start - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000), { d: "2", h: "03", m: "04", s: "05" });
  assert.deepEqual(runCountdown("14 June 2027 at 6:30 pm", start - 61000), { d: "0", h: "00", m: "01", s: "01" });
  assert.deepEqual(runCountdown("14 Jun 2027, 18:30", start + 5000), { d: "0", h: "00", m: "00", s: "00" });   // after the date it rests at zero
});

import { readableOn, setElementStyle } from "../src/lib/elementstyle";

test("A new section background brings readable text with it (CMS-19)", () => {
  assert.equal(readableOn("#111827"), "#ffffff"); assert.equal(readableOn("#fff"), "#111111"); assert.equal(readableOn("#f26f2c"), "#111111"); assert.equal(readableOn("#1d4ed8"), "#ffffff");
  const files = [{ path: "index.html", content: '<html><body><section style="color:#ffffff;background:#000000"><h2>Hi</h2></section></body></html>' }];
  const r = setElementStyle(files, "index.html", [0], ["section"], { background: "#ffffff" });
  assert.ok(r.ok); if (r.ok) assert.match(r.files[0].content, /color:#111111/);
  const kept = setElementStyle(files, "index.html", [0], ["section"], { background: "#ffffff", color: "#ff0000" });
  assert.ok(kept.ok); if (kept.ok) assert.match(kept.files[0].content, /color:#ff0000/);   // a colour chosen with it is kept
});
