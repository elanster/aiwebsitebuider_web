/* THE CLEAN FLOW: one reference URL + one client -> a finished site (index.html, css/style.css, js/script.js, assets/).
   1. capture   the reference's first HTML, its used CSS rules, entrance data, component sizes per width (cssclone.ts)
   2. demos     the live demos (dashboards, card animations) recorded at desktop, tablet and phone width (demorec.ts)
   3. clean     reference photos -> placeholder, outside links -> "#", builder names -> readable names, fonts -> site files
   4. client    research (field, competitors, search words) -> the client's words in every slot, demos included -> photos
                from the words beside them -> logo -> theme palette (cleanclient.ts)
   5. files     one HTML, one CSS (theme palette on top), one JS (entrances + demo replay)
   Without a client the reference's own words are kept (only for measuring the copy; never published). */
import sharp from "sharp";
import { NAV_CSS, navMenuScript, TABS_CSS, TABS_JS } from "./navmenu";
import { WEBFLOW_CSS, webflowScript } from "./webflowkit";
import { captureClean, appearScript, revealScript, bundleFonts, renameText, type CleanCapture } from "./cssclone";
import { recordDemos, demoScript, type DemoTrack } from "./demorec";
import { applyCleanClient, cleanResearch, type CleanClient, clientLinks } from "./cleanclient";
import { recordClicks, clickScript, type ClickTrack } from "./interact";
import { pageTexts, buildPages, once } from "./pages";
import { PLACEHOLDER_SVG } from "./emit";
import { parseDocument } from "htmlparser2";
import { qualityGate, gateReport } from "./qualitygate";
import { lookCheck } from "./lookcheck";
import { askJSON } from "./aijson";
import { codeScreens, SCREEN_JS, videosToFrames } from "./screencode";
import { referenceNames, replaceNames, themeLeftovers } from "./finalfix";
import { recordLive, tagLive, liveScript } from "./liverec";
import type { Research } from "../indexresearch";

export type FlowFile = { path: string; content?: string; b64?: string };
export type FlowResult = { files: FlowFile[]; cap: CleanCapture; demos: DemoTrack[]; clicks: ClickTrack[]; answers?: Record<string, string>; research?: Research; requests: number; notes: string[] };
export type FlowCache = { cap?: CleanCapture; demos?: DemoTrack[]; clicks?: ClickTrack[]; answers?: Record<string, string>; research?: Research };

