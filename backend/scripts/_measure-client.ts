/* TEMPORARY test runner for the client step: site.json from an export -> client words (AI, queue mode in tests), stock photos (WebP), client colours -> new export. */
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { dirname, join } from "path";
import { applyClient } from "../src/lib/measured/personalize";
import { exportSite } from "../src/lib/measured/exportsite";
// only the stock photo keys are read from the backend settings (the AI stays in queue mode; no other secret is loaded)
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) { const m = line.match(/^(PEXELS_API_KEY|PIXABAY_API_KEY|UNSPLASH_ACCESS_KEY)=(.*)$/); if (m && m[2].trim() && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, ""); }
(async () => {
  const [inDir, outDir] = process.argv.slice(2);
  const site = JSON.parse(readFileSync(join(inDir, "site.json"), "utf8"));
  // the repo's own test business (tests/artdirection.test.ts): fictional, used only to test
  const client = { name: "Spotless Kochi", kind: "software platform", colors: { primary: "#e11d48" },
    facts: "TEST CLIENT (fictional). Spotless Kochi is a scheduling tool for cleaning crews in Kochi, India. Crew leads plan jobs, assign cleaners and send customers arrival times. Features: drag-and-drop job calendar, crew assignment, customer SMS updates, job checklists with photos, simple invoices. For small and mid-size cleaning companies. Contact by email: hello@spotless.example. No prices, customer numbers or reviews are known." };
  const t0 = Date.now();
  const r = await applyClient(site, client, { photos: process.env.NO_PHOTOS ? false : true });
  const ex = exportSite(r.site, { images: r.images, brand: client.name });
  for (const f of ex.files) { mkdirSync(dirname(join(outDir, f.path)), { recursive: true }); writeFileSync(join(outDir, f.path), f.b64 ? Buffer.from(f.content, "base64") : f.content); }
  console.log("requests", r.requests, "missing", r.missing.length, "images", r.images.length, "secs", Math.round((Date.now() - t0) / 1000), r.notes.join(" | "));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
