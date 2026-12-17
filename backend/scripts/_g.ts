import { readFileSync, readdirSync, statSync } from "fs"; import { join } from "path";
import { qualityGate, gateReport } from "../src/lib/measured/qualitygate";
const D = process.argv[2]; const files: { path: string; content?: string; b64?: string }[] = [];
const walk = (d: string) => { for (const f of readdirSync(join(D, d))) { const p = d ? `${d}/${f}` : f; if (statSync(join(D, p)).isDirectory()) walk(p); else files.push(/\.(html|css|js)$/.test(f) ? { path: p, content: readFileSync(join(D, p), "utf8") } : { path: p, b64: readFileSync(join(D, p)).toString("base64") }); } };
walk("");
qualityGate(files as never, { clientName: "Brightside Dental", templateWords: ["dentelle", "framer", "webflow"], facts: "", log: () => {} }).then((g) => console.log(gateReport(g).join("\n")));
