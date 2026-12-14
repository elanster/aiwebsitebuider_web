# Fast flow: the same quality in about 10 AI steps (plan, 11 Dec 2026)

Goal: a build of about 10 AI steps and about 10 minutes, with fewer tokens, the same checks
and comparisons as today (nothing removed), and a final step that improves the animation,
the drawings and the details. Plan only; nothing is built yet.

## Where the 36 to 49 steps go today

| What | Steps today | Why it costs a step |
|---|---|---|
| Stickers and motion kit at the start | 1 to 2 | the AI must ask for them before it can write the pages |
| Writing the pages | 5 to 10 | often one page per step |
| Comparing with the reference | 11 to 20 | one `compare_sections` call per section, page by page |
| Asking for checks | 4 to 8 | run_checks, test_behaviour, test_responsive and test_motion are AI steps that only press a button |
| Fixes after the "not finished yet" messages | 5 to 8 | each message points at one more thing |
| Skill review session | up to 20 | a new AI session that sends the whole rulebook and site again |
| Last pass session | up to 16 | again a new session from the start |

**Tokens:** each step sends the whole history again. It is cached, but every page the AI ever
wrote stays in that history, so step 40 carries the full text of every page written before.
The two extra sessions pay for the rulebook and the site a second and a third time.

## The idea: code does the pressing, the AI does the thinking

Every step that only reads, measures or checks is done by code, without an AI step, and its
results arrive together with the AI's next turn. The AI spends its steps only on deciding
and writing.

## The 10 steps

| Step | Who | What happens |
|---|---|---|
| 0 | code, before the AI | Reference read (7-day memory, done). Stickers made from the reference's drawings, motion kit chosen from the reference's measured motion, photos searched for every subject in the brief, all at the same time. The AI gets all of it in its first message. |
| 1 | AI | Writes css/style.css and EVERY page in one reply (several write_file calls in one step). |
| auto | code | Runs every check (pages, links, phone/tablet/desktop, motion, behaviour) and **compares every section of every page in one go**: a sheet of reference-vs-yours pairs plus the measured differences (layout, type, colours, missing decoration, motion). |
| 2 to 4 | AI | Fixes what the report found, all of it at once per step. After each step code runs the checks and comparison again, only for what changed. |
| 5 | AI | **Enhance step** (same session, no restart): animation matched to the reference and a bit more (entrances, staggers, hovers, moving backgrounds, drawings that float), the design skills from GitHub (anthropics/skills frontend-design and the others we load), and every text checked against the client's facts. |
| auto | code | Final check and comparison. |
| 6 to 8 | AI | Only if something still fails: fix it. |
| 9 | AI | Report, with the CLIENT REQUESTS list. |

## The changes, one by one

1. **compare_all (code tool + automatic).** Compares every section of a page at once.
   - One picture holds up to 4 pairs, each shown small.
   - The measured differences come as text.
   - Every section counts as compared, so the "you have not compared S7" messages stop.
   - compare_sections stays for a close look at one section.
2. **Automatic checks after every step that writes files.** The runner adds the results to the
   AI's next message. The AI never spends a step asking. (Part of this is done: the
   finish gate already runs them itself.)
3. **Start pack made by code (step 0).** Stickers, motion kit and photos are ready before the
   AI starts, so step 1 can write everything.
4. **One session, not three.** The skill review and the last pass become the Enhance step
   inside the same session. The rulebook and the site are not sent again.
5. **Lighter history.** At each automatic report, the text of pages written in earlier steps is
   replaced in the history by "index.html written (12 kB); read_file to see it". The AI keeps
   the newest version, and the old copies stop being sent again.
6. **Smaller pictures.** Comparison pictures go at a smaller size (720 px wide pairs), which is
   enough to see the layout. Only the newest pictures are kept (already true).
7. **Budget for the fast flow.** 12 steps, at most 4 "not finished" messages, a 15-minute limit.
   The old flow stays available with one setting (BUILD_FLOW=classic) to compare.

