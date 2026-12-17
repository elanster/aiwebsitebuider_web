/* MEASURED REBUILD, step 3: score. The rebuild is captured the same way as the reference (capture.ts) and the two are compared with code, section by section:
   section heights, and every text and picture box matched in order (position, size, font size). The result is a number per section and for the page, so accuracy
   is measured, never guessed. A section under the target is the only thing sent on for a fix. */
import type { Capture, MNode } from "./capture";
import { topSections } from "./ir";

type Leaf = { kind: string; x: number; y: number; w: number; h: number; fs: number; text: string };
export type SectionScore = { section: number; refH: number; myH: number; boxes: number; matched: number; score: number };
export type PageScore = { score: number; heightRef: number; heightMine: number; sections: SectionScore[] };

const px = (v?: string) => (v ? parseFloat(v) || 0 : 0);
function sectionsOf(cap: Capture): MNode[] { return topSections(cap).filter((n) => n.s.position !== "fixed" || n.r[1] < 200); }
function leaves(n: MNode, out: Leaf[] = [], fs = 16): Leaf[] {
  const f = px(n.s.fontSize) || fs;
  if (n.runs || n.kind === "img" || n.kind === "video") { out.push({ kind: n.runs ? "text" : "pic", x: n.r[0], y: n.r[1], w: n.r[2], h: n.r[3], fs: f, text: (n.runs ?? []).map((r) => r.t).join("").trim() }); return out; }
  for (const k of n.c ?? []) leaves(k, out, f); return out;
}
const near = (a: number, b: number, tol: number) => Math.max(0, 1 - Math.abs(a - b) / tol);

export function scorePages(ref: Capture, mine: Capture): PageScore {
  const R = sectionsOf(ref), M = sectionsOf(mine); const out: SectionScore[] = [];
  for (let i = 0; i < R.length; i++) {
    const r = R[i], m = M[i]; if (!m) { out.push({ section: i + 1, refH: r.r[3], myH: 0, boxes: 0, matched: 0, score: 0 }); continue; }
    const lr = leaves(r), lm = leaves(m);
    // pair leaves of the same kind in reading order; position is measured relative to the section's top
    let total = 0, matched = 0; const used = new Set<number>();
    for (const a of lr) {
      let best = -1, bestV = 0;
      for (let j = 0; j < lm.length; j++) { if (used.has(j) || lm[j].kind !== a.kind) continue; const b = lm[j];
        const v = (near(a.x, b.x, 120) + near(a.y - r.r[1], b.y - m.r[1], 160) + near(a.w, b.w, Math.max(80, a.w * 0.5)) + near(a.h, b.h, Math.max(40, a.h * 0.6)) + (a.kind === "text" ? near(a.fs, b.fs, Math.max(4, a.fs * 0.3)) : 1)) / 5;
        if (v > bestV) { bestV = v; best = j; } }
      if (best >= 0) { used.add(best); total += bestV; matched++; }
    }
    const boxScore = lr.length ? total / lr.length : 1;
    const hScore = near(r.r[3], m.r[3], Math.max(120, r.r[3] * 0.35));
    out.push({ section: i + 1, refH: r.r[3], myH: m.r[3], boxes: lr.length, matched, score: Math.round((boxScore * 0.75 + hScore * 0.25) * 100) });
  }
  const weight = out.reduce((a, s) => a + s.refH, 0) || 1;
  return { score: Math.round(out.reduce((a, s) => a + s.score * s.refH, 0) / weight), heightRef: ref.pageHeight, heightMine: mine.pageHeight, sections: out };
}
