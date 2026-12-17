/* TEMPORARY: the leaves of one section, reference vs rebuild (text, box), the worst first */
import { readFileSync } from "fs"; import { topSections } from "../src/lib/measured/ir";
const [refF, mineF, idx] = process.argv.slice(2); const i = Number(idx);
const R = JSON.parse(readFileSync(refF, "utf8")), M = JSON.parse(readFileSync(mineF, "utf8"));
const secs = (c: any) => topSections(c).filter((n: any) => n.s.position !== "fixed" || n.r[1] < 200);
const leaves = (n: any, out: any[] = []) => { if (n.runs || n.kind === "img" || n.kind === "video") { out.push({ k: n.runs ? "t" : "p", r: n.r, t: (n.runs ?? []).map((x: any) => x.t).join("").trim().slice(0, 30) }); return out; } for (const k of n.c ?? []) leaves(k, out); return out; };
const r = secs(R)[i], m = secs(M)[i]; console.log("ref", r.r.join(","), "mine", m.r.join(","));
const lr = leaves(r), lm = leaves(m); console.log("leaves ref", lr.length, "mine", lm.length);
const byT = new Map<string, any[]>(); for (const x of lm) byT.set(x.k + x.t, [...(byT.get(x.k + x.t) ?? []), x]);
for (const a of lr.slice(0, 40)) { const b = (byT.get(a.k + a.t) ?? []).shift(); console.log(a.k, JSON.stringify(a.t).padEnd(34), "ref", [a.r[0], a.r[1] - r.r[1], a.r[2], a.r[3]].join(","), "| mine", b ? [b.r[0], b.r[1] - m.r[1], b.r[2], b.r[3]].join(",") : "MISSING"); }
const extra = lm.filter((x) => !lr.some((a) => a.k + a.t === x.k + x.t)).slice(0, 10); console.log("only in mine:", extra.map((x) => x.t || x.k).join(" | "));
