/* preview of the code-first flow: a reference blueprint -> blocks chosen by code -> words (a hand-written queue-style answer) -> page */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { planBlocks, wordsPrompt, readWords, blocksHtml, photoNeeds } from "../src/lib/blockwords";
import { BLOCKS_CSS } from "../src/lib/blocks";
import { designBrief } from "../src/lib/designbrief";
import { designTokens, CONTRACT_CSS, PANEL_CSS, LIFE_CSS } from "../src/lib/teamplan";
import { findStockPhotos } from "../src/lib/stockphotos";
const [fixture, out, wordsFile, kind, ...queries] = process.argv.slice(2);
(async () => {
  const bp = JSON.parse(readFileSync(`tests/fixtures/${fixture}-blueprint.json`, "utf8"));
  const blocks = planBlocks(bp.sections);
  const brief = readFileSync(wordsFile.replace(/\.json$/, ".brief.txt"), "utf8");
  writeFileSync(`${out}/_prompt.txt`, Object.values(wordsPrompt(blocks, brief)).join("\n\n----\n\n"));
  const words = readWords(readFileSync(wordsFile, "utf8"), blocks, { name: "Ironside Gym", services: ["Strength training", "Personal coaching", "Group classes"] });
  // photos: the free search, one pool per query, handed out in order
  const pool: string[] = []; mkdirSync(`${out}/images`, { recursive: true });
  for (const q of queries) for (const p of await findStockPhotos(q, 6, kind)) { const f = `images/p${pool.length}.${p.path.split(".").pop()}`; writeFileSync(`${out}/${f}`, Buffer.from(p.content, "base64")); pool.push(f); }
  let k = 0; const take = () => pool[k++ % Math.max(1, pool.length)];
  const html = blocksHtml(blocks, words, (b) => Array.from({ length: photoNeeds(b) }, () => ({ src: take(), alt: b.role || "Photo" })));
  const db = designBrief(undefined); const fam = (s: string) => s;
  db.fonts.heading = { family: fam(process.env.HEAD ?? "Oswald"), sizePx: bp.sections[0]?.heading?.size ?? 96, weight: "500", tracking: "0" };
  db.fonts.body = { family: process.env.BODY ?? "Roboto", sizePx: 16 };
  db.page.sections = bp.sections.length; db.page.darkSections = bp.sections.filter((s: { dark: boolean }) => s.dark).length;
  db.sections = bp.sections.map((s: { dark: boolean; ground: string; h: number }, i: number) => ({ index: i, kind: "section", ground: s.dark ? "dark" : "light", bg: s.ground, heightPx: s.h, cols: 1, images: 0, videos: 0, canvases: 0, svgs: 0, sticky: false }));
  const t = designTokens(db, process.env.BRAND ?? "#c8f169", [], 1240);
  writeFileSync(`${out}/index.html`, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Blocks preview</title>
<link rel="stylesheet" href="${t.fontsHref}"><style>${t.css}\n${CONTRACT_CSS}\n${PANEL_CSS}\n${LIFE_CSS}\n${BLOCKS_CSS}</style></head><body><main>
${html}
</main></body></html>`);
  console.log(blocks.map((b) => `${b.key} ${b.params.kind}${b.params.look ? " (measured cards)" : ""}`).join("\n"), "\nphotos", pool.length);
})();
