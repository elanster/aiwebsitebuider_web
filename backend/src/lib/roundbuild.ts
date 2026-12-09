import type { DraftFile } from "@/db/schema";
import { askAI, askBatch, type AIImage, type AIMessage, type AIUsage, type BatchRequest } from "./ai";
import type { Usage } from "./buildestimate";
import { parseEdits, parseFiles } from "./aisite";
import { buildKit, KIT, pickKit } from "./motionkit";
import { catalogText, LIBS, pickLibs, vendorLibs, vendorTags } from "./techcatalog";
import { findCutouts, findStockPhotos } from "./stockphotos";
import type { PagePlan } from "./pageplan";
import { withServedSite } from "./rendercheck";
import type { PageCam } from "./claudebuild";

/* THE THREE-ROUND BUILD (BUILD_MODE=rounds). The agent build sends the whole, growing conversation again on every one of its 40-50 steps (~150-200k tokens
   a request, 6-10 million a build). Here the AI only designs and writes; plain code does the looking, the downloading and the testing, for free:
     before : code reads the reference (screenshots, section blueprints, measured motion: claudebuild.ts) and the reference's partner pages
     round 1: ONE request designs the site: the plan (motion modules, libraries, photos, each page's sections), css/style.css, js/script.js and the page
              shell (head, header, footer) that every page shares
     code   : adds the chosen motion modules, libraries and photos
     round 2: ONE request PER PAGE, all at once, each a short fresh conversation: the shared design (cached) and that page's own reference. The AI writes
              only the page's <main> (and its own css/page-*.css); code puts it into the shell, so the header and footer are the same on every page
     code   : runs every check on every page (site check, phone/tablet/desktop and motion in a real browser, click tests) and takes screenshots
     round 3: one fix request per page that has problems, and one for the shared files, all at once, each with its exact problem list and the screenshots
     (+1)   : a page that still FAILS a check gets one more fix round (ROUNDS_EXTRA, default 2): quality before the round count
   Requests go through the half-price Batch API when it is on (ai.ts askBatch), falling back to normal requests when a batch is slow. */

export type CheckLine = { id?: string; status: string; label: string; detail: string };
export type RoundContext = {
  system: string; task: string; refImages: AIImage[]; refLabels: string[]; plan: PagePlan;
  /** each inner page's reference partner: its blueprint text and address */
  partners: Map<string, { text: string; url: string }>;
  files: DraftFile[]; cam: PageCam; wants?: string; kind?: string;
  /** the site's code checks (site check, facts, theme, motion theme), as the agent build runs them */
  checks: (files: DraftFile[]) => CheckLine[];
  /** the real-browser checks (phone, tablet, desktop, motion, clicks) */
  browserChecks: (files: DraftFile[]) => Promise<CheckLine[]>;
  credits: string[]; onStep: (s: string) => void; onFiles?: (files: DraftFile[]) => void; onRound?: (round: number, name: string) => void; signal?: AbortSignal;
};
export type RoundResult = { files: DraftFile[]; text: string; rounds: number; requests: number; usage: Usage; notes: string[]; calls: { name: string; args: Record<string, unknown> }[]; error?: string };

type Plan = { kit: string[]; libraries: string[]; photos: { query: string; count?: number; cutout?: boolean; for?: string }[]; pages: { file: string; sections?: string[]; notes?: string }[] };
type PagePart = { title: string; description: string; main: string; requests: string[] };

const SHELL = "shell.html";
const OUT_DESIGN = 32_000, OUT_PAGE = 32_000, OUT_FIX = 24_000;
/** where a page is seen, as a share of its height: the top, the upper middle and the lower part (the same places on the reference and the site) */
const SCROLLS = [0, 0.35, 0.7];
const slug = (file: string) => file.replace(/\.html$/i, "").replace(/[^a-z0-9-]+/gi, "-").toLowerCase() || "page";
export const pageCssPath = (file: string) => `css/page-${slug(file)}.css`;

