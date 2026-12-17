# Smarter research, extra sections, template pictures (owner's ask, 17 Dec)

Owner's words, cleaned: the research should find the best SEO and what attracts customers for the business's stage; it should decide how to place the content
intelligently; the site keeps the SAME template, but if it makes sense the flow may ADD another section (before or after the existing ones) in the same style;
and use all the template's own pictures.

## What gets built (after the 30-gap fixes)
1. **Research step reads the business stage and goal** (new, growing, established; sells to who; what the visitor must do) and returns: search words people use,
   the page title/description, the one main action, and the proof this stage needs (new business: how it works, guarantee; older: numbers, clients).
2. **Section advisor (AI):** looks at the template's section list and the research, and may add up to 2 sections the page lacks (how it works, trust/proof,
   a second call to action, FAQ on objections). A new section is a COPY of a template section with the same layout, spacing, type and motion, filled with the
   client's words, so it matches the theme and keeps the motion. Never a new design.
3. **Placement:** the order follows what the visitor needs (promise, proof, how, price, questions, action). Moves are made by the flow, then looked at by the look check.
4. **SEO tidy uses the research words** (title, description, headings, alt text, schema).
5. **Template pictures (owner, 17 Dec, answer to the people question):** NO image search for the template's own places. Every picture stays the template's original, people pictures included. Image search is used ONLY for the pictures of a section the flow ADDS, and each such picture goes through the photo check until it is right. A switch `keepOriginalPictures` (default on) holds this; the old rule (stock photos with no people) stays available as the other setting.

## Gate
The scorecard "content" line also checks: every added section has client words only, same look as its source section, and no repeated text.

## Product screens: the customer's own first (owner, 17 Dec)
The template's app picture shows the TEMPLATE's product. The site must show the client's.
1. **Form:** a new field "Your product screenshots (shown on the website)", up to 5, with a line for each: what the screen is and where it goes (hero, features...).
   The existing "Screenshots to look at" box stays for layout hints only.
2. **Stored with the draft** (the files are large: kept as files of the draft, not in the brief). Today the clean flow gets NO uploads: `clientOf` in the flow route
   builds the client from the saved brief only (no logo, photos or screenshots). That wiring is part of this step, and also fixes the customer's logo and photos.
3. **Flow:** for each template app-screen picture, if the customer gave a screenshot, it is placed in that box (fit to the box, same frame, rounded corners);
   if not, the AI builds the screen in code as now (template style, client's words, copyable text, own initials instead of faces).
4. **Gate:** a screen picture that still shows the template's words, or a client screenshot with the wrong shape in its box, is a problem.

## Other pages as rich as the home page (owner, 17 Dec)
Today `pages.ts` builds about / features / contact / terms / privacy from the home page's parts: a heading, one text block, the footer (the saved Ledgerly
about page is 359px of hero + 309px of text). The owner wants every page built like the home page: researched content, the reference's own sections and style.
1. **Page plan from the research:** for each page the client chose, the AI picks 4-6 section KINDS (about: story, values, numbers, team initials, closing call to action;
   features: one block per feature with a picture or screen, how it works, FAQ; contact: form, details, map-style card).
2. **Sections come from the reference:** each kind is a COPY of a real section of the reference (same layout, spacing, type, motion), chosen by its look
   (feature grid, split with picture, numbers row, testimonials, pricing, FAQ, call to action). Words are written for the page from the research.
3. **Pictures and screens:** original template pictures stay; app screens are rebuilt in code with the client's words; any picture of an added section uses image search + photo check.
4. **Same checks as the home page:** look check per page (page next to the closest reference section), click test, motion fixer, quality gate, scorecard per page.
5. **Order:** (a) page planner + section picker, (b) fill words, (c) per-page checks, (d) one test: Ledgerly about / features / contact next to the reference.
