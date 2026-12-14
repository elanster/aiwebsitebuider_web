# Multi-agent website builder: gap analysis and roadmap

11 Dec 2026 · branch `dev_hensalin` · compares the master prompt (16 agents) and `MULTI-AGENT-FLOW.pdf` with the real code.

## 1. What exists today (and is reused, not rewritten)

| Area | Where | State |
|---|---|---|
| Build pipeline | `src/lib/freshbuild.ts` (`freshBuild`, `FreshResult`, `askRetry`) | Works, good quality, **sequential**: plan → foundation → pages 2 at a time → assemble → fix rounds → reviewer. ~36 min. |
| Route | `src/app/api/v1/admin/inspiration/[slug]/fresh/route.ts` | Background job (`jobs.ts`), research step, saves a CMS draft via `finishBuild` + `saveDraftFiles`. |
| AI client | `src/lib/ai.ts` | Anthropic / Gemini / OpenAI-compatible / **queue** provider; tiers small/main/strong; system prompt cached (`cache_control`); provider fallback; call log. |
| Cost | `ai.ts` `startUsageTally` / `usageText` | Whole-build tally (AsyncLocalStorage), price table. **No per-agent breakdown.** |
| Reference intelligence | `refscan.ts`, `refintel.ts`, `refcomponents.ts`, `refframe.ts`, `refblocks.ts`, `refhero.ts`, `reffooter.ts`, `refinner.ts` | Real browser scan: sections, fonts, canvases, frame lines, components, footer, inner pages, screenshots (desktop/scrolled/phone). |
| Motion | `motionrecord.ts`, `motiondiff.ts`, `motiontest.ts`, `motionkit*.ts` | Records reference motion, compares timing, ships only used kit modules (glow, lines, mesh, aurora, videobg …). |
| Research | `indexresearch.ts` (web search when the provider supports it) | Field research + missing facts. Competitors only as part of it. |
| SEO | `siteseo.ts`, `sitemapgen.ts`, `sitestandard.ts`, `finalverify.ts` | Titles/descriptions per page, sitemap, SEO panel. No keyword research. |
| Content honesty | `clonerewrite.facts`, `contract.ts`, `finalverify.markSampleQuotes`, sample-tag rules | Strong: invented facts become marked samples. |
| Images | `stockphotos.ts`, `uniquepictures.ts`, `vectorart.ts`, `shrinkimage.ts` | Search + dedupe + drawn art. No sharpness/colour scoring. |
| Components | `sectionpack-*.ts`, `motionkit-components.ts`, `iconset.ts`, `stickers.ts` | Many packs, mixed quality, no registry metadata. |
| QA | `rendercheck.ts` (allPages), `spacingcheck.ts`, `refcompare.ts`, `sitecheck.ts`, `sitebehaviour.ts`, `fixloop.ts` | Strong checks; fixes are one AI call over many files, sequential rounds. |
| Learning | `scripts/survey-motion.ts`, `data/motion-survey.json`, `hero-motion-report.ts` | Motion survey of 309 templates. No per-agent rules file yet. |
| CMS | drafts, editor, sections, variants, publish flow | Untouched by this work. |

## 2. Gap analysis against the specification

| Spec item | Status | Gap |
|---|---|---|
| A1 Master Orchestrator, parallel phases | **Missing** | Fresh build is one long sequence. Need dependency-aware runner with concurrency cap, per-agent timeout, retry, fallback. |
| Per-agent cost / tokens / time | **Partial** | Whole-build tally only. |
| A2/A3 Reference + visual inspection | **Mostly there** | Exists as code; output is free text (`intel.facts`), not a structured `DesignBrief`. |
| A4 Competitor intelligence | **Partial** | Inside field research; no separate report. Must never invent competitors (web search only). |
| A5 SEO intelligence | **Partial** | No keyword research / per-page keyword plan; needs a web-search-capable provider (cost: ask first). |
| A6 Content | **There** | Written inside page calls; not a separate `copy.json`. |
| A7 Design system | **Partial** | Written by the foundation call as CSS; no `DesignTokens.json`. |
| A9 Page architecture with slots | **Missing** | Pages are free HTML; no slot ownership, so agents cannot write in parallel safely. |
| A10–A13 Hero/components/assets/motion specialists | **Partial** | Kit modules exist; no specialist agents, no component registry metadata. |
| D Deterministic merge | **Missing** | Needs `slots.ts`. |
| A16 QA → owner routing → parallel repair | **Missing** | Checks exist; nothing routes a problem to an owner. |
| Learning between builds | **Partial** | Motion survey only; no agent notes, no stored open problems. |
| Progress dashboard per agent | **Missing** | Job has one `step` string. |
| Image sharpness/colour scoring | **Missing** | |

