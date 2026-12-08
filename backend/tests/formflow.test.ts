import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanFields, emailField, FORM_SCRIPT, formKind, isTestMark, nextPage, SENT_TEXT, testMark, wireForms } from "../src/lib/forminbox";
import { autoReplyEmail } from "../src/lib/email";

const EP = "https://cms.example/api/v1/forms/abc.def";
const pageWith = (form: string) => `<!doctype html><html><head><title>T</title></head><body>${form}</body></html>`;
const CONTACT = `<form method="post"><input name="name"><input type="email" name="email"><textarea name="message"></textarea><button>Send</button></form>`;
const NEWS = `<form method="post"><input type="email" name="email" placeholder="Your email"><button>Subscribe</button></form>`;
const BOOK = `<form method="post"><input name="name"><input type="date" name="date"><button>Book</button></form>`;
const LOGIN = `<form method="post"><input type="email" name="email"><input type="password" name="password"><a href="forgot.html">Forgot password?</a><button>Log in</button></form>`;

test("Forms: each kind of form is told apart (message, newsletter, booking, login)", () => {
  assert.equal(formKind(CONTACT), "message");
  assert.equal(formKind(NEWS), "subscribe");
  assert.equal(formKind(BOOK), "booking");
  assert.equal(formKind(LOGIN), "account");
  assert.equal(formKind(`<input name="first_name"><input type="email" name="email">`), "subscribe");
});

test("Forms: wiring marks the kind, adds the page and the script once, and never sends a login form to the inbox", () => {
  const files = [{ path: "index.html", content: pageWith(CONTACT + NEWS) }, { path: "blog/join.html", content: pageWith(BOOK) }, { path: "login.html", content: pageWith(LOGIN) }, { path: "thanks.html", content: pageWith("<h1>Thanks</h1>") }];
  const w = wireForms(files, EP, { thanks: "thanks.html" });
  assert.equal(w.wired, 3); assert.deepEqual(w.accountForms, ["login.html"]);
  const home = w.files[0].content;
  assert.match(home, /data-cms-kind="message"/); assert.match(home, /data-cms-kind="subscribe"/);
  assert.match(home, /name="_page" value="\/"/); assert.match(home, /name="_next" value="thanks\.html"/);
  assert.equal(home.split("data-cms-forms").length - 1, 1);
  assert.ok(home.indexOf("data-cms-forms") < home.indexOf("</body>"));
  assert.match(w.files[1].content, /name="_page" value="\/blog\/join\.html"/); assert.match(w.files[1].content, /name="_next" value="\.\.\/thanks\.html"/);
  assert.equal(w.files[2].content, files[2].content);   // the login form is left as it was
  assert.doesNotMatch(w.files[3].content, /data-cms-forms/);
});

test("Forms: the page, the kind and the thank-you page are read; quick sends and link spam are caught", () => {
  const r = cleanFields([["name", "Ann"], ["_page", "/contact.html"], ["_kind", "booking"], ["_t", "8000"], ["_next", "thanks.html"]]);
  assert.deepEqual(r.fields, { name: "Ann" }); assert.equal(r.spam, false);
  assert.deepEqual(r.meta, { page: "/contact.html", ms: 8000, next: "thanks.html", kind: "booking", test: "", req: [] });
  assert.equal(cleanFields([["name", "Bot"], ["_t", "300"]]).spam, true);
  assert.equal(cleanFields([["message", "http://a http://b http://c http://d http://e"]]).spam, true);
  assert.equal(cleanFields([["_page", "javascript:alert(1)"]]).meta.page, "");
  assert.equal(SENT_TEXT.subscribe, "Thank you! You are subscribed.");
});

