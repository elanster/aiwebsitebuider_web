# Motion survey: what Framer and Webflow templates really animate

Run on 2026-12-07 with `backend/scripts/survey-motion.ts` (results in `backend/data/motion-survey.json`; `npx tsx scripts/survey-motion.ts --report` prints the tables again).
It opened 92 template previews in a real browser (45 Framer and 47 Webflow, spread across categories, paid ones first). For each one it scrolled with the mouse wheel, waited idle, and moved the pointer. It recorded:
- every animation the browser ran (CSS, Framer's Web Animations, GSAP)
- every inline style change, by phase
- how elements entered the screen
- page features

A screenshot is a single frame, so it shows none of this.

## What the templates do (share of templates)

| Motion | Framer (45) | Webflow (47) | Kit before | Kit now |
|---|---|---|---|---|
| Fade and rise entrances | almost all | almost all | reveal, slidein | same |
| Blur-in entrances (come into focus) | 143 filter animations | some | none | `data-reveal="blur"` / `"blur-rise"` |
| 3D flip-up entrances (rotateX, preserve-3d) | 16% | 87% use 3D | none | `data-reveal="flip"` |
| Scale / turn / fade tied to the scroll | 30 sites | 36 sites | parallax (move only) | `data-scrub` |
| Layers that follow the mouse | 20 sites | 34 sites | tilt (cards only) | `data-pointer` + `data-depth` |
| Endless float / spin / pulse on an element | 19 sites | few | shape-only modules | `data-float` |
| Split letters | 24% | 15% (GSAP SplitText) | words only | `data-letters` |
| Sticky stacked cards | 18% | 11% | none | `data-stack` |
| Ticker strips with faded edges | 27% | 13% | marquee (no fade) | `data-edges` (earlier today) |
| Big picture growing with the scroll | 29% | 32% | none | `data-grow` (earlier today) |
| Background video | 16% | 11% | none | `data-video-bg` (earlier today) |
| Button words rolling on hover | common on Framer | some | none | `data-roll` |
| Lenis smooth scrolling | 27% | 4% | none | not added (it takes over scrolling; native scrolling is kept) |
| Lottie animations | 0% | 28% | none | not added (needs an outside player library) |

## What changed in the CMS
- **Kit modules.** New ones in `backend/src/lib/motionkit-survey.ts` (letters, scrub, pointer, stack, floatfx, roll); blur and flip are new reveal styles in `motionkit.ts`.
- **Section designs.** New ones in `backend/src/lib/sectionpack-j.ts` (jx1 to jx4).
- **The study step** (`refmotion.ts`, which reads a reference site before a build):
  - It now watches inline style changes while scrolling and while the pointer moves.
  - It now detects blur-in, scroll-linked scale and turn, mouse layers, split letters and card stacks.
  - It asks the build for the matching kit attribute.
- **Unused effects** are removed by whole attribute name, so `data-float` is no longer kept because of `data-floaters`.

## Added after the first pass (so nothing in the survey is left without a kit effect)
- `data-lottie`: plays the client's Lottie file when seen, or follows the scroll (`data-lottie-scrub`). It uses the "lottie" library already in the tech catalogue.
- `data-cursor` with `data-cursor-label="View"`: a dot that follows the mouse and shows a word over work cards. The normal pointer stays.
- `data-page-fade`: pages fade in, and fade out before another page of the same site opens.
- `data-hoverimg`: in a list, the row under the mouse shows its picture beside the pointer. On phones the picture shows in the row.
- Smooth scrolling stays as the Lenis library in the tech catalogue. It isn't a kit effect, because it takes over native scrolling.
- The study step now also detects Lottie players and custom cursors.

## Not covered
- WebGL shaders. The rules ban WebGL; the 2D `data-lines` effect stands in.
