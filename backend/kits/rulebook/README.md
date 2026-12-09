# Merged design rulebook

Every AI build used to read ~25 design kits from GitHub and send each one, cut to an equal share of 160,000 characters, with every AI request
(~38k tokens; most of each kit was cut off). These files are all of those kits merged once:

| File | Rules | From |
|---|---|---|
| motion.md | MO-001 … | impeccable-animate, anim-accessible, anim-60fps, anim-micro, ds-animate, op-motion-engine |
| direction.md | DI-001 … | frontend-design, taste, impeccable, ds-color, ds-principles, rh-page-designer |
| antislop.md | AS-001 … | unprompted, hallmark, anti-slop, rh-critique |
| copy.md | CO-001 … | unprompted-copywriting, taste-copy-tells, ds-landing |
| system.md | SY-001 … | ds-tokens, nh-design-system, rh-information-architect, jr-frontend-designer, ui-ux-pro-max, unprompted-a11y |

- Every rule of every kit is kept: rules that said the same thing are one line, framework advice (React, Tailwind, GSAP) is written as plain
  HTML/CSS/JS with the same numbers, and only text that is not a design rule (set-up, commands, report templates, licences) is left out.
- `*.coverage.json` lists every rule of every kit and the rule id it became, and what was left out and why. Where kits disagreed, the rule says
  `CONFLICT:` and which side was chosen.
- `npm run kits:rulebook` downloads each kit at its pinned commit (src/lib/designkits.ts), checks that every coverage entry points to a real rule
  and that every number of every kit (durations, easings, sizes, ratios) is in the rulebook, then writes `src/lib/kitbook.generated.ts`.
  It stops without writing when a check fails.
- `KITS_MODE=raw` makes builds read the kits from GitHub as before (to compare the two on the same build).

The kits are by their authors (see `by`, `licence` and `repo` in src/lib/designkits.ts; most are MIT or Apache-2.0). This rulebook is a derived
summary of their rules for our own builds; check each kit's licence before sharing it outside the company.