test("Forms: the thank-you page must be on the same website; the visitor's email and the auto-reply", () => {
  assert.equal(nextPage("thanks.html", "https://glow.example/contact.html"), "https://glow.example/thanks.html");
  assert.equal(nextPage("https://evil.example/x", "https://glow.example/contact.html"), null);
  assert.equal(nextPage("#", "https://glow.example/"), null);
  assert.equal(emailField({ Name: "Ann", "E-mail": " ann@x.co " }), "ann@x.co");
  const mail = autoReplyEmail("Glow", "", "owner@glow.example");
  assert.match(mail.text, /Thank you for your message/); assert.equal(mail.replyTo, "owner@glow.example");
});

import { addFormField, CHOICE_STYLES, FIELD_LAYOUTS, FORM_STYLES, formChoicesOf, formLayoutOf, formStyleOf, setFormChoices, setFormLayout, setFormStyle, withFormStyles } from "../src/lib/formstyle";
test("Form style: picking a look marks the form, adds one style block, changes cleanly, and 'site' takes it away", () => {
  const html = `<!doctype html><html><head><title>C</title></head><body><section><form method="post" style="margin:0"><label>Name <input name="name"></label><button>Send</button></form></section></body></html>`;
  const files = [{ path: "contact.html", content: html }];
  // selecting the field inside the form (body > section > form > label > input)
  const a = setFormStyle(files, "contact.html", [0, 0, 0, 0], ["section", "form", "label", "input"], "card", "#e11d48"); assert.ok(a.ok); if (!a.ok) return;
  const c1 = a.files[0].content;
  assert.match(c1, /<form data-fs="card" method="post" style="--fs-a:#e11d48;margin:0">/);
  assert.equal(c1.split("data-cms-formstyles").length - 1, 1); assert.match(c1, /form\[data-fs="card"\]\[data-fs\]\{background:#fff/);
  assert.deepEqual(formStyleOf(/<form[^>]*>/.exec(c1)![0]), { look: "card", accent: "#e11d48" });
  // selecting the section (one form inside) and changing the look
  const b = setFormStyle(a.files, "contact.html", [0], ["section"], "pill"); assert.ok(b.ok); if (!b.ok) return;
  const c2 = b.files[0].content;
  assert.match(c2, /<form data-fs="pill" method="post" style="margin:0">/); assert.doesNotMatch(/<form[^>]*>/.exec(c2)![0], /data-fs="card"|--fs-a/); assert.doesNotMatch(c2, /data-fs="card"/);
  assert.equal(c2.split("data-cms-formstyles").length - 1, 1);
  const c = setFormStyle(b.files, "contact.html", [0], ["section"], "site"); assert.ok(c.ok); if (!c.ok) return;
  assert.equal(c.files[0].content, html);
  assert.equal(setFormStyle(files, "contact.html", [0], ["section"], "neon").ok, false);
  assert.equal(setFormStyle(files, "contact.html", [0], ["section"], "card", "red;x").ok, false);
  assert.equal(setFormStyle([{ path: "p.html", content: "<html><body><p>No form</p></body></html>" }], "p.html", [0], ["p"], "card").ok, false);
  for (const s of FORM_STYLES) assert.match(withFormStyles(`<html><head></head><body><form data-fs="${s}"></form></body></html>`), new RegExp(`form\[data-fs="${s}"\]`));
});

test("Preview test forms: a signed mark rides along, and only the right draft's mark counts", () => {
  const m = testMark("draft123");
  const out = wireForms([{ path: "c.html", content: '<html><body><form><input name="email"><textarea name="msg"></textarea><button>Send</button></form></body></html>' }], EP, { test: m });
  assert.match(out.files[0].content, new RegExp(`name="_test" value="${m}"`));
  assert.equal(cleanFields([["_test", m], ["msg", "hi"]]).meta.test, m);
  assert.equal(isTestMark("draft123", m), true);
  assert.equal(isTestMark("other456", m), false);
  assert.equal(isTestMark("draft123", ""), false);
  assert.doesNotMatch(wireForms([{ path: "c.html", content: '<form><textarea name="msg"></textarea></form>' }], EP).files[0].content, /_test/);
});

test("the form script claims a wired form before the site's own submit handler (no mailto as well)", async () => {
  const code = FORM_SCRIPT.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "");
  const el = () => ({ style: {} as Record<string, string>, setAttribute() {}, textContent: "", type: "", name: "", value: "" });
  const kids: ReturnType<typeof el>[] = [];
  const button = { disabled: false };
  const form = {
    action: "https://cms.example/api/v1/forms/k", matches: (s: string) => s === "form[data-cms-inbox]", checkValidity: () => true,
    querySelector: (s: string) => (s.startsWith("[type=submit]") ? button : kids.find((k) => s.includes(`"${k.name}"`) || (s === ".cms-form-msg" && k.textContent)) ?? null),
    appendChild: (k: ReturnType<typeof el>) => kids.push(k), getAttribute: () => "message", reset() {},
  };
  const listeners: { fn: (e: unknown) => void; capture: boolean }[] = [];
  const posted: string[] = [];
  const fetch = (url: string) => { posted.push(url); return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) }); };
  const document = { addEventListener: (t: string, fn: (e: unknown) => void, capture?: boolean) => { if (t === "submit") listeners.push({ fn, capture: !!capture }); }, createElement: el };
  new Function("window", "document", "fetch", "FormData", "location", code)({ fetch, FormData: class {} }, document, fetch, class {}, {});
  assert.equal(listeners.length, 1); assert.equal(listeners[0].capture, true);   // on the page, in the capture phase: before the form's own listeners
  let stopped = false, prevented = false;
  listeners[0].fn({ target: form, preventDefault: () => { prevented = true; }, stopImmediatePropagation: () => { stopped = true; } });
  assert.ok(prevented && stopped, "the site's own handler (e.g. one that opens mailto:) must not run as well");
  assert.deepEqual(posted, [form.action]);
  await new Promise((r) => setTimeout(r, 0));
  assert.match(kids.map((k) => k.textContent).join(" "), /Thank you! Your message was sent/);
  // a form the CMS did not wire is left to the site
  let touched = false;
  listeners[0].fn({ target: { matches: () => false }, preventDefault: () => { touched = true; }, stopImmediatePropagation: () => { touched = true; } });
  assert.equal(touched, false);
});

