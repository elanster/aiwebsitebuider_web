import { after } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import type { DraftFile } from "@/db/schema";
import { admin, fail, json } from "@/lib/http";
import { blobSha, commitFiles, getHead, hasToken, listTree } from "@/lib/github";
import { syncFromGit } from "@/lib/gitsync";
import { toBuffer } from "@/lib/drafts";
import { forPublish } from "@/lib/pagemanager";
import { loadDraft } from "@/lib/draftcache";
import { forcedNote, publishProblems } from "@/lib/publishcheck";
import { formEndpoint, unreachableEndpoint, wireForms } from "@/lib/forminbox";
import { wireFeeds } from "@/lib/feeds";
import { seoDefaults, type Brief } from "@/lib/sitestandard";
import { applySeo, publishExtras, pingIndexNow, readSeo, withSiteUrl } from "@/lib/siteseo";

export const maxDuration = 60;
type Ctx = { params: Promise<{ id: string }> };
/** `force` overwrites newer changes in the repository; `ignoreProblems` publishes although the publish check found problems (both are recorded). */
const body = z.object({ force: z.boolean().default(false), dry: z.boolean().default(false), ignoreProblems: z.boolean().default(false) });

/** How many files would change on the live website, worked out from the fingerprints saved at the last publish, without asking GitHub,
    so the editor can show "not live yet" whenever it opens (PUB-06). The sitemap is left out: its dates change every day. */
export const GET = admin<Ctx>(async (req, c) => {
  const draft = await loadDraft((await c.params).id);
  if (!draft) return fail("Not found", 404);
  const before = (draft.source as { published?: Record<string, string> } | null)?.published;
  if (!draft.websiteId || !before) return json({ published: false, pending: 0, paths: [] });
  const endpoint = formEndpoint(draft.id, new URL(req.url).origin);
  const pub = forPublish(draft.files as DraftFile[], draft.source);
  const wiring = wireForms(pub.files, endpoint, { thanks: (draft.source as { formThanks?: string })?.formThanks });
  const [w] = await db.select({ domain: schema.websites.domain }).from(schema.websites).where(eq(schema.websites.id, draft.websiteId));
  const siteSeo = withSiteUrl(seoDefaults(readSeo(draft.source), pub.files, (draft.source as { brief?: Brief } | null)?.brief, draft.name), w?.domain);   // the same as POST below, so the count of changes matches
  const live = publishExtras(wireFeeds(applySeo(wiring.files, siteSeo), endpoint.split("/api/v1/forms/")[0]).files, siteSeo);
  const now = new Map(live.filter((f) => f.path !== "sitemap.xml").map((f) => [f.path, blobSha(toBuffer(f))] as const));
  const paths = [...[...now].filter(([p, sha]) => before[p] !== sha).map(([p]) => p), ...Object.keys(before).filter((p) => p !== "sitemap.xml" && !now.has(p))];
  return json({ published: true, pending: paths.length, paths: paths.slice(0, 50) });
});

/** Sends the changes of an already published draft to its website's GitHub repository as one commit: new and changed pages and files are written,
    pages and files the draft removed are deleted (only files this draft itself published earlier, never anything else in the repository),
    and pages kept as drafts stay off. If someone changed one of those files in the repository since the last publish, nothing is written unless `force`. */
