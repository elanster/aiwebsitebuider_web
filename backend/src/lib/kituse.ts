import { defaultKitIds, kitLinks, kitSkills, MAX_KIT_CHARS } from "./designkits";
import { loadSkills, skillsRubric, type Skill } from "./skillsource";
import { findVariant, SECTION_LIBRARY } from "./sections";
import { KIT_RULEBOOK, KIT_RULEBOOK_RULES, KIT_RULEBOOK_SOURCES } from "./kitbook.generated";

/* Connects the parts that used to sit apart from the builds:
   - kitRubric: the design kits (GitHub rules and the studio standards) as text for a build's system prompt (before, only the /ai wizard read them);
   - layoutMenu / layoutsFor: the ready section layouts (the same tested designs as the editor's "Add to the page") offered to the planner by id, and handed to the page
     writer as a starting structure, so a page is composed from tested components instead of every section being written from nothing. */

/* THE MERGED RULEBOOK. Every build used to read ~25 kits from GitHub and send each, cut to an equal share, with every AI request (~38k tokens, most of
   each kit cut off). kitbook.generated.ts is all of them merged once (scripts/kits-rulebook.ts): every rule kept and checked, repeats said once,
   ~29.5k tokens, no GitHub read during a build. KITS_MODE=raw goes back to reading the kits (to compare the two on the same build). */
export const rulebookOn = () => process.env.KITS_MODE !== "raw" && KIT_RULEBOOK.length > 0;
export function rulebookText(): string {
  const std = kitSkills(defaultKitIds()).map((s) => `===== ${s.name} =====\n${s.text}`).join("\n\n");
  return `DESIGN RULEBOOK (the studio's standards, then ${KIT_RULEBOOK_RULES} rules merged from ${KIT_RULEBOOK_SOURCES} public design kits). Use it as guidance for how the site looks, reads and moves. `
    + `When the client chose a reference design, its measured layout, colours and motion win over a style rule here, never over accessibility, honesty or layout-bug rules.\n\n${std}\n\n${KIT_RULEBOOK}`;
}
export const rulebookNote = () => `Design rules used: the studio's standards and the merged rulebook (${KIT_RULEBOOK_RULES} rules from ${KIT_RULEBOOK_SOURCES} design kits).`;

/** The chosen kits (the defaults when none are named) as one rubric. Never throws: when GitHub cannot be reached the built-in standards still apply. */
export async function kitRubric(ids: string[] = defaultKitIds()): Promise<{ text: string; note: string }> {
  // the full default set is the merged rulebook (same rules, read once, much shorter); a hand-picked set still reads its kits
  if (rulebookOn() && ids.length === defaultKitIds().length && ids.every((id) => defaultKitIds().includes(id))) return { text: rulebookText(), note: rulebookNote() };
  const read = await readKits(ids);
  const all = [...kitSkills(ids), ...read.skills];
  // a kit GitHub did not answer for, or one that was shortened, is said, not hidden (the shortened ones in one line)
  const cut = read.notes.filter((n) => /shortened to its first/.test(n)).map((n) => n.split(":")[0]);
  const other = read.notes.filter((n) => !/shortened to its first|^Skills read for the final review/.test(n));
  const problems = [...other, ...(cut.length ? [`${cut.length} kit(s) were shortened a little so every chosen kit fits: ${cut.join(", ")}.`] : [])].map((n) => " " + n).join("");
  return all.length ? { text: skillsRubric(all), note: `Design kits used: ${all.map((k) => k.name).join(", ")}.${problems}` } : { text: "", note: problems.trim() };
}

/** Reads the chosen GitHub kits, every one of them: each gets an equal share of the budget (MAX_KIT_CHARS), so choosing all kits shortens them
    instead of silently leaving the last ones out. Never throws. */
export async function readKits(ids: string[]): Promise<{ skills: Skill[]; notes: string[] }> {
  const links = kitLinks(ids); if (!links.length) return { skills: [], notes: [] };
  const share = Math.floor(MAX_KIT_CHARS / Math.max(1, links.length + kitSkills(ids).length));
  return loadSkills(links.join("\n"), { maxLinks: links.length, maxSkills: links.length, maxTotal: MAX_KIT_CHARS, maxEach: share }).catch(() => ({ skills: [], notes: ["The GitHub design kits could not be read right now; the built-in standards were used."] }));
}

/** The section layouts the planner may name (the header and footer are written with the shared design, so they are not offered here). */
export const layoutMenu = (): string =>
  SECTION_LIBRARY.filter((t) => t.key !== "navbar" && t.key !== "footer").map((t) => `- ${t.key}: ${t.variants.map((v) => `${v.id} (${v.name})`).join("; ")}`).join("\n");

const TOKEN = /\[\s*([a-z]+)\s*:\s*([a-z]x?\d+[dt]?)\s*\]/gi;   // h3, and the showcase (hx2) and brand-tone (h1d, w2t) designs

/** The layout ids a page's section lines name, as "[type:id]". Unknown ids are ignored. */
export function layoutIds(sections: string[]): { type: string; id: string }[] {
  const out: { type: string; id: string }[] = [];
  for (const s of sections) for (const m of s.matchAll(TOKEN)) { const type = m[1].toLowerCase(), id = m[2].toLowerCase(); if (findVariant(type, id) && !out.some((o) => o.type === type && o.id === id)) out.push({ type, id }); }
  return out;
}

/** The markup of the layouts a page names, as a starting structure for the page writer. Empty when the page names none. */
export function layoutsFor(sections: string[]): string {
  const ids = layoutIds(sections).slice(0, 6); if (!ids.length) return "";
  return `READY LAYOUTS FOR THIS PAGE (tested and accessible section designs chosen by the plan). Start each named section from its markup: keep its structure, its landmarks and its states, but use THIS site's own classes and custom properties instead of the inline styles, and replace every placeholder with the client's real content:\n` +
    ids.map(({ type, id }) => { const v = findVariant(type, id)!; return `[${type}:${id}] ${v.name}\n${v.html.replace(/\s+/g, " ").trim()}`; }).join("\n\n");
}

/** The text that tells the planner about the layouts and how to name one. */
export const layoutPlanText = (): string =>
  `READY LAYOUTS (tested, accessible section designs). When a section fits one, write its id first on the section line, like "[hero:h3] hero: ...", and the page writer will start from that markup. Choose what fits the reference and the content; use different layouts for neighbouring sections:\n${layoutMenu()}`;
