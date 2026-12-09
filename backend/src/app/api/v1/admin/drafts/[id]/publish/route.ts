import { after } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { admin, fail, json, normDomain, slugify } from "@/lib/http";
import { blobSha, commitFiles, createRepo, getHead, hasToken, listTree, validBranch, validRepo, waitForHead } from "@/lib/github";
import { syncFromGit } from "@/lib/gitsync";
import { toBuffer } from "@/lib/drafts";
import { forPublish } from "@/lib/pagemanager";
import { forcedNote, publishProblems } from "@/lib/publishcheck";
import { withSeoFiles } from "@/lib/sitemapgen";
import { loadDraft } from "@/lib/draftcache";
import { formEndpoint, unreachableEndpoint, wireForms } from "@/lib/forminbox";
import { wireFeeds } from "@/lib/feeds";
import { seoDefaults, type Brief } from "@/lib/sitestandard";
import { applySeo, publishExtras, pingIndexNow, readSeo, withSiteUrl } from "@/lib/siteseo";

export const maxDuration = 60;
const body = z.object({ slug: z.string().max(60).optional(), domain: z.string().max(200).default(""), gitRepo: z.string().trim().max(201).default(""), gitBranch: z.string().trim().max(100).default("main"), force: z.boolean().default(false) });

/** The last step: the website's files go to a GitHub repository as one commit and the website joins the CMS. With no repository given,
    the CMS creates a new one for it (lib/github.ts createRepo), so publishing needs no GitHub knowledge; an empty repository can still be named. */
export const POST = admin<{ params: Promise<{ id: string }> }>(async (req, c, user) => {
  const draft = await loadDraft((await c.params).id);   // with its pictures (the row keeps them as references)
  if (!draft) return fail("Not found", 404); if (draft.websiteId) return fail("This draft was already published", 409);
  const d = body.parse(await req.json());
  const given = d.gitRepo.replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "").replace(/\/$/, ""); let repo = given; let branch = d.gitBranch || "main";
  if (given && !validRepo(given)) return fail("Write the repository as owner/name, for example my-company/my-website, or leave it empty and the CMS makes one", 422);
  if (!validBranch(branch)) return fail("That branch name is not valid", 422);
  if (!hasToken()) return fail("The GitHub token is not set on the server (GITHUB_TOKEN)", 422);
  const slug = slugify(d.slug || draft.name);
  const [dup] = await db.select().from(schema.websites).where(and(eq(schema.websites.slug, slug), isNull(schema.websites.deletedAt)));
  if (dup) return fail("A website with this short name already exists", 409);
  const domain = normDomain(d.domain);
  if (domain) { const [same] = await db.select().from(schema.websites).where(and(eq(schema.websites.domain, domain), isNull(schema.websites.deletedAt)));
    if (same) return fail(`This address is already connected as “${same.name}”.`, 409); }
  const pub = forPublish(draft.files, draft.source);
  const endpoint = formEndpoint(draft.id, new URL(req.url).origin);
  const wiring = wireForms(pub.files, endpoint, { thanks: (draft.source as { formThanks?: string })?.formThanks });
  // the SEO panel's settings are written again (so renamed or new pages get theirs), and live feeds ask this CMS for their latest items
  const siteSeo = withSiteUrl(seoDefaults(readSeo(draft.source), pub.files, (draft.source as { brief?: Brief } | null)?.brief, draft.name), domain);   // the address typed here counts when the SEO panel has none
  const feeds = wireFeeds(applySeo(wiring.files, siteSeo), endpoint.split("/api/v1/forms/")[0]);
  // pages at old addresses (moved pages) and the IndexNow key file go out with the pages
  const live = publishExtras(feeds.files, siteSeo);   // message forms post to the CMS inbox; pages kept as drafts stay off the website
  // the gate: a fill-in line, the reference's contact details, a broken link or a [placeholder] does not go live unless the person says so
  const problems = publishProblems(live, draft.source, pub.brokenLinks);
  if (wiring.wired && unreachableEndpoint(endpoint)) problems.push({ id: "form-address", message: "The website's contact forms would send messages to a local address that visitors cannot reach. Set CMS_PUBLIC_URL to the CMS's public https address, then publish." });
  if (wiring.accountForms.length) problems.push({ id: "account-forms", message: `${wiring.accountForms.join(", ")} ${wiring.accountForms.length > 1 ? "have" : "has"} a login, sign-up or password form. Visitor accounts are not available, so these forms do nothing; remove them or link to your booking or shop service instead.` });
  if (feeds.wired && unreachableEndpoint(endpoint)) problems.push({ id: "feed-address", message: "The live feeds would ask a local address for new videos and posts, which visitors cannot reach. Set CMS_PUBLIC_URL to the CMS's public https address, then publish again." });
  if (problems.length && !d.force) return fail("This website is not ready to publish yet. Fix these first, or publish anyway.", 422, { problems });
  // no repository named: one is created now, after every check passed, so a refused publish never leaves an empty repository behind
  if (!given) { const made = await createRepo(slug, `Website “${draft.name}”, published by Elanster CMS`); repo = made.repo; branch = made.branch; }
  const head = given ? await getHead(repo, branch) : await waitForHead(repo, branch);
  if ((await listTree(repo, head.tree)).some((f) => !/^(readme(\.md)?|license(\.md|\.txt)?|\.gitignore)$/i.test(f.path))) return fail("This repository already has files. Create a new, empty repository for the new website.", 409);
  // sitemap.xml and robots.txt are added when the website has none; they are not recorded in `published`, so an update from the editor never deletes them
  const seo = withSeoFiles(live, domain || siteSeo.siteUrl);   // the SEO panel's site address counts when no domain was typed here (INT-09)
  await commitFiles(repo, branch, head, seo.files.map((f) => ({ path: f.path, content: toBuffer(f) })), `Create website “${draft.name}”`);
  const [site] = await db.insert(schema.websites).values({ name: draft.name, slug, domain, gitRepo: repo, gitBranch: branch }).returning();
  const published = Object.fromEntries(live.map((f) => [f.path, blobSha(toBuffer(f))]));   // what was written, so a later update can tell if the repository changed meanwhile
  await db.update(schema.siteDrafts).set({ websiteId: site.id, source: { ...(draft.source as object), published } }).where(eq(schema.siteDrafts.id, draft.id));
  await db.insert(schema.activityLogs).values({ userId: user.id, websiteId: site.id, action: "WEBSITE_CREATE", entity: "website", entityId: site.id, summary: `Published draft ${draft.name} as a website${problems.length ? ` (${forcedNote(problems)})` : ""}` });
  const indexNow = await pingIndexNow(siteSeo, live.map((f) => f.path));   // Bing and others hear about the new pages; a failure is only reported
  // The pages are read back from Git after the answer is sent, so a slow import cannot push the publish past its time limit (PUB-16).
  after(async () => { try { await syncFromGit(site.id, user.id); } catch (e) { console.error("sync after publish failed", (e as Error).message); } });
  const sync = { started: true };
  return json({ ...site, files: seo.files.length, sync, notes: [...seo.notes, ...(indexNow ? [indexNow.message] : [])], problems, indexNow }, 201);
}, { superOnly: true });
