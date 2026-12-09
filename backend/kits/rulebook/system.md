## UI system and accessibility

### Priorities and principles
- [SY-001] Resolve competing concerns in this priority order: 1 Accessibility (critical), 2 Touch and interaction (critical), 3 Performance (high), 4 Style selection (high), 5 Layout and responsive (high), 6 Typography and color (medium), 7 Animation (medium), 8 Forms and feedback (medium), 9 Navigation patterns (high impact), 10 Charts and data (low).
- [SY-002] Treat accessibility as baseline engineering, never an optional post-launch pass; target WCAG 2.2 AA minimum. CONFLICT: frontend-designer says WCAG 2.1 AA, unprompted-a11y says WCAG 2.2; prefer 2.2 AA (a superset).
- [SY-003] Build component-driven (atomic design: small reusable parts composed into sections); prefer composition over inheritance; express variants with modifier classes (BEM, e.g. `.btn--primary`, `.btn--lg`) instead of one-off styles.
- [SY-004] Match the visual style to the product type, audience and usage context (age group; commute, leisure or work) and stated style keywords (minimal, playful, vibrant, dark, content-first, immersive); apply it consistently; never mix flat and skeuomorphic randomly.
- [SY-005] Keep one master design system (tokens + rules) for the whole site; a page-specific override applies only on that page and wins over the master there; otherwise use master rules exclusively.
- [SY-006] Tune three dials per site: variance (low 1-3 centered/minimal; mid 4-7 balanced/modern; high 8-10 bold/asymmetric such as brutalism or bento grids); motion (low subtle micro-interactions; mid standard scroll reveal/stagger; high complex choreography such as pinning, FLIP transitions, split-text); density (low spacious 24-96px spacing scale for marketing pages; mid standard 16-64px default; high dense 8-32px for dashboards). Unset dial = keep the default.

### Tokens and CSS variables
- [SY-007] Put every design value in CSS custom properties in ONE token home: a `:root` block in the global stylesheet loaded first (optionally split by comment sections: colors, spacing, typography); before adding tokens, list existing ones and never duplicate or conflict with them.
- [SY-008] Use three layers: primitive (raw values) -> semantic (purpose aliases) -> component (component-specific). Example: `--color-blue-600:#2563EB; --color-primary:var(--color-blue-600); --button-bg:var(--color-primary);`.
- [SY-009] Define before you reference: a token must exist in the token home before any rule uses it; add primitive first, semantic alias second, component token only when one component genuinely needs its own knob.
- [SY-010] Name primitives `--color-{hue}-{shade}`, `--space-{n}`, `--radius-{size}`; semantic `--color-primary`, `--color-primary-dark`, `--color-surface`, `--color-text`, `--color-border`, `--color-on-primary`, `--color-background`, `--font-heading`; component `--button-bg`, `--card-shadow`.
- [SY-011] Name by role, never appearance: no `--blue` or `--dark-gray`; `--color-primary` survives a rebrand from blue to green, `--color-blue` does not.
- [SY-012] One token per meaning: two tokens with the same value and the same meaning -> merge them; consolidate duplicates.
- [SY-013] Never write raw hex/rgb/hsl, px font sizes, font weights, line heights, shadows, radii or z-index numbers in component rules; reference tokens. Correct: `background:var(--slide-bg); color:var(--color-primary); font-family:var(--typography-font-heading)`. Wrong: `#0D0D0D`, `#FF6B6B`, `'Space Grotesk'` written inline.
- [SY-014] Tokenize six categories: colors, spacing, typography (sizes, weights, line heights), shadows, radii, z-index (named z-index scale, no magic numbers). Values repeated many times (more than 5 occurrences) are the first candidates.
- [SY-015] Don't tokenize everything: `border:1px solid` needs no token for `1px`; tokenize values that change across themes or appear in multiple places.
- [SY-016] Avoid inline `style=""`; move values to a CSS class; if a value must be set dynamically from JS, set it to a token (`el.style.backgroundColor='var(--color-primary)'`) or set a custom property.
- [SY-017] If a design brief gives a color system and typography, use its exact hex values and font names as the primitive tokens; otherwise extract primitives from the brand colors and typography.
- [SY-018] Store colors in HSL (or channels usable with alpha) so opacity variants can be derived; document every token's purpose in a short CSS comment.
- [SY-019] Dark mode reuses the same semantic names with different values and overrides ALL semantic tokens; the test of a good semantic layer is that switching theme changes colors correctly with no component edits. Example light `--color-surface:#f9fafb; --color-text:#111827; --color-border:#e5e7eb; --color-primary:var(--color-blue-500 /*#3b82f6*/)`; dark `--color-surface:#111827; --color-text:#f9fafb; --color-border:#374151; --color-primary:var(--color-blue-400)`; `--color-primary-dark:var(--color-blue-700 /*#1d4ed8*/)`.
- [SY-020] Theme switching mechanism: default to `@media (prefers-color-scheme: dark){:root{…}}`; if the site offers a theme toggle, also mirror the overrides on `[data-theme="dark"]` (or `.dark`) on the root element (sources use all three; any is valid as long as semantic names stay identical).
- [SY-021] Support both light and dark modes in components; verify contrast separately in dark mode using accessible color pairs (dark secondary text is a common failure).
- [SY-022] Default token set when no brand is given: primary `#0066FF`, primary-hover `#0052CC`, on-primary `#FFFFFF`; surface `#FFFFFF`, surface-variant `#F5F5F5`, on-surface `#1A1A1A`; border `#E0E0E0`, border-hover `#BDBDBD`; error `#D32F2F`, success `#388E3C`, warning `#F57C00`, info `#1976D2`; focus `#0066FF`; dark: surface `#1A1A1A`, surface-variant `#2A2A2A`, on-surface `#FFFFFF`, border `#3A3A3A`.
- [SY-023] Shadow tokens: sm `0 1px 2px rgba(0,0,0,.05)`; md `0 4px 6px rgba(0,0,0,.1)`; lg `0 10px 15px rgba(0,0,0,.1)`; xl `0 20px 25px rgba(0,0,0,.15)`.
- [SY-024] Transition tokens: fast `150ms ease`, base `200ms ease`, slow `300ms ease`.
- [SY-025] When tokenizing existing CSS, change only the value, never layout, structure or behavior; the result must look identical at desktop (1280x900) and mobile (375x812); a difference means the token value is wrong.

