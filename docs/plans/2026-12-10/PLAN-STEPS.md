# Plan: fewer tokens, fewer steps, smaller pictures, tested in queue mode

Branch `dev_hensalin`. Each part is tested in **queue mode** first (`AI_PROVIDER=queue`, no AI cost). A real AI build only runs with an OK.

---

## Part 1: Fewer steps and tokens in the AI build

**Today:** about 45–50 AI requests per build, about $5.20 (real Glow build).
**Goal:** about 10–12 requests, about $3.50–4 (estimate), with the same research, slogans and checks.

### The build flow after the change (about 10 requests)

| Request | What the AI does in ONE reply |
|---|---|
| 1 | Study: look at the reference, load the motion kit, all photo searches at once |
| 2 | Plan (section map, slogans) and write ALL pages, CSS and JS; then look at the site and run every check |
| 3 | Fix what the checks found; compare sections S1–S3 with the reference |
| 4 | Fix; compare S4–S6 |
| 5 | Fix; compare S7–S9 |
| 6 | Fix; compare S10–S11 and the other pages |
| 7 | Final checks (all pages, all widths, motion) and the report |
| 8–10 | Last pass: skills, text and slogans, motion; then done |

### Changes (ready in `changes.patch`)
1. **Grouped steps:** one rule tells the AI to ask for all the tools it already knows it needs in one reply.
2. **Motion list once:** the reference's entrance list is no longer sent twice on every step.
3. **Kit manual once:** adding a module returns only that module's lines, not the whole manual again.
4. **Better cache:** the last 2 messages are cached, so more is read at the cheap rate.
5. **Correct prices** in the app (Sonnet 5.5: $2 in / $10 out / $0.10 cache read).

### Possible next savings (to check tomorrow)
6. **Fewer pictures per step:** send at most 4–6 screenshots per reply and drop old ones sooner.
7. **Shorter system prompt:** the rulebook is about 43k tokens on every request; send only the rules this site needs.
8. **Last pass in the same conversation, or shorter:** today it starts a new conversation with the whole task again (about 57k characters).

---

## Part 2: Smaller pictures and database

**Today:** pictures are stored as **base64 text** in the database, in their original format, **not WebP**. They take 118 MB of the 173 MB database:

| Format | Count | Size |
|---|---|---|
| JPG | 300 | 66 MB |
| PNG | 26 | 19 MB |
| WebP | 33 | 4 MB |

**Goal:** about 30 MB of pictures instead of about 100 MB (estimate), with nothing deleted.

### Changes
1. **WebP on save:** every new picture (photo search, upload, AI picture) is converted to WebP and very large photos are shrunk to at most 1920 px wide, using `sharp`, which the backend already has.
2. **Convert the existing pictures once:** a script converts JPG/PNG to WebP and updates the page links (`.jpg` → `.webp`). It runs on a test draft first.
3. **Binary instead of base64:** about 25% smaller; needs a data migration.
4. **Automatic cleanup:** remove pictures no draft or History version uses.
5. **Delete test drafts** (about 31–54 MB): only the ones you pick, because it's permanent.

---

## Part 3: Less Supabase egress (urgent, before 3 Jan 2027)

**Today:** 10.65 of 5 GB (213%), about 9 GB a month.

| Fix | Saves (estimate) |
|---|---|
| Find why pictures are read from the database although the disk cache has them | up to 65% |
| Send the 613 full-draft reads through the draft cache | about 25% |
| Collect picture names inside the database, not by downloading every version | about 12% |
| Draft list: send only the shown fields | about 4% |
| WebP and binary pictures (Part 2) | every picture read gets smaller |

**Goal:** well under 5 GB a month; measure again after the fixes.

---

## Part 4: How to test it in queue mode

1. Put the changes back (repository root):
   ```powershell
   git apply docs/plans/2026-12-10/changes.patch
   ```
   ```powershell
   Copy-Item docs/plans/2026-12-10/tokensave.test.ts backend/tests/
   ```
2. Run the tests in `backend`: `npm test`, `npx tsc --noEmit`, `npx eslint`.
3. Start a queue build in `backend`:
   ```powershell
   $env:AI_PROVIDER='queue'; $env:AI_BATCH='0'; $env:BUILD_MODE='agent'; npx tsx --env-file=.env.local scripts/round-test.ts e1e9e8aa "Glow (queue test)"
   ```
4. Answer each request:
   ```powershell
   node scripts/ai-queue.cjs list
   ```
   ```powershell
   node scripts/ai-queue.cjs answer <id> <answer-file>
   ```
5. Write down for each request: its size (characters, pictures) and what was checked. On 9 Dec: 10 requests, 51k → 105k characters, final check 45 of 45.
6. Picture test: run the WebP script on the test draft only, then open it in the editor and check every page shows its pictures.
7. **Only with an OK:** one real build (about $4) to measure the true cost and the real AI's quality.

---

## Order for tomorrow
1. Put the patch back, run the tests and a queue build (Part 1, Part 4).
2. Egress fixes (Part 3), because they are urgent.
3. WebP on save and converting the existing pictures (Part 2), tested on one draft.
4. Decisions: which test drafts to delete, a real build, and a Supabase plan (manager).
