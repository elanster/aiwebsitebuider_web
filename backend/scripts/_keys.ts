import { readFileSync } from "fs"; import { topSections } from "../src/lib/measured/ir";
const [a, b] = process.argv.slice(2); const keys = (f: string) => { const c = JSON.parse(readFileSync(f, "utf8")); const out: string[] = []; const seen = new Map<string, number>(); let img = 0, svg = 0;
  const w = (n: any) => { if (n.runs) { const t = n.runs.map((r: any) => r.t).join("").replace(/\s+/g, " ").trim().slice(0, 60).toLowerCase(); const i = (seen.get(t) ?? 0) + 1; seen.set(t, i); out.push(`t:${t}#${i}`); } else if (n.kind === "img" || n.kind === "video") out.push(`i:${++img}`); else if (n.kind === "svg") out.push(`v:${++svg}`); (n.c ?? []).forEach(w); };
  topSections(c).forEach(w); return out; };
const ka = keys(a), kb = new Set(keys(b)); const miss = ka.filter((k) => !kb.has(k)); console.log("desktop keys", ka.length, "missing at other width", miss.length); console.log(miss.slice(0, 40).join("\n"));
const kbA = keys(b); console.log("svg count desktop", ka.filter(k=>k.startsWith("v:")).length, "other", kbA.filter(k=>k.startsWith("v:")).length, "img", ka.filter(k=>k.startsWith("i:")).length, kbA.filter(k=>k.startsWith("i:")).length);
