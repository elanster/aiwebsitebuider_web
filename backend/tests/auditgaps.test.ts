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

import { contrast, textVarFixes } from "../src/lib/elementstyle";

test("A dark section background also flips the site's own text and surface colours inside it (CMS-19)", () => {
  const css = ":root{--bg:#fff;--bg-alt:#f5f5f5;--ink:#0b0f0e;--muted:#566260;--line:#d5dcda;--accent:#0d9488;--accent-bright:#2dd4bf;--accent-deep:#0f766e;--on-accent:#001a19}"
    + "p{color:var(--muted)}h2{color:var(--ink)}.eyebrow{color:var(--accent-deep)}.btn{background:var(--ink);color:var(--bg)}.card{background:var(--bg-alt)}.btn-accent{background:var(--accent);color:var(--on-accent)}";
  const files = [{ path: "css/style.css", content: css }];
  const dark = textVarFixes(files, "#1e293b");
  assert.equal(dark["--ink"], "#ffffff"); assert.equal(dark["--muted"], "#cbd5e1"); assert.equal(dark["--accent-deep"], "var(--accent-bright)");
  assert.equal(dark["--bg"], "#1e293b"); assert.ok(dark["--bg-alt"] && contrast(dark["--bg-alt"], "#ffffff") >= 4.5, "cards turn dark, so white text reads on them");
  assert.equal(dark["--on-accent"], null);   // text on the accent colour is left alone
  assert.ok(contrast(dark["--ink"]!, dark["--bg"]!) >= 4.5, "a dark button (background --ink, text --bg) still reads");
  assert.ok(contrast(dark["--muted"]!, "#1e293b") >= 4.5);
  // back to a light background: every override is removed, so the site's own colours return
  const light = textVarFixes(files, "#ffffff");
  for (const k of ["--ink", "--muted", "--accent-deep", "--bg", "--bg-alt"]) assert.equal(light[k], null, k);
  // through the style op: the section carries the overrides, and "No background" takes them off again
  const pages = [...files, { path: "index.html", content: '<html><body><section><p>Hi</p></section></body></html>' }];
  const r = setElementStyle(pages, "index.html", [0], ["section"], { background: "#1e293b" });
  assert.ok(r.ok); if (!r.ok) return;
  assert.match(r.files[1].content, /--muted:#cbd5e1/); assert.match(r.files[1].content, /--ink:#ffffff/);
  const back = setElementStyle(r.files, "index.html", [0], ["section"], { background: "" });
  assert.ok(back.ok); if (back.ok) assert.doesNotMatch(back.files[1].content, /--muted|--ink/);
});

import { darkScope } from "../src/lib/elementstyle";

test("A site with its own dark-section class gets that class instead of colour overrides; buttons never vanish (CMS-19)", () => {
  const base = ":root{--bg:#fff;--ink:#0b0f0e;--muted:#566260}p{color:var(--muted)}.btn{background:var(--ink);color:#fff}";
  // no dark class: --ink would turn white behind the button's fixed white text, so it is left alone
  const plain = textVarFixes([{ path: "css/style.css", content: base }], "#1e293b");
  assert.equal(plain["--ink"], null); assert.equal(plain["--muted"], "#cbd5e1");
  // a dark class the site styles: the section gets it, and earlier overrides are taken off
  const css = base + ".dark .lead{color:#b9c7c4}.dark .btn{background:#2dd4bf;color:#001a19}.dark .eyebrow{color:#a9b9b6}.dark-grid{display:grid}";
  const files = [{ path: "css/style.css", content: css }, { path: "index.html", content: '<html><body><section class="sec" style="--muted:#cbd5e1"><p>Hi</p></section></body></html>' }];
  assert.equal(darkScope(files), "dark");
  const r = setElementStyle(files, "index.html", [0], ["section"], { background: "#1e293b" });
  assert.ok(r.ok); if (!r.ok) return;
  assert.match(r.files[1].content, /class="sec dark"/); assert.doesNotMatch(r.files[1].content, /--muted/);
  const light = setElementStyle(r.files, "index.html", [0], ["section"], { background: "#ffffff" });
  assert.ok(light.ok); if (light.ok) assert.match(light.files[1].content, /class="sec"/);
  assert.equal(darkScope([{ path: "a.css", content: ".dark-grid{display:grid}.dark .x{color:red}" }]), null);   // one stray rule is not a theme
});