## 3. Implementation order (small, tested stages)

1. **Foundation (done 11 Dec, uncommitted; tests in `tests/teamcore.test.ts`, 12 pass)**
   - `slots.ts`: `fillSlots`, `applyAttrPatch`, `listSlots` — deterministic merge, unit-tested.
   - `agentpool.ts`: concurrency cap (6, no new dependency), per-agent timeout + one retry, `allSettled`-style results with fallback, per-agent time.
   - Per-agent cost: `withAgent(name, fn)` in `ai.ts` so every `askAI` inside is also counted under that agent.
   - `owners.ts`: every check / gap id → owner agent (layout, banner, components, motion, images, text, seo), grouped per page.
2. **DesignBrief (done 11 Dec, uncommitted)**: `designbrief.ts` builds structured JSON by code from the scan, no AI. New measurements in the scan: card look + hover (`refcards.ts`), vector style inspected only (`refvectors.ts`). Shader glow with film grain now detected (`canvasLook`). Live check: `npx tsx scripts/design-brief.ts <url> [out.json]`; Sola result in `data/briefs/sola.json`. Known: measured entrance time varies a lot between runs on Sola (1.1–2.9 s), so it needs averaging before the motion agent relies on it.
3. **`teambuild.ts` (done 11 Dec, uncommitted; tested end-to-end with a stubbed AI in `tests/teambuild.test.ts`, not yet with a real model)**: behind `BUILD_FLOW=team` in the fresh route, same `FreshResult`; `freshBuild` stays the default; `TEAM_FALLBACK=1` falls back to it on failure. Phases: study + pictures in parallel → plan (strong) → slot plan, tokens, class contract by code (`teamplan.ts`) → shell, one layout agent per page, banner, component batches all at once (max 6 AI calls at once, `TEAM_CONCURRENCY`) → merge by code → motion patches → check → owner repairs in parallel (2 rounds, kept only if serious problems drop) → final code passes. Each agent may write only its own files (`OWNS`). Shared with `freshBuild` now: `collectPictures`, `polishByCode`, `planPages`. Every request starts with `AGENT: <name>` so queue-mode answers can be routed. Not yet: Phase-A SEO/competitor agents, picture scoring, per-agent dashboard panel.
   - **Queue-mode run (11 Dec, free; `scripts/team-queue.ts`, Taskloom test brief on Sola, output in `site-previews/taskloom-team/`)**: 12 requests; 6 agents ran at the same time; 418 s wall time, of which ~4 min was hand-answering. Fixed from it: home-page comparison findings were sent to every page (now tagged with the home page; each page writer sees only its own problems); motion kinds empty when the scroll pass misses (falls back to the study's entrance lines; entrance distance now averages only elements that travel); all render checks now reach their owners (was only `render-space`); the components prompt now says product screens go in `.ui-window`/`data-sample` so sample figures are not flagged as claims; queue mode no longer times out or retries agents. Open: text over the glow's pseudo-element colours is not contrast-checked (checker reads the box colour, not the drawn glow); render-menu/errors/keyboard belong to "build", which has no repair agent; the per-section picture comparison penalises adding real sections (round 1 rose 37→40 and was undone).
4. **Component registry** (metadata + variants + preview pages + tests): banner variants, dashboard screens, card set, logo strip.
5. **Picture agent rules**: size floors, sharpness, colour match, WebP srcset.
6. **SEO + competitor agents** (needs web search: ask before spending).
7. **Per-agent progress in the job** + dashboard panel in the CMS.
8. **Learning**: store open problems per agent after each build; `data/agent-notes/<agent>.md` included in prompts after review.

Then: one real build (≈ $4) only after the user approves.

## 4. Rules kept

No commit without approval · no merge to main · queue mode for tests · no secrets printed · no reference code/assets copied · no invented facts · no bot-protection bypass.