export const POST = admin<Ctx>(async (req, c, user) => {
  const draft = await loadDraft((await c.params).id);   // with its pictures (the row keeps them as references)
  if (!draft) return fail("Not found", 404);
  if (!draft.websiteId) return fail("This draft is not a website yet. Use “Connect GitHub and publish” first.", 409);
  const d = body.parse(await req.json().catch(() => ({})));
  const [site] = await db.select().from(schema.websites).where(eq(schema.websites.id, draft.websiteId));
  if (!site?.gitRepo) return fail("This website is not connected to a GitHub repository.", 422);
  if (!hasToken()) return fail("The GitHub token is not set on the server (GITHUB_TOKEN)", 422);
  const src = draft.source as { published?: Record<string, string> };
  const before = src.published ?? {};
  const pub = forPublish(draft.files as DraftFile[], draft.source);
  const endpoint = formEndpoint(draft.id, new URL(req.url).origin);
  const wiring = wireForms(pub.files, endpoint, { thanks: (draft.source as { formThanks?: string })?.formThanks });
  // the SEO panel's settings are written again (so renamed or new pages get theirs), and live feeds ask this CMS for their latest items;
  // the website's address counts when the SEO panel has none
  const siteSeo = withSiteUrl(seoDefaults(readSeo(draft.source), pub.files, (draft.source as { brief?: Brief } | null)?.brief, draft.name), site.domain);
  const feeds = wireFeeds(applySeo(wiring.files, siteSeo), endpoint.split("/api/v1/forms/")[0]);
  // pages at old addresses (moved pages) and the IndexNow key file go out with the pages
  const live = publishExtras(feeds.files, siteSeo);   // message forms post to the CMS inbox
  // the same check as the first publish: leftover placeholders, the contact fallback, broken links, a page still being built
  const problems = publishProblems(live, draft.source, pub.brokenLinks);
  if (wiring.wired && unreachableEndpoint(endpoint)) problems.push({ id: "form-address", message: "The website's contact forms would send messages to a local address that visitors cannot reach. Set CMS_PUBLIC_URL to the CMS's public https address, then publish." });
  if (wiring.accountForms.length) problems.push({ id: "account-forms", message: `${wiring.accountForms.join(", ")} ${wiring.accountForms.length > 1 ? "have" : "has"} a login, sign-up or password form. Visitor accounts are not available, so these forms do nothing; remove them or link to your booking or shop service instead.` });
  if (feeds.wired && unreachableEndpoint(endpoint)) problems.push({ id: "feed-address", message: "The live feeds would ask a local address for new videos and posts, which visitors cannot reach. Set CMS_PUBLIC_URL to the CMS's public https address, then publish again." });
  const want = new Map(live.map((f) => [f.path, toBuffer(f)] as const));
  const head = await getHead(site.gitRepo, site.gitBranch || "main");
  const tree = new Map((await listTree(site.gitRepo, head.tree)).map((t) => [t.path, t.sha] as const));
  const changes: { path: string; content: Buffer | null }[] = []; const conflicts: string[] = []; const nowShas: Record<string, string> = {};
  for (const [path, buf] of want) {
    const sha = blobSha(buf); nowShas[path] = sha; const there = tree.get(path);
    if (there === sha) continue;
    if (there && before[path] && there !== before[path]) conflicts.push(path);
    else if (there && !before[path]) conflicts.push(path);   // the repository has a file of that name this draft never wrote
    changes.push({ path, content: buf });
  }
  for (const path of Object.keys(before)) if (!want.has(path) && tree.has(path)) { if (tree.get(path) !== before[path]) conflicts.push(path); changes.push({ path, content: null }); }
  const summary = { added: changes.filter((x) => x.content && !tree.has(x.path)).map((x) => x.path), changed: changes.filter((x) => x.content && tree.has(x.path)).map((x) => x.path), removed: changes.filter((x) => !x.content).map((x) => x.path), skipped: forPublish(draft.files as DraftFile[], draft.source).skipped, conflicts };
  if (d.dry || !changes.length) return json({ ok: true, dry: true, nothing: !changes.length, ...summary, problems });
  if (problems.length && !d.ignoreProblems) return fail("These changes are not ready to publish yet. Fix these first, or publish anyway.", 422, { problems, ...summary });
  if (conflicts.length && !d.force) return json({ error: "The website's repository has newer changes to some of these files. Review them, then publish again with “Overwrite” if you are sure.", ...summary }, 409);
  await commitFiles(site.gitRepo, site.gitBranch || "main", head, changes, `Update website from the editor: ${summary.added.length} added, ${summary.changed.length} changed, ${summary.removed.length} removed`);
  await db.update(schema.siteDrafts).set({ source: { ...(draft.source as object), published: nowShas } }).where(eq(schema.siteDrafts.id, draft.id));
  await db.insert(schema.activityLogs).values({ userId: user.id, websiteId: site.id, action: "WEBSITE_UPDATE", entity: "website", entityId: site.id, summary: `Published editor changes to ${site.name} (${changes.length} files)${problems.length ? ` (${forcedNote(problems)})` : ""}` });
  const indexNow = await pingIndexNow(siteSeo, changes.map((x) => x.path));   // Bing and others hear about the changed pages; a failure is only reported
  // The pages are read back from Git after the answer is sent, so a slow import cannot push the publish past its time limit (PUB-16).
  after(async () => { try { await syncFromGit(site.id, user.id); } catch (e) { console.error("sync after publish failed", (e as Error).message); } });
  const sync = { started: true };
  return json({ ok: true, ...summary, sync, indexNow });
}, { superOnly: true });
