# Plan for 10 Dec 2026: fewer AI tokens, less Supabase data

Branch: `dev_hensalin`. Nothing here is committed, merged or deployed.

On 9 Dec the code was put back to the last commit (`ef71226`). Every code change from 9 Dec is saved in this folder, so it can be tested and put back tomorrow, one part at a time.

| File in this folder | What it is |
|---|---|
| `changes.patch` | all code changes from 9 Dec (12 files) |
| `tokensave.test.ts` | the new test file (goes to `backend/tests/`) |
| `PLAN.md` | this plan |

---

## Part A: the AI build with fewer tokens (the "10 step" build)

### What the old build does today
- It is the agent build (`claudebuild.ts` → `runAgent` in `agent.ts`): research, plan, slogans, writing the pages, comparing every section with the reference, fixing, checks, then a last pass.
- It takes about **45–50 AI requests**. Each request re-reads the whole conversation (about 90,000 tokens at the start, growing every step).
- The real Glow build cost about **$5.20** (Sonnet 5.5):

| Part | Cost |
|---|---|
| Output (pages, CSS, code, slogans), about 209,000 tokens | about $2.09 |
| Cache writes | about $2.20 |
| Cache reads | about $0.90 |

### The changes in `changes.patch` (the build itself stays the same)

| # | Change | File | Why |
|---|---|---|---|
| A1 | **Grouped steps:** one new rule tells the AI to ask for all the tools it already knows it needs in one reply (for example write a page, then look at it and compare it in the same reply) | `backend/src/lib/claudebuild.ts` (system prompt) | biggest saving: about 45–50 requests → about 10 |
| A2 | **Motion list once:** the reference's measured entrance list was sent twice on every step; now once (`dropDuplicateEntrances`) | `claudebuild.ts` | about 650 tokens per step |
| A3 | **Kit manual once:** a second `add_motion_kit` call returned the whole 4,000-character manual again; now only the new module's lines (`kitManual`) | `claudebuild.ts` | fewer repeated tokens |
| A4 | **Motion list size:** 16 entrances instead of 14, so A2 loses nothing | `backend/src/lib/refmotion.ts` | accuracy |
| A5 | **Cache fix:** the last 2 messages are cache points, not only the last 1 | `backend/src/lib/agent.ts` (`markCache`) | more is read from cache (about 20× cheaper) |
| A6 | **Correct prices:** Sonnet 5.5 is $2 in / $10 out / $0.10 cache read; also Sonnet 5, Opus 5.5, Haiku 5.5 | `backend/src/lib/buildestimate.ts` | the app showed too high a cost |
| A7 | Tests for A2, A3, A5, A6 | `backend/tests/agent.test.ts`, `buildestimate.test.ts`, `tokensave.test.ts` | |

### Also in `changes.patch` (round build, off by default)
These only run with `BUILD_MODE=rounds` (the 15-step build that had gaps):
- `backend/src/lib/roundbuild.ts`: fixes from the Glow test.
- `claudebuild.ts`: the round build also gets the client's own current website text.
- `backend/src/lib/pagechrome.ts`: links to a section on the same page are checked correctly (a real fix for any build).
- `backend/scripts/round-test.ts`: can run either build (`BUILD_MODE=agent` for the old way).
- Tests: `roundbuild.test.ts`, `roundflow.test.ts`, `pagechrome.test.ts`.

### What the queue test on 9 Dec showed
- A full old-way Glow build in **queue mode** (no real AI; Claude Code wrote the answers) finished in **10 requests**: 8 for the build, 2 for the last pass.
- All 11 sections were compared with the reference. The final check was 45 of 45 ok, and filters, menus and the hero slideshow work.
- Saved as draft `89d85abc` ("Glow (old way, fewer tokens, queue test)").
- It proves the **flow**, not the real AI's quality or cost. Expected cost about **$3.50–4** instead of about $5.20 (estimate, not measured).

---

## Part B: Supabase is over its free limit

### The problem
- **Egress** (data sent out of Supabase): **10.65 GB of 5 GB (213%)**. Grace period until **3 Jan 2027**; after that the database may answer with error 402 and the app can't load or save drafts.
- **Database size:** 0.173 of 0.5 GB (35%): fine for now.

