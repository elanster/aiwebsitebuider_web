import { z } from "zod";
import type { DraftFile } from "@/db/schema";
import { admin, fail, json } from "@/lib/http";
import { draftFields } from "@/lib/draftfields";
import { commitDraft } from "@/lib/drafthistory";
import { replaceImage, replaceSvg, uploadSchema } from "@/lib/draftassets";
import { loadDraft } from "@/lib/draftcache";
import { setLogoHeight, setLogoImage, setLogoText } from "@/lib/sitelogo";
import { pictureToVideo, VIDEO_MODES, videoToPicture, videoUploadSchema } from "@/lib/picturevideo";

type Ctx = { params: Promise<{ id: string }> };
const find = loadDraft;   // cached: only a changed draft is read again from the database (lib/draftcache.ts)

const body = z.union([
  z.object({ kind: z.literal("image"), from: z.string().min(1).max(600), file: uploadSchema }),
  // the website's logo: a picture in place of its text (every page), its size, or back to the text
  z.object({ kind: z.literal("logo"), page: z.string().min(1).max(120), path: z.array(z.number().int().min(0)).max(40), tags: z.array(z.string().max(20)).max(40), file: uploadSchema, height: z.number().min(16).max(120).default(44) }),
  z.object({ kind: z.literal("logosize"), page: z.string().min(1).max(120), path: z.array(z.number().int().min(0)).max(40), tags: z.array(z.string().max(20)).max(40), height: z.number().min(16).max(120) }),
  z.object({ kind: z.literal("logotext"), page: z.string().min(1).max(120), path: z.array(z.number().int().min(0)).max(40), tags: z.array(z.string().max(20)).max(40) }),
  // "Use a video instead": a picture becomes a video (a pasted address or an uploaded file), and back again
  z.object({ kind: z.literal("tovideo"), page: z.string().min(1).max(120), path: z.array(z.number().int().min(0)).max(40), tags: z.array(z.string().max(20)).max(40), mode: z.enum(VIDEO_MODES), link: z.string().max(600).default(""), video: videoUploadSchema.nullable().default(null) }),
  z.object({ kind: z.literal("videoback"), page: z.string().min(1).max(120), path: z.array(z.number().int().min(0)).max(40), tags: z.array(z.string().max(20)).max(40) }),
  z.object({ kind: z.literal("svg"), page: z.string().min(1).max(120), index: z.number().int().min(0).max(5000), svg: z.string().min(10).max(260_000) }),
]);

/** Click-to-edit in the draft preview: replace a picture (wherever the site uses it, HTML, CSS or JS) or one inline
    vector, straight in the draft's own files. No AI is called, so this is instant and free. */
export const PUT = admin<Ctx>(async (req, c) => {
  const cur = await find((await c.params).id); if (!cur) return fail("Not found", 404);
  const d = body.parse(await req.json());
  const files = cur.files as DraftFile[];
  const r = d.kind === "image" ? replaceImage(files, d.from, d.file) : d.kind === "logo" ? setLogoImage(files, d.page, d.path, d.tags, d.file, d.height)
    : d.kind === "logosize" ? setLogoHeight(files, d.page, d.path, d.tags, d.height) : d.kind === "logotext" ? setLogoText(files, d.page, d.path, d.tags)
    : d.kind === "tovideo" ? pictureToVideo(files, d.page, d.path, d.tags, d.mode, d.link, d.video) : d.kind === "videoback" ? videoToPicture(files, d.page, d.path, d.tags) : replaceSvg(files, d.page, d.index, d.svg);
  if (!r.ok) return fail(r.error, 422);
  const total = r.files.reduce((n, f) => n + f.content.length, 0);
  if (total > 40_000_000) return fail(`The website would be too large with this ${d.kind === "tovideo" ? "video" : "picture"}. Use a smaller file.`, 422);
  await commitDraft(cur, r.files, ({ image: "Replaced a picture", logo: "Logo picture", logosize: "Logo size", logotext: "Text logo again", tovideo: "Picture became a video", videoback: "Picture again", svg: "Replaced a vector" } as const)[d.kind]);
  return json({ ok: true, files: r.files, textFields: draftFields(r.files) });
}, { superOnly: true });
