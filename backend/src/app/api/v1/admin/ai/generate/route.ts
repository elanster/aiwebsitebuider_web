import { z } from "zod";
import { admin, fail, json } from "@/lib/http";
import { hit } from "@/lib/ratelimit";
import { briefSchema, buildDesign } from "@/lib/aibrief";
import { checkFiles, generateSite, hasAiKey } from "@/lib/aisite";
import { buildMasterPrompt, MASTER_SYSTEM } from "@/lib/masterprompt";
import { CHANGE_SYSTEM } from "@/lib/skills";
import { forKind } from "@/lib/universal";
import { completeSite } from "@/lib/sitecomplete";
import { defaultKitIds, kitSkills } from "@/lib/designkits";
import { readKits, rulebookNote, rulebookText, rulebookOn } from "@/lib/kituse";
import { BRIEF_KIT, buildKit, pickKit, shipKit, siteMotionNote } from "@/lib/motionkit";
import { loadSkills, skillsRubric, type Skill } from "@/lib/skillsource";
import { repairSections } from "@/lib/sectionfix";
import { bindContacts } from "@/lib/contactbind";
import { findStockPhotos } from "@/lib/stockphotos";
import { photoQueries } from "@/lib/prompts";
import { jobStep, StoppedError, withJob } from "@/lib/aijob";

/** The stages of a change request the editor shows while it waits (lib/aijob.ts); the editor adds its own last steps (saving, showing). */
const CHANGE_STEPS = ["Reading your pages", "Preparing your design and motion rules", "The AI is rewriting the pages", "Checking the AI's files"];

export const maxDuration = 300;
// `kits` are ids from designkits.ts (pinned GitHub design skills); `skills` are extra GitHub links the person typed. Both are read as design guidance only.
const body = z.object({ brief: briefSchema, kits: z.array(z.string().max(40)).max(16).default([]), skills: z.string().trim().max(1500).default(""), previous: z.object({ files: z.array(z.object({ path: z.string().max(100), content: z.string().max(4_000_000), b64: z.boolean().optional() })).max(80), feedback: z.string().trim().min(3).max(1500) }).optional(), rid: z.string().max(64).optional() });

/** Builds the website with AI (or changes the last result when `previous` is given). Nothing is saved yet: the person looks at it first. */
export const POST = admin(async (req, _c, user) => {
  const raw = await req.json().catch(() => ({}));
  // a change from the editor's Ask AI shows its real stages and can be stopped (lib/aijob.ts); a new site is not a job
  if (raw?.previous) return withJob(raw.rid, user.id, CHANGE_STEPS, () => run(raw, user)).catch((e) => { if (e instanceof StoppedError) return fail(e.message, 409); throw e; });
  return run(raw, user);
}, { superOnly: true });

