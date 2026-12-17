/* TEMPORARY test runner for the clean CSS rebuild: url outDir serveUrl refCapture.json
   capture (cached next to the reference capture as -clean.json) -> index.html + css/style.css -> score at desktop, tablet, phone against the measured reference. */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";
import { captureClean, appearScript, bundleFonts, renameText, type CleanCapture } from "../src/lib/measured/cssclone";
import { recordDemos, demoScript, type DemoTrack } from "../src/lib/measured/demorec";
import { captureReference } from "../src/lib/measured/capture";
import { scorePages } from "../src/lib/measured/score";
import { PLACEHOLDER_SVG } from "../src/lib/measured/emit";
import sharp from "sharp";
import { applyCleanClient } from "../src/lib/measured/cleanclient";
// only the stock photo keys are read from the backend settings (the AI stays in queue mode; no other secret is loaded)
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) { const m = line.match(/^(PEXELS_API_KEY|PIXABAY_API_KEY|UNSPLASH_ACCESS_KEY)=(.*)$/); if (m && m[2].trim() && !process.env[m[1]]) process.env[m[1]] = m[2].trim(); }

(async () => {
  const [url, outDir, serveUrl, refFile] = process.argv.slice(2);
  const cacheFile = refFile.replace(/\.json$/, "-clean.json");
  const t0 = Date.now();
  const cap: CleanCapture = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, "utf8")) : await captureClean(url);
  if (!existsSync(cacheFile)) writeFileSync(cacheFile, JSON.stringify(cap));
  console.log("capture", cap.platform, cap.stats, "variants", cap.variants.length, "appear ids", Object.keys(cap.appear).length, "secs", Math.round((Date.now() - t0) / 1000));
  // photos are never kept: every non-SVG picture becomes the placeholder of the same box
  let html = cap.html.replace(/<img\b([^>]*?)\ssrc="([^"]*)"/gi, (m, pre, src) => (/\.svg(\?|$)/i.test(src) ? m : `<img${pre} src="assets/images/placeholder.webp"`))
    // links to other websites (the reference's social accounts, its other pages on its own address) point nowhere until the client gives theirs
    .replace(/\shref="(https?:\/\/[^"]*)"/gi, ' href="#"');
  const demoFile = refFile.replace(/\.json$/, "-demos.json");
  const demos: DemoTrack[] = existsSync(demoFile) ? JSON.parse(readFileSync(demoFile, "utf8")) : [...(await recordDemos(url, { width: 1440 })), ...(await recordDemos(url, { width: 900 })), ...(await recordDemos(url, { width: 390 }))];
  if (!existsSync(demoFile)) writeFileSync(demoFile, JSON.stringify(demos));
  console.log("demos", demos.length, "events", demos.reduce((a, d) => a + d.events.length, 0), [1440, 900, 390].map((w) => w + ":" + demos.filter((d) => d.w === w).length).join(" "));
  mkdirSync(join(outDir, "js"), { recursive: true });
  // the recorded demos use the readable names too
  // photos inside demos become the placeholder too (drawings, .svg, stay)
  const noPhoto = (t: string) => t.replace(/src=(\\?["'])(https?:[^"'\\]+)\1/g, (m, q, src) => (/\.svg(\?|$)/i.test(src) ? m : `src=${q}assets/images/placeholder.webp${q}`));
  for (const d of demos) for (const e of d.events) if (e[2] !== "text") e[3] = noPhoto(renameText(e[3], cap));
  mkdirSync(join(outDir, "assets/images"), { recursive: true });
  let css = cap.css; let title = "Clean rebuild test"; let tracks = demos;
  if (process.env.CLIENT) {
    // the repo's own test business (tests/artdirection.test.ts): fictional, used only to test
    const client = { name: "Spotless Kochi", kind: "cleaning crew scheduling software", colors: { primary: "#0d9488" },
      facts: "TEST CLIENT (fictional). Spotless Kochi is a scheduling app for home and office cleaning crews in Kochi, India. Crew leads plan the day's jobs on a drag-and-drop board, assign cleaners by area and skill, and the app sends each customer an arrival time by SMS and WhatsApp. Cleaners see their jobs, checklists and directions on their phone and tick tasks off with a photo. Customers can book, reschedule and pay online. Owners see which jobs are done, late or need a second visit. Works in English and Malayalam. Plans: a free plan for one crew, paid plans for more crews (no prices published yet). Contact: hello@spotless.example, Kochi, Kerala." };
    const resFile = refFile.replace(/\.json$/, "-spotless-research.json"), ansFile = refFile.replace(/\.json$/, "-spotless-answers.json");
    const r = await applyCleanClient({ ...cap, html }, demos, client, { research: existsSync(resFile) ? JSON.parse(readFileSync(resFile, "utf8")) : true, answers: existsSync(ansFile) ? JSON.parse(readFileSync(ansFile, "utf8")) : {} });
    writeFileSync(ansFile, JSON.stringify(r.answers));
    console.log("missing ids", r.missing.slice(0, 60).join(" "));
    if (r.research && !existsSync(resFile)) writeFileSync(resFile, JSON.stringify(r.research));
    html = r.html; css = r.css; title = client.name + " — scheduling for cleaning crews"; tracks = r.demos;
    for (const im of r.images) writeFileSync(join(outDir, im.path), Buffer.from(im.b64, "base64"));
    console.log("client requests", r.requests, "missing", r.missing.length, "images", r.images.length, r.notes.join(" | "));
    if (r.research) writeFileSync(join(outDir, "research.json"), JSON.stringify(r.research, null, 1));
  } else {
    // the reference's own words (for scoring the copy only; never published)
    const ref = new Map(cap.slots.map((x) => [x.id, x.ref]));
    html = html.replace(/\{\{(t\d+)\}\}/g, (_, id) => ref.get(id) ?? "").replace(/\{\{logo\}\}/g, "Logo");
  }
  const js = appearScript(cap) + demoScript(tracks);
  writeFileSync(join(outDir, "js/script.js"), js);
  mkdirSync(join(outDir, "css"), { recursive: true }); mkdirSync(join(outDir, "assets/images"), { recursive: true });
  const fonts = await bundleFonts(cap.css); mkdirSync(join(outDir, "assets/fonts"), { recursive: true });
  for (const ff of fonts.files) writeFileSync(join(outDir, ff.path), Buffer.from(ff.b64, "base64"));
  console.log("fonts", fonts.files.length, "files, dropped faces", fonts.dropped);
  writeFileSync(join(outDir, "css/style.css"), (await bundleFonts(css)).css);
  // a photo placeholder (WebP, like the client's photos will be; an .svg would be read as a drawing)
  writeFileSync(join(outDir, "assets/images/placeholder.webp"), await sharp(Buffer.from(PLACEHOLDER_SVG)).resize(800, 600).webp({ quality: 60 }).toBuffer());
  writeFileSync(join(outDir, "index.html"), `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${title}</title>\n<script>document.documentElement.classList.add("js")</script>\n<style>.js [data-appear]:not([data-ap-done]),.js [data-enter]:not([data-ap-done]){opacity:0}</style>\n<link rel="stylesheet" href="css/style.css?v=${Date.now().toString(36)}">\n<script src="js/script.js?v=${Date.now().toString(36)}" defer></script>\n</head>\n<body>\n${html}\n</body>\n</html>\n`);
  console.log("files", outDir, "html KB", Math.round(html.length / 1024), "css KB", Math.round(cap.css.length / 1024));
  if (!serveUrl) return;
  for (const [label, w, h, suffix] of [["desktop", 1440, 900, ""], ["tablet", 900, 1100, "-tablet"], ["phone", 390, 844, "-phone"]] as const) {
    const ref = JSON.parse(readFileSync(refFile.replace(/\.json$/, `${suffix}.json`), "utf8"));
    const mine = await captureReference(serveUrl, { width: w, height: h, allowLocal: true, hover: false });
    writeFileSync(refFile.replace(/\.json$/, `-mine-${label}.json`), JSON.stringify(mine));
    const s = scorePages(ref, mine);
    console.log(`SCORE ${label} ${s.score}% height ${s.heightRef} vs ${s.heightMine} | ${s.sections.map((x) => x.score).join(" ")}`);
  }
})().catch((e) => { console.error("Error", e); process.exit(1); });
