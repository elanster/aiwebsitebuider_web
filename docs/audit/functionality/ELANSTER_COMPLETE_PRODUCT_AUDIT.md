# Elanster CMS: complete product audit

Everything is in this one file:

1. Functionality gap audit (all findings, with IDs)
2. Live update audit
3. Integration audit
4. No-code management audit
5. Business feature gaps
6. Functionality test results
7. Product audit results: UX issues, editor and control audit, implementation log, test results, release checklist and final summary


---

## Elanster CMS: functionality gap audit

**Date:** 7 Dec 2026
**Branch:** `dev_hensalin` at `502fc2c`
**Method:**
- Read-only trace from each UI action, through its API route and library code, to the database and the live website.
- A read-only probe ran the real publish code on every form in the section library and every sample video or map link.
- The repo's unit tests were run (see the functionality test results section below).

**Not done:**
- No code was changed.
- Nothing was published.
- No production data was touched.
- No live database or AI key was used, because `backend/.env.local` has no database credentials yet.

**Related reports:**
- [Live updates](#)
- [Integrations](#)
- [No-code management](#)
- [Business types](#)
- [Test results](#)

**Evidence labels:**
- **Confirmed:** the code path was read, or the behaviour was reproduced by the probe.
- **Inferred:** follows from the code, but was not run.
- **Unverified risk:** needs a running system to confirm.

---

### 1. Summary

Elanster today is a strong **AI website builder** run by one operator, with a **text/blog CMS for published sites**. It is not yet a self-serve **website-management CMS**.

**What works well:**
- AI and template site generation.
- A detailed visual editor.
- Page and section management.
- Undo and history.
- Git-based publishing with conflict detection.
- A blog CMS with a review workflow and scheduling.
- A per-site media library.
- A form inbox that stores messages.
- Rate limits and SSRF guards.

**What is missing for the stated goal (customers manage everything without a developer):**
1. **Customers cannot use the visual editor.** Every AI-site route is Super Admin only. The CMS also has no email at all, so nobody is told about a new enquiry.
2. **Every "dynamic" feature is visual only.** This covers bookings, calendars, shop, cart, checkout, donations, events, menus, timetables, podcasts, newsletters and social feeds. The database has no tables for any of them.
3. **No automation layer.** There is no scheduler, worker or webhook. Scheduled articles reach a Git-published site only while someone has the CMS open.
4. **Launching a site needs a developer:**
   - Create a GitHub repo by hand.
   - Add it to one shared token.
   - Create a hosting project.
   - Connect the domain.
5. **No structured content.** Prices, opening hours, team members, products and services are raw HTML, edited one element at a time.

**Count:** 127 findings: 122 confirmed or inferred gaps and 5 unverified risks. Each is listed once, with an ID, in section 3.

| Priority | Meaning | Count |
|---|---|---|
| P0 | Release blocker for a customer-facing CMS | 13 |
| P1 | Customers will expect it; fix soon after, or before if marketed | 38 |
| P2 | Important gap or reliability problem | 53 |
| P3 | Polish or low impact | 23 |

---

### 2. Feature inventory

Columns:
- **Expected:** what the customer expects.
- **UI:** what the screen offers.
- **Backend:** what the server does.
- **DB:** whether it is stored.
- **Persists:** whether it survives a refresh.
- **Reaches live site:** whether the change reaches the published website.
- **Automation:** whether anything happens on its own.

| Feature | Status | UI | Backend | DB | Persists | Reaches live site | Automation |
|---|---|---|---|---|---|---|---|
| AI site generation | Fully functional (needs AI key) | Yes | Yes | `site_drafts` | Yes | Only after publish | Jobs in memory |
| Template site generation | Fully functional | Yes | Yes | `site_drafts` | Yes | Only after publish | — |
| Visual draft editor (text, images, links, styles, sections, pages, SEO) | Partially functional (Super Admin only) | Yes | Yes | `site_drafts.files` | Yes | Manual Republish | — |
| Section library | Partially functional (8 of 17 forms broken; dynamic sections static) | Yes | Yes | inline HTML | Yes | On republish | — |
| Element library (video, map, social, form) | Partially functional | Yes | Yes | inline HTML | Yes | On republish | None |
| Design kits / motion kit | Fully functional (client-side) | Yes | Yes | files | Yes | On republish | — |
| Undo / history | Fully functional (30 steps) | Yes | Yes | `site_draft_versions` | Yes | — | — |
| Draft → GitHub publish | Requires manual setup | Yes | Yes | `websites` | Yes | Via host auto-deploy | Not checked |
| Pages editor (owner text/images) | Partially functional | Yes | Yes | `pages.content` | Yes | Auto Git commit | `after()` |
| Blog CMS | Fully functional on runtime-API sites; partial on AI sites | Yes | Yes | `blogs` | Yes | Git or API | Scheduling: no worker |
| Blog scheduling | Partially functional | Yes | Read-time check | `scheduled_at` | Yes | API sites: yes. Git sites: only while CMS is open | Missing |
| Categories / tags | Fully functional (tags have no UI found) | Yes | Yes | Yes | Yes | Yes | — |
| Media library | Partially functional | Yes | Yes | `media.data` (bytea) | Yes | Blogs/pages only | — |
| Form inbox | Partially functional | Super Admin only | Stores | `form_submissions` | Yes | Wired at publish | No email |
| Email notifications | Not implemented | — | — | — | — | — | — |
| Booking / appointments | UI only (static) | — | — | — | — | — | — |
| Calendar | UI only (hard-coded month) | — | — | — | — | — | — |
| Events | UI only | — | — | — | — | — | — |
| Products / cart / checkout | UI only | — | — | — | — | — | — |
| Donations / payments | Not implemented | — | — | — | — | — | — |
| Newsletter | Partially functional (some forms land in inbox; no list) | — | — | — | — | — | — |
| YouTube | Partially functional (single video only) | Element | URL rewrite | inline | Yes | On republish | None |
| Instagram | Partially functional (single public post/reel embed) | Element | URL rewrite | inline | Yes | On republish | None |
| Google Maps | Partially functional (insert only; cannot change) | Element | URL build | inline | Yes | On republish | — |
| Podcast | UI only (fake player rows) | — | — | — | — | — | — |
| Search on generated sites | UI only | — | — | — | — | — | — |
| Visitor login on generated sites | Not implemented | — | — | — | — | — | — |
| Users / roles | Partially functional | Yes | Yes | `users`, `website_users` | Yes | — | — |
| Sign-up | Partially functional (needs admin approval) | Yes | Yes | Yes | Yes | — | — |
| Password reset | Requires manual admin step | Admin only | Yes | Yes | — | — | — |
| Website settings (name, domain, repo) | Partially functional (Super Admin only) | Yes | Yes | `websites` | Yes | Domain: text only | — |
| Domains / DNS / SSL | Not implemented | — | — | — | — | — | — |
| Hosting provisioning | Not implemented | — | — | — | — | — | — |
| Deploy status | Broken (fake 25-second countdown) | Yes | — | — | — | — | — |
| Scheduler / cron | Not implemented | — | — | — | — | — | — |
| Webhooks | Not implemented | — | — | — | — | — | — |
| Analytics / Search Console | Not implemented | — | — | — | — | — | — |
| Cookie consent | Not implemented | — | — | — | — | — | — |
| Billing / plans | Not implemented | — | — | — | — | — | — |
| Sitemap / robots.txt | Fully functional (needs domain) | — | Yes | — | — | On publish | — |
| Activity log / versions (pages, blogs) | Fully functional | Yes | Yes | Yes | Yes | — | — |

---

### 3. Findings

Each finding has the same fields:
- **Status**
- **Where:** the files involved.
- **Now:** current behaviour.
- **Expected:** expected behaviour.
- **Missing:** the functionality that does not exist.
- **Why:** the technical reason.
- **Impact:** the effect on customers.
- **Depends on:** what has to exist first.
- **Fix:** recommended implementation, using the existing architecture.
- **Reproduce:** reproduction steps.
- **Verify:** how to verify a fix.

Paths are relative to the repo root. `B/` = `backend/src/`, `F/` = `frontend/src/`.

#### 3.1 Forms and enquiries (FRM)

##### FRM-01 · No email notification for new form messages · **P0**
- **Status:** Integration missing (Confirmed)
- **Fix status (7 Dec 2026):** **Fixed in code, needs settings.** New `lib/email.ts` sends an alert through Resend after each saved message. It stays off until `RESEND_API_KEY` and `EMAIL_FROM` are set. Tested with a stand-in mail service; no real email sent. Auto-reply to the visitor: still open. See IMP-01.
- **Where:** `B/app/api/v1/forms/[key]/route.ts:41`; `backend/package.json` (no mail library); `docs/HANDOFF.md:45`
- **Now:** The message is saved to `form_submissions`. Nobody is told.
- **Expected:** The owner is emailed at once, and the visitor gets an optional auto-reply.
- **Missing:** Any email sending, a notification address per website, and an auto-reply.
- **Why:** No email provider exists anywhere in the codebase (see EML-01).
- **Impact:** Leads sit unseen. Owners believe the contact form is broken.
- **Depends on:** EML-01; FRM-02, so the owner can see the inbox.
- **Fix:** After the insert in `forms/[key]`, call an `email.ts` helper (Resend or SMTP) through `after()`. Store the `notifyEmail` in `websites` or `site_drafts.source`. Log delivery failures to the activity log.
- **Reproduce:** Publish a draft, submit its contact form, then check every inbox.
- **Verify:** Submit a form. The owner gets an email within a minute, and the stored row has `notifiedAt`.

##### FRM-02 · Form inbox is visible to Super Admins only · **P0**
- **Status:** Partially functional (Confirmed)
- **Fix status (7 Dec 2026):** **Fixed (code-tested).** Website Admins can open the inboxes of their own websites. New Enquiries page in the side menu. Not checked in a running app (no database). See IMP-02.
- **Where:** `B/app/api/v1/admin/drafts/[id]/inbox/route.ts:15,24,33` (`superOnly`); `F/components/Nav.tsx:67`
- **Now:** Website Admins and Editors cannot see the messages their own website receives.
- **Expected:** The website owner reads, marks and exports their enquiries.
- **Missing:** Website-scoped inbox access.
- **Why:** The inbox is keyed by draft, and drafts have no owner or website scoping (ACC-02).
- **Impact:** The owner depends on the agency to forward every enquiry.
- **Depends on:** FRM-08, ACC-02.
- **Fix:** Add `websiteId` to `form_submissions`, filled from `site_drafts.websiteId` at insert. Add `GET /admin/websites/[id]/inbox`, guarded by `websiteRole`, and an "Inbox" entry in the owner navigation.
- **Reproduce:** Sign in as a Website Admin and look for an inbox. There is none.
- **Verify:** A Website Admin sees only their own site's messages, and gets 403 for another site's.

##### FRM-03 · The address forms post to depends on an unset environment variable · **P0**
- **Status:** Requires manual configuration (Confirmed / inferred)
- **Fix status (7 Dec 2026):** **Partly fixed.** Publish and republish now warn when the form address is a local one and `CMS_PUBLIC_URL` must be set. The setting itself is still needed. See IMP-03.
- **Where:** `B/lib/forminbox.ts:19-22`; `CMS_PUBLIC_URL` is absent from `backend/.env.example`; `frontend/next.config.ts` (proxy); `docs/HANDOFF.md`
- **Now:** If `CMS_PUBLIC_URL` is not set, the form address is built from the request origin of the publish call. Behind the admin proxy that can be `localhost:3001` or an internal host.
- **Expected:** Published forms always post to the public CMS API address.
- **Missing:** A required setting, and a check at publish time.
- **Why:** The fallback is the request origin.
- **Impact:** Every form on a published site can fail silently.
- **Depends on:** —
- **Fix:** Make `CMS_PUBLIC_URL` required. Refuse to publish, with a clear message, when it is missing or not https. Add it to `.env.example` and `setup-env.mjs`.
- **Reproduce:** Publish from a local CMS, then open the committed HTML and read the form `action`.
- **Verify:** The publish gate fails when the variable is missing. The committed action uses the public host.

##### FRM-04 · Some library forms have no named fields and are always rejected · **P1**
- **Status:** Broken (Confirmed by probe)
- **Fix status (7 Dec 2026):** **Fixed (tested).** Library forms now have named fields; forms with nothing to fill are not wired. See IMP-04.
- **Where:** `B/lib/sections.ts:182` (`inp()` adds no `name`), `:590` (qx3), `:611` (kx5)
- **Now:** The posted form has no named fields, so the server answers 422 "The form was empty."
- **Expected:** Every library form sends the visitor's data.
- **Missing:** `name` attributes on these fields.
- **Why:** The HTML template omits them.
- **Impact:** Visitors on "Big headline with a form" and "Newsletter beside a photo" cannot contact the business.
- **Depends on:** —
- **Fix:** Add names (`name`, `email`, `message`). Add a unit test that every library `<form>` has at least one named field after `wireForms`.
- **Reproduce:** Insert kx5, publish, and submit the form.
- **Verify:** Run the probe script in the test results report: no "NO NAMED FIELDS" rows remain.

##### FRM-05 · GET library forms are not wired, so their data is lost · **P1**
- **Status:** Broken (Confirmed by probe)
- **Fix status (7 Dec 2026):** **Fixed (tested).** The three GET library forms now post. See IMP-04.
- **Where:** `B/lib/sectionpack-g.ts:136` (wg12 table booking), `sectionpack-c.ts:107` (wc9 newsletter), `sectionpack-d.ts:92` (wd7 search hero), `sectionpack-h.ts:86` (xc2); `B/lib/forminbox.ts:42`
- **Now:** The form sends the visitor to `contact.html?date=…&guests=…`. Nothing is stored.
- **Expected:** A booking or newsletter request reaches the owner.
- **Missing:** Wiring, or a POST method, on these forms.
- **Why:** `inboxForm` skips GET forms whose action is a site page.
- **Impact:** The restaurant "Table booking card" looks like it works but loses every request.
- **Depends on:** —
- **Fix:** Change these sections to `method="post" action=""`. In the publish check, flag any GET form that points to a non-search page.
- **Reproduce:** Insert wg12, publish, submit, then check the inbox.
- **Verify:** The probe shows 0 "NOT WIRED" rows, apart from real search forms.

##### FRM-06 · Forms do not work in preview, only after publish · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `F/components/DraftPreview.tsx:282,288` (sandbox has no `allow-forms`); `B/lib/forminbox.ts` (wiring only at publish); `docs/HANDOFF.md:44`
- **Now:** In the editor and on share previews, forms are `mailto:` or blocked.
- **Expected:** The owner can test the form before going live.
- **Missing:** A test-submit path.
- **Why:** Wiring happens only when files are sent to GitHub.
- **Impact:** Form problems are found only after launch.
- **Depends on:** —
- **Fix:** Wire share-preview HTML with a key flagged as `test`. Store test messages with `test=true`.
- **Reproduce:** Open a share preview and submit a form.
- **Verify:** A test message appears in the inbox, labelled "test".

##### FRM-07 · A deleted draft keeps receiving messages that nobody can see · **P1**
- **Status:** Broken (Confirmed)
- **Fix status (7 Dec 2026):** **Fixed (code-tested).** Messages to a deleted draft are refused with a clear answer (410). The delete prompt warns that forms will stop. See IMP-05.
- **Where:** `B/app/api/v1/forms/[key]/route.ts:40` (no `deletedAt` check); `.../inbox/route.ts:8` (filters deleted drafts out)
- **Now:** Messages are stored for a soft-deleted draft but hidden from the inbox.
- **Expected:** Either the form keeps working and the messages stay visible, or the form refuses and says so.
- **Missing:** Consistent lifecycle rules.
- **Why:** The two routes use different filters.
- **Impact:** Leads are lost silently.
- **Depends on:** FRM-08.
- **Fix:** Key the inbox by website (FRM-08), so deleting a draft no longer matters. Until then, add `isNull(deletedAt)` to the form route and return a 410 page.
- **Reproduce:** Publish, delete the draft, then submit the live form.
- **Verify:** The message is visible, or the visitor sees a clear error.

##### FRM-08 · The inbox belongs to a draft, not to a website · **P1**
- **Status:** Backend missing (Confirmed)
- **Where:** `B/db/schema.ts:288-295` (`draftId` only)
- **Now:** Imported websites that have no draft have no inbox at all. Messages are not linked to the `websites` row.
- **Expected:** One inbox per website, whatever way the site was created.
- **Missing:** `websiteId` on submissions, and a form key per website.
- **Why:** The inbox was designed for the draft pipeline.
- **Impact:** Imported or legacy sites cannot collect enquiries.
- **Depends on:** —
- **Fix:** Add `website_id` (nullable, backfilled), and sign keys as `site:<websiteId>`. Have `website-kit` wire forms too.
- **Reproduce:** Import a site using "Add website". It has no inbox.
- **Verify:** Each website has an inbox page.

##### FRM-09 · The inbox has no export, search, paging or bulk actions · **P2**
- **Status:** Partially functional (Confirmed)
- **Fix status (7 Dec 2026):** **Partly fixed.** CSV download and "Delete read" added. Search and paging: still open. See IMP-06.
- **Where:** `.../inbox/route.ts:13` (latest 500); `F/app/(admin)/drafts/[id]/inbox/page.tsx`
- **Now:** It lists the latest 500 messages and deletes one at a time.
- **Expected:** CSV export, search, a date filter, paging and bulk delete.
- **Missing:** All of the above.
- **Why:** Not built.
- **Impact:** A busy site loses older messages from view, and data cannot be moved to a CRM.
- **Depends on:** —
- **Fix:** Add `?cursor=` paging, `?q=` search on the fields' text, and `GET .../inbox.csv`.
- **Reproduce:** Seed 600 rows. Only 500 show.
- **Verify:** All rows can be reached, and the CSV opens in a spreadsheet.

##### FRM-10 · Spam protection is a single hidden honeypot field · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/lib/forminbox.ts:24,69`; `forms/[key]/route.ts:38`
- **Now:** The honeypot field plus 10 messages per 10 minutes per IP.
- **Expected:** A CAPTCHA option (Turnstile or hCaptcha), a minimum time to fill the form, and a link or keyword filter.
- **Missing:** Everything beyond the honeypot.
- **Why:** Kept minimal on purpose.
- **Impact:** Once email alerts exist (FRM-01), inbox spam floods owners.
- **Depends on:** —
- **Fix:** Add an optional Turnstile site key per website and verify it server-side in `forms/[key]`. Add a hidden `_t` timestamp.
- **Reproduce:** Post 10 scripted messages with the honeypot left empty. All are stored.
- **Verify:** Scripted posts without a token are rejected.

##### FRM-11 · No server-side validation and no visitor auto-reply · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/lib/forminbox.ts:65-76`
- **Now:** Email and phone formats are not checked on the server. `required` is enforced by the browser only.
- **Expected:** Basic validation, and a confirmation email to the visitor.
- **Missing:** Validation and the auto-reply.
- **Why:** Not built.
- **Impact:** Bad data, and visitors who are unsure the message was sent.
- **Depends on:** EML-01.
- **Fix:** Validate any field named `email` or `phone`. Add an optional auto-reply template per website.
- **Reproduce:** POST `email=abc`. It is stored.
- **Verify:** The server returns 422 with a readable message.

##### FRM-12 · No form builder, and a form's destination cannot be changed · **P1**
- **Status:** Not implemented (Confirmed)
- **Where:** `B/lib/elements.ts:448-533`; `B/lib/elementstyle.ts:165-171` (`attrs` allow-list); `docs/ai-editor-roadmap.md:374`
- **Now:** Fields can only be removed, duplicated or relabelled as generic elements. Changing between "email app" and "form service" means inserting the form again.
- **Expected:** Add or remove fields, mark them required, choose a field type, and choose where messages go.
- **Missing:** A form schema and its editor.
- **Why:** Forms are raw HTML.
- **Impact:** Customers need a developer to add a "Phone" field.
- **Depends on:** —
- **Fix:** Add `op:"form"` on the element route. Parse the `<form>`, show a field list in DraftInspector, and regenerate the markup.
- **Reproduce:** Select a form and try to add a field.
- **Verify:** A field added in the UI is stored in submissions.

##### FRM-13 · The "Sending opens your email app" note stays after publish · **P3**
- **Status:** Broken copy (Confirmed)
- **Fix status (7 Dec 2026):** **Fixed (tested).** The email-app note is replaced when the form is wired at publish. See IMP-07.
- **Where:** `B/lib/elements.ts:490`; `B/lib/forminbox.ts:50-57`
- **Now:** The published form posts to the inbox, but the note still says the email app will open.
- **Expected:** The text matches the behaviour.
- **Missing:** Updating the note during wiring.
- **Why:** `wireForms` changes only the `<form>` tag.
- **Impact:** Confuses visitors.
- **Depends on:** —
- **Fix:** Mark the note with `data-cms-mailto-note` and remove it in `wireForms`.
- **Reproduce:** Insert an "email app" form, publish, and read the page.
- **Verify:** The note is gone in the published HTML.

##### FRM-14 · After submitting, the visitor is sent to a page on the CMS domain · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/app/api/v1/forms/[key]/route.ts:13-20`
- **Now:** A normal POST shows a CMS-hosted thank-you page. The back link comes from `Referer`, which is often only the origin.
- **Expected:** The visitor stays on the site and sees a thank-you message there.
- **Missing:** A small inline submit script, or a redirect to a thank-you page on the site.
- **Why:** The site has no JS for its forms.
- **Impact:** Unbranded and jarring for visitors, and it hurts trust.
- **Depends on:** —
- **Fix:** Add `js/cms-forms.js` during wiring. It sends the form with `fetch` as JSON and shows the reply inline. Without JS, the current page remains the fallback.
- **Reproduce:** Submit a published form.
- **Verify:** The URL stays on the customer's domain.

##### FRM-15 · Changing `SESSION_SECRET` breaks every published form, and there is a weak default · **P1**
- **Status:** Requires manual code change (Confirmed)
- **Fix status (7 Dec 2026):** **Fixed (tested).** New `FORM_SIGNING_SECRET`; old keys keep working after a change. Production refuses to start without a secret. See IMP-08.
- **Where:** `B/lib/forminbox.ts:8-16`; `B/lib/sitefiles.ts:6` (`"dev-secret-change-me"` fallback)
- **Now:** Form keys and preview tokens are signed with the session secret. If it is unset, a known constant is used.
- **Expected:** A separate secret that rarely changes, and refusal to start without it.
- **Missing:** Secret separation and a startup check.
- **Why:** Convenience.
- **Impact:** Rotating the login secret after an incident takes down every contact form. The fallback lets anyone forge preview tokens.
- **Depends on:** —
- **Fix:** Add `FORM_SIGNING_SECRET`, and accept old keys during a grace period. Throw an error at startup when secrets are missing in production.
- **Reproduce:** Change `SESSION_SECRET` and submit a published form. You get 404 "not connected".
- **Verify:** Forms keep working after the session secret is rotated.

##### FRM-16 · AI builds turn search boxes into contact forms · **P2**
- **Status:** Broken (Confirmed)
- **Fix status (7 Dec 2026):** **Fixed (tested).** Search boxes are no longer turned into contact forms. See IMP-09.
- **Where:** `B/lib/contactbind.ts:137-150`
- **Now:** `bindContacts` rewrites **every** `<form>` to `mailto:`, without checking `method` or `role="search"`. Publish then wires it to the inbox.
- **Expected:** Search forms stay search forms, or are removed.
- **Missing:** A search-form check in `bindContacts`.
- **Why:** The rule targets all forms.
- **Impact:** Search terms arrive as "enquiries", and the site has no search.
- **Depends on:** COM-06.
- **Fix:** Skip forms that have `role=search`, a `type=search` input, or a `q` or `s` field.
- **Reproduce:** Build a site whose brief asks for a search bar, then inspect the form action.
- **Verify:** Unit test: search forms keep their action.

##### FRM-17 · Start Bootstrap templates keep the `sb-forms` token script · **P2 · Unverified risk**
- **Status:** Cannot verify without a browser run
- **Where:** `backend/templates/*/clean-blog/contact.html`, `landing-page`, `modern-business` (`data-sb-form-api-token="API_TOKEN"`)
- **Now:** The sb-forms JS may intercept the submit that publish rewires to the inbox.
- **Expected:** One submit handler.
- **Missing:** Removal of sb-forms during wiring.
- **Why:** Third-party template code.
- **Impact:** Forms may show "error sending".
- **Depends on:** —
- **Fix:** Remove the `sb-forms` script and `data-sb-form-api-token` in `wireForms`.
- **Reproduce:** Publish a template that uses sb-forms and submit it in a browser.
- **Verify:** The message reaches the inbox.

##### FRM-18 · File upload fields do not work · **P3**
- **Status:** Not implemented (Confirmed)
- **Where:** `B/lib/forminbox.ts:68` (non-text values are dropped); `wireForms` removes `enctype`
- **Now:** Only the file name is sent.
- **Expected:** Uploads such as a CV, a photo of the job, or a prescription.
- **Missing:** Storage of uploaded files.
- **Why:** Not built.
- **Impact:** Visitors' attachments are lost silently.
- **Depends on:** Storage (CMS-14).
- **Fix:** Accept multipart, store the file in `media` (or object storage), and link it from the submission. Enforce size and type limits.
- **Reproduce:** Add a file input and submit.
- **Verify:** The file opens from the inbox.

##### FRM-19 · Visitors can share one rate-limit bucket · **P3 · Unverified risk**
- **Status:** Cannot verify (depends on the host)
- **Where:** `B/app/api/v1/forms/[key]/route.ts:29`
- **Now:** If neither `x-real-ip` nor `x-forwarded-for` is present, the key is the literal `"local"`.
- **Expected:** A per-visitor limit.
- **Missing:** A fallback identity.
- **Why:** Header assumptions.
- **Impact:** On some hosts, the 11th visitor in 10 minutes is blocked.
- **Depends on:** —
- **Fix:** Fail open, with a global cap, when no IP is available. Log it.
- **Reproduce:** Run behind a proxy that strips both headers.
- **Verify:** Separate visitors are counted separately.

##### FRM-20 · The page a message came from is usually just "/" · **P3**
- **Status:** Partially functional (Inferred)
- **Where:** `forms/[key]/route.ts:41` (`Referer`)
- **Now:** Cross-origin requests send only the origin by default.
- **Expected:** The page the visitor was on.
- **Missing:** A hidden `_page` field.
- **Why:** Browser referrer policy.
- **Impact:** The owner cannot tell which page converts.
- **Depends on:** —
- **Fix:** In `wireForms`, add `<input type=hidden name=_page value="<path>">` and read it before `_`-prefixed fields are dropped.
- **Reproduce:** Submit from `/services.html`. The stored page is `/`.
- **Verify:** The stored page is `/services.html`.

##### FRM-21 · The shop template's cart button is wired as an inbox form · **P2**
- **Status:** Broken (Confirmed)
- **Fix status (7 Dec 2026):** **Fixed (tested).** A form with no fillable field (such as a cart button) is not wired. See IMP-04.
- **Where:** `backend/templates/shop/*/index.html` (`<form class="d-flex">` cart); `B/lib/forminbox.ts:35-43`
- **Now:** Clicking "Cart" posts an empty form, and the visitor sees "The form was empty".
- **Expected:** A cart, or no cart button.
- **Missing:** A commerce feature (COM-01), or removing the button.
- **Why:** An empty `action` counts as an inbox form.
- **Impact:** A visible error page on the shop's main action.
- **Depends on:** COM-01.
- **Fix:** Do not wire forms that have no text inputs. Remove cart forms from the shop template until commerce exists.
- **Reproduce:** Publish the shop template and click Cart.
- **Verify:** No error page is shown.

#### 3.2 Bookings, calendar and events (BKG)

##### BKG-01 · No booking or appointment system · **P1**
- **Status:** Not implemented (Confirmed)
- **Where:** `B/db/schema.ts` (no tables); `B/lib/elements.ts:456` ("booking" form kind); `B/lib/prompts.ts:13` (healthcare asks for "appointments")
- **Now:** "Booking" is a plain enquiry form that goes to the inbox (or `mailto:`).
- **Expected:**
  - Choose a service, a date and a free time slot.
  - Get an instant confirmation.
  - Cancel or reschedule.
  - The owner sees the bookings and sets their availability.
- **Missing:**
  - Services, availability rules and bookings tables.
  - A public slots API and a booking API.
  - An owner dashboard.
  - Confirmation and reminder emails.
- **Why:** Never built. Generated sites are static.
- **Impact:** The clinic, salon, gym, cleaner and restaurant sites promise "Book now" but only send an enquiry.
- **Depends on:** EML-01, JOB-01 (reminders), ACC-02.
- **Fix:** Pick **one** of two routes:
  - **A (fastest):** add a "Booking widget" element that embeds Cal.com or Calendly with the owner's link (BKG-03).
  - **B (native):** add the tables `booking_services`, `availability_rules`, `bookings` (unique on `(websiteId, resourceId, start)` to prevent double booking); `GET /api/v1/sites/[id]/slots`; `POST /bookings`; an owner page; and an email plus `.ics` attachment.
- **Reproduce:** Insert the "booking" form and submit it. You get a message, not a booking.
- **Verify:** Two people booking the same slot at the same time: one succeeds and one gets 409.

##### BKG-02 · The "Month calendar" section is hard-coded · **P2**
- **Status:** UI only (Confirmed)
- **Where:** `B/lib/sectionpack-e.ts:459-470` (we30)
- **Now:** It always shows "June" with days 1-30, always starts on Monday, and has fixed event dots.
- **Expected:** The current month, built from real events.
- **Missing:** A data source and a script.
- **Why:** Static markup.
- **Impact:** A church or school shows wrong dates.
- **Depends on:** BKG-04.
- **Fix:** Render the calendar from the events data (BKG-04) at publish, or with a small runtime script that reads `events.json`.
- **Reproduce:** Insert we30 in any month other than June.
- **Verify:** It shows the current month, with the real weekday offset.

##### BKG-03 · No embed for external scheduling tools · **P1**
- **Status:** Integration missing (Confirmed)
- **Where:** `B/lib/elements.ts:550` (`embedSrc` allow-list: YouTube, Vimeo, Instagram, TikTok, Spotify, SoundCloud, Apple)
- **Now:** Calendly, Cal.com, Acuity, OpenTable, Resy, Square and SimplyBook links are rejected.
- **Expected:** Paste a booking link and get a working widget.
- **Missing:** Allow-list entries and a "Booking" element.
- **Why:** Not added.
- **Impact:** There is no quick route to real bookings.
- **Depends on:** —
- **Fix:** Add the hosts and an element with an iframe sized for scheduling. Let the owner change the link in the inspector.
- **Reproduce:** Insert a video element using a Calendly URL. It is rejected.
- **Verify:** A Calendly link renders a booking iframe.

##### BKG-04 · No events data model · **P2**
- **Status:** Not implemented (Confirmed)
- **Where:** `B/db/schema.ts`; event sections `sections.ts:348,487`, `sectionpack-b.ts` (wb7, wb10), `sectionpack-e.ts` (we29, we33)
- **Now:** Events are static cards. Past events never disappear.
- **Expected:** Add an event with a date, time, place and link. It shows until it has passed, then moves to "past".
- **Missing:** An events table, an editor, publishing or runtime rendering, and ICS export.
- **Why:** No structured content (CMS-02).
- **Impact:** Churches, schools, gyms and venues must hand-edit HTML every week.
- **Depends on:** CMS-02, JOB-01.
- **Fix:** Use the collection model from CMS-02 with an `event` type. A nightly job republishes when an event expires.
- **Reproduce:** Add an event section, then wait until after its date.
- **Verify:** The expired event is hidden after the nightly job.

##### BKG-05 · The "Countdown" section counts up to fixed numbers · **P3**
- **Status:** UI only (Confirmed)
- **Where:** `B/lib/sectionpack-b.ts:121` (wb6; `data-count`)
- **Now:** It animates up to fixed numbers.
- **Expected:** A live countdown to a chosen date.
- **Missing:** A target-date parameter and a script.
- **Why:** It uses the count-up module.
- **Impact:** Misleading for launches and events.
- **Depends on:** —
- **Fix:** Add a `data-countdown="<ISO>"` module to the motion kit.
- **Reproduce:** Insert wb6 and reload the page. It shows the same numbers.
- **Verify:** The numbers go down toward the chosen date.

##### BKG-06 · No add-to-calendar or ICS · **P3**
- **Status:** Not implemented (Confirmed)
- **Where:** —
- **Now:** —
- **Expected:** An "Add to calendar" button on events and bookings.
- **Missing:** An ICS generator.
- **Why:** —
- **Impact:** Visitors forget events.
- **Depends on:** BKG-04.
- **Fix:** Add `GET /api/v1/sites/[id]/events/[eid].ics`.
- **Reproduce:** —
- **Verify:** The file imports into Google and Apple calendars.

#### 3.3 Video, social and external content (FEED)

##### FEED-01 · YouTube playlist and channel links are rejected · **P1**
- **Status:** Partially functional (Confirmed by probe)
- **Fix status (7 Dec 2026):** **Fixed (tested).** Playlist and `/channel/UC…` links work. `@handle` links get a clear message (they need a lookup). See IMP-10.
- **Where:** `B/lib/elements.ts:550-554` (`embedSrc`)
- **Now:** Only a single video (`watch?v=` or `youtu.be`) is accepted. `playlist?list=`, `@handle` and `/channel/UC…` are refused.
- **Expected:** Paste a playlist or channel and show its videos.
- **Missing:** Playlist embeds (`/embed/videoseries?list=`) and channel handling.
- **Why:** The regex only matches an 11-character video ID.
- **Impact:** Churches and podcasters cannot show their sermon or episode list.
- **Depends on:** For channels, FEED-02.
- **Fix:** Accept `list=` and output `youtube-nocookie.com/embed/videoseries?list=<id>`. For a channel `UC…` ID, use the uploads playlist `UU…` (a widely used convention, not a documented guarantee; needs no API key). `@handle` needs a one-time lookup (FEED-02).
- **Reproduce:** Paste a playlist URL into the video element.
- **Verify:** The playlist iframe renders.

##### FEED-02 · New YouTube uploads never appear on their own · **P2**
- **Status:** Automation missing (Confirmed)
- **Where:** No feed code anywhere; `B/lib/elements.ts:387-400` (social feed is pasted posts)
- **Now:** Videos are fixed iframes. New uploads need an editor change and a republish.
- **Expected:** "Latest videos" refreshes itself.
- **Missing:** A fetcher, a cache, and a render step.
- **Why:** No scheduler (JOB-01) and no runtime API for feeds.
- **Impact:** Video sections go stale.
- **Depends on:** JOB-01, FEED-10.
- **Fix:** Two options:
  - **No key:** the public RSS feed `youtube.com/feeds/videos.xml?channel_id=UC…` (latest 15) or the uploads-playlist embed.
  - **With a key:** YouTube Data API `playlistItems.list` (quota 1 unit per call).
  Store the results in `feed_items`. Serve them from `GET /api/v1/websites/[id]/feeds/[feedId]` and render them with `cms-content.js`, or republish from a nightly job.
- **Reproduce:** Upload a new video to the linked channel and reload the site.
- **Verify:** The new video shows within one refresh interval, and the sync status shows the time of the last success.

##### FEED-03 · Instagram is limited to embedding single public posts · **P2**
- **Status:** Partially functional (Confirmed by probe)
- **Where:** `B/lib/elements.ts:550-554`, `:387-400`
- **Now:** `/reel/<id>/` and `/p/<id>/` links embed. A profile URL is rejected. There is no account connection, no token and no refresh.
- **Expected:** Connect an account and show the latest reels and posts automatically.
- **Missing:** The Instagram API with Instagram Login (Business or Creator accounts only), OAuth, token storage and refresh (long-lived tokens last about 60 days), scheduled fetches, and a reconnect flow.
- **Why:** Not built. Personal accounts cannot use the API at all, because the Basic Display API was retired in December 2024.
- **Impact:** Social sections go stale. Any claim of "auto Instagram" today would be false.
- **Depends on:** JOB-01, INT-12 (credential store), a Meta app review.
- **Fix:** Add an `integrations` table with encrypted tokens, the OAuth callback route, a refresh job before expiry, and "Reconnect" UI showing the error. Fall back to the pasted-post element for personal accounts.
- **Reproduce:** Paste a profile URL. It is rejected.
- **Verify:** A new reel appears without editing, and an expired token shows "Reconnect" on the dashboard.

##### FEED-04 · The "Social feed" element is a hand-pasted list · **P2**
- **Status:** Requires manual updates (Confirmed)
- **Where:** `B/lib/elements.ts:343-401` (its hint says the page "cannot read your account by itself")
- **Now:** Up to 12 pasted post links. Facebook, X, Threads, Pinterest and LinkedIn become link cards.
- **Expected:** Optionally update itself.
- **Missing:** See FEED-02 and FEED-03.
- **Why:** —
- **Impact:** —
- **Depends on:** FEED-02, FEED-03.
- **Fix:** Keep it as the manual option, and add an "auto" mode once integrations exist.
- **Reproduce:** —
- **Verify:** —

##### FEED-05 · A map cannot be changed after it is inserted, and common map links are refused · **P2**
- **Status:** Partially functional (Confirmed by probe)
- **Where:** `B/lib/elements.ts:404-416`; `F/components/DraftPreview.tsx:46` (any iframe is treated as a video); `embedSrc` rejects map URLs
- **Now:** Changing a map's address means deleting and re-inserting it, or using AI "instruct". `maps.app.goo.gl` share links are refused when inserting, and `/maps/place/` links are refused by `embedSrc`.
- **Expected:** Select the map and type a new address.
- **Missing:** A map inspector op, and short-link support.
- **Why:** The inspector only knows video iframes.
- **Impact:** After moving premises, the owner needs help to fix the map.
- **Depends on:** —
- **Fix:** Detect `google.com/maps` iframes and offer an "Address" field that rebuilds `maps?q=…&output=embed`. Accept `/maps/place/<name>`. Explain that short links must be opened first.
- **Reproduce:** Select a map iframe, choose "Change video", and paste an address.
- **Verify:** The map updates, and the change survives a refresh.

##### FEED-06 · The podcast section's play buttons go nowhere, and there is no RSS · **P2**
- **Status:** UI only (Confirmed)
- **Where:** `B/lib/sectionpack-d.ts:282-284` (wd42: play links to `events.html` and `#`, fixed progress bars)
- **Now:** It looks like a player but plays nothing.
- **Expected:** Episodes come from the podcast RSS feed and play in place.
- **Missing:** An RSS reader, an `<audio>` player, and episode pages.
- **Why:** Static mock-up.
- **Impact:** A podcast website without playable episodes.
- **Depends on:** FEED-10, JOB-01.
- **Fix:** Add a "Podcast feed" source that fetches the RSS (title, enclosure URL, duration) into `feed_items`, and render `<audio controls>`. Until then, offer the Spotify or Apple embed element in place of wd42.
- **Reproduce:** Insert wd42 and click play.
- **Verify:** Audio plays, and a new episode appears after the sync.

##### FEED-07 · AI-generated sections cannot contain embeds or widgets · **P2**
- **Status:** Partially functional, by design (Confirmed)
- **Where:** `B/lib/sectiongen.ts:13-24` (removes script, iframe, object, embed, style and event handlers)
- **Now:** "Generate a video section" gives a picture with a play icon.
- **Expected:** Working embeds when the owner supplies a link.
- **Missing:** A safe placeholder that the inspector turns into an element.
- **Why:** Sanitizing for security.
- **Impact:** AI output looks functional but is not.
- **Depends on:** —
- **Fix:** Let the generator emit `<div data-cms-embed="video">`, and then prompt the owner for the link.
- **Reproduce:** Generate a "YouTube section".
- **Verify:** The placeholder asks for a link and becomes an iframe.

##### FEED-08 · No video upload or hosting · **P3**
- **Status:** Not implemented (Confirmed)
- **Where:** `B/app/api/v1/admin/media/route.ts:7` (images only); `draftassets.ts`
- **Now:** Only images can be uploaded.
- **Expected:** A short hero background video.
- **Missing:** Video storage and a CDN.
- **Why:** Pictures are stored in Postgres, which is unsuitable for video.
- **Impact:** Restricts design.
- **Depends on:** CMS-14 (object storage).
- **Fix:** Use object storage with signed uploads, plus a size cap.
- **Reproduce:** —
- **Verify:** —

##### FEED-09 · No consent banner before third-party embeds load · **P1**
- **Status:** Not implemented (Confirmed)
- **Where:** No consent code anywhere; `cloneclean.ts:18-24` removes banners from clones
- **Now:** Maps, Instagram, TikTok and Spotify iframes load straight away (YouTube uses the no-cookie domain).
- **Expected:** Embeds that set cookies wait for consent (GDPR/ePrivacy for EU and UK customers).
- **Missing:** A consent banner and click-to-load placeholders.
- **Why:** Not built.
- **Impact:** Legal exposure for customers' sites.
- **Depends on:** —
- **Fix:** Add a `consent` module to the motion kit runtime, and render third-party iframes as `data-src` until accepted. Add a per-website "Require consent" switch.
- **Reproduce:** Load a page with a map and check the cookies before any interaction.
- **Verify:** No third-party request is made before consent.

##### FEED-10 · No architecture for external content that updates itself · **P1**
- **Status:** Automation missing (Confirmed)
- **Where:** No `integrations`, `feeds` or `feed_items` tables; no scheduler (JOB-01)
- **Now:** Every piece of external content is fixed when the site is built.
- **Expected:** One shared mechanism for YouTube, podcast RSS, Instagram, Google reviews, events, menus and jobs.
- **Missing:** Sources, items, sync status, the time of the last success, the last error, retries and duplicate prevention.
- **Why:** Not built.
- **Impact:** Every "keep it fresh" request becomes developer work.
- **Depends on:** JOB-01.
- **Fix:** See ELANSTER_LIVE_UPDATE_AUDIT.md §4 (proposed design).
- **Reproduce:** —
- **Verify:** —

#### 3.4 Commerce, payments, search and visitor accounts (COM)

##### COM-01 · No product catalogue, cart or checkout · **P1**
- **Status:** Not implemented (Confirmed)
- **Where:** `B/db/schema.ts`; `B/lib/prompts.ts:11` (the e-commerce type asks for "cart and checkout"); `slotcheck.ts:214` skips cart pages
- **Now:** Product grids are static cards.
- **Expected:**
  - Products with images, price and stock.
  - Categories.
  - A cart and checkout, or at least "Buy" through a payment link.
- **Missing:** Everything in the list above.
- **Why:** Not in scope so far.
- **Impact:** A cosmetics shop cannot sell anything.
- **Depends on:** CMS-02, INT-05.
- **Fix:** Short term: a "Buy button" element that takes a Stripe Payment Link or a Shopify Buy Button. Long term: a `products` collection plus Stripe Checkout Sessions, a Stripe webhook, and an `orders` table.
- **Reproduce:** Build an "online shop" and click "Add to cart".
- **Verify:** A test-mode payment completes, and the order shows in the dashboard.

##### COM-02 · "Add to cart" and "Add to bag" buttons are dead links · **P1**
- **Status:** UI only (Confirmed)
- **Where:** `B/lib/sectionpack-g.ts:75,86,108` (→ `contact.html`); `templates/shop/*/index.html:104` (→ `#`)
- **Now:** They go to the contact page or nowhere.
- **Expected:** They add the item to a cart.
- **Missing:** COM-01.
- **Why:** —
- **Impact:** Visitors lose trust.
- **Depends on:** COM-01.
- **Fix:** Until COM-01, relabel them "Enquire" or "Buy" and link to a payment link.
- **Reproduce:** Click the button.
- **Verify:** —

##### COM-03 · Pricing "Choose plan" buttons point to `#` · **P2**
- **Status:** UI only (Confirmed)
- **Where:** `B/lib/sections.ts:600-601`, p1-p5, px3/px4; `sitecontent.ts:61-64` only fixes buttons whose label matches a page
- **Now:** `href="#"`.
- **Expected:** Go to a sign-up, a payment, or a contact page with the plan pre-filled.
- **Missing:** A CTA destination picker.
- **Why:** Library defaults.
- **Impact:** Dead buttons on gym and SaaS sites.
- **Depends on:** —
- **Fix:** When inserting, ask "Where should this button go?". Make `finalVerify` block on `#` for every draft, not only drafts with a brief (GEN-11).
- **Reproduce:** Insert p1 and click it.
- **Verify:** No `href="#"` in the published HTML.

##### COM-04 · No donations or giving · **P2**
- **Status:** Not implemented (Confirmed)
- **Where:** `B/lib/sitecontent.ts:41` (only relinks "give" labels)
- **Now:** "Give" buttons lead to a page with text.
- **Expected:** A donate button through Stripe, PayPal or a church-giving provider.
- **Missing:** A payment link element.
- **Why:** —
- **Impact:** Churches and charities cannot collect gifts.
- **Depends on:** INT-05.
- **Fix:** A "Payment / donate link" element (Stripe Payment Link, PayPal Donate, Tithe.ly).
- **Reproduce:** —
- **Verify:** —

##### COM-05 · Filter chips only filter what is already on the page · **P3**
- **Status:** Fully functional client-side (Confirmed)
- **Where:** motion kit `[data-filter]`; `sitebehaviour.ts:91` only checks `aria-pressed`
- **Now:** Works for static items.
- **Expected:** Works with managed products and portfolio items.
- **Missing:** A link to collections.
- **Why:** —
- **Impact:** Low.
- **Depends on:** CMS-02.
- **Fix:** Add `data-filter-item` attributes when rendering a collection. Extend the behaviour test to check that items really hide.
- **Reproduce:** —
- **Verify:** —

##### COM-06 · Search boxes on generated sites do nothing · **P2**
- **Status:** UI only (Confirmed)
- **Where:** `B/lib/sectionpack-d.ts:92` (wd7 → `services.html?`)
- **Now:** It goes to a page and ignores the query.
- **Expected:** Search over the site's pages and articles.
- **Missing:** A search index.
- **Why:** —
- **Impact:** A visible feature that is broken.
- **Depends on:** —
- **Fix:** At publish, write `search-index.json` (title, URL, text) and add a small client-side search module.
- **Reproduce:** Search for "hours".
- **Verify:** Results list the matching pages.

##### COM-07 · No visitor login or members area · **P3**
- **Status:** Not implemented (Confirmed)
- **Where:** `B/lib/sectionpack-b.ts:377` (sign-in text only)
- **Now:** "Sign in" text links nowhere.
- **Expected:** Optional members-only content (gym, school, church).
- **Missing:** Visitor authentication.
- **Why:** Out of scope.
- **Impact:** Only for some business types.
- **Depends on:** —
- **Fix:** Defer. Remove sign-in CTAs from generated sites until it exists.
- **Reproduce:** —
- **Verify:** —

#### 3.5 Content management and the editor (CMS)

##### CMS-01 · Website owners cannot use the visual editor · **P0**
- **Status:** Partially functional (Confirmed)
- **Where:**
  - All 20 route files under `B/app/api/v1/admin/drafts/**` (`superOnly: true`).
  - `B/lib/http.ts:11-24`.
  - `F/components/Nav.tsx:67`.
- **Now:** Only a Super Admin can:
  - edit an AI-built site,
  - manage its pages, sections and SEO,
  - read its inbox,
  - republish it.
- **Expected:** The website owner edits their own site.
- **Missing:** Website-scoped access to drafts.
- **Why:** Drafts have no owner or website scope (ACC-02). Opening the routes today would show every draft to every user.
- **Impact:** The core promise ("manage without a developer") is not available to customers.
- **Depends on:** ACC-02.
- **Fix:**
  - Give every draft a `websiteId` from the start: create a `websites` row in DRAFT state when the draft is made.
  - Replace `superOnly` with `websiteRole(user, draft.websiteId) >= WEBSITE_ADMIN` in a `draftAccess()` helper. Use it in all 20 files and in `loadDraft`.
- **Reproduce:** Sign in as a Website Admin and open `/drafts/<id>`. You get 403 and no navigation entry.
- **Verify:** The owner of site A edits site A's draft, and gets 403 on site B's.

##### CMS-02 · No structured content (collections) · **P1**
- **Status:** Not implemented (Confirmed)
- **Where:**
  - `B/db/schema.ts` has no products, services, events, team, testimonials, FAQ, pricing, opening hours, locations, gallery or menu tables.
  - `page_sections` exists but is unused (CMS-03).
  - `F/components/DraftInspector.tsx:251` ("Duplicate this item").
- **Now:** Ten products are ten HTML cards, edited one element at a time or through an AI instruction.
- **Expected:** A list editor: add, reorder, hide or delete an item, and fill in fields (name, price, photo, description). The site updates.
- **Missing:**
  - A collection data model.
  - Item editors.
  - Rendering of items into sections.
- **Why:** The editor works on raw HTML files.
- **Impact:** Every list change is slow and error-prone. Bulk changes ("raise all prices by 5%") are impossible without AI.
- **Depends on:** —
- **Fix:**
  - Add `collections(websiteId, type, schema)` and `collection_items(collectionId, position, data jsonb, visible)`.
  - Mark repeating section markup with `data-cms-collection="menu"` and `data-cms-item`. At publish (or at runtime through `cms-content.js`), render the items from a template element.
  - Start with menu, services, team, testimonials, FAQ and events.
- **Reproduce:** Try to add a sixth service on a services grid without the duplicate-element trick.
- **Verify:** An item added in the list editor appears on the live site after publish, in the right order.

##### CMS-03 · The `page_sections` table is never used · **P3**
- **Status:** Unused code (Confirmed)
- **Where:** `B/db/schema.ts:151-158` (no other references)
- **Now:** —
- **Expected:** Either removed, or used for CMS-02.
- **Missing:** —
- **Why:** Left over from an earlier design.
- **Impact:** Confuses new developers.
- **Depends on:** CMS-02.
- **Fix:** Reuse it for CMS-02 or drop it in a migration.
- **Reproduce:** `grep -r pageSections backend/src` finds only the schema.
- **Verify:** —

##### CMS-04 · Two sources of truth after publish: Pages editor vs draft editor · **P0**
- **Status:** Broken (Confirmed)
- **Where:**
  - `B/app/api/v1/admin/drafts/[id]/republish/route.ts:40-51`.
  - `B/lib/gitpublish.ts` (Pages and Blog edits are committed to the repo).
  - `B/lib/gitsync.ts:99-104`.
- **Now:** The owner edits text in **Pages**, which commits to Git. The agency later edits the **draft** and presses Republish:
  - Republish reports a conflict.
  - `force` overwrites the owner's edits.
  - Pages edits never flow back into `site_drafts.files`.
- **Expected:** One editable copy of the site.
- **Missing:** Either the draft is the single source (and Pages edits write to it), or Pages edits are merged back.
- **Why:** Two editors were built for two eras of the product.
- **Impact:** Customer edits are silently lost.
- **Depends on:** CMS-01.
- **Fix:** Once owners can use the draft editor (CMS-01), make the draft the only source for AI-built sites:
  - Route the Pages editor's text changes through `applyEdits` on the draft.
  - Have Republish commit them.
  - Keep the Pages editor for imported sites only.
- **Reproduce:**
  1. Publish a draft.
  2. Edit the hero text in Pages and publish it.
  3. Edit anything in the draft and Republish.
- **Verify:** The hero text from step 2 survives step 3.

##### CMS-05 · No favicon setting · **P2**
- **Status:** Not implemented (Confirmed)
- **Where:** `B/lib/pagemanager.ts:277` (only excluded from "unused media")
- **Now:** The favicon cannot be changed without code.
- **Expected:** Upload a favicon in Site settings.
- **Missing:** UI and an API.
- **Why:** —
- **Impact:** Sites show a generic or wrong tab icon.
- **Depends on:** —
- **Fix:** Add `op:"favicon"` on `drafts/[id]/pages`. It writes `favicon.png` (with a 32px resize through `sharp`) and adds `<link rel=icon>` to every page.
- **Reproduce:** —
- **Verify:** The new icon shows in the browser tab after publish.

##### CMS-06 · No canonical URL field for draft pages · **P3**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/lib/pagemanager.ts:86` (read-only), `:92-100`
- **Now:** Title, description, OG and noindex can be edited. The canonical URL cannot.
- **Expected:** An optional canonical URL.
- **Missing:** The field.
- **Why:** —
- **Impact:** Duplicate-content risk for SEO.
- **Depends on:** —
- **Fix:** Add `canonical` to `writeMeta`. Default it to `https://<domain>/<page>`.
- **Reproduce:** —
- **Verify:** —

##### CMS-07 · Fonts are limited to 6 system fonts · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `F/components/DraftInspector.tsx:19,215`; `B/lib/theme.ts:12`
- **Now:**
  - Each element can use one of 6 system fonts.
  - The site-wide font variables take free text, and no font is ever loaded.
- **Expected:** Pick a Google or Bunny font, and it loads.
- **Missing:** A font picker and `<link>` injection or self-hosting.
- **Why:** —
- **Impact:** Typing a font name does nothing unless the font is already installed.
- **Depends on:** —
- **Fix:** Add a curated list of about 40 fonts. On selection, download the WOFF2 files into `fonts/` (no third-party request) and write `@font-face` rules.
- **Reproduce:** Set `--heading-font: Playfair Display` on a machine without that font.
- **Verify:** The font renders on a clean device.

##### CMS-08 · Brand colours only work when the site uses theme variables · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `F/components/DraftBrandStyles.tsx:27`; `B/lib/theme.ts`
- **Now:** Cloned and template sites with hard-coded colours do not respond to the brand colour setting.
- **Expected:** Changing the brand colour recolours the site.
- **Missing:** A fallback.
- **Why:** Some HTML does not use the CSS variables.
- **Impact:** The control seems broken.
- **Depends on:** —
- **Fix:** When no variables are found, fall back to `op:"recolor"` (a site-wide hex swap), which already exists.
- **Reproduce:** Change the brand colour on a template draft.
- **Verify:** The visible colours change.

##### CMS-09 · The navigation editor cannot add custom or external links, or dropdowns · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/lib/pagemanager.ts:138-249`; `drafts/[id]/pages/route.ts:152-176`
- **Now:** Pages can be shown or hidden in the menu, relabelled and reordered.
- **Expected:**
  - Add an external link (shop, booking site).
  - Add dropdown groups.
  - Edit the footer menu.
- **Missing:** A menu model.
- **Why:** The menu is derived from the pages.
- **Impact:** Adding a "Book now" link to Calendly needs manual element editing on every page.
- **Depends on:** —
- **Fix:** Add `op:"menu-item"` (add, remove or move a custom link) and apply it to the header and footer `<nav>` on every page.
- **Reproduce:** Try to add "Shop" → `https://shop.example.com` to the menu.
- **Verify:** The link appears on all pages.

##### CMS-10 · Business details are hard-coded at build time · **P1**
- **Status:** Requires manual edits (Confirmed)
- **Where:**
  - `B/lib/contactbind.ts` (writes phone, email, address, WhatsApp and social links from the brief once).
  - `B/lib/elements.ts:435` (`[hours]` placeholder).
- **Now:** Changing the phone number means finding and editing every occurrence: header, footer, contact page, `tel:` links and the WhatsApp link.
- **Expected:** One "Business info" form (name, phone, email, address, hours, social links). Every place updates.
- **Missing:** A stored business profile, and markers on where each value is used.
- **Why:** `bindContacts` writes values into the HTML and keeps no reference.
- **Impact:** Contact details go stale. This is the most common edit owners need.
- **Depends on:** —
- **Fix:**
  - Store the profile in `site_drafts.source.business`.
  - Have `bindContacts` add `data-cms-bind="phone"` (and similar) where it writes each value.
  - Add a Site-settings panel. Saving it rewrites every bound element through `applyEdits`.
- **Reproduce:** Change the phone number. Count how many edits that takes.
- **Verify:** One save updates every `tel:`, every visible number and the WhatsApp link.

##### CMS-11 · Opening hours, prices and locations have no dedicated fields · **P1**
- **Status:** Requires manual edits (Confirmed)
- **Where:** As CMS-10. The map element takes hours and phone only when it is inserted (`elements.ts:435-436`).
- **Now:** They are free text inside the HTML.
- **Expected:** Structured hours (with holiday hours) and structured prices.
- **Missing:** Covered by CMS-02 and CMS-10.
- **Why:** —
- **Impact:** Wrong hours lead to lost visits and complaints.
- **Depends on:** CMS-02, CMS-10.
- **Fix:**
  - Add an `hours` field to the business profile.
  - Render it into a bound element.
  - Emit `openingHoursSpecification` JSON-LD (INT-03).
- **Reproduce:** —
- **Verify:** —

##### CMS-12 · AI-built sites get no blog unless the repo already has an article template · **P1**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/lib/gitpublish.ts:115-136` (warns "No article files were found"); `B/lib/pagemanager.ts:289-303` (no blog page template)
- **Now:** Articles written in Blogs are not published to an AI-built site.
- **Expected:** Every site can turn on a blog.
- **Missing:**
  - A generated `blog.html` index.
  - An `article.html` template with `id="articleApp"` in the site's style.
- **Why:** The blog pipeline was built for one existing site.
- **Impact:** Blog CMS features do not reach most new sites.
- **Depends on:** —
- **Fix:** Add a "Blog" page template in the page manager that writes both files in the site's chrome (`pagechrome.ts`). `gitpublish` then works unchanged.
- **Reproduce:**
  1. Publish an AI draft.
  2. Write and publish an article.
  3. Check the repo.
- **Verify:** The article is committed and reachable from the blog index.

##### CMS-13 · The media library is not connected to the draft editor · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `F/components/MediaPicker.tsx` (used only by Pages, RichEditor and Blog); `B/lib/draftassets.ts` (draft pictures are base64 inside `site_drafts.files`)
- **Now:** Two separate picture stores. A logo uploaded in Media cannot be picked in the editor.
- **Expected:** One library per website.
- **Missing:** A link between them.
- **Why:** Different eras of the product.
- **Impact:** Duplicate uploads, and a large `files` JSON (the docs mention 20-60 MB drafts).
- **Depends on:** CMS-14.
- **Fix:** Let DraftImages open MediaPicker, filtered by the draft's website, and copy the chosen file into the draft's `images/`.
- **Reproduce:** —
- **Verify:** —

##### CMS-14 · Media limits: images only, 3.5 MB, stored in Postgres, never optimised on the server · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:**
  - `B/app/api/v1/admin/media/route.ts:7-8,29-33`.
  - `B/db/schema.ts:84` (`bytea`).
  - `F/components/MediaPicker.tsx:7-14` (resized in the browser only).
  - `width` and `height` are never filled.
  - `BUG_TRACKER.md` OPEN-08.
- **Now:** png, jpeg, webp, gif and avif up to 3.5 MB. No SVG, PDF or video. No responsive sizes.
- **Expected:** Menus as PDF, logos as SVG, responsive images.
- **Missing:**
  - Object storage.
  - Sanitised SVG.
  - PDF support.
  - Generated sizes.
- **Why:** Stored in the database so it works on Vercel.
- **Impact:** Restaurant menu PDFs cannot be uploaded. The database grows quickly.
- **Depends on:** —
- **Fix:** Move file bytes to object storage (Supabase Storage is already the database host). Keep the metadata in `media`. Use `sharp` (already a dependency) to make 3 widths and fill width and height.
- **Reproduce:** Upload a 1 MB PDF menu. It is rejected.
- **Verify:** The PDF uploads and its link works on the live site.

##### CMS-15 · Deleting a picture that is in use breaks it on the live site · **P2**
- **Status:** Broken (Confirmed)
- **Where:** `B/app/api/v1/admin/media/[id]/route.ts:55-58` (soft delete; `/media/:id` returns 404)
- **Now:** No warning. Blog featured images break.
- **Expected:** "This image is used in 3 places". Block the delete or replace the image.
- **Missing:** A usage check.
- **Why:** —
- **Impact:** Broken images.
- **Depends on:** —
- **Fix:** Before deleting, query `blogs.featuredImageId`, `ogImageId`, blog content and page content for the id. Return 409 with the list.
- **Reproduce:**
  1. Set a featured image.
  2. Delete it from Media.
  3. Reload the article.
- **Verify:** The delete is refused with a list of usages.

##### CMS-16 · Media folders have no UI, and the list is capped at 300 with no paging · **P3**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/db/schema.ts:83`; `media/route.ts:19`
- **Now:** —
- **Expected:** Folders, search and paging.
- **Missing:** —
- **Why:** —
- **Impact:** Larger sites lose track of older pictures.
- **Depends on:** —
- **Fix:** Add `?folder=`, `?q=` and `?cursor=`.
- **Reproduce:** —
- **Verify:** —

##### CMS-17 · Two people editing the same draft overwrite each other · **P1**
- **Status:** Broken (Confirmed / inferred)
- **Where:** `B/lib/drafthistory.ts:98-113` (`commitDraft` has no version check); `B/lib/draftcache.ts` (in-process cache)
- **Now:**
  - The last write wins, silently.
  - Simultaneous commits can collide on `(draftId, seq)`, which gives a 500 (inferred).
  - On several server instances, the in-process cache can serve stale files (inferred).
- **Expected:** Changes are merged, or the second editor is warned.
- **Missing:** An optimistic version check.
- **Why:** —
- **Impact:** Owner and agency edits are lost once CMS-01 opens editing to owners.
- **Depends on:** —
- **Fix:**
  - Send the `seq` or `updatedAt` the client loaded.
  - Do the update `WHERE updated_at = $loaded` and return 409 with "reload" when it fails.
  - Show "X is also editing" using a heartbeat row.
- **Reproduce:** Open the same draft in two tabs and edit different text in each.
- **Verify:** The second save returns 409, not a silent overwrite.

##### CMS-18 · Draft history keeps 30 steps · **P3**
- **Status:** Fully functional, with a limit (Confirmed)
- **Where:** `B/lib/drafthistory.ts:18`
- **Now:** Older states are dropped.
- **Expected:** Named restore points ("before redesign").
- **Missing:** Pinning a version.
- **Why:** Storage.
- **Impact:** Low.
- **Depends on:** —
- **Fix:** Add a `pinned` flag that is excluded from pruning. Snapshot automatically at every publish.
- **Reproduce:** —
- **Verify:** —

##### CMS-19 · Changing a section's background does not adjust its text colour · **P3**
- **Status:** Partially functional (Confirmed in docs)
- **Where:** `docs/HANDOFF.md` item 11; `F/components/SectionBackground.tsx`
- **Now:** Dark text can end up on a dark background.
- **Expected:** Readable contrast automatically.
- **Missing:** —
- **Why:** —
- **Impact:** Accessibility.
- **Depends on:** —
- **Fix:** After a background change, flip the text colour when the contrast is below 4.5:1.
- **Reproduce:** —
- **Verify:** —

##### CMS-20 · Template drafts cannot use the page manager · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `drafts/[id]/pages/route.ts:165`; `drafts/[id]/route.ts:65-67`
- **Now:** A template site can only change its template answers, which rebuilds the site.
- **Expected:** The same editing as AI drafts.
- **Missing:** Conversion to an editable draft.
- **Why:** Template drafts are re-rendered from their answers.
- **Impact:** Template customers hit a wall.
- **Depends on:** —
- **Fix:** Add a "Customise freely" action that switches `kind` to `ai`, keeping the files and dropping the re-render.
- **Reproduce:** Try to add a page to a template draft.
- **Verify:** —

##### CMS-21 · The owner's Pages editor edits only text and images · **P1**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/lib/pagecontent.ts:4` (`PageField` = text); `F/app/(admin)/pages/[id]/page.tsx:102`
- **Now:** Owners on published sites can change text and `<img>` sources. They cannot change link URLs, buttons, sections, videos, maps or SEO for imported pages.
- **Expected:** Ordinary content edits, including links.
- **Missing:** Link and button fields.
- **Why:** The scanner only finds text and images.
- **Impact:** "Change the Book button to my new link" needs a developer.
- **Depends on:** CMS-01 (removes most of the need).
- **Fix:** Extend the scanner with `<a href>` fields shown as "Link".
- **Reproduce:** —
- **Verify:** —

##### CMS-22 · Restoring a page version skips the review check · **P3**
- **Status:** Minor bug (Confirmed)
- **Where:** `B/app/api/v1/admin/versions/[id]/route.ts:22-24` vs `pages/[id]/route.ts:36`
- **Now:** An Editor can restore over a page that is waiting for review.
- **Expected:** The same rule as a save.
- **Missing:** —
- **Why:** —
- **Impact:** Low.
- **Depends on:** —
- **Fix:** Apply the same `reviewState` check.
- **Reproduce:** —
- **Verify:** —

##### CMS-23 · Editing or deleting a scheduled article after its time has passed does not update Git · **P1**
- **Status:** Broken (Confirmed)
- **Fix status (7 Dec 2026):** **Fixed (tested).** Editing or deleting an article whose time has passed now updates Git. See IMP-12.
- **Where:** `B/app/api/v1/admin/blogs/[id]/route.ts:52,63` (`wasLive = status === "PUBLISHED"`)
- **Now:** A SCHEDULED article whose time has passed is live, but an edit or delete is not committed.
- **Expected:** Live means live, however the article got there.
- **Missing:** Use `livePublished()` logic here.
- **Why:** The status stays SCHEDULED for ever (JOB-03).
- **Impact:** A deleted article stays on the live site.
- **Depends on:** JOB-03.
- **Fix:** Compute `wasLive` with the same predicate as `public.ts:22-25`.
- **Reproduce:**
  1. Schedule an article 1 minute ahead on a Git site.
  2. After it goes live, delete it.
  3. Check the repo.
- **Verify:** The file is removed from the repo.

#### 3.6 Publishing, hosting and domains (PUB)

##### PUB-01 · Every customer site needs a GitHub repo created by hand · **P0**
- **Status:** Requires manual developer work (Confirmed)
- **Where:** `B/app/api/v1/admin/drafts/[id]/publish/route.ts:22-24,38`; `docs/GIT-PUBLISHING.md:29-36`
- **Now:** Publish asks for `owner/name`, which must already exist and be empty.
- **Expected:** Publish creates whatever it needs.
- **Missing:** Repo creation.
- **Why:** It uses a fine-grained token limited to existing repos.
- **Impact:** Every launch needs a developer.
- **Depends on:** PUB-02.
- **Fix:** Use a GitHub App installed on an organisation (`POST /orgs/{org}/repos`, then an installation token per repo). Create the repo as `elanster-sites/<slug>` automatically.
- **Reproduce:** Publish with a repo name that does not exist yet.
- **Verify:** Publish creates the repo and commits to it.

##### PUB-02 · One shared GitHub token for all customers, renewed by hand · **P0**
- **Status:** Requires manual developer work (Confirmed)
- **Where:** `B/lib/github.ts:7,14`; `docs/GIT-PUBLISHING.md` (90-day expiry; each repo added by hand)
- **Now:** One `GITHUB_TOKEN` env var. Adding a customer means editing the token and redeploying the CMS. When the token expires, publishing stops for everyone.
- **Expected:** Per-installation credentials that renew themselves.
- **Missing:** A GitHub App, or per-website credentials.
- **Why:** Started small.
- **Impact:** Every site stops publishing on one expiry date, and someone has to redeploy for each onboarding.
- **Depends on:** —
- **Fix:** Use GitHub App installation tokens, which are minted per call and last one hour. Store the `installationId` on `websites`.
- **Reproduce:** Let the token expire, then publish. You get a generic 500 (PUB-08).
- **Verify:** Publishing works with no token in the env.

##### PUB-03 · No hosting is set up for a site · **P0**
- **Status:** Requires manual developer work (Confirmed / inferred)
- **Where:** No Vercel or Netlify code (`backend/package.json`; only `api.github.com` is called)
- **Now:** Someone creates a Vercel project linked to the repo by hand.
- **Expected:** After Publish, the site is live at a URL.
- **Missing:** Hosting provisioning.
- **Why:** Not built.
- **Impact:** Every launch needs a developer.
- **Depends on:** PUB-01.
- **Fix:** Pick one of:
  - the Vercel REST API (create a project with the Git repository link; check the current endpoint version in Vercel docs), using a team token, storing `vercelProjectId`.
  - Serve all customer sites from one Elanster "sites" deployment with a host-based router, which removes per-site projects entirely.
- **Reproduce:** Publish a new draft. It has no live URL.
- **Verify:** A live URL comes back from Publish.

##### PUB-04 · Domains are stored as text only: no DNS, SSL or verification · **P1**
- **Status:** Not implemented (Confirmed)
- **Where:** `B/lib/http.ts` (`normDomain`); `websites.domain`
- **Now:** The domain is used for sitemap URLs and the "view live" link.
- **Expected:**
  - Connect a domain, with DNS instructions and a check.
  - SSL is issued.
  - A status is shown.
- **Missing:** Everything in the list above.
- **Why:** —
- **Impact:** A developer must configure every domain.
- **Depends on:** PUB-03.
- **Fix:**
  - the Vercel REST API project-domains endpoint (add a domain).
  - Show the required A or CNAME records.
  - Poll the domain config until it reports verified (check the current endpoint in Vercel docs).
- **Reproduce:** —
- **Verify:** —

##### PUB-05 · The owner cannot publish or republish their own site · **P1**
- **Status:** Partially functional (Confirmed)
- **Where:** `drafts/[id]/publish/route.ts:48`, `republish` (`superOnly`)
- **Now:** Only a Super Admin can publish.
- **Expected:** A Website Admin publishes, with an optional review step.
- **Missing:** Website-scoped permission.
- **Why:** As CMS-01.
- **Impact:** The agency is a bottleneck.
- **Depends on:** CMS-01, PUB-01, PUB-03.
- **Fix:** Use the same `draftAccess()` helper. Allow republish for Website Admins, and keep first-time publish for the Super Admin until PUB-01 and PUB-03 exist.
- **Reproduce:** —
- **Verify:** —

##### PUB-06 · Nothing reminds the editor that edits are not live yet · **P2**
- **Status:** Partially functional (Inferred)
- **Where:** `F/components/DraftPages.tsx:52` (Republish button)
- **Now:** Edits are saved to the draft. The live site changes only after Republish.
- **Expected:** A clear "3 unpublished changes" badge and a diff.
- **Missing:** An unpublished-changes indicator. The republish `dry` mode already computes the diff.
- **Why:** —
- **Impact:** Owners think their edit is live.
- **Depends on:** —
- **Fix:** Call `republish?dry=1` when the editor loads, and show the count in the EditorTopBar.
- **Reproduce:** —
- **Verify:** —

##### PUB-07 · "Live" is shown after a fixed 25-second countdown, not after the real deploy · **P1**
- **Status:** Broken (Confirmed)
- **Where:** `F/components/PublishProgress.tsx:10,64-67`
- **Now:** The commit succeeds, and 25 seconds later the screen says "live", even if the Vercel build failed.
- **Expected:** A real deploy status, with a link to the build log on failure.
- **Missing:** A deploy status check.
- **Why:** No hosting integration (PUB-03).
- **Impact:** False success. Broken sites go unnoticed.
- **Depends on:** PUB-03.
- **Fix:** Pick one of:
  - Poll the GitHub commit statuses or check-runs for the commit (Vercel reports to both).
  - Use the Vercel deployments API or a deploy webhook (JOB-07).
- **Reproduce:** Push a commit that breaks the build. The UI still says live.
- **Verify:** The UI shows "Deploy failed" with the reason.

##### PUB-08 · GitHub errors on publish become a generic "Server error" · **P1**
- **Status:** Broken (Confirmed)
- **Fix status (7 Dec 2026):** **Fixed (tested).** GitHub errors now give a plain reason (token, access, missing repo, conflict). See IMP-15.
- **Where:** `drafts/[id]/publish` and `republish` (no catch for `GitError`); `B/lib/http.ts:25-31`
- **Now:** A bad token, a missing repo or "branch changed" shows "Server error" (500).
- **Expected:** A clear message and a next step ("The GitHub token has expired, ask your admin").
- **Missing:** Error mapping.
- **Why:** —
- **Impact:** Problems cannot be diagnosed without server logs.
- **Depends on:** —
- **Fix:** Catch `GitError` and map 401/403/404/422 to readable 4xx answers. `gitPublish` already does this; reuse its messages.
- **Reproduce:** Set an invalid token and publish.
- **Verify:** The UI shows "GitHub refused the token".

##### PUB-09 · A first publish that fails half-way cannot be retried · **P1**
- **Status:** Broken (Confirmed order; effect inferred)
- **Where:** `drafts/[id]/publish/route.ts:38,41-42`
- **Now:** The commit happens before the `websites` row is inserted. If the insert fails, a retry is refused with "repository already has files".
- **Expected:** Retrying is always safe.
- **Missing:** Idempotency.
- **Why:** —
- **Impact:** The repo must be emptied by hand.
- **Depends on:** —
- **Fix:** Insert the website row first with `gitStatus=RUNNING`. On a retry, allow a repo whose head commit has the Elanster marker for this draft.
- **Reproduce:** Make the insert throw after the commit, for example with a duplicate slug.
- **Verify:** A retry succeeds.

##### PUB-10 · Republish can report false conflicts after a partial failure · **P2**
- **Status:** Broken (Inferred)
- **Where:** `republish/route.ts:52-53`
- **Now:** The commit happens, then `source.published` is updated. If the second step fails, the next republish sees "changed outside" and needs `force`.
- **Expected:** —
- **Missing:** Recovery.
- **Why:** —
- **Impact:** Pushes owners toward `force`, which can lose edits.
- **Depends on:** —
- **Fix:** On the next run, if the repo's head commit has a marker with this draft's last commit, adopt its SHAs.
- **Reproduce:** —
- **Verify:** —

##### PUB-11 · Git publishing can wrongly flag files as "changed outside the CMS" · **P2**
- **Status:** Broken (Inferred)
- **Where:** `B/lib/gitpublish.ts:247-251` (`git_files` upserted one by one after the commit)
- **Now:** A crash after the commit leaves `lastSha` out of date. The next run asks for "Take over".
- **Expected:** —
- **Missing:** A transaction.
- **Why:** —
- **Impact:** Confusing warnings.
- **Depends on:** —
- **Fix:** Upsert all the rows in one transaction, and compare with the commit's tree when they disagree.
- **Reproduce:** —
- **Verify:** —

##### PUB-12 · Deleting a website leaves it live, and there is no "take offline" · **P1**
- **Status:** Not implemented (Confirmed)
- **Where:** `B/app/api/v1/admin/websites/[id]/route.ts:38-44` (soft delete only); `gitpublish.ts:224` skips deleted sites
- **Now:**
  - Git sites stay online.
  - API sites fall back to their original wording.
  - Nothing tells the operator.
- **Expected:** Choose to unpublish (maintenance page), archive or delete hosting.
- **Missing:** Offline and maintenance modes.
- **Why:** —
- **Impact:** A cancelled customer's site stays live with the CMS still connected to it.
- **Depends on:** PUB-03.
- **Fix:** Add an "Offline" switch that commits a maintenance `index.html`, or pauses the Vercel project. On delete, offer to archive the repo.
- **Reproduce:** Delete a website and visit its domain.
- **Verify:** —

##### PUB-13 · Nobody is notified when publishing fails · **P1**
- **Status:** Automation missing (Confirmed)
- **Where:** `B/app/api/v1/admin/notifications/route.ts` (no Git events); `websites.gitStatus`
- **Now:** A failure is visible only to someone who opens the Websites page.
- **Expected:** A bell notice and an email to the site admins.
- **Missing:** Notification rules.
- **Why:** —
- **Impact:** Scheduled or background publishes fail silently.
- **Depends on:** EML-01.
- **Fix:** In `setStatus("FAILED")`, add a notification and send an email.
- **Reproduce:** Make a Git publish fail. No notice appears.
- **Verify:** —

##### PUB-14 · Runtime-API sites need a hand-installed script and API key · **P2**
- **Status:** Requires manual code changes (Confirmed)
- **Where:** `tools/website-kit/prepare-website.py`, `cms-config.js`, `cms-content.js`; `admin/websites/[id]/api-keys` (Super Admin only)
- **Now:** A developer runs the Python script, adds two files to the site and pastes a key.
- **Expected:** A "Connect your existing site" flow: one `<script>` snippet, a copy button, and a verify button.
- **Missing:** Self-service connection.
- **Why:** —
- **Impact:** Imported sites need a developer.
- **Depends on:** —
- **Fix:**
  - Serve `cms-content.js` from the CMS.
  - Generate the snippet with the site id and a key.
  - Reuse `websites/[id]/check` to verify it.
- **Reproduce:** —
- **Verify:** —

##### PUB-15 · Owners cannot change their site's name or domain, or manage API keys · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `admin/websites/[id]/route.ts:16,36`; `api-keys/route.ts` (Super Admin only)
- **Now:** —
- **Expected:** A basic settings page for the owner.
- **Missing:** Website-admin access to safe fields.
- **Why:** —
- **Impact:** —
- **Depends on:** —
- **Fix:** Allow Website Admins to edit `name` and `domain` (with PUB-04), and to create and revoke keys. Keep `gitRepo` for the Super Admin.
- **Reproduce:** —
- **Verify:** —

##### PUB-16 · Publish runs the Git import inside the same 60-second limit · **P2**
- **Status:** Reliability risk (Inferred)
- **Where:** `drafts/[id]/publish/route.ts:14,46`; `republish`; `B/lib/gitsync.ts` (reads up to 120 HTML files)
- **Now:** Large sites can hit the time limit.
- **Expected:** —
- **Missing:** A background step.
- **Why:** —
- **Impact:** Publish appears to fail, but the commit already went through.
- **Depends on:** JOB-04.
- **Fix:** Move `syncFromGit` to `after()` or into the job queue, and report it separately.
- **Reproduce:** —
- **Verify:** —

#### 3.7 Automation, jobs and synchronisation (JOB)

##### JOB-01 · There is no scheduler; scheduled articles reach Git sites only when someone has the CMS open · **P0**
- **Status:** Automation missing (Confirmed)
- **Fix status (7 Dec 2026):** **Partly fixed.** New protected route `/api/v1/cron/tick`. A scheduler must still be chosen and `CRON_SECRET` set. See IMP-13.
- **Where:**
  - `backend/vercel.json` (only `regions`)
  - `B/lib/gitpublish.ts:294-299` (`gitScheduledDue`)
  - Its only caller is `B/app/api/v1/admin/notifications/route.ts:82`, which `F/components/Nav.tsx:52-55` polls every 60 s.
- **Now:**
  - On a Git-published site, a scheduled article is committed only when somebody's CMS tab asks for notifications.
  - Each call handles at most 5 websites.
  - Sites that use the runtime API do show the article on time.
- **Expected:** Scheduled content goes live on time with nobody signed in.
- **Missing:** A cron job or worker.
- **Why:** None has been set up.
- **Impact:** "Publish on Sunday 6am" quietly fails on static sites. Reminders, feed refresh and expiry are all impossible (BKG, FEED).
- **Depends on:** —
- **Fix:**
  - Add a `crons` entry to `vercel.json`, e.g. every 5 minutes → `GET /api/v1/cron/tick`, protected by `CRON_SECRET`.
  - The tick runs `gitScheduledDue()` with no limit, retries failed publishes, refreshes feeds and sends reminders.
  - Move it out of the notifications GET.
- **Reproduce:**
  1. Schedule an article 10 minutes ahead on a Git site.
  2. Close every CMS tab.
  3. Check the repo after 15 minutes. The article is not there.
- **Verify:** The article is committed within one tick, with no browser open.

##### JOB-02 · A failed scheduled Git publish is never retried · **P1**
- **Status:** Broken (Confirmed)
- **Fix status (7 Dec 2026):** **Fixed in code.** The tick retries failed Git writes, at most every 10 minutes. Needs JOB-01's scheduler. See IMP-13.
- **Where:** `B/lib/gitpublish.ts:294-299` (`scheduled_at > git_at`); `setStatus` sets `git_at = now` on failure
- **Now:** After one failure the condition is false, so the article never goes live.
- **Expected:** Retry with backoff, then raise an alert.
- **Missing:** Retry state.
- **Why:** The failure timestamp is reused as the "done" marker.
- **Impact:** Content silently stays unpublished.
- **Depends on:** JOB-01, PUB-13.
- **Fix:** Track `gitOkAt` separately from `gitAt`. The due check uses `scheduled_at > git_ok_at`, with up to 5 attempts.
- **Reproduce:**
  1. Revoke the token.
  2. Let a scheduled article come due.
  3. Restore the token. The article never publishes.
- **Verify:** After the token is restored, it publishes on the next tick.

##### JOB-03 · Scheduled articles never change to PUBLISHED · **P3**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/lib/public.ts:22-25` (decided when read); `notifications/route.ts:70-73`
- **Now:**
  - The status stays SCHEDULED for ever.
  - The author never gets an "is live" notice.
  - Lists and filters show the article as scheduled.
- **Expected:** The status moves to PUBLISHED when the time comes.
- **Missing:** A state change.
- **Why:** There is no job.
- **Impact:** Confusing lists, and causes CMS-23.
- **Depends on:** JOB-01.
- **Fix:** On each tick, run `UPDATE blogs SET status='PUBLISHED', published_at=scheduled_at WHERE status='SCHEDULED' AND scheduled_at<=now()`.
- **Reproduce:** —
- **Verify:** —

##### JOB-04 · Long AI builds run in server memory, which serverless hosting can stop · **P0 (on Vercel) / P2 (on a long-running Node server)**
- **Status:** Reliability risk (Confirmed design; effect inferred)
- **Where:**
  - `B/lib/jobs.ts:46-56` (a `globalThis` Map, a promise nobody waits for)
  - `B/lib/aijob.ts:70`
  - `inspiration/[slug]/claude/route.ts:27` (`maxDuration` 60)
  - `docs/boss-brief.md:41`
- **Now:**
  - A build of several minutes keeps running after the response, inside one instance.
  - On Vercel, that instance can be frozen or recycled.
  - A progress poll can reach a different instance.
- **Expected:** Builds finish or resume reliably, and their progress is visible from anywhere.
- **Missing:**
  - A durable job queue.
  - Progress stored in the database.
  - Workers.
- **Why:** It was built for a long-running local server.
- **Impact:** Builds stop half-way, "interrupted" appears often, and AI tokens are wasted.
- **Depends on:** —
- **Fix:**
  - Add a `jobs` table (id, type, state, progress, input, output, attempts, heartbeat).
  - Pick one way to run them:
    - a worker on a long-running host (Railway/Fly), or
    - Vercel functions, each handling one step with a 300 s limit and calling the next step through `after()`.
  - Store the steps in the database. The existing Claude-mode resume logic shows the pattern.
- **Reproduce:** Start a Claude build on Vercel and poll it from another region.
- **Verify:** Kill an instance mid-build. The build resumes and finishes.

##### JOB-05 · Only "Build like Claude" can be resumed · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `inspiration/[slug]/claude/route.ts:53-93` (resume); `clone/route.ts:35` ("not running any more")
- **Now:** If clone, fresh or reference builds are interrupted, they are lost.
- **Expected:** Every long job can be resumed.
- **Missing:** —
- **Why:** —
- **Impact:** —
- **Depends on:** JOB-04.
- **Fix:** Use the job table from JOB-04.
- **Reproduce:** —
- **Verify:** —

##### JOB-06 · Some routes have a shorter time limit than the AI calls they make · **P2**
- **Status:** Reliability risk (Confirmed values)
- **Fix status (7 Dec 2026):** **Fixed (build-checked).** Section generation may now run 300 s. See IMP-14.
- **Where:** `drafts/[id]/sections/generate` (`maxDuration` 60) vs `B/lib/ai.ts:197` (120 s per call, plus retries)
- **Now:** A slow model reply gets the function killed with no message.
- **Expected:** The limits match.
- **Missing:** —
- **Why:** —
- **Impact:** "Generate section" fails at random.
- **Depends on:** —
- **Fix:** Set `maxDuration` to 300, or pass a 50 s timeout to `askAI`.
- **Reproduce:** —
- **Verify:** —

##### JOB-07 · No webhooks in either direction · **P2**
- **Status:** Not implemented (Confirmed)
- **Where:** No inbound routes for GitHub, Vercel, payment or Meta events. The only outbound mention is a comment in `elements.ts:449`.
- **Now:** —
- **Expected:**
  - Inbound: deploy status (PUB-07), GitHub push (detect outside edits early), payments (COM-01).
  - Outbound: a "new form message" webhook to Zapier, Make or a CRM.
- **Missing:**
  - Signed webhook endpoints.
  - An outbound webhook setting per website.
  - Retries.
- **Why:** —
- **Impact:** No CRM or automation connections.
- **Depends on:** JOB-01 (retries).
- **Fix:**
  - Add `POST /api/v1/hooks/{provider}` with signature checks and an idempotency table (`webhook_events(id unique)`).
  - Add `website_webhooks(url, secret, events)` with signed outbound POSTs and retries on the tick.
- **Reproduce:** —
- **Verify:** —

##### JOB-08 · No way to tell a live site that content has changed · **P3**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/lib/public.ts:17-19` (`s-maxage=30`); no `revalidatePath` anywhere
- **Now:**
  - Runtime-API sites can be up to 30 s stale.
  - Git sites wait for the host to rebuild.
- **Expected:** Acceptable for now.
- **Missing:** Purge on publish, if longer cache times are used later.
- **Why:** —
- **Impact:** Low.
- **Depends on:** —
- **Fix:** Keep the short cache. Add `revalidateTag` if the public API moves to longer caching.
- **Reproduce:** —
- **Verify:** —

#### 3.8 Email and notifications (EML)

##### EML-01 · No email provider anywhere · **P0**
- **Status:** Integration missing (Confirmed)
- **Fix status (7 Dec 2026):** **Partly fixed.** An email module now exists (Resend over HTTP, no new package). Used for form alerts only. See IMP-01.
- **Where:** `backend/package.json`; no SMTP, Resend, SendGrid or Postmark code; `BUG_TRACKER.md` OPEN-02
- **Now:** The CMS cannot send any email.
- **Expected:**
  - Form alerts
  - Password resets
  - Invites
  - Booking confirmations and reminders
  - Publish failure alerts
- **Missing:**
  - An email module
  - Sender domain setup (SPF/DKIM)
  - Templates
  - A delivery log
- **Why:** Never added.
- **Impact:** Blocks FRM-01, EML-02, EML-03, BKG-01 and PUB-13.
- **Depends on:** —
- **Fix:**
  - Add `B/lib/email.ts` with one `sendEmail({to, template, data})`, backed by Resend or SMTP (env `EMAIL_FROM`, `RESEND_API_KEY`).
  - Add an `email_log` table.
  - Send in `after()`, and retry from the tick (JOB-01).
- **Reproduce:** —
- **Verify:** A test email arrives, and the log row says "sent".

##### EML-02 · No self-service password reset · **P1**
- **Status:** Requires manual admin step (Confirmed)
- **Where:** `B/app/api/v1/admin/people/[id]/reset-password/route.ts` (Super Admin only); `RESET-PASSWORD.bat`
- **Now:** A Super Admin creates a temporary password and passes it on outside the CMS.
- **Expected:** A "Forgot password" link that emails a one-time link.
- **Missing:** A reset token table and email.
- **Why:** EML-01.
- **Impact:** Support load, and passwords shared over chat.
- **Depends on:** EML-01.
- **Fix:**
  - Add `password_resets(tokenHash, userId, expiresAt)`.
  - Add `POST /auth/forgot` (rate-limited, always answers 200) and `POST /auth/reset`.
  - Set `sessionsValidAfter`.
- **Reproduce:** —
- **Verify:** —

##### EML-03 · No invites · **P2**
- **Status:** Not implemented (Inferred)
- **Where:** `admin/people/route.ts` (GET only); signup is approval-based
- **Now:**
  1. The user signs up.
  2. They wait.
  3. A Super Admin approves them and assigns websites.
- **Expected:** An owner invites a colleague by email to their website, with a role.
- **Missing:** An invite flow.
- **Why:** —
- **Impact:** —
- **Depends on:** EML-01, ACC-01.
- **Fix:** Add an `invites` table. Accepting an invite creates the user (active) and the `website_users` row.
- **Reproduce:** —
- **Verify:** —

##### EML-04 · The bell covers only review steps · **P1**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/app/api/v1/admin/notifications/route.ts`
- **Now:** Account approvals, reviews, and "live" for PUBLISHED articles.
- **Expected:** Also:
  - New form messages
  - Publish or deploy failures
  - Failed or interrupted AI builds
  - Expiring integrations
  - New bookings
- **Missing:** These event types.
- **Why:** —
- **Impact:** Owners miss important events.
- **Depends on:** FRM-02.
- **Fix:** Add the sources to the notification builder. They are computed from existing tables.
- **Reproduce:** —
- **Verify:** —

#### 3.9 Accounts, tenancy and plans (ACC)

##### ACC-01 · No self-serve customer workspace · **P1**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/app/api/v1/auth/signup/route.ts:20` (`EDITOR`, `active:false`); `admin/people/[id]/route.ts:7-31`
- **Now:** A new user can do nothing until a Super Admin activates them and assigns websites.
- **Expected:** Sign up, create your first website, start editing.
- **Missing:**
  - Workspace (organisation) ownership
  - Onboarding
- **Why:** It is an agency tool.
- **Impact:** Cannot sell as SaaS.
- **Depends on:** ACC-02, ACC-06.
- **Fix:**
  - Add `organizations` and `organization_members`, and put `websites.organizationId` on websites.
  - Signup creates an organisation, and its first user is the org owner.
- **Reproduce:** —
- **Verify:** —

##### ACC-02 · Drafts and inboxes have no owner, so opening them to customers would expose everyone's data · **P0 (before any customer access)**
- **Status:** Tenancy risk (Confirmed)
- **Where:**
  - `B/db/schema.ts:258-268` (`createdBy` is never used as a filter)
  - `drafts/route.ts:11-16` (lists all drafts)
  - `B/lib/draftcache.ts:18-20` (`loadDraft(id)` by id only)
  - `inbox/route.ts:8`
- **Now:** It is safe only because every route is Super Admin only.
- **Expected:** Every draft belongs to a website, which belongs to an organisation.
- **Missing:** Ownership columns and checks.
- **Why:** —
- **Impact:** If `superOnly` were dropped, one customer could read another's site and messages.
- **Depends on:** —
- **Fix:**
  - Make `websiteId` required on new drafts (see CMS-01).
  - Do the access check inside `loadDraft`.
  - Add a test that loops over all draft routes as a user of a different website and expects 403 or 404.
- **Reproduce:** Read the code: no ownership check exists.
- **Verify:** The cross-tenant test passes.

##### ACC-03 · Any signed-in user can list every user's name · **P2**
- **Status:** Minor leak (Confirmed)
- **Fix status (7 Dec 2026):** **Fixed (code-tested).** Non-Super Admins see only people on their own websites. See IMP-16.
- **Where:** `B/app/api/v1/admin/users/route.ts:6-10`
- **Now:** Returns the id and name of every active user on all websites. Emails are not included.
- **Expected:** Only people on the websites you can access.
- **Missing:** A filter.
- **Why:** Built to pick an article author.
- **Impact:** Customers see each other's staff names.
- **Depends on:** —
- **Fix:** Join `website_users` with `accessibleWebsiteIds(user)`. Super Admins see everyone.
- **Reproduce:** Call it as an Editor of site A. Users of site B are listed.
- **Verify:** —

##### ACC-04 · Roles are global, not per website · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/lib/auth.ts:58-60`; `people/[id]/route.ts:22-25`; `website_users.role` exists but is not the deciding value
- **Now:** An Editor is an Editor on every site they are assigned to.
- **Expected:** Admin on one site, Editor on another.
- **Missing:** Use the per-site role.
- **Why:** —
- **Impact:** Agencies that serve several clients cannot delegate properly.
- **Depends on:** —
- **Fix:** Make `websiteRole` read `website_users.role`.
- **Reproduce:** —
- **Verify:** —

##### ACC-05 · No two-factor authentication · **P2**
- **Status:** Not implemented (Confirmed in `BUG_TRACKER.md` OPEN-01)
- **Where:** —
- **Now:** Password only.
- **Expected:** Optional TOTP, required for Super Admins.
- **Missing:** —
- **Why:** —
- **Impact:** A Super Admin compromise exposes every customer site and the GitHub token.
- **Depends on:** —
- **Fix:** Add TOTP with recovery codes.
- **Reproduce:** —
- **Verify:** —

##### ACC-06 · No billing, plans or limits · **P1**
- **Status:** Not implemented (Confirmed)
- **Where:** —
- **Now:** —
- **Expected:** Plans that limit websites, AI builds, storage and features, and take payment.
- **Missing:** Everything.
- **Why:** —
- **Impact:** Cannot charge customers or limit costs.
- **Depends on:** ACC-01.
- **Fix:** Use Stripe Billing (Checkout plus customer portal). Store `plan`, `status` and limits on the organisation. Check limits in `ratelimit.ts`.
- **Reproduce:** —
- **Verify:** —

##### ACC-07 · No AI spending cap per customer · **P1**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/lib/ratelimit.ts` (hourly counts only); `B/lib/buildestimate.ts` (estimates only)
- **Now:** Hourly limits per user. There is no monthly token or cost budget.
- **Expected:** A monthly budget per organisation, with a warning at 80%.
- **Missing:** Usage metering.
- **Why:** —
- **Impact:** One customer can run up large AI bills.
- **Depends on:** ACC-06.
- **Fix:** Log `usage(organizationId, provider, inputTokens, outputTokens, costEstimate)` in `askAI`, and refuse once the budget is used up.
- **Reproduce:** —
- **Verify:** —

#### 3.10 AI generation and site quality (GEN)

##### GEN-01 · Business-type matching sends "skincare", "pet care", "daycare" and "car care" to healthcare · **P2**
- **Status:** Broken (Confirmed)
- **Fix status (7 Dec 2026):** **Fixed (tested).** Only care words tied to health now match healthcare. See IMP-11.
- **Where:** `B/lib/prompts.ts:13` (the pattern matches the bare word `care`)
- **Now:** A skincare salon gets "treatments, doctors, insurance, patient information".
- **Expected:** Correct sections for the business.
- **Missing:** A word-boundary check.
- **Why:** The regular expression is too loose.
- **Impact:** Wrong content and wrong page structure.
- **Depends on:** —
- **Fix:** Use `\b(health ?care|medical care|patient care)\b`, and add a "beauty" type.
- **Reproduce:** Build "Glow Skincare studio". The plan uses the healthcare sections.
- **Verify:** Unit test on the type matcher.

##### GEN-02 · Most service businesses get the generic "business" plan · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/lib/prompts.ts:7-17` (8 types)
- **Now:** Gym, school, salon, cleaning, gardening and podcast all become "business". "Photography studio" becomes agency, because `studio` matches first.
- **Expected:** Section plans for each type: classes and timetable, admissions, services and prices, before/after, episodes.
- **Missing:** More types.
- **Why:** —
- **Impact:** Generic sites that need heavy editing.
- **Depends on:** —
- **Fix:** Add types matching `BIZ_TYPES` (`biztypes.ts`), and order more specific patterns first.
- **Reproduce:** —
- **Verify:** —

##### GEN-03 · No templates for podcast, café, cleaning, gardening or cosmetics · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `backend/templates/*` (23 folders); `B/lib/catalog/data.json` (has podcast, cafe and cleaning recipes; no gardening)
- **Now:** —
- **Expected:** Templates for the target business types.
- **Missing:** Those templates.
- **Why:** —
- **Impact:** —
- **Depends on:** —
- **Fix:** Use `scripts/template-factory.py` to add these 5 folders.
- **Reproduce:** —
- **Verify:** —

##### GEN-04 · The product index treats shops and podcasts as software · **P2**
- **Status:** Broken (Confirmed)
- **Where:** `B/lib/productindex.ts:102,120-121,203` (`SERVICE_KIND_RE`)
- **Now:** A cosmetics shop is asked for "7 Screens" and "5 Roles or plans".
- **Expected:** It is asked for product categories and opening hours.
- **Missing:** Checklists for retail and media.
- **Why:** —
- **Impact:** Confusing questions.
- **Depends on:** —
- **Fix:** Add `retail` and `media` kinds with their own "missing" checklists.
- **Reproduce:** —
- **Verify:** —

##### GEN-05 · The AI promises features the platform cannot deliver · **P1**
- **Status:** UI only (Confirmed)
- **Where:** `B/lib/prompts.ts:8-14` (asks for "cart and checkout", "appointments", "reservations", "giving")
- **Now:** The generated sites show these as working-looking buttons and forms.
- **Expected:** Generate only what works. Otherwise use honest CTAs ("Call to book", "Enquire").
- **Missing:** Prompt rules tied to what the platform actually supports.
- **Why:** —
- **Impact:** Visitors click features that do nothing. This is the biggest trust risk.
- **Depends on:** BKG-01, COM-01, COM-04.
- **Fix:** Add a `capabilities` object for each site (e.g. `booking: "embed:calendly"|"form"|"none"`), and feed it into the prompt and `sitecheck`.
- **Reproduce:** Build a restaurant and inspect "Reserve a table".
- **Verify:** No CTA claims to book or buy unless the matching capability is on.

##### GEN-06 · Image AI and the agent have no fallback provider · **P3**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/lib/aiimage.ts:9-16,74-83`; `B/lib/agent.ts:38-57`
- **Now:** If the one configured provider is down, the step fails. Text AI does fall back to other providers.
- **Expected:** Fall back like the text AI does.
- **Missing:** —
- **Why:** —
- **Impact:** —
- **Depends on:** —
- **Fix:** Reuse the provider list in `ai.ts`.
- **Reproduce:** —
- **Verify:** —

##### GEN-07 · Rendered checks need Chrome and do not run on Vercel · **P2**
- **Status:** Partially functional (Confirmed in docs)
- **Where:** `docs/spec-coverage.md`; `finalqa.ts`, `sitebehaviour.ts`, `rendercheck.ts`
- **Now:** In production, responsive, tap-size, broken-image and behaviour checks are skipped.
- **Expected:** The same quality gate everywhere.
- **Missing:** A browser service.
- **Why:** Serverless has no Chrome.
- **Impact:** Layout and script bugs reach customers.
- **Depends on:** JOB-04.
- **Fix:** Run checks on the worker (JOB-04), or use `@sparticuz/chromium`.
- **Reproduce:** —
- **Verify:** —

##### GEN-08 · `href="#"` dead links are only partly caught · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:**
  - `B/lib/publishcheck.ts:58-60` (blocks only when the draft has a brief)
  - `pagechecks.ts:152-154` (ignores `#`)
  - `sitecheck.ts:48` (warns only)
  - The section library contains 49 literal `href="#"`
- **Now:** Template and clone drafts can be published with dead buttons.
- **Expected:** No dead buttons on any published site.
- **Missing:** A consistent rule.
- **Why:** —
- **Impact:** Dead CTAs.
- **Depends on:** —
- **Fix:** Run the link rule from `finalVerify` for every draft. Show "Fix links" with a destination picker.
- **Reproduce:** Publish a template draft that has p1 pricing.
- **Verify:** —

##### GEN-09 · Placeholders such as `[hours]` and `[phone number]` are written into elements · **P3**
- **Status:** Partially functional (Confirmed)
- **Where:** `B/lib/elements.ts:435,521,597`
- **Now:** The publish gate blocks them unless forced.
- **Expected:** The business profile fills them in (CMS-10).
- **Missing:** —
- **Why:** —
- **Impact:** —
- **Depends on:** CMS-10.
- **Fix:** —
- **Reproduce:** —
- **Verify:** —

##### GEN-10 · GSAP effects are silently skipped when the library files are missing · **P3 · Unverified risk**
- **Status:** Cannot verify without a run
- **Where:** `B/lib/motionedit.ts:219`; `techcatalog.ts:9,56` (copied from jsDelivr, no integrity check)
- **Now:** Effects do nothing, with no warning.
- **Expected:** A warning, or the files are re-fetched.
- **Missing:** —
- **Why:** —
- **Impact:** —
- **Depends on:** —
- **Fix:** Fail the motion step with a message. Store a hash for each vendored file.
- **Reproduce:** —
- **Verify:** —

##### GEN-11 · Design checks only warn · **P3**
- **Status:** Partially functional (Confirmed in docs)
- **Where:** `docs/HANDOFF.md` item 10; `designcheck.ts`
- **Now:** —
- **Expected:** —
- **Missing:** —
- **Why:** On purpose, to avoid blocking builds.
- **Impact:** Low.
- **Depends on:** —
- **Fix:** Keep as warnings. Show them in the build report.
- **Reproduce:** —
- **Verify:** —

##### GEN-12 · Customers cannot answer the AI's "missing information" questions · **P2**
- **Status:** UI missing (Confirmed in docs)
- **Where:** `docs/HANDOFF.md:35-54`; `B/lib/productindex.ts` (makes the "missing" list)
- **Now:** The list is shown to the operator only.
- **Expected:** The customer gets a form to fill in the gaps.
- **Missing:** A customer-facing questionnaire.
- **Why:** —
- **Impact:** Thin content.
- **Depends on:** CMS-01.
- **Fix:** Turn the missing list into a form in the draft editor that saves into `source` and fills the bound fields.
- **Reproduce:** —
- **Verify:** —

#### 3.11 Integrations, compliance and security (INT, SEC)

##### INT-01 · No analytics setting · **P2**
- **Status:** Not implemented (Confirmed)
- **Where:** `cloneclean.ts:23-24` removes trackers from clones; nothing adds one
- **Now:** —
- **Expected:** Paste a GA4 measurement ID (or turn on Plausible) and see visitor numbers.
- **Missing:** A setting and script injection.
- **Why:** —
- **Impact:** Owners cannot measure their site.
- **Depends on:** FEED-09 (consent).
- **Fix:** Add a per-site `analytics` setting (GA4 ID, Plausible domain). On publish, inject the tag into every page, gated by consent.
- **Reproduce:** —
- **Verify:** —

##### INT-02 · No Search Console verification · **P3**
- **Status:** Not implemented (Confirmed)
- **Where:** —
- **Now:** —
- **Expected:** Paste the verification meta tag, or verify via DNS.
- **Missing:** A setting to store it.
- **Why:** —
- **Impact:** —
- **Depends on:** —
- **Fix:** Add a "Site verification" field that writes the meta tag into `index.html`.
- **Reproduce:** —
- **Verify:** —

##### INT-03 · Business pages have no structured data · **P2**
- **Status:** Partially functional (Confirmed)
- **Where:** `articlepage.ts:102-105` (articles only); `skills.ts:191` (prompt text only)
- **Now:** —
- **Expected:** LocalBusiness / Restaurant / Church JSON-LD with address, opening hours and phone.
- **Missing:** Generated JSON-LD.
- **Why:** —
- **Impact:** Weaker local search results.
- **Depends on:** CMS-10.
- **Fix:** Build the JSON-LD from the business profile at publish.
- **Reproduce:** —
- **Verify:** Google Rich Results Test passes.

##### INT-04 · No newsletter platform connection · **P2**
- **Status:** Integration missing (Confirmed)
- **Where:** `B/lib/sections.ts:427` (q1 is a mailto link); `elements.ts:454`
- **Now:** Subscribers land in the inbox (when the form is wired) or in an email.
- **Expected:** Subscribers are added to Mailchimp or another newsletter service, or to a CMS subscriber list with export.
- **Missing:** A subscribers table and/or a connector.
- **Why:** —
- **Impact:** Subscribers have to be copied by hand.
- **Depends on:** JOB-07 (or a direct API call).
- **Fix:** Tag newsletter forms (`data-cms-form="newsletter"`) and store them in a `subscribers` table with double opt-in (EML-01). Optionally sync to Mailchimp or Brevo using the owner's API key.
- **Reproduce:** —
- **Verify:** —

##### INT-05 · No payment provider · **P1**
- **Status:** Not implemented (Confirmed)
- **Where:** —
- **Now:** —
- **Expected:** Stripe (or PayPal) for products, donations, deposits and memberships.
- **Missing:** Everything.
- **Why:** —
- **Impact:** Blocks COM-01, COM-04 and paid bookings.
- **Depends on:** —
- **Fix:** Start with Stripe Payment Links stored per site (no webhook needed). Next, Stripe Connect so payouts go to each customer.
- **Reproduce:** —
- **Verify:** —

##### INT-06 · Cloning sites: no robots.txt check, no licence confirmation, retries around blocks · **P1**
- **Status:** Compliance risk (Confirmed)
- **Where:** `B/lib/refclone.ts:26-32` (retries 403/429/503 through curl); no robots.txt reader; `clone/route.ts:48-53` (accepts a typed URL); `docs/workflow-audit.md` C3
- **Now:** —
- **Expected:**
  - Honour robots.txt.
  - Do not retry around 403 or 429.
  - Require "I own this site or have permission".
- **Missing:** These checks.
- **Why:** —
- **Impact:** Legal and terms-of-service exposure.
- **Depends on:** —
- **Fix:** Add a robots.txt check in `netguard`, remove the curl retry on 403/429, and add a confirmation checkbox that is stored with the draft.
- **Reproduce:** —
- **Verify:** —

##### INT-07 · Stock photo credits are not shown on the site · **P2 · Unverified risk**
- **Status:** Compliance risk (Inferred)
- **Where:** `B/lib/fillimages.ts:51` (`images/CREDITS.txt`); `stockphotos.ts:76`
- **Now:** Credits are written to a text file. Unsplash photos are downloaded without the download-tracking call.
- **Expected:** Follow each source's attribution terms.
- **Missing:** —
- **Why:** —
- **Impact:** API terms breach (Unsplash).
- **Depends on:** —
- **Fix:** Call Unsplash's `download_location`, and show credits in the footer where the licence requires it.
- **Reproduce:** —
- **Verify:** —

##### INT-08 · Address-change (DNS rebinding) gap in the outbound fetch guard · **P2**
- **Status:** Security gap (Confirmed in `BUG_TRACKER.md` OPEN-07)
- **Where:** `B/lib/netguard.ts`; `curlfetch.ts` (no `--resolve`)
- **Now:** The host's address is checked and then fetched separately. The address can change in between.
- **Expected:** Fetch the exact IP address that was checked.
- **Missing:** —
- **Why:** —
- **Impact:** The server could be made to fetch internal addresses (SSRF).
- **Depends on:** —
- **Fix:** Resolve once and connect to that IP with the original Host/SNI (undici `connect` lookup, curl `--resolve`).
- **Reproduce:** —
- **Verify:** —

##### INT-09 · The sitemap needs a domain, and articles are missing from it · **P3**
- **Status:** Partially functional (Confirmed in `BUG_TRACKER.md` OPEN-11)
- **Where:** `B/lib/sitemapgen.ts:22-35`
- **Now:** —
- **Expected:** —
- **Missing:** —
- **Why:** —
- **Impact:** SEO.
- **Depends on:** PUB-04.
- **Fix:** Use the Vercel URL when no domain is set. Add article URLs.
- **Reproduce:** —
- **Verify:** —

##### INT-10 · No per-website store for API keys or tokens · **P1**
- **Status:** Backend missing (Confirmed)
- **Where:** `B/db/schema.ts` (only `api_keys`, which are the CMS's own read keys)
- **Now:** Every integration credential would have to be a global environment variable.
- **Expected:** Each website keeps its own encrypted credentials (YouTube key, Instagram token, Mailchimp key, Stripe link) with an expiry and a status.
- **Missing:** An `integrations` table and encryption.
- **Why:** —
- **Impact:** Blocks every customer integration.
- **Depends on:** —
- **Fix:** Add `integrations(websiteId, provider, config jsonb, secret_enc, status, lastSyncAt, lastError, expiresAt)`, encrypted with AES-GCM using `INTEGRATIONS_KEY`.
- **Reproduce:** —
- **Verify:** —

##### SEC-01 · An API key is committed in `backend/.env.example` · **P0**
- **Status:** Security incident (Confirmed)
- **Fix status (7 Dec 2026):** **Partly fixed.** The key is blanked in `.env.example`. It is still in Git history and must be revoked at the provider. See IMP-17.
- **Where:** `backend/.env.example` (the `OPENAI_API_KEY=gsk_…` line; the prefix suggests it is a Groq key)
- **Now:** Anyone with access to the repo can read and use the key.
- **Expected:** Example files contain empty values only.
- **Missing:** —
- **Why:** Committed by mistake.
- **Impact:** Unauthorised use of the provider account and its bills.
- **Depends on:** —
- **Fix:** Revoke the key in the provider console. Blank the line. Add secret scanning (GitHub push protection or gitleaks).
- **Reproduce:** Read the file.
- **Verify:** The old key returns 401. A scanner finds nothing.

##### SEC-02 · Signing secrets fall back to a known word · **P1**
- **Status:** Security gap (Confirmed)
- **Fix status (7 Dec 2026):** **Fixed (tested).** Production refuses to run without a real secret. See IMP-08.
- **Where:** `B/lib/sitefiles.ts:6`, `B/lib/forminbox.ts:8-16`
- **Now:** If the secret is missing, `"dev-secret-change-me"` is used.
- **Expected:** The server refuses to start in production without it.
- **Missing:** —
- **Why:** —
- **Impact:** Preview tokens and form keys could be forged.
- **Depends on:** —
- **Fix:** Throw at startup when `NODE_ENV=production` and the secret is missing. See also FRM-15.
- **Reproduce:** —
- **Verify:** —

##### SEC-03 · Backups are not verified · **P2 · Unverified risk**
- **Status:** Cannot verify (`BUG_TRACKER.md` OPEN-03)
- **Where:** —
- **Now:** All customer content, pictures (stored in the database) and form messages live in one Postgres database.
- **Expected:** Tested restores.
- **Missing:** —
- **Why:** —
- **Impact:** —
- **Depends on:** —
- **Fix:** Run a restore drill every quarter, and document the RPO and RTO.
- **Reproduce:** —
- **Verify:** —

---

### 4. Answers to the 17 final questions

**1. Which features are only visual and not functional?**
- **Booking and calendars:**
  - The booking "form" sends an enquiry, not a booking (BKG-01).
  - The month calendar is hard-coded to June (BKG-02).
  - The countdown counts up instead of down (BKG-05).
  - Event lists are static (BKG-04).
- **Shop and payments:**
  - "Add to cart" and "Add to bag" lead nowhere (COM-02).
  - Pricing "Choose plan" buttons are `#` links (COM-03).
  - "Give" and "Donate" buttons have no payment behind them (COM-04).
- **Other dead features:**
  - Search boxes (COM-06).
  - Sign-in text (COM-07).
  - Podcast player rows (FEED-06).
- **AI promises that cannot be kept:** "cart and checkout", "appointments", "reservations" and "giving" all appear on the page and do nothing (GEN-05).
- **Broken forms:** 8 of the 17 forms in the section library lose the visitor's data (FRM-04, FRM-05). The shop's cart button returns an error (FRM-21).

**2. Which features need manual code changes?**
- Connecting an existing site needs the website-kit script and an API key (PUB-14).
- Changing a map address means re-inserting the map (FEED-05).
- Adding a form field (FRM-12).
- Favicon (CMS-05).
- Custom menu links (CMS-09).
- Web fonts (CMS-07).
- Brand colours on sites without theme variables (CMS-08).
- Setting `CMS_PUBLIC_URL` and the secrets (FRM-03, FRM-15).
- Owners also need the agency for anything beyond text and images, because the visual editor is Super Admin only (CMS-01, CMS-21).

**3. Which features need manual publishing or developer setup?**
- **Setup for every site:**
  - Creating the GitHub repo (PUB-01).
  - Adding that repo to the shared token and redeploying the CMS (PUB-02).
  - Creating the hosting project (PUB-03).
  - Setting up the domain, DNS and SSL (PUB-04).
- **Every change:**
  - AI-editor changes need someone to press Republish (PUB-06).
- **Scheduled articles on Git sites:** they need a CMS tab to be open (JOB-01).
- **Recovery after failures:** "Publish to Git now" and "Take over" (PUB-11, PUB-13).

**4. Which features do not update automatically?** All external content:
- YouTube, Instagram, social feeds and podcasts (FEED-01 to FEED-06).
- Events, which never expire (BKG-04).
- Scheduled articles on Git sites (JOB-01). A failed one is never retried (JOB-02).
- Article status, which never changes to "Published" (JOB-03).
- Deploy status, which is a countdown, not a check (PUB-07).

**5. Which integrations are missing?**
- Email (EML-01).
- Payments (INT-05).
- Scheduling tools: Calendly, Cal.com (BKG-03).
- Instagram API (FEED-03).
- YouTube API or RSS (FEED-02).
- Newsletter tools: Mailchimp, Brevo (INT-04).
- Analytics (INT-01).
- Search Console (INT-02).
- Vercel and hosting (PUB-03).
- DNS (PUB-04).
- Webhooks (JOB-07).
- CRM (via JOB-07).
- Cookie consent (FEED-09).
- A per-website credential store (INT-10).

**6. Which integrations exist but are incomplete?**
- GitHub: one global token, repos created by hand (PUB-01, PUB-02).
- YouTube: single videos only (FEED-01).
- Instagram and TikTok: single public posts only (FEED-03).
- Google Maps: can be added but not changed (FEED-05).
- WhatsApp: a `wa.me` link only, set once at build time (CMS-10).
- Third-party form services: Formspree and similar, chosen at insert only (FRM-12).
- AI providers: text has fallback, images and the agent do not (GEN-06).
- Stock photos: credits are not shown (INT-07).

**7. Is the calendar a real booking system?** **No.**
- The calendar section is a hard-coded June.
- "Booking" is an enquiry form that stores a message.
- There is no availability, slots, double-booking prevention, confirmation, reminder, cancel or reschedule, owner booking list, or calendar sync (BKG-01 to BKG-06).

**8. Can YouTube content update automatically?** **No.**
- Single-video embeds work.
- Playlist and channel links are rejected (FEED-01, confirmed by the probe).
- Nothing fetches new uploads (FEED-02).
- This can be built without an API key:
  - A playlist embed, or the channel's uploads playlist, updates itself.
  - The public channel RSS feed lists the latest 15 videos.
- The YouTube Data API is needed only for richer lists and handle lookups.

**9. Can Instagram Reels update automatically?** **No.**
- Only individual public post and reel embeds work. Profile URLs are rejected (FEED-03).
- Automatic updates need the Instagram API with Instagram Login. It works only for Business or Creator accounts, and needs Meta app review, OAuth, token refresh (long-lived tokens last about 60 days) and a scheduler.
- Personal accounts are not supported by Meta's API, so pasted embeds remain the only option for them.

**10. Are forms really connected to storage and email?**
- **Storage:** yes, partly.
  - Published sites store messages in `form_submissions`, but only after publish.
  - Only Super Admins can read them.
  - The form address depends on an unset setting (FRM-02, FRM-03, FRM-06).
- **Email:** **no.** Neither the owner nor the visitor gets any email (FRM-01, EML-01).
- **Broken library forms:** 8 of the 17 lose the visitor's data.

**11. Can customers manage ordinary website content without code?**
- **Website Admins and Editors (the customers):** only through the older Pages editor (text and images) and the Blog. Everything else in the visual editor is Super Admin only (CMS-01).
- **The Super Admin:** can edit most things.
- **Still missing for anyone:**
  - Structured lists such as products, services, team members, events, menus and prices (CMS-02).
  - A single place to edit business details (CMS-10, CMS-11).
  - A form builder (FRM-12).
  - Favicon (CMS-05).
  - Fonts (CMS-07).
  - Custom menu links (CMS-09).
  - Changing a map (FEED-05).

**12. What is missing for a complete website-management CMS?** In order:
1. Owner access with tenancy: CMS-01, ACC-02.
2. Email and owner notifications: EML-01, FRM-01, FRM-02.
3. A scheduler and durable jobs: JOB-01, JOB-04.
4. Automatic repo, hosting and domain setup: PUB-01 to PUB-04.
5. One source of truth for each site: CMS-04.
6. Structured collections and business info: CMS-02, CMS-10.
7. Integrations framework (INT-10, FEED-10), with these first: booking embed, payment links, YouTube, Instagram, analytics, consent.
8. Billing, plans and AI budgets: ACC-06, ACC-07.

**13. What will customers expect but cannot use today?**
- See and answer their enquiries.
- Get an email when someone contacts them.
- Edit their own site.
- Change their phone number or opening hours once, everywhere.
- Add a product, menu item or event.
- Take bookings.
- Sell products.
- Accept donations.
- Show their latest videos and reels.
- Connect their own domain.
- See visitor numbers.
- Reset their password.
- Invite a colleague.

**14. Top 50 confirmed gaps.** See §5.1.

**15. Gaps beyond the top 50.** See §5.2: 77 more, 5 of them unverified risks.

**16. Essential release blockers.** See §6: the 13 P0 items.

**17. What to build after launch.** See §7.

---

### 5. Ranked lists

#### 5.1 Top 50 (all P0 items, then P1 by customer impact)

| # | ID | Gap | P |
|---|---|---|---|
| 1 | SEC-01 | API key committed in `.env.example` | P0 |
| 2 | CMS-01 | Owners cannot use the visual editor | P0 |
| 3 | ACC-02 | Drafts and inboxes have no owner scoping | P0 |
| 4 | EML-01 | No email provider | P0 |
| 5 | FRM-01 | No email alert for form messages | P0 |
| 6 | FRM-02 | Inbox is Super Admin only | P0 |
| 7 | FRM-03 | Form address depends on an unset `CMS_PUBLIC_URL` | P0 |
| 8 | CMS-04 | Pages editor and draft editor overwrite each other | P0 |
| 9 | JOB-01 | No scheduler | P0 |
| 10 | JOB-04 | AI jobs live in memory (unreliable on serverless) | P0 |
| 11 | PUB-01 | Repos created by hand | P0 |
| 12 | PUB-02 | One shared, expiring GitHub token | P0 |
| 13 | PUB-03 | No hosting provisioning | P0 |
| 14 | GEN-05 | AI generates booking, cart and donate features that do not work | P1 |
| 15 | FRM-04 | Library forms with no named fields (always rejected) | P1 |
| 16 | FRM-05 | GET library forms lose their data (table booking) | P1 |
| 17 | FRM-07 | Deleted draft keeps accepting hidden messages | P1 |
| 18 | FRM-08 | Inbox tied to the draft, not the website | P1 |
| 19 | FRM-15 | Rotating the secret breaks every form | P1 |
| 20 | SEC-02 | Weak fallback signing secret | P1 |
| 21 | CMS-10 | Business details hard-coded at build time | P1 |
| 22 | CMS-11 | No structured opening hours, prices or locations | P1 |
| 23 | CMS-02 | No structured collections | P1 |
| 24 | CMS-17 | No protection against simultaneous edits | P1 |
| 25 | CMS-12 | AI-built sites get no blog | P1 |
| 26 | CMS-21 | Pages editor: text and images only | P1 |
| 27 | CMS-23 | Live scheduled article: edits and deletes are not pushed | P1 |
| 28 | PUB-07 | Fake "live" countdown | P1 |
| 29 | PUB-08 | GitHub errors hidden as "Server error" | P1 |
| 30 | PUB-09 | A failed first publish cannot be retried | P1 |
| 31 | PUB-12 | Deleting a website leaves it live | P1 |
| 32 | PUB-13 | No alert when publishing fails | P1 |
| 33 | PUB-04 | No domain, DNS or SSL setup | P1 |
| 34 | PUB-05 | Owners cannot republish | P1 |
| 35 | JOB-02 | Failed scheduled publish never retried | P1 |
| 36 | EML-02 | No password reset by email | P1 |
| 37 | EML-04 | No alerts for forms, publishing or builds | P1 |
| 38 | BKG-01 | No booking system | P1 |
| 39 | BKG-03 | No Calendly or Cal.com embed | P1 |
| 40 | COM-01 | No products, cart or checkout | P1 |
| 41 | COM-02 | Dead "Add to cart" buttons | P1 |
| 42 | INT-05 | No payment provider | P1 |
| 43 | FEED-01 | YouTube playlists and channels rejected | P1 |
| 44 | FEED-09 | No consent before third-party embeds | P1 |
| 45 | FEED-10 | No framework for external content that updates itself | P1 |
| 46 | INT-10 | No per-website credential store | P1 |
| 47 | FRM-12 | No form builder | P1 |
| 48 | ACC-01 | No self-serve workspace | P1 |
| 49 | ACC-06 | No billing or plans | P1 |
| 50 | ACC-07 | No AI spending cap | P1 |

#### 5.2 Beyond the top 50

| Area | Gaps |
|---|---|
| **P1** | INT-06 |
| **P2, forms** | FRM-06, FRM-09, FRM-10, FRM-11, FRM-14, FRM-16, FRM-17*, FRM-21 |
| **P2, bookings, feeds, commerce** | BKG-02, BKG-04, FEED-02, FEED-03, FEED-04, FEED-05, FEED-06, FEED-07, COM-03, COM-04, COM-06 |
| **P2, editing and media** | CMS-05, CMS-07, CMS-08, CMS-09, CMS-13, CMS-14, CMS-15, CMS-20 |
| **P2, publishing and jobs** | PUB-06, PUB-10, PUB-11, PUB-14, PUB-15, PUB-16, JOB-05, JOB-06, JOB-07 |
| **P2, accounts** | EML-03, ACC-03, ACC-04, ACC-05 |
| **P2, AI** | GEN-01, GEN-02, GEN-03, GEN-04, GEN-07, GEN-08, GEN-12 |
| **P2, integrations and security** | INT-01, INT-03, INT-04, INT-07*, INT-08, SEC-03* |
| **P3** | FRM-13, FRM-18, FRM-19*, FRM-20, BKG-05, BKG-06, FEED-08, COM-05, COM-07, CMS-03, CMS-06, CMS-16, CMS-18, CMS-19, CMS-22, JOB-03, JOB-08, GEN-06, GEN-09, GEN-10*, GEN-11, INT-02, INT-09 |

\* = unverified risk (5 items: FRM-17, FRM-19, GEN-10, INT-07, SEC-03).

---

### 6. Release blockers (P0)

For launching to **customers who manage their own sites**:

| ID | Blocker |
|---|---|
| SEC-01 | Revoke the committed key. |
| ACC-02 + CMS-01 | Owner-scoped draft access (owners edit only their own site). |
| EML-01 + FRM-01 + FRM-02 + FRM-03 | Enquiries reach the owner: an inbox they can see, email alerts, and a correct form address. |
| CMS-04 | One source of truth, so customer edits are never lost. |
| JOB-01 | Scheduler (cron tick). |
| JOB-04 | Durable AI jobs, if hosted on Vercel. |
| PUB-01, PUB-02, PUB-03 | Automatic repo and hosting setup, or a documented operator runbook if launch stays agency-operated. |

If the first release stays **agency-operated** (Elanster staff edit for customers), CMS-01, ACC-02 and PUB-01 to PUB-03 can wait. Every other P0 still applies.

### 7. After launch (in order)

1. **Quick wins (days):**
   - FRM-04, FRM-05, FRM-13, FRM-16, FRM-21
   - FEED-01
   - GEN-01
   - CMS-23
   - JOB-02, JOB-06
   - PUB-08
   - ACC-03
   - SEC-02
2. **Owner essentials:**
   - CMS-10 / CMS-11 (business info)
   - FRM-12 (form builder)
   - CMS-05, CMS-07, CMS-09
   - FEED-05
   - PUB-06, PUB-07, PUB-15
   - EML-02, EML-03, EML-04
3. **Honest features:**
   - GEN-05 (capability flags)
   - BKG-03 (booking embed)
   - Payment-link element (INT-05 phase 1, COM-04)
   - FEED-09 (consent)
   - INT-01 (analytics)
4. **Collections:** CMS-02 with menu, services, team, testimonials, FAQ and events. Then BKG-02, BKG-04 and COM-05.
5. **Live feeds:**
   - FEED-10 / INT-10 framework
   - YouTube RSS (FEED-02)
   - Podcast RSS (FEED-06)
   - Instagram API (FEED-03)
6. **Commerce and bookings:**
   - COM-01 (Stripe Checkout + products)
   - Native BKG-01
7. **SaaS:** ACC-01, ACC-06, ACC-07, ACC-05, PUB-04.

---

## Elanster CMS: live and automatic update audit

**Date:** 7 Dec 2026
**Scope:** whether a published Elanster website can change without someone editing code or pressing Publish.
**Read with:** [ELANSTER_FUNCTIONALITY_GAP_AUDIT.md](#). The finding IDs used here are defined there.

### 1. Short answer

**Nothing on a published Elanster site updates on its own today,** except in two cases:

1. **Blog articles on runtime-API sites.**
   - These sites load `cms-content.js` from `tools/website-kit`.
   - They read published and due-scheduled articles from the public API, which is cached for up to 30 seconds (`backend/src/lib/public.ts:17-25`).
2. **Page and blog edits on Git-published sites.**
   - The CMS commits these to GitHub automatically after an editor presses Publish on the page or article (`gitAfter`, `backend/src/lib/gitpublish.ts:274-290`).
   - The host must already be set up to auto-deploy.

**Everything else needs a manual step:**
- Edits made in the AI editor go live only when someone presses Republish.
- Scheduled articles reach Git-published sites only when someone has the CMS open.
- YouTube, Instagram, podcasts, events and reviews are fixed when the site is built.

### 2. Architecture checklist

| Capability | Present? | Evidence | Gap ID |
|---|---|---|---|
| Scheduled jobs (cron) | No | `backend/vercel.json` contains only `regions`; no `.github/workflows` | JOB-01 |
| Background workers / durable queue | No | `lib/jobs.ts` and `lib/aijob.ts` keep job state in memory, in one process | JOB-04 |
| Webhooks, inbound | No | No webhook routes | JOB-07 |
| Webhooks, outbound | No | — | JOB-07 |
| Polling | Only browser polling: the bell every 60 s, publish status every 2 s | `F/components/Nav.tsx:52-55`, `PublishProgress.tsx` | JOB-01 |
| Event-driven updates | Partly: publishing a page or article triggers a Git commit through `after()` | `gitpublish.ts:274-290` | — |
| API sync with external sources | No | No fetchers for YouTube, Instagram, RSS or reviews | FEED-10 |
| Cache invalidation | Short cache only (`s-maxage=30`); no `revalidateTag` / `revalidatePath` | `public.ts:17-19` | JOB-08 |
| Database update on schedule | No: SCHEDULED articles stay SCHEDULED | `public.ts:22-25` | JOB-03 |
| Live website refresh | API sites: on the next page load. Git sites: after the host rebuilds, and the build result is never checked | `PublishProgress.tsx:10,64-67` | PUB-07 |
| Retry after a failed sync | Partly: one retry on "branch changed"; a `git_again` re-run flag; no retry after a FAILED publish | `gitpublish.ts:229-268` | JOB-02 |
| Duplicate-event prevention | Only the Git lock (`git_status='RUNNING'`, stale after 50 s) | `gitpublish.ts:229-232` | JOB-07 |
| Sync status | Git only: `websites.gitStatus/gitMessage/gitAt` | `schema.ts:42-46` | — |
| Last-updated timestamps | Git only (`gitAt`); none for external content | — | FEED-10 |
| Error notifications | Shown on the Websites page only; no bell notice, no email | `notifications/route.ts` | PUB-13, EML-04 |

### 3. Each content source

For every source, the table answers seven questions:
1. Where does the data come from?
2. How often is it updated?
3. Where is it stored?
4. How does the live site get the update?
5. What happens if the source is down?
6. What happens if the login or token expires?
7. How does the owner see and fix a problem?

| Source | 1. From | 2. Frequency | 3. Stored | 4. Reaches live site | 5. Source down | 6. Credentials expire | 7. Owner sees and fixes |
|---|---|---|---|---|---|---|---|
| **Blog articles (API sites)** | CMS DB | When read | `blogs` | `cms-content.js` fetch, cached ≤30 s | The site falls back to the text already in its HTML | API key revoked → 401 → original text shown | Not shown to the owner |
| **Blog articles (Git sites)** | CMS DB | On publish; scheduled ones only while someone has the CMS open | `blogs` + repo | Commit → host rebuild | GitHub down → FAILED, not retried | Shared token expires → every site fails, with a generic error on the draft routes | Websites page shows a red icon; "Publish to Git now" (Super Admin) |
| **Pages (owner text/image edits)** | CMS DB | On Publish | `pages.content` + repo | Commit → rebuild | As above | As above | As above |
| **AI-editor edits** | `site_drafts.files` | Only on Republish | Draft + repo | Commit → rebuild | Generic 500 (PUB-08) | Generic 500 | Super Admin only |
| **Form messages** | Visitors | Each submission | `form_submissions` | Not shown on the site | The CMS API is down → the visitor sees an error page | Changing `SESSION_SECRET` breaks every form (FRM-15) | Inbox (Super Admin only); no alert |
| **YouTube** | Video ID pasted by hand | Never | Inline iframe in the HTML | Fixed iframe; YouTube serves the video | YouTube shows its own error | n/a (no API) | Replace the link by hand, then Republish |
| **Instagram / TikTok** | Post URL pasted by hand | Never | Inline iframe | Fixed iframe | Embed shows an error | n/a | Same |
| **Social feed element** | Up to 12 pasted links | Never | Inline | Fixed | — | — | Same |
| **Google Maps** | Address typed at insert | Never | Inline iframe | Fixed | Google error | n/a (no key) | Re-insert the map (FEED-05) |
| **Events / calendar** | Hand-written HTML | Never | Inline | Fixed; past events never expire | — | — | Edit the HTML |
| **Podcast** | None (fake player) | — | — | — | — | — | — |
| **Reviews / testimonials** | Hand-written HTML | Never | Inline | Fixed | — | — | Edit the HTML |
| **Products, menus, prices, hours** | Hand-written HTML | Never | Inline | Fixed | — | — | Edit each element |

### 4. Recommended design (built on the current architecture)

1. **Tick.**
   - Add `crons: [{ path: "/api/v1/cron/tick", schedule: "*/5 * * * *" }]` to `backend/vercel.json`.
   - Protect the route with a `CRON_SECRET` header check.
   - The tick runs these jobs, each with its own row lock:
     - scheduled publish (no 5-site limit),
     - retrying failed Git publishes,
     - refreshing feeds,
     - booking reminders,
     - the email retry queue.
2. **Durable jobs.**
   - Add `jobs(id, type, websiteId, state, attempts, runAfter, heartbeat, input, output, error)`.
   - The tick and the API add jobs. A worker picks them with `FOR UPDATE SKIP LOCKED`.
   - AI builds run as resumable steps (JOB-04).
3. **Integrations.**
   - Add `integrations(websiteId, provider, config, secretEnc, status, lastSyncAt, lastOkAt, lastError, expiresAt)` (INT-10).
4. **Feed items.**
   - Add `feed_items(integrationId, externalId UNIQUE, data, publishedAt, fetchedAt)`.
   - The unique `externalId` prevents duplicates, and makes the sync safe to run twice.
5. **Delivery to the site.**
   - **API sites:** `cms-content.js` renders `[data-cms-feed="<id>"]` from `GET /api/v1/websites/{id}/feeds/{feedId}`. This is instant, needs no republish, and can use longer caching with a purge when new items arrive.
   - **Git sites:** when a feed changes, the tick queues a `gitPublish` that rewrites only the marked blocks. The existing `plan()` diff keeps these commits small.
6. **Status and alerts.**
   - Show each integration's status on a website "Connections" page:
     - "Last updated 4 min ago"
     - "Token expires in 6 days"
     - a "Reconnect" button
   - When a source fails 3 times in a row, or a token is about to expire, send a bell notice and an email (EML-01).
7. **When the source is down.** Keep showing the last good items. Never empty the section.

### 5. Calendar and booking checks

| Check | Result | ID |
|---|---|---|
| Display a booking calendar | Only a static, hard-coded "June" section | BKG-02 |
| Select available dates | No | BKG-01 |
| Select time slots | No | BKG-01 |
| Book appointments | No: the form sends an enquiry message | BKG-01 |
| Prevent double bookings | No | BKG-01 |
| Booking confirmation | No: there is no email at all | EML-01 |
| Reminder emails | No: no email and no scheduler | EML-01, JOB-01 |
| Cancel or reschedule | No | BKG-01 |
| Bookings in the dashboard | Only as inbox messages (Super Admin only) | FRM-02 |
| Sync with external calendars | No | BKG-03 |
| Update availability without code | No | BKG-01 |

**Verdict:** the calendar is visual only, and is not connected to any booking data.

### 6. YouTube checks

| Check | Result | Needs the API? |
|---|---|---|
| Paste a video URL | Yes. Rebuilt as a `youtube-nocookie` embed | No |
| Paste a playlist URL | **Rejected** (probe) | No: `embed/videoseries?list=` works without a key |
| Paste a channel URL | **Rejected** (probe) | A `UC…` ID: no (uploads playlist or RSS). An `@handle`: one API lookup |
| New uploads appear automatically | No | No: a playlist embed or RSS. Yes for richer data (views, durations) |
| Get the latest videos | No | RSS gives the latest 15 without a key |
| Thumbnails update | Only inside the embedded player | RSS includes thumbnails |
| Invalid links handled | Yes: refused with a message | — |
| Refreshed automatically | No | Needs JOB-01 |
| Owner can change the source | Yes: "Change video", but only for single videos (Super Admin only) | — |

### 7. Instagram and Reels checks

| Check | Result |
|---|---|
| Connect or configure an account | No |
| Reels display | Only single public reels pasted by hand |
| New reels or posts update automatically | No |
| Feed refreshes | No |
| Authentication | None |
| Expired tokens | Not applicable today |
| Permissions explained | Partly: the hint says the page "cannot read your account by itself" |
| API restrictions respected | Yes, because the API is not used |
| Owner can reconnect | No |

**Supported route:**
- The Instagram API with Instagram Login, for Business or Creator accounts only.
- Needs Meta app review for the `instagram_business_basic` permission.
- Long-lived tokens last about 60 days and must be refreshed by a job.
- Personal accounts cannot be connected (the Basic Display API was retired in December 2024). Keep the hand-pasted embed for them.

### 8. Other content that could update itself

| Content | Today | Practical route |
|---|---|---|
| Product catalogue | Static | CMS collection (CMS-02), or Shopify / Stripe product sync |
| Events | Static | CMS collection plus nightly expiry. Optionally import a Google Calendar ICS feed (public ICS, no OAuth) |
| News | Blog (works) | — |
| Social feeds | Hand-pasted | §4 framework, provider by provider |
| Testimonials / reviews | Static | CMS collection. Google reviews need the Places API (only 5 reviews returned) and must follow its display terms |
| Podcasts | Fake | RSS feed sync (no key) |
| Videos | Single embed | YouTube playlist or RSS |
| Portfolio | Static | CMS collection |
| Job listings | Static | CMS collection |
| Class schedules | Static | CMS collection (weekly recurring) |
| Restaurant menus | Static | CMS collection, plus PDF upload (CMS-14) |
| Announcements | Static | Collection or site-wide banner setting with start and end dates (needs JOB-01) |

---

## Elanster CMS: integration audit

**Date:** 7 Dec 2026. The finding IDs refer to [ELANSTER_FUNCTIONALITY_GAP_AUDIT.md](#).

**Classifications:**
- **Working**
- **Incomplete:** integrated, but not finished
- **UI only**
- **Needs credentials:** requires API credentials
- **Needs customer authorisation**
- **Needs webhooks**
- **Needs background jobs**
- **Not implemented**
- **Not supported:** not technically or legally supported in the current setup

**What the code depends on (confirmed):**
- Backend npm packages: `pg`, `drizzle-orm`, `bcryptjs`, `jose`, `sharp`, `sanitize-html`, `htmlparser2`, `zod`, `next`, `react`. None of them is an SDK for an external service.
- External calls in the code go to:
  - GitHub REST (`lib/github.ts`).
  - AI providers (Anthropic, Gemini, OpenAI-compatible, OpenAI images).
  - Stock-photo APIs (Openverse, Wikimedia, plus optional Pexels, Pixabay and Unsplash).
  - Pinned GitHub design-kit files.
  - jsDelivr (GSAP).
  - Reference and clone sites.

### Inventory

| Integration | Classification | What exists | What is missing | Recommended approach | IDs |
|---|---|---|---|---|---|
| **GitHub** | Incomplete | Commits through the Git Data API. Conflict detection. Lock. One retry. Status columns. | Repo creation. One shared fine-grained `GITHUB_TOKEN` that has to be renewed and extended by hand. Real error messages on the draft routes. | A GitHub App on an Elanster org. Short-lived installation tokens. Create the repo on first publish. | PUB-01, PUB-02, PUB-08 |
| **Vercel / hosting** | Not implemented | A fixed 25-second "Vercel" countdown in the UI | Project creation, deploy status, logs | Vercel REST API (projects, deployments). Or one multi-tenant "sites" deployment that routes by host name. | PUB-03, PUB-07 |
| **Domain provider / DNS / SSL** | Not implemented | `websites.domain` text, used in the sitemap | Domain add, verification, DNS help, SSL status | Vercel project-domains API, plus a DNS instructions panel | PUB-04 |
| **AI text (Anthropic, Gemini, OpenAI-compatible, queue)** | Working (needs credentials) | Fallback chain, retries, friendly errors, hourly limits | Spending budgets per customer | Usage metering per organisation | ACC-07 |
| **AI images (OpenAI, Gemini)** | Incomplete | One provider, 3 retries | Fallback to the other provider | Reuse the provider list | GEN-06 |
| **Stock photos** | Working (keys optional) | Openverse, Wikimedia, plus Pexels, Pixabay and Unsplash when keys are set | Visible credits. Unsplash download tracking. | Footer credits; call `download_location` | INT-07 |
| **Email (SMTP / Resend / SendGrid)** | Not implemented | — | Everything | `lib/email.ts` using Resend or SMTP. `email_log`. Retries on the tick. | EML-01 |
| **YouTube** | Incomplete | Single-video `youtube-nocookie` embed. Owner can change it. | Playlists, channels, latest videos, refresh | Playlist embed and public channel RSS (no key). Data API is optional. | FEED-01, FEED-02 |
| **Instagram** | Incomplete (embed only) | Single public post or reel embed | Account connection, feed, token refresh, reconnect | Instagram API with Instagram Login (Business/Creator). Needs customer authorisation, Meta app review and background jobs. | FEED-03 |
| **Facebook** | UI only | Link cards in the social-feed element | Page feed | Facebook Page Plugin iframe (no auth), or Graph API with page token (needs customer authorisation) | FEED-04 |
| **TikTok / Vimeo / Spotify / SoundCloud / Apple** | Working (embed only) | Allow-listed iframe embeds | Feeds | Podcast: RSS. Others: keep the embeds. | FEED-06 |
| **Google Maps** | Incomplete | Embed without a key, plus a "directions" link | Changing it in the editor. Short-link support. Consent. | Map inspector op. Click-to-load until consent. | FEED-05, FEED-09 |
| **Google Calendar** | Not implemented | — | Showing events, booking sync | Phase 1: public ICS URL import (no OAuth). Phase 2: OAuth two-way sync for bookings (needs customer authorisation and webhooks/push channels). | BKG-04, BKG-01 |
| **Scheduling services (Calendly, Cal.com, Acuity, SimplyBook)** | Not implemented | — | Embed element | Add hosts to `embedSrc`, plus a "Booking" element. Fastest real bookings. | BKG-03 |
| **Restaurant reservations (OpenTable, Resy)** | Not implemented | — | Widget | Same embed approach | BKG-03 |
| **Google Analytics / GTM / Plausible** | Not implemented | Trackers are *removed* from clones | Setting and injection | Per-site measurement ID, injected at publish, gated by consent | INT-01 |
| **Google Search Console** | Not implemented | sitemap.xml and robots.txt are generated | Verification | Verification meta field | INT-02 |
| **Cookie consent** | Not implemented | — | Banner, gating | Motion-kit `consent` module; iframes load from `data-src` only after consent | FEED-09 |
| **WhatsApp** | Working (link only) | `wa.me/<digits>` built from the brief | Editing it in one place; chat widget | Business-info panel (CMS-10). A floating button element. | CMS-10 |
| **Payments (Stripe / PayPal)** | Not implemented | — | Everything | 1) Payment-link element (no webhook). 2) Stripe Checkout + webhook + orders. 3) Stripe Connect for customer payouts. | INT-05, COM-01, COM-04 |
| **Third-party form services (Formspree, Web3Forms, Getform, Basin, Zapier, Make)** | Working | Allow-listed form action at insert | Changing it later | Form builder op | FRM-12 |
| **Newsletter (Mailchimp, Brevo, ConvertKit)** | Not implemented | Inbox or mailto only | Subscriber list, sync | `subscribers` table with double opt-in. Optional sync using the owner's API key (needs credentials). | INT-04 |
| **CRM (HubSpot, Pipedrive)** | Not implemented | — | Lead push | Outbound webhooks (Zapier/Make) first, native later | JOB-07 |
| **Cloud storage (Supabase Storage / S3)** | Not implemented | Images stored as Postgres `bytea` | Object storage, PDF and video | Supabase Storage, which already hosts the database | CMS-14 |
| **Google reviews** | Not implemented | — | — | Places API (key; at most 5 reviews; display terms apply). Otherwise a manual testimonials collection. | §8 of the live-update audit |
| **Per-website credential store** | Not implemented | Only the CMS's own `api_keys` | Encrypted per-site secrets | `integrations` table | INT-10 |
| **Webhooks** | Not implemented | — | In and out | Signed endpoints, idempotency table | JOB-07 |

### What blocks the integrations

- **No scheduler.** Every integration that refreshes itself needs JOB-01.
- **No credential store.** Every integration that needs a customer's own key or login needs INT-10.
- **No email.** Every integration that notifies someone needs EML-01.
- **Customers cannot reach a settings screen.** Any integration the owner connects needs CMS-01 and ACC-02 first.

### Legally or technically restricted

- **Instagram personal accounts:** no supported API. Embeds only.
- **Google reviews:** the Places API returns at most 5 reviews and has display terms. Scraping reviews is not acceptable.
- **Cloning third-party sites:** needs robots.txt, permission and licence checks (INT-06).
- **Unsplash:** attribution and download tracking are required by its API terms (INT-07).

---

## Elanster CMS: no-code management audit

**Date:** 7 Dec 2026. The finding IDs refer to [ELANSTER_FUNCTIONALITY_GAP_AUDIT.md](#).

### 1. Who can use which editor

| Editor | Who | Used for | Saves to | How changes reach the live site |
|---|---|---|---|---|
| **Visual draft editor** (`/drafts/[id]`) | **Super Admin only** (all 20 draft route files use `superOnly`) | AI- and template-built sites | `site_drafts.files` | Manual Republish |
| **Pages editor** (`/pages/[id]`) | Website Admin, Editor (Editors send changes for review) | Imported or published sites: text and `<img>` fields | `pages.content` | Automatic Git commit, or the runtime API |
| **Blog editor** (`/blogs/[id]`) | Website Admin, Editor | Articles, categories, SEO, scheduling | `blogs` | Automatic Git commit or the API. Scheduled articles: see JOB-01 |
| **Media** (`/media`) | Website Admin, Editor | Pictures for blogs and pages | `media` | Through the blog or page that uses them |
| **Website settings** (`/websites`) | Super Admin only | Name, domain, repo, API keys | `websites` | — |

**Consequence:** the customer (a Website Admin) can change text, images and articles. They cannot change anything else without asking the agency (CMS-01).

### 2. Can the owner change it without code?

Columns: **SA** = Super Admin in the draft editor. **Owner** = Website Admin through the Pages and Blog editors.

| Item | SA | Owner | How (SA path) | Manual step today, and why | Recommended customer control |
|---|---|---|---|---|---|
| Text | Yes | Yes | Double-click, Inspector, or the full text list | — | Keep as is. Open the draft editor to owners (CMS-01). |
| Images | Yes | Yes (`<img>` only) | Upload, reuse a picture, AI image | CSS background pictures can only be changed by the SA | Same |
| Videos | Yes (single video) | No | "Change video" | Owners: the agency. Playlists are rejected (FEED-01). | Owner access; accept playlists |
| Buttons / links | Yes | **No** | Inspector link section | Owner's editor has no link fields (CMS-21) | "Link" field on every button |
| Prices | Text only | Text only | Edit each element | No price field. Bulk changes are impossible (CMS-02) | Price fields in service, menu or product collections |
| Contact details | Text only, at every occurrence | Text only | Edit each occurrence | Values were written in once at build time (CMS-10) | **Business info** panel that updates every bound place |
| Opening hours | Text only | Text only | Edit each element | No hours model (CMS-11) | Weekly hours editor plus holiday hours |
| Products | Element by element | Text only | Duplicate card, then edit | No product model (CMS-02, COM-01) | Products collection |
| Services | Element by element | Text only | Same | CMS-02 | Services collection |
| Events | Element by element | Text only | Same | No events model; past events never expire (BKG-04) | Events collection, hidden automatically after the date |
| Blog posts | Yes (Blogs) | Yes | Blog editor | AI-built sites: articles are not published unless the site has an article template (CMS-12) | "Turn on blog" page template |
| Navigation | Show or hide, rename, reorder pages | No | Page manager | No external links or dropdowns (CMS-09) | Menu editor with custom links |
| Pages | Add, duplicate, delete, reorder, draft/publish | No | Page manager | Not available for template drafts (CMS-20) | Owner access |
| Sections | Add, remove, move, hide, copy, AI-generate | No | Section library | — | Owner access |
| Colours | Per element, site-wide swap, theme variables | No | Brand styles | Theme variables only work on sites built with them (CMS-08) | Fall back to the site-wide colour swap |
| Fonts | 6 system fonts; theme variables as free text | No | Inspector | No web fonts are loaded (CMS-07) | Curated font picker with self-hosted files |
| Layouts | Spacing, display, borders, drag and drop, AI restyle | No | Inspector | No grid or column editor | Section style presets |
| Social links | Edit each link | No | Inspector | Values written in at build time (CMS-10) | Business-info social list |
| SEO (title, description, OG, noindex) | Yes, per page | Pages: yes (SEO columns). Blogs: yes | Page settings | No canonical URL (CMS-06) or favicon (CMS-05) | Add both |
| Forms | Insert, remove, relabel | No | Element library | No field builder, and the destination cannot be changed (FRM-12) | Form builder |
| Booking information | Text only | Text only | — | No booking system (BKG-01) | Booking embed (BKG-03), then a native system |
| Maps | Insert only | No | Element library | Cannot change the address (FEED-05) | Address field |
| Favicon | No | No | — | Requires a code edit (CMS-05) | Upload in Site settings |
| Domain | Text field (SA) | No | Websites page | DNS, SSL and hosting are manual (PUB-03, PUB-04) | "Connect domain" wizard |
| Analytics | No | No | — | Requires a code edit (INT-01) | Measurement-ID field |

### 3. Every case that needs a developer or manual work

| # | Situation | Who has to step in | Why | How a CMS workflow can replace it | ID |
|---|---|---|---|---|---|
| 1 | Launching a new site | Developer: create the repo, extend the token, redeploy the CMS, create the Vercel project, connect the domain | No provisioning code | GitHub App, plus hosting API, plus domain wizard | PUB-01 to PUB-04 |
| 2 | Any edit beyond text and images on a published AI site | Super Admin | Draft routes are `superOnly` | Website-scoped draft access | CMS-01 |
| 3 | Making draft edits live | Super Admin presses Republish | Edits are kept in the draft until then | Owner Republish button with an "unpublished changes" badge | PUB-05, PUB-06 |
| 4 | Reading enquiries | Super Admin opens the inbox and forwards them | The inbox is Super Admin only; there is no email | Website inbox plus email alerts | FRM-01, FRM-02 |
| 5 | Changing phone, email, address or WhatsApp | Edit every occurrence | No business profile | Business-info panel | CMS-10 |
| 6 | Adding a form field or changing where a form sends to | Developer, or re-insert the form | Forms are raw HTML | Form builder | FRM-12 |
| 7 | Connecting an existing website | Developer runs `prepare-website.py`, adds JS, pastes a key | No self-service | Copy-paste snippet plus a "Verify" button | PUB-14 |
| 8 | Scheduled article on a Git site | Someone keeps the CMS open | No scheduler | Cron tick | JOB-01 |
| 9 | Publish failure | Super Admin finds it on the Websites page | No alerts | Alerts plus automatic retry | PUB-13, JOB-02 |
| 10 | Expired GitHub token | Developer renews it and redeploys | A single env token | GitHub App | PUB-02 |
| 11 | Edits clash between the Pages and draft editors | Developer resolves the repo by hand, or forces and loses edits | Two sources of truth | Draft as the single source | CMS-04 |
| 12 | Password reset | Super Admin issues a temporary password | No email | Self-service reset | EML-02 |
| 13 | Adding a user | Super Admin approves and assigns websites | No invites | Owner invites | EML-03 |
| 14 | Changing a map | Re-insert, or AI instruct | No map inspector op | Address field | FEED-05 |
| 15 | Fonts, favicon, analytics, custom menu links | Developer | Not built | Settings panels | CMS-05, CMS-07, CMS-09, INT-01 |
| 16 | Setting `CMS_PUBLIC_URL`, `SESSION_SECRET`, repo access | Operator edits env vars | Deployment configuration | Startup validation plus a setup checklist screen | FRM-03, FRM-15 |
| 17 | Database schema changes | Operator runs `SUPABASE-UPDATE.sql` / `npm run db:update` | Manual migration | Run migrations at deploy | — |
| 18 | Taking a site offline | Developer deletes the Vercel project or repo | No offline mode | Offline / maintenance switch | PUB-12 |
| 19 | Updating events, videos or reels | Edit by hand, then Republish | No collections or feeds | Collections plus feeds | CMS-02, FEED-10 |

### 4. Recommended simple customer controls (not developer settings)

Owners should get:
- **Site settings:** name, logo, favicon, colours, fonts, domain, analytics ID, consent switch.
- **Business info:** phone, email, address, hours, social links, WhatsApp. These update the whole site.
- **Content lists:** services, team, testimonials, FAQ, events, menu, products.
- **Inbox:** messages, export, notification email.
- **Connections:** booking link, payment links, YouTube, Instagram, newsletter. Each shows its status and a Reconnect button.
- **Publish:** an "unpublished changes" count, a Publish button, and the real deploy status.

Keep these for the Super Admin:
- Git repo and branch
- API keys
- AI kits
- Motion engines
- "Take over" after outside Git edits
- Clone and import

---

## Elanster CMS: feature gaps by business type

**Date:** 7 Dec 2026. The finding IDs refer to [ELANSTER_FUNCTIONALITY_GAP_AUDIT.md](#).

**How a business is classified today (confirmed).** There are four separate type systems, and they do not share keys:
1. **`BIZ_TYPES`** (`lib/biztypes.ts`, 50 types). Used only to filter the gallery.
2. **Hand-made templates** (`backend/templates/`, 23 folders). Each has 4 pages: index, about, services, contact.
3. **Recipe catalog** (`lib/catalog/data.json`). Every recipe also produces the same 4 pages.
4. **AI site types** (`lib/prompts.ts:7-17`, 8 types). Anything else falls back to "business".

**Applies to every type below:**
- Contact and enquiry forms store messages in the inbox after publish, but only the Super Admin can read them and nobody is emailed (FRM-01, FRM-02).
- Generated sites have no structured content (CMS-02) and no single business-info panel (CMS-10).

**Labels used in the tables:**
- **E** = essential. **O** = optional.
- **Works** = functional today. **Static** = visual only. **Form** = an enquiry form to the inbox. **None** = not offered.

---

### Cosmetics shop
- **AI type:** "ecommerce" (the prompt asks for "cart and checkout").
- **Template:** `shop` (one Bootstrap shop page). There is no cosmetics template.
- **Wrong type:** "skincare" matches **healthcare** (GEN-01).
- **Product index:** treats a shop as software (GEN-04).

| Need | E/O | Today | Gap |
|---|---|---|---|
| Products, images, categories | E | Static cards | CMS-02, COM-01 |
| Prices | E | Text | CMS-02 |
| Stock information | O | None | COM-01 |
| Cart and checkout | E if selling online | Dead buttons; the cart form errors | COM-01, COM-02, FRM-21 |
| Payments | E if selling online | None | INT-05 |
| Product filters | O | Client-side filter of static rows only | COM-05 |
| Store hours and location | E | Text, plus a map element | CMS-11, FEED-05 |
| Instagram | O | Single post embeds | FEED-03 |

**Minimum viable:** a products collection, plus a Stripe Payment Link or Shopify Buy Button for each product.

### Church
- **Templates:** `church` (10 styles).
- **AI type:** church, with sections for service times, sermons, events and giving.

| Need | E/O | Today | Gap |
|---|---|---|---|
| Service schedule | E | Text | CMS-11 |
| Events | E | Static cards; the calendar is hard-coded to June | BKG-02, BKG-04 |
| Ministries | E | Static | CMS-02 |
| Sermons (video or audio) | E | Single YouTube video; playlists rejected; podcast rows are fake | FEED-01, FEED-02, FEED-06 |
| Livestream | O | YouTube or Vimeo embed | — |
| Prayer requests | O | Only through a general form; the template contact page has no form | FRM-12 |
| Donations | O | "Give" buttons with no payment behind them | COM-04, INT-05 |
| Newsletter | O | Inbox or mailto | INT-04 |

### Gym
- **Template:** `gym`. Classes and plans are entered as plain lists.
- **AI type:** "business".

| Need | E/O | Today | Gap |
|---|---|---|---|
| Classes and timetable | E | Static | CMS-02 |
| Trainers | E | Static | CMS-02 |
| Memberships and pricing | E | Static. "Choose" buttons link to `#` | COM-03 |
| Class booking | O | Form | BKG-01, BKG-03 |
| Membership payments | O | None | INT-05 |
| Members area | O | None | COM-07 |

### Restaurant / café
- **Templates:** `restaurant`. There is no café folder.
- **AI type:** restaurant, with menu sections d1-d4.

| Need | E/O | Today | Gap |
|---|---|---|---|
| Menu and prices | E | Static HTML; PDF menus cannot be uploaded | CMS-02, CMS-14 |
| Opening hours | E | Text | CMS-11 |
| Reservations | E | "Table booking card" **loses the data**; the booking form only sends an enquiry | FRM-05, BKG-01, BKG-03 |
| Location / map | E | Map element; cannot be changed afterwards | FEED-05 |
| Online ordering | O | None | COM-01 |
| Reviews | O | Static | CMS-02 |

### School
- **Template:** `school` (a programs list).
- **AI type:** "business".

| Need | E/O | Today | Gap |
|---|---|---|---|
| Programs and admissions | E | Static; enquiries by form | CMS-02 |
| Events / term calendar | E | Static | BKG-04 |
| News | E | Blog (only if the site has an article template) | CMS-12 |
| Staff | O | Static | CMS-02 |
| Parent login | O | None | COM-07 |

### Clinic
- **Template:** `clinic`.
- **AI type:** healthcare (asks for appointments and insurance).

| Need | E/O | Today | Gap |
|---|---|---|---|
| Appointments | E | Booking form with a date field only | BKG-01, BKG-03 |
| Doctors | E | Static | CMS-02 |
| Treatments | E | Static | CMS-02 |
| Hours and location | E | Text | CMS-11 |
| Patient forms with uploads | O | Not supported | FRM-18 |
| Privacy | E | No consent banner; no special handling of health data | FEED-09 |

### Photographer
- **Template:** `photography`.
- **AI type:** portfolio. Note that "photography studio" is classified as **agency** (GEN-02).

| Need | E/O | Today | Gap |
|---|---|---|---|
| Galleries | E | Works (static, with lightbox) | Adding photos means editing the draft (CMS-01) |
| Packages | E | Static | CMS-02 |
| Booking a shoot | O | Form | BKG-03 |
| Client proofing | O | None | — |

### Cleaning service
- **No template folder.** Catalog recipe only. AI type "business".

| Need | E/O | Today | Gap |
|---|---|---|---|
| Services and prices | E | Static | CMS-02 |
| Quote request | E | Quote form to the inbox | FRM-01 |
| Booking | O | Form | BKG-01, BKG-03 |
| Service area | O | Text | CMS-10 |
| Reviews | O | Static | CMS-02 |

### Salon
- **Template:** `salon`.
- **AI type:** "business". "Skincare salon" is classified as healthcare (GEN-01).

| Need | E/O | Today | Gap |
|---|---|---|---|
| Services and prices | E | Static | CMS-02 |
| Appointments | E | Form | BKG-01, BKG-03 |
| Stylists | O | Static | CMS-02 |
| Gift cards / products | O | None | COM-01 |
| Instagram | O | Single post embeds | FEED-03 |

### Gardening service
- **No template and no catalog recipe.** AI type "business".

| Need | E/O | Today | Gap |
|---|---|---|---|
| Services | E | Static | CMS-02, GEN-03 |
| Quote request | E | Form | FRM-01 |
| Gallery (before and after) | O | Static | CMS-02 |
| Seasonal announcements | O | Static | JOB-01 |

### Podcast
- **No template folder.** Catalog recipe only, and its "Listen now" button goes to the contact page. AI type "business". The product index treats it as software (GEN-04).

| Need | E/O | Today | Gap |
|---|---|---|---|
| Episodes from RSS | E | **Fake player rows** | FEED-06 |
| Audio player | E | Spotify, SoundCloud or Apple embed only | FEED-06 |
| Video episodes | O | Single YouTube video | FEED-01 |
| Subscribe links | E | Links | — |
| Newsletter | O | Inbox | INT-04 |
| Sponsors | O | Static | — |

---

### Summary

| Need | Types that need it | Status |
|---|---|---|
| Structured lists (services, menu, team, events) | All 12 | **Missing** (CMS-02) |
| Business info and hours | All 12 | **Manual** (CMS-10, CMS-11) |
| Enquiry inbox plus email | All 12 | **Partial**: stored, but not visible to the owner and no email |
| Bookings / appointments | Clinic, salon, gym, restaurant, cleaning, photographer | **Missing** (BKG-01, BKG-03) |
| Payments | Shop, church, gym | **Missing** (INT-05) |
| Events / calendar | Church, school, gym | **Static** (BKG-02, BKG-04) |
| Video / audio feeds | Church, podcast | **Partial** (FEED-01, FEED-02, FEED-06) |
| Missing templates | Café, cleaning, gardening, podcast, cosmetics | GEN-03 |
| Correct type detection | Salon, skincare, gym, school, photographer, podcast | GEN-01, GEN-02 |

---

## Elanster CMS: functionality test results

**Date:** 7 Dec 2026
**Branch:** `dev_hensalin` at `502fc2c`
**Finding IDs:** defined in the functionality gap audit section of this file.

### 1. What was run, and what was not

| Kind | Run? | Notes |
|---|---|---|
| Backend unit tests (`npm test` = `tsx --test tests/*.test.ts`, 85 files) | **Yes** | **448 passed, 0 failed, 0 skipped** (about 102 s). These cover builder and editor helpers. They do not cover the flows in this audit (forms reaching an owner, bookings, feeds, publishing to real hosting). |
| Read-only probe of real code (forms, embed URLs) | **Yes** | See §2. It imports `SECTION_LIBRARY`, `wireForms` and `embedSrc`, makes no network calls and writes nothing. |
| Code-path tracing (UI → API → library → DB) | **Yes** | Four parallel read-only traces, with key claims re-checked by hand (§3). |
| Running the CMS (`START-CMS.bat`) | **No** | `backend/.env.local` was created in this session but has no database credentials, so `db:update` and the server cannot connect. |
| Browser tests of generated sites | **No** | Needs a running CMS and a draft. |
| Publishing to GitHub or Vercel | **No, on purpose** | Rule: do not publish or change real customer sites. |
| AI generation | **No** | No AI key; the docs say earlier tests used queue mode. |
| Production / database tests | **No, on purpose** | Rule: no destructive tests against production. |

**So:** findings marked *Confirmed* rest on reading the code or on the probe. Findings marked *Inferred* or *Unverified risk* need the live checks in §5.

### 2. Probe results (reproducible)

**Script:** a copy is kept at the end of this file. Run it from `backend/`:

```
npx tsx --tsconfig tsconfig.json <path-to>/probe.ts
```

#### 2.1 Every distinct `<form>` in the section library, run through the real publish wiring (`wireForms`)

```
FORMS { total: 17, wiredOk: 9, notWired: 4, noNames: 4 }
wd7   hero        services.html  get   named=1  NOT WIRED (data lost or navigates)
kx5   contact     inbox          post  named=0  WIRED BUT NO NAMED FIELDS (422 empty)
kx5d  contact     inbox          post  named=0  WIRED BUT NO NAMED FIELDS (422 empty)
xc2   cta         #contact       get   named=0  NOT WIRED (data lost or navigates)
wc9   promote     contact.html   get   named=1  NOT WIRED (data lost or navigates)
qx3   promote     inbox          post  named=0  WIRED BUT NO NAMED FIELDS (422 empty)
qx3d  promote     inbox          post  named=0  WIRED BUT NO NAMED FIELDS (422 empty)
wg12  restaurant  contact.html   get   named=4  NOT WIRED (data lost or navigates)
```

**Result:** 9 of 17 work; 8 fail.
- The forms with no named fields (kx5, qx3) are FRM-04.
- The unwired GET forms (wg12 table booking, wc9 newsletter, xc2) are FRM-05.
- wd7 is a search box with no search behind it (COM-06).

#### 2.2 Links pasted into the editor's "Change video" / embed check (`embedSrc`)

```
ACCEPT https://www.youtube.com/watch?v=dQw4w9WgXcQ -> https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ
ACCEPT https://youtu.be/dQw4w9WgXcQ               -> https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ
REJECT https://www.youtube.com/playlist?list=PL…
REJECT https://www.youtube.com/@SomeChannel
REJECT https://www.youtube.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw
ACCEPT https://www.instagram.com/reel/C1abcDEFghi/ -> https://www.instagram.com/reel/C1abcDEFghi/embed
REJECT https://www.instagram.com/someaccount/
REJECT https://maps.app.goo.gl/abc123
REJECT https://www.google.com/maps/place/Eiffel+Tower
REJECT https://example.com/video.mp4
```

**Result:**
- Single YouTube videos and single Instagram reels work.
- Playlists, channels and Instagram profiles are rejected (FEED-01, FEED-03).
- Map links of any kind are rejected (FEED-05).
- Direct video files are rejected (FEED-08).

### 3. Key claims checked by hand

| Claim | Where it was checked | Result |
|---|---|---|
| A scheduled Git publish runs only from the notifications GET | `grep gitScheduledDue`: one caller, `admin/notifications/route.ts:82` | Confirmed (JOB-01) |
| An article counts as live when it is PUBLISHED, or SCHEDULED with a time that has passed | `lib/public.ts:22-25` | Confirmed (JOB-03) |
| The form endpoint does not check `deletedAt` and sends no email | `api/v1/forms/[key]/route.ts:30-42` | Confirmed (FRM-01, FRM-07) |
| The inbox routes are Super Admin only | `drafts/[id]/inbox/route.ts:15,24,33` | Confirmed (FRM-02) |
| `/admin/users` has no website filter | `admin/users/route.ts` | Confirmed (ACC-03) |
| The healthcare pattern matches a bare "care" | `lib/prompts.ts:13` | Confirmed (GEN-01) |
| The kx5 textarea and `inp()` add no `name` | `lib/sections.ts:182,611` | Confirmed (FRM-04) |
| wg12 is `method="get" action="contact.html"` | `lib/sectionpack-g.ts:136` | Confirmed (FRM-05) |
| The podcast rows link to `#` and `events.html` | `lib/sectionpack-d.ts:282-290` | Confirmed (FEED-06) |
| No cron in the deploy configuration | `backend/vercel.json` = `{ "regions": ["hnd1"] }` | Confirmed (JOB-01) |
| No tables for email, bookings, products or integrations | `db/schema.ts` (23 tables) | Confirmed |
| No mail or payment SDK | `backend/package.json` dependencies | Confirmed (EML-01, INT-05) |

### 4. Generated-site feature checks (section 8 of the brief)

| Check | Result | Evidence / ID |
|---|---|---|
| Navigation works | **Pass (by code):** menu built from the pages; links to missing pages are re-pointed (`sitecomplete.ts:75-86`) and checked by `pagechecks` | — |
| Buttons go to the right place | **Partial:** 49 `href="#"` in the library; fixed only when the label matches a page | GEN-08, COM-03 |
| Contact forms submit | **Partial:** after publish only; 8 of 17 library forms fail | FRM-04, FRM-05, FRM-06 |
| Booking forms create bookings | **Fail:** an enquiry at best; wg12 loses the data | BKG-01, FRM-05 |
| Calendars show availability | **Fail:** hard-coded | BKG-02 |
| Video sections play the right content | **Pass** for single videos; playlists and channels rejected | FEED-01 |
| Social links open the right accounts | **Pass** if they were in the brief (`contactbind.ts:55-64`); missing networks are removed | — |
| Search works | **Fail** | COM-06, FRM-16 |
| Product filters work | **Pass** client-side, over static items | COM-05 |
| Pricing CTAs work | **Fail:** `#` | COM-03 |
| WhatsApp links work | **Pass:** `wa.me/<digits>` | — |
| Maps point to the right place | **Pass** at insert; cannot be changed later | FEED-05 |
| Newsletter forms store subscriptions | **Partial:** some go to the inbox, wc9 loses the data, no list | INT-04, FRM-05 |
| Blog links open the right article | **Pass** on sites with an article template; AI sites have none | CMS-12 |
| Mobile menu works | **Pass (by code and tests):** `sectioncheck.ts:24-35`, `sitebehaviour.ts`, unit tests pass | — |
| Login works | **Not offered** (text only) | COM-07 |
| Checkout works | **Fail:** no checkout; the shop cart form errors | COM-01, FRM-21 |

### 5. Multi-website and multi-customer isolation (section 9 of the brief)

| Area | Kept separate per website? | Evidence |
|---|---|---|
| Website settings | Yes (`websites` row) | — |
| Pages and blogs content | **Yes:** every route checks access | `pages/route.ts:9`, `blogs/route.ts:11`, … |
| Media | **Yes:** `media.websiteId` plus an access filter | `media/route.ts:17-18` |
| Categories, versions | Yes | `categories/route.ts:10`, `versions/route.ts:12` |
| **Drafts** | **No owner scoping** (safe today only because they are Super Admin only) | ACC-02 |
| **Form submissions** | Keyed by draft, not website | FRM-08 |
| Booking records | Not applicable (none exist) | BKG-01 |
| Integrations / API credentials | **Shared:** one global `GITHUB_TOKEN` and AI keys; no per-site store | PUB-02, INT-10 |
| Domains | Separate text field | PUB-04 |
| Publishing status | Separate (`gitStatus` on each site) | — |
| Permissions | Per site through `website_users`, but the role is global | ACC-04 |
| User directory | **Leaks names** across sites | ACC-03 |

### 6. Reliability and edge cases (section 10 of the brief)

| Case | Behaviour found | Safe? | ID |
|---|---|---|---|
| Empty data | Empty form → 422 "The form was empty." | Yes | — |
| Invalid data | Field count and length capped; email and phone not validated | Partial | FRM-11 |
| Missing API credentials | AI: "The AI is not connected yet". Git: draft publish answers "set GITHUB_TOKEN" | Yes | — |
| Expired credentials | Git (draft routes): generic "Server error" | **No** | PUB-08 |
| API rate limits | AI: retries, then the next provider; image AI and the agent have one provider | Partial | GEN-06 |
| API downtime | AI: friendly "busy" message. GitHub: FAILED status, never retried for scheduled articles | Partial | JOB-02 |
| Database errors | Generic 500 through the `admin()` wrapper | Partial | — |
| Upload errors | Type sniffed, 3.5 MB limit, readable message | Yes | — |
| Deployment failures | **Not detected:** fake "live" countdown | **No** | PUB-07 |
| Network interruption during publish | One atomic commit, but the database writes around it are not atomic; first publish cannot be retried | **No** | PUB-09, PUB-10, PUB-11 |
| Duplicate submissions | Only the rate limit (10 per 10 minutes) | Partial | FRM-10 |
| Duplicate bookings | Not applicable | — | BKG-01 |
| Interrupted generation | Claude mode can resume; other builds are lost; jobs are kept in memory | Partial | JOB-04, JOB-05 |
| Interrupted publishing | Lock goes stale after 50 s; re-run on the next trigger | Partial | PUB-11 |
| Concurrent editing | Drafts: last write wins. Pages: field merge plus 409 | **No** (drafts) | CMS-17 |
| Large content | Draft files limit of 40 MB; editor heavy at 20-60 MB (docs); inbox shows 500 | Partial | FRM-09, CMS-13 |
| Large files | 3.5 MB media, about 3.4 MB draft images; no PDF or video | Partial | CMS-14 |
| Deleted external content | The embed shows the provider's own error; no detection | Partial | FEED-10 |
| Invalid external URLs | `embedSrc` and `safeUrl` reject them with a message | Yes | — |
| Deleted media in use | Breaks with a 404 on the live site | **No** | CMS-15 |
| Deleted draft with a live form | Messages are stored but hidden | **No** | FRM-07 |

### 7. Live checks to run once a database and a test GitHub repo are available

Run these against a **staging** CMS with a throw-away test repo. Never use a real customer site.

1. **FRM-03:** publish a draft and open the committed HTML. Is the form `action` a public https URL?
2. **FRM-01 / FRM-02:** submit the live form, then check what a Website Admin sees and what email arrives. Expected today: nothing.
3. **FRM-17:** submit a Start Bootstrap contact form in a browser after publish.
4. **JOB-01:** schedule an article 10 minutes ahead on the test repo, close all CMS tabs, and check the repo after 15 minutes.
5. **JOB-02:** make the token invalid, let a scheduled article come due, restore the token, and check whether it ever publishes.
6. **PUB-07:** push a build-breaking commit and watch the "live" message.
7. **CMS-04:** edit hero text in Pages and publish, then edit the draft and Republish. Is the Pages edit kept?
8. **CMS-17:** edit the same draft in two tabs.
9. **JOB-04:** on a Vercel preview deployment, start a Claude-mode build and poll it.
10. **FRM-19:** check the forwarded-IP headers on the production host.


---

## Elanster CMS: product audit results (fixes made on 7 Dec 2026)

**Branch:** `dev_hensalin` (based on `502fc2c`). Fixes are committed in `0ce889e`; nothing is deployed.

**How this was checked:**
- reading the code
- automated tests
- type checks
- lint
- production builds

**Not checked:**
- The running app in a browser, and the customer journeys end to end. `backend/.env.local` has no database credentials, so the CMS cannot start.
- No real email was sent, and nothing was published.

### A. Product audit summary

| Area | State after this work |
|---|---|
| Forms reaching the owner | Much better. Messages are saved, owners can read them, and an email alert is ready once email is set up. |
| Publishing to Git and hosting | Still the main blocker. Repos, tokens and hosting are set up by hand for each customer (PUB-01, PUB-02, PUB-03). |
| Owner editing (no-code) | Still blocked. Website owners cannot use the visual editor (CMS-01), and there are two places to edit after publish (CMS-04). |
| Timed jobs | A protected tick route exists. It does nothing until a scheduler calls it. |
| Security | Weak default secrets removed. The committed key must still be revoked. |
| Long AI builds | Still at risk on serverless hosting (JOB-04). |

### B. UX and usability issues

These were found while fixing the inbox. All are in the admin app.

| ID | Priority | Screen | Problem | Impact | Fix | Result |
|---|---|---|---|---|---|---|
| UX-01 | P1 | Side menu | There was no list of inboxes. An inbox could only be reached from inside one draft. | Owners could not find their messages. | New **Enquiries** page listing every inbox the person may read, with unread counts. | Fixed; builds; not seen in a browser |
| UX-02 | P2 | Inbox | A failed load showed nothing useful. | The user cannot tell an empty inbox from an error. | An error message with **Try again**, and separate empty and loading states. | Fixed; builds; not seen in a browser |
| UX-03 | P3 | Side menu | On an inbox page, **Drafts** was highlighted and the page title was wrong. | Users lose their place. | Enquiries is highlighted and named on inbox pages. | Fixed; builds; not seen in a browser |
| UX-04 | P1 | Drafts list | Deleting a published draft gave no warning that its forms would stop working. | Leads are lost without anyone knowing. | The delete prompt now says so. | Fixed; builds; not seen in a browser |
| UX-05 | P2 | Inbox | The inbox did not say where alerts go, or that an unpublished site gets no messages. | Owners wait for messages that cannot arrive. | An alert address field with Save, a line saying whether email is set up, and a note when the site is not published. | Fixed; builds; not seen in a browser |

A full click-through of every screen was **not** done. It needs the app running with a database.

### C. Page and section editor audit

This is based on reading the code. The editor was not opened in a browser.

- **Blocking:** CMS-01 (owners cannot use the visual editor) and CMS-04 (the Pages editor and the draft editor can disagree after publish).
  - Both are still open.
  - Neither is a small fix: each needs a decision on who edits what, and on where the single copy of a page lives.
- **Fixed in the section library:** forms in sections `qx3`, `kx5`, `wg12`, `wc9` and `xc2` now have named fields and post to the inbox (FRM-04, FRM-05).
- **Fixed in element insert:** the YouTube element accepts playlist and channel links, and explains why `@handle` links do not work (FEED-01).
- **Still open:** the other CMS-xx findings in the gap audit section above.

### D. Dropdown and control audit

This is based on reading the code only. No control was clicked.

- No dropdown or control was changed or removed in this work. All existing design options are kept.
- New controls added:
  - the Enquiries menu item
  - the alert email field and its Save button
  - **Download CSV**
  - **Delete read**
  - **Reply by email**
  - **Try again**
- Each new control calls a real API route; none fakes success.
- Still to do once the app can run: a hands-on check of every dropdown. Does each option save, and does it show the saved value after a reload?

### E. Implementation log

Each item lists, where they apply: priority, screen, problem, impact, root cause, files, fix, test and result.

##### IMP-01 · Email alert for new form messages (FRM-01, EML-01) · P0
- **Screen:** published site form → owner's email.
- **Problem / impact:** nobody was told about new messages, so leads went unseen.
- **Root cause:** there was no email code at all.
- **Files:** `backend/src/lib/email.ts` (new), `backend/src/app/api/v1/forms/[key]/route.ts`, `backend/src/lib/inboxaccess.ts` (new), `backend/.env.example`.
- **Fix:** after a message is saved, an alert is sent in the background through Resend's HTTP API (no new package).
  - Line breaks are removed from the subject.
  - The visitor's address is used as the reply-to.
  - A failed send never loses the message.
- **Test:** the `FRM-01` test, with a stand-in mail service. It covers the text, recipient, reply-to and failure handling.
- **Result:** passes. **No real email was sent**: that needs `RESEND_API_KEY` and `EMAIL_FROM`.

##### IMP-02 · Owners can read their inboxes (FRM-02, UX-01, UX-03, UX-05) · P0
- **Screen:** the Enquiries page and the inbox page.
- **Problem / impact:** only Super Admins could see messages.
- **Root cause:** the inbox route was `superOnly`.
- **Files:**
  - `backend/src/app/api/v1/admin/drafts/[id]/inbox/route.ts`
  - `backend/src/app/api/v1/admin/inboxes/route.ts` (new)
  - `backend/src/lib/inboxaccess.ts` (new)
  - `frontend/src/app/(admin)/enquiries/page.tsx` (new)
  - `frontend/src/app/(admin)/drafts/[id]/inbox/page.tsx`
  - `frontend/src/components/Nav.tsx`
- **Fix:**
  - Super Admins see all inboxes.
  - Website Admins see their own websites' inboxes.
  - Editors see none.
  - The alert address is saved in the draft's `source`, so there is no schema change.
- **Test:** type check and production build of both apps.
- **Result:** builds. **The access rules were not tested against a database.**

##### IMP-03 · Warn when forms would post to a local address (FRM-03) · P0
- **Screen:** Publish and Republish.
- **Root cause:** the form address comes from `CMS_PUBLIC_URL`, which may be unset or local.
- **Files:** `backend/src/lib/forminbox.ts`, `.../drafts/[id]/publish/route.ts`, `.../drafts/[id]/republish/route.ts`.
- **Fix:** publish lists a problem when the address is local or private.
- **Test:** the `FRM-03` test.
- **Result:** passes.

##### IMP-04 · Library forms that could not reach the inbox (FRM-04, FRM-05, FRM-21) · P1
- **Root cause:** some forms had unnamed fields or used GET, and a cart button was treated as a form.
- **Files:** `backend/src/lib/sections.ts`, `sectionpack-c.ts`, `sectionpack-g.ts`, `sectionpack-h.ts`, `forminbox.ts`.
- **Fix:** the fields are named, the forms use POST, and a form with nothing to fill in is not wired.
- **Test:** `FRM-04/05` (checks every library form) and `FRM-21`.
- **Result:** both pass.

##### IMP-05 · A deleted draft still took messages (FRM-07, UX-04) · P1
- **Files:** `backend/src/app/api/v1/forms/[key]/route.ts`, `frontend/src/app/(admin)/drafts/page.tsx`.
- **Fix:** the form answers 410 with a clear message, and the delete prompt warns.
- **Test:** type check and build.
- **Result:** builds; not run against a database.

##### IMP-06 · Inbox export and bulk delete (FRM-09, UX-02) · P2
- **Files:** `frontend/src/app/(admin)/drafts/[id]/inbox/page.tsx`.
- **Fix:**
  - CSV download (safe to open in a spreadsheet)
  - **Delete read**
  - **Reply by email**
  - an error state
- **Test:** type check and build.
- **Result:** builds. Search and paging are still open.

##### IMP-07 · "Opens your email app" note left after publish (FRM-13) · P3
- **Files:** `backend/src/lib/forminbox.ts`, `backend/src/lib/elements.ts`.
- **Test:** the `FRM-13` test.
- **Result:** passes.

##### IMP-08 · Signing secrets (FRM-15, SEC-02) · P1
- **Files:** `backend/src/lib/forminbox.ts`, `backend/src/lib/sitefiles.ts`, `backend/.env.example`.
- **Fix:**
  - an optional `FORM_SIGNING_SECRET`
  - keys signed with an older secret still work
  - production refuses to run with no secret
- **Test:** the `FRM-15 / SEC-02` test.
- **Result:** passes.

##### IMP-09 · Search boxes turned into contact forms (FRM-16) · P2
- **Files:** `backend/src/lib/contactbind.ts`.
- **Test:** the `FRM-16` test.
- **Result:** passes.

##### IMP-10 · YouTube playlist and channel links (FEED-01) · P1
- **Files:** `backend/src/lib/elements.ts`, `.../drafts/[id]/element/route.ts`.
- **Test:** the `FEED-01` test.
- **Result:** passes.

##### IMP-11 · "Care" businesses sent to healthcare (GEN-01) · P2
- **Files:** `backend/src/lib/prompts.ts`.
- **Test:** the `GEN-01` test.
- **Result:** passes.

##### IMP-12 · Scheduled article edits not written to Git (CMS-23) · P1
- **Files:** `backend/src/lib/public.ts`, `backend/src/app/api/v1/admin/blogs/[id]/route.ts`.
- **Test:** the `CMS-23` test covers the "is it live now" check. The route itself was not run.
- **Result:** passes.

##### IMP-13 · Timed tick and retry of failed Git writes (JOB-01, JOB-02) · P0
- **Files:** `backend/src/app/api/v1/cron/tick/route.ts` (new), `backend/src/lib/gitpublish.ts`.
- **Fix:** a new GET route that publishes due articles and retries failed Git writes.
  - It is protected by `CRON_SECRET`, with a timing-safe check.
  - It is switched off when `CRON_SECRET` is unset.
- **Test:** production build.
  - The first build **failed**: the route used a setting this Next.js setup does not allow.
  - The setting was removed, and the build then passed.
- **Result:** builds. **The route was not called for real.**
- **Not changed:** `vercel.json`. The Hobby plan only allows a daily run, so the choice of scheduler is yours.

##### IMP-14 · Section generation timed out early (JOB-06) · P2
- **Files:** `.../drafts/[id]/sections/generate/route.ts`.
- **Fix:** the time limit is now 300 s.
- **Result:** builds.

##### IMP-15 · GitHub errors shown as "Server error" (PUB-08) · P1
- **Files:** `backend/src/lib/github.ts`, `backend/src/lib/http.ts`.
- **Test:** the `PUB-08` test.
- **Result:** passes.

##### IMP-16 · Any user could list every user (ACC-03) · P2
- **Files:** `backend/src/app/api/v1/admin/users/route.ts`.
- **Test:** type check and build.
- **Result:** builds; not run against a database.

##### IMP-17 · API key in the example settings file (SEC-01) · P0
- **Files:** `backend/.env.example`.
- **Fix:** the value is blanked.
- **Result:** partly done. The key is still in Git history. **It must be revoked at the provider.**

### F. Test results

| Check | Result |
|---|---|
| Backend test suite (`npx tsx --test tests/*.test.ts`) | **459 passed, 0 failed** (448 before, plus 11 new) |
| New tests (`tests/productfixes.test.ts`) | **11 passed, 0 failed** (re-run after the last change) |
| Type check, backend and frontend (`tsc --noEmit`) | **0 errors** |
| Lint on changed files (eslint) | **0 errors, 1 warning**: `sha` is unused at `gitpublish.ts:45`, in older code not changed here |
| Production build, frontend (`next build`) | **Passed** |
| Production build, backend (`next build`) | **Failed once** (see IMP-13), then **passed** after the fix |
| Running app, browser, customer journeys | **Not run** (no database credentials) |
| Real email, publishing, AI generation | **Not run, on purpose** |

### G. Release checklist

**Release blockers (must be done before customers use it):**
- [ ] Revoke the committed key (SEC-01).
- [ ] Decide how owners edit their sites, and give them the visual editor (CMS-01).
- [ ] Keep one copy of each page after publish (CMS-04).
- [ ] Automate repos, tokens and hosting for each customer (PUB-01, PUB-02, PUB-03).
- [ ] Give drafts and inboxes a clear owner before customers log in (ACC-02).
- [ ] If hosting on Vercel, move long AI builds off server memory (JOB-04).

**Settings to fill in:**
- [ ] Database credentials in `backend/.env.local`.
- [ ] `CMS_PUBLIC_URL`: the CMS's public address, so forms can post to it.
- [ ] `CRON_SECRET` (16+ characters), plus a scheduler that calls `/api/v1/cron/tick` every few minutes (Vercel Pro, or an outside scheduler).
- [ ] `RESEND_API_KEY` and `EMAIL_FROM` (a verified sender address).
- [ ] `FORM_SIGNING_SECRET` (optional; `SESSION_SECRET` is used if it is not set).

**Checks to run once the app starts:**
- [ ] Submit a form on a published test site. The message should appear in Enquiries, and an email should arrive.
- [ ] Sign in as a Website Admin. Only their websites' inboxes and people should be shown.
- [ ] Call the tick route with and without the secret. Expect 401 without it.
- [ ] Click through every editor screen and dropdown. Each choice should save and still show after a reload.
- [ ] Review the diff, then commit (only with approval).

### H. Final summary

| Measure | Count |
|---|---|
| Issues discovered | **132** (127 gap findings + 5 UX issues) |
| Fixed fully in code | **20** (15 gap findings + 5 UX issues) |
| Fixed partly, or waiting on settings | **7** (FRM-01, FRM-03, FRM-09, JOB-01, JOB-02, SEC-01, EML-01) |
| Tested by automated tests | **13** findings: FRM-01, FRM-03, FRM-04, FRM-05, FRM-13, FRM-15, FRM-16, FRM-21, FEED-01, GEN-01, CMS-23, PUB-08, SEC-02. The other 14 changes are checked only by type check and build. |
| Still open | **105** untouched, plus the 7 partly done |
| Release blockers left | SEC-01 (revoke the key), CMS-01, CMS-04, PUB-01, PUB-02, PUB-03, ACC-02, JOB-04 |
| Files | **25** changed, plus **6** new (4 backend files, 1 frontend page, 1 test file) and this report |

**Release readiness: not ready for customers to use on their own.**
- The fixes make forms and inboxes work for an agency team that runs the sites.
- Self-serve use by customers is still blocked by the editor, publishing and ownership issues above.
- None of these fixes has been tried in a running app, so the checks in section G are needed before any release.

## Elanster CMS: gap work and recheck (8 Dec 2026)

**Branch:** `dev_hensalin`. These changes are not committed and not deployed.

**How this was checked:**
- Backend tests: 502 pass, including a new `backend/tests/auditgaps.test.ts`.
- Type checks pass for both the backend and the frontend.
- Part of the section G walkthrough in the in-app browser (Chromium):
  - Every editor side panel opens with no console errors.
  - The mouse wheel scrolls the settings panels.
  - The tick route answers 503 when no `CRON_SECRET` is set.

**Not checked:**
- Microsoft Edge itself.
- Real email.
- Real publishing to Git or hosting.
- A real scheduler calling the tick route.

### A. Fixed in this round

| ID | What changed |
|---|---|
| FRM-11 | Each form sends the list of its required fields (`_req`). The server refuses a message that leaves one empty ("Please fill in: …"), even when the page script is off. |
| GEN-09 | `[hours]` placeholders are filled from the opening hours in the SEO panel's business details. A day-by-day list gets each day's times, or "Closed". Name, phone, email and address also fall back to the business details. The AI section writer is given the hours too. |
| JOB-03 | The tick route also publishes blog posts whose scheduled time has passed. |
| PUB-13 / EML-04 | The bell shows failed Git publishes, and unread form messages grouped by website (Super Admin sees all; Website Admin sees their own). |
| CMS-22 | Restoring an old version of a page that is waiting for review needs publish rights. Restoring any version needs edit rights. |
| PUB-11 | Git file changes are saved in one database transaction, so a failure no longer leaves half a set. |
| PUB-16 | After publishing, the sync from Git runs in the background (`after()`), so the request no longer waits on it. |
| INT-09 | Search-engine files on a publish use the live domain, falling back to the SEO site URL. |
| UX (Edge) | Settings side panels scroll again. The panel body is a scroll box with `min-height:0`, and a wheel fallback moves it if the browser did not. **Needs confirming in Edge.** |
| BKG-05 | The countdown section now counts down live to the date written in it (days, hours, minutes, seconds), using a new countdown kit module. Editing the date text changes the countdown. |
| PUB-06 | Once a website is published, the editor top bar shows **Not live yet · N** when the draft has changes the live site does not have. It is worked out from the saved file fingerprints, without asking GitHub, and clicking it opens Pages to publish. **Not seen live: no draft here is published.** |
| CMS-19 | Picking a section background colour makes the text inside readable. If the site has its own dark-section class (such as `.dark`), the section gets it, so text and buttons look the way the site styles dark sections. Otherwise, colour settings that would be hard to read (muted, ink, accent) get readable values inside that section, and light card and page backgrounds turn dark. A setting that is the background behind fixed-colour text, like a button, is left alone, so buttons never disappear. "No background" takes it all off. Checked live on Test A. |
| Forms (asked for) | Choice button styles, a dropdown look that matches the form style, links in Preview (maps), and "Use a video instead" for pictures and backgrounds. |

### B. Rechecked and already fixed by earlier work

FRM-06, FRM-14, FRM-20, FEED-02, FEED-04, GEN-11, INT-02, and INT-03 (manual entry).

**Partly fixed:**
- **Forms:** FRM-03, FRM-09, FRM-10, FRM-12.
- **Feeds:** FEED-03, FEED-05, FEED-08, FEED-10.
- **Commerce:** COM-07.
- **Content editing:** CMS-01, CMS-02, CMS-06, CMS-08, CMS-10, CMS-11.
- **Generation:** GEN-05, GEN-08.
- **Integrations:** INT-01, INT-04, INT-10.
- **Jobs, email and security:** JOB-01, EML-01, SEC-01.

### C. Waiting on a decision (no code can close these alone)

| Decision | Findings |
|---|---|
| Payments provider | COM-01, COM-04, INT-05 |
| Bookings: embed a service or build one | BKG-01, BKG-03 |
| CAPTCHA provider | FRM-10 |
| Cookie consent policy | FEED-09, INT-01 |
| File storage (object store) | FEED-08, FRM-18, CMS-14 |
| GitHub App and organisation | PUB-01, PUB-02 |
| Hosting provider | PUB-03, PUB-04, PUB-07 |
| Scheduler and `CRON_SECRET` | JOB-01 |
| Email account (`RESEND_API_KEY`, `EMAIL_FROM`) | EML-01 |
| Owners in the visual editor; may owners publish | CMS-01, CMS-04, PUB-05 |
| Accounts, tenancy and billing | ACC-01, ACC-06, ACC-07 |
| Revoke the committed Groq key (it is still in git history and `backend/.env.local`) | SEC-01 |
| Fonts, menu model, templates, webhooks, delete or offline behaviour | CMS-07, CMS-09, GEN-02, GEN-03, JOB-07, PUB-12 |

### D. Small code-only items still open

- **Publishing:** PUB-09, PUB-10.
- **Content editing:**
  - CMS-05 (favicon)
  - CMS-06 (canonical override)
  - CMS-12, CMS-13, CMS-15 to CMS-18
  - CMS-21 (link fields)
- **Generation:** GEN-04, GEN-06.
- **Feeds:** FEED-05 (change a map's address).
- **Bookings:** BKG-02.
- **Others:** EML-02, ACC-05, INT-08, FRM-09 (server paging), COM-02, COM-03, COM-06.

**Release readiness: unchanged. Not ready for customers to use on their own.** The blockers in section C come first.
