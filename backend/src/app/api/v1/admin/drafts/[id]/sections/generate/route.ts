import { z } from "zod";
import type { DraftFile } from "@/db/schema";
import { admin, fail, json } from "@/lib/http";
import { hasAiKey } from "@/lib/aisite";
import { hit } from "@/lib/ratelimit";
import { generateSection } from "@/lib/sectiongen";
import { insertAt, insertSection } from "@/lib/sectioninsert";
import { listSections } from "@/lib/sectionstyles";
import { draftFields } from "@/lib/draftfields";
import { commitDraft } from "@/lib/drafthistory";
import { apply as applyMotion } from "@/lib/motionedit";
import { loadDraft } from "@/lib/draftcache";

export const maxDuration = 300;   // one AI answer can take up to 120 s, plus retries
type Ctx = { params: Promise<{ id: string }> };
const body = z.object({ file: z.string().min(1).max(200), want: z.string().trim().min(5).max(600), after: z.number().int().min(0).max(300).optional() });

/** Editor "Generate with AI": writes one section from a short description, in the site's own design, and adds it (one step in History). */
export const POST = admin<Ctx>(async (req, c, user) => {
  if (!hasAiKey()) return fail("The AI is not connected yet.", 422);
  if (await hit(`secgen:${user.id}`, 30, 3_600_000)) return fail("Limit reached: 30 generated sections per hour.", 429);
  const cur = await loadDraft((await c.params).id);   // with its pictures (the row keeps them as references)
  if (!cur) return fail("Not found", 404);
  const d = body.parse(await req.json()); const files = cur.files as DraftFile[];
  const file = files.find((f) => f.path === d.file); if (!file || file.b64) return fail("That page was not found", 404);
  const r = await generateSection(files, d.file, d.want, (cur.source as { brief?: Parameters<typeof generateSection>[3] } | null)?.brief); if ("error" in r) return fail(r.error, 422);
  let html: string;
  if (d.after !== undefined) {
    const sec = listSections(file.content)[d.after]; if (!sec) return fail("That place on the page was not found. Reload and try again.", 404);
    html = insertAt(file.content, r.html, sec.kind === "footer" ? sec.start : sec.end);
  } else { const x = insertSection(file.content, r.html); if (!x.inserted) return fail("Could not find a place to add it on that page", 422); html = x.html; }
  let nextFiles = files.map((f) => (f.path === d.file ? { ...f, content: html } : f));
  // like a library section, a generated one comes in animated unless it already moves (its items slide up in turn as it scrolls into view)
  if (!/data-(cms-anim|reveal|stagger|mask|words)/.test(r.html)) {
    const at = html.indexOf(r.html); const idx = at < 0 ? -1 : listSections(html).findIndex((s) => s.start === at);
    if (idx >= 0) { const m = applyMotion(nextFiles, d.file, { section: idx }, "slide-up", { trigger: "scroll", distance: 28, stagger: 90, once: true }, { children: true }); if (m.ok) nextFiles = m.files; }
  }
  await commitDraft(cur, nextFiles, `Added a generated section: ${d.want.slice(0, 40)}`);
  return json({ ok: true, files: nextFiles, textFields: draftFields(nextFiles) });
}, { superOnly: true });