### Spacing, type and radius scales
- [SY-026] Spacing sits on a 4px grid; odd or fractional px values (e.g. 13px, 7.5px) in margin/padding/gap/size are off-grid and must be replaced (borders, outlines, shadows and translate offsets exempt). Scale: 4, 8, 12, 16, 24, 32, 48, 64px (0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4rem). CONFLICT: design-tokens names primitives `--space-{n}` = n x 4px (`--space-1:4px; --space-2:8px`), frontend-designer calls the scale "8px base" and names 24px `--space-5`, 32px `--space-6`, 48px `--space-8`, 64px `--space-10`; prefer one consistent naming in the token home and keep the px values; component px values below are authoritative.
- [SY-027] Minimum 8px spacing between adjacent touch targets.
- [SY-028] Type scale: xs 12px (0.75rem), sm 14px (0.875rem), base 16px (1rem), lg 18px (1.125rem), xl 20px (1.25rem), 2xl 24px (1.5rem), 3xl 30px (1.875rem), 4xl 36px (2.25rem). Body base 16px; never body text under 12px.
- [SY-029] Line heights: tight 1.25 (headings), normal 1.5 (body default), relaxed 1.75.
- [SY-030] Font stacks: sans `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`; mono `"SF Mono", Monaco, "Cascadia Code", monospace`. CONFLICT: frontend-designer says use system fonts and avoid too many web fonts; ui-ux-pro-max recommends curated heading/body font pairings; prefer one heading + one body pairing with few weights for premium marketing sites, with the system stack as fallback.
- [SY-031] Radius scale: sm 4px (0.25rem), md 8px (0.5rem), lg 16px (1rem), full 9999px.
- [SY-032] Avoid gray-on-gray text; use semantic color tokens for text/background roles.

