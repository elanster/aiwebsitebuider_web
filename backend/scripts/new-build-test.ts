// Run: npx tsx --env-file=.env.local scripts/new-build-test.ts <reference slug> <brief.json> ["Draft name"]
// A NEW website from a brief, the way the CMS builds one (inspiration/[slug]/claude/route.ts without the job runner): the client's index is
// written from the form, the long agent builds the site in the reference's design (BUILD_MODE=agent), the standard pages and SEO details are
// added, and the result is saved as a NEW draft. NO_SAVE=1 prints the report without saving. Test with AI_PROVIDER=queue first: it costs nothing.
import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { db, schema } from "../src/db";
import { findRef } from "../src/lib/framerrefs";
import { briefSchema } from "../src/lib/aibrief";
import { indexFromForm } from "../src/lib/productindex";
import { claudeBuild } from "../src/lib/claudebuild";
import { saveDraftFiles } from "../src/lib/drafthistory";
import { addedNote, finishBuild } from "../src/lib/sitestandard";

process.env.BUILD_MODE ??= "agent";
const [slug, briefFile, name] = process.argv.slice(2);
const t0 = Date.now(); const log = (s: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(5)} s] ${s}`);
(async () => {
  const ref = findRef(slug); if (!ref) throw new Error(`No reference ${slug}`);
  const raw = JSON.parse(readFileSync(briefFile, "utf8")) as { brief: unknown; wants?: string; existing?: string };
  const brief = briefSchema.parse(raw.brief);
  const index = indexFromForm(brief, raw.existing ?? "");
  log(`Building "${brief.name}" (${brief.pages.join(", ")} + blog) in the design of ${ref.name}.`);
  const r = await claudeBuild(ref, brief, { existing: index, wants: raw.wants, onStep: log, onProgress: (p) => log(`— part ${p.part + 1} of ${p.parts.length}: ${p.parts[p.part]}`) });
  const reference = { slug: ref.slug, name: ref.name, creator: ref.creator, url: ref.url, preview: ref.preview };
  const fin = finishBuild(r.files, { brief, reference, index, wants: raw.wants, claude: { state: "done", prompt: r.prompt, steps: r.steps, stopped: r.stopped, summary: r.summary, notes: r.notes, requests: r.requests, pages: r.pages, at: new Date().toISOString(), mode: "agent" } }, brief.name);
  log(`Pages: ${fin.files.filter((f) => f.path.endsWith(".html")).map((f) => f.path).join(", ")}. Added by code: ${fin.added.join("; ") || "none"}.`);
  if (process.env.NO_SAVE === "1") { console.log("\nNOT SAVED (NO_SAVE=1).\nNOTES:\n- " + r.notes.join("\n- ")); process.exit(0); }
  // a super admin owns the test draft, as a build from the CMS would
  const [owner] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.role, "SUPER_ADMIN")).limit(1);
  const [d] = await db.insert(schema.siteDrafts).values({ name: name || `${brief.name} (queue test)`, kind: "ai", source: fin.source, files: [{ path: "index.html", content: "" }], createdBy: owner?.id }).returning({ id: schema.siteDrafts.id });
  await saveDraftFiles(d.id, fin.files, { source: fin.source });
  log(`Saved as draft ${d.id} (${fin.files.length} files). ${addedNote(fin.added)}`);
  console.log("\nNOTES:\n- " + r.notes.join("\n- "));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
