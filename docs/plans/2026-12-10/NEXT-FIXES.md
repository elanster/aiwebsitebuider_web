# Next fixes for the Glow build flow (plan, 10 Dec 2026)

Found by comparing the KidJoyPlan reference with the kids queue builds
(drafts 8dc3d6dfbb771f24ccbdd445 and bf489a41f23ff5baf9489875) on the merged
Glow code (f0d425d). All four gaps were also in the original Glow code.

## Fix 1: a real sticker and illustration tool (the AI is promised art it cannot get)

**Today:** `imageplan.ts:58` tells the AI to call `add_illustration`, but no such
tool is in the AI's tool list (`claudebuild.ts`, around line 355). The AI gets
"There is no tool called add_illustration" and falls back to drawing thin line
doodles by hand. `illustrations.ts` already draws art (`addArt`), but only abstract
styles (isometric, orbit, ribbon), not playful stickers.

**Change:**
- New `stickers.ts`: about 30 designed, filled stickers in the reference's
  playful style (sun, planet, rainbow, balloon, rocket, kite, cloud, star,
  heart, book, bulb, hat, pencil, flower, leaf, paper plane, music note,
  question mark, smiley, kid with flag, and others). Each is drawn from the site's palette:
  accent, a darker and a lighter tint, white, and an ink outline set by CSS classes.
- New tool `add_stickers { subjects: [...] }`: writes `images/sticker-<name>.svg`
  and returns the paths, the size the reference uses (about 100 to 150 px) and the
  kit float to put on each one (`data-float="bob|sway|pulse"`).
- Wire `add_illustration` to the existing `addArt` so the prompt line is true.
- Guard test: every tool name the prompt mentions must exist in the tool list
  (this would have caught the bug).

## Fix 2: the blueprint lists the reference's small drawings

**Today:** `refblueprint.ts:61` only reports pictures bigger than 120x80 px, so the
reference's sun, earth, rainbow, balloon, rocket and kid doodles never reach the AI.

**Change:**
- A second pass collects the decorative pictures of 32 to 200 px (absolute
  position, or an `<img>`/`<svg>` with no text) and names each one from its file
  name, class or alt ("sun", "earth", "rainbow"), with where it sits (by the
  heading, the picture corner, the section edge). Up to 8 per section:
  `stickers: sun (top right of the heading), earth (left of the hero), line (under a word)`.
- `compare_sections` adds a finding when the reference has stickers in a section
  and the site has none or far fewer (`refblocks.ts`).

## Fix 3: the blueprint describes each section's edges and background shapes

**Today:** the reference's curved section tops and bottoms (`curve-bg-1` to
`curve-bg-11`) come through only as "WIDE picture 1440x117" on 2 of 13 sections.
The shapes behind the program cards (`program-bg-0/1/2`) are not mentioned.

**Change:**
- `refblueprint.ts`: detect wide, short shapes (wider than 60% of the screen,
  shorter than 160 px) touching a section's top or bottom, plus `clip-path` and
  `mask` edges, and report `top edge: wave into #fcf9f4; bottom edge: hill`.
  Report background shapes behind repeated cards (`cards sit on coloured blob shapes`).
- `iconset.ts` VECTOR_ART: add ready edge shapes (wave, hill, arch, double hump,
  scallop) with the rule "fill = the colour of the section it flows into".
- `compare_sections`: a finding when the reference section has a shaped edge
  and the site section is straight.

## Fix 4: the reference's colour rhythm (needs a decision)

**Today:** the theme rule allows only the client's colour and its tints, so the
reference's white, cream, sky-blue, yellow and pink sections all become orange tints.

**Options:**
- A. Keep one colour (today's rule).
- B. "Soft companions": when the reference uses several soft section colours,
  make 2 or 3 pale grounds that go with the client's colour (for orange: pale
  sky, pale mint, pale rose) for section backgrounds only. Buttons, links and
  highlights stay the client's colour. The theme check accepts these grounds.

## Optional fix 5: hero videos

The reference's hero is a looping video. Today the hero gets the kit's video
slot with a photo poster until the client adds a file. A free stock video search
(Pexels or Pixabay, both need an API key) could fill it. Decide later.

## Order and testing

1. Fix 1 (sticker tool + guard test), then Fix 2 (sticker list), since they work together.
2. Fix 3 (edges).
3. Fix 4 after the decision.

After each step: tsc, eslint and all tests, then a fresh kids queue build and a
travel queue build, compared with the reference section by section. No real AI
build without the user's OK. Work stays on dev_hensalin; commit only after the
user approves.