### Components and states
- [SY-033] Use semantic HTML and native elements first: `<button>`, `<a href>`, `<input>`, `<select>`, `<details>/<summary>`, `<dialog>` before any `div` + `role` + `tabindex`; never use divs as buttons.
- [SY-034] State spec for primary controls: background default primary / hover primary-dark / active primary-darker / disabled muted; text white / white / white / muted-fg; border none / none / none / muted-border; shadow sm / md / none / none.
- [SY-035] Button base: `display:inline-flex; align-items:center; justify-content:center; gap:8px`; font sans, weight 600; no text-decoration; no border; radius md (8px); cursor pointer; `min-height:44px`; focus-visible ring per SY-075; disabled `opacity:.5; cursor:not-allowed`; hover styles only `:hover:not(:disabled)`.
- [SY-036] Button variants: primary (bg `--color-primary`, text `--color-on-primary`, hover `--color-primary-hover`); secondary (bg `--color-secondary`, text `--color-on-secondary`); ghost (transparent bg, text `--color-primary`, `1px solid currentColor` border). Sizes: sm padding 8px 12px, text sm; md 12px 16px, text base; lg 16px 32px, text lg.
- [SY-037] Loading button: disable it while loading, set `aria-busy="true"`, show a spinner or "Loading..." text, announce with `aria-live="polite"`; always give loading feedback for async actions.
- [SY-038] Card: radius lg (16px), bg `--color-surface`; variants elevated (shadow md), outlined (`1px solid var(--color-border)`), filled (bg `--color-surface-variant`); padding none / sm 12px / md 16px / lg 32px.
- [SY-039] Interactive card: make it a native `<button>` or a link (no redundant role/tabindex); cursor pointer; `transition: transform .2s, box-shadow .2s`; hover `translateY(-2px)` + shadow lg; focus-visible ring.
- [SY-040] Compose cards from classes (`.card` > `.card-header`, `.card-body`) rather than bespoke markup per instance.
- [SY-041] Icon-only button: `aria-label` on the button, icon `aria-hidden="true"`; decorative icons always `aria-hidden="true"`.
- [SY-042] Use SVG icons from one consistent set; never emoji as icons.
- [SY-043] Every component handles loading and error states as well as default, hover, active, focus and disabled.
- [SY-044] Never rely on hover alone to reveal content or actions (touch has no hover); never make state changes instant (0ms) — give them a short transition.
- [SY-045] Badges/chips: keep labels on one line (`white-space:nowrap`) with graceful overflow; announce changing badge counts to screen readers (polite live region); chip animations must tolerate rapid repeated interaction (interruptible, no stuck states).
- [SY-046] Headings: prevent orphan last words with `text-wrap:balance` on headings.
- [SY-047] Charts: include legends and tooltips (or direct labels), use accessible colors, never convey meaning by color alone.
- [SY-048] Deck/slide-style sections: link the shared tokens stylesheet and use `var()` exclusively (e.g. `var(--slide-bg)`); center-align content; focus on persuasion/conversion; provide navigation by keyboard arrows, click and a progress bar; alternate emotional beats "What is" (frustration) <-> "What could be" (hope), with pattern breaks at the 1/3 and 2/3 positions. CONFLICT: design-system says render charts with Chart.js, not CSS-only bars; frontend-designer says minimal JS; prefer a real chart over fake CSS bars: inline SVG (never a script from a CDN; when interaction is needed use a chart library the build downloads into js/vendor), e.g. a line chart with brand colour stroke, 0.1-alpha fill, curve tension 0.4.

### Forms
- [SY-049] Every `<input>`, `<textarea>`, `<select>` has a persistent visible `<label for>`; never placeholder-only labels (placeholders vanish on typing and fail contrast).
- [SY-050] Put hint/helper text in an element with an id, linked via `aria-describedby`; mark required fields with `required`/`aria-required="true"` and a visible `*` that has an accessible name ("required").
- [SY-051] Errors: show inline next to the field, link via `aria-describedby`, set `aria-invalid="true"`, announce with `role="alert"`; never signal errors by red border alone (color-only failure); never only at the top of the form; for long forms add an error summary in addition to inline errors; validate inline with clear wording of what is wrong and how to fix it.
- [SY-052] Single choice among 2-5 visible options -> `<fieldset>` + `<legend>` + radio inputs; independent boolean opt-in ("Remember this device") -> checkbox, never a lone ungrouped radio.
- [SY-053] Use progressive disclosure; don't overwhelm users with every field upfront.
- [SY-054] Authentication forms (WCAG 3.3.8 Accessible Authentication): no cognitive tests; allow paste and password managers.