/** o.plain: no recorded clicks (our own scripts instead). o.licensed: the client owns the template: its shapes, vectors and background are kept. Unset: the FLOW_PLAIN / FLOW_LICENSED settings. */
export async function buildCleanSite(url: string, client: CleanClient | null, cache: FlowCache = {}, log: (m: string) => void = () => {}, o: { plain?: boolean; licensed?: boolean; keepOriginal?: boolean; sub?: boolean; pageMap?: Record<string, string> } = {}): Promise<FlowResult> {
  const notes: string[] = [];
  // 16 Dec (Ember from Aveline, the owner: "other pages use the reference's own about, not the home page"): each page the client chose that the
  // reference also has (About, Menu, Contact...) is built from THAT reference page with the same steps as the home page; the reference's links to
  // those pages point to the client's files. Pages the reference does not have are built from the home page's parts as before.
  const subs = client && !o.sub ? await refPages(url, client).catch(() => []) : [];
  const pageMap: Record<string, string> = { ...(o.pageMap ?? {}) }; for (const p of subs) pageMap[p.seg] = p.file;
  if (subs.length) log(`reference pages for the client's pages: ${subs.map((p) => `${p.label} <- /${p.seg}`).join(", ")}`);
  // IN PARALLEL (15 Dec): research and the other pages' words need only the brief, so they run while the reference is captured, not after it
  const researchP = client && !cache.research ? cleanResearch(client) : Promise.resolve(undefined);
  const pagesP = client && !o.sub ? pageTexts(client, cache.answers ?? {}).catch((e: Error) => e) : Promise.resolve(undefined);
  void researchP.catch(() => {}); void pagesP;
  // the reference pages are built at the same time as the home page (two at a time), with the research done once for the whole site
  const subsP: Promise<Array<{ p: (typeof subs)[number]; r?: FlowResult; err?: string }>> = !subs.length ? Promise.resolve([]) : researchP.catch(() => undefined).then(async (early) => {
    const out: Array<{ p: (typeof subs)[number]; r?: FlowResult; err?: string }> = []; let k = 0;
    // 16 Dec (Relaycore v2): three Chromes at once (home + two pages) left the machine so busy that browser steps timed out and the whole build stopped
    // twice. One page at a time beside the home page; FLOW_SUB_PARALLEL raises it on a bigger server
    await Promise.all(Array.from({ length: Math.max(1, Number(process.env.FLOW_SUB_PARALLEL) || 1) }, async () => { while (k < subs.length) { const p = subs[k++];
      try { out.push({ p, r: await buildCleanSite(p.url, { ...client!, page: p.label }, { research: cache.research ?? early?.research }, (m) => log(`[${p.file}] ${m}`), { plain: o.plain, licensed: o.licensed, sub: true, pageMap }) }); }
      catch (e) { out.push({ p, err: (e as Error).message.slice(0, 140) }); } } }));
    return out; });
  void subsP.catch(() => {});
  // 1-2. capture and demos (cached by the caller: they do not depend on the client)
  let cap = cache.cap ?? (await captureClean(url));
  // a capture saved before the live recording existed (16 Dec): the live page's motion is recorded now and marked in it
  if (!cap.motion && process.env.FLOW_LIVE !== "0") { const lv = tagLive(cap.html, await recordLive(url, log), cap); cap = { ...cap, html: lv.html, motion: lv.motion }; }
  if (cap.motion) log(`live motion: ${Object.keys(cap.motion).length} recorded parts marked in the page`);
  log(`capture: ${cap.stats.rulesKept}/${cap.stats.rulesIn} CSS rules kept, ${cap.slots.length} text slots, ${cap.pics.length} photos, ${Object.keys(cap.appear).length} entrances`);
  // plain mode: no film. Nothing is recorded; every click, hover and menu is our own code (navmenu.ts)
  const plain = o.plain ?? process.env.FLOW_PLAIN === "1";
  const demos0 = plain ? [] : cache.demos ?? [...(await recordDemos(url, { width: 1440 })), ...(await recordDemos(url, { width: 900 })), ...(await recordDemos(url, { width: 390 }))];
  log(`demos: ${demos0.length} recordings, ${demos0.reduce((a, d) => a + d.events.length, 0)} changes`);
  // clicks: what each button does, at the three widths
  const clicks0 = plain ? [] : cache.clicks ?? [...(await recordClicks(url, { width: 1440 })), ...(await recordClicks(url, { width: 900 })), ...(await recordClicks(url, { width: 390 }))];
  log(`clicks: ${clicks0.length} buttons with an effect`);
  // 3. clean: no reference photo, no outside link, readable names in the demos too
  // licensed template (the client owns the template): its own pictures, icons and videos stay; otherwise every photo waits for the client's
  const licensed = o.licensed ?? process.env.FLOW_LICENSED === "1";
  // 17 Dec (owner): NO image search for the template's own picture places. Every picture stays the template's original, people included; stock photos are only
  // for sections the flow adds. FLOW_STOCK_PHOTOS=1 (or o.keepOriginal=false) brings back the earlier rule: stock photos, no people.
  const keepOriginal = licensed && (o.keepOriginal ?? process.env.FLOW_STOCK_PHOTOS !== "1");
  // the template's sale buttons go first, while their checkout addresses can still be read (16 Dec, Physioxi: the links were already "#", so
  // "Get This Template" stayed and its words were rewritten for the client)
  const sale0 = dropSale(cap.html);
  let html = sale0.html.replace(/<img\b([^>]*?)\ssrc="([^"]*)"/gi, (m, pre, src) => (licensed || /\.svg(\?|$)/i.test(src) ? m : `<img${pre} src="assets/images/placeholder.webp"`))
    .replace(/\shref="(https?:\/\/[^"]*)"/gi, ' href="#"')
    // links inside this page: "./#pricing" and "/#pricing" scroll to the part; the home link goes to the top; other pages of the reference point nowhere yet
    .replace(/\shref="\.?\/#([^"]+)"/g, o.sub ? ' href="index.html#$1"' : ' href="#$1"').replace(/\shref="\.?\/"/g, o.sub ? ' href="index.html"' : ' href="#top"')
    .replace(/\shref="\.?\/([^"#/?]+)[^"]*"/g, (m, seg: string) => ` href="${pageMap[(() => { try { return decodeURIComponent(seg); } catch { return seg; } })().toLowerCase()] ?? "#"}"`)
    .replace(/^/, '<a id="top"></a>');
  { const d = dropSale(html); html = d.html; const n = d.n + sale0.n; if (n) notes.push(`Removed ${n} floating template-sale button(s) (named Buy/Remix, or linking to a checkout).`); }
  { const d = dropPromo(html, cap); html = d.html; if (d.n) notes.push(`Removed ${d.n} box(es) selling the template itself ("Buy template").`); }
  // videos the builder started with its own script (background loops, the banner card): plain HTML plays them only with autoplay + muted (+ playsinline on phones)
  html = html.replace(/<video\b(?![^>]*\bcontrols)([^>]*)>/gi, (m, a) => `<video${/\bautoplay/.test(a) ? "" : " autoplay"}${/\bmuted/.test(a) ? "" : " muted"}${/\bloop/.test(a) ? "" : " loop"}${/\bplaysinline/.test(a) ? "" : " playsinline"}${a}>`);
  // not bought: the template's own videos and background photos are its creator's too (only shapes and vectors, svg, stay); a video shows the placeholder picture, still
  if (!licensed) {
    html = html.replace(/<source\b[^>]*\ssrc="https?:[^"]*"[^>]*>/gi, "")
      .replace(/<video\b([^>]*)>/gi, (m, at) => /\ssrc="https?:/i.test(at) || !/\ssrc=/i.test(at) ? `<video${at.replace(/\s(src|poster)="[^"]*"/gi, "").replace(/\s(autoplay|loop|muted|playsinline)\b/gi, "")} poster="assets/images/placeholder.webp" muted playsinline>` : m)
      .replace(/url\((&quot;|["']?)(https?:[^"')&]+?\.(?:png|jpe?g|webp|avif|gif))(\?[^"')&]*)?\1\)/gi, "url(assets/images/placeholder.webp)");
    cap = { ...cap, css: cap.css.replace(/url\((["']?)(https?:[^"')]+?\.(?:png|jpe?g|webp|avif|gif))(\?[^"')]*)?\1\)/gi, "url(../assets/images/placeholder.webp)") };
  }
  const noPhoto = (t: string) => licensed ? t : t.replace(/src=(\\?["'])(https?:[^"'\\]+)\1/g, (m, q, src) => (/\.svg(\?|$)/i.test(src) ? m : `src=${q}assets/images/placeholder.webp${q}`));
  const demos: DemoTrack[] = JSON.parse(JSON.stringify(demos0));
  const clicks: ClickTrack[] = JSON.parse(JSON.stringify(clicks0));
  for (const d of [...demos, ...clicks]) for (const e of d.events) if (e[2] !== "text") e[3] = noPhoto(renameText(e[3], cap));
  // a blur left from the middle of a switch (prices that blur while they change) is not the resting look: clicks end sharp
  const unblur = (v: string) => v.replace(/(?<![\w-])filter:\s*blur\([^)]*\);?/g, "")   /* 16 Dec (Ledgerly): not inside backdrop-filter (the glass nav bar lost its dark colour) */;
  for (const c of clicks) for (const e of c.events) if (e[2] === "html" || e[2] === "style") e[3] = unblur(e[3]);
  const rn = (p: Array<string | number>) => { if (typeof p[0] === "string") p[0] = cap.rename[p[0]] ?? p[0]; };
  for (const c of clicks) { rn(c.at); for (const e of c.events) rn(e[1] as unknown as Array<string | number>); }
  const files: FlowFile[] = [];
  let css = cap.css, title = "Clean copy (reference words: not for publishing)", tracks = demos, clickTracks = clicks, requests = 0;
  let answers: Record<string, string> | undefined, research: Research | undefined, head = "";
  html = html.replace(/<(span|div|p)\b([^>]*?)style="([^"]*?)(?<![\w-])filter:\s*blur\([^)]*\);?([^"]*)"([^>]*)>/g, (m, tag, pre, s1, s2, post) => /data-(enter|appear)=/.test(pre + post) ? m : "<" + tag + pre + 'style="' + s1 + s2 + '"' + post + ">");
  // pictures the capture did not register (16 Dec, MedSpa Glow → gym: lazy-loaded card photos of faces had no data-pic, so no photo step ever saw them
  // and the template's people stayed on the client's site): each gets a place id, so the photo checks and the stock search below include it
  if (licensed && client) { let u = 0; const known = new Set(cap.pics.map((p) => p.id));
    html = html.replace(/<img\b(?![^>]*\sdata-pic=)[^>]*\ssrc="https?:[^"]+"[^>]*>/g, (tag) => {
      const w = +(tag.match(/\swidth="(\d+)"/)?.[1] ?? 0), h = +(tag.match(/\sheight="(\d+)"/)?.[1] ?? 0); if (w < 120 || h < 100) return tag;
      let id = ""; do { id = `iu${++u}`; } while (known.has(id)); known.add(id);
      cap.pics.push({ id, sec: "s5", alt: tag.match(/\salt="([^"]*)"/)?.[1] ?? "", w, h }); return tag.replace(/^<img\b/, `<img data-pic="${id}"`); });
    if (u) log(`pictures the capture missed: ${u} given a place for the photo checks`); }
  // 4. client
  if (client) {
    const early = await researchP; if (early) notes.push(early.note);
    const screenSrcs = new Set<string>();
    const r = await applyCleanClient({ ...cap, html }, [...demos, ...clicks], client, { photos: keepOriginal ? (await solidPhotos(cap, html, log, notes, screenSrcs), false) : licensed ? ((pick, ppl, solid) => (id: string) => pick(id) || ppl.has(id) || solid.has(id))(stockPick(cap), noPeople(html, cap).ids, await solidPhotos(cap, html, log, notes, screenSrcs)) : true, noPeople: licensed && !keepOriginal, research: cache.research ?? early?.research ?? false, answers: cache.answers ?? {} });
    if (early) r.requests += early.requests;
    html = r.html;
    // 16 Dec (owner: "dashboard I want in code"): the template's app-screen pictures carry its own words; the AI rebuilds each one as plain HTML, same look, with the client's words
    // 17 Dec: pictures read from the template's canvases (pills, rays) are offered to the screen step too
    for (const u of Object.keys(cap.canvasPics ?? {})) if (html.includes(u)) screenSrcs.add(u);
    // 18 Dec (owner: "I want the dashboard all in code, in the same style"): product VIDEOS in the tab panels get the same treatment: one frame each, rebuilt as HTML, the video comes back if a rebuild fails
    const screenInline: Record<string, string> = { ...(cap.canvasPics ?? {}) }; let vidRestore: ((h: string) => string) | undefined;
    if (licensed && !process.env.FLOW_NO_SCREENS) { const v = await videosToFrames(html, log); if (v.n) { html = v.html; vidRestore = v.restore; for (const [k, d] of Object.entries(v.frames)) { screenSrcs.add(k); screenInline[k] = d; } } }
    if (licensed && screenSrcs.size && !process.env.FLOW_NO_SCREENS) { const sc = await codeScreens(html, screenSrcs, { name: client.name, facts: client.facts, kind: client.kind }, JSON.stringify(r.research ?? early?.research ?? {}), log, notes, { inline: screenInline }); html = sc.html; r.requests += sc.requests; }
    if (vidRestore) html = vidRestore(html);
    for (const [u, data] of Object.entries(cap.canvasPics ?? {})) { if (!html.includes(u)) continue; const name = "assets/images/canvas-" + (u.match(/\/(\d+)\.png/)?.[1] ?? "0") + ".png"; let b64 = data.replace(/^data:[^,]*,/, "");
      /* 18 Dec (Ledgerly, "see the color"): a picture drawn on a canvas (the orange light rays) was saved as drawn, so it stayed orange on a teal site; it follows the theme like every other picture */
      { const brand0 = client?.colors?.primary ?? ""; if (brand0) { try { const raw = Buffer.from(b64, "base64"); const out = await glowTheme(await shapeTheme(raw, brand0), brand0, cap.ctaBg ?? ""); b64 = out.toString("base64"); } catch { /* keep as drawn */ } } }
      files.push({ path: name, b64 }); html = html.split(u).join(name); }
    css = r.css; tracks = r.demos.filter((d) => !d.cls.startsWith("@")); clickTracks = r.demos.filter((d) => d.cls.startsWith("@")).map((d, i) => ({ ...d, at: clicks.find((c) => c.nth === d.nth && c.w === d.w)?.at ?? clicks[i]?.at ?? [] })); requests = r.requests; answers = r.answers; research = r.research; notes.push(...r.notes);
    // no pictures of people: a template picture that shows a person (team, reviews, authors) becomes a plain placeholder until the client gives their own
    if (keepOriginal) notes.push("ORIGINAL PICTURES: the template's own pictures (people included) are kept as they are, with no image search (owner's choice). Stock photos are used only for sections the flow adds.");
    if (licensed && !keepOriginal) { const p = noPeople(html, cap); html = p.html; if (p.n) notes.push(`${p.n} pictures of people from the template replaced by placeholders (no human photos).`); }
    // a before/after slider (data-ba) whose template photos were swapped for stock photos: one stock photo on both sides (two unrelated photos side by side made no sense)
    { const ba = sameBothSides(html); html = ba.html; if (ba.n) notes.push(`${ba.n} before/after slider(s): the client's photo shown on both sides until real before/after photos are added.`); }
    // a form with no address (the newsletter box) sends to the client's email, like the contact form
    { const mail = client.email ?? (client.domain ? "hello@" + client.domain : ""); if (mail) html = html.replace(/<form\b(?![^>]*\saction=)([^>]*)>/g, (m, at) => `<form${at} action="mailto:${mail}?subject=Product%20updates" method="post" enctype="text/plain" data-form="newsletter">`); }
    { const lk = clientLinks(html, client); html = lk.html; if (lk.open.length) notes.push(`Links with no address yet (add them to the brief's links): ${lk.open.join(", ")}.`); }
    // the main buttons' hover and press looks in the theme: a fill they take on hover is the brand's darker shade, and back to the brand colour after
    if (client.colors?.primary) { const act = new Set(cap.action.flatMap((c) => c.split(" ")));
      for (const t of clickTracks) if (typeof t.at[0] === "string" && act.has(t.at[0] as string)) for (const e of t.events) if (e[2] === "style")
        e[3] = e[3].replace(/(background(?:-color)?\s*:\s*)([^;]+)/g, (m, k, v) => /rgba?\([^)]*,\s*0\)|transparent|var\(--brand/.test(v) ? m : k + (e[0] === 0 ? "var(--brand-dark)" : "var(--brand)")); }
    if (r.missing.length) notes.push(`${r.missing.length} slots left empty (no fact for them, or the writer skipped them).`);
    notes.push("EXAMPLE CONTENT: numbers, client quotes and names the brief does not give were filled with examples. Replace them with real ones before publishing (invented reviews must not go live).");
    title = client.name; head = r.head;
    for (const im of r.images) files.push({ path: im.path, b64: im.b64 });
  } else {
    const ref = new Map(cap.slots.map((x) => [x.id, x.ref]));
    html = html.replace(/\{\{(t\d+)\}\}/g, (_, id) => ref.get(id) ?? "").replace(/\{\{logo\}\}/g, "Logo");
  }
  // 5. files
  // a hidden mouse pointer (the reference draws its own with its script, which is not copied) would leave no pointer at all
  css = css.replace(/cursor:\s*none/g, "cursor: default"); html = html.replace(/cursor:\s*none/g, "cursor: default");
  const fonts = await bundleFonts(css);
  for (const f of fonts.files) files.push({ path: f.path, b64: f.b64 });
  files.push({ path: "assets/images/placeholder.webp", b64: (await sharp(Buffer.from(PLACEHOLDER_SVG)).resize(800, 600).webp({ quality: 60 }).toBuffer()).toString("base64") });
  files.push({ path: "css/style.css", content: fonts.css + NAV_CSS + TABS_CSS + WEBFLOW_CSS + DRAW_CSS });
  // the script waits for the page itself (15 Dec: the CMS editor puts it inline in <head>, without defer; it ran before the body existed, stopped at the
  // first getComputedStyle(document.body), and every entrance stayed hidden)
  const js = SCREEN_JS + appearScript(cap) + revealScript() + demoScript(tracks) + clickScript(clickTracks) + navMenuScript(client?.name ?? "") + TABS_JS + webflowScript() + liveScript(cap.motion ?? {});
  try { new Function(js); } catch (e) { notes.push(`The site's script has an error and will not run: ${(e as Error).message}`); }
  files.push({ path: "js/script.js", content: `(function () { var run = function () {\n${js}\n}; if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run(); })();\n` });
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  files.push({ path: "index.html", content: `<!DOCTYPE html>
<html lang="${client?.language ?? "en"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head || `<title>${esc(title)}</title>`}
<script>document.documentElement.classList.add("js")</script>
<style>.js [data-appear]:not([data-ap-done]),.js [data-enter]:not([data-ap-done]),.js [data-mo-h]:not([data-mo-done]){opacity:0}</style>
${client && !client.logo ? `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='16' fill='${client.colors?.primary ?? "#333"}'/><text x='32' y='44' font-family='Arial,sans-serif' font-size='36' font-weight='700' text-anchor='middle' fill='#fff'>${esc(client.name.trim()[0]?.toUpperCase() ?? "")}</text></svg>`)}">` : ""}
<link rel="stylesheet" href="css/style.css?v=${Date.now().toString(36)}">
<script src="js/script.js?v=${Date.now().toString(36)}" defer></script>
</head>
<body>
${html}
</body>
</html>
` });
  // a reference page built for the client: its look check, then it goes back to the home build, which finishes every page together
  if (o.sub) {
    if (client && process.env.FLOW_LOOK !== "0") await lookLoop(files, url, log, notes);
    return { files, cap, demos: demos0, clicks: clicks0, research, requests, notes };
  }
  // 6a. the reference pages built for the client join the site, each with its own CSS and JS (their class names are their own)
  if (subs.length) { const done = await subsP; let k = 0;
    for (const d of done) { if (!d.r) { notes.push(`${d.p.label} page: the reference page could not be built (${d.err}); built from the home page's parts instead.`); continue; }
      mergePage(files, d.r.files, d.p.file, ++k); requests += d.r.requests;
      notes.push(`${d.p.label} page (${d.p.file}): built from the reference's own /${d.p.seg} page, ${d.r.requests} AI requests.`, ...d.r.notes.filter((n) => /NOT|could not|STILL|LOOK CHECK/.test(n)).map((n) => `[${d.p.file}] ${n}`)); } }
  // 6b. the client's other pages the reference does not have, built from the home page's parts (about, features, contact, terms, privacy) with the same CSS and JS
  if (client) {
    try {
      const pt0 = await pagesP; if (!pt0 || pt0 instanceof Error) throw pt0 ?? new Error("no page texts"); const pt = pt0; requests += pt.requests; answers = { ...(answers ?? {}), ...pt.texts };
      const idx = files.find((f) => f.path === "index.html")!; const pg = buildPages(idx.content!, pt.texts, client, files.map((f) => f.path));
      idx.content = pg.home; const had = new Set(files.map((f) => f.path)); files.push(...pg.files.filter((f) => !had.has(f.path))); const cssF = files.find((f) => f.path === "css/style.css")!; cssF.content += pg.css; notes.push(...pg.notes);
    } catch (e) { notes.push(`Pages not built: ${(e as Error).message.slice(0, 160)}`); }
  }
  // the menu: plain links to the client's own pages, no dropdowns (15 Dec: the owner does not want the template's Home / Pages / Utility Pages lists)
  { const has = (p: string) => files.some((x) => x.path === p); const want = ((client?.form as { pages?: string[] } | undefined)?.pages ?? []).map((p) => p.toLowerCase());
    const chosen = ((client?.form as { pages?: string[] } | undefined)?.pages ?? []).filter((p) => !/^home$/i.test(p)).map((p) => [pageFile(p), p] as [string, string]);
    const pages: Array<[string, string]> = ([["index.html", "Home"], ...(chosen.length ? chosen : [["about.html", "About"], ["features.html", want.includes("services") ? "Services" : "Features"], ["contact.html", "Contact"]])] as Array<[string, string]>).filter(([p]) => has(p));
    let n = 0; for (const x of files) if (x.content && /\.html$/.test(x.path)) { const r = plainMenu(x.content, pages); if (r !== x.content) { x.content = r; n++; } }
    // 16 Dec (Ember): "See the full menu", "Our story" and the menu dish cards went nowhere (#), so the click test found 0 of 32 responding: a link
    // going nowhere whose words name one of the site's pages goes to that page, on every page
    { let m = 0; const named = pages.filter(([p]) => p !== "index.html").map(([p, l]) => [p, l.toLowerCase().replace(/[^a-z0-9 ]/g, "")] as [string, string]);
      const WORDS: Record<string, RegExp> = { "about.html": /\b(about|our story|story|who we are)\b/, "contact.html": /\b(contact|reserv\w*|book\w*|get in touch|visit us|enquir\w*)\b/, "features.html": /\b(services?|features?|treatments?)\b/ };
      for (const x of files) if (x.content && /\.html$/.test(x.path)) x.content = x.content.replace(/<a\b([^>]*?)\shref="#"([^>]*)>([\s\S]*?)<\/a>/g, (all, pre, post, inner) => {
        const t = once(inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).toLowerCase(); if (!t || t.split(" ").length > 8) return all;
        // 16 Dec (Ember): the footer's Home, Privacy and Terms stayed "#" on every page. Home goes to the home page; Privacy to privacy.html (always made at
        // the end, sitestandard.ts); Terms to terms.html when that page is made
        const legal: [string, string] | undefined = /^(home|home page|homepage)$/.test(t) ? ["index.html", "Home"] : /^privacy( policy)?$/.test(t) ? ["privacy.html", "Privacy"] : /^(terms|terms (and|&) conditions|terms of (use|service))$/.test(t) && has("terms.html") ? ["terms.html", "Terms"] : undefined;
        const hit = legal ?? named.find(([p, l]) => l.length >= 3 && new RegExp(`\\b${l}\\b`).test(t) || WORDS[p]?.test(t)); if (!hit) return all; m++; return `<a${pre} href="${hit[0]}"${post}>${inner}</a>`; });
      if (m) notes.push(`Links: ${m} links that went nowhere now go to the page their words name.`); }
    // 16 Dec (Relaycore from Aigent): the menu's words were written slot by slot, so the reference's "./pricing" link came to say "Contact" and still went to
    // pricing.html. A link whose words ARE one of the client's page names, going to ANOTHER of the client's pages, goes to the page it names
    { let w = 0; const byName = new Map(pages.map(([p, l]) => [l.toLowerCase().trim(), p] as [string, string])); const files0 = new Set(pages.map(([p]) => p));
      for (const x of files) if (x.content && /\.html$/.test(x.path)) x.content = x.content.replace(/<a\b([^>]*?)\shref="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g, (all, pre, href, post, inner) => {
        const t = once(inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).toLowerCase(); const want = byName.get(t);
        if (!want || href === want || !files0.has(href)) return all;
        w++; return `<a${pre} href="${want}"${post}>${inner}</a>`; });
      if (w) notes.push(`Links: ${w} menu links said one page and went to another; they now go to the page they name.`); }
    if (n) notes.push(`Menu: the template's dropdowns replaced by plain links (${pages.map((p) => p[1]).join(", ")}) on ${n} pages.`); }
  log(`files: ${files.length} (fonts ${fonts.files.length}, photos ${files.filter((f) => /images\/i\d/.test(f.path)).length}); AI requests ${requests}`);
  // the reference's layer names ("Navbar", "Build your agent", "Q2") are not the client's: removed from every page and from the recorded HTML; form fields keep theirs
  const KEEP = /^(input|select|textarea|button|form|iframe|meta|param|map|output|fieldset|slot|object)$/i;
  const unname = (t: string, esc: boolean) => { const q = esc ? '\\\\"' : '"';
    return t.replace(new RegExp(`<([a-zA-Z][\\w-]*)((?:[^>]|\\n)*?)>`, "g"), (m, tag, at) => KEEP.test(tag) ? m.replace(new RegExp(` data-x-name=${q}[^"\\\\]*${q}`, "g"), "") :
      "<" + tag + at.replace(new RegExp(` (?:data-x-)?name=${q}[^"\\\\]*${q}`, "g"), "") + ">"); };
  for (const f of files) if (f.content && /\.html$/.test(f.path)) f.content = unname(f.content, false); else if (f.content && f.path === "js/script.js") f.content = unname(f.content, true);
  { let dd = 0; for (const f of files) if (f.content && /\.html$/.test(f.path)) { const r = noDropdowns(f.content); f.content = r.html; dd += r.n; } if (dd) notes.push(`Top bar: ${dd} dropdown arrow(s) of the template's menu removed (the menu items are plain links).`); }
  // the template's own media (licensed): downloaded into assets/media, so the site never links back to the builder's servers
  if (licensed) { const n = await localMedia(files, cap.ctaBg ?? "", client?.colors?.primary ?? "", (() => { try { return new URL(url).host; } catch { return ""; } })()); notes.push(`Licensed template: ${n.ok} of the template's own pictures, icons and videos kept in assets/media${n.failed ? ` (${n.failed} could not be downloaded)` : ""}.`);
    if (client) { { const mm = maskMarks(files, client.name); if (mm) notes.push(`The template's logo mark (a CSS mask shape, ${mm} places) replaced by ${client.name}'s monogram.`); } { const m = maskWordmarks(files, client.name); if (m) notes.push(`The template's name and partner logos drawn as CSS mask pictures (${m}) replaced by text: the client's name in the footer, EXAMPLE client names in a "Trusted by" row (replace them with real client logos).`); } const w = await wordmarks(files, client.name); if (w) notes.push(`The template's name drawn as a picture (${w}) replaced by ${client.name} as text.`);
      const h = homeLogos(files, client.name, client.logo?.path); if (h) notes.push(`${h} more template logo picture(s) linked to the home page (the footer's) replaced by the client's logo.`); } }
  // a template PHOTO used as a CSS background (16 Dec, Physioxi: the hero's people photo sat behind two pictures that are only seen while scrolling):
  // it takes the stock photo of a picture place inside the same box, so no template photo of people stays on the client's site
  if (licensed && client && !keepOriginal) { const n = await bgPhotos(files); if (n) notes.push(`${n} template background photo(s) replaced by the stock photo of a picture in the same box.`); }
  // the LOOK CHECK (16 Dec): the AI compares each page block of the copy with the reference by eye and fixes what looks broken with CSS
  if (client && process.env.FLOW_LOOK !== "0") await lookLoop(files, url, log, notes);
  // FINAL CORRECTION (16 Dec): the reference's name and the reference's colours left anywhere become the client's, in the files, before the gate looks
  if (client) {
    log("final correction: words and theme colours");
    try { const names = await referenceNames(url); const w = replaceNames(files, names, client.name);
      notes.push(w.n ? `FINAL CORRECTION, words: the reference's name (${[...new Set(w.examples)].join(", ")}) replaced by ${client.name} ${w.n} times.` : `FINAL CORRECTION, words: no reference name left (${names.join(", ") || "none found"}).`); }
    catch (e) { notes.push(`FINAL CORRECTION, words: could not run (${(e as Error).message.slice(0, 100)})`); }
    if (client.colors?.primary) { const t = themeLeftovers(files, client.colors.primary);
      notes.push(t.n ? `FINAL CORRECTION, theme: ${t.n} reference colours that the theme had missed now follow the client's colour (e.g. ${t.examples.slice(0, 3).join("; ")}).` : "FINAL CORRECTION, theme: every clear colour already follows the client's colour."); }
  }
  // SEO TIDY (16 Dec, Ember from Aveline: 17 main headings, 73 pictures "without a description"): one main heading per page, decorative pictures
  // marked as such, and the count made again on the finished pages
  if (client) { const t = seoTidy(files); for (let i = notes.length - 1; i >= 0; i--) if (/^SEO: \d+ (main headings|photos without)/.test(notes[i])) notes.splice(i, 1); notes.push(...t); }
  // LAST: the QUALITY GATE (15 Dec): the flow opens its own website at desktop and phone width, fixes what is safe to fix and looks again;
  // anything still wrong is listed at the TOP of the notes as NOT READY, so a broken site is never handed over as finished
  if (client && process.env.FLOW_GATE !== "0") {
    try {
      const host = (() => { try { return new URL(url).hostname.split(".")[0]; } catch { return ""; } })();
      const g = await qualityGate(files, { clientName: client.name, templateWords: [host, "webflow", "framer"], facts: client.facts ?? "", log });
      // a photo the photo check called off and could not replace stops the hand-over too
      for (const n of notes) { const m = /PHOTO STILL NEEDED: (.*)\.$/.exec(n); if (m) { g.ready = false; g.problems.push({ page: "index.html", width: 0, kind: "photo still needed", what: m[1] }); } }
      notes.unshift(...gateReport(g)); log(g.ready ? "quality gate: passed" : `quality gate: NOT READY (${g.problems.length} problems)`);
    } catch (e) { notes.unshift(`QUALITY GATE: could not run (${(e as Error).message.slice(0, 120)}); the site was not checked`); }
  }
  return { files, cap, demos: demos0, clicks: clicks0, answers, research, requests, notes };
}