/** The plan block of the design answer. Unknown or missing parts become empty lists. */
export function parsePlan(text: string): Plan {
  // the plan is read leniently (in the Glow test the answer's plan could not be read, so the site got no motion modules and no photos): the block may be
  // missing its end line, sit in a code fence, carry comments or trailing commas; when the whole object still cannot be read, each list is read on its own
  const block = /=== PLAN ===\s*([\s\S]*?)(?:=== END PLAN ===|=== FILE:|$)/.exec(text)?.[1] ?? text;
  const body = block.slice(block.indexOf("{"), block.lastIndexOf("}") + 1);
  const clean = (s: string) => s.replace(/```[a-z]*/gi, "").replace(/^\s*\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/,\s*([}\]])/g, "$1");
  let j: Partial<Plan> = {};
  try { j = JSON.parse(clean(body)) as Partial<Plan>; } catch {
    const list = (key: string): unknown => { const m = new RegExp(`"${key}"\\s*:\\s*(\\[[\\s\\S]*?\\])\\s*(?:,\\s*"[a-z]+"\\s*:|\\}\\s*$)`, "i").exec(clean(body)); try { return m ? JSON.parse(m[1]) : []; } catch { return []; } };
    j = { kit: list("kit") as string[], libraries: list("libraries") as string[], photos: list("photos") as Plan["photos"], pages: list("pages") as Plan["pages"] };
  }
  const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  return { kit: arr<string>(j.kit).map(String), libraries: arr<string>(j.libraries).map(String),
    photos: arr<Plan["photos"][number]>(j.photos).filter((p) => p && typeof p.query === "string" && p.query.trim()).slice(0, 10),
    pages: arr<Plan["pages"][number]>(j.pages).filter((p) => p && typeof p.file === "string") };
}

/** One page answer: TITLE and DESCRIPTION lines, the <main> element, and the client requests the page handles. */
export function parsePagePart(text: string): PagePart | null {
  const main = /<main[\s>][\s\S]*<\/main>/i.exec(text)?.[0];
  if (!main) return null;
  const line = (k: string) => new RegExp(`^${k}:\\s*(.+)$`, "mi").exec(text)?.[1]?.trim() ?? "";
  const req = /=== REQUESTS ===\s*([\s\S]*?)\s*=== END REQUESTS ===/.exec(text)?.[1] ?? "";
  return { title: line("TITLE"), description: line("DESCRIPTION"), main, requests: req.split(/\r?\n/).map((l) => l.trim()).filter(Boolean) };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/** A page: the shared shell with the page's title, description, own stylesheet and <main> put in, the motion modules and libraries linked, and the menu link
    to this page marked as the current one. Placeholders the shell forgot are put where they belong. */
export function assemblePage(shell: string, file: string, part: PagePart, o: { kitHead?: string; kitBody?: string; libsHead?: string; libsBody?: string; pageCss?: boolean } = {}): string {
  let h = shell;
  const put = (key: string, value: string, fallback: (html: string) => string) => { h = h.includes(`{{${key}}}`) ? h.split(`{{${key}}}`).join(value) : value ? fallback(h) : h; };
  put("TITLE", esc(part.title || "Untitled"), (x) => (/<title>[\s\S]*?<\/title>/i.test(x) ? x.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(part.title)}</title>`) : x.replace(/<\/head>/i, `<title>${esc(part.title)}</title>\n</head>`)));
  put("DESCRIPTION", esc(part.description), (x) => x.replace(/<\/head>/i, `<meta name="description" content="${esc(part.description)}">\n</head>`));
  put("KIT_HEAD", o.kitHead ?? "", (x) => x.replace(/(<link[^>]+rel=["']?stylesheet[^>]*>)/i, `${o.kitHead}\n$1`));
  put("LIBS_HEAD", o.libsHead ?? "", (x) => x.replace(/<\/head>/i, `${o.libsHead}\n</head>`));
  put("PAGE_CSS", o.pageCss ? `<link rel="stylesheet" href="${pageCssPath(file)}">` : "", (x) => x.replace(/<\/head>/i, `<link rel="stylesheet" href="${pageCssPath(file)}">\n</head>`));
  put("LIBS_BODY", o.libsBody ?? "", (x) => x.replace(/(<script[^>]+src=["']?js\/script\.js)/i, `${o.libsBody}\n$1`));
  put("KIT_BODY", o.kitBody ?? "", (x) => (/<script[^>]+src=["']?js\/script\.js/i.test(x) ? x.replace(/(<script[^>]+src=["']?js\/script\.js)/i, `${o.kitBody}\n$1`) : x.replace(/<\/body>/i, `${o.kitBody}\n</body>`)));
  h = h.includes("{{MAIN}}") ? h.split("{{MAIN}}").join(part.main) : /<main[\s>][\s\S]*<\/main>/i.test(h) ? h.replace(/<main[\s>][\s\S]*<\/main>/i, part.main) : h.replace(/(<footer[\s>])/i, `${part.main}\n$1`);
  // the current page in the menu (header only)
  h = h.replace(/<header[\s>][\s\S]*?<\/header>/i, (hd) => hd.replace(/aria-current="page"\s*/g, "").replace(new RegExp(`<a([^>]*?)href=["'](?:\\./|/)?${file.replace(/\./g, "\\.")}["']`, "gi"), `<a$1aria-current="page" href="${file}"`));
  return h.replace(/\{\{[A-Z_]+\}\}/g, "");
}

/** Problems found by the checks, sorted: the ones that name a page go to that page; the rest (header, footer, the whole site) go to the shared files. */
export function groupProblems(lines: CheckLine[], pages: string[]): { shared: string[]; byPage: Map<string, string[]> } {
  const byPage = new Map<string, string[]>(); const shared: string[] = [];
  for (const c of lines) {
    if (c.status === "ok") continue;
    const text = `[${c.status}] ${c.label}: ${c.detail}`.slice(0, 900);
    const named = pages.filter((p) => new RegExp(`(^|[^a-z0-9-])${p.replace(/\./g, "\\.")}`, "i").test(`${c.label} ${c.detail}`));
    const chrome = /\b(header|footer|menu|nav(igation)?|every page|all pages|shared)\b/i.test(`${c.label} ${c.detail}`);
    if (!named.length || chrome) shared.push(text);
    if (!chrome) for (const p of named) byPage.set(p, [...(byPage.get(p) ?? []), text]);
  }
  return { shared, byPage };
}

/** Applies a fix answer to some files: whole files (=== FILE ===) and FIND/REPLACE edits (=== EDIT ===). Only the allowed paths change; an edit whose FIND is not found is skipped and reported. */
export function applyFixes(files: Map<string, string>, text: string, allowed: (path: string) => boolean): { changed: string[]; missed: string[] } {
  const changed = new Set<string>(); const missed: string[] = [];
  for (const f of parseFiles(text)) { if (!allowed(f.path) || !f.content.trim()) continue; files.set(f.path, f.content); changed.add(f.path); }
  for (const e of parseEdits(text)) {
    if (!allowed(e.path)) continue; const cur = files.get(e.path); if (cur === undefined) { missed.push(`${e.path} (no such file)`); continue; }
    const at = cur.indexOf(e.find); if (at < 0) { missed.push(`${e.path}: "${e.find.slice(0, 60)}"`); continue; }
    files.set(e.path, cur.slice(0, at) + e.replace + cur.slice(at + e.find.length)); changed.add(e.path);
  }
  return { changed: [...changed], missed };
}

const FORMAT_FILES = "Write each file as:\n=== FILE: path ===\n(the complete file)\n=== END FILE ===";
const FORMAT_EDITS = "Fix with small edits wherever you can (whole files only when most of one changes):\n=== EDIT: path ===\n<<<<<<< FIND\n(exact text from the file, enough to be unique)\n=======\n(the new text)\n>>>>>>> REPLACE\n=== END EDIT ===\n(several FIND/REPLACE pairs may go in one EDIT block)";

export async function roundBuild(c: RoundContext): Promise<RoundResult> {
  const notes: string[] = []; const calls: RoundResult["calls"] = [];
  const usage: Usage = { input: 0, output: 0, cached: 0, calls: 0, cacheWrite: 0, batch: { input: 0, output: 0, cached: 0, calls: 0, cacheWrite: 0 } };
  const files = new Map<string, DraftFile>(c.files.map((f) => [f.path, f]));
  const text = (p: string) => files.get(p)?.content;
  const setText = (p: string, content: string) => files.set(p, { path: p, content });
  const all = () => [...files.values()];
  let requests = 0, rounds = 0;
  const count = (u: AIUsage | undefined, isBatch: boolean) => {
    if (!u) return;
    const add = (t: Omit<Usage, "batch">) => { t.input += u.input; t.output += u.output; t.cached += u.cached; t.cacheWrite = (t.cacheWrite ?? 0) + (u.cacheWrite ?? 0); t.cacheWrite1h = (t.cacheWrite1h ?? 0) + (u.cacheWrite1h ?? 0); t.calls += 1; };
    add(usage); if (isBatch) add(usage.batch!);
  };
  // THE CACHE WARM-UP. Requests sent at the same moment cannot read each other's cache (in the Glow test the 5 pages each paid the full ~93k-token design),
  // so before a round of several requests that share the design, one tiny request writes it to the cache (kept an hour); every request of this round and
  // the next rounds then reads it at a tenth of the price. A new warm-up only when the shared design changed.
  let warmed = "";
  const warm = async (r: BatchRequest) => {
    const key = `${r.system.length}:${r.messages[0].content}:${r.messages[0].images?.length ?? 0}`; if (key === warmed) return;
    try {
      const res = await askAI({ system: r.system, messages: [r.messages[0], r.messages[1], { role: "user", content: "Reply with the single word OK." }], maxTokens: 16, think: r.think, tier: r.tier, cacheFirst: true, timeoutMs: 5 * 60_000 });
      count(res.usage, false); requests += 1; warmed = key;
    } catch { /* without the warm-up the round still works, at a higher price */ }
  };
  const ask = async (reqs: BatchRequest[], label: string) => {
    if (reqs.length > 1 && reqs.every((r) => r.cacheFirst && r.messages.length > 2)) await warm(reqs[0]);
    requests += reqs.length; calls.push(...reqs.map((r) => ({ name: label, args: { id: r.id } })));
    const { results, batched } = await askBatch(reqs, { onWait: (s) => c.onStep(`${label}: ${s}`), signal: c.signal });
    for (const r of results) count(r.result?.usage, batched.has(r.id));
    return new Map(results.map((r) => [r.id, r]));
  };
  const pages = c.plan.pages.length ? c.plan.pages : [{ file: "index.html", title: "Home", sections: [], purpose: "the home page" }];

  // ROUND 1: the design
  c.onRound?.(1, "Designing the site"); c.onStep("Round 1: the AI designs the whole site (plan, styles, scripts, header and footer)…"); rounds = 1;
  const kitDocs = buildKit(KIT).doc; const libDocs = `${catalogText()}\nHow each is used:\n${LIBS.map((l) => `- ${l.id}: ${l.usage}`).join("\n")}`;
  const pageList = pages.map((p) => `- ${p.file}: ${p.title}. ${p.purpose ?? ""}${p.sections?.length ? ` Sections: ${p.sections.join(", ")}.` : ""}${p.refPath ? ` Reference partner: ${p.refPath}.` : ""}`).join("\n");
  const designTask = `${c.task}

ROUND 1: DESIGN THE WHOLE SITE. Later, each page is written on its own from what you write now, so everything shared must be decided and written here. Study every attached reference picture and the measured facts first.

THE PAGES:
${pageList}

MOTION MODULES you can choose (tested code; code adds the ones you choose; use their data- attributes and classes in the shell and the pages):
${kitDocs}

LIBRARIES you can choose (downloaded into js/vendor; only when a module cannot do it):
${libDocs}

WRITE, in this order:
1. The plan:
=== PLAN ===
{"kit": ["module ids"], "libraries": ["library ids"], "photos": [{"query": "a plain subject", "count": 2, "cutout": false, "for": "page file"}], "pages": [{"file": "index.html", "sections": ["each section in order: what it is and which reference section (S1, S2...) it follows"], "notes": "how this page looks and moves"}]}
=== END PLAN ===
(photos: free photos are found for each query; use the client's own pictures first; at most 10 queries.)
2. ${SHELL}: the page template every page uses: the complete <head> and the header with the menu linking every page above, then {{MAIN}}, then the footer. Use these placeholders exactly: <title>{{TITLE}}</title>, <meta name="description" content="{{DESCRIPTION}}">, {{KIT_HEAD}} before your stylesheets, then css/theme.css and css/style.css, then {{PAGE_CSS}}, {{LIBS_HEAD}} at the end of <head>; before </body>: {{LIBS_BODY}}{{KIT_BODY}} and then js/script.js.
3. css/style.css: the complete design system and the styles for EVERY section of EVERY page (pages may add only a few page-only rules), phone, tablet and desktop, using css/theme.css's motion tokens.
4. js/script.js: the site's own behaviour (menu, anything the modules do not cover), respecting prefers-reduced-motion.
${FORMAT_FILES}`;
  const r1 = (await ask([{ id: "design", system: c.system, messages: [{ role: "user", content: designTask, images: c.refImages }], maxTokens: OUT_DESIGN, think: true, tier: "strong" }], "Round 1")).get("design");
  if (!r1?.result) return { files: all(), text: "", rounds, requests, usage, notes, calls, error: r1?.error ?? "The design round got no answer." };
  let designText = r1.result.text;
  // a cut-off design: the files that are complete are kept and the missing ones asked for once more (a half-written stylesheet is never used)
  const need = () => [SHELL, "css/style.css", "js/script.js"].filter((p) => !parseFiles(designText).some((f) => f.path === p && f.content.trim()));
  if (need().length) {
    const more = (await ask([{ id: "design-rest", system: c.system, messages: [{ role: "user", content: designTask, images: c.refImages }, { role: "assistant", content: designText.slice(0, 200_000) }, { role: "user", content: `Your answer was cut off. Write ONLY these files again, complete: ${need().join(", ")}. ${FORMAT_FILES}` }], maxTokens: OUT_DESIGN, think: true, tier: "strong" }], "Round 1 (rest)")).get("design-rest");
    if (more?.result) designText += `\n${more.result.text}`;
  }
  const plan = parsePlan(designText);
  for (const f of parseFiles(designText)) if ([SHELL, "css/style.css", "js/script.js"].includes(f.path) || /^images\/[a-z0-9._-]+\.svg$/i.test(f.path)) setText(f.path, f.content);
  if (!text(SHELL)) return { files: all(), text: designText, rounds, requests, usage, notes, calls, error: "The design round did not write the page shell." };

  // CODE: motion modules, libraries, photos
  c.onStep("Adding the chosen animation modules, libraries and photos…");
  const mods = pickKit(plan.kit); const kit = mods.length ? buildKit(mods) : null;
  if (kit) for (const f of kit.files) files.set(f.path, f);
  const libs = pickLibs(plan.libraries); let libNote = "";
  if (libs.length) { const v = await vendorLibs(libs).catch(() => null); if (v) { for (const f of v.files) files.set(f.path, f); libNote = v.used.map((l) => `${l.id}: ${l.usage}`).join("\n"); notes.push(...v.notes); } }
  const tags = vendorTags(all());
  const photos: { path: string; title: string; for?: string; thumb?: AIImage }[] = [];
  for (const q of plan.photos) {
    if (c.signal?.aborted) break;
    try {
      const got = q.cutout ? await findCutouts(q.query.slice(0, 60), Math.min(4, Math.max(1, q.count ?? 2))) : await findStockPhotos(q.query.slice(0, 60), Math.min(4, Math.max(1, q.count ?? 2)), c.kind);
      got.forEach((p, i) => {
        const path = `images/${q.cutout ? "cutout" : "stock"}-${q.query.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24)}-${i + 1}.${q.cutout ? "png" : p.path.split(".").pop() || "jpg"}`;
        files.set(path, { path, content: p.content, b64: true }); c.credits.push(`${path}: ${p.credit}`);
        photos.push({ path, title: p.title ?? "untitled", for: q.for, ...(p.thumb && p.thumbType ? { thumb: { type: p.thumbType, b64: p.thumb } } : {}) });
      });
    } catch { /* no photo for that subject: the page draws or leaves the slot */ }
  }
  notes.push(`Round 1 chose ${mods.length} animation module(s) (${mods.map((m) => m.id).join(", ") || "none"}), ${libs.length} librar${libs.length === 1 ? "y" : "ies"} and found ${photos.length} photo(s).`);
  c.onFiles?.(all());

  // the reference's partner pages, seen by code (two screenshots each) so a page request sees its own reference
  const partnerShots = new Map<string, AIImage[]>();
  for (const p of pages) {
    const partner = c.partners.get(p.file); if (!partner || c.signal?.aborted) continue;
    const shots: AIImage[] = [];
    for (const s of SCROLLS) { const r = await c.cam.look(partner.url, 1440, s, `The reference ${p.refPath ?? ""}`).catch(() => null); shots.push(...(r?.images ?? [])); }
    if (shots.length) partnerShots.set(p.file, shots);
  }

  // ROUND 2: every page at once
  c.onRound?.(2, "Writing the pages"); c.onStep(`Round 2: the AI writes all ${pages.length} page(s) at the same time…`); rounds = 2;
  const own = (p: string) => (c.files.some((f) => f.path === p) ? " (the client's own)" : "");
  const pictures = [...c.files.filter((f) => f.b64 && f.path.startsWith("images/")).map((f) => `- ${f.path}${own(f.path)}`), ...photos.map((p, i) => `- ${p.path}: "${p.title}"${p.for ? ` (for ${p.for})` : ""}${p.thumb ? ` (preview ${i + 1})` : ""}`)].join("\n");
  const thumbs = photos.flatMap((p) => (p.thumb ? [p.thumb] : [])).slice(0, 16);
  const shared = (): AIMessage => ({ role: "user", images: [...c.refImages, ...thumbs], content: `${c.task}

THE SITE'S DESIGN (decided in round 1; every page follows it exactly):
=== PLAN ===
${JSON.stringify(plan, null, 1)}
=== END PLAN ===
=== FILE: ${SHELL} ===
${text(SHELL)}
=== END FILE ===
=== FILE: css/style.css ===
${text("css/style.css") ?? ""}
=== END FILE ===
=== FILE: js/script.js ===
${text("js/script.js") ?? ""}
=== END FILE ===
${kit ? `\nMOTION MODULES IN THE SITE (use their attributes and classes):\n${kit.doc}` : ""}${libNote ? `\nLIBRARIES IN THE SITE:\n${libNote}` : ""}
PICTURES YOU MAY USE (after the reference pictures, the attached previews are the found photos in this order: do not use a photo whose preview does not show its subject):
${pictures || "(none: draw pictures as SVG in images/*.svg, or leave a designed slot)"}` });
  const pageReq = (p: (typeof pages)[number]): BatchRequest => ({ id: `page:${p.file}`, system: c.system, maxTokens: OUT_PAGE, think: true, tier: "strong", cacheFirst: true, messages: [shared(), { role: "assistant", content: "I have the design. Which page?" }, { role: "user", images: partnerShots.get(p.file) ?? [],
    content: `ROUND 2: WRITE THE PAGE ${p.file} (${p.title}). ${p.purpose ?? ""}
${plan.pages.find((x) => x.file === p.file) ? `Its plan: ${JSON.stringify(plan.pages.find((x) => x.file === p.file))}` : ""}
${c.partners.get(p.file) ? `ITS REFERENCE PARTNER (${p.refPath}, attached: its top and middle):\n${c.partners.get(p.file)!.text.slice(0, 5000)}` : p.file === "index.html" ? "Its reference: the home page in the pictures and blueprint above." : "It has no reference partner: design it in the site's style from the home page's reference."}
The header and footer come from the shell: write ONLY this page's <main> element, with every section complete (real content from the client's facts, no lorem ipsum, no facts the client did not give). Style it with css/style.css's classes; rules only this page needs may go in ${pageCssPath(p.file)} (keep it short). Drawn pictures may go in images/*.svg.
Answer with:
TITLE: the page title (under 60 characters)
DESCRIPTION: the search description (under 155 characters)
then the <main>...</main> element, then any files (${pageCssPath(p.file)}, images/*.svg) as:
=== FILE: path ===
(the complete file)
=== END FILE ===
${c.wants?.trim() ? "then the client's requests this page handles, one a line, as \"request: MET\" or \"request: NOT MET\":\n=== REQUESTS ===\n...\n=== END REQUESTS ===" : ""}` }] });
  const parts = new Map<string, PagePart>();
  const allowedPageFile = (file: string) => (path: string) => path === pageCssPath(file) || /^images\/[a-z0-9._-]+\.svg$/i.test(path);
  const r2 = await ask(pages.map(pageReq), "Round 2");
  const redo: typeof pages = [];
  for (const p of pages) {
    const r = r2.get(`page:${p.file}`); const part = r?.result ? parsePagePart(r.result.text) : null;
    if (!part || r?.result?.truncated) { redo.push(p); if (part) parts.set(p.file, part); continue; }
    parts.set(p.file, part); for (const f of parseFiles(r!.result!.text)) if (allowedPageFile(p.file)(f.path)) setText(f.path, f.content);
  }
  // a page that was cut off or came back without its <main> is written once more on its own (never left half written)
  if (redo.length) {
    c.onStep(`Writing ${redo.length} page(s) again that came back incomplete…`);
    const again = await ask(redo.map((p) => { const q = pageReq(p); return { ...q, id: `again:${p.file}`, messages: [...q.messages.slice(0, 2), { ...q.messages[2], content: `${q.messages[2].content}\n\nKEEP IT WITHIN ONE ANSWER: an earlier answer for this page was cut off.` }] }; }), "Round 2 (again)");
    for (const p of redo) { const r = again.get(`again:${p.file}`); const part = r?.result ? parsePagePart(r.result.text) : null; if (part) { parts.set(p.file, part); for (const f of parseFiles(r!.result!.text)) if (allowedPageFile(p.file)(f.path)) setText(f.path, f.content); } }
  }
  const build = () => {
    for (const p of pages) {
      const part = parts.get(p.file); if (!part) continue;
      setText(p.file, assemblePage(text(SHELL)!, p.file, part, { kitHead: kit?.head, kitBody: kit?.body, libsHead: tags.head, libsBody: tags.body, pageCss: !!text(pageCssPath(p.file)) }));
    }
    c.onFiles?.(siteFiles());
  };
  const siteFiles = () => all().filter((f) => f.path !== SHELL);
  build();
  const missingPages = pages.filter((p) => !parts.has(p.file)).map((p) => p.file);
  if (missingPages.length) notes.push(`These page(s) could not be written: ${missingPages.join(", ")}.`);
  if (!parts.has("index.html") && !files.has("index.html")) return { files: siteFiles(), text: "", rounds, requests, usage, notes, calls, error: "The home page could not be written." };

  // ROUND 3 (+ at most ROUNDS_EXTRA more): code tests everything and takes screenshots; the AI reviews EVERY page against its reference (even one that passes
  // every check: the checks cannot see that a section looks different from the reference) and fixes what is wrong, page by page and the shared files, all at
  // once. An extra round follows only while checks are still not ok AND the last round made progress (fewer problems): in the Glow test two more rounds
  // re-reviewed everything for problems they could not fix. An extra round only fixes the listed problems (no new review).
  const extra = Math.max(0, Number(process.env.ROUNDS_EXTRA ?? 2) || 0);
  let before = Infinity; let lastLines: CheckLine[] = [];
  for (let fix = 0; fix <= extra + 1; fix++) {
    if (c.signal?.aborted) break;
    c.onStep(fix ? "Testing again after the fixes…" : "Testing every page: site check, phone, tablet, desktop, motion and clicks…");
    const lines = [...c.checks(siteFiles()), ...(await c.browserChecks(siteFiles()).catch(() => [] as CheckLine[]))];
    lastLines = lines;
    const bad = lines.filter((l) => l.status !== "ok");
    if (fix && (!bad.length || bad.length >= before || fix > extra)) { notes.push(!bad.length ? "Every check passes after the fixes." : bad.length >= before ? `The last fix round did not lower the problems (${bad.length}), so no more rounds were run.` : `The fix rounds are used up (${bad.length} problem(s) left).`); break; }
    before = bad.length;
    const written = pages.map((p) => p.file).filter((f) => parts.has(f));
    const { shared: sharedIssues, byPage } = groupProblems(lines, written);
    if (!fix) for (const f of written) if (!byPage.has(f)) byPage.set(f, []);   // the first fix round reviews every page
    if (!sharedIssues.length && !byPage.size) { notes.push("Every check passes."); break; }
    rounds += 1; c.onRound?.(3, "Testing and fixing");
    c.onStep(`Round ${rounds}: reviewing and fixing ${byPage.size} page(s)${sharedIssues.length ? " and the shared design" : ""} at the same time…`);
    // screenshots of the site as built, for the AI to compare with the reference
    const shots = new Map<string, AIImage[]>();
    await withServedSite(siteFiles(), async (base) => {
      for (const f of [...byPage.keys(), ...(sharedIssues.length && !byPage.has("index.html") ? ["index.html"] : [])]) {
        const im: AIImage[] = [];
        for (const [w, s] of [...SCROLLS.map((x) => [1440, x] as const), [390, 0] as const]) { const r = await c.cam.look(`${base}/${f}`, w, s, `Your ${f}`).catch(() => null); im.push(...(r?.images ?? [])); }
        shots.set(f, im);
      }
    }).catch(() => null);
    const reqs: BatchRequest[] = [];
    if (sharedIssues.length) reqs.push({ id: "fix:shared", system: c.system, maxTokens: OUT_FIX, think: true, tier: "strong", cacheFirst: true, messages: [shared(), { role: "assistant", content: "I have the design. What needs fixing?" }, { role: "user", images: shots.get("index.html") ?? [],
      content: `FIX THE SHARED DESIGN (${SHELL}, css/style.css, js/script.js): these problems are on every page or in the header, footer or menu. Attached: your home page now, desktop then phone.\n${sharedIssues.join("\n")}\n\n${FORMAT_EDITS}\nChange only ${SHELL}, css/style.css and js/script.js. Keep the {{...}} placeholders in the shell.` }] });
    for (const [file, issues] of byPage) {
      const own = text(pageCssPath(file));
      reqs.push({ id: `fix:${file}`, system: c.system, maxTokens: OUT_FIX, think: true, tier: "strong", cacheFirst: true, messages: [shared(), { role: "assistant", content: "I have the design. What needs fixing?" }, { role: "user", images: fix ? (shots.get(file) ?? []) : [...(shots.get(file) ?? []), ...(partnerShots.get(file) ?? [])],
        content: fix ? `FIX THE PAGE ${file}. Attached: the page now (desktop top, upper middle, lower part, then the phone). The code checks still find:
${issues.join("\n")}
Fix exactly these; change nothing else.

THE PAGE'S FILES NOW:
=== FILE: main.html ===
${parts.get(file)!.main}
=== END FILE ===${own ? `
=== FILE: ${pageCssPath(file)} ===
${own}
=== END FILE ===` : ""}

${FORMAT_EDITS}
Change only main.html (the page's <main>) and ${pageCssPath(file)}. A problem that needs the shared css/style.css: solve it in ${pageCssPath(file)}.` : `REVIEW AND FIX THE PAGE ${file}. Attached: the page now at the top, upper middle and lower part on desktop, then the top on a phone${partnerShots.has(file) ? ", then its reference partner at the same three places" : file === "index.html" ? " (its reference is in the pictures at the start)" : ""}.
1. CHECKS: ${issues.length ? `the code checks found:\n${issues.join("\n")}` : "every code check passes."}
2. REFERENCE: compare the page with its reference section by section: composition, spacing, type sizes, components, pictures. Fix the biggest differences.
3. TEXT: every heading, sentence, button and alt text against the client's facts: remove any name, price, number, quote or claim the client did not give, cut filler and AI wording.
4. MOTION: each section's entrance, staggers and hovers against the reference's measured motion and the motion theme; nothing hidden for good; reduced motion respected.
When nothing needs to change, answer only: NO CHANGES.

THE PAGE'S FILES NOW:\n=== FILE: main.html ===\n${parts.get(file)!.main}\n=== END FILE ===${own ? `\n=== FILE: ${pageCssPath(file)} ===\n${own}\n=== END FILE ===` : ""}\n\n${FORMAT_EDITS}\nChange only main.html (the page's <main>) and ${pageCssPath(file)}. A problem that needs the shared css/style.css: solve it in ${pageCssPath(file)}.` }] });
    }
    const got = await ask(reqs, `Round ${rounds}`); const missed: string[] = [];
    const sh = got.get("fix:shared")?.result;
    if (sh) { const m = new Map([[SHELL, text(SHELL)!], ["css/style.css", text("css/style.css") ?? ""], ["js/script.js", text("js/script.js") ?? ""]]); const r = applyFixes(m, sh.text, (p) => m.has(p)); for (const p of r.changed) setText(p, m.get(p)!); missed.push(...r.missed); }
    for (const file of byPage.keys()) {
      const res = got.get(`fix:${file}`)?.result; if (!res) continue;
      const m = new Map([["main.html", parts.get(file)!.main], [pageCssPath(file), text(pageCssPath(file)) ?? ""]]);
      const r = applyFixes(m, res.text, (p) => m.has(p)); missed.push(...r.missed);
      const main = /<main[\s>][\s\S]*<\/main>/i.exec(m.get("main.html")!)?.[0]; if (main) parts.set(file, { ...parts.get(file)!, main });
      if (m.get(pageCssPath(file))?.trim()) setText(pageCssPath(file), m.get(pageCssPath(file))!);
    }
    if (missed.length) notes.push(`Fix round ${rounds}: ${missed.length} edit(s) did not match their file and were skipped.`);
    build();
  }
  { const left = lastLines.filter((l) => l.status === "fail"); if (left.length) notes.push(`Still failing after ${rounds} round(s): ${left.map((l) => `${l.label}: ${l.detail}`).join(" | ").slice(0, 900)}`); }

  // the client's requests, page by page: a request is met when any page says it is
  const req = new Map<string, boolean>();
  for (const part of parts.values()) for (const l of part.requests) { const m = /^(.*?)[\s:—-]+(NOT MET|MET)\b/i.exec(l.replace(/^[-*\d.)\s]+/, "")); if (m) req.set(m[1].trim(), (req.get(m[1].trim()) ?? false) || m[2].toUpperCase() === "MET"); }
  const summary = req.size ? `CLIENT REQUESTS\n${[...req].map(([k, v], i) => `${i + 1}. ${k}: ${v ? "MET" : "NOT MET"}`).join("\n")}` : "";
  notes.unshift(`Built in ${rounds} round(s) with ${requests} AI request(s): ${pages.length} page(s) written at the same time; screenshots, downloads and every test were done by code.`);
  return { files: siteFiles(), text: summary, rounds, requests, usage, notes, calls };
}