test("Add field: a new field made like the form's own, with its own name, after the last field", () => {
  const GLOW = `<html><head></head><body><section><form class="form" id="contact-form">
      <fieldset class="field chips"><legend>About?</legend><label class="chip"><input type="radio" name="topic" value="A"><span>A</span></label></fieldset>
      <div class="field">
        <label for="f-name">Your name</label>
        <input id="f-name" name="name" type="text" class="in" required>
      </div>
      <div class="field-row">
        <div class="field"><label for="f-phone">Phone</label><input id="f-phone" name="phone" type="tel"></div>
      </div>
      <div class="field">
        <label for="f-msg" class="lab">Your message</label>
        <textarea id="f-msg" name="message" class="ta"></textarea>
      </div>
      <div class="form-actions"><button type="submit">Send</button></div>
    </form></section></body></html>`;
  const files = [{ path: "contact.html", content: GLOW }];
  const sel = (fs: typeof files) => addFormField(fs, "contact.html", [0, 0], ["section", "form"], { type: "date", label: "Date of birth", required: true });
  const a = sel(files); assert.ok(a.ok); if (!a.ok) return;
  assert.equal(a.name, "date_of_birth");
  const html = a.files[0].content;
  // the same box, label class and control class as the form's last field, after it and before the button
  assert.match(html, /<\/textarea>\n      <\/div>\n      <div class="field">\n        <label for="f-date-of-birth" class="lab">Date of birth<\/label><input id="f-date-of-birth" name="date_of_birth" type="date" class="ta" required>\n      <\/div>\n      <div class="form-actions">/);
  // the same label again gets its own name and id
  const b = sel(a.files); assert.ok(b.ok); if (!b.ok) return;
  assert.equal(b.name, "date_of_birth_2"); assert.match(b.files[0].content, /id="f-date-of-birth-2"/);
  // a drop-down needs choices; they are escaped; a label is required; the name never starts with "_"
  assert.equal(addFormField(files, "contact.html", [0], ["section"], { type: "select", label: "Size", options: ["S"] }).ok, false);
  const c = addFormField(files, "contact.html", [0], ["section"], { type: "select", label: "Size", options: ["S", "M & <L>"] }); assert.ok(c.ok); if (!c.ok) return;
  assert.match(c.files[0].content, /<select id="f-size" name="size" class="ta"><option value="">Choose…<\/option><option>S<\/option><option>M &amp; &lt;L&gt;<\/option><\/select>/);
  assert.equal(addFormField(files, "contact.html", [0], ["section"], { type: "text", label: "  " }).ok, false);
  const d = addFormField(files, "contact.html", [0], ["section"], { type: "checkbox", label: "_Keep me posted" }); assert.ok(d.ok); if (!d.ok) return;
  assert.equal(d.name, "keep_me_posted"); assert.match(d.files[0].content, /<label for="f-keep-me-posted" style="display:flex[^"]*"><input id="f-keep-me-posted" name="keep_me_posted" type="checkbox" value="Yes" style="width:auto[^"]*"> _Keep me posted<\/label>/);
  // a form whose labels wrap their inputs, and a form with no fields yet
  const wrapped = [{ path: "p.html", content: `<html><body><form><label class="l">Email <input type="email" name="email"></label><button>Join</button></form></body></html>` }];
  const e = addFormField(wrapped, "p.html", [0], ["form"], { type: "text", label: "Name" }); assert.ok(e.ok); if (!e.ok) return;
  assert.match(e.files[0].content, /<\/label>\n<label class="l">Name <input id="f-name" name="name" type="text"><\/label><button>/);
  const empty = [{ path: "p.html", content: `<html><body><form><button>Send</button></form></body></html>` }];
  const g = addFormField(empty, "p.html", [0], ["form"], { type: "email", label: "Email" }); assert.ok(g.ok); if (!g.ok) return;
  assert.match(g.files[0].content, /<form><p><label for="f-email">Email<\/label><input id="f-email" name="email" type="email" inputmode="email" autocomplete="email"><\/p>\n<button>/);
  assert.equal(addFormField([{ path: "p.html", content: "<html><body><p>No form</p></body></html>" }], "p.html", [0], ["p"], { type: "text", label: "X" }).ok, false);
});

