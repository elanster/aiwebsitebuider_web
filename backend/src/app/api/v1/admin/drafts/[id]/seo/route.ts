import { z } from "zod";
import type { DraftFile } from "@/db/schema";
import { admin, fail, json } from "@/lib/http";
import { commitDraft } from "@/lib/drafthistory";
import { draftFields } from "@/lib/draftfields";
import { loadDraft } from "@/lib/draftcache";
import { BUSINESS_TYPES, SEO_FILES, applySeo, checkFile, cleanSeo, generateFile, newIndexNowKey, readSeo, seoChecks, type SeoFile, type SeoSettings } from "@/lib/siteseo";
import { htmlPages, readMeta } from "@/lib/pagemanager";

type Ctx = { params: Promise<{ id: string }> };
/** The pages a moved address can go to, and the pictures that can be the share picture. */
const pickers = (files: DraftFile[]) => ({
  pages: htmlPages(files).filter((f) => !/(^|\/)(404|500)\.html?$/i.test(f.path)).map((f) => ({ path: f.path, title: readMeta(f.content).title.split(" | ")[0] || f.path })),
  images: files.filter((f) => /\.(png|jpe?g|webp|gif|avif)$/i.test(f.path)).map((f) => f.path).slice(0, 300),
});

/** The SEO panel's data: the saved settings, robots.txt / sitemap.xml / llms.txt as they are now, and a short checklist. */
export const GET = admin<Ctx>(async (_r, c) => {
  const d = await loadDraft((await c.params).id); if (!d) return fail("Not found", 404);
  const files = d.files as DraftFile[]; const seo = readSeo(d.source);
  const fileText = Object.fromEntries(SEO_FILES.map((p) => [p, files.find((f) => f.path === p && !f.b64)?.content ?? null]));
  return json({ seo, files: fileText, checks: seoChecks(files, seo), types: BUSINESS_TYPES, editable: d.kind === "ai", ...pickers(files) });
}, { superOnly: true });

const text = (n: number) => z.string().max(n).default("");
const settings = z.object({
  siteUrl: text(200), google: text(400), bing: text(400), ga4: text(40), plausible: text(200), headCode: text(8000),
  scripts: z.array(z.object({ id: text(20), name: text(60), code: text(20000), place: z.enum(["head", "body"]).default("head"), on: z.boolean().default(true) })).max(20).default([]),
  shareImage: text(500), faq: z.boolean().default(true), indexNow: z.boolean().default(true),
  redirects: z.array(z.object({ from: text(300), to: text(500) })).max(200).default([]),
  business: z.object({ type: text(60), name: text(200), description: text(1200), phone: text(60), email: text(200), street: text(200), city: text(120), region: text(120), postcode: text(40), country: text(80), hours: text(1200), priceRange: text(20), sameAs: text(2400) }),
});
const body = z.union([
  z.object({ op: z.literal("settings"), seo: settings }),
  z.object({ op: z.literal("file"), path: z.enum(SEO_FILES), content: z.string().max(200_000) }),
  z.object({ op: z.literal("generate"), path: z.enum(SEO_FILES), blockAi: z.boolean().default(false) }),
  z.object({ op: z.literal("remove"), path: z.enum(SEO_FILES) }),
]);

/** Saves the site-wide settings (written into every page), or one of the three files. Each save is one step in History. */
export const PUT = admin<Ctx>(async (req, c) => {
  const cur = await loadDraft((await c.params).id); if (!cur) return fail("Not found", 404);
  if (cur.kind !== "ai") return fail("This design comes from a template. SEO settings are for AI and cloned designs.", 422);
  const d = body.parse(await req.json());
  const files = cur.files as DraftFile[]; let seo = readSeo(cur.source); let next = files; let label = ""; let source = cur.source as object;

  if (d.op === "settings") {
    const old = readSeo(cur.source);
    const r = cleanSeo({ ...(d.seo as SeoSettings), indexNowKey: old.indexNowKey }); if (!r.ok) return fail(r.error, 422);
    seo = r.seo; if (seo.indexNow && !seo.indexNowKey) seo.indexNowKey = newIndexNowKey();   // made once, kept after (the website holds it as a file)
    const pages = new Set(pickers(files).pages.map((p) => p.path));
    const lost = seo.redirects.find((x) => !/^https:/i.test(x.to) && !pages.has(x.to)); if (lost) return fail(`${lost.from} is set to go to ${lost.to}, which is not a page of this website. Choose one of the pages.`, 422); next = applySeo(files, seo); source = { ...(cur.source as object), seo }; label = "Changed SEO settings";
    // the sitemap and robots.txt name the site's address, so they follow it when it changes (only files the CMS made, i.e. still matching the old address)
    const was = old.siteUrl;
    if (was !== seo.siteUrl) next = next.map((f) => (f.path === "sitemap.xml" || f.path === "robots.txt") && was && f.content.includes(was + "/") ? { ...f, content: f.content.split(was + "/").join((seo.siteUrl || "") + "/") } : f);
  } else if (d.op === "remove") {
    next = files.filter((f) => f.path !== d.path); label = `Removed ${d.path}`;
  } else {
    let content: string;
    if (d.op === "generate") { const g = generateFile(d.path, files, seo, cur.name, { blockAi: d.blockAi }); if (typeof g !== "string") return fail(g.error, 422); content = g; label = `Made ${d.path}`; }
    else { const bad = checkFile(d.path as SeoFile, d.content); if (bad) return fail(bad, 422); content = d.content.replace(/\r\n/g, "\n"); label = `Edited ${d.path}`; }
    next = files.some((f) => f.path === d.path) ? files.map((f) => (f.path === d.path ? { path: f.path, content } : f)) : [...files, { path: d.path, content }];
  }
  const changed = JSON.stringify(next) !== JSON.stringify(files);
  if (changed) await commitDraft(cur, next, label, { set: { source } });
  else if (source !== cur.source) await commitDraft(cur, next, label, { set: { source } });
  const fileText = Object.fromEntries(SEO_FILES.map((p) => [p, next.find((f) => f.path === p && !f.b64)?.content ?? null]));
  return json({ ok: true, seo, files: next, textFields: draftFields(next), fileText, checks: seoChecks(next, seo), ...pickers(next) });
}, { superOnly: true });
