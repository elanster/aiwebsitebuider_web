import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import type { DraftFile } from "@/db/schema";
import { admin, fail, json } from "@/lib/http";
import { commitDraft } from "@/lib/drafthistory";
import { draftFields } from "@/lib/draftfields";
import { PAGE_TEMPLATES, addPage, deletePage, duplicatePage, forPublish, homePath, linksTo, listPages, nestInMenu, readMeta, removeFiles, reorderPages, setMenu, setStatus, unusedMedia, updatePage, htmlPages } from "@/lib/pagemanager";
import { loadDraft } from "@/lib/draftcache";
import { addPageFromReference } from "@/lib/refpage";
import { hasAiKey } from "@/lib/aisite";
import { hit } from "@/lib/ratelimit";

export const maxDuration = 300;   // a page written from a reference page opens it in a browser and asks the AI

type Ctx = { params: Promise<{ id: string }> };
const find = loadDraft;   // cached: only a changed draft is read again from the database (lib/draftcache.ts)
const path = z.string().min(1).max(200);

/** The page manager's data: every page of the draft (read from its files, never a fixed list), the page types that can be added, pictures nobody uses any more,
    and what a publish would leave out. */
export const GET = admin<Ctx>(async (_r, c) => {
  const d = await find((await c.params).id); if (!d) return fail("Not found", 404);
  const files = d.files as DraftFile[];
  const pub = forPublish(files, d.source);
  return json({ pages: listPages(files, d.source), home: homePath(files), templates: PAGE_TEMPLATES.map(({ key, label, hint }) => ({ key, label, hint })), unused: unusedMedia(files),
    publish: { skipped: pub.skipped, brokenLinks: pub.brokenLinks }, editable: d.kind === "ai" });
}, { superOnly: true });