test("Add field: choice buttons and tick-box lists copy the form's own choices; two fields in a row copy its row", () => {
  const FORM = `<html><body><form class="form">
      <fieldset class="field chips">
        <legend>About?</legend>
        <label class="chip"><input type="radio" name="topic" value="A"><span>A</span></label>
      </fieldset>
      <div class="field-row">
        <div class="field"><label for="f-phone">Phone</label><input id="f-phone" name="phone" type="tel" class="in"></div>
        <div class="field"><label for="f-email">Email</label><input id="f-email" name="email" type="email" class="in"></div>
      </div>
      <div class="form-actions"><button type="submit">Send</button></div>
    </form></body></html>`;
  const files = [{ path: "c.html", content: FORM }];
  const add = (spec: Parameters<typeof addFormField>[4]) => addFormField(files, "c.html", [0], ["form"], spec);
  // choice buttons: the same fieldset, legend, chip label and span as the form's own; "required" on the first choice
  const r = add({ type: "radio", label: "Visit type", required: true, options: ["First visit", "Follow-up"] }); assert.ok(r.ok); if (!r.ok) return;
  assert.match(r.files[0].content, /<\/div>\n      <fieldset class="field chips">\n        <legend>Visit type<\/legend>\n        <label class="chip"><input type="radio" name="visit_type" value="First visit" required><span>First visit<\/span><\/label>\n        <label class="chip"><input type="radio" name="visit_type" value="Follow-up"><span>Follow-up<\/span><\/label>\n      <\/fieldset>\n      <div class="form-actions">/);
  // a tick-box list: one name, so the ticked ones arrive together on one line
  const c = add({ type: "checkboxes", label: "Best days", options: ["Mon", "Tue"] }); assert.ok(c.ok); if (!c.ok) return;
  assert.match(c.files[0].content, /<input type="checkbox" name="best_days" value="Mon"><span>Mon<\/span><\/label>\n        <label class="chip"><input type="checkbox" name="best_days" value="Tue">/);
  assert.equal(cleanFields([["best_days", "Mon"], ["best_days", "Tue"]]).fields.best_days, "Mon, Tue");
  assert.equal(add({ type: "radio", label: "X", options: ["only one"] }).ok, false);
  // two in a row: the form's own row and field boxes, after the row the last field sits in
  const w = add({ type: "text", label: "First name", second: { type: "text", label: "Last name", required: true } }); assert.ok(w.ok); if (!w.ok) return;
  assert.deepEqual(w.names, ["first_name", "last_name"]);
  assert.match(w.files[0].content, /<\/div>\n      <\/div>\n      <div class="field-row">\n        <div class="field">\n          <label for="f-first-name">First name<\/label><input id="f-first-name" name="first_name" type="text" class="in">\n        <\/div>\n        <div class="field">\n          <label for="f-last-name">Last name<\/label><input id="f-last-name" name="last_name" type="text" class="in" required>\n        <\/div>\n      <\/div>\n      <div class="form-actions">/);
  assert.equal(add({ type: "textarea", label: "A", second: { type: "text", label: "B" } }).ok, false);
  // a form with no choices or rows of its own gets plain, unstyled ones
  const plain = [{ path: "p.html", content: `<html><body><form><p><label for="a">Name</label><input id="a" name="name"></p><button>Send</button></form></body></html>` }];
  const p1 = addFormField(plain, "p.html", [0], ["form"], { type: "radio", label: "Size", options: ["S", "M"] }); assert.ok(p1.ok); if (!p1.ok) return;
  // the question is written like the form's own labels; each dot sits beside its words, whatever the site does to inputs and labels
  assert.match(p1.files[0].content, /<fieldset style="border:0;padding:0;margin:0;min-width:0">\n  <legend style="padding:0"><label>Size<\/label><\/legend>/);
  assert.match(p1.files[0].content, /<label style="display:flex[^"]*"><input type="radio" name="size" value="S" style="width:auto[^"]*"> S<\/label>/);
  // a field added after choice buttons goes below them, not above
  const p3 = addFormField(p1.files, "p.html", [0], ["form"], { type: "text", label: "Notes" }); assert.ok(p3.ok); if (!p3.ok) return;
  assert.ok(p3.files[0].content.indexOf('name="notes"') > p3.files[0].content.indexOf('value="M"'));
  const p2 = addFormField(plain, "p.html", [0], ["form"], { type: "email", label: "Email", second: { type: "tel", label: "Phone" } }); assert.ok(p2.ok); if (!p2.ok) return;
  assert.match(p2.files[0].content, /<div style="display:grid;grid-template-columns:repeat\(auto-fit,minmax\(180px,1fr\)\);gap:12px">/);
});

