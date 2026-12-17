# Hidden reference picker (plan, 16 Dec 2026)

Goal: 10,000 real reference websites stay in the back. The customer chooses a style, never sees a reference site,
and gets a finished site built by the clean flow from the reference behind the choice (exactly as builds run now).

## What the customer sees
1. **The form** (as now): business, what they do, pages, colour.
2. **Style cards**: a grid of cards, one per reference, with filters the customer sets (dark / light, business type,
   has pricing, has FAQ, calm / lively motion). A card shows only:
   - colour swatches (recoloured with the customer's colour where it fits),
   - the customer's own name written in the reference's heading and body fonts,
   - a grey-block layout sketch (hero, features, pricing, FAQ…), no words or pictures from the template,
   - labels: "Dark · Tabs · Pricing switch · Lively motion".
   - **Blurred picture (owner's choice, 16 Dec)**: instead of the grey sketch, a small unclear picture of the reference's
     first screen: made on the server from the capture screenshot, shrunk to about 320 px wide, blurred (about 6 px),
     recoloured toward the customer's colour, with the logo and words covered by grey bars. Only this picture is sent;
     the clear screenshot never leaves the server. The look and layout can be felt; the words, logo and details cannot be read.
3. **Preview (optional, per card)**: "See my site in this style" makes the first screen of THEIR home page in that style
   (their name, words, colour) and shows it as a picture only. Limit: 5 previews per customer.
4. **Use this style** → the full build runs → the customer sees only their finished draft.

## Owner's decisions (16 Dec, from the "Which visual style do you like?" screen)
- **Cards like the style screen, for every reference**: the same tile grid as Question 2 ("Minimal", "Premium",
  "Dark cinematic"…), one tile per reference. The tile picture is only a **cropped part** of the reference's first
  screen (a corner of the hero, a strip of a card or a colour band), small and not sharp: never the full page, never
  a page the customer can scroll, never the link or the name.
- **The customer picks a tile; the flow runs as today** in the back: the server opens the real reference, captures
  it and builds (same checks: motion check, look check, click test, quality gate). Only the finished draft is shown.
- **Pictures when the customer gives none** (owner, 16 Dec): everything is taken from the original website: its vectors,
  icons, shapes, illustrations, app screens and backgrounds, as they are (licensed).
  Photos change only by the rules already in the flow (no people, stock photos) **unless the customer uploads their
  own pictures in the form**, which then take first place.
- **New in the form: "Your pictures"**: upload pictures and say for each **where it goes** (hero, about, a service,
  team, gallery, logo) and a short line about it. The flow puts each picture in the place the customer named;
  places with no customer picture keep the rules above.

## What stays in the back (never sent to the browser)
- the reference URL, its HTML, CSS, screenshots and name;
- the browser only gets `cardId` and the card data; the server maps `cardId` → reference.

## How it is built
1. **Card data per reference** (one time, then on every new reference): a job reads the capture the flow already makes
   (`captureClean`: colours, fonts, sections, tabs, switches, motion, dark/light) and saves a `style_cards` row:
   `id, referenceSlug (server only), colours, fonts, sections[], labels[], kind[], quality`.
   The sketch is drawn from `sections[]`, the font sample from `fonts`.
2. **Card API**: `GET /api/v1/styles?dark=1&kind=saas&has=pricing` returns cards without `referenceSlug`.
3. **Preview API**: `POST /api/v1/styles/{id}/preview` runs a short flow (cached capture, home first screen, one AI call
   for words), screenshots it on the server, returns the picture; cached per customer + card.
4. **Build**: `POST /api/v1/styles/{id}/build` looks up the reference and calls the same clean flow as
   `inspiration/[slug]/flow` (with the motion check and quality gate), then shows the draft.
5. **Quality**: a card's `quality` comes from earlier builds (gate READY, motion check). Weak references are hidden
   from customers until their gaps are fixed in the flow.

## Order of work
1. Fix the flow gaps first (desktop scroll motion, price switch, tab descriptions, photos in app mock-ups, ink fix,
   missing video, CSS text in slots): every card is only as good as the build behind it.
2. Card data job + `style_cards` table, with the cropped tile picture made on the server.
3. Card grid page with filters (same look as the style question).
4. "Your pictures" in the form (upload + where it goes) and the flow putting each picture in its place.
5. Preview pictures (optional).
6. Hook "Pick this style" to the flow.
