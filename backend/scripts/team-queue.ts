/* A free test of the team build (lib/teambuild.ts) in queue mode: every AI request is written to a folder and answered by hand, so nothing is spent.
   The reference is scanned in a real browser as in a real build. The finished site is written to a folder for review.
   Usage: npx tsx scripts/team-queue.ts <queue-dir> <out-dir> [reference-slug] */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

process.env.AI_PROVIDER = "queue"; process.env.AI_BATCH = "0";
const [queue, out, slug = "sola"] = process.argv.slice(2);
if (!queue || !out) { console.error("Give a queue folder and an output folder."); process.exit(1); }
process.env.AI_QUEUE_DIR = queue; process.env.AI_QUEUE_TIMEOUT_MIN = process.env.AI_QUEUE_TIMEOUT_MIN || "90";

(async () => {
  const { findRef } = await import("../src/lib/framerrefs");
  const { teamBuild } = await import("../src/lib/teambuild");
  const ref = findRef(slug); if (!ref) { console.error(`No reference ${slug}`); process.exit(1); }
  // a TEST client: every fact below is the test's own input, so the build may use it; anything else must come out as marked samples
  const brief = { name: "Taskloom", kind: "saas", color: "#4f46e5", language: "en", pages: ["Home", "Pricing"],
    services: "Shared project boards; Automatic weekly status reports; Time tracking per task",
    notes: "Project management software for small agencies (5 to 50 people). Free plan for up to 3 projects; Team plan $12 per user per month. Start a free trial, no credit card. Taskloom integrates with Slack, Jira, GitHub and Discord.",
    email: "hello@taskloom.test" } as never;
  // BRIEF_FILE: a test client of your own (JSON with the brief fields), e.g. the gym test of 15 Dec
  if (process.env.BRIEF_FILE) Object.assign(brief, JSON.parse((await import("node:fs")).readFileSync(process.env.BRIEF_FILE, "utf8")));
  const t0 = Date.now();
  // the field research first, as the real route does (lib/indexresearch.ts): keywords and competitors reach every agent through the index text
  const { applyResearch, researchIndex } = await import("../src/lib/indexresearch");
  let existing = "";
  try { const rs = await researchIndex({ name: "Taskloom", kind: "saas", about: "Project management software for small agencies", services: (brief as { services: string }).services, language: "English" } as never, "", { kits: false }); existing = applyResearch({ base: rs.base, research: rs.research, missing: rs.gaps }); console.log(`research: ${rs.research.keywords.length} keywords, ${rs.research.competitors.length} competitors kept; ${rs.notes.join(" ")}`); } catch (e) { console.log(`research failed: ${(e as Error).message}`); }
  const r = await teamBuild(ref, brief, { existing, onStep: (s) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s] ${s}`), deps: { libs: false } });
  for (const f of r.files) { const p = join(out, f.path); await mkdir(dirname(p), { recursive: true }); await writeFile(p, f.b64 ? Buffer.from(f.content, "base64") : f.content); }
  await writeFile(join(out, "_notes.txt"), r.notes.join("\n\n")); await writeFile(join(out, "_report.md"), r.report);
  console.log(`DONE ${r.files.length} files in ${Math.round((Date.now() - t0) / 1000)} s`);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