const body = z.union([
  z.object({ op: z.literal("add"), title: z.string().trim().min(2).max(80), slug: z.string().trim().max(61).optional(), template: z.enum(PAGE_TEMPLATES.map((t) => t.key) as [string, ...string[]]), copyFrom: path.optional(),
    description: z.string().trim().max(300).optional(), nav: z.boolean().default(false), status: z.enum(["draft", "published"]).default("draft") }),
  z.object({ op: z.literal("fromref"), title: z.string().trim().min(2).max(80), slug: z.string().trim().max(61).optional(), url: z.string().trim().url().max(500).refine((u) => /^https?:\/\//i.test(u), "Give a web address that starts with http:// or https://"),
    content: z.string().trim().min(20).max(20_000), description: z.string().trim().max(300).optional(), nav: z.boolean().default(true), status: z.enum(["draft", "published"]).default("draft") }),
  z.object({ op: z.literal("update"), path, title: z.string().max(80).optional(), slug: z.string().trim().max(61).optional(), description: z.string().max(400).optional(), navLabel: z.string().max(60).optional(),
    noindex: z.boolean().optional(), ogTitle: z.string().max(120).optional(), ogDescription: z.string().max(300).optional(), ogImage: z.string().max(300).optional() }),
  z.object({ op: z.literal("duplicate"), path }),
  z.object({ op: z.literal("delete"), path, relink: z.enum(["home", "leave"]).default("home") }),
  z.object({ op: z.literal("reorder"), order: z.array(path).max(200) }),
  z.object({ op: z.literal("menu"), path, inMenu: z.boolean(), label: z.string().max(60).optional() }),
  z.object({ op: z.literal("under"), path, parent: path.nullable() }),
  z.object({ op: z.literal("status"), path, status: z.enum(["draft", "published"]) }),
  z.object({ op: z.literal("cleanup"), paths: z.array(path).min(1).max(200) }),
]);

/** One page-management action. Changes to files are one step in History; the order and hidden state of pages are saved with the draft. */
export const PUT = admin<Ctx>(async (req, c, user) => {
  const cur = await find((await c.params).id); if (!cur) return fail("Not found", 404);
  if (cur.kind !== "ai") return fail("This design comes from a template, so its pages are fixed. Page management is for AI and cloned designs.", 422);
  const d = body.parse(await req.json());
  const files = cur.files as DraftFile[];
  let r;
  let label = "";
  switch (d.op) {
    case "add": r = addPage(files, cur.source, { title: d.title, slug: d.slug || undefined, template: d.template as never, copyFrom: d.copyFrom, description: d.description, nav: d.nav, status: d.status }); label = `Added page “${d.title.slice(0, 40)}”`; break;
    case "fromref": {
      if (!hasAiKey()) return fail("The AI is not connected yet. Add GEMINI_API_KEY (free) or ANTHROPIC_API_KEY to the backend settings.", 422);
      if (await hit(`fromref:${user.id}`, 20, 3_600_000)) return fail("Limit reached: 20 pages from a reference per hour. Try again later.", 429);
      const kind = (cur.source as { brief?: { kind?: string } } | null)?.brief?.kind;
      r = await addPageFromReference(files, cur.source, { title: d.title, slug: d.slug || undefined, refUrl: d.url, content: d.content, description: d.description, nav: d.nav, status: d.status, kind }); label = `Added page “${d.title.slice(0, 40)}” laid out like a reference page`; break;
    }
    case "update": r = updatePage(files, cur.source, { ...d }); label = "Changed page details"; break;
    case "duplicate": r = duplicatePage(files, cur.source, d.path); label = `Duplicated page ${d.path}`; break;
    case "delete": r = deletePage(files, cur.source, d.path, d.relink); label = `Deleted page ${d.path}`; break;
    case "reorder": r = reorderPages(files, cur.source, d.order); label = "Reordered pages"; break;
    case "menu": r = setMenu(files, cur.source, d.path, d.inMenu, d.label); label = d.inMenu ? `Added ${d.path} to the menu` : `Removed ${d.path} from the menu`; break;
    case "under": { const x = nestInMenu(files, d.path, d.parent); r = x.ok ? { ok: true as const, files: x.files, source: cur.source } : x; label = d.parent ? `Put ${d.path} under ${d.parent} in the menu` : `Moved ${d.path} to the top of the menu`; break; }
    case "status": r = setStatus(files, cur.source, d.path, d.status); label = d.status === "draft" ? `Hid page ${d.path} (draft)` : `Made page ${d.path} public`; break;
    case "cleanup": { const x = removeFiles(files, d.paths); r = x.ok ? { ok: true as const, files: x.files, source: cur.source } : x; label = `Removed ${d.paths.length} unused file(s)`; break; }
  }
  if (!r.ok) return fail(r.error, 422);
  const changed = r.files !== files && JSON.stringify(r.files) !== JSON.stringify(files);
  if (changed) await commitDraft(cur, r.files, label, { set: { source: r.source as object } });
  else await db.update(schema.siteDrafts).set({ source: r.source as object, updatedAt: new Date() }).where(eq(schema.siteDrafts.id, cur.id));
  const pub = forPublish(r.files, r.source);
  return json({ ok: true, files: r.files, textFields: draftFields(r.files), path: "path" in r ? r.path : undefined, notes: "notes" in r ? r.notes ?? [] : [],
    pages: listPages(r.files, r.source), home: homePath(r.files), unused: unusedMedia(r.files), publish: { skipped: pub.skipped, brokenLinks: pub.brokenLinks }});
}, { superOnly: true });

/** How many places link to a page (shown in the "delete this page?" question). */
export const POST = admin<Ctx>(async (req, c) => {
  const cur = await find((await c.params).id); if (!cur) return fail("Not found", 404);
  const { path: p } = z.object({ path }).parse(await req.json());
  const files = cur.files as DraftFile[]; const f = htmlPages(files).find((x) => x.path === p); if (!f) return fail("That page was not found", 404);
  return json({ links: linksTo(files, p), meta: readMeta(f.content), unusedAfter: [] });
}, { superOnly: true });
