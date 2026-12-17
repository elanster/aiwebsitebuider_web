# Clean flow: reference template + client brief → finished website

Code: `backend/src/lib/measured/cleanflow.ts` (`buildCleanSite`). Test runner: `backend/scripts/_flow.ts`.
Output: `index.html`, `css/style.css` (theme palette on top), `js/script.js`, `assets/` (fonts, photos).

## 1. What the user gives (the brief)

| Field | Required | Used for |
|---|---|---|
| Business name | yes | logo text, title, SEO, structured data |
| What it does (2–6 sentences: product, features, who it is for, where) | yes | every word on the site, research |
| Kind of business (e.g. "B2B lead generation software") | yes | research, photo search, SEO type |
| Main colour (and optional second colour) | yes | theme palette (`--brand`), main buttons, dark sections |
| Logo file | no | logo places (else the name as text) |
| Website address (domain) | no | canonical link, link previews |
| Email, phone, city | no | contact links, structured data |
| Links: sign-up, log-in, demo booking, LinkedIn, X, YouTube, blog, terms, privacy | no | buttons and footer links (by what they say); missing ones are listed by the check |
| Language | no | words and `lang` |
| Prices, customer reviews, client logos | no | shown as `[Price]`, `[A customer's own words go here]`, `[Logo]` until given — never invented |

## 2. Steps

| Step | What happens | AI requests |
|---|---|---|
| 1 Capture | The reference's first HTML, only the CSS rules it uses, entrance animations, component sizes at desktop / tablet / phone | 0 |
| 2 Motion | Live demos recorded at three widths and replayed by our own JS; scroll text reveals; buttons clicked and hovered to record what they do (FAQ, Monthly/Yearly, menus, tooltips) | 0 |
| 3 Clean | Reference photos removed, outside links removed, builder names replaced by readable names, fonts stored with the site | 0 |
| 4 Research | Web search: field, real competitors (what they show, what they miss), search words, customer questions | 1 |
| 5 Words | Every text written for the client from the brief and the research, demos and button texts included; each distinct text once | 2–4 |
| 6 SEO | Title, meta description, main search phrase, link preview tags, structured data (organisation, software, FAQ page); checks: one H1, every photo described, search phrase used | (in step 5) |
| 7 Photos | Search query per photo from the client's words beside it; modern stock (Pixabay / Pexels / Unsplash), WebP | 1 |
| 8 Theme | Client colour as one palette: accent colours, main buttons, dark sections; change `--brand` to recolour the site | 0 |
| 9 Check | The finished site is opened at desktop, tablet and phone and every function is tried: each click and hover, links, demos, forms, pictures, theme, SEO, leftover reference words, sideways scroll, script errors; what the client still has to fill is listed | 0 |

About 5 AI requests per site. Queue mode (`AI_PROVIDER=queue`) for tests.

## 3. Test results

| Template | Desktop | Tablet | Phone | Notes |
|---|---|---|---|---|
| Agentio (SaaS, many demos) | 97% | 95% | 88–90% | code only, reference words |
| Platform (dark landing page) | 96% | 91% | 94% | code only, before scroll text reveal |
| Agentio + Leadora (lead gen, wine) | clicks 15/15, hovers 20/20 | clicks 15/16, hovers 19/19 | clicks 15/16, hovers 11/13 | check step: pictures, theme, SEO ok, 0 errors, no reference words |

## 4. Known gaps

- Steps that also switch by themselves on the reference (How it works 01–04): pressing one changes the panel, but the step list itself does not open the pressed step yet.
- The check counts a click as working when anything changes; it does not yet confirm the change is visible on screen.
- Forms (newsletter) have nowhere to send to yet: needs the CMS form endpoint.

- Buttons inside live code components (testimonial carousel, some demo buttons) are rebuilt by the reference's script after loading, so their recorded places do not always match the copy.
- Third-party brand icons inside demos (e.g. a shop or chat app mark) still need swapping for plain icons.
- One page only: the reference's other pages (about, contact, blog, legal) are not built yet; their links point to `#`.
- Photo choice is by search query only; an AI pick from several candidates would match better.

## 5. Error log: what went missing in the Platform clone, why, and the guard now in the code

