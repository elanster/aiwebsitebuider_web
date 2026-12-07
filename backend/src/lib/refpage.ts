import type { DraftFile } from "@/db/schema";
import type { AIImage } from "./ai";
import { parseFiles } from "./aisite";
import { askRetry, PAGE_TASK } from "./freshbuild";
import { skillsFor } from "./universal";
import { scanReference, type ScanResult } from "./refscan";
import { addKitModules, buildKit, kitNeeds, pickKit, KIT_IDS } from "./motionkit";
import { addPage, homePath, relHref, slugOf } from "./pagemanager";
import { bindContacts } from "./contactbind";

/* Add page, from a reference: the user gives the page's content and the address of a page whose LOOK they want (any public website).
   The reference page is opened in a real browser (screenshots and measured facts, refscan.ts); the AI then writes the page's main area in
   THIS site's design (its css classes, colours, header and footer, its pictures and motion kit), laid out like the reference: the same
   order of sections and the same composition in each, with only the user's words. The reference's words and pictures are never used. */

export type RefPageInput = { title: string; slug?: string; refUrl: string; content: string; description?: string; nav: boolean; status: "draft" | "published"; kind?: string };
type Out = { ok: true; files: DraftFile[]; source: unknown; path: string; notes: string[] } | { ok: false; error: string };
export type Deps = { scan: (url: string) => Promise<ScanResult>; ask: (o: { system: string; user: string; images: AIImage[] }) => Promise<string> };

const IMG = /\.(png|jpe?g|webp|gif|avif|svg)$/i;
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "\n/* … */" : s);
const part = (html: string, tag: string) => { const a = html.search(new RegExp(`<${tag}\\b`, "i")); const b = html.toLowerCase().lastIndexOf(`</${tag}>`); return a >= 0 && b > a ? html.slice(a, b + tag.length + 3) : ""; };

