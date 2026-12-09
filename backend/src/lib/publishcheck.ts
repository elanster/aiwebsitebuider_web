import { parseDocument } from "htmlparser2";
import type { AnyNode, Element } from "domhandler";
import type { DraftFile } from "@/db/schema";
import { htmlPages, resolveLink } from "./pagemanager";
import { finalVerify } from "./finalverify";

/* The gate before a draft goes live. It reads only the files that will be published (forPublish's result) and asks what a visitor
   would notice first: a "fill this in" line, the reference maker's phone or email, a link to a page that is not there, a [placeholder]
   left in the text, or a page that still says the AI is building it. No AI, no network, no database: the same files always give the
   same answer. A problem here stops the publish unless the person publishes anyway (force), which is written in the activity log. */

export type PublishProblem = { id: string; page?: string; message: string };
type Brief = Parameters<typeof finalVerify>[1];

const isEl = (n: AnyNode): n is Element => n.type === "tag";
const isHtml = (p: string) => /\.html?$/i.test(p);
const HIDDEN = /^(script|style|svg|noscript|template|head)$/i;
const textOf = (n: AnyNode): string => (n.type === "text" ? (n as unknown as { data: string }).data : isEl(n) && !HIDDEN.test(n.name) ? n.children.map(textOf).join(" ") : "");
const flat = (s: string) => s.replace(/\s+/g, " ").trim();
const list = (a: string[], n = 4) => a.slice(0, n).join(", ") + (a.length > n ? ` and ${a.length - n} more` : "");
/** [Your phone], [Business name], [placeholder]: a word in square brackets is a gap someone meant to fill. Footnotes like [1] are not. */
const PLACEHOLDER = /\[[A-Za-z][^[\]\n]{0,60}\]/g;
/** Sample text that must not go live: lorem ipsum, example.com addresses, 555 phone numbers, "123 Main Street", "Your Company Name", John Doe. */
const FILLER = /\blorem ipsum\b|\bdolor sit amet\b|\b[\w.+-]*@example\.(?:com|org|net)\b|\bexample\.(?:com|org|net)\b|(?:\+?1[\s.-]?)?\(?\b555\)?[\s.-]?\d{3}[\s.-]?\d{4}\b|\b555[\s.-]01\d\d\b|\b123 Main St(?:reet)?\b|\byour (?:company|business) name\b|\bcompany name here\b|\b(?:john|jane) doe\b/gi;

/** Every blocking problem in the files that will go live. An empty list means it is safe to publish. */
export function publishProblems(files: DraftFile[], source: unknown, brokenLinks: { page: string; to: string }[] = []): PublishProblem[] {
  const out: PublishProblem[] = [];
  const src = (source && typeof source === "object" ? source : {}) as { brief?: Brief; claude?: { state?: string } };
  const pages = htmlPages(files); const paths = new Set(files.map((f) => f.path));

  // the AI is still writing this draft
  if (src.claude?.state === "building") out.push({ id: "building", message: "The AI is still building this website. Wait until it has finished, then publish." });
  for (const p of pages) if (/<title[^>]*>[^<]*:\s*being built\s*<\/title>/i.test(p.content) || /The AI is building this website/i.test(p.content)) out.push({ id: "building", page: p.path, message: `${p.path} is still the “being built” page, not the finished page.` });

  // the "fill this in" line contactbind writes when the client gave no contact details
  // (drafts made before the marker existed are found by their wording)
  for (const p of pages) if (/\sdata-cms-fallback\s*=/i.test(p.content) || /Add your contact details in the editor/i.test(p.content)) out.push({ id: "fallback", page: p.path, message: `${p.path} still says “Add your contact details in the editor.” Add the client's phone or email first.` });

  // placeholders left in the visible text
  const filler = new Map<string, Set<string>>();
  for (const p of pages) {
    const doc = parseDocument(p.content); let body = "";
    const walk = (ns: AnyNode[]) => { for (const n of ns) { if (!isEl(n)) continue; if (n.name === "body") { body = flat(textOf(n)); return; } walk(n.children); } };
    walk(doc.children);
    const found = [...new Set([...body.matchAll(PLACEHOLDER)].map((m) => m[0]))];
    if (found.length) out.push({ id: "placeholder", page: p.path, message: `${p.path} still has text to fill in: ${list(found)}.` });
    // sample text a template or the AI left behind: lorem ipsum, made-up addresses, phone numbers and names (found in 5 of 20 drafts)
    const links = [...p.content.matchAll(/\shref\s*=\s*["'](?:mailto|tel):([^"']+)["']/gi)].map((m) => m[1]).join(" ");
    for (const m of `${body} ${links}`.matchAll(FILLER)) { const x = m[0].trim().slice(0, 40); if (!filler.has(x)) filler.set(x, new Set()); filler.get(x)!.add(p.path); }
  }
  // one line per sample text, not per page (a phone number in the footer is on every page)
  for (const [x, on] of filler) out.push({ id: "filler", page: [...on][0], message: `Sample text “${x}” is still on ${on.size > 3 ? `${on.size} pages` : list([...on])}. Replace it with the real details.` });

  // links to pages that will not be on the website (a page kept as a draft, or a file that does not exist)
  const broken = new Map<string, Set<string>>();
  const add = (page: string, to: string) => { if (!broken.has(page)) broken.set(page, new Set()); broken.get(page)!.add(to); };
  for (const b of brokenLinks) add(b.page, b.to);
  for (const p of pages) for (const m of p.content.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']*)["']/gi)) {
    const to = resolveLink(p.path, m[1], paths);
    if (to && isHtml(to) && !paths.has(to)) add(p.path, to);
  }
  for (const [page, to] of broken) out.push({ id: "broken-link", page, message: `${page} links to ${list([...to])}, which will not be on the website.` });

  // the full content check, and the reference maker's contact details (contactCheck runs inside it). Only drafts made from a brief have one.
  if (src.brief && typeof src.brief === "object") {
    for (const v of finalVerify(files, src.brief)) if (v.status === "fail") out.push({ id: v.id, message: `${v.label}: ${v.detail}` });
  }
  return out;
}

/** One line for the activity log when someone publishes past the gate. */
export const forcedNote = (problems: PublishProblem[]) => `published anyway with ${problems.length} open problem(s): ${problems.slice(0, 5).map((p) => p.message).join(" | ")}`.slice(0, 900);
