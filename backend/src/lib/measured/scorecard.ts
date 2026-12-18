/* SCORECARD (16 Dec 2026, plan 2026-12-16-100-percent-flow.md, step 1). Reads the notes the flow's own checks wrote and prints 7 pass/fail lines at the
   top of the build. A build is FINISHED only when every line passes; otherwise it is marked NOT FINISHED with the list. A line that was not measured
   is "not measured", never a pass. */
export type ScoreLine = { key: string; name: string; pass: boolean | null; detail: string };
export type Scorecard = { finished: boolean; passed: number; total: number; lines: ScoreLine[] };

const find = (notes: string[], re: RegExp) => notes.find((n) => re.test(n));

export function scorecard(notes: string[]): Scorecard {
  const L: ScoreLine[] = [];
  // 1 look
  { const n = find(notes, /^LOOK CHECK/); L.push({ key: "look", name: "Look, every page block next to the reference",
      pass: !n ? null : /every block looks like the reference/.test(n) && !/STILL DIFFERENT/.test(n) && !/could not|no browser|no page blocks/i.test(n), detail: n ? n.slice(0, 160) : "not measured" }); }
  // 2 motion
  { const n = find(notes, /^MOTION CHECK/); L.push({ key: "motion", name: "Motion kept (entrances, scroll, sticky, loops)",
      pass: !n ? null : /every motion of the reference is kept/.test(n) ? true : /NOT DONE|not done/.test(n) ? null : false, detail: n ? n.slice(0, 160) : "not measured" }); }
  // 3 clicks: every CLICK TEST line "a/b respond" with a === b, and no dead ones listed
  { const rows = notes.filter((n) => /^CLICK TEST /.test(n)); const bad = rows.filter((n) => { const m = /: (\d+)\/(\d+) respond/.exec(n); return !m || +m[1] < +m[2]; }); const dead = notes.filter((n) => /^\s+no response:/.test(n)).length;
    // 17 Dec: a part that does nothing on the REFERENCE either is not a gap: when the reference check ran, the line passes if every part of the page responds at least as often as on the reference
    const refN = find(notes, /^REFERENCE CHECK \(desktop home page\)/); const behind = notes.filter((n) => /^\s+part (\d+|all) of the page: \d+ respond on the reference, \d+ on the copy/.test(n)); const brokenLinks = notes.some((n) => /broken link|link goes nowhere|JS error/i.test(n) && /^CLICK TEST|^\s+(broken|error)/i.test(n));
    const vsRef = refN && /reference \d+\/\d+ respond/.test(refN) ? !behind.length && !brokenLinks : null;
    L.push({ key: "clicks", name: "Clicks: every part the reference responds on responds on the copy", pass: !rows.length ? null : vsRef !== null ? vsRef : !bad.length && !dead, detail: !rows.length ? "not measured" : vsRef !== null ? (behind.length ? `${behind.length} parts of the page respond less than on the reference` : `every part responds at least as often as on the reference (${dead} parts do nothing on the reference either)`) : `${rows.length - bad.length}/${rows.length} page widths fully respond, ${dead} parts with no response (reference not compared)` }); }
  // 4 assets: icons, vectors, files
  { const gate = find(notes, /^QUALITY GATE/); const icons = notes.some((n) => /icon missing/.test(n)); const miss = notes.some((n) => /missing file|broken image/i.test(n));
    L.push({ key: "assets", name: "Assets: icons, vectors, backgrounds, files all present", pass: !gate ? null : !icons && !miss, detail: !gate ? "not measured" : icons ? "icons point at shapes that are not on the page" : miss ? "a file is missing" : "no missing icon or file" }); }
  // 5 content: no template words, no leftovers
  { const gate = find(notes, /^QUALITY GATE/); const left = notes.some((n) => /template left \(\d+\)|repeated text|PHOTO STILL NEEDED/.test(n));
    L.push({ key: "content", name: "Content: no template words, every text fits the product", pass: !gate ? null : !left, detail: !gate ? "not measured" : left ? "template words, repeated text or an unfilled photo remain" : "no template words found" }); }
  // 6 people
  { const orig = find(notes, /^ORIGINAL PICTURES/); if (orig) L.push({ key: "people", name: "People: the template's own pictures kept (owner's choice)", pass: true, detail: orig.slice(0, 160) }); else { const n = find(notes, /^PEOPLE CHECK/); const stay = notes.some((x) => /people photo.*(stay|kept)|person.*kept/i.test(x));
    L.push({ key: "people", name: "People: no photo of a person anywhere", pass: !n ? null : !stay, detail: n ? n.slice(0, 160) : "not measured" }); } }
  // 7 technical: the gate itself
  { const g = find(notes, /^QUALITY GATE/);
    L.push({ key: "technical", name: "Technical: pages open, no errors, no hidden text, SEO tags", pass: !g ? null : /^QUALITY GATE: PASSED/.test(g), detail: g ? g.slice(0, 120) : "not measured" }); }
  const passed = L.filter((x) => x.pass === true).length;
  return { finished: L.every((x) => x.pass === true), passed, total: L.length, lines: L };
}

/** The lines for the top of a build's notes. */
export function scorecardLines(s: Scorecard): string[] {
  const head = s.finished ? `SCORECARD: FINISHED, ${s.passed}/${s.total} lines pass.` : `SCORECARD: NOT FINISHED, ${s.passed}/${s.total} lines pass. Do not hand this site over yet.`;
  return [head, ...s.lines.map((x) => `   ${x.pass === true ? "PASS" : x.pass === false ? "FAIL" : "NOT MEASURED"}  ${x.name}${x.pass === true ? "" : ` | ${x.detail}`}`)];
}