/** The words the AI needs about the site it is adding to: its stylesheet, its header and footer (for class names), its pictures. */
export function siteContext(files: DraftFile[]): { css: string; header: string; footer: string; pictures: string[]; kitIds: string[] } {
  const home = files.find((f) => f.path === homePath(files))?.content ?? "";
  const sheets = files.filter((f) => !f.b64 && /\.css$/i.test(f.path) && !/(^|\/)(kit|vendor)\b/i.test(f.path));
  const main = sheets.find((f) => /(^|\/)style\.css$/i.test(f.path)) ?? sheets[0];
  const css = [main, ...sheets.filter((s) => s !== main)].filter(Boolean).map((f) => `/* ${f!.path} */\n${f!.content}`).join("\n");
  const pictures = files.filter((f) => IMG.test(f.path) && !/favicon|logo|(^|\/)vendor\//i.test(f.path)).map((f) => f.path).slice(0, 40);
  const kitJs = files.find((f) => f.path === "js/kit.js")?.content ?? "";
  return { css: cut(css, 36_000), header: cut(part(home, "header"), 6000), footer: cut(part(home, "footer"), 5000), pictures, kitIds: KIT_IDS.filter((id) => kitJs.includes(`function ${id}(`)) };
}

const defaultDeps: Deps = {
  scan: (url) => scanReference(url, { maxShots: 6, stops: 6 }),
  ask: async ({ system, user, images }) => (await askRetry({ system, messages: [{ role: "user", content: user, ...(images.length ? { images } : {}) }], maxTokens: 16000, timeoutMs: 240_000, tier: "strong" })).text,
};

export async function addPageFromReference(files: DraftFile[], source: unknown, a: RefPageInput, deps: Deps = defaultDeps): Promise<Out> {
  // 1) the new page, made like any added page (address, title, menu, order), with the site's own header and footer
  const made = addPage(files, source, { title: a.title, slug: a.slug, template: "blank", description: a.description, nav: a.nav, status: a.status });
  if (!made.ok) return made;
  const path = made.path!; const notes = [...(made.notes ?? [])];

  // 2) the reference page, seen in a browser
  let scan: ScanResult;
  try { scan = await deps.scan(a.refUrl); } catch (e) { return { ok: false, error: `The reference page could not be opened (${(e as Error).message.slice(0, 120)}).` }; }
  if (scan.blocked) return { ok: false, error: "The reference page answered with a security check instead of the page, so it could not be read. Try another address." };
  if (!scan.available || !scan.shots.length) return { ok: false, error: `The reference page could not be opened${scan.error ? ` (${scan.error.slice(0, 120)})` : ""}. Check the address.` };
  const desk = scan.shots.filter((s) => !/phone/i.test(s.label)).slice(0, 8);
  const images: AIImage[] = desk.map((s) => ({ type: s.type, b64: s.b64 }));

  // 3) the page's main area, written in this site's design and laid out like the reference
  const ctx = siteContext(made.files);
  const kit = buildKit(pickKit([...new Set([...ctx.kitIds, "reveal", "stagger", "words"])]));
  const up = (p: string) => relHref(path, p);
  const user = `ADD ONE PAGE TO A FINISHED WEBSITE.

THE SITE'S css/style.css (use these classes, colours, fonts and spacing so the page belongs to the site; add only what the new layout needs):
${ctx.css || "(the site has no stylesheet: write the page's styles in css/" + slugOf(path) + ".css)"}

THE SITE'S HEADER AND FOOTER (already on the page; do not write them again, use them for the class names):
${ctx.header}
${ctx.footer}

PICTURES YOU MAY USE (write each src exactly like this):
${ctx.pictures.length ? ctx.pictures.map((p) => `- ${up(p)}`).join("\n") : "(none: use CSS shapes and inline SVG, no <img> tags)"}

THE REFERENCE PAGE: ${a.refUrl}
Measured in a real browser:
${scan.facts || "(no facts could be measured; use the pictures)"}
REFERENCE PICTURES ATTACHED (${images.length}), the page from top to bottom: ${desk.map((s, i) => `${i + 1}) ${s.label}`).join("; ")}.

WHAT TO BUILD: lay the new page out like the reference page: the same sections in the same order, and in each section the same composition (columns, card shapes and edges, where pictures sit, big numbers, lists, quotes, the background of each band, the spacing). Put the client's content below into those sections, rewritten to fit them; leave out a reference section the content has nothing for rather than inventing facts. Never use the reference's words, brand, people or pictures.

THE PAGE'S CONTENT, from the client:
${a.content}

THIS PAGE: ${path}, titled "${a.title}". Write only what goes inside <main> (no <html>, <head>, <header> or <footer>), starting with the page's single <h1>.

${kit.doc}

${PAGE_TASK}

Name the file ${path}.${ctx.css ? ` Put any new CSS in css/${slugOf(path)}.css.` : ""}`;
  let text: string;
  try { text = await deps.ask({ system: skillsFor(a.kind), user, images }); } catch (e) { return { ok: false, error: `The AI could not write the page (${(e as Error).message.slice(0, 160)}). Try again in a minute.` }; }
  const got = parseFiles(text);
  const page = got.find((f) => f.path === path) ?? got.find((f) => /\.html?$/i.test(f.path));
  const body = page?.content.replace(/<\/?(html|body|main)\b[^>]*>/gi, "").replace(/<head\b[\s\S]*?<\/head>/i, "").replace(/<header\b[\s\S]*?<\/header>/gi, "").replace(/<footer\b[\s\S]*?<\/footer>/gi, "").trim() ?? "";
  if (body.replace(/<[^>]+>/g, "").trim().length < 60) return { ok: false, error: "The AI's reply held no usable page. Try again." };
  const extraCss = got.find((f) => /^css\/.+\.css$/i.test(f.path) && !/(^|\/)(style|kit)\.css$/i.test(f.path));

  // 4) into the page: its main area, and its own stylesheet when it wrote one
  let next = made.files.map((f) => {
    if (f.path !== path) return f;
    let html = f.content; const a1 = html.search(/<main\b[^>]*>/i), b1 = html.toLowerCase().lastIndexOf("</main>");
    if (a1 >= 0 && b1 > a1) { const open = /<main\b[^>]*>/i.exec(html.slice(a1))![0]; html = html.slice(0, a1) + open + "\n" + body + "\n" + html.slice(b1); }
    else html = html.replace(/<\/header>/i, (m) => `${m}\n<main id="main">\n${body}\n</main>`);
    if (extraCss) html = html.replace(/<\/head>/i, `<link rel="stylesheet" href="${up(`css/${slugOf(path)}.css`)}">\n</head>`);
    return { ...f, content: html };
  });
  if (extraCss) next = [...next.filter((f) => f.path !== `css/${slugOf(path)}.css`), { path: `css/${slugOf(path)}.css`, content: extraCss.content }];
  const needs = kitNeeds(body); if (needs.length) next = addKitModules(next, needs);
  // the client's real phone, email and address, never a sample one
  const brief = (source as { brief?: Parameters<typeof bindContacts>[1] } | null)?.brief;
  if (brief) { try { next = bindContacts(next, brief).files; } catch { /* the page stands as written */ } }
  notes.push(`Laid out like ${a.refUrl}, with your content and this site's design.`);
  return { ok: true, files: next, source: made.source, path, notes };
}
