## Motion

### Intent and planning
- [MO-001] Animate only to: acknowledge an action; make a state change or spatial relationship legible; preserve continuity through navigation/layout change; direct attention at a meaningful moment; embody the chosen visual world. Decoration without purpose is animation debt; never animate a static area merely because it exists.
- [MO-002] Persuade/experience pages (marketing, storytelling): motion may carry the voice; prefer one rehearsed focal sequence over repeated section reveals. Operate/read pages (tools, docs): motion only for feedback, state, continuity; keep routine transitions fast; never make users wait through page-load choreography.
- [MO-003] Before building, write a motion thesis: focal moment (the one sequence that deserves authorship, if any), continuity (state/layout/navigation changes needing explanation), feedback (controls/outcomes needing acknowledgment), budget (which effects are expensive, how often they run). Build order: semantic content, macro layout, signature motion, micro-states, responsive composition, editorial polish.
- [MO-004] The focal moment must come from this product and surface; a generic fade-and-rise, hover lift, parallax layer or scroll reveal is not a thesis.
- [MO-005] Lock direction in seven implementable lines: goal/audience, tone, composition, typography, colour/media, motion + reduced-motion, one signature differentiator. "Clean and modern" alone is not a direction.
- [MO-006] Respect the project's declared animation level (Minimal / Subtle / Expressive / Very animated): no scroll reveals on Minimal; do not skip them on Expressive.
- [MO-007] When copying a reference, map its composition, typography, colour, imagery, entrances, scroll, hover, drag, camera movement, object state and timing; reuse principles, never its branding, copy, code or protected assets.
- [MO-008] Choose property by meaning: continuity/relationship = shared-element, FLIP, View Transitions, deliberate spatial movement; focus/depth = bounded blur, filter, backdrop, light, shadow; reveal/composition = masks, clip-path, cropping, controlled occlusion; material/energy = colour, gradient position, texture, distortion, shader (only if world and runtime support it); state/feedback = smallest change that makes cause and result unmistakable.
- [MO-009] Do not stack techniques for spectacle; one strong material idea carried through the focal sequence plus quiet supporting states is enough.
- [MO-010] Pick the lightest mechanism that preserves the experience: CSS for local state and entrances; IntersectionObserver or native scroll-driven animation for simple reveals; Web Animations API (or a vendored library already in js/vendor) for interruption, sequencing, dynamic values, pinning/timelines; View Transitions/shared-element when cross-state continuity is the point; generated/filmed media for photographic camera/object change; all-intra video or canvas frame sequence for exact scroll scrubbing; WebGL/3D for freely manipulable viewpoints or exact mechanics. Add no dependency for an effect the stack already expresses cleanly.
- [MO-011] Consistency: all buttons animate the same way, all modals the same way, all elements of one type alike across the site.
- [MO-012] Priority for adding/fixing motion: +3 used on every visit, +3 has no animation, +2 has wrong animation, +2 high visual impact (hero, modal, card), -1 only in settings/edge cases; work highest score first.
- [MO-013] Never change logic or accessibility semantics while adding motion.

### Timing and easing
- [MO-014] Duration expresses distance and consequence: 100–150ms immediate feedback; 150–300ms routine state change; 300–500ms layout, overlay or view transition; 500–800ms one deliberately authored focal entrance.
- [MO-015] Micro-interactions (hover, press, toggle, toast, tooltip) 100–250ms; hover 100–250ms; over ~400ms feels laggy as a click response; long feedback reads as latency.
- [MO-016] CONFLICT: ds-animate says never exceed 400ms for any UI element (scroll reveals up to 600ms); impeccable allows 300–500ms layout/overlay and 500–800ms authored focal entrance; prefer: UI/interaction responses ≤400ms, scroll reveals ≤600ms, 500–800ms only for the single authored focal/hero entrance, and when copying a reference use its measured durations.
- [MO-017] Enter longer than exit; exit faster than entrance. Enter = ease-out (decelerates, lands); exit = ease-in (accelerates away). No exceptions.
- [MO-018] Easings: confident arrival/entrance `cubic-bezier(0.16, 1, 0.3, 1)`; standard move `cubic-bezier(0.4, 0, 0.2, 1)`; FLIP layout move `cubic-bezier(0.2, 0, 0, 1)`; tasteful overshoot `cubic-bezier(0.34, 1.56, 0.64, 1)` only when chosen deliberately — never bounce or elastic by reflex.
- [MO-019] Never use `linear` easing for UI motion (feels mechanical); always a curve. Too slow or too bouncy feels floaty.
- [MO-020] Springs (as WAAPI/CSS `linear()` approximations): higher stiffness = faster, higher damping = less bounce; stiffness 400 / damping 30 = snappy UI default (press, hover); 500 / 40 for layout/reorder moves; damping 12 for visible bounce.

