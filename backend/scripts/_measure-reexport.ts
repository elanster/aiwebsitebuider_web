/* TEMPORARY: rebuild an export's JSON from the saved captures (new generator rules) and keep the client's words, pictures and colours from its site.json. No AI. */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "fs";
import { dirname, join } from "path";
import { buildSite } from "../src/lib/measured/ir";
import { exportSite } from "../src/lib/measured/exportsite";
const [capFile, clientDir] = process.argv.slice(2);
const cap = JSON.parse(readFileSync(capFile, "utf8")); const rd = (l: string) => JSON.parse(readFileSync(capFile.replace(/\.json$/, `-${l}.json`), "utf8"));
const site = buildSite(cap, { name: "Spotless Kochi", responsive: { tablet: rd("tablet"), phone: rd("phone") } });
const old = JSON.parse(readFileSync(join(clientDir, "site.json"), "utf8"));
for (const [k, c] of Object.entries<any>(old.content)) if (site.content[k] && c.text !== undefined) site.content[k].text = c.text;
for (const [k, a] of Object.entries<any>(old.assets)) if (site.assets[k] && a.src) { site.assets[k].src = a.src; site.assets[k].alt = a.alt; }
site.tokens.client = { primary: "#e11d48", action: "#e11d48" };
site.report = old.report;
const images = readdirSync(join(clientDir, "assets/images")).filter((f) => f.endsWith(".webp")).map((f) => ({ path: `assets/images/${f}`, b64: readFileSync(join(clientDir, "assets/images", f)).toString("base64") }));
const ex = exportSite(site, { images, brand: "Spotless Kochi" });
for (const f of ex.files) { mkdirSync(dirname(join(clientDir, f.path)), { recursive: true }); writeFileSync(join(clientDir, f.path), f.b64 ? Buffer.from(f.content, "base64") : f.content); }
console.log("action", site.tokens.colors.action, "->", site.tokens.client.action, "files", ex.files.length);
