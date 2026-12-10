# Case file: how the old build works and where its tokens go

Investigated on 10 Dec 2026. The subject is the real old-way build of **Glow** (draft `e1e9e8aa`, 7 Dec 2026, Claude Sonnet 5.5).

## 1. The evidence

| Source | What it shows |
|---|---|
| The Glow draft's saved notes (`source.claude.notes`) | step counts, tool counts, total tokens, what the AI itself said it skipped |
| `backend/src/lib/claudebuild.ts` | the stages, the 18 tools, the step limits, the finish gate |
| `backend/src/lib/agent.ts` | what is re-sent on every step (history, thinking, pictures, cache) |
| `backend/logs/ai-calls.jsonl` | per-call log, but it only started on 7 Dec at 11:51, **after** the Glow build, so its 49 single steps were never logged |

**Missing evidence:** there is no step-by-step record of the real build (which tool, why, tokens per step). The totals below are real; the split between parts is worked out from the code and the totals, so it's an estimate.

## 2. What the old build did (real numbers)

| Stage | Requests | What happened |
|---|---|---|
| Before the AI starts (code, no AI tokens) | 0 | field research (18 web sources, 25 missing facts listed), 2 research kits, 26 design kits put into the rulebook, page plan (5 pages, 2 reference partner pages read), motion theme measured from the reference (10 effects) |
| Main run | **36** | 18 file writes, 49 looks in the browser (look_at_reference, look_at_site, compare_sections), 4 check runs |
| Last pass (skills, text, motion) | **13** | 1 file write, looks and checks |
| **Total** | **49** | **9,904,349 input tokens** (9,003,148 read from cache) and **208,774 output tokens** |

The draft note says "about $8.54", but that used the old, wrong price table. With the real Sonnet 5.5 prices it's about **$5.20**.

## 3. How one step works (from `agent.ts`)

Every step sends the **whole conversation again**:

1. **System prompt and rulebook:** about 43k tokens, cached.
2. **Task:** about 14k tokens (client facts, the reference's blueprint, motion theme), plus 4 reference pictures.
3. **Everything since:** every AI reply (with its **thinking**, which the API requires to be sent back), every file it wrote (whole files inside the write_file call), and every tool result (blueprints, compare text, check lists, read_file output).
4. **Pictures:** only the newest step keeps its screenshots; older ones become "(an earlier picture was removed)".

On average each step sent **about 202,000 tokens** (9.9M ÷ 49), and the conversation keeps growing until the end.

## 4. Where the money went (about $5.20)

| Part | Tokens | Price | Cost | What it is |
|---|---|---|---|---|
| **Cache writes** | about 0.9M | $2.50 / M | **about $2.25 (43%)** | every **new** thing added to the conversation, written once: tool results, screenshots, the AI's own replies and files, the system prompt and task at the start of each run |
| **Output** | 208,774 | $10 / M | **about $2.09 (40%)** | the AI's thinking, its words and the files it wrote. About 30–45k tokens of this is page code; the rest is mostly thinking |
| **Cache reads** | about 9.0M | $0.10 / M | **about $0.90 (17%)** | re-reading the conversation on all 49 steps |

### What this means
- **Fewer steps saves only part of the cache reads** ($0.90 at most). That's why grouping helps less than it looks, and it costs thinking between results.
- **The biggest bucket is cache writes**: the size of what the tools send back. A tool that returns a long text costs that text once and then every later step re-reads it.
- **Output is mostly thinking**: that's the intelligence you want to keep, so it shouldn't be cut.
- **Whole-file rewrites:** 18 file writes means fixes often rewrote whole files (10k tokens for the index) instead of changing a few lines with edit_file. That costs output **and** stays in the history.

## 5. Gaps the old build left (from its own notes)

These quality gaps are worth fixing with the money we save:

1. Last pass: "**I did not re-open the other four pages** in the browser, and I did not run the section-by-section compare past the hero."
2. "`test_motion` and `test_behaviour` **were not re-run** after these changes."
3. "**I did not re-open every section**" after the final fixes.
4. Against the reference: **1 section fewer** than the reference (10 vs 11) and **1 dark band fewer** (1 vs 2).
5. 14 photos were reused across pages; 50 demo pictures were left on the site.
6. Pricing and Gallery were "left untouched" in the final fixes.

## 6. The plan: same steps and thinking, better result, fewer tokens

### Rule 1: don't cut thinking or steps
- **Remove the grouping rule** (A1 from 9 Dec). The AI works one action at a time again, sees each result, and thinks before the next. About 36 + 13 steps, as before.

### Rule 2: send less repeated text (same information)
| # | Change | Saves | Quality |
|---|---|---|---|
| 1 | Motion list sent once (done 9 Dec) | about 650 tokens per step | same |
| 2 | Kit manual sent once (done 9 Dec) | about 1k tokens per extra kit call | same |
| 3 | Better cache, the last 2 messages (done 9 Dec) | fewer re-writes | same |
| 4 | **Old file contents in the history become a short note** ("index.html written, 39k characters; read_file shows the current version") | the 18 whole files no longer re-read on every later step | same: the AI reads the current file when it needs it |
| 5 | **Old long tool results get shortened** once used: an old compare_sections or run_checks keeps its findings, without the full blueprint text | cache reads on all later steps | same: the findings stay |
| 6 | **Fixes with edit_file, not whole rewrites** (a clearer rule, and the finish report shows how many whole rewrites happened) | output and cache writes | same or better: fewer accidental losses in a rewrite |
| 7 | Tool results made **shorter in their wording** (same facts, fewer words) | cache writes, the biggest bucket | same |

### Rule 3: spend some of the savings on better quality (fill the gaps in section 5)
| # | Change | Fixes gap |
|---|---|---|
| 8 | The last pass may not finish until **every page** was looked at after the last change | 1, 3, 6 |
| 9 | The finish gate also asks for **test_motion and test_behaviour** after the last file change | 2 |
| 10 | The finish gate names **missing sections and dark bands** from the reference comparison | 4 |
| 11 | The report lists photos used on more than one page, so the AI swaps them where it has others | 5 |

### Rule 4: measure everything (the investigation that is still missing)
| # | Change |
|---|---|
| 12 | **A step log** for every build: step number, tool(s), the AI's one-line reason, and tokens in, out, cache read and cache write, saved as a table with the draft. Then every step of every build can be seen, like this case file but exact. |
| 13 | Each step also records **what the conversation is made of** (system, task, thinking, files, each tool's results, pictures), so we see exactly what to trim next |

## 7. Order of work
1. Add the step log (12, 13) and test it in queue mode (free).
2. Remove the grouping rule; add 4–7 (fewer tokens, same steps); test in queue mode.
3. Add 8–11 (better quality); test in queue mode.
4. **With an OK:** one real Glow build (about $4–5) gives the exact step table, compared with the old build's numbers above.

## 8. Expected result (estimate until measured)
- **Steps and thinking:** the same as the old build (about 49 requests).
- **Quality:** better: every page and section checked again at the end, motion and behaviour re-tested, missing sections named.
- **Cost:** below $5.20. How much lower depends on how much of the 0.9M cache writes is long tool results and old files; the step log (12, 13) will show the exact number.