### Entrances and scroll
- [MO-021] Keep content visible in the default (no-JS) state; JS adds the hidden pre-animation class, so a failed script never hides the page. Content and actions must work without motion, JavaScript or unrestricted data use (heavy media optional).
- [MO-022] Sibling stagger only when a list appears as a list; cap total stagger delay; never treat every scrolled section as a staggered list.
- [MO-023] Small panel/popover enter/exit: opacity 0→1 with translateY(8px)→0, 200ms, `cubic-bezier(0.16, 1, 0.3, 1)`; exit back to opacity 0, translateY(8px).
- [MO-024] Card/hero entrance examples: translateY(40px)+opacity over 500ms (reduced: opacity only, 150ms); hero translateY(80px)+opacity over 1s (reduced: opacity only, 150ms); hero zoom-in 1.2s ease both, applied only inside `@media (prefers-reduced-motion: no-preference)`.
- [MO-025] No-JS entrance: `@starting-style { .x { opacity:0; transform:translateY(8px) } }` with `transition: opacity .2s ease, transform .2s ease` animates on first render.
- [MO-026] To animate to/from `display:none` (and `overlay` for popover/dialog), add `transition-behavior: allow-discrete` so the exit runs before removal; provide a no-animation fallback for older browsers.
- [MO-027] Exit animation must finish before an element is removed (allow-discrete, or WAAPI `animate()` then remove on `finished`); removed toast/list items must not hold space while exiting (take exiting item out of flow, FLIP the siblings).
- [MO-028] Enter/exit motion applies to toasts/snackbars, drawers, modals, tooltips, accordions; list add/remove/reorder animate via FLIP.
- [MO-029] Shared-element ("magic move") transitions: use View Transitions (`view-transition-name`) or FLIP between source and target.
- [MO-030] Scroll-driven motion only when the scroll relationship itself carries meaning, with a robust fallback.
- [MO-031] Scroll reveals: trigger with IntersectionObserver or CSS scroll-driven animation; reveal + stagger may exceed 800ms in total — allow ~1500ms before judging the settled state.

### Hover, press and feedback
- [MO-032] Hover never moves a neighbour or takes its pointer target. Keep the hovered element still and let a child move (`.card:hover .card-surface{transform:translateY(-2px)}`); a self-moving element slides from under a pointer near its edge and flickers.
- [MO-033] Optional hover previews wait for the pointer to settle: put `transition-delay` on the hover state only so leaving is not delayed.
- [MO-034] Press feedback is instant: scale(0.96) on press with a fast spring (400/30); hover scale(1.03).
- [MO-035] Focus feedback: animated focus ring such as `box-shadow: 0 0 0 3px rgba(59,130,246,.5)`; focus-ring transitions always stay.
- [MO-036] Loading → success → error is one continuous motion on the same mounted element (e.g. button spinner morphs to checkmark), never a jump cut.
- [MO-037] Animation must never block content or interaction; interruption and repeated use must behave correctly (reversible transitions, no queued replays).