### Navigation and information architecture
- [SY-055] Base the IA on the content inventory, the primary users and their roles, their mental model (by task, category or frequency), the top 3-5 tasks, and the expected scale/growth; plan the sitemap tree first, then map it to navigation levels and record why each group exists and why each label was chosen.
- [SY-056] Group by what users do (task-based), not by system architecture; order most-used items first in each group; each item belongs in exactly one group (mutually exclusive); progressive disclosure — show the minimum, put details in sub-pages or tabs.
- [SY-057] Labels: use the users' own words, not internal jargon; be specific ("Protection policies" not "Policies" when other policy types exist); be consistent (if "Create" is used, never "Add"/"New" elsewhere); sentence case ("Data catalog" not "Data Catalog"); nouns for navigation ("Users" not "Manage Users"); 2-3 words maximum per nav item.
- [SY-058] Depth: level 1 = primary nav sections; level 2 = page tabs or sub-pages; level 3 = rare, use breadcrumbs; at level 4+ reconsider the IA.
- [SY-059] Breadcrumbs: show Parent > Child > Current when depth exceeds 2 levels; the current page is not a link (mark it `aria-current="page"`).
- [SY-060] Sidebar navigation (docs/portal-style sites): expanded 220px wide with icon + text label; collapsed 56px icon-only with tooltips; group labels 11px uppercase headers; active item light primary tint background (blue-100) + dark primary text (blue-750); footer items (settings, docs, collapse toggle) pinned to bottom; 8-10 visible items max without scrolling; 2-4 groups max, used sparingly; leave room for 2-3 more items.
- [SY-061] Page tabs (secondary, sub-sections within one page context): underline style with a primary-color (blue-750) active indicator; 3-6 tabs, max 6; may show counts ("Fields (12)").
- [SY-062] Toggle tabs (tertiary, pill style) only to switch views of the same data, 2-3 options ("Grid / List", "All / Active / Archived").
- [SY-063] Bottom navigation on mobile: 5 items maximum; never overload any nav.
- [SY-064] Back behavior must be predictable (real URLs, browser back works); every page and meaningful state is deep-linkable (unique URL or `#fragment`).
- [SY-065] Check scalability: new content must fit existing groups; nav and tab bars must have room to grow.

### Responsive
- [SY-066] Mobile-first: base styles for 320px, enhance with `min-width` queries at 768px (48rem, tablet) and 1024px (64rem, desktop); use the same breakpoints everywhere; progressive enhancement.
- [SY-067] Include `<meta name="viewport" content="width=device-width, initial-scale=1">`; never disable zoom (no `user-scalable=no`/`maximum-scale=1`); no horizontal scroll at any width; no fixed px container widths — use max-width + fluid width; avoid fixed px values everywhere.
- [SY-068] Container: padding 16px mobile, 24px at >=768px, 32px at >=1024px with `max-width:1200px; margin:0 auto` (frontend-designer scale).
- [SY-069] Fluid type: h1 `clamp(2rem,5vw,3.5rem)` with leading tight; h2 `clamp(1.5rem,4vw,2.5rem)`; p `clamp(1rem,2vw,1.125rem)` with leading normal.
- [SY-070] Layout with flexbox and grid: auto-fit grids `repeat(auto-fit,minmax(280px,1fr))` (cards) or `minmax(250px,1fr)` (galleries) with 16px gap; 12-column grid (`repeat(12,1fr)`, 16px gap) whose spans (e.g. span 4) stack to span 12 at <=48rem; container queries for components (`container-type:inline-size`; switch column -> row when container >=400px); logical properties (`margin-inline-start` not `margin-left`).
- [SY-071] Touch targets at least 44x44px.
- [SY-072] Fixed/sticky bars respect device safe areas (`padding: env(safe-area-inset-*)` with `viewport-fit=cover`).
- [SY-073] Right-to-left languages (Arabic, Hebrew, Persian, Urdu, `dir="rtl"`): use logical properties so layout mirrors; check per component that icons, carousels, motion paths and charts mirror; if a style encodes reading direction, say so and offer a mirrorable alternative.