/** 16 Dec (owner: "make the gap finding very strong, it must not finish until it passes"): the look check REPEATS. Each round the AI compares every block of the copy
 *  with the reference and fixes what differs; the next round looks at the FIXED copy. It stops when every block matches, or after 3 rounds (then the notes say
 *  what is still different). */
export async function lookLoop(files: FlowFile[], url: string, log: (m: string) => void, notes: string[], rounds = 3): Promise<void> {
  try {
    let look: string[] = []; let round = 0; const differs = (l?: string) => /blocks looked different/.test(l ?? "");
    while (round < rounds) { round++; look = await lookCheck(files, url, log); if (!differs(look[0])) break; if (round < rounds) log(`look check round ${round}: fixes applied, comparing again`); }
    notes.push(...look.map((l, i) => (i === 0 ? `${l} [${round} round${round > 1 ? "s" : ""}${differs(l) ? ", STILL DIFFERENT after the last round" : ""}]` : l)));
  } catch (e) { notes.push(`LOOK CHECK: could not run (${(e as Error).message.slice(0, 120)})`); }
}

/** In each before/after slider, the photo places (data-pic) all take the first one's picture, when that is a stock photo (assets/images/…). */
export function sameBothSides(html: string): { html: string; n: number } {
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  type N = { type: string; name?: string; attribs?: Record<string, string>; children?: N[]; startIndex: number | null; endIndex: number | null };
  const all = (n: N, ok: (x: N) => boolean, out: N[] = []): N[] => { if (n.type === "tag" && ok(n)) out.push(n); for (const c of n.children ?? []) all(c, ok, out); return out; };
  const swaps: Array<[number, number, string]> = []; let n = 0;
  for (const box of all(doc as unknown as N, (x) => x.attribs?.["data-ba"] !== undefined)) {
    const pics = all(box, (x) => x.name === "img" && x.attribs?.["data-pic"] !== undefined); const src = pics[0]?.attribs?.src ?? "";
    if (pics.length < 2 || !/^assets\/images\//.test(src)) continue; n++;
    for (const im of pics.slice(1)) { const tag = html.slice(im.startIndex!, im.endIndex! + 1); swaps.push([im.startIndex!, im.endIndex! + 1, tag.replace(/\ssrc="[^"]*"/, ` src="${src}"`)]); }
  }
  for (const [a, b, t] of swaps.sort((x, y) => y[0] - x[0])) html = html.slice(0, a) + t + html.slice(b);
  return { html, n };
}

/** The template's own sales box ("Buy template", "Buy for $129", "Remix for free"): not part of the client's site. Removed whole, up to the largest box that holds only it. */
const PROMO = /^(buy (this )?template|buy for \$?\d|remix( for free)?|get (this )?template|use for free|made in framer|new template!?)$/i;
export function dropPromo(html: string, cap: Pick<CleanCapture, "slots">): { html: string; n: number } {
  const ids = new Set(cap.slots.filter((x) => /^(buy (this )?template|buy for \$?\d|remix( for free)?|get (this )?template|new template!?)$/i.test(x.ref.trim())).map((x) => x.id));
  if (!ids.size) return { html, n: 0 };
  const promo = new Set(cap.slots.filter((x) => PROMO.test(x.ref.trim()) || /^preview$/i.test(x.ref.trim())).map((x) => x.id));
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  type N = { type: string; name?: string; data?: string; parent: N | null; children?: N[]; startIndex: number | null; endIndex: number | null };
  const slotsIn = (n: N): string[] => n.type === "text" ? [...(n.data ?? "").matchAll(/\{\{(t\d+)\}\}/g)].map((m) => m[1]) : (n.children ?? []).flatMap(slotsIn);
  const hasTag = (n: N, re: RegExp): boolean => (n.name && re.test(n.name)) || (n.children ?? []).some((c) => hasTag(c, re));
  const cuts: Array<[number, number]> = [];
  const walk = (n: N) => { if (n.type === "text") { const sl = slotsIn(n); if (sl.some((id) => ids.has(id))) {
      let box: N = n.parent!; while (box.parent && box.parent.type === "tag") { const p = box.parent; const s2 = slotsIn(p); if (s2.some((id) => !promo.has(id)) || hasTag(p, /^(nav|main|h1|section|header|footer)$/)) break; box = p; }
      if (box.startIndex != null && box.endIndex != null && !cuts.some(([a, b]) => a <= box.startIndex! && box.endIndex! <= b)) cuts.push([box.startIndex, box.endIndex + 1]); } return; }
    for (const c of n.children ?? []) walk(c); };
  walk(doc as unknown as N);
  let out = html; for (const [a, b] of cuts.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + out.slice(b);
  return { html: out, n: cuts.length };
}

/** Every builder-hosted media address in the site's text files is downloaded once into assets/media and pointed there. */
/** Lines the reference's script kept re-drawing (data-draw, marked while capturing): our own loop draws each line in and fades it, in 12 waves. */
export const DRAW_CSS = `
[data-svgdraw] [data-draw]{stroke-dasharray:0 1;animation:svgdraw 5.4s ease-in-out infinite}
${Array.from({ length: 12 }, (_, i) => `[data-svgdraw] [data-draw="${i}"]{animation-delay:${(i * 0.45).toFixed(2)}s}`).join("")}
@keyframes svgdraw{0%{stroke-dasharray:0 1;opacity:.1}45%{stroke-dasharray:1 1;opacity:.75}100%{stroke-dasharray:1 1;opacity:.08}}
@media (prefers-reduced-motion:reduce){[data-svgdraw] [data-draw]{animation:none;stroke-dasharray:none;opacity:.4}}
`;

/** The template's own media hosts: Framer, Webflow, and the reference's own host (HTML templates keep their pictures next to the page). */
const mediaHosts = (refHost: string) => ["framerusercontent\\.com", "cdn\\.prod\\.website-files\\.com", "assets\\.website-files\\.com", "uploads-ssl\\.webflow\\.com", ...(refHost ? [refHost.replace(/[.*+?^${}()|[\]\\]/g, (c) => "\\" + c)] : [])].join("|");
/** 16 Dec (Lumen): the top bar's "Home ⌄" was the template's DROPDOWN menu item: a link with no address and an arrow drawn with empty boxes, whose list
 *  was never copied. Each top-bar link with no address and one or two words loses its arrow (a box holding only empty boxes) and gets an address
 *  (Home → index.html, otherwise the page with that name when the site has it, else the top of the page). */
export function noDropdowns(html: string): { html: string; n: number } {
  const PAGE: Record<string, string> = { home: "index.html", about: "about.html", "about us": "about.html", contact: "contact.html", "contact us": "contact.html", services: "features.html", features: "features.html", treatments: "features.html" };
  let n = 0; const head = html.search(/<h1\b|<h2\b/); const lim = head > 0 ? head : Math.round(html.length * 0.3);
  const out = html.slice(0, lim).replace(/<a\b(?![^>]*\shref=)([^>]*)>((?:(?!<\/a>)[\s\S]){0,3000}?)<\/a>/g, (link, at: string, inner: string) => {
    const word = inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(); if (!word || word.split(" ").length > 2) return link;
    const arrow = /<div\b[^>]*>(?:\s*<div\b[^>]*>\s*<\/div>)+\s*<\/div>(?=\s*<\/div>\s*$)/; if (!arrow.test(inner)) return link; n++;
    return `<a href="${PAGE[word.toLowerCase()] ?? "#top"}"${at}>${inner.replace(arrow, "")}</a>`; });
  return { html: out + html.slice(lim), n };
}

/** 16 Dec (Lumen): the template's LOGO picture in the footer ("MedSpaGlow", a 113x31 .svg linked to #top) stayed, because only the top bar's logo
 *  becomes the client's. Every link to the home page whose only content is one wide, short picture (a logo, not a square icon) shows the client's
 *  logo instead: their logo file, or their name as the text logo the page script colours to fit what is behind it. */
export function homeLogos(files: FlowFile[], name: string, logoPath?: string): number {
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;"); let n = 0;
  const HOME = /^(#|#top|\/|\.\/|index\.html|\/index\.html|#hero|#home)?$/i;
  for (const f of files) { if (!f.content || !/\.html$/.test(f.path)) continue;
    f.content = f.content.replace(/<a\b([^>]*)>((?:(?!<\/a>)[\s\S])*?)<\/a>/g, (link, at: string, inner: string) => {
      const href = (at.match(/\shref="([^"]*)"/)?.[1] ?? "").trim(); if (!HOME.test(href)) return link;
      if (inner.replace(/<[^>]+>/g, "").trim() || /class="logo/.test(inner)) return link;   // it has words (or already the client's logo)
      const imgs = inner.match(/<img\b[^>]*>/g) ?? []; if (imgs.length !== 1 || /<svg\b/.test(inner)) return link;
      const im = imgs[0], w = +(im.match(/\swidth="(\d+)"/)?.[1] ?? 0), h = +(im.match(/\sheight="(\d+)"/)?.[1] ?? 0), src = im.match(/\ssrc="([^"]*)"/)?.[1] ?? "";
      if (!w || !h || w / h < 2.2 || h > 90 || (logoPath && src === logoPath)) return link; n++;
      return link.replace(im, logoPath ? `<img src="${logoPath}" alt="${esc(name)}" class="logo-img">` : `<span class="logo">${esc(name)}</span>`); }); }
  return n;
}

/** The template's NAME drawn as a picture (16 Dec, Dentelle: a huge "Dentelle" in the footer was a see-through .png, kept as a "shape", so the client's
 *  site carried the template's name, dark grey on the client's dark colour). A kept picture that is wide (2.5:1 or wider, 600px+) and mostly see-through
 *  with solid strokes is lettering: it becomes the client's name as text of the same size, in the page's own text colour, so it follows the theme. */
export async function wordmarks(files: FlowFile[], name: string): Promise<number> {
  if (!name.trim()) return 0;
  const css = files.find((f) => f.path === "css/style.css")?.content ?? "";
  const fams = [...css.matchAll(/@font-face\s*\{[^}]*font-family:\s*["']?([^;"']+)/gi)].map((m) => m[1].trim());
  const font = fams.find((f) => /serif|display|caslon|playfair|garamond|didot|bodoni/i.test(f) && !/sans/i.test(f)) ?? fams[0] ?? "inherit";
  const letters = new Map<string, boolean>();
  for (const f of files) { if (!f.b64 || !/^assets\/media\/.*\.(png|webp|svg)$/i.test(f.path)) continue;
    try { const img = sharp(Buffer.from(f.b64, "base64")); const m = await img.metadata(); const w = m.width ?? 0, h = m.height ?? 0;
      if (w < 600 || w < h * 2.5 || !m.hasAlpha) continue;
      const { data, info } = await img.ensureAlpha().resize(120, Math.max(8, Math.round(120 * h / w)), { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
      let solid = 0, clear = 0; const inks = new Set<number>(); for (let i = 3; i < data.length; i += 4) { if (data[i] > 200) { solid++; inks.add(((data[i - 3] >> 4) << 8) | ((data[i - 2] >> 4) << 4) | (data[i - 1] >> 4)); } else if (data[i] < 30) clear++; }
      // 17 Dec (Ledgerly): a wide see-through GLOW (one soft blob in many colours, shown turned 180°) was taken for lettering and became a giant "Ledgerly". Lettering is ONE ink colour
      const all = info.width * info.height; letters.set(f.path, solid / all > 0.12 && solid / all < 0.7 && clear / all > 0.25 && inks.size <= 16);
    } catch { /* left as it is */ } }
  const hit = [...letters].filter(([, v]) => v).map(([p]) => p); if (!hit.length) return 0;
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  let n = 0;
  for (const f of files) { if (!f.content || !/\.html$/.test(f.path)) continue;
    f.content = f.content.replace(/<img\b[^>]*>/g, (tag) => { const src = tag.match(/\ssrc="([^"]+)"/)?.[1]; if (!src || !hit.includes(src)) return tag; n++;
      const style = tag.match(/\sstyle="([^"]*)"/)?.[1] ?? "";
      return `<svg class="own-wordmark" role="img" aria-label="${esc(name)}" viewBox="0 0 1000 200" preserveAspectRatio="xMidYMid meet" style="${style};display:block;width:100%;height:100%;overflow:visible">`
        + `<text x="500" y="160" text-anchor="middle" textLength="980" lengthAdjust="spacingAndGlyphs" font-size="190" style="font-family:'${font.replace(/'/g, "")}',serif;fill:currentColor;opacity:.4">${esc(name)}</text></svg>`; }); }
  return n;
}

/** 16 Dec (Ledgerly from Accretion, footer showed "Accretion" in big letters): the template's NAME can also be drawn with a CSS MASK (a box coloured by
 *  background-color, shaped by mask: url("data:image/svg+xml,…") holding the logo and the word as paths). It is neither an <img> nor text, so nothing else
 *  saw it. A wide mask (3:1 or wider) with several paths is a wordmark: the mask goes, and the client's name is written in the same box, same colour,
 *  sized to the box. Returns how many were replaced. */
export function maskWordmarks(files: FlowFile[], name: string): number {
  const css = files.find((f) => f.path === "css/style.css"); if (!css?.content || !name.trim()) return 0;
  const safe0 = name.replace(/[\\"<>{}]/g, "").trim(); let n = 0; const extra: string[] = [];
  const lastSec0 = Math.max(0, ...[...css.content.matchAll(/\.s(\d+)-/g)].map((x) => +x[1]));
  // a row of the template's partner logos becomes example client names (all different), the owner replaces them with real client logos
  const LOGO_NAMES = ["Northwind", "Brightside", "Oak & Pine", "Lumen Labs", "Harbor Co", "Fieldstone", "Maple Works", "Bluefin"]; const rowIdx = new Map<string, number>(); let logos = 0;
  // 17 Dec: a "Trusted by" row of client logos is the same kind of mask picture. Three or more wide masks in one section are such a row (they stay);
  // one or two are the template's own name
  const WIDE = /(?:-webkit-)?mask(?:-image)?\s*:\s*url\(["']?data:image\/svg\+xml[\s\S]*?(?:<\/svg>|%3C\/svg%3E)["']?\)[^;]*;?/i;
  const perSec = new Map<string, number>();
  for (const m of css.content.matchAll(/([^{}]+)\{([^{}]*)\}/g)) { const mk = WIDE.exec(m[2]); if (!mk) continue; const vb = /viewBox=\\?["']\s*[-\d.]+[ ,]+[-\d.]+[ ,]+([\d.]+)[ ,]+([\d.]+)/i.exec(mk[0]); if (!vb || +vb[1] / +vb[2] < 3) continue; const k = /^\s*\.(s\d+)-/.exec(m[1])?.[1] ?? "-"; perSec.set(k, (perSec.get(k) ?? 0) + 1); }
  // 17 Dec (build 9): the footer is not always the very last section (the page can end with empty copies of it), so the footer name is the LAST section that holds one or two giant names
  // 17 Dec (build 10): a giant name in a section that sits in the last fifth of the page (where the footer and its hidden copies are) is the footer watermark
  const html0 = files.find((f) => f.path === "index.html")?.content ?? ""; const footerSec = (n: string) => { if (!html0) return false; const i = html0.search(new RegExp(`[\\s\"]${n}-`)); return i > html0.length * 0.8; };
  const lastNameSec = Math.max(0, ...[...perSec.entries()].filter(([k, v]) => v < 3 && /^s\d+$/.test(k)).map(([k]) => +k.slice(1)));
  css.content = css.content.replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel: string, body: string) => {
    const mk = /(?:-webkit-)?mask(?:-image)?\s*:\s*url\(["']?data:image\/svg\+xml[\s\S]*?(?:<\/svg>|%3C\/svg%3E)["']?\)[^;]*;?/i.exec(body); if (!mk) return all;
    let svg = mk[0]; try { svg = decodeURIComponent(svg); } catch { /* as it is */ }
    const vb = /viewBox=\\?["']\s*[-\d.]+[ ,]+[-\d.]+[ ,]+([\d.]+)[ ,]+([\d.]+)/i.exec(svg); const paths = (svg.match(/<path\b/gi) ?? []).length;
    if (!vb || +vb[1] / +vb[2] < 3 || (paths < 4 && svg.length < 3000)) return all;   // an icon or a small shape stays
    const sec = /^\s*\.(s\d+)-/.exec(sel); const isRow = !!sec && (perSec.get(sec[1]) ?? 0) >= 3;
    let safe = safe0; if (isRow) { const i = rowIdx.get(sec![1]) ?? 0; rowIdx.set(sec![1], i + 1); safe = LOGO_NAMES[i % LOGO_NAMES.length]; logos++; }
    const N = Math.max(3, safe.length);
    // 17 Dec (Ledgerly): the giant name in the LAST section (the footer) is a faint watermark on the reference (the shape filled with 8% black), not a brand-coloured headline;
    // it was drawn strong and its tails (g, y) were cut at the bottom. In the last section it is faint, and a little smaller so the tails fit
    const faint = !isRow && !!sec && (+sec[1] === lastNameSec || footerSec(sec[1]));
    const bg = faint ? "rgba(0,0,0,.08)" : /background(?:-color)?\s*:\s*([^;]+)/i.exec(body)?.[1]?.trim() ?? "currentColor";
    const R = /aspect-ratio\s*:\s*([\d.]+)\s*\/\s*([\d.]+)/i.exec(body); const ratio = R ? +R[1] / +R[2] : +vb[1] / +vb[2];
    const keep = body.replace(mk[0], "").replace(/(?:^|;)\s*background(?:-color)?\s*:[^;]+/gi, ";").replace(/(?:^|;)\s*(?:-webkit-)?mask-[a-z-]+\s*:[^;]+/gi, ";");
    n++;
    const first = sel.trim().split(",")[0].trim();
    extra.push(`${first}::after{content:"${safe}";display:block;font-weight:700;letter-spacing:-.03em;line-height:1;white-space:nowrap;font-size:min(calc(100cqw / ${(N * 0.6).toFixed(2)}), calc(100cqw / ${ratio.toFixed(3)} * ${faint ? 0.78 : 0.9}))}`);
    return `${sel}{${keep};container-type:inline-size;display:flex;align-items:center;color:${bg};background:none}`;
  }) + (extra.length ? "\n/* the template's name drawn as a mask picture, now the client's name" + (logos ? "; " + logos + " partner logos are EXAMPLE client names (replace with real logos)" : "") + " */\n" + extra.join("\n") : "");
  return n;
}

/** 17 Dec (Ledgerly): the template's LOGO MARK (a rocket) is a small square CSS mask inside the home link of the top bar, and the same shape is used again in the
 *  app screens and cards. It stayed beside the client's name. The mark is found in the home link; every mask drawn with that same shape becomes a
 *  monogram: the client's first letter, white on the brand colour, in a rounded square the size of the mark. Returns how many masks changed. */
export function maskMarks(files: FlowFile[], name: string): number {
  const css = files.find((f) => f.path === "css/style.css"); const home = files.find((f) => f.path === "index.html");
  if (!css?.content || !home?.content || !name.trim()) return 0;
  const initial = name.trim().charAt(0).toUpperCase().replace(/[\\"<>{}]/g, ""); if (!initial) return 0;
  const MK = /(?:-webkit-)?mask(?:-image)?\s*:\s*url\(["']?data:image\/svg\+xml[\s\S]*?(?:<\/svg>|%3C\/svg%3E)["']?\)[^;]*;?/i;
  const shapeOf = (m: string) => m.replace(/^[^(]*\(/, "").replace(/\)[^)]*$/, "");
  const ratioOf = (m: string) => { const v = /viewBox=\\?["']\s*[-\d.]+[ ,]+[-\d.]+[ ,]+([\d.]+)[ ,]+([\d.]+)/i.exec(m); return v ? +v[1] / +v[2] : 0; };
  const rules = [...css.content.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1], body: m[2], mk: MK.exec(m[2])?.[0] ?? "" })).filter((r) => r.mk);
  // the classes inside the first link to the home page
  const link = /<a\b[^>]*href="(?:#top|#|\/|index\.html)"[^>]*>([\s\S]*?)<\/a>/.exec(home.content); if (!link) return 0;
  const cls = new Set<string>(); for (const m of link[1].matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) cls.add(c);
  const mark = rules.find((r) => { const r1 = ratioOf(r.mk); if (r1 < 0.7 || r1 > 1.4) return false; const t = r.sel.trim(); return /^\.[\w-]+$/.test(t) && cls.has(t.slice(1)); });
  if (!mark) return 0; const shape = shapeOf(mark.mk); let n = 0; const extra: string[] = [];
  css.content = css.content.replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel: string, body: string) => {
    const mk = MK.exec(body); if (!mk || shapeOf(mk[0]) !== shape) return all;
    const keep = body.replace(mk[0], "").replace(/(?:^|;)\s*background(?:-color)?\s*:[^;]+/gi, ";").replace(/(?:^|;)\s*(?:-webkit-)?mask-[a-z-]+\s*:[^;]+/gi, ";"); n++;
    const first = sel.trim().split(",")[0].trim();
    extra.push(`${first}::after{content:"${initial}";font-weight:700;line-height:1;font-size:60cqw;color:#fff`+"}");
    return `${sel}{${keep};background:var(--brand,#333);border-radius:24%;container-type:inline-size;display:flex;align-items:center;justify-content:center}`;
  }) + (extra.length ? "\n/* the template's logo mark, now the client's monogram */\n" + extra.join("\n") : "");
  return n;
}

async function localMedia(files: FlowFile[], accent: string, brand: string, refHost = ""): Promise<{ ok: number; failed: number }> {
  const HOSTS = mediaHosts(refHost);
  const RE = new RegExp(`https://(?:${HOSTS})/[^"'\\s)\\\\,]+?\\.(?:png|jpe?g|webp|gif|avif|svg|mp4|webm|mov)(?:\\?[^"'\\s)\\\\,]*)?(?=["'\\s)\\\\,]|$)`, "gi");
  const text = files.filter((x) => x.content !== undefined && /\.(html|css|js)$/.test(x.path));
  const urls = new Set<string>(); for (const x of text) for (const m of x.content!.replace(/&amp;/g, "&").matchAll(RE)) urls.add(m[0]);
  // 16 Dec (Physioxi): Webflow file names carry brackets ("bg%20(1).webp"); the pattern above stops at ")", so those stayed on the CDN and did not load
  // offline. Inside quotes the whole address is taken, brackets included
  const QRE = new RegExp(`(["'])(https://(?:${HOSTS})/[^"'\\s]+?\\.(?:png|jpe?g|webp|gif|avif|svg|mp4|webm|mov)(?:\\?[^"'\\s]*)?)\\1`, "gi");
  for (const x of text) for (const m of x.content!.replace(/&amp;/g, "&").matchAll(QRE)) urls.add(m[2]);
  const local = new Map<string, string>(); let failed = 0; const list = [...urls];
  for (let i = 0; i < list.length; i += 8) await Promise.all(list.slice(i, i + 8).map(async (u) => {
    try { const res = await fetch(u); if (!res.ok) throw new Error(String(res.status)); const buf: Buffer = Buffer.from(await res.arrayBuffer());   // kept exactly as on the reference (15 Dec: the owner asked that the template's own pictures keep their colours; recolour() is no longer used here)
      // 16 Dec: "qr-code%201.png" was saved under that name and asked for as "qr-code 1.png": names are decoded and made plain
      let name = u.split("/").pop()!.split("?")[0]; try { name = decodeURIComponent(name); } catch { /* kept */ } name = name.replace(/[^A-Za-z0-9._-]+/g, "-"); const q = u.includes("?") ? "-" + Buffer.from(u.split("?")[1]).toString("base64url").slice(0, 10) : "";
      const path = `assets/media/${name.replace(/(\.[a-z0-9]+)$/i, q + "$1")}`;
      // a drawing (SVG) follows the theme: its colours in the template's accent hue become the client's brand colour. A drawing loaded as a picture
      // cannot read the page's colour variables, so the colour is written into the file (15 Dec: the owner asked that vectors take the theme colour;
      // photos keep their own colours)
      const out0 = /\.svg$/i.test(name) ? Buffer.from(svgTheme(buf.toString("utf8"), accent, brand)) : /\.(png|webp)$/i.test(name) ? await shapeTheme(buf, brand) : buf;
      // 16 Dec (Aigent, owner: "the green is coming, see the banner"): a glow, light or 3D picture drawn in ONE hue (the banner's green light, a button's green
      // texture) takes the brand hue; pictures inside an SVG too (the banner was a JPEG wrapped in an SVG, so its colours were never touched)
      const out = /\.svg$/i.test(name) ? await svgRasterTheme(out0, brand) : /\.(png|jpe?g|webp)$/i.test(name) ? await glowTheme(out0, brand, accent) : out0;
      // 16 Dec (Ember from Aveline): a 4096 px template picture (several MB) was too big to save in one go: the draft was lost at the last step. A picture
      // wider or taller than 2400 px (twice the widest screen it fills) is made smaller in its own format; it looks the same and the site loads faster
      const fit = await shrinkBig(out, name); const fp = fit.ext ? path.replace(/\.[a-z0-9]+$/i, fit.ext) : path;
      files.push({ path: fp, b64: fit.buf.toString("base64") }); local.set(u, fp);
    } catch { failed++; } }));
  // each downloaded address is put back exactly (longest first, so one address that starts another is not cut), also where the page wrote & as &amp;
  const byLen = [...local.entries()].sort((x, y) => y[0].length - x[0].length);
  for (const x of text) for (const [u, p] of byLen) { const to = x.path.endsWith(".css") ? "../" + p : p; x.content = x.content!.split(u).join(to); if (u.includes("&")) x.content = x.content.split(u.replace(/&/g, "&amp;")).join(to); }
  for (const x of text) {   // css/ files reach the media one folder up; pages and scripts resolve from the site root
    x.content = x.content!.replace(new RegExp(`https://(?:${HOSTS})/[^"'\\s)\\\\,]+`, "gi"), (m) => { const u = m.replace(/&amp;/g, "&"); const p = local.get(u); return p ? (x.path.endsWith(".css") ? "../" + p : p) : m; }); }
  return { ok: local.size, failed };
}

/** CSS backgrounds that are template photos (solid, at least 300px wide: not a shape, a texture strip or an icon) on a box holding a stock-photo place
 *  (an <img data-pic> already pointing at assets/images): the rule's picture becomes that place's photo. Returns how many rules changed. */
export async function bgPhotos(files: FlowFile[]): Promise<number> {
  const css = files.find((f) => f.path === "css/style.css"); if (!css?.content) return 0;
  const pages = files.filter((f) => f.content && /\.html$/.test(f.path)).map((f) => f.content!).join("\n");
  const solid = new Map<string, boolean>();
  const isPhoto = async (path: string) => { if (solid.has(path)) return solid.get(path)!; let ok = false; const f = files.find((x) => x.path === path);
    try { if (f?.b64) { const img = sharp(Buffer.from(f.b64, "base64")); const m = await img.metadata(); if ((m.width ?? 0) >= 300 && (m.height ?? 0) >= 200) {
      if (!m.hasAlpha) ok = true; else { const { data } = await img.ensureAlpha().resize(40, 40, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true }); let o = 0; for (let i = 3; i < data.length; i += 4) if (data[i] >= 245) o++; ok = o / 1600 >= 0.85; } } } } catch { /* not a photo */ }
    solid.set(path, ok); return ok; };
  let n = 0; const rules = [...css.content.matchAll(/(^|})\s*\.([A-Za-z0-9_-]+)\s*\{([^}]*background(?:-image)?\s*:[^;}]*url\(\s*["']?\.\.\/(assets\/media\/[^"')]+\.(?:webp|jpe?g|png))["']?\s*\)[^}]*)\}/g)];
  for (const m of rules) { const [, , cls, , media] = m; if (!(await isPhoto(media))) continue;
    // the first element with that class in a page, and the first stock picture inside it
    const at = pages.search(new RegExp(`<[a-z0-9]+\\b[^>]*class="(?:[^"]*\\s)?${cls}(?:\\s[^"]*)?"`)); if (at < 0) continue;
    const pic = pages.slice(at, at + 4000).match(/<img\b[^>]*\sdata-pic="i\d+"[^>]*\ssrc="(assets\/images\/[^"]+)"|<img\b[^>]*\ssrc="(assets\/images\/i\d+[^"]*)"[^>]*\sdata-pic=/); const src = pic?.[1] ?? pic?.[2]; if (!src) continue;
    css.content = css.content.split("../" + media).join("../" + src); n++; }
  return n;
}

/** A drawn shape saved as a picture (an orange 3D ring on a transparent ground: 15 Dec, Agenciex) takes the brand colour. Only a picture with a
 *  transparent ground whose coloured pixels are mostly one saturated hue counts as a shape; a photo never does, so photos keep their own colours. */
export async function shapeTheme(buf: Buffer, brand: string): Promise<Buffer> {
  const hx = brand.trim().match(/^#([0-9a-f]{6})$/i); if (!hx) return buf; const B = [1, 3, 5].map((i) => parseInt(hx[0].slice(i, i + 2), 16));
  const hsl = (r0: number, g0: number, b0: number) => { const [r, g, b] = [r0 / 255, g0 / 255, b0 / 255]; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return { h: 0, s: 0, l }; const d = mx - mn;
    return { h: 60 * (mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4), s: l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn), l }; };
  try {
    const meta = await sharp(buf).metadata(); if (!meta.hasAlpha) return buf;
    const { data, info } = await sharp(buf).ensureAlpha().resize(64, 64, { fit: "inside" }).raw().toBuffer({ resolveWithObject: true });
    let clear = 0, col = 0, sx = 0, sy = 0; const hs: number[] = [];
    for (let i = 0; i < data.length; i += info.channels) { if (data[i + 3] < 40) { clear++; continue; } const p = hsl(data[i], data[i + 1], data[i + 2]); if (p.s < 0.35 || p.l < 0.1 || p.l > 0.95) continue; col++; hs.push(p.h); sx += Math.cos((p.h * Math.PI) / 180); sy += Math.sin((p.h * Math.PI) / 180); }
    const n = data.length / info.channels; if (clear < n * 0.1 || col < (n - clear) * 0.5) return buf;
    const mean = ((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360; const near = hs.filter((h) => Math.abs(((h - mean + 540) % 360) - 180) <= 25).length; if (near < col * 0.8) return buf;
    // 16 Dec (MedSpa Glow → gym): a cut-out PHOTO of a woman (skin tones on a see-through ground) passed as "one hue" and was dyed green. A drawn or
    // 3D shape is strongly coloured; skin, hair and wood are muted: the coloured pixels' middle saturation must be high, and skin hues need more
    { const sats: number[] = []; for (let i = 0; i < data.length; i += info.channels) { if (data[i + 3] < 40) continue; const p = hsl(data[i], data[i + 1], data[i + 2]); if (p.s >= 0.35 && p.l >= 0.1 && p.l <= 0.95) sats.push(p.s); }
      sats.sort((x, y) => x - y); const mid = sats[Math.floor(sats.length / 2)] ?? 0; const skin = mean >= 5 && mean <= 50;
      if (mid < (skin ? 0.75 : 0.55)) return buf; }
    // every pixel keeps its own light and shade (so the 3D look stays) and takes the brand's hue; the shape's mid-tone becomes the brand colour itself
    const b = hsl(B[0], B[1], B[2]); const full = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const px = full.data; const ch = full.info.channels;
    let ls = 0, ln = 0; for (let i = 0; i < px.length; i += ch) if (px[i + 3] > 40) { ls += hsl(px[i], px[i + 1], px[i + 2]).l; ln++; } const midL = ln ? ls / ln : 0.5;
    const rgbOf = (h: number, s0: number, l: number) => { const c = (1 - Math.abs(2 * l - 1)) * s0, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2; const [r, g, bb] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r + m, g + m, bb + m].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255)); };
    for (let i = 0; i < px.length; i += ch) { if (px[i + 3] < 8) continue; const p = hsl(px[i], px[i + 1], px[i + 2]); const l = Math.max(0, Math.min(1, b.l + (p.l - midL))); const [r, g, bb] = rgbOf(b.h, b.s * Math.min(1, p.s / 0.6 + 0.2), l); px[i] = r; px[i + 1] = g; px[i + 2] = bb; }
    const out = sharp(px, { raw: { width: full.info.width, height: full.info.height, channels: ch as 4 } });
    return await (meta.format === "webp" ? out.webp({ quality: 86 }) : out.png()).toBuffer();
  } catch { return buf; }
}

/** An SVG's colours near the template's accent hue (within 25°, saturated) become the brand colour, lighter or darker as the original was. */
export function svgTheme(svg: string, accent: string, brand: string): string {
  const rgb = (c: string): number[] | null => { const h = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i); if (h) { const x = h[1].length === 3 ? h[1].split("").map((d) => d + d).join("") : h[1]; return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)); }
    const m = c.match(/^rgba?\(([^)]+)\)$/i); return m ? m[1].split(/[\s,/]+/).slice(0, 3).map(Number) : null; };
  const hsl = (v: number[]) => { const [r, g, b] = v.map((x) => x / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return { h: 0, s: 0, l }; const d = mx - mn;
    return { h: 60 * (mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4), s: l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn), l }; };
  const A = rgb(accent.trim()), B = rgb(brand.trim()); if (!A || !B) return svg; const a = hsl(A); if (a.s < 0.35) return svg;
  const hex = (v: number[]) => "#" + v.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");
  return svg.replace(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|rgba?\([^)]*\)/gi, (m) => { const v = rgb(m); if (!v) return m; const p = hsl(v); if (p.s < 0.35 || Math.abs(((p.h - a.h + 540) % 360) - 180) > 25) return m;
    const k = p.l - a.l; return hex(B.map((x) => (k > 0 ? x + (255 - x) * Math.min(0.8, k * 1.6) : x * (1 + Math.max(-0.6, k * 1.6))))); });
}

/** 17 Dec: turn a picture's coloured pixels to the brand hue, per pixel. Near-black and grey pixels stay as they are (sharp's modulate turned a black base into dark teal);
 *  the spread of hues (orange, red, amber) is squeezed into shades of ONE brand hue. */
async function turnToBrand(buf: Buffer, brandHue: number, meanHue: number): Promise<Buffer> {
  const px = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const d = px.data;
  const toHsl = (r: number, g: number, b2: number) => { r /= 255; g /= 255; b2 /= 255; const mx = Math.max(r, g, b2), mn = Math.min(r, g, b2), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const dd = mx - mn; const sat = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
    return [60 * (mx === r ? ((g - b2) / dd + (g < b2 ? 6 : 0)) : mx === g ? (b2 - r) / dd + 2 : (r - g) / dd + 4), sat, l]; };
  const toRgb = (h: number, sat: number, l: number) => { h /= 360; const f = (p: number, q: number, t: number) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    if (!sat) { const v = Math.round(l * 255); return [v, v, v]; } const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat, p = 2 * l - q; return [f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3)].map((x) => Math.round(x * 255)); };
  for (let q = 0; q < d.length; q += 4) { const [h, sat, l] = toHsl(d[q], d[q + 1], d[q + 2]); const w = Math.min(1, Math.max(0, (l - 0.04) / 0.05)) * Math.min(1, sat * 3); if (w <= 0) continue;
    const dh = ((h - meanHue + 540) % 360) - 180; const c = toRgb((brandHue + dh * 0.22 + 360) % 360, Math.min(1, sat * 0.9), l * (1 - 0.25 * w * Math.min(1, l * 2)));
    for (let k = 0; k < 3; k++) d[q + k] = Math.round(d[q + k] * (1 - w) + c[k] * w); }
  const out = sharp(d, { raw: px.info }); const meta = await sharp(buf).metadata();
  return meta.format === "png" ? await out.png().toBuffer() : meta.format === "webp" ? await out.webp({ quality: 88 }).toBuffer() : await out.jpeg({ quality: 88, mozjpeg: true }).toBuffer();
}

/** A template picture drawn mostly in the template's accent colour (orange 3D shapes, an orange glow) takes the client's brand hue instead. */
async function recolour(buf: Buffer, accent: string, brand: string): Promise<Buffer> {
  const hsl = (c: string) => { const m = c.match(/^#([0-9a-f]{6})$/i) ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number); if (m.length < 3) return null;
    const [r, g, b] = m.map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return { h: 0, s: 0, l }; const d = mx - mn;
    return { h: 60 * (mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4), s: l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn), l }; };
  const a = hsl(accent), b = hsl(brand); if (!a || !b || a.s < 0.35) return buf;
  try {
    const { data, info } = await sharp(buf).ensureAlpha().resize(48, 48, { fit: "inside" }).raw().toBuffer({ resolveWithObject: true });
    let col = 0, near = 0, hx = 0, hy = 0; for (let i = 0; i < data.length; i += info.channels) { if (data[i + 3] < 128) continue; const p = hsl(`rgb(${data[i]},${data[i + 1]},${data[i + 2]})`)!; if (p.s < 0.3 || p.l < 0.12 || p.l > 0.95) continue; col++; const dh = Math.abs(((p.h - a.h + 540) % 360) - 180); if (dh < 25) { near++; hx += Math.cos(p.h * Math.PI / 180); hy += Math.sin(p.h * Math.PI / 180); } }
    if (col < 40 || near < col * 0.6) return buf;
    // 17 Dec (Ledgerly dome, "the black corner below looks artificial"): sharp's modulate turned the picture's near-black base into dark teal (6,40,46), so it no longer matched the
    // page's own black. Each pixel is turned here: only coloured, not-dark pixels take the brand hue (the spread of orange/red/amber is squeezed into shades of ONE brand hue),
    // near-black and grey pixels stay as they are
    const mean = near ? ((Math.atan2(hy, hx) * 180 / Math.PI) + 360) % 360 : a.h;
    const px = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const d = px.data;
    const toHsl = (r: number, g: number, b2: number) => { r /= 255; g /= 255; b2 /= 255; const mx = Math.max(r, g, b2), mn = Math.min(r, g, b2), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const dd = mx - mn; const sat = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
      return [60 * (mx === r ? ((g - b2) / dd + (g < b2 ? 6 : 0)) : mx === g ? (b2 - r) / dd + 2 : (r - g) / dd + 4), sat, l]; };
    const toRgb = (h: number, sat: number, l: number) => { h /= 360; const f = (p: number, q: number, t: number) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
      if (!sat) { const v = Math.round(l * 255); return [v, v, v]; } const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat, p = 2 * l - q; return [f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3)].map((x) => Math.round(x * 255)); };
    for (let q = 0; q < d.length; q += 4) { const [h, sat, l] = toHsl(d[q], d[q + 1], d[q + 2]); const w = Math.min(1, Math.max(0, (l - 0.04) / 0.05)) * Math.min(1, sat * 3); if (w <= 0) continue;
      const dh = ((h - mean + 540) % 360) - 180; const c = toRgb((b.h + dh * 0.22 + 360) % 360, Math.min(1, sat * 0.9), l * (1 - 0.25 * w * Math.min(1, l * 2)));
      for (let k = 0; k < 3; k++) d[q + k] = Math.round(d[q + k] * (1 - w) + c[k] * w); }
    const out = sharp(d, { raw: px.info });
    const meta = await sharp(buf).metadata(); return await (meta.format === "png" ? out.png() : meta.format === "webp" ? out.webp({ quality: 82 }) : out.jpeg({ quality: 84 })).toBuffer();
  } catch { return buf; }
}

/** Large .png/.webp pictures with a hash for a name: a cut-out shape or 3D render has see-through corners, a photo fills its whole box. 16 Dec (Dentelle):
 *  close-up photos of people's mouths were .png files with hashed names and were kept as "shapes". Photos found this way get a stock photo. */
export async function solidPhotos(cap: Pick<CleanCapture, "pics">, html: string, log: (m: string) => void = () => {}, notes?: string[], screenOut?: Set<string>): Promise<Set<string>> {
  const out = new Set<string>(); // the box size seen while capturing is not used to skip a picture (16 Dec, Dentelle: the stacked cards were hidden then and measured tiny, so the
  // close-up photos of mouths were never looked at); the file's own size decides below
  const big = new Set(cap.pics.filter((p) => (p.sec === "p" || p.sec <= "s1") && p.w >= 900).map((p) => p.id)); const list = cap.pics;   // big hero pictures: only the AI people check below
  const srcOf = (id: string) => html.match(new RegExp(`<img[^>]*data-pic="${id}"[^>]*>`))?.[0].match(/\ssrc="(https?:[^"]+)"/)?.[1];
  const jobs = list.map((p) => ({ id: p.id, src: srcOf(p.id) })).filter((j) => j.src && /\.(png|webp)(\?|$)/i.test(j.src)); const seen = new Map<string, boolean>(); const cutouts: Array<{ key: string; buf: Buffer }> = [];
  let k = 0, failed = 0, screens = 0, smalls = 0; const screenKeys = new Set<string>(); await Promise.all(Array.from({ length: 8 }, async () => { while (k < jobs.length) { const j = jobs[k++]; const key = j.src!.split("?")[0];
    // 16 Dec (Ember from Aveline): the link was read from the HTML with "&amp;" in it and asked for the full 4096 px file, so every download failed
    // or timed out, the error was swallowed and not one template photo was swapped. The link is decoded and a small copy is asked for.
    const small = (u: string) => { const d = u.replace(/&amp;/g, "&"); return /framerusercontent\.com\/images\//.test(d) ? d.split("?")[0] + "?scale-down-to=512" : d; };
    try { let solid = seen.get(key); if (solid === undefined) { const r = await fetch(small(j.src!), { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); const buf = Buffer.from(await r.arrayBuffer());
        const img = sharp(buf); const m = await img.metadata();
        // 16 Dec (Ledgerly from Accretion): the testimonial AVATARS (128 px photos of faces, a row of four faces) were under 200 px, so they were never
        // looked at and ten photos of people stayed on the client's site. A small picture with photo colours (many colours, not a flat icon) joins the
        // AI people check below; a small flat icon or logo is skipped
        const tiny = (m.width ?? 0) < 200 || (m.height ?? 0) < 160;
        if (tiny && (m.width ?? 0) >= 40 && (m.height ?? 0) >= 24 && !cutouts.some((c) => c.key === key)) {
          const fl = await sharp(buf).flatten({ background: "#ffffff" }).resize(32, 32, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true }); const cc = new Set<number>();
          for (let q = 0; q < fl.data.length; q += fl.info.channels) cc.add((fl.data[q] >> 4) * 256 + (fl.data[q + 1] >> 4) * 16 + (fl.data[q + 2] >> 4));
          if (cc.size >= 60 && cutouts.length < 40) { cutouts.push({ key, buf }); smalls++; } }
        if (tiny) solid = false; else if (!m.hasAlpha) solid = true; else { const { data, info } = await img.ensureAlpha().resize(40, 40, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
          // 16 Dec (Physioxi): photos with see-through ROUNDED CORNERS (people in the hero, the gallery) were taken for cut-out shapes and kept. A photo
          // is solid at the middle of each edge and almost everywhere; a cut-out shape is see-through over much of its box
          const a = (x: number, y: number) => data[(y * info.width + x) * 4 + 3]; let opaque = 0; for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) if (a(x, y) >= 245) opaque++;
          solid = [a(20, 0), a(0, 20), a(39, 20), a(20, 39)].every((v) => v >= 245) && opaque / 1600 >= 0.85; }
        // 16 Dec (Ledgerly from Accretion): pictures of an app screen (the task cards in the hero board, a phone screen) are solid too and got stock
        // photos (laptops in the board columns). A screen picture is mostly one flat colour with few colours in all (measured: 51-67% one colour,
        // at most 52 colours; photos at most 31% and 70+). It stays the template's own art and only joins the AI people check
        if (solid) { const fl = await sharp(buf).flatten({ background: "#000" }).resize(48, 48, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true }); const cc = new Map<number, number>();
          for (let q = 0; q < fl.data.length; q += fl.info.channels) { const kk = (fl.data[q] >> 4) * 256 + (fl.data[q + 1] >> 4) * 16 + (fl.data[q + 2] >> 4); cc.set(kk, (cc.get(kk) ?? 0) + 1); }
          if (Math.max(...cc.values()) / 2304 >= 0.45 && cc.size <= 90) { solid = false; screens++; screenKeys.add(key); } }
        // 16 Dec (Ember from Aveline): a BIG solid photo (the banner) is kept as the template's own art and was never looked at, so a photo of hands
        // holding glasses stayed. It joins the same AI people check (one request for all)
        if ((!solid || big.has(j.id)) && !screenKeys.has(key) && (m.width ?? 0) >= 200 && (m.height ?? 0) >= 160 && cutouts.length < 40 && !cutouts.some((c) => c.key === key)) cutouts.push({ key, buf });
        seen.set(key, solid); }
      if (solid && !big.has(j.id)) out.add(j.id); } catch { failed++; } } }));
  if (failed) { const msg = `PHOTO CHECK: ${failed} of ${jobs.length} template pictures could not be downloaded to check; they keep the template picture.`; log(msg); notes?.push(msg); }
  // 16 Dec (MedSpa Glow for a gym): a CUT-OUT picture of a person (a woman with no background, see-through around her) passed as a "shape" and stayed on the
  // client's site. The AI looks at every kept cut-out once (one request, small pictures): a person, a face, hands or a body part gets a stock photo
  if (cutouts.length && process.env.FLOW_PEOPLE_AI !== "0") {
    try { const images = await Promise.all(cutouts.map(async (c) => ({ type: "image/jpeg" as const, b64: (await sharp(c.buf).flatten({ background: "#dddddd" }).resize({ width: 256, height: 256, fit: "inside" }).jpeg({ quality: 70 }).toBuffer()).toString("base64") })));
      const r = await askJSON<{ people?: number[]; screens?: number[] }>({ system: 'You look at pictures from a website template. Answer with JSON only: {"people":[numbers of the pictures that show a person, a face, hands, skin or any human body part],"screens":[numbers of the pictures that are a screenshot or mock-up of an app, dashboard, website or a phone/laptop/tablet showing one]}. Drawings of people count; icons, shapes, objects, plants and buildings do not. A screenshot of an app or a phone/laptop/tablet showing an app does NOT count, even with small round profile pictures inside it (the template keeps its own app screens).',
        messages: [{ role: "user", content: `${cutouts.length} pictures, numbered 1 to ${cutouts.length} in the order given.`, images }], maxTokens: 400, tier: "main" });
      const hit = new Set((r.value.people ?? []).map((n) => cutouts[n - 1]?.key).filter(Boolean));
      // 17 Dec (Ledgerly): the phone mock-up passed this check as "not a person" but was never rebuilt in code, so it kept the template's words. Screens the AI names here are rebuilt like the flat ones
      for (const n of r.value.screens ?? []) { const key = cutouts[n - 1]?.key; if (key && !hit.has(key)) { screenKeys.add(key); screens++; } }
      for (const j of jobs) if (hit.has(j.src!.split("?")[0])) out.add(j.id);
      const msg = `PEOPLE CHECK (AI): ${cutouts.length} kept cut-out, banner and small pictures (avatars: ${smalls}) looked at, people in ${hit.size}${hit.size ? ": they get a stock photo" : ""}.`; log(msg); notes?.push(msg);
    } catch (e) { const msg = `PEOPLE CHECK (AI): could not run (${(e as Error).message.slice(0, 80)})`; log(msg); notes?.push(msg); } }
  else notes?.push(`PEOPLE CHECK (AI): no kept cut-out pictures to look at (${jobs.length} template pictures checked).`);
  if (out.size) log(`template photos with no see-through edge: ${out.size} get a stock photo`);
  if (screenOut) for (const k of screenKeys) screenOut.add(k);
  if (screens) { const msg = `PHOTO CHECK: ${screens} template pictures of an app screen (mostly one flat colour) kept as the template's own art, not swapped for stock photos.`; log(msg); notes?.push(msg); }
  return out;
}

/** Template pictures of people (next to a person's name or role, or described as a portrait) become the plain placeholder. */
export function noPeople(html: string, cap: Pick<CleanCapture, "pics">): { html: string; n: number; ids: Set<string> } {
  const PERSON = /\[(customer name|team member|author name|role[^\]]*|name)\]/i;
  const ALT = /\b(portrait|person|people|man|woman|girl|boy|avatar|headshot|face|team|founder|ceo|member|customer|client|author|photo of)\b/i;
  const altOf = new Map(cap.pics.map((p) => [p.id, p.alt ?? ""]));
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  type N = { type: string; name?: string; data?: string; attribs?: Record<string, string>; parent: N | null; children?: N[]; startIndex: number | null; endIndex: number | null };
  const text = (n: N): string => n.type === "text" ? n.data ?? "" : (n.children ?? []).map(text).join(" ");
  const swaps: Array<[number, number, string]> = []; const ids = new Set<string>();
  const walk = (n: N) => { if (n.name === "img" && n.attribs?.["data-pic"]) { const id = n.attribs["data-pic"]; let near = ""; let p = n.parent;
      for (let k = 0; k < 7 && p; k++, p = p.parent) { near = text(p).replace(/\s+/g, " ").trim(); if (near.length > 30) break; }
      const alt = (altOf.get(id) || n.attribs.alt || "").trim();
      const person = alt ? ALT.test(alt) || /^[A-Z][a-z]+ [A-Z][\w'-]+(?: [A-Z][\w'-]+)*,/.test(alt) && !/,\s+(a|an|the)\s/i.test(alt) : PERSON.test(near.slice(0, 600));   // a description decides; without one, the words next to it
      if (person) {
        const tag = html.slice(n.startIndex!, n.endIndex! + 1); if (/\ssrc="assets\/images\/(i\d+|client-logo-)/.test(tag)) { for (const c of n.children ?? []) walk(c); return; }   // already a stock photo or an example logo, without people
        const nu = tag.replace(/\ssrc="[^"]*"/, ' src="assets/images/placeholder.webp"').replace(/\ssrcset="[^"]*"/, "").replace(/\salt="[^"]*"/, ' alt=""');
        swaps.push([n.startIndex!, n.endIndex! + 1, nu]); ids.add(id); } }
    for (const c of n.children ?? []) walk(c); };
  walk(doc as unknown as N);
  let out = html; for (const [a, b, t] of swaps.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + t + out.slice(b);
  return { html: out, n: swaps.length, ids };
}

/** Licensed template: which pictures get an online stock photo. Kept from the template: cut-out shapes and vectors (png, svg, gif, webp)
 *  and the banner's background; every other photo (jpg) is replaced, searched for this client with no people. */
export function stockPick(cap: Pick<CleanCapture, "html" | "pics">): (id: string) => boolean {
  const pic = new Map(cap.pics.map((p) => [p.id, p]));
  return (id) => { const p = pic.get(id); if (!p) return false;
    const tag = cap.html.match(new RegExp(`<img[^>]*data-pic="${id}"[^>]*>`))?.[0] ?? ""; const ext = ((tag.match(/\ssrc="([^"?]*)/)?.[1] ?? "").split(".").pop() ?? "").toLowerCase();
    // a PHOTO gets a stock photo; a shape, icon, border or pattern stays. 15 Dec: only .jpg counted as a photo, but Webflow templates keep photos (of people too) as .png/.webp
    const file = (tag.match(/\ssrc="([^"?]*)/)?.[1] ?? "").split("/").pop()!.toLowerCase();
    const SHAPE = /(shape|icon|logo|vector|pattern|border|line|dot|star|arrow|quote|leaf|curve|wave|blob|ornament|decor|badge|sticker|bg-|background|texture|noise|grain|svg)/;
    const PHOTO = /(hero|photo|image|img|banner|service|blog|team|about|gallery|treatment|portfolio|project|testimonial|client|avatar|author|product|room|card)/;
    // by name only: Framer names its files by a hash (a big 3D shape is a .png too), so a nameless .png stays a shape as before
    const photo = /^(jpe?g|avif)$/.test(ext) || (/^(png|webp)$/.test(ext) && !SHAPE.test(file) && PHOTO.test(file));
    if (!photo) return false;
    // the banner background stays; a picture NAMED as a photo (hero image, service photo) is a photo even at the top of the page (15 Dec: Spabes' hero photos of people stayed)
    const named = /^(png|webp)$/.test(ext) && PHOTO.test(file) && !/(^|[-_])(bg|background)([-_.]|$)/.test(file);
    const background = !named && (/background|\bbg\b/i.test(p.alt ?? "") || ((p.sec === "p" || p.sec <= "s1") && (!p.w || p.h > p.w * 1.6)));
    return !background; };
}

