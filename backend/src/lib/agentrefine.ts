import type { DraftFile } from "@/db/schema";
import { repairRails } from "./rails";
import type { z } from "zod";
import type { briefSchema } from "./aibrief";
import type { AIImage } from "./ai";
import { agentProvider, applyEdit, runAgent, type Tool } from "./agent";
import { checkFiles } from "./aisite";
import { MASTER_SYSTEM } from "./masterprompt";
import { ANTI_SLOP, FUNCTIONAL, TESTING } from "./prompts";
import { probeSite, type Check } from "./sitecheck";
import { preserved } from "./finalverify";
import { renderCheck, shootUrl, withServedSite, type ShotImage } from "./rendercheck";
import { enforceBrand } from "./brand";
import { bindContacts } from "./contactbind";

/* Agent refinement: after the site is built, an agent with tools looks at it the way a person would. It lists and reads the files, runs the checks, takes
   screenshots at phone, tablet and desktop widths, looks at the reference's cover picture, fixes the biggest differences with edit_file or write_file, and looks again.
   Its work is kept only when the checks really improved; the deterministic repairs (brand colour, the client's contacts) are applied again afterwards. */

type Brief = z.infer<typeof briefSchema>;
const isVendor = (p: string) => /^(js|css)\/vendor\//.test(p);
const score = (cs: Check[]) => cs.reduce((n, c) => n + (c.status === "fail" ? 3 : c.status === "warn" ? 1 : 0), 0);
const EDITABLE = /^(index\.html|[a-z0-9][a-z0-9-]*\.html|css\/[a-z0-9._-]+\.css|js\/[a-z0-9._-]+\.js)$/i;
const brief4 = (b: Brief) => b as Parameters<typeof probeSite>[1];

export const agentEnabled = () => process.env.AGENT_REFINE !== "0" && !!agentProvider();

const AGENT_RULES = `You are now refining a website that was already built. You work with tools, like a person at a computer.
Method: 1) list_files and run_checks. 2) render_screenshot at 390 and at 1440 (and 768 when layout is in doubt), then render_screenshot with part 1, 2, 3... down the WHOLE page, and show_reference; compare them honestly, part by part (show_reference part N next to render_screenshot part N): layout, spacing, type, colour, picture crops, what the phone shows, and above all the GROUND behind each product screen (dark or coloured panels, grain, gradients, in the middle of the page too, not only the hero), the size of card headings and card pictures, and whether the reference opens with an animation. Zero check problems does not mean it looks like the reference: fix every visible difference you find. 3) Fix the biggest problems first with write_file (always the COMPLETE new file). 4) run_checks and render_screenshot again to confirm. 5) Stop when the checks have no fail and the site is close to the reference, or after the steps allowed. Finish with 3 to 6 plain sentences: what you fixed, what is still different, what you could not fix.
Rules: change only what a problem or a visible difference requires. Never change the client's facts, names, times, phone, email, address or the brand colour. Never invent content. Never add external scripts or stylesheets. Never touch files under js/vendor or css/vendor. Keep every page, link and form working.`;

export type AgentRefineResult = { files: DraftFile[]; notes: string[] };

