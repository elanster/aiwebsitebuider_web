/* AI Create, step 2: sends PROMPT.md to whichever AI is connected (ai.ts) and turns the answer into website files.
   The files are checked before anyone can use them. */
import { askAI, hasAiKey } from "./ai";

export type SiteFile = { path: string; content: string };
export { hasAiKey };

export const SYSTEM = `You are an expert web designer and front-end engineer who builds beautiful, modern, conversion-focused websites in the quality of Framer, Webflow and Lovable.
Rules: follow the brief exactly; write original, specific copy; deliver complete files (never "..." or placeholders); use only static HTML/CSS/JS; no external resources.
Output ONLY files in this exact format and nothing else:
=== FILE: path/name.ext ===
content
=== END FILE ===`;

export const serialize = (files: SiteFile[]) => files.map((f) => `=== FILE: ${f.path} ===\n${f.content}\n=== END FILE ===`).join("\n\n");

export function parseFiles(text: string): SiteFile[] {
  const out: SiteFile[] = []; const re = /=== FILE:\s*([^\n=]+?)\s*===\r?\n([\s\S]*?)\r?\n=== END FILE ===/g;
  for (let m; (m = re.exec(text)); ) {
    let content = m[2]; const fence = content.match(/^```[a-z]*\r?\n([\s\S]*?)\r?\n```\s*$/i); if (fence) content = fence[1];   // a code fence around a file is removed
    out.push({ path: m[1].trim().replace(/^\.?\//, ""), content });
  }
  // an answer that forgot the END lines is still read: each file runs to the next FILE line (one slip must not lose a whole build)
  if (!out.length && /=== FILE:/.test(text)) {
    const parts = text.split(/^=== FILE:\s*([^\n=]+?)\s*===\r?\n/m);
    for (let i = 1; i < parts.length; i += 2) {
      let content = parts[i + 1].replace(/\r?\n=== END FILE ===[\s\S]*$/, "").replace(/\s+$/, "\n");
      const fence = content.match(/^```[a-z]*\r?\n([\s\S]*?)\r?\n```\s*$/i); if (fence) content = fence[1];
      out.push({ path: parts[i].trim().replace(/^\.?\//, ""), content });
    }
  }
  return out;
}

const PATH = /^[a-z0-9][a-z0-9/_.-]{0,80}\.(html|css|js|svg|json|txt|webmanifest)$/i;
export function checkFiles(files: SiteFile[]): { ok: true; files: SiteFile[] } | { ok: false; error: string } {
  if (!files.length) return { ok: false, error: "The AI did not return any files. Try again." };
  if (files.length > 40) return { ok: false, error: "Too many files" };
  const seen = new Set<string>(); let total = 0;
  for (const f of files) {
    if (!PATH.test(f.path) || f.path.includes("..") || f.path.includes("//")) return { ok: false, error: `Not an allowed file name: ${f.path}` };
    if (seen.has(f.path)) return { ok: false, error: `Duplicate file: ${f.path}` };
    seen.add(f.path); total += f.content.length;
    if (/\.html?$/i.test(f.path) && /<script[^>]+src\s*=\s*["']?(https?:)?\/\//i.test(f.content)) return { ok: false, error: `${f.path} loads an outside script, which is not allowed` };
    if (/<link[^>]+href\s*=\s*["']?(https?:)?\/\/(?!fonts\.(googleapis|gstatic)\.com)/i.test(f.content) && /rel\s*=\s*["']?stylesheet/i.test(f.content)) return { ok: false, error: `${f.path} loads an outside stylesheet, which is not allowed` };
    if (/\.js$/i.test(f.path) && /\b(eval\s*\(|new Function\s*\(|document\.write\s*\()/.test(f.content)) return { ok: false, error: `${f.path} uses unsafe code` };
  }
  if (total > 900_000) return { ok: false, error: "The website is too large" };
  if (!seen.has("index.html")) return { ok: false, error: "The website has no index.html" };
  return { ok: true, files };
}

/** Small edits in a change answer: "=== EDIT: path ===", then FIND / REPLACE pairs, then "=== END EDIT ===". Each FIND is exact text
    from the current file (its first match is replaced). A whole page repeated across the site (a footer in every page) then costs a few
    lines per page instead of the whole page again. */
export function parseEdits(text: string): { path: string; find: string; replace: string }[] {
  const out: { path: string; find: string; replace: string }[] = [];
  const block = /=== EDIT:\s*([^\n=]+?)\s*===\r?\n([\s\S]*?)\r?\n=== END EDIT ===/g;
  for (let m; (m = block.exec(text)); ) {
    const path = m[1].trim().replace(/^\.?\//, "");
    const pair = /<<<<<<< FIND\r?\n([\s\S]*?)\r?\n=======\r?\n([\s\S]*?)\r?\n?>>>>>>> REPLACE/g;
    for (let p; (p = pair.exec(m[2])); ) if (p[1]) out.push({ path, find: p[1], replace: p[2] });
  }
  return out;
}

/** A change request's answer laid over the site: the files the AI returned replace or add, every other file stays as it was.
    A cut-off answer is never applied (its last file may be half written and changes meant for later files are missing). */
export function mergeChange(previous: SiteFile[], text: string, truncated: boolean): SiteFile[] {
  if (truncated) throw new Error("The change was too big for one go, so nothing was changed. Ask for it in smaller parts (for example one page or one kind of element at a time).");
  const changed = parseFiles(text); const edits = parseEdits(text);
  if (!changed.length && !edits.length) throw new Error("The AI's answer had no changes in it, so nothing was changed. Try again, or describe the change differently.");
  const byPath = new Map(previous.map((f) => [f.path, f] as const));
  for (const f of changed) byPath.set(f.path, f);
  // small edits: each FIND must be found in its file exactly as written, or nothing is changed at all (a half-applied change is worse than none)
  for (const e of edits) {
    const f = byPath.get(e.path); if (!f) throw new Error(`The AI changed a file that does not exist (${e.path}), so nothing was changed. Try again.`);
    const at = f.content.indexOf(e.find); const atCrlf = at < 0 ? f.content.indexOf(e.find.replace(/\r?\n/g, "\r\n")) : -1;
    const find = at >= 0 ? e.find : atCrlf >= 0 ? e.find.replace(/\r?\n/g, "\r\n") : null;
    if (!find) throw new Error(`The AI's change did not match the current ${e.path} (the page may have changed since), so nothing was changed. Try again.`);
    const pos = at >= 0 ? at : atCrlf; const repl = find === e.find ? e.replace : e.replace.replace(/\r?\n/g, "\r\n");
    byPath.set(e.path, { ...f, content: f.content.slice(0, pos) + repl + f.content.slice(pos + find.length) });
  }
  const checked = checkFiles([...byPath.values()]);
  if (!checked.ok) throw new Error(checked.error);
  return checked.files;
}

/** Asks the connected AI to build (or change) the website. `previous` makes it a revision of an earlier result. */
export async function generateSite(promptMd: string, previous?: { files: SiteFile[]; feedback: string }, system: string = SYSTEM): Promise<SiteFile[]> {
  const messages: { role: "user" | "assistant"; content: string }[] = [{ role: "user", content: promptMd }];
  if (previous) {
    /* A change returns only the files it changes, and the rest are kept as they are. Asking for ALL files again (as before) made a small change
       ("pill buttons and one footer line") rewrite every page: the real Claude test (2026-12-04) took 140 s, hit the 32,000-token limit, was cut
       off, and the pages after the cut were lost from the draft. */
    // the motion library files are shared code a change never edits: not sent, kept as they are (they were ~17,000 characters a request)
    const LIB = /^(js\/kit\.js|css\/kit\.css|js\/cms-motion\.js)$/; const hidden = previous.files.filter((f) => LIB.test(f.path)).map((f) => f.path);
    messages.push({ role: "assistant", content: serialize(previous.files.filter((f) => !LIB.test(f.path))) + (hidden.length ? `\n\n(Library files not shown, kept as they are: ${hidden.join(", ")})` : "") }, { role: "user", content:
      `Change the website as follows, keeping everything else:\n\n${previous.feedback}\n\nAnswer with ONLY what changes; files you do not mention are kept exactly as they are. For a change inside an existing file, send small edits, never the whole file:
=== EDIT: path/name.ext ===
<<<<<<< FIND
exact lines copied from the current file (enough to be unique, usually 1 to 5 lines)
=======
the new lines
>>>>>>> REPLACE
=== END EDIT ===
An EDIT block may hold several FIND/REPLACE pairs; something repeated on every page (the footer, the menu) needs one EDIT block per page. Send a whole file (=== FILE: ... === ... === END FILE ===) only for a new file or a file you rewrite almost completely. A change to how every page looks belongs in the stylesheet.` });
    const editSystem = system + "\n\nWhen CHANGING an existing website, answer with EDIT blocks (FIND/REPLACE of exact current text) for files that change a little, and FILE blocks only for new or fully rewritten files; never repeat unchanged files.";
    const { text, truncated } = await askAI({ system: editSystem, messages, maxTokens: 32000, timeoutMs: 280_000 });
    return mergeChange(previous.files, text, truncated);
  }
  const { text, truncated } = await askAI({ system, messages, maxTokens: 32000, timeoutMs: 280_000 });
  const checked = checkFiles(parseFiles(text));
  if (!checked.ok) throw new Error(truncated ? "The website was too long for one go. Try fewer pages." : checked.error);
  return checked.files;
}

/** A repair answer's EDIT blocks laid over the files they name, returned as whole FILE blocks after the answer, so code that reads FILE blocks takes
    them unchanged (14 Dec, the $1 build: repairs rewrote whole files, about a third of a build's cost; a few FIND/REPLACE pairs cost a fraction).
    `current` holds the full files the agent was shown. A file the answer also sends whole keeps the whole one; a FIND not found is skipped. */
export function withEdits(answer: string, current: Record<string, string>): string {
  const whole = new Set(parseFiles(answer).map((f) => f.path));
  const changed = new Map<string, string>();
  for (const e of parseEdits(answer)) {
    if (whole.has(e.path) || !(e.path in current)) continue;
    const now = changed.get(e.path) ?? current[e.path];
    const at = now.indexOf(e.find); if (at < 0) continue;
    changed.set(e.path, now.slice(0, at) + e.replace + now.slice(at + e.find.length));
  }
  return changed.size ? `${answer}\n\n${serialize([...changed].map(([path, content]) => ({ path, content })))}` : answer;
}

/** Told to every repair agent that edits files: answer with small edits unless most of a file changes. */
export const EDIT_HELP = `HOW TO ANSWER: send only what changes, as edits. For each file you change:
=== EDIT: path/of/file ===
<<<<<<< FIND
exact text copied from the file as shown (a few lines, unique in the file)
=======
the new text
>>>>>>> REPLACE
=== END EDIT ===
Several FIND/REPLACE pairs may sit in one EDIT block. To add new CSS rules, FIND the file's last rule and REPLACE it with itself plus the new rules.
Send a whole file (=== FILE: … === … === END FILE ===) only when you rewrite most of it.`;
