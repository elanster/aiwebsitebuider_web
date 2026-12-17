/* "Generate with AI" for the editor's Add section: the person describes the section they want, the AI writes ONE section in the site's own design
   (its class names and colour variables), and code makes it safe before it is added: only one <section>, no script, no event handlers, no javascript: links,
   no invented contact details, no second h1. The answer is data, never trusted markup. */
import type { DraftFile } from "@/db/schema";
import { askAI } from "@/lib/ai";
import { sectionRulesText } from "@/lib/sectionrules";
import { siteTokens, bindTokens, fullWidth } from "@/lib/sitetokens";
import { fillContent, siteFacts } from "@/lib/sitecontent";
import { fillPhotos, sitePhotos } from "@/lib/sitephotos";
import { builtInStandards } from "@/lib/designkits";
import { siteMotionNote } from "@/lib/motionkit";

/** The first <section>…</section> of an AI answer (code fences and chatter around it are dropped), made safe. Returns "" when there is none. */
export function cleanSection(raw: string): string {
  const t = raw.replace(/```[a-z]*\n?/gi, "");
  const m = /<section[\s>][\s\S]*<\/section>/i.exec(t); if (!m) return "";
  let h = m[0];
  h = h.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<(iframe|object|embed|link|meta|style)[\s\S]*?(<\/\1>|\/?>)/gi, "");
  h = h.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  h = h.replace(/\s(href|src|action|formaction)\s*=\s*("\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, ' $1="#"');
  h = h.replace(/<h1(\s|>)/gi, "<h2$1").replace(/<\/h1>/gi, "</h2>");
  // one root: cut anything after the first section's end
  const end = h.toLowerCase().lastIndexOf("</section>") + "</section>".length;
  return h.slice(0, end).trim();
}

/** The class names and colour variables the site's stylesheet defines, so the AI reuses them instead of inventing a new look. */
export function siteVocabulary(files: DraftFile[]): { classes: string[]; vars: string[] } {
  const css = files.filter((f) => /\.css$/i.test(f.path) && !f.b64).map((f) => f.content).join("\n").slice(0, 200_000);
  const classes = [...new Set([...css.matchAll(/\.([a-z][\w-]{2,30})\b/gi)].map((m) => m[1]))].slice(0, 80);
  const vars = [...new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))].slice(0, 40);
  return { classes, vars };
}

type Facts = { name?: string; phone?: string; email?: string; address?: string; hours?: string; notes?: string; services?: string; about?: string };
/** The client's own facts for the section: the only facts it may state. */
export function factLines(b?: Facts): string {
  if (!b) return "";
  const rows = [["Name", b.name], ["What it is", b.about], ["Phone", b.phone], ["Email", b.email], ["Address", b.address], ["Opening hours", b.hours?.replace(/\s*\n\s*/g, "; ")], ["Offer", b.services?.replace(/\s*\n\s*/g, "; ")], ["Other facts (times, notes)", b.notes]].filter(([, v]) => v && String(v).trim());
  return rows.length ? `CLIENT FACTS (use exactly; these are the only facts you may state):\n${rows.map(([k, v]) => `- ${k}: ${String(v).trim().slice(0, 400)}`).join("\n")}\n` : "";
}

export async function generateSection(files: DraftFile[], page: string, want: string, brief?: Facts): Promise<{ html: string } | { error: string }> {
  const { classes, vars } = siteVocabulary(files);
  const system = `You write ONE new section for an existing website. Answer with a single <section>…</section> element and nothing else.
Rules: use the site's own class names and colour variables (listed below) before inline styles; plain semantic HTML; one h2 (never an h1); no script, no iframe, no event attributes; every picture needs alt text and width/height; links go to "#" unless the request names a real address; never invent phone numbers, emails, prices, statistics or testimonials: use clear placeholder words in [square brackets] instead ([Name], [phone number], [email address], [street, city] are filled in from the site afterwards). For a picture with no real photo, write <div role="img" aria-label="Placeholder picture" style="aspect-ratio:4/3"></div>: the site's own photos are put there afterwards. The section must work on a 390px phone and stay readable without JavaScript.
SITE CLASSES: ${classes.join(" ") || "(none found: use inline styles with var(--primary, #2563eb) style fallbacks)"}
SITE COLOUR VARIABLES: ${vars.join(" ") || "(none found)"}
${factLines(brief)}${sectionRulesText([want]).replace(/^SECTION RULES[^\n]*\n/, "SECTION RULES\n")}${siteMotionNote(files) ? "\n\n" + siteMotionNote(files) : ""}${builtInStandards()}`;
  const r = await askAI({ system, messages: [{ role: "user", content: `The section to add: ${want.slice(0, 600)}` }], maxTokens: 3000, tier: "main" });
  const html = cleanSection(r.text);
  if (!html) return { error: "The AI did not return a section. Try describing it differently." };
  return { html: fillContent(fillPhotos(fullWidth(bindTokens(html, siteTokens(files, page))), sitePhotos(files, page)), siteFacts(files, page, brief)) };
}