/** The template's own sale buttons found by their name or link, not their text (the text may already be rewritten):
 *  a block named "Buy Template" / "Remix" / "Get Template", or a link to a checkout or template marketplace. The outermost such block goes. */
export function dropSale(html: string): { html: string; n: number } {
  const NAME = /^(buy( this)? template|remix( for free)?|get( this)? template|new template!?|made in framer|made with framer)$/i;
  const LINK = /dub\.sh\/[^"]*checkout|framer\.com\/(marketplace|templates|remix)|framer\.link|gumroad\.com|lemonsqueezy\.com|webflow\.com\/(templates|dashboard\/marketplace)|marketplace-checkout|themeforest\.net|\/webflow-templates|\/framer-templates|\/hire-experts/i;
  // 16 Dec (Physioxi): the sale box's links say so too ("Unlock More Templates", "Need to customize this template?")
  const WORDS = /^(get this template|unlock more templates|buy (this )?template|more templates|need to customi[sz]e this template\??|start with top experts!?|hire (an )?experts?)/i;
  const textOf = (n: N): string => n.type === "text" ? (n as unknown as { data: string }).data : (n.children ?? []).map(textOf).join("");
  const sale = (n: N) => n.type === "tag" && n.name === "a" && (LINK.test(n.attribs?.href ?? "") || WORDS.test(textOf(n).replace(/\s+/g, " ").trim()));
  const links = (n: N, out: N[] = []): N[] => { if (n.type === "tag" && n.name === "a") out.push(n); for (const c of n.children ?? []) links(c, out); return out; };
  // the box around them goes too while it holds nothing else: only sale links and at most a close mark ("×")
  const onlySale = (p: N) => { const ls = links(p); if (!ls.length || !ls.every(sale)) return false; const rest = ls.reduce((t, l) => t.replace(textOf(l), ""), textOf(p)).replace(/\s+/g, ""); return rest.length <= 2; };
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  type N = { type: string; name?: string; attribs?: Record<string, string>; parent: N | null; children?: N[]; startIndex: number | null; endIndex: number | null };
  const cut: Array<[number, number]> = [];
  const walk = (n: N) => { const at = n.attribs ?? {};
    if (n.type === "tag" && (NAME.test((at.name ?? at["data-framer-name"] ?? "").trim()) || sale(n))) {
      let top = n; for (let p = n.parent; p && p.type === "tag"; p = p.parent) { const pa = p.attribs ?? {}; if (NAME.test((pa.name ?? "").trim())) top = p; }
      for (let p = top.parent; p && p.type === "tag" && !/^(body|nav|main|section|header|footer)$/.test(p.name ?? "") && onlySale(p); p = p.parent) top = p;
      if (top.name !== "body" && top.name !== "nav" && top.name !== "main") { if (!cut.some(([x, y]) => x <= top.startIndex! && top.endIndex! < y)) cut.push([top.startIndex!, top.endIndex! + 1]); return; } }   // two links of one box climb to the same box: cut once
    for (const c of n.children ?? []) walk(c); };
  walk(doc as unknown as N);
  let out = html; for (const [a, b] of cut.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + out.slice(b);
  return { html: out, n: cut.length };
}

/** Webflow menus (.w-nav-menu): the template's dropdowns and its own page links become plain links to the site's pages, each made like the template's
 *  own plain menu link (same class and inner structure), so it looks the same. A menu with no dropdown is left as it is. */
export function plainMenu(html: string, pages: Array<[string, string]>): string {
  type N = { type: string; name?: string; data?: string; attribs?: Record<string, string>; parent: N | null; children?: N[]; startIndex: number | null; endIndex: number | null };
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true }) as unknown as N;
  const cls = (n: N) => (n.attribs?.class ?? "").split(/\s+/);
  const all = (n: N, ok: (x: N) => boolean, out: N[] = []): N[] => { if (n.type === "tag" && ok(n)) out.push(n); for (const c of n.children ?? []) all(c, ok, out); return out; };
  const swaps: Array<[number, number, string]> = [];
  for (const menu of all(doc, (x) => cls(x).includes("w-nav-menu"))) {
    const drops = all(menu, (x) => cls(x).includes("w-dropdown")); if (!drops.length) continue;
    // the row of menu items: each item may sit in its own wrapper (a list item), so go up until the row holds more than one item
    const tags = (n: N) => (n.children ?? []).filter((c) => c.type === "tag");
    let row = drops[0].parent!; while (row !== menu && tags(row).length < 2 && row.parent) row = row.parent;
    const isItem = (c: N) => all(c, (x) => cls(x).includes("w-dropdown") || (x.name === "a" && !cls(x).includes("w-nav-brand"))).length > 0;
    const items = tags(row).filter(isItem);
    const plain = items.find((c) => !all(c, (x) => cls(x).includes("w-dropdown")).length && all(c, (x) => x.name === "a").length);
    const one = ([href, label]: [string, string]) => { if (!plain) return `<a href="${href}" class="nav-link w-nav-link">${label}</a>`;
      const t = html.slice(plain.startIndex!, plain.endIndex! + 1).replace(/\shref="[^"]*"/, ` href="${href}"`).replace(/\s(aria-current="[^"]*"|data-ix="[^"]*")/g, "");
      let done = false; return t.replace(/>([^<>]*\S[^<>]*)</g, (m) => { if (done) return ">" + "<"; done = true; return ">" + label + "<"; }).replace(/><(?=\/)/g, (m) => m); };
    const links = pages.map(one).join("");
    items.forEach((c, i) => swaps.push([c.startIndex!, c.endIndex! + 1, i === 0 ? links : ""]));
  }
  swaps.sort((a, b) => b[0] - a[0]); for (const [a, b, t] of swaps) html = html.slice(0, a) + t + html.slice(b);
  return html;
}