test("Field layout: marks the form's boxes, rows and holder, writes the rules once, and goes back to the website's own", () => {
  const FORM = `<html><head></head><body><form class="form">
      <div class="grid">
        <div class="field"><label for="a">Name</label><input id="a" name="name"></div>
        <div class="row"><div class="field"><label for="b">Phone</label><input id="b" name="phone"></div><div class="field"><label for="c">Email</label><input id="c" name="email"></div></div>
        <fieldset><legend>Topic</legend><label><input type="radio" name="t" value="x"> x</label><label><input type="radio" name="t" value="y"> y</label></fieldset>
        <div class="field"><label for="d">Message</label><textarea id="d" name="message"></textarea></div>
      </div>
      <button type="submit">Send</button>
    </form></body></html>`;
  const files = [{ path: "c.html", content: FORM }];
  const a = setFormLayout(files, "c.html", [0], ["form"], "inline"); assert.ok(a.ok); if (!a.ok) return;
  const html = a.files[0].content;
  assert.match(html, /<form data-fl="inline" class="form">/);
  assert.match(html, /<div data-fc class="grid">/);
  assert.match(html, /<div data-fr class="row"><div data-fb class="field"><label for="b">/);
  assert.match(html, /<fieldset data-fb><legend>Topic/);
  assert.equal((html.split("<body>")[1].match(/data-fb/g) ?? []).length, 5);
  assert.equal((html.match(/<style data-cms-formstyles>/g) ?? []).length, 1);
  assert.match(html, /form\[data-fl="inline"\]\[data-fl\] \[data-fb\]:not\(fieldset\),[^{]*\{display:grid!important;grid-template-columns:minmax\(110px,30%\)/);
  assert.equal(formLayoutOf(/<form\b[^>]*>/.exec(html)![0]), "inline");
  // changing the layout again does not mark twice; every layout makes its rules
  const b = setFormLayout(a.files, "c.html", [0], ["form"], "columns"); assert.ok(b.ok); if (!b.ok) return;
  assert.equal((b.files[0].content.split("<body>")[1].match(/data-fb/g) ?? []).length, 5); assert.match(b.files[0].content, /data-fl="columns"/);
  for (const l of FIELD_LAYOUTS) { const r = setFormLayout(files, "c.html", [0], ["form"], l); assert.ok(r.ok); if (r.ok) assert.match(r.files[0].content, new RegExp(`form\\[data-fl="${l}"\\]`)); }
  // a field added afterwards gets the mark too
  const n = addFormField(b.files, "c.html", [0], ["form"], { type: "text", label: "City" }); assert.ok(n.ok); if (!n.ok) return;
  assert.match(n.files[0].content, /<div class="field" data-fb>\n\s*<label for="f-city">/);
  // back to the website's own: no layout, no rules
  const s = setFormLayout(b.files, "c.html", [0], ["form"], "site"); assert.ok(s.ok); if (!s.ok) return;
  assert.doesNotMatch(s.files[0].content, /data-fl=|data-cms-formstyles/);
  assert.equal(setFormLayout(files, "c.html", [0], ["form"], "zigzag").ok, false);
  // a field with no box of its own: its label and box are wrapped together, so the layout can place them
  const bare = [{ path: "p.html", content: `<html><body><form><label for="n">Name</label>\n<input id="n" name="name"><button>Send</button></form></body></html>` }];
  const w = setFormLayout(bare, "p.html", [0], ["form"], "stacked"); assert.ok(w.ok); if (!w.ok) return;
  assert.match(w.files[0].content, /<form data-fl="stacked" data-fc><div data-fb><label for="n">Name<\/label>\n<input id="n" name="name"><\/div><button>/);
});

test("Choice style: marks the form, writes the rules once, keeps a lone tick box alone, shares the colour, and 'site' takes it away", () => {
  const FORM = `<html><head></head><body><form class="form" style="gap:8px">
      <fieldset><legend>Topic</legend><label><input type="radio" name="t" value="x"> x</label><label><input type="radio" name="t" value="y"> y</label></fieldset>
      <label><input type="checkbox" name="agree"> I agree</label>
      <button type="submit">Send</button>
    </form></body></html>`;
  const files = [{ path: "c.html", content: FORM }];
  const a = setFormChoices(files, "c.html", [0], ["form"], "chips", "#ff0000"); assert.ok(a.ok); if (!a.ok) return;
  const html = a.files[0].content;
  assert.match(html, /<form data-fo="chips" class="form" style="--fs-a:#ff0000;gap:8px">/);
  assert.equal((html.match(/<style data-cms-formstyles>/g) ?? []).length, 1);
  assert.match(html, /form\[data-fo="chips"\]\[data-fo\] label:has\(> input\[type=radio\]\):has\(> input:checked\)/);
  // a lone tick box (I agree) is only styled when it sits beside other tick boxes
  assert.match(html, /label:has\(> input\[type=checkbox\]\):is\(:has\(\+ label > input\[type=checkbox\]\), label \+ label\)/);
  assert.equal(formChoicesOf(/<form\b[^>]*>/.exec(html)![0]), "chips");
  // another style replaces it; no colour given keeps the colour
  const b = setFormChoices(a.files, "c.html", [0], ["form"], "cards"); assert.ok(b.ok); if (!b.ok) return;
  assert.match(b.files[0].content, /<form data-fo="cards" class="form" style="--fs-a:#ff0000;gap:8px">/);
  for (const s of CHOICE_STYLES) { const r = setFormChoices(files, "c.html", [0], ["form"], s); assert.ok(r.ok); if (r.ok) assert.match(r.files[0].content, new RegExp(`form\[data-fo="${s}"\]`)); }
  // with a form style too: both sets of rules in the one block
  const both = setFormStyle(b.files, "c.html", [0], ["form"], "rounded"); assert.ok(both.ok); if (!both.ok) return;
  assert.match(both.files[0].content, /data-fs="rounded"/); assert.match(both.files[0].content, /data-fo="cards"/);
  assert.equal((both.files[0].content.match(/<style data-cms-formstyles>/g) ?? []).length, 1);
  // back to the website's own
  const s = setFormChoices(b.files, "c.html", [0], ["form"], "site"); assert.ok(s.ok); if (!s.ok) return;
  assert.doesNotMatch(s.files[0].content, /data-fo=|data-cms-formstyles/);
  assert.equal(setFormChoices(files, "c.html", [0], ["form"], "zigzag").ok, false);
  assert.equal(setFormChoices(files, "c.html", [0], ["form"], "chips", "red").ok, false);
  const none = [{ path: "p.html", content: `<html><body><form><input name="name"><button>Send</button></form></body></html>` }];
  const n = setFormChoices(none, "p.html", [0], ["form"], "chips"); assert.equal(n.ok, false); if (!n.ok) assert.match(n.error, /no choice buttons/);
});

test("Drop-downs: a website that styles only its text boxes gets the same look for drop-downs, from its own CSS", async () => {
  const { dropdownRules } = await import("../src/lib/formstyle");
  const css = `.form input,.form textarea{font:inherit;padding:12px 14px;border:1px solid var(--line);border-radius:10px}
    .form input:focus,.form textarea:focus{outline:3px solid red}
    .form input[type=checkbox]{width:auto}
    .form input::placeholder{color:#999}
    @media (max-width:600px){.form input{padding:8px}}
    .box select{color:blue} .box input{color:blue}`;
  const r = dropdownRules(css);
  assert.match(r, /\.form select\{font:inherit;padding:12px 14px;border:1px solid var\(--line\);border-radius:10px\}/);
  assert.match(r, /\.form select:focus\{outline:3px solid red\}/);
  assert.doesNotMatch(r, /checkbox|placeholder|padding:8px|\.box select/);
  const page = `<html><head><link rel="stylesheet" href="css/style.css"></head><body><form class="form"><label>Name<input name="name"></label><button>Send</button></form></body></html>`;
  const files = [{ path: "c.html", content: page }, { path: "css/style.css", content: css }];
  const a = addFormField(files, "c.html", [0], ["form"], { type: "select", label: "Topic", options: ["A", "B"] }); assert.ok(a.ok); if (!a.ok) return;
  assert.equal((a.files[0].content.match(/<style data-cms-selects>/g) ?? []).length, 1);
  assert.match(a.files[0].content, /<style data-cms-selects>\.form select\{/);
  // made again on every form change, never twice; a form with no drop-down gets none
  const b = setFormStyle(a.files, "c.html", [0], ["form"], "site"); assert.ok(b.ok); if (!b.ok) return;
  assert.equal((b.files[0].content.match(/<style data-cms-selects>/g) ?? []).length, 1);
  const t = addFormField(files, "c.html", [0], ["form"], { type: "text", label: "City" }); assert.ok(t.ok); if (!t.ok) return;
  assert.doesNotMatch(t.files[0].content, /data-cms-selects/);
});
