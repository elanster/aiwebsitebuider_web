import { readFileSync } from "fs"; import { topSections } from "../src/lib/measured/ir";
const c = JSON.parse(readFileSync(process.argv[2], "utf8")); const i = Number(process.argv[3] ?? 0); const max = Number(process.argv[4] ?? 6);
const w = (n: any, d: number) => { if (d > max) return; console.log(" ".repeat(d) + n.tag, n.kind, n.r.join(","), n.s.display ?? "", n.s.flexDirection ?? "", n.s.position ?? "", n.s.opacity ?? "", n.s.visibility ?? "", (n.runs?.map((r: any) => r.t).join("") ?? "").slice(0, 25)); for (const k of n.c ?? []) w(k, d + 1); };
w(topSections(c)[i], 0); if (process.argv[5]) { const p = (n: any, d: number) => { if (d > 3) return; console.log(d, n.tag, JSON.stringify(n.s)); for (const k of n.c ?? []) p(k, d + 1); }; p(topSections(c)[i], 0); }
