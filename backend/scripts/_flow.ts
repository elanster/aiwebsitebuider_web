/* TEMPORARY runner for the clean flow (src/lib/measured/cleanflow.ts): url cacheName outDir [clientFile.json|-] [serveUrl]
   Caches the capture, demos, research and writer answers in the scratchpad folder; scores the copy (no client) at three widths. */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { dirname, join } from "path";
import { buildCleanSite, type FlowCache } from "../src/lib/measured/cleanflow";
import { captureReference } from "../src/lib/measured/capture";
import { scorePages } from "../src/lib/measured/score";
import { checkSite, checkReport } from "../src/lib/measured/sitecheck";
import { aiFix } from "../src/lib/measured/aifix";
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) { const m = line.match(/^(PEXELS_API_KEY|PIXABAY_API_KEY|UNSPLASH_ACCESS_KEY)=(.*)$/); if (m && m[2].trim() && !process.env[m[1]]) process.env[m[1]] = m[2].trim(); }
(async () => {
  const [url, name, outDir, clientFile, serveUrl] = process.argv.slice(2);
  const C = join(process.env.FLOW_CACHE ?? "C:/Users/hemal/AppData/Local/Temp/claude/s/125768412679/scratchpad", "flow-" + name); mkdirSync(C, { recursive: true });
  const rd = (f: string) => (existsSync(join(C, f)) ? JSON.parse(readFileSync(join(C, f), "utf8")) : undefined);
  const client = clientFile && clientFile !== "-" ? JSON.parse(readFileSync(clientFile, "utf8")) : null;
  const key = client ? client.name.replace(/\W+/g, "-").toLowerCase() : "";
  const cache: FlowCache = { cap: rd("cap.json"), demos: rd("demos.json"), clicks: rd("clicks.json"), answers: client ? rd(`answers-${key}.json`) : undefined, research: client ? rd(`research-${key}.json`) : undefined };
  const t0 = Date.now();
  const r = await buildCleanSite(url, client, cache, (m) => console.log(m));
  if (!cache.cap || (r.cap.motion && !cache.cap.motion)) writeFileSync(join(C, "cap.json"), JSON.stringify(r.cap));
  if (!cache.demos) writeFileSync(join(C, "demos.json"), JSON.stringify(r.demos));
  if (!cache.clicks) writeFileSync(join(C, "clicks.json"), JSON.stringify(r.clicks));
  if (client && r.answers) writeFileSync(join(C, `answers-${key}.json`), JSON.stringify(r.answers));
  if (client && r.research) writeFileSync(join(C, `research-${key}.json`), JSON.stringify(r.research));
  for (const f of r.files) { mkdirSync(dirname(join(outDir, f.path)), { recursive: true }); writeFileSync(join(outDir, f.path), f.b64 ? Buffer.from(f.b64, "base64") : f.content!); }
  console.log("done in", Math.round((Date.now() - t0) / 1000), "s |", r.notes.join(" | "));
  if (!serveUrl) return;
  // the flow's own test: every click, hover, link and demo tried in a browser at three widths
  const forbid = client ? ["Agentio", "Acme", "Northwind", "Zendesk", "Xero"].filter((w) => !client.name.includes(w)) : [];
  let chk = await checkSite(serveUrl, [1440, 900, 390], { forbid }); for (const l of checkReport(chk)) console.log(l); writeFileSync(join(C, `check-${key || "ref"}.json`), JSON.stringify(chk));
  // 10. AI FIX: the AI gets each failure with the code around it, sends exact edits, and the check runs again, round after round until all pass
  //     (at most 4 rounds, to stay in the build's budget); the site is handed over as READY only when nothing fails
  const left = () => chk.reduce((n, c) => n + c.clicks.failed.length + c.hovers.failed.length + c.forms.noAction + c.errors.length + c.deadButtons.length + c.pictures.broken.length + c.links.broken.length + (c.sideScroll > 2 ? 1 : 0) + c.unreadable.length, 0);
  if (client) for (let round = 1; round <= 4; round++) {
    if (!left()) break;
    const fx = await aiFix(outDir, chk); console.log(`AI FIX round ${round}: ${fx.asked} problems sent, ${fx.applied.length} edits applied, ${fx.skipped.length} skipped`);
    for (const e of fx.applied) console.log(`   fixed (${e.file}): ${e.why ?? ""}`); for (const e of fx.skipped) console.log(`   skipped (${e.file}, ${e.reason}): ${e.why ?? ""}`); for (const n of fx.notes) console.log(`   note: ${n}`);
    if (!fx.applied.length) { console.log("   the AI found no more edits to make"); break; }
    chk = await checkSite(serveUrl, [1440, 900, 390], { forbid }); for (const l of checkReport(chk)) console.log(l); writeFileSync(join(C, `check-${key || "ref"}-fix${round}.json`), JSON.stringify(chk));
  }
  // the other pages: same check (every page the flow built)
  if (client) for (const pg of ["about.html", "features.html", "contact.html", "terms.html", "privacy.html"]) { if (!existsSync(join(outDir, pg))) continue;
    const pc = await checkSite(serveUrl.replace(/index\.html$/, pg), [1440, 390], { forbid }); console.log(`PAGE ${pg}`); for (const l of checkReport(pc)) console.log("  " + l); }
  if (client) console.log(left() ? `NOT READY: ${left()} problems still fail the check (listed above); the site is not handed over` : "READY: every click, hover, link, form and picture passes at desktop, tablet and phone");
  if (client) process.exit(0);
  for (const [label, w, h] of [["desktop", 1440, 900], ["tablet", 900, 1100], ["phone", 390, 844]] as const) {
    const refF = join(C, `ref-${label}.json`);
    const ref = existsSync(refF) ? JSON.parse(readFileSync(refF, "utf8")) : await captureReference(url, { width: w, height: h, hover: false });
    if (!existsSync(refF)) writeFileSync(refF, JSON.stringify(ref));
    const mine = await captureReference(serveUrl, { width: w, height: h, allowLocal: true, hover: false });
    writeFileSync(join(C, `mine-${label}.json`), JSON.stringify(mine));
    const s = scorePages(ref, mine);
    console.log(`SCORE ${label} ${s.score}% height ${s.heightRef} vs ${s.heightMine} | ${s.sections.map((x) => x.score).join(" ")}`);
  }
  process.exit(0);
})().catch((e) => { console.error("Error", e); process.exit(1); });
