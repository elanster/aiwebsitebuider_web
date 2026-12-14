/* Prints the DesignBrief of a live reference (MULTI-AGENT-FLOW agent 0), measured in a real browser. No AI call, nothing spent.
   Usage: npx tsx scripts/design-brief.ts https://sola.framer.media/ [out.json] */
import { writeFile } from "node:fs/promises";
import { scanReference } from "../src/lib/refscan";
import { measureMotion } from "../src/lib/motiondiff";
import { designBrief } from "../src/lib/designbrief";

const url = process.argv[2]; const out = process.argv[3];
if (!url) { console.error("Give a reference URL (https)."); process.exit(1); }
(async () => {
const [scan, motion] = await Promise.all([scanReference(url, { maxShots: 2 }), measureMotion(url).catch(() => null)]);   // the two browser passes run side by side
if (!scan.available) { console.error("No browser (Chrome or Edge) on this machine."); process.exit(1); }
if (scan.blocked || scan.error) console.error(`Note: ${scan.error ?? "the page answered with a security check"}`);
const brief = designBrief(scan.scan, scan.facts, motion, { preloader: scan.preloader });
const text = JSON.stringify(brief, null, 2);
if (out) await writeFile(out, text); else console.log(text);
console.error(`${brief.sections.length} sections, banner ${brief.banner.type}, cards ${brief.cards ? `${brief.cards.radius}px ${brief.cards.shadow} hover: ${brief.cards.hover}` : "not found"}, vectors ${brief.vectors ? `${brief.vectors.icons} icons ${brief.vectors.iconStyle} ${brief.vectors.iconStrokePx}px, ${brief.vectors.art} drawings ${brief.vectors.artStyle}` : "none"}, motion ${brief.motion.amount}${brief.motion.entranceMs ? ` ${brief.motion.entranceMs} ms` : ""}.`);
})();