Plain mode (`FLOW_PLAIN=1`: no recorded clicks) and licensed mode (`FLOW_LICENSED=1`: the template's own media kept). Dates: 15 Dec 2026.

| # | What the user saw | Why it was missed | Fix / guard (file) |
|---|---|---|---|
| 1 | Text fades OUT, then jumps back while scrolling | The entrance animation had only its start frame; one frame counts as the END, so it played backwards | Two frames, start and end, end read after the element is marked shown (`cssclone.ts` appearScript) |
| 2 | Banner text dim, logo cut to "adc" | The star background layer had its own z-index and sat over the words | Banner words get `z-index:2` (`navmenu.ts` sticky banner) |
| 3 | Banner text overlaps the next heading on scroll | The builder's scroll effect is its own JS, not copied | Own scroll-away: words leave before the next part arrives (`navmenu.ts`) |
| 4 | Two step texts on top of each other ("Step 1" + "Step 4") | A hidden slide (opacity 0 in the reference) was treated as an entrance and shown | A fade-in block exactly over a visible sibling stays hidden (`data-stack-hide`, `navmenu.ts`) |
| 5 | Step arrows, card tabs 01–04 do nothing | The builder's click scripts are not copied (plain mode) | Own slide arrows and own card tabs (`navmenu.ts`) |
| 6 | Menu ☰ does nothing | Script hooked a 3 px line of the icon, not the whole button | Pick the outermost box at the button's spot (`navmenu.ts` menu panel) |
| 7 | Logo invisible | Its ink came from a dark text next to it (dark on black); its 28 px holder centred it off-screen | Ink replaced when too close to the background; holder left-aligned (`navmenu.ts`) |
| 8 | Counters "Daily", "+Fit" empty | The number component is drawn by the builder's JS; the size-holder text is hidden one level deeper than the rule looked | CSS rule for both depths (`navmenu.ts`) |
| 9 | Bar chart bars empty | Bar heights are set by the builder's JS (captured at 0%) | Bars grow to the number in their label when seen (`navmenu.ts`) |
| 10 | Banner video still | The builder starts videos with JS | `autoplay muted loop playsinline` on every video (`cleanflow.ts`) |
| 11 | "✓" instead of "%" | The writer rewrote a slot that is only a sign | Sign-only slots are never sent to the writer and keep the reference sign (`cleanclient.ts`) |
| 12 | 35 empty text boxes | A heading shown letter by letter: the whole answer was overwritten by its letters | The whole heading stays in the answers; only the page gets the letters (`cleanclient.ts`) |
| 13 | "Buy Template" box, grey sticky button | Found by text only; the writer had renamed it ("Start free") | Also removed by its name / checkout link (`dropSale`, `cleanflow.ts`) |
| 14 | Human photos | Template team / review photos kept | Licensed: only shapes, vectors (png/svg) and the banner background are kept; every other photo is a stock photo searched with no people and dark on dark themes (`stockPick`, `cleanflow.ts`; prompt in `cleanclient.ts`) |
| 15 | Bright beige placeholders on a dark page | Placeholder made for light pages | Dimmed on dark pages (`navmenu.ts`) |
| 16 | No own logo / tab icon | Brief has no logo file | First letter on the brand colour as the mark and the tab icon (`navmenu.ts`, `cleanflow.ts`) |

**Root cause still open (most "no response" in the click test):** the reference draws every OPEN state (FAQ answer, open menu panel, an open card's text, yearly prices, next review) only when clicked. The clone takes the first HTML, so these states do not exist in the copy; per-widget scripts cannot show what is not there.
**Planned fix:** at capture, click each control on the live reference once and save the HTML of what changes (a state snapshot, not a recording to replay); the writer fills its texts like any other; one small script of ours switches between the saved states. Then the click test (`clicktest.ts`) must pass before the build is done.

## 6. Last step of every build: click test

`backend/src/lib/measured/clicktest.ts` (`npx tsx scripts/_clicktest.ts <url> 1440,390`): every element that looks clickable is clicked; its area must visibly change (size, place, opacity, colour, text). Links are only checked for their target. Result on the Platform clone before the state snapshots: 6/77 respond at 1440 px.

## 7. Next: CMS

- Texts: the CMS finds texts in the HTML (`pagetexts.ts`). Texts inside demos and button effects live in `js/script.js`, so the CMS cannot edit them yet: they need to move into the HTML (or a JSON file the CMS edits).
- Colours: the CMS should edit the `:root` palette at the top of `css/style.css`.
- Photos: `img[data-pic]` places map to the CMS picture slots.
- Placeholders (`[Price]`, `[Customer name]`, …) should show in the CMS as "missing" fields for the client to fill.
