import { readFileSync } from "fs"; import { buildSite } from "../src/lib/measured/ir";
const [d] = process.argv.slice(2); const rd = (x: string) => JSON.parse(readFileSync(d.replace(/\.json$/, x + ".json"), "utf8"));
const site = buildSite(rd(""), { name: "t", responsive: { tablet: rd("-tablet"), phone: rd("-phone") } });
let total = 0; const w = (n: any) => { total++; (n.c ?? []).forEach(w); }; site.sections.forEach((s) => w(s.root));
for (const k of Object.keys(site.responsive)) { const ns = Object.values<any>(site.responsive[k].nodes); console.log(k, "matched", ns.filter((x) => !x.hidden).length, "hidden", ns.filter((x) => x.hidden).length, "of", total); }
