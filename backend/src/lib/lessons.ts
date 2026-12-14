import { readFileSync, writeFileSync, mkdirSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";

/* THE BUILDER LEARNS BETWEEN BUILDS (11 Dec). Every visual side-by-side check (visualcheck.ts) names what still looked different from the reference and a
   reusable rule for it. Each rule is kept here as a LESSON with how often it was seen and how often the repair that followed it was kept (it helped).
   Nothing is learned blindly: a lesson reaches the agents only after a person approves it (scripts/lessons.ts approve <id>); until then it is a candidate
   that the listing marks "ready to approve" once it was seen in 2 or more builds and helped at least once. Rules only, never a reference's words or files. */

export type Lesson = { id: string; kind: string; slot: string; rule: string; seen: number; helped: number; approved: boolean; rejected?: boolean; refs: string[]; first: string; last: string };
type Store = { lessons: Lesson[] };

export const LESSONS_FILE = join(process.cwd(), "data", "lessons.json");
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3));
/** two rules are the same lesson when most of their words are shared (cheap, no AI) */
export function sameRule(a: string, b: string): boolean {
  const A = words(a), B = words(b); if (!A.size || !B.size) return false;
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / Math.min(A.size, B.size) >= 0.6;
}

export function readLessons(file = LESSONS_FILE): Lesson[] {
  try { const s = JSON.parse(readFileSync(file, "utf8")) as Store; return Array.isArray(s.lessons) ? s.lessons : []; } catch { return []; }
}
function save(ls: Lesson[], file: string) { mkdirSync(dirname(file), { recursive: true }); const tmp = `${file}.tmp`; writeFileSync(tmp, JSON.stringify({ lessons: ls }, null, 1)); renameSync(tmp, file); }

/** Adds what one build's visual check found: a known rule is counted again, a new one becomes a candidate. `helped` = the repair of that slot was kept. */
export function recordLessons(found: { kind: string; slot: string; rule: string; helped: boolean }[], ref: string, o: { file?: string; now?: string } = {}): { added: number; seenAgain: number } {
  const file = o.file ?? LESSONS_FILE; const now = o.now ?? new Date().toISOString().slice(0, 10); const ls = readLessons(file);
  let added = 0, seenAgain = 0; const host = (() => { try { return new URL(ref).host; } catch { return ref.slice(0, 60); } })();
  for (const f of found) {
    if (!f.rule || f.rule.length < 20) continue;
    const hit = ls.find((l) => l.kind === f.kind && l.slot === f.slot && sameRule(l.rule, f.rule));
    if (hit) { if (!hit.refs.includes(host) || hit.last !== now) hit.seen++; if (f.helped) hit.helped++; if (!hit.refs.includes(host)) hit.refs.push(host); hit.last = now; seenAgain++; continue; }
    ls.push({ id: `L${(ls.length + 1).toString().padStart(3, "0")}`, kind: f.kind, slot: f.slot, rule: f.rule, seen: 1, helped: f.helped ? 1 : 0, approved: false, refs: [host], first: now, last: now }); added++;
  }
  save(ls, file); return { added, seenAgain };
}

export const readyToApprove = (l: Lesson) => !l.approved && !l.rejected && l.seen >= 2 && l.helped >= 1;

export function setLesson(id: string, approved: boolean, file = LESSONS_FILE): boolean {
  const ls = readLessons(file); const l = ls.find((x) => x.id === id); if (!l) return false;
  l.approved = approved; l.rejected = !approved; save(ls, file); return true;
}

/** The approved rules for this kind of site, as text for the agents: per slot kind, so a hero rule reaches the banner agent and a card rule the components. */
export function lessonsText(kind: string, slots: string[], file = LESSONS_FILE): string {
  const ls = readLessons(file).filter((l) => l.approved && !l.rejected && (l.kind === kind || l.kind === "*") && (l.slot === "*" || slots.includes(l.slot)));
  return ls.length ? `LEARNED RULES (approved after earlier builds; follow them unless the reference layout below clearly says otherwise):\n${ls.map((l) => `- [${l.slot}] ${l.rule}`).join("\n")}` : "";
}