### Measured on 9 Dec (read-only queries; query statistics since 4 Dec)

| What was read out | About | Share |
|---|---|---|
| Pictures read from `site_draft_blobs` (about 7,650 reads × 131 KB) | 1.0 GB | 65% |
| Whole draft rows with every page file (613 reads; the code doing this is not found yet) | 0.38 GB | 25% |
| All History versions' files at once (to collect picture names) | 0.2 GB | 12% |
| Draft list sending each draft's full settings (`source`) | 0.06 GB | 4% |

About 1.6 GB in 5 days, or about 9 GB a month.

### What the database holds
- Pictures: `site_draft_blobs` 118 MB (885 rows), stored as **base64 text**, **not converted to WebP**:

| Format | Count | Size | Average |
|---|---|---|---|
| JPG | 300 | 66 MB | 226 KB |
| PNG | 26 | 19 MB | 756 KB |
| WOFF2 fonts | 267 | 5 MB | 19 KB |
| MP4 | 1 | 4.75 MB | — |
| WebP | 33 | 4 MB | 125 KB |

- Test drafts take about 31 MB. "Saffron & Smoke v2" alone is 23 MB (308 pictures).
- Unused pictures: 3.5 MB (from a deleted test draft).

---

## To-do for tomorrow

### 1. Put the token changes back and test them
- [ ] Put the patch back, from the repository root:
  ```powershell
  git apply docs/plans/2026-12-10/changes.patch
  ```
  ```powershell
  Copy-Item docs/plans/2026-12-10/tokensave.test.ts backend/tests/
  ```
- [ ] Run the tests (`backend`): `npm test`, then `npx tsc --noEmit` and `npx eslint`. On 9 Dec: 533/533 pass.
- [ ] Queue test (no real AI money), in `backend`:
  ```powershell
  $env:AI_PROVIDER='queue'; $env:AI_BATCH='0'; $env:BUILD_MODE='agent'; npx tsx --env-file=.env.local scripts/round-test.ts e1e9e8aa "Glow (queue test)"
  ```
  Answer the requests with `node scripts/ai-queue.cjs list` and `node scripts/ai-queue.cjs answer <id> <file>`.
- [ ] Decide: one **real** build (about $4, real money) to measure the true cost and the real AI's quality. Only with an OK.
- [ ] Decide which parts to keep: A1–A7 (token savings), the `pagechrome.ts` fix, the round-build fixes.

### 2. Cut Supabase egress (urgent: before 3 Jan 2027)
- [ ] Log every picture read from the database to see why the disk cache misses, then fix it (biggest saving).
- [ ] Find the 613 full-draft reads and send them through the draft cache (`lib/draftcache.ts`).
- [ ] Collect picture names inside the database instead of downloading every version's files (`lib/drafthistory.ts`).
- [ ] Draft list (`api/v1/admin/drafts/route.ts`): send only the fields the list shows, not the full `source`.
- [ ] Measure again after the fixes (goal: well under 5 GB a month).

### 3. Make the database smaller (no deleting needed)
- [ ] Convert JPG/PNG to **WebP** and shrink very large photos (for example at most 1920 px wide) when saved; convert the existing ones once with a script and update the page links. Estimate: JPG 66 MB → about 30 MB, PNG 19 MB → about 3–5 MB.
- [ ] Store pictures as **binary instead of base64** (about 25% smaller). Needs a data migration.
- [ ] Automatic cleanup of pictures no draft or version uses.
- [ ] Optional: keep at most about 30 History versions per draft.

### 4. Needs a person's decision
- [ ] Which test drafts to delete (permanent). Candidates: the "Test …", "(API test)", "queue test" drafts and "Saffron & Smoke v2".
- [ ] Upgrade Supabase to a paid plan, or not: a billing decision for the manager.
- [ ] Merging to `main`: only with the manager's OK.

---

## Rules that still hold
- Test with queue mode (`AI_PROVIDER=queue`); no real AI without an OK.
- Never print passwords or keys from `backend/.env.local`.
- No real GitHub repos in tests. No publishing, deleting or sending without asking.
