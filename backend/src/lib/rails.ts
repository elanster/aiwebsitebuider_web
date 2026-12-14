import type { DraftFile } from "@/db/schema";

/* CONTINUOUS SIDE LINES. A framed look (a thin line on the left and right edge of the content column, running the whole page) breaks when the lines are drawn as
   a border on each section's inner box: every section's padding leaves a gap, and the lines start halfway down the hero and stop at the footer. This repair, by
   code, moves such a border off the wrapper (.wrap / .container) and draws it ONCE on the page: a full-height line pair centred on the page with the same width,
   colour and style, on top of every section, the header and the footer. No AI, safe to run twice. */

const MARK = "/* rails:continuous */";
const RULE = /(^|\})\s*((?:[^{}]*,\s*)?(?:\.wrap|\.container|\.wrapper)(?:\s*,[^{}]*)?)\s*\{([^{}]*)\}/g;

export function repairRails(files: DraftFile[]): { files: DraftFile[]; fixed: boolean } {
  const i = files.findIndex((f) => !f.b64 && f.path === "css/style.css");
  if (i < 0 || files[i].content.includes(MARK)) return { files, fixed: false };
  let css = files[i].content; let border = ""; let max = "";
  css = css.replace(RULE, (whole, pre: string, sel: string, body: string) => {
    const m = body.match(/(?:^|;)\s*border-inline\s*:\s*([^;}]+)/i); if (!m) return whole;
    if (!/^\s*(?:\.wrap|\.container|\.wrapper)\s*$/.test(sel)) return whole;   // only the plain wrapper rule
    border = m[1].trim(); const mw = body.match(/max-width\s*:\s*([^;}]+)/i); if (mw) max = mw[1].trim();
    return `${pre}${sel}{${body.replace(/(^|;)\s*border-inline\s*:\s*[^;}]+;?/i, "$1")}}`;
  });
  if (!border) return { files, fixed: false };
  css += `\n${MARK}\nbody{position:relative}\nbody::before{content:"";position:absolute;top:0;bottom:0;left:50%;width:min(${max || "1312px"},100%);transform:translateX(-50%);border-inline:${border};pointer-events:none;z-index:60}\n@media (max-width:700px){body::before{display:none}}\n`;
  const out = files.slice(); out[i] = { ...files[i], content: css };
  return { files: out, fixed: true };
}

/* SIDE LINES THE REFERENCE HAS AND THE BUILD LEFT OUT. When the reference was measured with a line on the left and right edge of its content column (the frame facts
   say "vertical rails ... (Lpx and Rpx on a 1440px screen ...)") and the built style sheet draws none, the pair is drawn by code at the same distance from the edges,
   as one continuous line pair for the whole page, in a soft neutral tint that reads on light and dark sections. No AI; nothing happens when the build already has them. */
export function addMissingRails(files: DraftFile[], facts: string | undefined): { files: DraftFile[]; added: boolean } {
  const m = (facts ?? "").match(/vertical rails: the content column has a (\d+)px line on its left and right edge \((\d+)px and (\d+)px on a 1440px screen/);
  if (!m) return { files, added: false };
  // 14 Dec: the team build has no css/style.css (tokens.css, base.css, one file per component), so the lines were never drawn there. Use the main sheet either build has.
  const i = ["css/style.css", "css/base.css"].map((p) => files.findIndex((f) => !f.b64 && f.path === p)).find((x) => x >= 0) ?? -1;
  if (i < 0) return { files, added: false };
  const sheets = files.filter((f) => !f.b64 && /\.css$/.test(f.path)).map((f) => f.content).join("\n");
  if (sheets.includes(MARK)) return { files, added: false };   // already drawn once for the whole page
  const own = /body::(before|after)[^{]*\{[^}]*(border-inline|width:\s*1px)/i.test(sheets);   // an agent drew the outer pair itself (on body::before / ::after)
  if (own && !/inner columns: rails/.test(facts ?? "")) return { files, added: false };
  const w = Math.min(4, Math.max(1, Number(m[1]))), left = Number(m[2]), right = Number(m[3]);
  const span = Math.max(600, Math.min(1440, right - left));
  const inner = (/inner columns: rails ([\d.,]+)/.exec(facts ?? "")?.[1] ?? "").split(",").map(Number).filter((v) => v > 0.05 && v < 0.95).slice(0, 6);
  // one soft grey that reads on light and dark grounds alike (the reference uses a light line on light sections and a dark one on dark sections)
  const line = "rgba(128,128,128,.22)";
  const cols = inner.map((v) => `linear-gradient(${line},${line}) ${(v * 100).toFixed(2)}% 0/${w}px 100% no-repeat`).join(",");
  // 14 Dec: drawn on html::after, a spot no agent uses (an agent's own body::before lines mixed with these and tinted the whole column grey), and on OUR content
  // column (the .wrap minus its side padding), so it sits on the agents' lines when they drew some and the columns line up with our cards
  const col = `min(calc(var(--wrap, ${span}px) - 2 * var(--gutter, 0px)), calc(100% - 2 * var(--gutter, 16px)))`;
  const add = `\n${MARK}\nhtml{position:relative}\nhtml::after{content:"";position:absolute;top:0;bottom:0;left:50%;width:${col};transform:translateX(-50%);${own ? "" : `border-inline:${w}px solid ${line};`}${cols ? `background:${cols};` : ""}pointer-events:none;z-index:60}\n@media (max-width:700px){html::after{background:none}}\n@media (max-width:480px){html::after{display:none}}\n`;
  // the agents' own partial lines on the wrapper (gaps at every section's padding) give way to the continuous pair
  const out = files.map((f) => (!f.b64 && /\.css$/.test(f.path) ? { ...f, content: f.content.replace(/(\.wrap\s*\{[^}]*?)border-inline\s*:[^;}]+;?/gi, "$1") } : f));
  out[i] = { ...out[i], content: out[i].content + add };
  return { files: out, added: true };
}

/** Whether code drew the page's side lines (14 Dec: our page scan only sees real elements, not the html::after layer, so it kept telling the header agent to
 *  draw the lines itself; its own pair then mixed with ours into a grey film over the content). */
export function railsDrawnByCode(files: DraftFile[]): boolean {
  return files.some((f) => !f.b64 && /\.css$/.test(f.path) && f.content.includes(MARK));
}