## What stays exactly the same
- Every check, every comparison, the CLIENT REQUESTS list, and the reference blueprint, motion
  theme, stickers, edges and moving backgrounds.
- The final check and the 45-check score.

## Expected result (to be measured, not promised)
- Steps: from 36 to 49 down to about 8 to 12.
- Time: about 1 minute per step, so about 10 to 14 minutes. The writing step is the longest,
  because it writes the whole site at once.
- Tokens: about half or less, because of one session, no check steps and the lighter history.

## Risks and how we catch them
- **Writing every page in one reply can hit the reply length limit.** If it does, the runner
  asks for the rest of the pages in the next step (already handled for cut-off replies).
- **Comparing sections in order can pair the wrong ones** when the site has fewer sections.
  The report names each pair, and the AI can say "S5 has no partner".
- **Quality.** We test it the way Glow was tested: a queue build first (free), then one
  real-AI build (about $5, only with your OK), scored side by side with Glow on the same
  reference.

## Order of work
1. compare_all and the automatic checks after each step (the biggest step savings).
2. The start pack (stickers, kit and photos ready before step 1).
3. One session with the Enhance step, the lighter history and the budget.
4. Queue test, then the real-AI test with your OK.

## Quality guard: the fast flow never replaces the old one blindly
- The old flow (Glow quality) stays the default until the fast flow is proven as good.
- Proof: the same brief and the same reference built both ways, then scored side by side:
  the 45 checks, the section-by-section comparison with the reference, and a look by you.
- The fast flow becomes the default only if it scores the same or better. If it is worse in
  any part (layout, animation, drawings, text), that part goes back to the old way.
- Saving time never removes a check: only the steps that press buttons are removed.

## New: competitor research and "make it better" step (after the build, before the report)
Like a person who checks other good websites before handing over the work:

1. **Find real competitors (code).** Search for 3 to 5 well-made websites of the same kind of
   business (for example kids' learning centres), preferring the client's area. The list is
   shown in the notes.
2. **Read them (code, no AI).** Each competitor's home page is read section by section with the
   blueprint reader we already have: what sections it has (enrolment steps, trust badges, FAQ,
   timetable, testimonials, parent guide, map, gallery), how the animation works, and what
   extras it has (sticky "Book a visit" button, opening hours, WhatsApp button).
3. **Find the gaps (code).** A list of what most good competitors have and our site does not.
   Example: "4 of 5 have an enrolment steps section; 3 of 5 show opening hours in the header;
   yours has neither".
4. **Add and polish (AI, 1 to 2 steps).** The AI adds the missing sections that suit the client,
   in the site's own design (same style, same animation, same drawings), and polishes what
   looks plain: a richer hero, a section that needs a drawing or a soft animation.
5. **Checked like everything else:** all checks and the comparison run again after it.

Rules for this step:
- Ideas only, never copying: no competitor's words, pictures, logos or design are used. We
  only learn "this kind of section helps parents decide" and build it our own way.
- No made-up facts: a new section uses the client's own facts. Anything the client has not
  given (prices, hours, reviews) becomes a clear [placeholder] for the client to fill in,
  never an invented number or a fake review.
- The client's own requests and the reference's design stay first. An extra section is added
  only if it fits them.
- The notes list every section added and why ("added: enrolment steps, seen on 4 of 5
  competitors").

Cost: reading competitors is code (no AI tokens). The add-and-polish step is 1 to 2 AI steps.

## Everything in 10 to 20 steps: the full budget
| Part | AI steps | Done by code instead (0 steps) |
|---|---|---|
| Start pack | 0 | reference, stickers, motion kit, photos, competitor research (run at the same time as the reference reading) |
| Write the whole site | 1 to 2 | |
| Fix after checks and comparison | 2 to 4 | all checks, all section comparisons, after every step |
| Competitor additions and polish | 1 to 2 | competitor gap list |
| Enhance: animation, drawings, details | 1 to 2 | motion test before and after |
| Final fixes | 0 to 3 | final check |
| Report | 1 | |
| **Total** | **7 to 14, hard limit 20** | |

If the limit is near, the order of what is kept is: the client's requests, the checks passing,
the match with the reference, then the extras. The last steps are never spent on extras while
a check fails.

## Token pain points and the fix for each
| Pain point | Fix | Saving |
|---|---|---|
| Two extra sessions send the rulebook and the site again | one session for everything | about a third |
| Every old page copy is sent again on every step | old copies become a one-line note | large on long builds |
| Steps that only press check buttons | code runs the checks | 4 to 8 steps |
| One comparison picture pair per section | one sheet with 4 small pairs | about 70% of picture tokens |
| Rulebook of 447 rules sent in full | send only the rules for this kind of site and this reference (motion rules only if it moves, form rules only if it has forms) | about a third of the system prompt |
| Long check reports | only what failed, grouped ("12 links to blog.html" once, not 12 lines) | smaller replies |
| Thinking on every step | full thinking on write, fix and enhance steps; short thinking on the report | fewer output tokens |

## How "no quality drop" is proven, not hoped for
1. **Free queue build first:** the fast flow on the KidJoyPlan reference must pass 45/45, like the last queue build.
2. **Real builds (only with your OK, about $5 each):** the same brief, built with the old flow and the fast flow.
3. **Scored side by side:** the 45 checks, the comparison with the reference section by section, motion test, your look.
4. **Fast becomes the default only if it is equal or better on every score.** Otherwise the part that dropped gets its steps back.

## Quality and intelligence: where fewer steps could hurt, and the answer to each
Fewer steps must mean less waiting, never less thinking. Each risk below has its own answer.

| Risk with fewer steps | Answer that keeps (or raises) quality |
|---|---|
| Writing every page in one reply gives each page less attention | **Think first, then write.** Step 1 starts with a design plan in full thinking: the component map, the layout of each section, the motion of each section, which drawings go where. The pages are then written from that plan, so nothing is decided in a hurry. A long site (6 or more pages) writes the home page first and the other pages in the next step, never all at once. |
| Fewer looks at the site means fewer things noticed | **Code looks more, not less.** After every step code checks every section of every page at phone, tablet and desktop, and measures the difference from the reference: layout, sizes, colours, type, spacing, drawings, motion. The AI gets exact findings ("S4: your cards are 3 across, the reference has 4; the heading is 32 px, the reference's is 48 px") instead of guessing from a picture. This catches more than the AI looking by itself. |
| The AI fixes the easy things and leaves the hard ones | **Worst first.** Each report is sorted by how far a section is from the reference (a score per section), so the AI's next step goes to the worst sections. |
| A shorter rulebook could miss a rule | **Rules picked, not cut.** All rules stay in the system; only rules that cannot apply are left out (form rules on a site with no form). Every check that tests a rule still runs on every build. |
| One session could get tired or lose detail late | **A fresh reviewer at the end.** The final review is a short separate call that sees only the finished site, the reference sheet and a scoring guide (layout, type, colour, motion, drawings, text, client requests, 1 to 10 each). It gives the 3 weakest points, and the builder fixes them. It costs 1 call and gives an honest second opinion. |
| Less thinking means a plainer site | **Full thinking where it matters:** planning, writing, fixing and the enhance step. Short thinking only for the report. |
| The enhance step adds things for no reason | **Enhance with a reason:** each addition must point to the reference, a competitor gap, the client's request or a skill rule, and the notes say which. |

## Getting smarter with every build
- **Lessons kept.** When a check fails and the AI fixes it, the problem and the fix are saved as
  a short lesson ("a wavy window needs a mask, not a border-radius"). The next build gets the
  lessons for its kind of site up front, so the same mistake is not made twice. Over time this
  saves steps and raises quality.
- **Best sections kept as examples.** Sections that scored highest against their reference (from
  Glow, KidJoyPlan and others) are kept as short examples of good work for the AI to learn from.
  Only our own built sections are kept, never the reference's code.
- **Scores tracked per build.** Every build saves its scores: steps, minutes, tokens, the 45
  checks and the match with the reference. We can then see whether the flow is getting better or
  worse after each change, instead of guessing.