/** The file name of a page the client named ("About us" -> about-us.html; Services and Features share features.html, as the menu and links expect). */
export function pageFile(label: string): string { const k = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); return /^(services?|features?)$/.test(k) ? "features.html" : /^(about|about-us)$/.test(k) ? "about.html" : /^(contact|contact-us)$/.test(k) ? "contact.html" : `${k || "page"}.html`; }

/** The reference's own pages that match the pages the client chose (by the page's address: /about, /our-story, /menu, /reservation...).
 *  Only one level deep (a menu item's own page is not a page of the site). Without a choice: About, Services and Contact. */
export async function refPages(url: string, client: CleanClient): Promise<Array<{ label: string; file: string; seg: string; url: string }>> {
  const wanted = ((client.form as { pages?: string[] } | undefined)?.pages ?? ["About", "Services", "Contact"]).filter((p) => !/^(home|index)$/i.test(p.trim()));
  if (!wanted.length) return [];
  const html = await (await fetch(url, { signal: AbortSignal.timeout(15000) })).text();
  const segs = new Set<string>(); for (const m of html.matchAll(/\shref="(?:\.?\/|\/)([^"#?/]+)\/?"/g)) { let s0 = m[1]; try { s0 = decodeURIComponent(s0); } catch { /* as is */ } segs.add(s0.toLowerCase()); }
  const SYN: Array<[RegExp, RegExp]> = [[/^about/, /^(about|about-us|our-story|story|who-we-are)$/], [/^contact/, /^(contact|contact-us|reservations?|book|booking|visit|get-in-touch)$/],
    [/^menu/, /^(menus?|food|our-menu)$/], [/^(services?|features?|treatments?)$/, /^(services?|features?|treatments?|what-we-do)$/], [/^(gallery|photos?|portfolio)$/, /^(gallery|photos?|portfolio|work|projects)$/],
    [/^faqs?$/, /^(faqs?|questions|help)$/], [/^(pricing|prices?|plans?)$/, /^(pricing|prices?|plans?)$/], [/^(team|our-team)$/, /^(team|our-team|people)$/], [/^(blog|news|journal)$/, /^(blog|news|journal|articles)$/],
    [/^(reservations?|book(ing)?)$/, /^(reservations?|book|booking)$/]];
  const used = new Set<string>(); const out: Array<{ label: string; file: string; seg: string; url: string }> = [];
  for (const label of wanted) { const k = label.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-");
    const re = SYN.find(([w]) => w.test(k))?.[1] ?? new RegExp(`^${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
    const seg = [...segs].find((x) => !used.has(x) && x === k) ?? [...segs].find((x) => !used.has(x) && re.test(x)); if (!seg) continue;
    used.add(seg); out.push({ label, file: pageFile(label), seg, url: new URL(seg, url.endsWith("/") ? url : url + "/").href }); }
  return out;
}

/** A reference page built for the client joins the site: its page as the client's file, its own CSS and JS (class names are per page), its stock
 *  photos renumbered so they never take the name of another page's photo; fonts, media and the placeholder are shared. */
export function mergePage(files: FlowFile[], sub: FlowFile[], file: string, k: number): void {
  const base = file.replace(/\.html$/, ""); const has = new Set(files.map((f) => f.path));
  const ren = (t: string) => t.replace(/assets\/images\/i(\d+)(?=\.)/g, (m, n) => `assets/images/i${k * 1000 + +n}`);
  for (const f of sub) {
    if (f.path === "index.html") files.push({ path: file, content: ren(f.content ?? "").replace(/css\/style\.css\?v=/, `css/${base}.css?v=`).replace(/js\/script\.js\?v=/, `js/${base}.js?v=`) });
    else if (f.path === "css/style.css") files.push({ path: `css/${base}.css`, content: ren(f.content ?? "") });
    else if (f.path === "js/script.js") files.push({ path: `js/${base}.js`, content: ren(f.content ?? "") });
    else if (/^assets\/images\/i\d+\./.test(f.path)) files.push({ ...f, path: ren(f.path) });
    else if (!has.has(f.path)) { files.push(f); has.add(f.path); }
  }
}

/** On every page: the first main heading (with its other lines and its copies for other screen widths, which have the same words) stays h1; any
 *  other h1 of the template becomes h2 (its look comes from its class, not the tag; one inside rich text, styled by the tag, stays). Pictures that are
 *  decoration (inline SVG icons, the template's kept shapes and backgrounds) get an empty description; photos without one are counted. */
export function seoTidy(files: FlowFile[]): string[] {
  const notes: string[] = []; let moved = 0, deco = 0; const many: string[] = [], noAlt: string[] = [];
  type N = { type: string; name?: string; data?: string; attribs?: Record<string, string>; parent: N | null; children?: N[]; startIndex: number | null; endIndex: number | null };
  for (const f of files) { if (!f.content || !/\.html$/.test(f.path)) continue; let h = f.content;
    const doc = parseDocument(h, { withStartIndices: true, withEndIndices: true }) as unknown as N; const h1s: N[] = [];
    const walk = (n: N) => { if (n.name === "h1") h1s.push(n); for (const c of n.children ?? []) walk(c); }; walk(doc);
    const text = (n: N): string => n.type === "text" ? n.data ?? "" : (n.children ?? []).map(text).join("");
    const groupKey = (n: N) => (n.parent?.children ?? []).filter((c) => c.name === "h1").map((c) => text(c).replace(/\s+/g, " ").trim().toLowerCase()).join("|");
    const inRich = (n: N) => { for (let p = n.parent; p; p = p.parent) if (/\brich-text-wrapper\b/.test(p.attribs?.class ?? "")) return true; return false; };
    if (h1s.length > 1) { const key = groupKey(h1s[0]); const swaps: Array<[number, number]> = [];
      for (const n of h1s) if (groupKey(n) !== key && !inRich(n)) swaps.push([n.startIndex!, n.endIndex!]);
      for (const [a, b] of swaps.sort((x, y) => y[0] - x[0])) { const seg = h.slice(a, b + 1); h = h.slice(0, a) + seg.replace(/^<h1\b/, "<h2").replace(/<\/h1>$/, "</h2>") + h.slice(b + 1); moved++; } }
    h = h.replace(/<img\b[^>]*>/g, (tag) => { if (/\salt="[^"]+"/.test(tag)) return tag; const src = tag.match(/\ssrc="([^"]*)"/)?.[1] ?? "";
      if (/^data:image\/svg|^assets\/media\/|\.svg(\?|$)/i.test(src)) { deco++; return /\salt=/.test(tag) ? tag : tag.replace(/^<img\b/, '<img alt=""'); }
      if (/^assets\/images\/(i\d|placeholder)/.test(src) || tag.includes("data-pic=")) noAlt.push(f.path); return tag; });
    f.content = h; const left = (h.match(/<h1\b/g) ?? []).length; const key0 = h1s[0] ? groupKey(h1s[0]) : ""; if (!h1s.length) many.push(`${f.path}: no main heading`); else if (left > (h1s[0]?.parent?.children ?? []).filter((c) => c.name === "h1").length * 4) many.push(`${f.path}: ${left} h1 (${key0.slice(0, 40)})`); }
  notes.push(`SEO: one main heading per page (${moved} other template h1 made h2); ${deco} decorative pictures marked with an empty description${noAlt.length ? `; PHOTOS WITHOUT A DESCRIPTION: ${noAlt.length} (${[...new Set(noAlt)].join(", ")})` : "; every photo has a description"}.${many.length ? ` CHECK: ${many.join("; ")}.` : ""}`);
  return notes;
}

/** A picture over 2400 px on its longest side, or over 1.5 MB, is made smaller. A PNG with no see-through parts (a photo saved as PNG) becomes a JPEG
 *  (ext ".jpg" tells the caller to rename it); a see-through PNG stays PNG. 16 Dec: a 4096 px, 4 MB template photo PNG was the picture the save failed on. */
export async function shrinkBig(buf: Buffer, name: string): Promise<{ buf: Buffer; ext?: string }> {
  // 16 Dec (Relaycore v2): the banner was a 3.8 MB SVG holding one big JPEG, and saving it timed out. A big SVG's own pictures are shrunk the same way
  if (/\.svg$/i.test(name)) {
    if (buf.length < 1_500_000) return { buf };
    const t = buf.toString("utf8"); let out = t;
    for (const m of t.matchAll(/data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)/g)) {
      const b = Buffer.from(m[2], "base64"); if (b.length < 300_000) continue;
      const r = await shrinkBig(b, "x." + (m[1] === "jpeg" ? "jpg" : m[1])).catch(() => ({ buf: b, ext: undefined as string | undefined }));
      let nb = r.buf, kind = r.ext === ".jpg" ? "jpeg" : m[1];
      // still big: a smaller copy (a background behind text needs no more than 1600 px)
      if (nb.length > 700_000) { try { nb = await sharp(nb).resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true }).toBuffer(); kind = "jpeg"; } catch { /* keep */ } }
      if (nb.length < b.length) out = out.replace(m[0], `data:image/${kind};base64,${nb.toString("base64")}`);
    }
    return { buf: out === t ? buf : Buffer.from(out, "utf8") };
  }
  if (!/\.(png|jpe?g|webp)$/i.test(name)) return { buf };
  try { const m = await sharp(buf).metadata(); const big = Math.max(m.width ?? 0, m.height ?? 0) > 2400; if (!big && buf.length < 1_500_000) return { buf };
    const r = sharp(buf).resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true });
    if (/\.png$/i.test(name) && !m.hasAlpha) { const o = await r.jpeg({ quality: 82, mozjpeg: true }).toBuffer(); return o.length < buf.length ? { buf: o, ext: ".jpg" } : { buf }; }
    const o = /\.png$/i.test(name) ? await r.png({ compressionLevel: 9, effort: 7 }).toBuffer() : /\.webp$/i.test(name) ? await r.webp({ quality: 82 }).toBuffer() : await r.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
    return { buf: o.length < buf.length ? o : buf }; } catch { return { buf }; }
}

/** A picture that is mostly ONE strong hue (a coloured glow, light beams, a neon 3D render, a coloured texture) is turned to the brand's hue; its light and
 *  dark stay as they are. A photo with several hues (food, a room, people) or with skin hues is left alone. Returns the picture in its own format. */
export async function glowTheme(buf: Buffer, brand: string, accent = ""): Promise<Buffer> {
  const hx = brand.trim().match(/^#([0-9a-f]{6})$/i); if (!hx) return buf;
  const hsl = (r0: number, g0: number, b0: number) => { const [r, g, b] = [r0 / 255, g0 / 255, b0 / 255]; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return { h: 0, s: 0, l }; const d = mx - mn;
    return { h: 60 * (mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4), s: l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn), l }; };
  const B = hsl(...([1, 3, 5].map((i) => parseInt(hx[0].slice(i, i + 2), 16)) as [number, number, number])); if (B.s < 0.15) return buf;
  try {
    const { data, info } = await sharp(buf).ensureAlpha().resize(64, 64, { fit: "inside" }).raw().toBuffer({ resolveWithObject: true });
    let seen = 0, sx = 0, sy = 0, clear = 0; const hs: number[] = [], sats: number[] = [], tones = new Set<number>();
    for (let i = 0; i < data.length; i += info.channels) { if (data[i + 3] < 40) { clear++; continue; } seen++; tones.add((data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4)); const p = hsl(data[i], data[i + 1], data[i + 2]); if (p.s < 0.3 || p.l < 0.08 || p.l > 0.95) continue;
      hs.push(p.h); sats.push(p.s); sx += Math.cos((p.h * Math.PI) / 180); sy += Math.sin((p.h * Math.PI) / 180); }
    if (!seen || hs.length < seen * 0.08) return buf;   // hardly any colour: a grey or black picture
    const mean = ((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360, gap = (h: number) => Math.abs(((h - mean + 540) % 360) - 180);
    if (hs.filter((h) => gap(h) <= 35).length < hs.length * 0.8) return buf;   // several hues: a photo
    sats.sort((x, y) => x - y); if ((sats[Math.floor(sats.length / 2)] ?? 0) < 0.45) return buf;   // muted colours: wood, skin, a real scene
    // skin and warm photo hues are never dyed. 16 Dec (Ledgerly from Accretion): the template's accent is orange, so its orange glow arc stayed orange on a
    // teal site. A picture in the template's OWN accent hue (within 15°) whose colours are strong (middle saturation 0.6+; skin measured 0.34-0.39) is turned
    const av = /^#([0-9a-f]{6})$/i.test(accent.trim()) ? [1, 3, 5].map((i) => parseInt(accent.trim().slice(i, i + 2), 16)) : (accent.match(/^rgba?\(([^)]+)\)/i)?.[1].split(/[\s,/]+/).slice(0, 3).map(Number) ?? []);
    const A = av.length === 3 && av.every((x) => x >= 0) ? hsl(...(av as [number, number, number])) : null;
    const ownAccent = !!A && A.s >= 0.35 && Math.abs(((mean - A.h + 540) % 360) - 180) <= 15 && (sats[Math.floor(sats.length / 2)] ?? 0) >= 0.6
      && (clear >= (seen + clear) * 0.1 || tones.size <= 90);   // a see-through drawing or a flat screen, never a photo (photos of people in orange jackets were turned)
    if (mean >= 5 && mean <= 50 && !ownAccent) return buf;
    const turn = Math.round(((B.h - mean + 540) % 360) - 180); if (Math.abs(turn) < 20) return buf;
    return await turnToBrand(buf, B.h, mean);
  } catch { return buf; }
}

/** Pictures wrapped inside an SVG (data:image/... inside <image>) get the same one-hue check and turn as glowTheme. */
export async function svgRasterTheme(svg: Buffer, brand: string): Promise<Buffer> {
  const t = svg.toString("utf8"); const re = /data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)/g; const found = [...t.matchAll(re)]; if (!found.length) return svg;
  let out = t; for (const m of found) { const b = Buffer.from(m[2], "base64"); const nb = await glowTheme(b, brand); if (nb !== b) out = out.replace(m[0], `data:image/${m[1]};base64,${nb.toString("base64")}`); }
  return out === t ? svg : Buffer.from(out, "utf8");
}
