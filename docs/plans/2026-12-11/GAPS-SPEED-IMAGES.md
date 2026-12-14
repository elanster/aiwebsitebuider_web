# Gaps: a better website in about 10 minutes, with sharp, well-placed pictures (11 Dec 2026)

Goal: a build that looks like the reference, finishes in about 10 minutes, uses
high-quality pictures, and puts the client's own pictures (many of them, from a
zip or a folder) in the right places, cropped to fit.

## Where we are today

| | Today | Goal |
|---|---|---|
| Build time | 20 to 40 min (up to 60 to 96 AI steps, one after another) | about 10 min |
| Reading the reference | about 66 s, every build | about 5 s when read before |
| Stock photos | free CC0 sources plus Pixabay (Pexels and Unsplash keys not set); often off-subject (a nutcracker for "wooden toys", a 1918 letter for "toy blocks") | sharp, on-subject photos |
| Photo size | saved as downloaded; no check that a photo is big enough for its spot | each photo sized and cropped for its spot, WebP, sharp on big screens |
| Client's own pictures | at most 6, PNG/JPG/WebP, about 2.5 MB each, no zip, no folder | up to about 60 pictures, from a zip or a folder |
| AI sees the client's pictures? | **No**: it gets only file names (photo-1.jpg…), so it places them blind | it sees each one and knows what it shows |
| Fitting a picture to its spot | CSS object-fit only (heads and faces can be cut off) | cropped around the important part (face, product) |
| Picture quality check | none | blurry or stretched pictures are flagged |

## Speed gaps (why it takes 20 to 40 minutes)

1. **One AI does everything in sequence.** Each step sends the full context (the
   rulebook is about 3,300 lines) and waits. Most steps are looks and checks, not writing.
2. **The AI asks for checks itself.** run_checks, test_behaviour and test_responsive are
   whole AI steps; code could run them after every write and send the results with the
   next message.
3. **The reference is read again on every build** (66 s), even for the same reference.
4. **Photo searches happen one by one during the build**, inside AI steps.
5. **Inner pages are written after the home page, one at a time.**

### Fixes
- S1. Cache each reference's blueprint, motion and screenshots for 7 days: a second build
  starts in seconds.
- S2. Start the photo searches at the start of the build, in parallel, from the brief's
  subjects (hero, each service, gallery), so the photos are ready by step 1.
- S3. Automatic checks: after every file write, code runs the checks and adds the results to
  the next AI message; the AI never spends a step asking for them.
- S4. Parallel inner pages: once the home page and css/style.css are done, each inner page
  is written by its own AI call at the same time, then one review step checks them together.
  (Careful: the earlier "round build" lost quality by designing pages apart. Here the home
  page and the shared styles come first, and every page reuses them.)
- S5. Prompt caching for the long rulebook (paid once per build, not per step).
- Target: reading 5 s, home page 4 to 5 min, inner pages 2 min in parallel, review 2 min.

## Picture gaps

6. **Low-quality and off-subject stock photos.** Only Pixabay has a key. Pexels and
   Unsplash (both free, both high quality) are not set up.
7. **No size or sharpness check.** A 640 px photo can end up in a 1440 px hero.
8. **The client can give only 6 pictures, one by one.** No zip, no folder.
9. **The AI cannot see the client's pictures**, so it cannot choose the right one for the
   hero, the team or the gallery.
10. **No crop for the spot.** A tall photo in a wide banner loses the faces.

### Fixes
- P1. Add the Pexels and Unsplash keys (free accounts, needs you) and prefer their largest
  size; drop photos under 1,200 px wide for heroes and banners.
- P2. Picture pipeline (code, no AI): every photo becomes WebP at 3 widths (640, 1280, 1920)
  with srcset, cropped to its spot's shape around the important part (sharp "attention"
  crop), compressed, with width and height set.
- P3. Upload a zip or a whole folder: up to about 60 pictures (JPG, PNG, WebP, HEIC), large
  files allowed, unpacked on the server, duplicates and tiny pictures dropped.
- P4. The AI sees them: a contact sheet of small numbered previews, plus one line per
  picture made by an AI look (what it shows, people or not, wide or tall, quality), for
  example "photo-7: classroom with children painting, wide, sharp".
- P5. Spot matching: the blueprint lists every picture spot (hero, card, gallery, team) with
  its shape; code suggests the best client picture for each spot (subject words + shape +
  quality), the AI confirms or swaps, and stock photos fill only what is left.
- P6. Final check: flag any picture shown bigger than its file (blurry), stretched, or a
  stock photo used where a client picture of the same subject exists.

## Order (each step tested with a queue build before a real one)

1. P2 picture pipeline + P6 check (code only, quick win for every site).
2. P3 + P4 + P5: zip or folder upload, the AI sees and places the client's pictures.
3. S1 + S2 + S3: cache, early photo search, automatic checks (big time savings, no quality risk).
4. S4 + S5: parallel inner pages and prompt caching (reach about 10 minutes).
5. P1 when the keys are added.

Needs from you: the Pexels and Unsplash keys (free sign-up), and an OK for one real-AI
test build (about $5) after step 3 to measure the real time.