### Accessibility (WCAG 2.2)
- [SY-074] Measure contrast, never eyeball it (especially tinted paper neutrals, muted captions, dark-mode secondary text): normal text (<24px, or <18.66px bold) >= 4.5:1, aim >= 7:1 (AAA) for primary reading prose; large text (>=24px, or >=18.66px bold) >= 3:1; UI controls, input borders and functional icons >= 3:1 against the adjacent surface (unless a high-contrast text label already defines the boundary); disabled controls exempt from 4.5:1 but stay legible (~2.2:1+) so users see what is disabled and why.
- [SY-075] Every interactive element shows a clear `:focus-visible` ring: `outline:2px solid var(--color-focus|--accent); outline-offset:2px` (2-3px allowed), or a dual-ring box-shadow over varied backgrounds; never `outline:none` without an immediate high-contrast `:focus-visible` replacement; never remove focus rings.
- [SY-076] Focus not obscured (WCAG 2.4.11): sticky headers/footers must not hide the focused element (e.g. `scroll-padding-top` equal to header height).
- [SY-077] Full keyboard navigation; DOM order matches visual reading order; never positive `tabindex` (1+).
- [SY-078] Modals/drawers: use `<dialog>` (`role="dialog"`, `aria-modal="true"`); on open move focus to the first focusable element; keep Tab/Shift+Tab inside while open; close on Escape; return focus to the trigger on close; never ship inaccessible modals.
- [SY-079] First focusable element is a skip link `<a href="#main-content">Skip to main content</a>`: positioned off-screen (`position:absolute; top:-40px; left:0`), primary bg, on-primary text, padding 8px 16px, no underline, `z-index:100`, `top:0` on `:focus`; the target `<main id="main-content">`.
- [SY-080] Use landmarks (header, nav, main, footer) and a proper heading hierarchy (one h1, no skipped levels).
- [SY-081] Every meaningful image has alt text; decorative images `alt=""`.
- [SY-082] Provide ARIA labels where no visible text names a control; support screen readers.
- [SY-083] Links inside prose stay underlined (`text-decoration:underline; text-underline-offset:3px`) so color-vision-deficient readers can identify them.
- [SY-084] Dragging movements (WCAG 2.5.7): anything operated by dragging (sliders, carousels, reorder) also works with a single click/tap.
- [SY-085] Motion: timing fits context (micro-interactions vs. larger transitions; not one duration for everything); motion conveys meaning and keeps spatial continuity; use natural easing or spring-like curves; exits faster than entrances; never animate width/height (use transform/opacity); always honor `prefers-reduced-motion`. CONFLICT: frontend-designer button uses `transition: all 0.2s ease`; ui-ux-pro-max warns against single durations and layout-property animation; prefer transitioning named properties (color, background, box-shadow, transform, opacity) with the 150/200/300ms tokens.

### Performance
- [SY-086] Ship minimal CSS/JS: no unused CSS, no large JS bundles, only code that is used (tree-shaken), load page-specific scripts only on pages that need them; no render-blocking resources.
- [SY-087] Inline critical above-the-fold CSS (body, header, hero) in `<style>`; load the full stylesheet async (`<link rel="stylesheet" href="styles.css" media="print" onload="this.media='all'">`).
- [SY-088] Images: WebP/AVIF, optimized; below-the-fold `loading="lazy" decoding="async"`; reserve space (width/height or aspect-ratio) so CLS < 0.1; never ship unoptimized images.
- [SY-089] Avoid layout thrashing (batch DOM reads before writes); keep main-thread work small; debounce/throttle scroll, resize and input handlers; render very long lists incrementally (virtualize).
- [SY-090] Limit web fonts (see SY-030); system fonts cost nothing.

### CSS hygiene
- [SY-091] Use BEM-style class naming; no `!important`; no nesting deeper than 3 levels; no browser-specific hacks; no inline styles.

### Checks before done
- [SY-092] No hardcoded colors, off-grid spacing, raw font sizes/weights/line heights, shadows, radii or magic z-index outside the token home; no new hardcoded values introduced; token names follow primitive -> semantic -> component and describe role, not appearance; no duplicate same-meaning tokens.
- [SY-093] Dark mode (if present) overrides all semantic tokens; contrast verified in light and dark.
- [SY-094] Verify at 375x812 mobile and 1280 desktop: no horizontal scroll, no layout shift, mobile viewports not ignored.
- [SY-095] Accessibility pass: contrast ratios (SY-074), keyboard navigation and tab order, visible focus, ARIA attributes valid, semantic HTML/landmarks/headings, labels and error wiring, alt text, focus management in dialogs, touch targets 44x44px with 8px+ spacing, reduced motion honored.
- [SY-096] UI polish pass: one consistent icon set (SVG, no emoji), interaction feedback on every control (hover, active, loading), safe-area padding on fixed bars.