### Performance
- [MO-038] Render pipeline is layout → paint → composite; per-frame animate `transform` and `opacity` (compositor, 60/120fps). Avoid animating `width`, `height`, `top`, `left`, `right`, `bottom`, `margin`, `padding`, `border-radius` (if it causes layout), `box-shadow`, `filter`, `background-position`.
- [MO-039] CONFLICT: ds-animate says only `transform`+`opacity`, stop otherwise; impeccable says they are foundations, not the whole palette (blur, clip-path, colour, masks allowed by meaning); prefer: transform/opacity for anything per-frame or repeated, other properties only for the bounded focal moment or when the reference's measured motion uses them, kept to isolated regions.
- [MO-040] Replacements: width/height (layout+paint) → `scaleX()/scaleY()` or FLIP for true size; top/left/margin (layout+paint) → `translate()`; box-shadow (paint) → opacity of a pseudo-element holding the shadow; `filter: blur()` (heavy paint) → cross-fade two layers via opacity, or use sparingly; background-position (paint) → translate a child layer; color/background (paint) → often acceptable, or cross-fade layers.
- [MO-041] scaleX/scaleY stretch text and children; use FLIP when content must stay crisp.
- [MO-042] Cheap hover shadow: `.card::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:0 12px 28px rgba(0,0,0,.35);opacity:0;transition:opacity 300ms ease;pointer-events:none}` `.card:hover::after{opacity:1}`.
- [MO-043] FLIP: read First rect, mutate DOM, read Last rect, invert with `translate(dx,dy) scale(sx,sy)` (transform-origin top left), play to `none` via `el.animate(..., {duration:300, easing:'cubic-bezier(0.2, 0, 0, 1)'})`; DOM ends in real layout.
- [MO-044] FLIP/scale distorts border-radius and text; counter-scale direct children or animate position only.
- [MO-045] Height to auto: cross-browser default `grid-template-rows: 0fr → 1fr` with `transition: grid-template-rows 300ms ease` and child `overflow:hidden; min-height:0` (else it won't collapse); where supported `interpolate-size: allow-keywords` (or `height: calc-size(auto, size)`) with `height:0; overflow:clip; transition: height 300ms ease`.
- [MO-046] CONFLICT: ds-animate also allows `max-height` 0 → known max or JS-measured height for accordions; anim-60fps treats height animation as layout work; prefer the grid 0fr→1fr technique, then interpolate-size, max-height only as last resort.
- [MO-047] Avoid layout thrashing: batch all layout reads (`offsetWidth`, `getBoundingClientRect`, `scrollTop`, `getComputedStyle`) before any writes; for many elements read all rects before mutating; do frame work inside `requestAnimationFrame`.
- [MO-048] `will-change: transform` only just before a known animation (hover/parent state), reset to `auto` when idle; never blanket-apply or leave it on large/numerous nodes; prefer it over the `translateZ(0)` hack.
- [MO-049] `transform` percentages are relative to the element's own box, not the parent (unlike `left: %`).
- [MO-050] `filter`/`backdrop-filter` stay expensive: animate their presence via opacity cross-fade, not the blur radius; bound blur, filter, shadow, canvas and shader work to isolated regions.
- [MO-051] Any nonessential loop stops when offscreen or the tab is hidden; measure on target viewports/devices rather than assuming transform is fast.

### Reduced motion and accessibility
- [MO-052] Every animation needs a `prefers-reduced-motion` path with an intentional alternative — tiering (fewer, gentler), not a kill switch; an instant teleport is also disorienting.
- [MO-053] Tier 1 remove: parallax/depth (`transform:none`), large-area slides/translates across the viewport, scale/zoom of large elements, 3D rotation/spin (`animation:none`), auto-playing carousels/marquees (stop + pause control), smooth-scroll hijacking (do not initialise), scroll-jacked pinned scenes, motion paths, anything moving a large part of the screen or implying depth/self-motion.
- [MO-054] Tier 2 soften: small slides/pop-ins become an opacity cross-fade ≤200ms; reduce distance and duration, keep the fact of the transition (e.g. 600ms slide-in becomes 150ms cross-fade; card `transform 400ms` + `opacity 400ms` becomes `opacity 150ms, background-color 150ms`).
- [MO-055] Tier 3 keep: opacity fades (shorten if long), colour/background, focus rings, loading spinners/progress, feedback confirming an action, and motion essential to meaning.
- [MO-056] Global safety net, defined once (verify it exists, do not duplicate): `@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}`. Use `0.01ms`, never `0s` (transitionend/animationend must still fire); iteration-count 1 stops infinite spins. The net alone over-removes Tier 3, so layer targeted overrides on top.
- [MO-057] For elaborate effects opt motion in: static visible default, animation only inside `@media (prefers-reduced-motion: no-preference)`.
- [MO-058] JS/canvas/WebGL/scroll libraries are not covered by CSS: gate with `matchMedia('(prefers-reduced-motion: reduce)')` and listen for `change` so toggling the OS setting applies without reload; build motion and reduced variants from that flag; default to the motion state and sync after load.
- [MO-059] WCAG 2.3.3 (AAA): interaction-triggered motion (scroll, hover) must be disable-able unless essential; honouring prefers-reduced-motion (technique C39) satisfies it. WCAG 2.2.2 (A): any auto-playing motion lasting >5s needs a visible pause/stop control even when reduced motion is off.
- [MO-060] Respect autoplay and sound preferences.

### Cinematic / scroll-driven
- [MO-061] Cinematic intent (premium/immersive scroll; product opening, assembling, exploding, bursting, transforming; camera orbit, dolly, macro inspection; scroll-controlled photographic motion; a reference whose impact comes from changing viewpoint or object state) needs real source media: CSS cannot invent unseen product views.
- [MO-062] Truth modes: illustrative (invented details ok); identity-locked (same product stays stable across frames); evidence-accurate (visible counts, geometry, labels, mechanics match authoritative evidence) — default for real products; never trade accuracy for spectacle.
- [MO-063] Without suitable source media, ship the static layout/fallback; never substitute fades, zooms, still-image crossfades or stock background video and call it equivalent.
- [MO-064] Use only an approved, proven signature asset; never put a weak asset in the hero hoping surrounding UI rescues it.
- [MO-065] Lean default: one master flagship sequence per major journey; reuse approved chapters, crops and clean reversals where truthful; add a 3–5 second supporting shot only for a genuinely new fact; code-native motion everywhere else.
- [MO-066] Keep text, labels and actions in the DOM, never baked into media.
- [MO-067] Exact scroll scrubbing uses all-intra video or a numbered canvas frame sequence; ship the scrubber only if: poster never reappears after the first decoded frame, seeks never overlap, rapid direction changes show no stale/blank frames, poster matches first frame's crop and scale, film is not just still-image crossfades; otherwise use the canvas sequence or static fallback.

### Checks before done
- [MO-068] Only transform/opacity animate per frame (no per-frame Layout/Paint); holds 60fps; no leftover will-change layers.
- [MO-069] Check start, first animated, evenly spaced middle, last animated and settled frames, entrance and exit separately, normal and reduced; never judge motion from one element or one screenshot; scroll reveals after ~1500ms, hover/click after ~600ms.
- [MO-070] Visual: no scaleX-stretched text, FLIP lands on the real layout, no border-radius/text distortion, exit runs before removal, no toast holding space, no FOUC, no jank, before/after states clearly different.
- [MO-071] Each animation: correct property, duration in its range, ease-out enter / ease-in exit, enter longer than exit, not linear, not robotic or floaty, enhances rather than distracts, consistent with same-type elements.
- [MO-072] Reduced path: Tier 1 gone, Tier 2 a ≤200ms fade, Tier 3 survives, no teleporting, 0.01ms not 0s, >5s auto-motion has a pause control.
- [MO-073] Pointer, keyboard, touch, desktop and mobile paths stay usable; no console errors; interruption and repeat use behave.
- [MO-074] Severity: critical = layout-triggering property, missing reduced-motion, blocks interaction; major = wrong easing/duration, missing expected animation; minor = timing tweak, missing stagger, polish.
- [MO-075] Cinematic media: identity/count/geometry, first/end states, forward and backward scrub, crop and fallback verified; six settled checkpoints alone are insufficient; sample risky transitions densely.
- [MO-076] Removing any animation must lose meaning or authored character, not just decoration; never claim smoothness, cinematic parity, accuracy or accessibility without evidence.
