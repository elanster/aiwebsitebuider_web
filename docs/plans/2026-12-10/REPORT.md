# Daily Report: 9 December 2026

**Project:** AI Website Builder
**Branch:** dev_hensalin (nothing committed, merged or deployed)
**Topic:** reducing AI token cost, build steps, database size and Supabase usage

---

## Summary

Today's work found where the AI build and the database spend the most, and tested a lower-cost build flow without any AI cost. The new flow builds a full website in **10 AI requests instead of about 45–50**, with all quality checks passing. A Supabase usage issue was also found: data sent out is at **213% of the free plan**, and fixes are proposed. All code changes are saved for review and not yet applied.

---

## 1. AI build cost

| | Before | After (proposed) |
|---|---|---|
| AI requests per build | about 45–50 | about 10 |
| Cost per build (Sonnet 5.5) | about $5.20 (measured) | about $3.50–4 (estimate) |
| Research, slogans, reference comparison, checks | yes | yes (unchanged) |

**What was changed:**
- The AI groups its work, asking for several tools in one request instead of one per request.
- Repeated text (the reference motion list, the motion kit manual) is sent only once.
- Better use of the AI cache, which costs about 20 times less than normal input.
- The prices shown in the app were corrected; they showed a higher cost than the real one.

## 2. Testing

- A complete test build (Glow cosmetics website) ran in **queue mode**, which costs no AI money.
- Result: **10 requests**. All 11 sections were compared with the reference design, and the final check passed **45 of 45**: every page at phone, tablet and desktop, with and without motion.
- Six picture mismatches were found and fixed during the build.
- Note: queue mode proves the process; one real build is needed to confirm the real cost and quality.

## 3. Cost per action (Sonnet 5.5)

| Action | Cost |
|---|---|
| One section edit by prompt | about $0.02–0.05 |
| One full website build | about $5.20 now, about $3.50–4 expected |

## 4. Supabase usage (urgent)

| Item | Used | Free limit | Status |
|---|---|---|---|
| Egress (data sent out) | 10.65 GB | 5 GB | **213%: over** |
| Database size | 0.173 GB | 0.5 GB | 35%: fine |

- **Risk:** the projects may be restricted from **3 January 2027**. After that the app could fail to load or save drafts.
- **Cause (measured):** mostly pictures (65%) and whole drafts (25%) being read from the database repeatedly.
- **Pictures:** stored as text in their original format (JPG 66 MB, PNG 19 MB); only 33 are WebP (4 MB).

**Proposed fixes:**
- Fix the database reads that skip the existing caches.
- Convert pictures to WebP and limit very large photos.
- Store pictures as binary instead of text.
- Remove unused pictures and test drafts (test drafts only after approval).

**Expected result:** pictures drop from about 100 MB to about 30 MB, and egress goes back under the free limit (estimates, to be measured).

## 5. Status

- All code changes are saved in `docs/plans/2026-12-10` (`changes.patch`, `PLAN.md`) for review. They are not applied to the code yet.
- Nothing was committed, merged, deployed or deleted.

## 6. Next steps

1. Apply the saved changes and test them step by step in queue mode.
2. Fix Supabase egress before 3 January 2027.
3. Convert pictures to WebP and store them as binary.

## 7. Decisions needed

- Approval for one real test build (about $4) to confirm the real cost and quality.
- Which test drafts may be deleted.
- Whether to upgrade the Supabase plan.