async function run(raw: unknown, user: { id: string }) {
  if (!hasAiKey()) return fail("The AI is not connected yet. Add GEMINI_API_KEY (free) or ANTHROPIC_API_KEY to the backend settings.", 422);
  const d = body.parse(raw);
  if (await hit(`generate:${user.id}`, 12, 3_600_000)) return fail("Limit reached: 12 AI websites or changes per hour. Try again later.", 429);
  let previous = d.previous;
  // Pictures are never sent to the AI (they are base64 and would only cost tokens); the draft keeps them (drafts/[id] PUT).
  if (previous) { const text = previous.files.filter((f) => !f.b64 && !/^images\//i.test(f.path) && !/\.(png|jpe?g|webp|gif|avif|ico|woff2?|ttf|otf|mp4)$/i.test(f.path));
    const c = checkFiles(text); if (!c.ok) return fail(c.error, 422); previous = { files: c.files, feedback: previous.feedback }; jobStep(1); }
  // One short master prompt (masterprompt.ts) for both a new site and a change.
  try {
    // Design kits (GitHub design skills) go into the system prompt of a NEW site only: a change request keeps the cost and the look of the first build.
    // the master prompt is written for churches first: forKind swaps its church wording for this kind of client (as the reference build does)
    const BASE = forKind(MASTER_SYSTEM, d.brief.kind); let system = BASE; const kitNotes: string[] = [];
    if (!previous) {
      // every chosen kit is read, each with a fair share of the budget (kituse.ts readKits); the person's own extra links are read after them
      // the merged rulebook (kituse.ts) instead of reading every kit from GitHub, unless KITS_MODE=raw
      const book = rulebookOn();
      const kitRead = book ? { skills: [] as Skill[], notes: [] as string[] } : await readKits(defaultKitIds());
      const extra = d.skills.split(/[\s,]+/).filter(Boolean).join("\n");
      const read = extra ? await loadSkills(extra, { maxLinks: 4, maxSkills: 4, maxTotal: 30_000 }).catch(() => ({ skills: [], notes: [] as string[] })) : { skills: [], notes: [] as string[] };
      const all = [...kitSkills(defaultKitIds()), ...kitRead.skills, ...read.skills];   // the built-in standards first, then what was read from GitHub
      if (book) { system = `${BASE}\n\n${rulebookText()}${read.skills.length ? `\n\n${skillsRubric(read.skills)}` : ""}`; kitNotes.push(rulebookNote()); }
      else if (all.length) { system = `${BASE}\n\n${skillsRubric(all)}`; kitNotes.push(`Design kits used: ${all.map((k) => k.name).join(", ")}.`); }
      // the shortened kits in one line, as the other builds say it (kituse.ts kitRubric)
      const cut = kitRead.notes.filter((n) => /shortened to its first/.test(n)).map((n) => n.split(":")[0]);
      kitNotes.push(...[...kitRead.notes, ...read.notes].filter((n) => !/^Skills read for the final review|shortened to its first/.test(n)), ...(cut.length ? [`${cut.length} kit(s) were shortened a little so every chosen kit fits: ${cut.join(", ")}.`] : []));
    } else {
      // a change keeps the look of the first build: the built-in standards (no GitHub read, so it stays quick) and the site's own motion
      // and the short change manual, not the whole build manual: that one is for designing from nothing (~12,000 tokens on every request)
      const std = kitSkills(defaultKitIds()); const CH = forKind(CHANGE_SYSTEM, d.brief.kind);
      system = std.length ? `${CH}\n\n${skillsRubric(std)}` : CH;
    }
    // the motion kit: a new site is given a broad set of ready animations to use (what it does not use is removed afterwards); a change is told
    // which animations the site already has, so it keeps and extends them
    const briefKit = previous ? null : buildKit(pickKit(BRIEF_KIT));
    const motionText = previous ? siteMotionNote(previous.files) : `${briefKit!.doc}\nMake the site feel alive with these attributes: an entrance on every section's content, items in turn in every list and grid, a reacting header, and one or two stronger moments (a word reveal on the main heading, a wipe on the main picture, a count-up only on real numbers). Respect reduced motion; the kit already does.`;
    // a new site gets free online photos that fit the kind of business (CC0, filtered like every build); software and shops get none (product screens instead)
    const photos: { path: string; content: string; b64: true }[] = []; const credits: string[] = [];
    if (!previous) for (const q of photoQueries(d.brief.kind)) {
      if (photos.length >= 6) break;
      try { for (const p of await findStockPhotos(q, 3, d.brief.kind)) { if (photos.length >= 6 || photos.some((x) => x.content === p.content)) continue; const ext = p.path.split(".").pop() ?? "jpg"; photos.push({ path: `images/online-${photos.length + 1}.${ext}`, content: p.content, b64: true }); credits.push(p.credit); } } catch { /* a failed search leaves the site without that photo */ }
    }
    const assetNotes = photos.map((p, i) => `- ${p.path}: a free online photo that fits this kind of business (${credits[i]?.split(" by ")[0]?.slice(0, 80) ?? "photo"})`);
    if (previous) jobStep(2);
    // a change gets a short brief (whose site it is); the full build brief (design plan, page list, section rules) is for a new site
    const prompt = previous ? `This is the website of ${d.brief.name} (${d.brief.kind}). ${String(d.brief.about ?? "").slice(0, 600)}`
      : buildMasterPrompt({ brief: d.brief, design: buildDesign(d.brief), assetNotes, hasStockPhotos: photos.length > 0 });
    const files = [...await generateSite(prompt + (motionText ? "\n\n" + motionText : ""), previous, system),
      ...(previous ? [] : photos), ...(credits.length ? [{ path: "images/CREDITS.txt", content: Buffer.from(`Free online photos used on this site (CC0 / public domain):\n${credits.join("\n")}\n`).toString("base64"), b64: true as const }] : [])];
    if (photos.length) kitNotes.push(`${photos.length} free online photos were added (not AI pictures); replace them with your own when you have them.`);
    if (previous) { jobStep(3); return json({ files }); }   // a change request keeps exactly what the AI returned
    const done = await completeSite(files, d.brief);   // a new site: pages the AI left out are written afterwards
    const bound = bindContacts(done.files, d.brief);   // the client's own phone, email, map and social links are set by code: the AI is never trusted with them
    const fixed = repairSections(bound.files);   // what code can fix with certainty (nav name, skip link, FAQ links) is fixed here, with no AI
    const codeNote = fixed.fixed.length ? [`Fixed by code, no AI: ${fixed.fixed.length} small repairs (nav names, skip links, FAQ links).`] : [];
    // the motion kit goes in last, linked on every page; only the modules the pages really use are shipped
    const shipped = shipKit(fixed.files, pickKit(BRIEF_KIT));
    const motionNote = shipped.used.length ? [`Motion kit added: ${shipped.used.join(", ")}.`] : ["The AI used none of the motion kit's animations; add them in the editor (Animation, then Animate all)."];
    return json({ files: shipped.files, notes: [...kitNotes, ...done.notes, ...bound.notes, ...codeNote, ...motionNote] });
  }
  catch (e) { if (e instanceof StoppedError) throw e; return fail((e as Error).message, 502); }
}
