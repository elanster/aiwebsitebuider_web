// Run: npx tsx --env-file=.env.local scripts/build-ref.ts <reference slug or https address> <folder with brief.json and existing.txt> "<draft name>" [colour,colour] [owner draft id]
// Builds a FRESH website in a reference's design from a client's content, exactly as the "fresh" build route does (research, plan, shared design,
// pages, fix pass, refine), and saves it as a draft. Every step is printed with the time. With AI_PROVIDER=queue each AI step waits for an answer
// in .ai-queue (node scripts/ai-queue.cjs). It runs the code on disk, so it also works while an older dev server is still running.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { db, schema } from "../src/db";
import { addCustomRef, findRef } from "../src/lib/framerrefs";
import { briefSchema } from "../src/lib/aibrief";
import { freshBuild } from "../src/lib/freshbuild";
import { startUsageTally } from "../src/lib/ai";
import { isProductIndex } from "../src/lib/productindex";
import { applyResearch, researchIndex } from "../src/lib/indexresearch";
import { BUILD_KITS } from "../src/lib/designkits";

const [refArg, dir, name, colourArg, ownerDraft] = process.argv.slice(2);
const t0 = Date.now(); const log = (s: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s] ${s}`);
(async () => {
  const ref = /^https?:\/\//i.test(refArg) ? addCustomRef(new URL(refArg), new URL(refArg).host) : findRef(refArg);
  if (!ref) throw new Error(`No reference ${refArg}`);
  log(`Reference: ${ref.name} (${ref.slug}) ${ref.preview ?? ref.url}`);
  const brief = briefSchema.parse(JSON.parse(readFileSync(join(dir, "brief.json"), "utf8")));
  let existing = readFileSync(join(dir, "existing.txt"), "utf8"); const early: string[] = [];
  const colors = (colourArg ?? "").split(",").map((c) => c.trim()).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  startUsageTally();   // the research call is counted with the build
  if (!isProductIndex(existing)) {
    log("Researching the client's field…");
    const rs = await researchIndex(brief, existing);
    existing = applyResearch({ base: rs.base, research: rs.research, missing: rs.gaps });
    early.push(`Field research before the build: ${rs.research.field || "done"}. ${rs.gaps.length} fact(s) still missing were listed for the AI to leave out, not invent.`, ...rs.notes);
  }
  const r = await freshBuild(ref, brief, { existing, colors, matchPages: true, kits: BUILD_KITS.map((k) => k.id), onStep: log });
  log("Saving the draft…");
  const owner = ownerDraft ? (await db.select({ u: schema.siteDrafts.createdBy }).from(schema.siteDrafts).where(eq(schema.siteDrafts.id, ownerDraft)))[0]?.u ?? null : null;
  const source = { brief, ...(colors.length ? { colors } : {}), reference: { slug: ref.slug, name: ref.name, creator: ref.creator, url: ref.url, preview: ref.preview }, fresh: { design: r.plan.design, pages: r.plan.pages.map((p) => ({ file: p.file, name: p.name })), notes: [...early, ...r.notes], at: new Date().toISOString() } };
  const [saved] = await db.insert(schema.siteDrafts).values({ name, kind: "ai", source, files: r.files, createdBy: owner }).returning({ id: schema.siteDrafts.id });
  writeFileSync(join(dir, "result.json"), JSON.stringify({ draftId: saved.id, notes: [...early, ...r.notes] }, null, 1));
  log(`Saved draft ${saved.id} (${r.plan.pages.length} pages).`);
  process.exit(0);
})().catch((e) => { console.error("BUILD FAILED:", (e as Error).message); process.exit(1); });