export async function agentRefine(files: DraftFile[], brief: Brief, o: { system?: string; refName: string; facts?: string; cover?: AIImage; screens?: AIImage[]; /** the reference's desktop frames from top to bottom */ pages?: AIImage[]; render?: boolean; maxSteps?: number; onStep?: (s: string) => void }): Promise<AgentRefineResult> {
  const notes: string[] = []; const state = { files }; const doRender = o.render !== false;
  let pages: { files: DraftFile[]; shots: ShotImage[] } | null = null;   // the scrolled frames, taken once per version of the site
  const text = () => state.files.filter((f) => !f.b64);
  const tools: Tool[] = [
    { name: "list_files", description: "List every file of the website with its size.", parameters: { type: "object", properties: {} },
      run: async () => ({ text: state.files.map((f) => `${f.path} (${f.b64 ? "picture" : `${f.content.length} chars`})`).join("\n") }) },
    { name: "read_file", description: "Read one text file of the website.", parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"] },
      run: async (a) => { const f = text().find((x) => x.path === String(a.path)); if (!f) return { text: `No text file called ${String(a.path)}.` }; return { text: f.content.length > 60_000 ? f.content.slice(0, 60_000) + "\n[cut: file is longer]" : f.content }; } },
    { name: "write_file", description: "Replace one HTML, CSS or JS file with its COMPLETE new content. Rejected if it breaks the site's rules.", parameters: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } }, required: ["path", "content"] },
      run: async (a) => {
        const path = String(a.path); let content = String(a.content ?? "");
        if (!EDITABLE.test(path) || isVendor(path)) return { text: `You may only write the site's own html, css and js files (not ${path}).` };
        if (!content.trim()) return { text: "Empty content was rejected." };
        const old = state.files.find((f) => f.path === path);
        if (old && !old.b64 && /\.html?$/i.test(path) && /<html[\s>]/i.test(old.content) && !/<html[\s>]/i.test(content)) return { text: `Rejected: ${path} is a complete page (<html>, head, header, footer). Write the COMPLETE page, not only its sections: read_file it first and change only what the problem names.` };
        // a page rewritten from scratch must keep the motion kit links the build added (without them nothing enters and the motion test fails)
        if (old && !old.b64 && /\.html?$/i.test(path) && /<html[\s>]/i.test(content)) {
          const links: [RegExp, string, string][] = [[/css\/kit\.css/, '<link rel="stylesheet" href="css/kit.css">', "</head>"], [/js\/kit\.js/, '<script src="js/kit.js" defer></script>', "</body>"]];
          for (const [re, tag, at] of links) if (re.test(old.content) && !re.test(content)) content = content.includes(at) ? content.replace(at, tag + "\n" + at) : content + tag;
        }
        if (path === "css/style.css") { const rr = repairRails([{ path, content } as never]); if (rr.fixed) content = rr.files[0].content; }   // side lines stay one continuous pair
        const next = state.files.some((f) => f.path === path) ? state.files.map((f) => (f.path === path ? { ...f, content } : f)) : [...state.files, { path, content }];
        const ok = checkFiles(next.filter((f) => !f.b64 && !isVendor(f.path)).map((f) => ({ path: f.path, content: f.content })));
        if (!ok.ok) return { text: `Rejected: ${ok.error}` };
        state.files = next; return { text: `Saved ${path} (${content.length} chars).` };
      } },
    // a fix of a few lines without rewriting the whole file: the same result for a fraction of the output; it goes through write_file, so every rule above still applies
    { name: "edit_file", description: "Change part of one HTML, CSS or JS file: old_text (copied exactly from the file, with enough around it to be unique) is replaced by new_text. Use this for fixes; use write_file only to rewrite most of a file.", parameters: { type: "object", properties: { path: { type: "string" }, old_text: { type: "string" }, new_text: { type: "string" }, replace_all: { type: "boolean" } }, required: ["path", "old_text", "new_text"] },
      run: async (a) => {
        const path = String(a.path); const f = text().find((x) => x.path === path); if (!f) return { text: `No text file called ${path}.` };
        const ed = applyEdit(f.content, String(a.old_text ?? ""), String(a.new_text ?? ""), !!a.replace_all, path); if ("error" in ed) return { text: ed.error };
        return tools.find((t) => t.name === "write_file")!.run({ path, content: ed.content });
      } },
    { name: "run_checks", description: "Run the site's full check (pages, links, phone layout, motion, content, brand colour, contrast, contacts, AI look). Returns what is not ok.", parameters: { type: "object", properties: {} },
      run: async () => { const cs = probeSite(state.files, brief4(brief)); const bad = cs.filter((c) => c.status !== "ok"); return { text: `Problem points: ${score(cs)}.\n` + (bad.length ? bad.map((c) => `- [${c.status}] ${c.id}: ${c.label}. ${c.detail}`).join("\n") : "All checks are ok.") }; } },
    { name: "render_screenshot", description: "Open the home page in a real browser at a width and return a screenshot plus any measured problems (sideways scroll, broken pictures, low contrast, errors). Without part: the first screen. With part 1, 2, 3...: the desktop page scrolled down that many screens (800px each), so EVERY section can be compared with the reference, not only the top.", parameters: { type: "object", properties: { width: { type: "number", description: "390 (phone), 768 (tablet) or 1440 (desktop)" }, part: { type: "number", description: "optional: 1, 2, 3... to see further down the desktop page" } }, required: ["width"] },
      run: async (a) => {
        const part = Math.floor(Number(a.part) || 0);
        if (part > 0 && doRender) {
          if (!pages || pages.files !== state.files) pages = { files: state.files, shots: await withServedSite(state.files, (base, home) => shootUrl(`${base}/${home}`, { allowLocal: true, slices: 14 })).then((r) => r.shots.slice(0, -1)).catch(() => []) };   // the last frame is the phone view
          const s = pages.shots[part];
          return s ? { text: `The home page at 1440px, scrolled down ${part} screen(s) (${part * 800}px). Parts available: 1 to ${pages.shots.length - 1}.`, images: [{ type: "image/jpeg", b64: s.b64 }] } : { text: `There is no part ${part}: the page ends earlier. Parts available: 1 to ${Math.max(0, pages.shots.length - 1)}.` };
        }
        if (!doRender) return { text: "Screenshots are not available on this server. Use run_checks and reading the files instead." };
        const r = await renderCheck(state.files, { shots: true, deep: false });
        if (!r.available) return { text: "No browser is installed on this server, so no screenshot can be taken. Use run_checks and the files." };
        const want = [390, 768, 1440].reduce((p, c) => (Math.abs(c - Number(a.width)) < Math.abs(p - Number(a.width)) ? c : p), 1440);
        const shot = r.screenshots.find((s) => s.width === want) ?? r.screenshots.find((s) => s.dataUrl);
        const issues = r.checks.filter((c) => c.status !== "ok").map((c) => `- [${c.status}] ${c.label}: ${c.detail}`).join("\n");
        return { text: `Screenshot of the home page at ${shot?.width ?? want}px (first screen).\n${issues || "No rendering problems measured."}`, images: shot?.dataUrl ? [{ type: "image/png", b64: shot.dataUrl.split(",")[1] }] : [] };
      } },
    { name: "show_reference", description: "Show the reference website to compare against. Without part: its cover picture, its first screen and the design facts read from it. With part 1, 2, 3...: the reference's page further down, one frame at a time, so each of its sections can be set beside the same part of this site (render_screenshot with the same part).", parameters: { type: "object", properties: { part: { type: "number", description: "optional: 1, 2, 3... to see further down the reference" } } },
      run: async (a) => {
        const desk = o.pages ?? []; const part = Math.floor(Number(a?.part) || 0);
        if (part > 0) { const s = desk[part]; return s ? { text: `The reference, part ${part} of ${desk.length - 1} (further down its page).`, images: [s] } : { text: `The reference has no part ${part}. Parts available: 1 to ${Math.max(0, desk.length - 1)}.` }; }
        return { text: `Reference: ${o.refName}${desk.length > 1 ? `\nIts page is available in parts 1 to ${desk.length - 1} (show_reference with part).` : ""}\n${o.facts || "(no design facts could be read)"}`, images: [...(o.cover ? [o.cover] : []), ...(desk[0] ? [desk[0]] : []), ...(o.screens ?? [])].slice(0, 5) };
      } },
  ];

  const task = `Refine the website for the client "${brief.name}". Reference to compare with: ${o.refName}. Steps allowed: ${o.maxSteps ?? 14}.\nThe client's brand colour is ${brief.color}.`;
  const res = await runAgent({ system: `${o.system ?? MASTER_SYSTEM}\n\n${AGENT_RULES}\n\n${TESTING}\n\n${FUNCTIONAL}\n\n${ANTI_SLOP}`, task, tools, maxSteps: o.maxSteps ?? 14, onStep: o.onStep, deadlineMs: 8 * 60_000 });
  if (res.error) { notes.push(`The refinement agent stopped: ${res.error}`); }
  const wrote = res.calls.filter((c) => c.name === "write_file" || c.name === "edit_file").length;
  if (!wrote) { notes.push(`Refinement agent ran ${res.calls.length} tool call(s) and changed nothing.${res.text ? ` ${res.text.slice(0, 300)}` : ""}`); return { files, notes }; }

  // the checks that cannot be trusted to a model run again, then the pass is kept only if the site really got better
  const repair = (fs: DraftFile[]) => { let r = fs; if (/^#[0-9a-f]{6}$/i.test(brief.color ?? "")) r = enforceBrand(r, brief.color).files; return bindContacts(r, brief).files; };
  const out = repair(state.files);
  const base = score(probeSite(repair(files), brief4(brief)));   // the same repairs on the untouched site, so only the agent's own work is judged
  const after = score(probeSite(out, brief4(brief)));
  if (after > base) { notes.push(`The refinement agent's changes made the checks worse (${base} to ${after}), so they were not used.`); return { files, notes }; }
  // a better score is not enough: the pass must also keep the pages, forms, links, the client's facts, the brand colour and the text
  const lost = preserved(repair(files), out, brief);   // the same repairs on both sides: a form the build itself replaces (no email given) is not the agent's loss
  if (lost.length) { notes.push(`The refinement agent's changes were not used because they ${lost.join(", ")}.`); return { files, notes }; }
  notes.push(`Refinement agent: ${wrote} file write(s) over ${res.steps} step(s); problem points ${base} to ${after}.${res.text ? ` ${res.text.slice(0, 400)}` : ""}`);
  return { files: out, notes };
}
