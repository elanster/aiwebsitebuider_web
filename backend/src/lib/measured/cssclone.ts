/* CLEAN CSS REBUILD (way 3), step 1: capture. The reference's own first HTML (as its server sends it, before the builder's script runs) holds every width's
   layout, and its own CSS holds the real intent (100%, flex: 1, the tablet and phone ranges). This reads both in a browser and keeps only what the page uses:
   - CSS: the rules whose selectors match an element of the page (and the width ranges, fonts, keyframes and tokens those rules use); the builder's editor bar,
     badge and unused rules are dropped.
   - HTML: the page body without scripts, the builder's badge, iframes and builder-only attributes; pictures keep their place (the client's photos go in later).
   - Entrances: the builder's own appear data (start values, duration, easing, delay per element), so entrance animations are exact, not measured.
   No AI here. Photos, videos and the logo are never kept from the reference: the generator puts the client's in. */
import { mkdtemp, mkdir, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { openBrowser, fontsReady } from "../rendercheck";
import { recordLive, tagLive, type LiveMotion } from "./liverec";

export type AppearFx = { initial: Record<string, number | string>; animate: Record<string, number | string>; transition: Record<string, unknown> };
export type CleanCapture = {
  url: string;
  platform: string;
  /** the page's body, cleaned (see the file comment) */
  html: string;
  /** the CSS rules the page uses, in the page's own order */
  css: string;
  /** builder appear effects by element id: per width variant ("default" or a width hash), the start and end values and the timing */
  appear: Record<string, Record<string, AppearFx>>;
  /** the width variants the appear data refers to: hash and its media query */
  variants: Array<{ hash: string; mediaQuery: string }>;
  /** parts the builder writes hidden until they scroll into view: their start state (opacity, transform), by data-enter index */
  enters: Array<{ o: number; t: string; /** Webflow: its own frames, time, delay, loop, play at load */ k?: Array<Record<string, string | number>>; d?: number; dl?: number; l?: boolean; p?: boolean }>;
  /** builder class names and tokens -> the readable names used here (also applied to the recorded demos) */
  rename: Record<string, string>; tokens: Record<string, string>;
  /** every piece of text: its {{id}} in the html, the reference's text (job and length only), its section, its job, and the demo it belongs to ("" = page text) */
  slots: Array<{ id: string; ref: string; sec: string; job: string; demo: string }>;
  /** photo places (data-pic) and how many logo places ({{logo}}) */
  pics: Array<{ id: string; sec: string; alt: string; w: number; h: number; ref?: string }>; logos: number;
  /** classes of filled buttons: they take the client's main colour */
  action: string[]; /** the main buttons' fill on the reference */ ctaBg?: string;
  stats: { stages?: number; filled: number; liveStyles: number; rulesIn: number; rulesKept: number; cssKB: number; htmlKB: number; elements: number; liveMarked?: number };
  /** 17 Dec: parts the template draws on a <canvas> (pills, rays) have no markup to copy; each is read as a picture: fake address (https://canvas.local/N.png) -> its data: address */
  canvasPics?: Record<string, string>;
  /** motion recorded on the live page (liverec.ts): entrances the builder's script adds, parts that move with the scroll; by data-mo id */
  motion?: LiveMotion;
};

/** in-page: fetch the page's own first HTML, parse it, keep the used CSS and a cleaned body. Runs in the reference's own page (same address, so the fetch is allowed). */
const CLEAN_PROBE = String.raw`(async () => {
  const raw = await (await fetch(location.href, { credentials: "omit" })).text();
  const doc = new DOMParser().parseFromString(raw, "text/html");
  const body = doc.body;
  // the appear data (exact entrance animations) and its width variants: read before the scripts are taken out
  const appearTags = [...doc.querySelectorAll('script[type="framer/appear"]')].map((s) => { try { return JSON.parse(s.textContent); } catch (e) { return null; } });
  const appear = appearTags.find((x) => x && !Array.isArray(x)) || {}; const variants = appearTags.find((x) => Array.isArray(x)) || [];
  // linked style sheets (Webflow, HTML templates: the whole design is in a .css file, often on another host). 15 Dec: only <style> tags were read, so a
  // Webflow copy had 8 KB of CSS and showed as a plain list. Read here, before the links are removed; their url(...) paths are made absolute to the sheet.
  const linkHrefs = [...doc.querySelectorAll('link[rel~="stylesheet"][href]')].map((l) => { try { return new URL(l.getAttribute("href"), location.href).href; } catch (e) { return ""; } }).filter(Boolean);
  // 16 Dec (Physioxi): Webflow loads its Google fonts with a script (WebFont.load), which adds the font style sheet only in the browser; the copy had
  // no font file and fell back to a plain sans. The live page's font sheets are read too, and the script's families become a Google Fonts address
  for (const l of document.querySelectorAll('link[rel~="stylesheet"][href*="fonts.googleapis.com"]')) if (!linkHrefs.includes(l.href)) linkHrefs.push(l.href);
  { const wf = raw.match(/WebFont\.load\(\s*\{[\s\S]{0,40}?google\s*:\s*\{\s*families\s*:\s*(\[[^\]]*\])/); if (wf) { try { const fams = JSON.parse(wf[1].replace(/'/g, '"'));
    const u = "https://fonts.googleapis.com/css?family=" + fams.map((f) => String(f).replace(/ /g, "+")).join("%7C"); if (!linkHrefs.some((h) => /fonts\.googleapis\.com/.test(h))) linkHrefs.push(u); } catch (e) {} } }
  const abs = (t, h) => t.replace(/url\(\s*(['"]?)(?!data:|https?:|\/\/|#)([^'")]+)\1\s*\)/g, (m, q, u) => { try { return 'url("' + new URL(u, h).href + '")'; } catch (e) { return m; } });
  const linkCss = (await Promise.all(linkHrefs.map((h) => fetch(h, { credentials: "omit" }).then((r) => (r.ok ? r.text() : "")).then((t) => abs(t, h)).catch(() => "")))).join("\n");
  // builder-only parts: scripts, the badge, the editor bar, iframes, preload links
  body.querySelectorAll('script,noscript,iframe,link,template,#__framer-badge-container,#__framer-editorbar-container,[data-framer-editorbar]').forEach((e) => e.remove());
  const walker = doc.createTreeWalker(body, NodeFilter.SHOW_COMMENT); const comments = []; while (walker.nextNode()) comments.push(walker.currentNode); comments.forEach((c) => c.remove());
  // parts the builder draws only in the browser (its components): their box is empty in the first HTML. They are filled with the finished version from the live page,
  // matched by their class names (the live page shows one width layout; every empty copy of the same component gets it)
  let filled = 0;
  // 16 Dec (Dentelle): a before/after slider's box is NOT empty in the first HTML (a grey frame) but its pictures come only from the script: a box with
  // no picture and no words is filled too when its live twin shows pictures; among several twins the one beside the same words (the card's title) is used
  const near = (n) => { const own = (n.textContent || "").trim(); for (let k = 0, p = n.parentElement; k < 6 && p; k++, p = p.parentElement) { const t = (p.textContent || "").replace(own, "").replace(/\s+/g, " ").trim(); if (t) return t.slice(0, 80); } return ""; };   // the words beside it, not its own
  // 17 Dec (Ledgerly / Accretion Payments box): a part that switches to its second look about 2.5 s after it comes into view (an orange gradient and a third picture layer)
  // is in its FIRST look in the first HTML. The page was walked slowly before this read, so the live twin shows the second look: when the same part (same classes, other
  // "framer-v-" look) has MORE pictures live than in the first HTML, the live version is taken. Parts with the same number of pictures (tab lists that turn by themselves,
  // sliders) are left as they are: their other states are read by the tab step.
  let switched = 0;
  body.querySelectorAll('[class*="framer-v-"]').forEach((e) => {
    const cls = (e.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean); const vs = cls.filter((c) => /^framer-v-/.test(c)); if (!vs.length) return;
    const key = cls.filter((c) => !/^framer-v-/.test(c)); if (!key.length) return;
    const count = (n) => n.querySelectorAll("img,video,canvas,svg").length;
    let live = null; try { const all = [...document.querySelectorAll("." + key.map((c) => CSS.escape(c)).join("."))].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 40 && r.height > 40; }); const k = near(e); live = all.find((x) => near(x) === k) || (all.length === 1 ? all[0] : null); } catch (x) {}
    if (!live) return;
    if ((window.__press || []).some((p) => p.key.join(".") === key.join("."))) return;   // a part with a recorded click look keeps its first look; the click look is added beside it below
    const lv = [...live.classList].filter((c) => /^framer-v-/.test(c)); if (!lv.length || lv.every((c) => vs.includes(c))) return;
    if (count(live) <= count(e)) return;
    e.setAttribute("class", live.getAttribute("class") || ""); e.setAttribute("style", live.getAttribute("style") || ""); e.innerHTML = live.innerHTML; switched++;
  });
  window.__switched = switched;
  // 17 Dec (Ledgerly/Accretion "+" card): a part that changes to another look when it is CLICKED (an empty bar with a plus becomes a task card): the clicked look was recorded on the live
  // page (openPresses); it goes in as a hidden twin right after the first look, and our own script (navmenu.ts) swaps the two on a click
  let pressed = 0;
  (window.__press || []).forEach((p) => { body.querySelectorAll('[class*="framer-v-"]').forEach((e) => {
    const cl = (e.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean); const k = cl.filter((c) => !/^framer-v-/.test(c)).join("."); const v = cl.filter((c) => /^framer-v-/.test(c)).sort().join(" ");
    if (k !== p.key.join(".") || v !== p.base || e.hasAttribute("data-presssrc")) return;
    const alt = e.cloneNode(false); alt.setAttribute("class", p.cls); alt.setAttribute("style", p.style); alt.innerHTML = p.html; alt.setAttribute("data-pressoff", ""); e.setAttribute("data-presssrc", ""); e.after(alt); pressed++; }); });
  window.__pressed = pressed;
  // 17 Dec (Ledgerly/Accretion, the glowing dome under the logo row): the server's first HTML gives a picture a start height (height:3rem) that the page's own script replaces after loading;
  // the copy kept 48 px of a 334 px picture and the dome vanished. A picture whose rendered twin on the live page (same file) is far taller takes the live shape (its width : height ratio)
  const liveShape = {}; document.querySelectorAll("img").forEach((im) => { const r = im.getBoundingClientRect(); if (r.width < 300 || r.height < 60) return; const f = (im.currentSrc || im.src || "").split("?")[0]; if (!f) return; const ih = /(?:^|;)\s*height\s*:\s*([\d.]+)(rem|px)/.exec(im.getAttribute("style") || ""); const mh = ih ? +ih[1] * (ih[2] === "rem" ? 16 : 1) : r.height; if (!liveShape[f]) liveShape[f] = { w: r.width, h: r.height, m: mh }; else { liveShape[f].m = Math.max(liveShape[f].m, mh); if (liveShape[f].w * liveShape[f].h < r.width * r.height) { liveShape[f].w = r.width; liveShape[f].h = r.height; } } });
  let reshaped = 0; body.querySelectorAll("img[style]").forEach((im) => { const st = im.getAttribute("style") || ""; const m = /(?:^|;)\s*height\s*:\s*([\d.]+)(rem|px)\s*(?:;|$)/.exec(st); if (!m) return; const h0 = +m[1] * (m[2] === "rem" ? 16 : 1); const f = (im.getAttribute("src") || "").split("?")[0]; const L = liveShape[f];
    if (!L || L.h < h0 * 2.5 || L.h - h0 < 100) return; im.setAttribute("style", st.replace(/(^|;)\s*height\s*:\s*[\d.]+(?:rem|px)/, "$1height:auto") + ";aspect-ratio:" + Math.round(L.w) + "/" + Math.round(L.h) + ";object-fit:cover"); im.setAttribute("data-grow", String(Math.round(h0))); im.setAttribute("data-grow-max", String(Math.round(Math.max(L.m || 0, L.h)))); reshaped++; });
  window.__reshaped = reshaped;
  body.querySelectorAll('[class*="-container"]').forEach((e) => {
    const bare = !e.querySelector("img,svg,video,canvas,picture") && !(e.textContent || "").trim();
    if (e.children.length && !bare) return;
    const cls = (e.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean); if (!cls.length) return;
    let live = null; try { const all = [...document.querySelectorAll("." + cls.map((c) => CSS.escape(c)).join("."))]; const k = near(e); live = all.find((x) => near(x) === k) || all[0] || null; } catch (x) {}
    if (e.children.length && !(live && live.querySelector("img"))) return;
    if (live && live.children.length) { e.innerHTML = live.innerHTML; filled++;
      // styles the component's script put straight into the browser (css-… classes, no <style> text to copy): written on each part, sizes in % of the box
      const box = live.getBoundingClientRect(); const L = [...live.querySelectorAll("*")], C = [...e.querySelectorAll("*")];
      if (L.length === C.length && box.width > 0 && box.height > 0) L.forEach((x, i) => { if (![...x.classList].some((c) => /^css-/.test(c))) return; const cs = getComputedStyle(x); const st = [];
        const pc = (v, of) => { const n = parseFloat(v); return /px$/.test(v) && of ? +(n / of * 100).toFixed(3) + "%" : v; };
        for (const k of ["position", "top", "left", "right", "bottom", "width", "height", "clip-path", "transform", "object-fit", "object-position", "overflow", "z-index", "display", "opacity", "cursor", "border-radius", "align-items", "justify-content", "flex-direction", "appearance", "margin"]) {
          let v = cs.getPropertyValue(k); if (!v || v === "auto" || v === "none" && k !== "display" || v === "normal") continue;
          if (/^(left|right|width)$/.test(k)) v = pc(v, box.width); else if (/^(top|bottom|height)$/.test(k)) v = pc(v, box.height);
          st.push(k + ":" + v); }
        C[i].setAttribute("style", st.join(";")); });
      if (e.querySelector('input[type="range"]') && e.querySelectorAll("img").length >= 2) e.setAttribute("data-ba", "");   // a before/after slider: our own script drags it
    }
  });
  // FAQ answers read by clicking each question on the live page (openFaqs): put under the same question in every width layout, closed
  for (const f of (window.__faq || [])) for (const h of body.querySelectorAll("h1,h2,h3,h4,h5,h6,p")) {
    if ((h.textContent || "").trim() !== f.q) continue;
    let it = null; for (let p = h.parentElement, k = 0; p && k < 7; p = p.parentElement, k++) if (p.classList.contains(f.cls)) { it = p; break; }
    if (!it) { it = h; for (let k = 0; k < f.depth && it; k++) it = it.parentElement; }
    if (!it || it.querySelector("[data-faq-a]")) continue;
    const box = doc.createElement("div"); box.innerHTML = f.html; const ans = box.firstElementChild; if (!ans) continue;
    ans.setAttribute("data-faq-a", ""); ans.style.height = "0px"; ans.style.overflow = "hidden"; it.appendChild(ans);
  }
  // TABS read by clicking each tab on the live page (openTabs, per width): the region, with every part that changes per tab kept beside it (hidden), replaces
  // its twin in the copy: the twin with the same words, in the width layout that is shown at the width the tabs were read at
  { const hid = {}; const sh0 = new CSSStyleSheet(); try { sh0.replaceSync([...doc.querySelectorAll("style")].map((x) => x.textContent).join("\n").replace(/@import[^;]+;/g, "")); } catch (x) {}
    for (const sh of [sh0]) { const rules = sh.cssRules;
      for (const r of rules) if (r.media && r.cssRules) for (const q of r.cssRules) { const m = (q.selectorText || "").match(/^\.(hidden-[a-z0-9]+)$/); if (m && /none/.test(q.style.display)) (hid[m[1]] = hid[m[1]] || []).push(r.media.mediaText); } }
    const fits = (mt, w) => { const lo = mt.match(/min-width:\s*([\d.]+)px/), hi = mt.match(/max-width:\s*([\d.]+)px/); return (!lo || w >= +lo[1]) && (!hi || w <= +hi[1]); };
    const shownAt = (el, w) => { for (let p = el; p && p !== body; p = p.parentElement) for (const c of p.classList) if (hid[c] && hid[c].some((mt) => fits(mt, w))) return false; return true; };
    const nt = (t) => (t || "").replace(/\s+/g, " ").trim();
    for (const t of (window.__tabs || [])) {
      const all = [...body.querySelectorAll(t.tag)].filter((e) => !e.closest("[data-tabg]") && !e.querySelector("[data-tabg]"));
      // the same words are also the words of every wrapper around it: the innermost one, the one with the same classes first
      const same = all.filter((e) => nt(e.textContent) === t.text && shownAt(e, t.w)); const inner = same.filter((e) => !same.some((x) => x !== e && e.contains(x)));
      // first by the title row (16 Dec, Aigent: a moving graph in the panel made its words differ from the first HTML): the row with the same titles, shown
      // at that width, and up from it as many levels as the region sits above the row
      let byRow = null; if (t.titles && t.titles.length) for (const P of body.querySelectorAll("div,ul,nav")) { const ch = [...P.children]; if (ch.length !== t.titles.length || P.closest("[data-tabg]") || !shownAt(P, t.w)) continue;
        if (!ch.every((c, i) => nt(c.textContent) === t.titles[i])) continue; let R = P; for (let k = 0; k < t.up && R && R.parentElement && !R.parentElement.classList.contains("ssr-variant") && R.parentElement !== body; k++) R = R.parentElement; if (R && R !== body) { byRow = R; break; } }
      const twin = byRow || inner.find((e) => e.getAttribute("class") === t.cls) || inner[0] || all.find((e) => e.getAttribute("class") === t.cls && shownAt(e, t.w));
      (window.__tabPlace = window.__tabPlace || []).push({ w: t.w, byRow: !!byRow, same: same.length, inner: inner.length, twin: !!twin, hid: Object.keys(hid).length, rows: t.titles, up: t.up, tag: t.tag });
      if (!twin) continue;
      const box = doc.createElement("div"); box.innerHTML = t.html; const el = box.firstElementChild; if (el) twin.replaceWith(el);
    } }
  // CSS: every style tag of the first HTML and the ones the live page added (components bring their own), read as one style sheet
  const firstCss = [...doc.querySelectorAll("style")].map((s) => s.textContent); const seenCss = new Set(firstCss);
  const liveCss = [...document.querySelectorAll("style")].map((s) => s.textContent).filter((t) => t && !seenCss.has(t) && !/editorbar|__framer-badge/.test(t.slice(0, 300)));
  const cssText = [linkCss].concat(firstCss, liveCss).join("\n");
  const sheet = new CSSStyleSheet(); try { sheet.replaceSync(cssText.replace(/@import[^;]+;/g, "")); } catch (e) {}
  const USER = /:(hover|focus-visible|focus-within|focus|active|visited|checked|placeholder-shown|target)\b/g;
  const PSEUDO_EL = /::?(before|after|placeholder|selection|marker|first-line|first-letter|-webkit-[a-z-]+|-moz-[a-z-]+)\b(\([^)]*\))?/g;
  const used = (sel) => sel.split(",").some((part) => { const s = part.replace(PSEUDO_EL, "").replace(USER, "").trim() || "*"; try { if (body.querySelector(s) || /^(:root|html|body|\*)\b/.test(s)) return true;
    // a state look (hover, pressed, open, the other tab): written with a state class (framer-v-…) that the page only gets while in that state;
    // kept when the rule matches the page with the state classes left out
    // Webflow's state classes (w--open, w--current, w--tab-active, w--nav-menu-open): set by its script while open or active, so kept the same way
    if (/\.w--[a-z-]+/.test(s)) { const b = s.replace(/\.w--[a-z-]+/g, "").replace(/\s+([>+~])\s*(?=[>+~]|$)/g, " ").trim(); try { return !b || !!body.querySelector(b); } catch (e) { return true; } }
    if (/\.framer-v-/.test(s)) { const b = s.replace(/\.framer-v-[A-Za-z0-9_-]+/g, "").replace(/\s+([>+~])\s*(?=[>+~]|$)/g, " ").trim(); return !!b && !!body.querySelector(b); }
    return false; } catch (e) { return true; } });
  let rulesIn = 0, rulesKept = 0; const out = []; const keyframes = []; const fontFaces = [];
  const walk = (rules, into) => { for (const r of rules) {
    rulesIn++;
    if (r instanceof CSSStyleRule) { if (/editorbar|__framer-badge/.test(r.selectorText)) continue; if (used(r.selectorText)) { into.push(r.cssText); rulesKept++; } }
    else if (r instanceof CSSMediaRule || r instanceof CSSSupportsRule || (window.CSSContainerRule && r instanceof CSSContainerRule)) { const inner = []; walk(r.cssRules, inner); if (inner.length) into.push(r.cssText.slice(0, r.cssText.indexOf("{")) + "{" + inner.join("") + "}"); }
    else if (r instanceof CSSKeyframesRule) keyframes.push([r.name, r.cssText]);
    else if (r instanceof CSSFontFaceRule) fontFaces.push(r.cssText);
    else into.push(r.cssText);
  } };
  walk(sheet.cssRules, out);
  let css = out.join("\n");
  for (const [name, text] of keyframes) if (new RegExp("\\b" + name.replace(/[-]/g, "\\-") + "\\b").test(css)) { css += "\n" + text; rulesKept++; }
  // the families the page uses, also through a variable (15 Dec: Webflow writes font-family: var(--heading-font) with --heading-font: Playfairdisplay, so every font file was dropped and the copy showed Arial)
  // 16 Dec (Physioxi): "font-family: webflow-icons !important" was read as a family named "webflow-icons !important": the icon font was dropped and the slider arrows showed boxes
  const famList = (v) => v.replace(/!\s*important/gi, "").split(",").map((f) => f.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
  const families = new Set([...(css.match(/font-family:\s*([^;}]+)/g) || []).flatMap((m) => famList(m.replace(/font-family:\s*/, ""))),
    ...(css.match(/--[\w-]*font[\w-]*:\s*([^;}]+)/gi) || []).flatMap((m) => famList(m.replace(/^--[\w-]*:\s*/, "")))]);
  const famOf = (f) => { const m = f.match(/font-family:\s*([^;]+)/); return m ? m[1].trim().replace(/^["']|["']$/g, "") : ""; };
  css = fontFaces.filter((f) => families.has(famOf(f))).join("\n") + "\n" + css;
  // WEBFLOW INTERACTIONS (15 Dec): the live page's own animation data (Webflow keeps it in its "ix2" store) becomes our own keyframes (entrances, loops)
  // and plain CSS (hover and click looks), so the copy moves like the reference without Webflow's script
  const IXE = new Map(); const IXH = new Set(); let ixN = 0; const ixCss = [];
  (() => {
    let d = null; try { d = window.Webflow && Webflow.require && Webflow.require("ix2") && Webflow.require("ix2").store.getState().ixData; } catch (x) {}
    if (!d || !d.events || !d.actionLists) return;
    const pageId = document.documentElement.getAttribute("data-wf-page") || "";
    const unit = (u, dflt) => { const s = String(u || dflt || "px").toLowerCase(); return s === "auto" ? "" : s; };
    const rgba = (c) => "rgba(" + (c.rValue ?? 0) + "," + (c.gValue ?? 0) + "," + (c.bValue ?? 0) + "," + (c.aValue ?? 1) + ")";
    const apply = (st, a) => { const c = a.config || {}; const xyz = (key, keep, def, u) => ["x", "y", "z"].map((k, i) => c[k + "Value"] != null ? (u ? [+c[k + "Value"], unit(c[k + "Unit"])] : +c[k + "Value"]) : (st[key] || def)[i]);
      switch (a.actionTypeId) {
        case "TRANSFORM_MOVE": st.mv = xyz("mv", 1, [[0, "px"], [0, "px"], [0, "px"]], 1); break;
        case "TRANSFORM_SCALE": st.sc = xyz("sc", 1, [1, 1, 1]); break;
        case "TRANSFORM_ROTATE": st.ro = xyz("ro", 1, [0, 0, 0]); break;
        case "TRANSFORM_SKEW": st.sk = xyz("sk", 1, [0, 0, 0]); break;
        case "STYLE_OPACITY": st.opacity = String(c.value > 1 ? c.value / 100 : c.value); break;
        case "STYLE_SIZE": if (c.widthValue != null || c.widthUnit === "AUTO") st.width = c.widthUnit === "AUTO" ? "auto" : c.widthValue + unit(c.widthUnit); if (c.heightValue != null || c.heightUnit === "AUTO") st.height = c.heightUnit === "AUTO" ? "auto" : c.heightValue + unit(c.heightUnit); break;
        case "STYLE_TEXT_COLOR": st.color = rgba(c); break;
        case "STYLE_BACKGROUND_COLOR": st["background-color"] = rgba(c); break;
        case "STYLE_BORDER": st["border-color"] = rgba(c); break;
        case "GENERAL_DISPLAY": st.display = c.value; break;
        case "STYLE_FILTER": if (c.filters) st.filter = c.filters.map((f) => f.type + "(" + f.value + String(f.unit || (f.type === "blur" ? "px" : "%")).toLowerCase() + ")").join(" "); break;
        default: return false; }
      return true; };
    const frame = (st) => { const f = {}; for (const k in st) if (!/^(mv|sc|ro|sk)$/.test(k)) f[k] = st[k]; const p = [];
      if (st.mv) p.push("translate3d(" + st.mv.map((v) => v[0] + (v[1] || "px")).join(",") + ")"); if (st.sc) p.push("scale3d(" + st.sc.join(",") + ")");
      if (st.ro) p.push("rotateX(" + st.ro[0] + "deg) rotateY(" + st.ro[1] + "deg) rotateZ(" + st.ro[2] + "deg)"); if (st.sk) p.push("skew(" + st.sk[0] + "deg," + st.sk[1] + "deg)");
      if (p.length) f.transform = p.join(" "); return f; };
    const EASE = { "": "ease", ease: "ease", linear: "linear", easeIn: "ease-in", easeOut: "ease-out", easeInOut: "ease-in-out", inQuad: "cubic-bezier(0.55,0.085,0.68,0.53)", outQuad: "cubic-bezier(0.25,0.46,0.45,0.94)", inOutQuad: "cubic-bezier(0.455,0.03,0.515,0.955)", outCubic: "cubic-bezier(0.215,0.61,0.355,1)", outQuart: "cubic-bezier(0.165,0.84,0.44,1)", outQuint: "cubic-bezier(0.23,1,0.32,1)", outExpo: "cubic-bezier(0.19,1,0.22,1)", outBack: "cubic-bezier(0.175,0.885,0.32,1.275)", inOutCubic: "cubic-bezier(0.645,0.045,0.355,1)" };
    // which element(s) an action item moves, from the element the event belongs to
    const targets = (a, owner) => { const t = (a.config || {}).target; if (t === true || !t || t.useEventTarget === true) return { key: "", els: owner ? [owner] : [] };
      if (t.useEventTarget === "CHILDREN" && t.selector) return { key: " " + t.selector, els: owner ? [...owner.querySelectorAll(t.selector)] : [] };
      if (t.id) { const w = String(t.id).split("|").pop(); const el = body.querySelector('[data-w-id="' + w + '"]'); return el ? { key: "#" + w, els: [el], el } : null; }
      if (t.selector && !t.useEventTarget) return { key: "*" + t.selector, els: [...body.querySelectorAll(t.selector)] };
      return null; };
    // a list played through: per target, its frames (offset 0..1, easing per step) and the whole time
    const timeline = (list, owner) => { const groups = list.actionItemGroups || []; const per = new Map(); let total = 0; const steps = [];
      groups.forEach((g, gi) => { const first = gi === 0 && list.useFirstGroupAsInitialState; const dur = first ? 0 : Math.max(0, ...g.actionItems.map((a) => (a.config.delay || 0) + (a.config.duration || 0)));
        steps.push({ at: total, dur, ease: EASE[(g.actionItems[0] && g.actionItems[0].config.easing) || ""] || "ease", items: g.actionItems }); total += dur; });
      const states = new Map(); const get = (k) => { if (!states.has(k)) states.set(k, {}); return states.get(k); };
      for (const s of steps) { for (const a of s.items) { const tg = targets(a, owner); if (!tg) continue; if (!per.has(tg.key)) per.set(tg.key, { tg, frames: [] }); apply(get(tg.key), a); }
        for (const [k, p] of per) p.frames.push({ at: s.at + s.dur, st: JSON.parse(JSON.stringify(get(k))), ease: s.ease }); }
      return { per, total, init: !!list.useFirstGroupAsInitialState }; };
    const owners = (ev) => { const t = ev.target || {}; if (t.appliesTo === "CLASS" && t.selector) return { sel: t.selector, els: [...body.querySelectorAll(t.selector)] };
      const id = String(t.id || ""); const pg = id.split("|")[0]; if (pageId && id.includes("|") && pg !== pageId) return null; const w = id.split("|").pop(); const el = w && body.querySelector('[data-w-id="' + w + '"]'); return el ? { el, els: [el] } : null; };
    const mark = (el) => { if (!el.getAttribute("data-ix")) el.setAttribute("data-ix", String(ixN++)); return '[data-ix="' + el.getAttribute("data-ix") + '"]'; };
    const decl = (f) => Object.keys(f).map((k) => k + ":" + f[k]).join(";");
    const byPair = new Map();   // hover looks: the "on" list and the "off" list of one owner
    const clickItems = [];      // click looks: every list's end state per moved part, sorted out below
    const slideItems = [];      // active-slide looks
    for (const ev of Object.values(d.events)) {
      const list = d.actionLists[ev.action && ev.action.config && ev.action.config.actionListId]; if (!list) continue; const ty = ev.eventTypeId;
      if (ty === "SCROLL_INTO_VIEW" || ty === "PAGE_FINISH" || ty === "PAGE_START") {
        const o = owners(ev); if (!o) continue; const loop = !!(ev.config && ev.config.loop) || /loop/i.test(list.title || "");
        for (const owner of o.els) { const { per, total } = timeline(list, owner); if (!total) continue;
          for (const [, p] of per) { if (p.frames.length < 2) continue; const k = p.frames.map((f, i) => Object.assign(frame(f.st), { offset: Math.min(1, f.at / total), easing: (p.frames[i + 1] || f).ease }));
            k.forEach((f) => { for (const q in k[k.length - 1]) if (!(q in f)) f[q] = q === "transform" ? "none" : k[0][q] ?? ""; });
            for (const el of p.tg.els) if (!IXE.has(el)) IXE.set(el, { o: 0, t: "", k, d: total, dl: (ev.action.config.delay || 0), l: loop, p: ty !== "SCROLL_INTO_VIEW" }); } }
      } else if (ty === "MOUSE_CLICK" || ty === "MOUSE_SECOND_CLICK") {
        const o = owners(ev); if (!o) continue;
        for (const owner of o.els) { const tl = timeline(list, owner);
          for (const [k, p] of tl.per) { const last = p.frames[p.frames.length - 1]; if (!last) continue;
            const T = k[0] === "*" ? k.slice(1) : k[0] === "#" ? mark(p.tg.el) : k === "" ? mark(owner) : mark(owner) + k;
            clickItems.push({ T, els: p.tg.els, owner, end: frame(last.st), init: tl.init ? frame(p.frames[0].st) : null, second: ty === "MOUSE_SECOND_CLICK", dur: Math.round(tl.total) || 400, ease: last.ease }); } }
      } else if (ty === "SLIDER_ACTIVE" || ty === "SLIDER_INACTIVE") {
        // a look the ACTIVE slide has (Spabes: the text panel shows on the current card only): CSS on [data-wfk-active], which our slider script sets
        const o = owners(ev); if (!o) continue;
        for (const owner of o.els) { const tl = timeline(list, owner); const os = mark(owner);
          for (const [k, p] of tl.per) { const last = p.frames[p.frames.length - 1]; if (!last || !(k === "" || k[0] === " ")) continue;
            slideItems.push({ key: os + k, own: os, sub: k, els: p.tg.els, end: frame(last.st), init: tl.init ? frame(p.frames[0].st) : null, on: ty === "SLIDER_ACTIVE", dur: Math.round(tl.total) || 400, ease: last.ease }); } }
      } else if (/^(MOUSE_OVER|MOUSE_OUT)$/.test(ty)) {
        const o = owners(ev); if (!o) continue; const click = false; const on = ty === "MOUSE_OVER";
        for (const owner of (o.sel ? [o.els[0]].filter(Boolean) : o.els)) { const key = (o.sel || mark(owner)) + (click ? "|c" : "|h"); if (!byPair.has(key)) byPair.set(key, { base: o.sel || mark(owner), click, owner, on: null, off: null, all: o.els });
          const pr = byPair.get(key); const tl = timeline(list, owner); if (on) pr.on = tl; else pr.off = tl; }
      }
    }
    for (const pr of byPair.values()) { if (!pr.on) continue; 
      for (const [k, p] of pr.on.per) { const last = p.frames[p.frames.length - 1]; if (!last) continue; const onF = frame(last.st);
        const offP = pr.off && pr.off.per.get(k); if (!offP && p.frames.length < 2) continue; const offF = pr.on.init ? frame(p.frames[0].st) : offP ? frame(offP.frames[offP.frames.length - 1].st) : frame(p.frames[0].st);
        const tsel = k === "" ? "" : k[0] === " " ? k : null; const props = Object.keys(onF); if (!props.length) continue;
        const dur = Math.round(pr.on.total) || 400; const ease = last.ease;
        const state = pr.click ? pr.base + "[data-ix-on]" : pr.base + ":hover";
        if (tsel !== null) { ixCss.push(pr.base + tsel + "{" + decl(offF) + ";transition:" + props.map((q) => q + " " + dur + "ms " + ease).join(",") + "}", state + tsel + "{" + decl(onF) + "}"); }
        else { const el = p.tg.el || p.tg.els[0]; if (!el) continue; const ts = k[0] === "*" ? k.slice(1) : mark(el);
          ixCss.push(ts + "{" + decl(offF) + ";transition:" + props.map((q) => q + " " + dur + "ms " + ease).join(",") + "}", "body:has(" + state + ") " + ts + "{" + decl(onF) + "}"); }
        for (const el of tsel === null ? p.tg.els : pr.all.flatMap((ow) => tsel ? [...ow.querySelectorAll(tsel.trim())] : [ow])) IXH.add(el); } }   // every owner's parts (a class look applies to all of them)
    // CLICKS (15 Dec: a side panel opened by one button and closed by another; the template's own "out" list was a copy of its "in" list, so its end
    // state, taken as the resting look, kept the panel open): the resting look is the state the page STARTS in; a click whose end state is that
    // resting look closes, any other opens. Open = a word on <body data-ix-on>, so a separate close button can take it away.
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b); const byT = new Map();
    for (const it of clickItems) { if (!byT.has(it.T)) byT.set(it.T, []); byT.get(it.T).push(it); }
    let ck = 0;
    for (const [T, items] of byT) { const rest = (items.find((i) => i.init) || {}).init || (items.find((i) => i.second) || {}).end; if (!rest) continue;
      const openers = items.filter((i) => !same(i.end, rest)); if (!openers.length) continue; const on = openers[0].end; const K = "c" + ck++;
      const props = Object.keys(on).filter((q) => q !== "display"); const tr = props.map((q) => q + " " + openers[0].dur + "ms " + openers[0].ease).join(",");
      ixCss.push(T + "{" + decl(rest) + (tr ? ";transition:" + tr : "") + "}", 'body[data-ix-on~="' + K + '"] ' + T + "{" + decl(on) + "}");
      for (const i of items) { if (same(i.end, rest)) { if (!i.owner.getAttribute("data-ix-open")) i.owner.setAttribute("data-ix-close", K); } else if (!i.second) i.owner.setAttribute("data-ix-open", K); }
      for (const i of items) for (const el of i.els.length ? i.els : [...body.querySelectorAll(T)]) IXH.add(el); }
    const byS = new Map(); for (const it of slideItems) { if (!byS.has(it.key)) byS.set(it.key, []); byS.get(it.key).push(it); }
    for (const [key, items] of byS) { const on = items.find((i) => i.on); if (!on) continue; const offI = items.find((i) => !i.on); const rest = on.init || (offI && offI.end); if (!rest) continue;
      const props = Object.keys(on.end).filter((q) => q !== "display"); const tr = props.map((q) => q + " " + on.dur + "ms " + on.ease).join(",");
      ixCss.push(key + "{" + decl(rest) + (tr ? ";transition:" + tr : "") + "}", on.own + "[data-wfk-active]" + on.sub + ", .w-slide[data-wfk-active] " + key + "{" + decl(on.end) + "}");
      for (const i of items) for (const el of i.els) IXH.add(el); }
  })();
  if (ixCss.length) css += "\n/* the template's own hover and click looks */\n" + ixCss.join("\n");
  // attributes the kept CSS uses in selectors stay; other builder attributes go
  const cssAttrs = new Set((css.match(/\[([a-zA-Z-]+)/g) || []).map((m) => m.slice(1).toLowerCase()));
  const KEEP = /^(class|id|href|src|alt|title|type|name|value|placeholder|role|for|rows|cols|required|checked|disabled|selected|multiple|width|height|viewbox|d|fill|fill-opacity|stroke-opacity|stroke-dasharray|stroke-dashoffset|stroke|stroke-width|stroke-linecap|stroke-linejoin|fill-rule|clip-rule|cx|cy|r|rx|ry|x|y|x1|x2|y1|y2|points|transform|opacity|offset|stop-color|stop-opacity|gradientunits|gradienttransform|preserveaspectratio|xmlns|xmlns:xlink|xlink:href|style|loading|decoding|tabindex|target|rel|colspan|rowspan|dir|lang|aria-[a-z-]+|data-appear|data-enter|data-ix-open|data-ix-close|data-autoplay|data-delay|data-duration|data-infinite|data-w-tab|data-ba|data-faq-a|data-tabg|data-tabauto|data-swg|data-swbtn|data-swc0|data-swc1|data-sws0|data-sws1|data-swn|data-swt1|data-tabbtn|data-tabf|data-tabk|data-tabh|data-tabc\w+|data-tabo\w+|data-tabs\w+|pathlength|data-svgdraw|data-draw|data-grow|data-grow-max)$/i;
  let elements = 0; const enters = [];
  body.querySelectorAll("*").forEach((e) => {
    elements++;
    // a part the builder writes hidden (opacity 0, moved down) waits for its script to bring it in on scroll: that start state becomes an entrance our script plays
    const ixe = IXE.get(e); if (ixe) { enters.push(ixe); e.setAttribute("data-enter", String(enters.length - 1)); e.setAttribute("style", (e.getAttribute("style") || "").replace(/(^|;)\s*(opacity|transform|will-change|width|height|-webkit-transform|-moz-transform|-ms-transform|transform-style)\s*:[^;]*/g, "")); }
    else if (IXH.has(e)) e.setAttribute("style", (e.getAttribute("style") || "").replace(/(^|;)\s*(opacity|transform|will-change|width|height|color|background-color|border-color|filter|display|-webkit-transform|-moz-transform|-ms-transform)\s*:[^;]*/g, ""));
    const st0 = ixe || IXH.has(e) ? "" : e.getAttribute("style") || ""; const op = st0.match(/(?:^|;)\s*opacity\s*:\s*([\d.]+)/); const tfm = st0.match(/(?:^|;)\s*transform\s*:\s*([^;]+)/);
    // 16 Dec (Aigent "Start building free"): an empty glow INSIDE a button, hidden at rest, is the button's hover light, not an entrance. As an entrance it
    // came in fully and without its centring shift, and a purple blur covered the button's words. It keeps its hidden state and its shift
    // 16 Dec (Ledgerly from Accretion, phone): the tab rows are clickable DIVs (tabindex, no <a>/<button>); their hidden tap highlight became a solid
    // olive block. An empty, picture-less, unmoved opacity-0 box is a highlight on any clickable thing, or a fill with nothing to bring in: never an entrance
    const emptyBox = !(e.textContent || "").trim() && !e.querySelector?.("img,svg,video,picture,canvas");
    // 16 Dec (Ledgerly rebuild): inside a tab title row an opacity of 0 is the CLOSED look (the description of a closed tab); as an entrance it faded
    // in and every closed row showed its description. The tab script owns those looks
    const inTabRow = !!e.closest?.("[data-tabbtn]");
    const hoverGlow = inTabRow || op && +op[1] < 0.05 && emptyBox && (!!e.closest?.("a,button,[role=button],[role=tab],[tabindex]") || !tfm || tfm[1].trim() === "none");
    if (!e.hasAttribute("data-framer-appear-id") && op && +op[1] < 0.05 && !hoverGlow) { enters.push({ o: +op[1], t: tfm && tfm[1].trim() !== "none" ? tfm[1].trim() : "" }); e.setAttribute("data-enter", String(enters.length - 1)); e.setAttribute("style", st0.replace(/(^|;)\s*(opacity|transform|will-change)\s*:[^;]*/g, "")); }
    const ap = e.getAttribute("data-framer-appear-id"); if (ap) { e.setAttribute("data-appear", ap); const st = e.getAttribute("style") || "";
      // 16 Dec (Dentelle): a part centred by left:50% + translateX(-50%) keeps that shift; without it the nav bar sat half off the screen
      const ctr = (((st.match(/(?:^|;)\s*transform\s*:\s*([^;]+)/) || [])[1] || "").match(/translate[XY]?\(\s*-50%[^)]*\)/g) || []).join(" ");
      e.setAttribute("style", st.replace(/(^|;)\s*(opacity|transform|will-change)\s*:[^;]*/g, "") + (ctr ? ";transform:" + ctr + ";--center:" + ctr : "")); }
    for (const a of [...e.attributes]) if (!KEEP.test(a.name) && !cssAttrs.has(a.name.toLowerCase())) e.removeAttribute(a.name);
    if (e.tagName === "IMG") { e.removeAttribute("srcset"); e.removeAttribute("sizes"); }
    if (e.getAttribute("style") === "") e.removeAttribute("style");
  });
  // SCROLL TEXT REVEAL: text the live page split into letters (".char") that start faint and light up while it scrolls past: marked data-reveal="start opacity"
  const norm = (t) => (t || "").replace(/\s+/g, " ").trim(); let reveals = 0;
  const split = [...new Set([...document.querySelectorAll(".char")].map((c) => c.closest("p,h1,h2,h3,h4,h5,h6,span[class],div[class]")).filter(Boolean))];
  for (const p of split) {
    const ops = [...p.querySelectorAll(".char")].map((c) => +getComputedStyle(c).opacity); const lo = Math.min(...ops);
    const start = +((p.querySelector(".char")?.getAttribute("style") || "").match(/opacity:\s*([\d.]+)/)?.[1] ?? lo);
    if (!(start < 0.9)) continue;
    const cls = p.getAttribute("class"), txt = norm(p.textContent);
    const twin = [...body.querySelectorAll(p.tagName)].find((x) => x.getAttribute("class") === cls && norm(x.textContent) === txt && !x.hasAttribute("data-reveal"));
    if (twin) { twin.setAttribute("data-reveal", String(start)); reveals++; }
  }
  // readable names instead of the builder's: classes by section and job (s3-title-2), tokens by kind (--color-3), the builder's text variables and data attributes without its name
  const top = [...body.querySelectorAll("section,header,footer")].filter((e) => !e.parentElement.closest("section,header,footer"));
  const secOf = (e) => { const t = e.closest("section,header,footer"); let r = t; while (r && r.parentElement && r.parentElement.closest("section,header,footer")) r = r.parentElement.closest("section,header,footer"); const i = top.indexOf(r); return i < 0 ? "p" : "s" + (i + 1); };
  const roleOf = (e) => { const t = e.tagName.toLowerCase(); if (/^h[1-6]$/.test(t)) return "title"; if (t === "p") return "text"; if (t === "a") return "link"; if (t === "button") return "btn"; if (t === "img") return "img"; if (t === "nav") return "nav"; if (t === "svg") return "icon"; if (t === "section" || t === "header" || t === "footer") return t === "section" ? "sec" : t; if (t === "span") return "span"; return e.children.length > 1 ? "group" : "box"; };
  const rename = {}; const count = {};
  const nameFor = (old, e) => {
    if (rename[old]) return rename[old];
    let n;
    if (old === "framer-text") n = "txt";
    else if (/^framer-styles-preset-/.test(old)) n = "type-" + (count.type = (count.type || 0) + 1);
    else if (old === "ssr-variant") n = "bp";
    else if (/^hidden-/.test(old)) n = "hide-" + (count.hide = (count.hide || 0) + 1);
    else if (/-container$/.test(old)) n = secOf(e) + "-part-" + (count[secOf(e) + "p"] = (count[secOf(e) + "p"] || 0) + 1);
    else { const k = secOf(e) + "-" + roleOf(e); n = k + "-" + (count[k] = (count[k] || 0) + 1); }
    rename[old] = n; return n;
  };
  const BUILT = /^(framer-[A-Za-z0-9_-]+|ssr-variant|hidden-[a-z0-9]+)$/;
  body.querySelectorAll("[class]").forEach((e) => { const cl = (e.getAttribute("class") || "").split(/\s+/).filter(Boolean); e.setAttribute("class", cl.map((c) => (BUILT.test(c) ? nameFor(c, e) : c)).join(" ")); });
  // a tab's look per tab (data-tabc…, openTabs): its classes named the same way
  body.querySelectorAll("[data-tabcd]").forEach((e) => { for (const a of [...e.attributes]) if (/^data-tabc\w+$/.test(a.name)) e.setAttribute(a.name, a.value.split(/\s+/).filter(Boolean).map((c) => (BUILT.test(c) ? nameFor(c, e) : c)).join(" ")); });
  // a switch's two looks (data-swc0/1, openSwitches): named the same way
  body.querySelectorAll("[data-swc0]").forEach((e) => { for (const a of ["data-swc0", "data-swc1"]) { const v = e.getAttribute(a); if (v !== null) e.setAttribute(a, v.split(/\s+/).filter(Boolean).map((c) => (BUILT.test(c) ? nameFor(c, e) : c)).join(" ")); } });
  // classes only the CSS names (a state or a width variant): named too, so no builder name is left
  (css.match(/\.(framer-[A-Za-z0-9_-]+|hidden-[a-z0-9]+)(?![\w-])/g) || []).forEach((m) => { const c = m.slice(1); if (!rename[c]) rename[c] = (/^hidden-/.test(c) ? "hide-" : "state-") + (count.x = (count.x || 0) + 1); });
  const esc = (x) => x.replace(/[-]/g, "\\-");
  css = css.replace(/\.(framer-[A-Za-z0-9_-]+|ssr-variant|hidden-[a-z0-9]+)(?![\w-])/g, (m, c) => "." + (rename[c] || c));
  // tokens: --token-xxx by what they hold
  const tokens = {}; let ci = 0, oi = 0;
  (css.match(/--token-[A-Za-z0-9_-]+\s*:\s*[^;}]+/g) || []).forEach((d) => { const [k, v] = [d.slice(0, d.indexOf(":")).trim(), d.slice(d.indexOf(":") + 1).trim()]; if (tokens[k]) return; tokens[k] = /^(#|rgb|hsl|color\()/i.test(v) ? "--color-" + (++ci) : "--token-" + (++oi); });
  const tokRe = /--token-[A-Za-z0-9_-]+/g; const tok = (t) => t.replace(tokRe, (m) => tokens[m] || m);
  css = tok(css).replace(/--framer-/g, "--t-").replace(/data-framer-/g, "data-");
  body.querySelectorAll("[style]").forEach((e) => e.setAttribute("style", tok(e.getAttribute("style")).replace(/--framer-/g, "--t-")));
  body.querySelectorAll("*").forEach((e) => { for (const a of [...e.attributes]) if (/^data-framer-/.test(a.name)) { e.setAttribute(a.name.replace(/^data-framer-/, "data-"), a.value); e.removeAttribute(a.name); } });
  // SCRIPT-DRAWN PARTS (15 Dec, Agenciex): the template's own script closes its loading screen and draws some parts on a canvas. The copy has none of
  // that script, so (1) a loading screen the live page no longer shows is taken out (it stayed at "00%" over the hero), and (2) a part the live page
  // draws on a canvas, whose items sit in a hidden list for screen readers, shows that list as our own strip of cards (own CSS and JS: data-own-band)
  const shownLive = (cls) => [...document.getElementsByClassName(cls)].some((x) => { const r = x.getBoundingClientRect(); const c = getComputedStyle(x); return r.width > 2 && r.height > 2 && c.display !== "none" && c.visibility !== "hidden" && +c.opacity > 0.05; });
  const ownCls = (el) => [...el.classList].filter((c) => !/^(framer-|ssr-|s\d+-|p-|txt$|type-)/.test(c));
  const loaders = [...body.querySelectorAll('[role="status"], [class*="preload" i], [class*="loader" i], [class*="intro" i], [class*="splash" i]')].filter((el) => {
    const st = (el.getAttribute("style") || "") + " " + (el.parentElement?.getAttribute("style") || ""); const lab = (el.getAttribute("aria-label") || "") + " " + el.textContent;
    const looks = /load/i.test(lab) || /\b0?0\s*%/.test(el.textContent || "") || /z-index:\s*\d{4}/.test(st) || /position:\s*fixed/.test(st);
    // labelled "Loading" or showing a 0% counter: it can never close in the copy, whatever the live page shows at capture time (it may still be loading)
    const sure = /load/i.test(el.getAttribute("aria-label") || "") || /\b0?0\s*%/.test(el.textContent || "");
    const cls = ownCls(el); return looks && (sure || (cls.length ? !cls.some(shownLive) : true)) && !el.querySelector("h1,h2,h3,p a,nav"); });
  let loadersGone = 0; for (const el of loaders) { for (const c of ownCls(el)) body.querySelectorAll("." + CSS.escape(c)).forEach((x) => { x.remove(); loadersGone++; }); if (el.isConnected) { el.remove(); loadersGone++; } }
  let bands = 0;
  for (const cv of document.querySelectorAll("canvas")) { const r = cv.getBoundingClientRect(); if (r.width < 300 || r.height < 200) continue;
    let host = cv.parentElement; while (host && !host.getAttribute("aria-label") && !host.id && host !== document.body) host = host.parentElement; if (!host || host === document.body) continue;
    const sel = host.getAttribute("aria-label") ? '[aria-label="' + host.getAttribute("aria-label").replace(/"/g, '\\"') + '"]' : "#" + CSS.escape(host.id);
    const mine = body.querySelector(sel); if (!mine) continue;
    const hid = [...mine.querySelectorAll("div,ul,nav")].find((d) => /clip-path:\s*inset\(50%\)|width:\s*1px;\s*height:\s*1px/.test(d.getAttribute("style") || "") && d.querySelectorAll("a img, li img").length >= 3);
    if (!hid) continue; hid.setAttribute("style", "");
    // the strip is the lowest element that holds every card (the cards may sit in a list or a wrapper inside the hidden block)
    const cards = [...hid.querySelectorAll("a")].filter((a) => a.querySelector("img")); let row = cards[0].parentElement; while (row !== hid && !cards.every((c) => row.contains(c))) row = row.parentElement;
    for (const c of cards) for (let n = c.parentElement; n && n !== row; n = n.parentElement) n.setAttribute("style", "display:contents");
    row.setAttribute("data-own-band", ""); mine.appendChild(row); bands++;   // straight under the showcase, so it spans it (inside, it sat in a 320px box)
    mine.querySelectorAll("div").forEach((d) => { if (!d.children.length && !d.textContent.trim() && /z-index:\s*\d{3,}/.test(d.getAttribute("style") || "")) d.remove(); });   // the empty layer the canvas was drawn in
  }
  // 17 Dec (Ledgerly): the real page's "Smart automation" pills and "Performance" rays are drawn on canvases, so the copy had empty cards. Each canvas still in the
  // copy is read as a PNG and shown as a picture (the flow then rebuilds pictures that carry words as code, like the other app screens)
  const canvasPics = {};
  { const liveCv = [...document.querySelectorAll("canvas")], copyCv = [...body.querySelectorAll("canvas")];
    // the copy keeps one canvas per screen-size variant (hide-N copies), the live page only the one for this width: V copies per live canvas, in order
    const V = liveCv.length ? Math.floor(copyCv.length / liveCv.length) : 0;
    if (V >= 1) liveCv.forEach((cv, k) => { const r = cv.getBoundingClientRect(); if (r.width < 120 || r.height < 60 || !copyCv[k * V]?.isConnected) return;
      try { const u = cv.toDataURL("image/png"); const t = document.createElement("canvas"); t.width = 24; t.height = 24; const x = t.getContext("2d"); x.drawImage(cv, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data; let ink = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) ink++; if (ink < 12 || u.length < 1500) return;
        const url = "https://canvas.local/" + k + ".png"; canvasPics[url] = u; const im = doc.createElement("img"); im.setAttribute("src", url); im.setAttribute("alt", ""); im.setAttribute("width", String(Math.round(r.width))); im.setAttribute("height", String(Math.round(r.height))); im.setAttribute("data-canvas", String(k)); im.setAttribute("style", "display:block;width:100%;height:100%;object-fit:contain");
        for (let j = 0; j < V; j++) { const tgt = copyCv[k * V + j]; if (!tgt) continue; const im2 = j ? im.cloneNode(true) : im; tgt.replaceWith(im2); } } catch (e) { /* a canvas the page does not let us read stays as it was */ } }); }
  if (bands) { const st = doc.createElement("style"); st.textContent = "[data-own-band]{position:absolute!important;left:0!important;right:0!important;top:50%!important;bottom:auto!important;transform:translateY(-50%)!important;display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:flex-start!important;max-width:none!important;gap:20px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;padding:0 6vw;cursor:grab;z-index:3;clip-path:none!important;width:auto!important;height:auto!important;white-space:normal!important}[data-own-band]::-webkit-scrollbar{display:none}[data-own-band]>*{flex:0 0 auto}[data-own-band] a{position:relative!important;display:flex!important;flex-direction:column;gap:10px;width:min(240px,62vw)!important;height:auto!important;text-decoration:none}[data-own-band] a>div:first-child{position:relative!important;width:100%!important;aspect-ratio:3/4;height:auto!important;border-radius:14px;overflow:hidden;transition:transform .5s cubic-bezier(.2,.7,.2,1)}[data-own-band] a:hover>div:first-child{transform:scale(1.03)}[data-own-band] a>div:not(:first-child){position:relative!important;transform:none!important;inset:auto!important;width:auto!important;height:auto!important;white-space:nowrap}[data-own-band] a>div:not(:first-child) *{width:auto!important;max-width:none!important;white-space:nowrap}[data-own-band] li{list-style:none}[data-own-band].own-ring-on{inset:0!important;top:0!important;transform:none!important;overflow:visible!important;padding:0!important;perspective:1500px;display:block!important}.own-ring{position:absolute;left:0;right:0;top:0;bottom:0;transform-style:preserve-3d;will-change:transform}.own-ring a{transform-style:preserve-3d}"; body.prepend(st); }
  // TEXT SLOTS: every piece of text becomes {{tN}} in the page (the client's words go there; the reference's text is kept beside it only to tell the job and length)
  const slots = []; const DEMO_OWN = /^(framer-|ssr-|hidden-|__framer|svgContainer|s\d+-|p-|txt$|type-|bp$|hide-|state-)/;
  // 16 Dec (Physioxi): on a Webflow or plain HTML page every class is the template's own, so every text was taken as a demo card's (the hero, the footer…);
  // a demo is a part with its own classes inside a Framer page only
  const framerPage = !!body.querySelector('[class*="framer-"]');
  const demoOf = (el) => { if (!framerPage) return ""; let r = null; for (let n = el; n && n !== body; n = n.parentElement) if ([...n.classList].some((c) => !DEMO_OWN.test(c))) r = n; return r ? [...r.classList].filter((c) => !DEMO_OWN.test(c)).sort().join(".") : ""; };
  const tw = doc.createTreeWalker(body, NodeFilter.SHOW_TEXT); const tnodes = []; while (tw.nextNode()) tnodes.push(tw.currentNode);
  for (const t of tnodes) {
    const v = t.nodeValue; // 16 Dec (Accretion): an SVG's own <style> is lower case ("style"), so its CSS ".cls-1 { stroke… }" became a text slot for the writer
    if (!v || !v.trim() || /^(style|script|noscript)$/i.test(t.parentElement?.tagName || "") || /^\s*[.#@\w-][^{]*\{[^}]*:[^}]*\}\s*$/.test(v)) continue;
    const el = t.parentElement; const h = el.closest("h1,h2,h3,h4,h5,h6"); const link = el.closest("a,button");
    const id = "t" + (slots.length + 1);
    slots.push({ id, ref: v.trim(), sec: secOf(el), job: h ? h.tagName.toLowerCase() : link ? "action" : el.closest("label,small") || v.trim().length < 24 ? "label" : "text", demo: demoOf(el) });
    t.nodeValue = v.replace(v.trim(), "{{" + id + "}}");
  }
  // LOGO: the home link of the top bar and the footer (pictures or drawings inside it) is the reference's logo: it becomes {{logo}} (the client's logo or name)
  // the logo: a home link with a picture in it. 15 Dec: Webflow's logo links to the page's own address ("/home-page/home") with class w-nav-brand, so it stayed the template's logo
  const here = location.pathname.replace(/\/$/, "") || "/";
  const isHome = (a) => { const h = (a.getAttribute("href") || "").split("#")[0]; let p = ""; try { p = new URL(h || ".", location.href).pathname.replace(/\/$/, "") || "/"; } catch (e) {} return h === "" || h === "#" || p === "/" || p === here || /(^|[\s_-])(brand|logo)/i.test((a.getAttribute("class") || "") + " " + (a.getAttribute("aria-label") || "")) || /home/i.test(a.getAttribute("aria-label") || ""); };
  // only the FIRST such link of each bar (header / nav / footer) is the logo: social icons that link to "#" are not (15 Dec: they all became the logo)
  const bars = new Set(); const named = (a) => /(^|[\s_-])(brand|logo)/i.test((a.getAttribute("class") || "") + " " + (a.getAttribute("aria-label") || ""));
  let logos = 0; const homeLinks = [...body.querySelectorAll("a[href]")].filter((a) => {
    const bar = a.closest("header,nav,footer,[class*='s1-'],[class^='p-'],[class*='navbar'],[class*='footer']"); if (!bar || !a.querySelector("svg,img")) return false;
    const h = (a.getAttribute("href") || "").trim(); if (!named(a) && (h === "#" || /social|icon|instagram|facebook|twitter|linkedin|youtube/i.test((a.getAttribute("class") || "") + h))) return false;
    // 16 Dec (MedSpa Glow): the footer's X icon linked to the home page and became the logo. A small picture among other icon-only links is a social icon
    const pic = a.querySelector("svg,img"), pr = pic.getBoundingClientRect(), iconOnly = (x) => x.querySelector("svg,img") && !(x.textContent || "").trim();
    if (!named(a) && pr.height <= 32 && pr.width <= 40 && iconOnly(a)) { let row = a.parentElement; for (let k = 0; k < 4 && row && row.querySelectorAll("a[href]").length < 2; k++) row = row.parentElement;
      if (row && [...row.querySelectorAll("a[href]")].filter((x) => x !== a && iconOnly(x)).length >= 1) return false; }
    if (!isHome(a) || bars.has(bar)) return false; bars.add(bar); return true; });
  for (const a of homeLinks) { a.querySelectorAll("svg,img").forEach((g, i) => { if (i === 0) { const sp = doc.createElement("span"); sp.className = "logo"; sp.textContent = "{{logo}}"; g.replaceWith(sp); } else g.remove(); }); logos++; }
  // PICTURES: photos (not drawings) get an id for the client's photo
  const pics = []; body.querySelectorAll("img").forEach((im) => { const src = im.getAttribute("src") || ""; if (/\.svg(\?|$)/i.test(src)) return; const id = "i" + (pics.length + 1); im.setAttribute("data-pic", id); 
    // its shape as shown on the live page (15 Dec: Webflow writes no width/height, so a portrait hero photo got a landscape stock photo that filled only the top of its oval)
    let w = +(im.getAttribute("width") || 0), h = +(im.getAttribute("height") || 0);
    // 16 Dec: a script-drawn picture has its own ?size query, so the same file is also found without it
    try { const base = src.split("?")[0]; const imgs = [...document.querySelectorAll("img")]; const live = imgs.find((x) => x.getAttribute("src") === src) || imgs.find((x) => (x.getAttribute("src") || "").split("?")[0] === base && x.getBoundingClientRect().width > 8); const r = live && live.getBoundingClientRect(); if (r && r.width > 8 && r.height > 8) { w = Math.round(r.width); h = Math.round(r.height); } } catch (x) {}
    pics.push({ id, sec: secOf(im), alt: im.getAttribute("alt") || "", w, h, ref: src.split("?")[0] }); });
  // ACTION COLOUR: classes of the live page's filled buttons (a coloured ground on a link or button, or on the layer right behind its text); the client's main colour goes there
  // the main buttons: among filled links and buttons, the fill that stands out most from the page (darkest or most colourful); a class counts only if no other element has it (so "Log in" with its grey fill keeps its own colour)
  const pageBg = getComputedStyle(document.body).backgroundColor;
  const rgbOf = (c) => (c.match(/[\d.]+/g) || []).map(Number); const lumOf = (m) => m[0] * 0.3 + m[1] * 0.59 + m[2] * 0.11; const satOf = (m) => Math.max(m[0], m[1], m[2]) - Math.min(m[0], m[1], m[2]);
  const pb = rgbOf(pageBg); const fills = [];
  for (const a of document.querySelectorAll("a,button")) for (const e of [a, ...a.children]) { const bg = getComputedStyle(e).backgroundColor; const m = rgbOf(bg); if (m.length < 3 || (m[3] !== undefined && m[3] < 0.5) || bg === pageBg) continue; const r = e.getBoundingClientRect(); if (r.width < 40 || r.height < 24 || r.height > 90) continue;
    // a fill that is really seen: not a hover layer parked outside its button (clipped) or faded out
    const ar = a.getBoundingClientRect(); const iw = Math.max(0, Math.min(r.right, ar.right) - Math.max(r.left, ar.left)), ih = Math.max(0, Math.min(r.bottom, ar.bottom) - Math.max(r.top, ar.top));
    if (e !== a && iw * ih < 0.6 * r.width * r.height) continue; let op = 1; for (let n = e; n && n !== document.body; n = n.parentElement) op *= +getComputedStyle(n).opacity; if (op < 0.5) continue;
    if (e !== a && /scale\(0|matrix\(0,/.test(getComputedStyle(e).transform)) continue;
    fills.push({ e, bg, score: Math.abs(lumOf(m) - lumOf(pb.length >= 3 ? pb : [255, 255, 255])) + satOf(m) * 0.6 }); }
  const best = fills.reduce((a, b) => (b.score > (a ? a.score : -1) ? b : a), null);
  const cta = new Set(best ? fills.filter((x) => x.bg === best.bg).map((x) => x.e) : []);
  const others = new Set(); for (const e of document.querySelectorAll("[class]")) if (!cta.has(e)) for (const c of e.classList) others.add(c);
  // a class only these buttons have; else the buttons' whole class list (a combination no other element has)
  const actionCls = new Set(); const combos = new Set();
  for (const e of cta) { const own = [...e.classList].filter((c) => /^framer-/.test(c) && !others.has(c)); if (own.length) own.forEach((c) => actionCls.add(c)); else { const all = [...e.classList].filter((c) => /^framer-/.test(c)); const key = all.join(" "); if (all.length && ![...document.querySelectorAll("." + all.join("."))].some((x) => !cta.has(x))) combos.add(key); } }
  const ctaBg = best ? best.bg : "";
  const action = [...[...actionCls].map((c) => rename[c]).filter(Boolean), ...[...combos].map((k) => k.split(" ").map((c) => rename[c]).filter(Boolean).join(" ")).filter(Boolean)];
  // 16 Dec (Ledgerly from Accretion, owner: "where is this" on the hero): the hero's grid of lines is an SVG whose lines get their COLOUR and opacity from
  // the builder's script after load (stroke="rgb(135,72,0)", opacity=".25"), and 72 of them keep re-drawing (pathLength, stroke-dasharray growing). The
  // first HTML has none of it, so the copy's grid had no colour and was invisible. Every SVG's line attributes are copied from its live twin; lines that
  // keep changing are marked data-draw and get our own drawing loop (DRAW_CSS)
  { const key = (x) => (x.getAttribute("viewBox") || "") + "|" + x.querySelectorAll("path").length + "|" + (x.querySelector("path")?.getAttribute("d") || "").slice(0, 40);
    const live = [...document.querySelectorAll("svg")]; const used = new Set(); const LA = ["stroke", "fill", "opacity", "stroke-width", "stroke-dasharray", "stroke-dashoffset", "pathLength"];
    const look = (p) => (p.getAttribute("stroke-dasharray") || "") + "/" + (p.getAttribute("opacity") || "") + "/" + (p.getAttribute("stroke") || "");
    const snap = live.map((x) => [...x.querySelectorAll("path")].map(look));
    await new Promise((r) => setTimeout(r, 700));
    let lined = 0, drawn = 0;
    for (const ds of body.querySelectorAll("svg")) { const k = key(ds); if (k.startsWith("|0|")) continue; const i = live.findIndex((x, j) => !used.has(j) && key(x) === k); if (i < 0) continue; used.add(i);
      const lp = [...live[i].querySelectorAll("path")], dp = [...ds.querySelectorAll("path")]; if (lp.length !== dp.length) continue;
      let changed = false; lp.forEach((p, n) => { for (const a of LA) { const v = p.getAttribute(a); if (v !== null && dp[n].getAttribute(a) !== v) { dp[n].setAttribute(a, v); changed = true; } } });
      if (!changed) continue; lined++;
      const moving = lp.filter((p, n) => look(p) !== snap[i][n]).length;
      if (moving >= 3) { ds.setAttribute("data-svgdraw", ""); let m = 0; lp.forEach((p, n) => { if (!p.hasAttribute("pathLength")) return; const d = dp[n]; d.setAttribute("pathLength", "1"); d.removeAttribute("stroke-dasharray"); d.removeAttribute("stroke-dashoffset");
          if (d.getAttribute("opacity") !== null) d.setAttribute("opacity", "0.6"); d.setAttribute("data-draw", String(m++ % 12)); }); drawn++; } }
    window.__svgLines = { lined, drawn }; }
  // 16 Dec (Ledgerly from Accretion): icons drawn as <use href="#id"> point at shared shapes that Framer keeps in a hidden block (div.svg-templates)
  // and fills in while the page runs; the copy had none of them, so 149 icons were blank (FAQ plus signs, tick marks, feature icons). Every shape an
  // icon points at is copied from the live page into one hidden block at the end of the page
  { const want = new Set(); body.querySelectorAll("use").forEach((u) => { const h = u.getAttribute("href") || u.getAttribute("xlink:href") || ""; if (h.startsWith("#") && !doc.getElementById(h.slice(1))) want.add(h.slice(1)); });
    if (want.size) { const box = doc.createElement("div"); box.setAttribute("class", "svg-shapes"); box.setAttribute("aria-hidden", "true");
      box.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none");
      let got = 0; for (const id of want) { const live = document.getElementById(id); if (live) { box.appendChild(doc.importNode(live, true)); got++; } }
      box.querySelectorAll("[class]").forEach((x) => { if (/framer/.test(x.getAttribute("class") || "")) x.removeAttribute("class"); });   // no builder names left
      if (got) body.appendChild(box); } }
  return JSON.stringify({ canvasPics, reveals, ctaBg, slots, pics, logos, action, rename, tokens, html: body.innerHTML, css, appear, variants, enters, stats: { filled, liveStyles: liveCss.length, rulesIn, rulesKept, cssKB: Math.round(css.length / 1024), htmlKB: Math.round(body.innerHTML.length / 1024), elements } });
})()`;

/** in-page: components whose script sizes them (a frame given a height, a window scaled to fit): the frame's height and the window's inline styles, by the component's class */
const STAGE_PROBE = String.raw`(() => {
  const out = {};
  for (const c of document.querySelectorAll('[class*="-container"]')) {
    if (!c.getClientRects().length) continue;
    const cls = (c.getAttribute("class") || "").split(/\s+/).find((x) => /-container$/.test(x)); if (!cls || out[cls]) continue;
    const frame = [...c.children].find((k) => k.tagName === "DIV"); if (!frame) continue;
    const fs = frame.getAttribute("style") || ""; if (!/height:\s*\d/.test(fs)) continue;
    const stage = [...frame.children].find((k) => k.tagName === "DIV" && /scale\(|translate\(/.test(k.getAttribute("style") || ""));
    out[cls] = { frame: fs, stage: stage ? stage.getAttribute("style") : "" };
  }
  return JSON.stringify(out);
})()`;

/** FAQ answers drawn only after a click: each question (a heading or line ending in "?" inside a clickable box) is clicked for real, the new part
 *  of its box read as the answer, and the box clicked again to close it. The answers wait in window.__faq for CLEAN_PROBE. Returns how many were read. */
/** TABS (16 Dec, Aveline "Ways to dine"): a row of 2-8 short titles where one is drawn as open (a Framer component whose variant class differs) and a
 *  click on another one changes the section (its picture, words, number). The builder answers only real clicks, and the first HTML holds the first tab only,
 *  so the copy had three titles that did nothing. Each tab is clicked for real; every part of the section that looks different (other class, words or
 *  picture) is kept, hidden, beside the first tab's part, marked data-tabf (the part) and data-tabk (the tab). The region waits in window.__tabs for
 *  CLEAN_PROBE, which puts it in the copy; the words and pictures in it go through the same writer and photo swap as the rest; our own script switches.
 *  Run at each width, since the phone and tablet layouts are separate copies. Returns how many tab rows were read. */
export async function openTabs(run: (expression: string) => Promise<{ result?: { value?: string } }>, click: (x: number, y: number) => Promise<void>, w: number): Promise<number> {
  const val = async (e: string) => (await run(e)).result?.value;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const found = JSON.parse((await val(String.raw`(() => {
    window.__tabs = window.__tabs || []; window.__tg = [];
    document.querySelectorAll("[data-tabbtn],[data-tabg-live]").forEach((e) => { e.removeAttribute("data-tabbtn"); e.removeAttribute("data-tabg-live"); });
    const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const nt = (t) => (t || "").replace(/\s+/g, " ").trim();
    const out = [];
    for (const P of document.body.querySelectorAll("div,ul,nav")) {
      const ch = [...P.children]; if (ch.length < 2 || ch.length > 8 || !ch.every(shown)) continue;
      if (P.closest("header,nav,[data-tabg-live]") || P.querySelector("a[href],input,textarea,select,iframe,form")) continue;
      // 18 Dec (Ledgerly phone): on the phone each tab row holds its own video (the panel opens under its title), so the tab list was never found at 390 px and its rows did nothing. One video per row is fine; a list with more is still skipped
      if (ch.some((c) => c.querySelectorAll("video").length > 1)) continue;
      // 16 Dec (Accretion): a Framer tab row holds its title AND its description (hidden by the closed variant); the title is the row's first heading
      // or first line of text, so 4 rows of 103-120 letters are still tabs
      const titleOf = (c) => { const h = c.querySelector("h1,h2,h3,h4,h5,h6") || c.querySelector("p"); const t = h ? nt(h.textContent) : ""; return t && t.length <= 80 && nt(c.textContent).startsWith(t) ? t : nt(c.textContent); };
      const tx = ch.map(titleOf); if (tx.some((t) => t.length < 2 || t.length > 80 || /\?$/.test(t)) || new Set(tx).size !== tx.length) continue;
      // each title is one component: the same classes but one framer-v-… (its variant); exactly one title has a variant of its own (the open tab)
      const roots = ch.map((c) => (/-container$/.test(c.className) || c.className.includes("-container ")) && c.firstElementChild ? c.firstElementChild : c);
      const base = roots.map((r) => [...r.classList].filter((k) => !/^framer-v-/.test(k)).sort().join(" ")), vs = roots.map((r) => [...r.classList].filter((k) => /^framer-v-/.test(k)).sort().join(" "));
      let open = -1; if (base[0] && base.every((b) => b === base[0]) && new Set(vs).size === 2) open = vs.findIndex((v) => vs.filter((x) => x === v).length === 1);
      if (!roots.every((r) => [r, ...r.querySelectorAll("*")].some((x) => getComputedStyle(x).cursor === "pointer"))) continue;
      // 16 Dec (Aigent "Sales / Support / Marketing / Engineering"): the open tab is the whole PANEL's variant, the titles are plain layers with no variant of
      // their own. Then short titles (1-4 words) are enough: every one is clicked, and the one that changes nothing is the open tab
      if (open < 0 && tx.some((t) => t.split(" ").length > 4)) continue;
      const g = window.__tg.length; P.setAttribute("data-tabg-live", String(g)); ch.forEach((c, k) => c.setAttribute("data-tabbtn", String(k)));
      // the scope compared per tab: up from the row until it is at least one screen high (the picture and words a tab changes sit beside the row)
      // (16 Dec: one screen was the right-hand column only; the tab's picture on the left was never compared. Up to two screens high now)
      let S = P; while (S.parentElement && S.parentElement !== document.body && S.parentElement.getBoundingClientRect().height < innerHeight * 2) S = S.parentElement;
      window.__tg.push({ P, S, open, n: ch.length, states: {} }); out.push(g);
    }
    return JSON.stringify(out); })()`)) ?? "[]") as number[];
  let got = 0;
  for (const g of found) {
    // 17 Dec (Ledgerly, "1st tab not open"): a page loads with its FIRST tab open, but tabs that move on by themselves had left another tab open by the time the copy was
    // taken (the copy, and the open tab guessed from it, were then the second tab). Click the first title, let it settle, and take everything from there.
    { const at0 = JSON.parse((await val(`(async () => { const t = window.__tg[${g}], c = t.P.children[0]; if (!c) return "null"; c.scrollIntoView({ block: "center" }); await new Promise((r) => setTimeout(r, 400));
        const tw = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let tn = null; while (tw.nextNode()) if (tw.currentNode.nodeValue.trim()) { tn = tw.currentNode; break; }
        const r = tn ? (() => { const rg = document.createRange(); rg.selectNodeContents(tn); return rg.getBoundingClientRect(); })() : c.getBoundingClientRect();
        return JSON.stringify({ x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 }); })()`)) ?? "null") as { x: number; y: number } | null;
      if (at0) { await click(at0.x, at0.y); await wait(900); } }
    const n = Number(await val(`(async () => { const t = window.__tg[${g}]; t.P.scrollIntoView({ block: "center" }); await new Promise((r) => setTimeout(r, 900)); /* 17 Dec (Ledgerly): tabs that move on by themselves left the open tab unknown, and the guess below picked the wrong one (the first title then showed the second one's look). The open title is the TALL one (its description is shown) */ { const hs = [...t.P.children].map((c) => c.getBoundingClientRect().height), mx = Math.max(...hs), md = hs.slice().sort((x, y) => x - y)[Math.floor(hs.length / 2)]; if (mx > md * 1.25 && hs.filter((h) => Math.abs(h - mx) < 2).length === 1) t.open = hs.indexOf(mx); } t.base = t.S.cloneNode(true); await new Promise((r) => setTimeout(r, 1500)); t.base2 = t.S.cloneNode(true); /* 16 Dec (Accretion): tabs that move on by themselves; the titles are watched, untouched, for up to 8 s */ { const look = () => [...t.P.children].map((c) => c.outerHTML.replace(/style="[^"]*"/g, "").length + (c.getAttribute("class") || "")).join("|"); const l0 = look(), s0 = Date.now(); t.auto = 0; while (Date.now() - s0 < 8000) { await new Promise((r) => setTimeout(r, 250)); if (look() !== l0) { t.auto = Date.now() - s0 + 2400; break; } } } if (t.open >= 0) t.states[t.open] = t.base; return String(t.n); })()`)) || 0;
    const openK = Number(await val(`String(window.__tg[${g}].open)`));
    const clickTab = async (k: number) => {
      const at = JSON.parse((await val(`(async () => { const c = window.__tg[${g}].P.children[${k}]; if (!c) return "null"; c.scrollIntoView({ block: "center" }); await new Promise((r) => setTimeout(r, 300));
        const tw = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let tn = null; while (tw.nextNode()) if (tw.currentNode.nodeValue.trim()) { tn = tw.currentNode; break; }
        const r = tn ? (() => { const rg = document.createRange(); rg.selectNodeContents(tn); return rg.getBoundingClientRect(); })() : c.getBoundingClientRect();
        return JSON.stringify({ x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 }); })()`)) ?? "null") as { x: number; y: number } | null;
      if (at) { await click(at.x, at.y); await wait(1400); }
    };
    for (let k = 0; k < n; k++) { if (k === openK) continue; await clickTab(k);
      await val(`(() => { const t = window.__tg[${g}]; t.states[${k}] = t.S.cloneNode(true); return "1"; })()`); }
    if (openK >= 0) await clickTab(openK);
    const ok = await val(String.raw`(() => {
      const t = window.__tg[${g}], base = t.base; if (!base) return "0";
      const nt = (x) => (x || "").replace(/\s+/g, " ").trim();
      const op = (e) => ((e.getAttribute("style") || "").match(/(?:^|;)\s*opacity\s*:\s*([\d.]+)/) || [])[1] || "1";
      // a part is different when its tag, classes, picture, own words or opacity differ, or its children are not the same in number
      // pictures are compared by file name: the builder asks for other sizes of the same file
      const file = (x) => (x.getAttribute("src") || "").split("?")[0];
      // 17 Dec (Ledgerly, "1st tab not open"): two tabs can differ only by an inline style (the title colour comes from a style variable, not a class), so the style counts too
      // (the opacity, transform and will-change a moving part carries are left out; they are compared on their own)
      const sty = (e) => (e.getAttribute("style") || "").replace(/(?:^|;)\s*(?:opacity|transform|will-change)\s*:[^;]*/g, "").replace(/\s+/g, "");
      const diff = (a, b, path, out, look, k) => {
        if (a.tagName !== b.tagName || a.children.length !== b.children.length || (a.tagName === "IMG" && file(a) !== file(b))
          || [...a.childNodes].filter((x) => x.nodeType === 3).map((x) => nt(x.nodeValue)).join("|") !== [...b.childNodes].filter((x) => x.nodeType === 3).map((x) => nt(x.nodeValue)).join("|")) { out.push(path); return; }
        if (a.getAttribute("class") !== b.getAttribute("class") || Math.abs(+op(a) - +op(b)) > 0.2 || sty(a) !== sty(b)) look.push({ path, k, cls: b.getAttribute("class") || "", op: op(b), sty: b.getAttribute("style") || "" });
        for (let i = 0; i < a.children.length; i++) diff(a.children[i], b.children[i], path.concat(i), out, look, k);
      };
      // 16 Dec (Aigent): a moving graph in the panel changes by itself; every part that differs between two looks at the untouched panel is motion, not a tab
      // part, and is left out (it had pulled the region up nine levels, over all three width layouts)
      const noise = []; if (t.base2) { const o = [], l = []; diff(base, t.base2, [], o, l, -1); noise.push(...o, ...l.map((x) => x.path)); }
      const isNoise = (p) => noise.some((q) => (q.length <= p.length && q.every((v, i) => p[i] === v)) || (p.length < q.length && p.every((v, i) => q[i] === v)));
      const diff0 = diff; const diffQ = (a, b, path, out, look, k) => { const o = [], l = []; diff0(a, b, path, o, l, k); out.push(...o.filter((p) => !isNoise(p))); look.push(...l.filter((x) => !isNoise(x.path))); };
      // no title marked open: the tab whose click changed nothing is the open one (the page as it loaded)
      // (a moving part in the panel, such as an animated graph, differs a little every time: the tab with the FEWEST changes is the open one)
      if (t.open < 0) { let best = Infinity; for (const k of Object.keys(t.states)) { const o = [], l = []; diff(base, t.states[k], [], o, l, k); if (o.filter((p) => !isNoise(p)).length + l.filter((x) => !isNoise(x.path)).length < best) { best = o.filter((p) => !isNoise(p)).length + l.filter((x) => !isNoise(x.path)).length; t.open = +k; } }
        if (t.open < 0) return "0"; t.states[t.open] = base; }
      // 17 Dec (Ledgerly, "1st tab still not open"): a tab was taken as the open one (title marked, or the page had moved on by itself before the first copy was taken), but the
      // copy of the page as it was taken matches ANOTHER tab's clicked state exactly. The tab whose click leaves the copy unchanged is the open one
      if (t.open >= 0) { const cnt = (k) => { const o = [], l = []; diff(base, t.states[k], [], o, l, k); return o.filter((p) => !isNoise(p)).length + l.filter((x) => !isNoise(x.path)).length; };
        const ks = Object.keys(t.states).filter((k) => t.states[k] && t.states[k] !== base); const mine = t.states[t.open] && t.states[t.open] !== base ? cnt(t.open) : 0;
        if (mine > 0) { const other = ks.find((k) => +k !== t.open && cnt(k) === 0); if (other !== undefined) { window.__tabdbg = (window.__tabdbg || []).concat([{ reopen: other, was: t.open }]); t.states[t.open] = t.states[t.open]; t.open = +other; } } }
      const per = {}; let all = []; const looks = [];
      for (const k of Object.keys(t.states)) { if (+k === t.open) continue; const o = []; diffQ(base, t.states[k], [], o, looks, k); per[k] = o; all = all.concat(o); }
      window.__tabdbg = (window.__tabdbg || []).concat([{ w: ${w}, g: ${g}, states: Object.keys(t.states), per: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.length])), looks: looks.length }]);
      const key = (p) => p.join("."), under = (p, q) => q.length < p.length && q.every((v, i) => p[i] === v);
      // a part inside another changed part goes with it
      const tops = [...new Map(all.map((p) => [key(p), p])).values()].filter((p) => !all.some((q) => under(p, q)));
      if ((!tops.length && !looks.length) || tops.some((p) => !p.length)) return "0";
      const at = (root, p) => p.reduce((n, i) => n && n.children[i], root);
      // the region: the smallest part holding the title row and every changed part
      const rowPath = []; for (let n = t.P; n && n !== t.S; n = n.parentElement) rowPath.unshift([...n.parentElement.children].indexOf(n));
      let common = rowPath; for (const p of tops.concat(looks.map((x) => x.path))) { let i = 0; while (i < common.length && i < p.length && common[i] === p[i]) i++; common = common.slice(0, i); }
      const cp = base.cloneNode(true); const R = at(cp, common); if (!R) return "0";
      const origs = tops.map((p) => at(cp, p)); const lookEls = looks.map((x) => at(cp, x.path));
      looks.forEach((x, i) => { const e = lookEls[i]; if (!e || tops.some((p) => under(x.path, p) || key(p) === key(x.path))) return;
        if (!e.hasAttribute("data-tabcd")) { e.setAttribute("data-tabcd", e.getAttribute("class") || ""); e.setAttribute("data-tabod", op(e)); }
        e.setAttribute("data-tabc" + x.k, x.cls); e.setAttribute("data-tabo" + x.k, x.op); if (!e.hasAttribute("data-tabsd")) e.setAttribute("data-tabsd", e.getAttribute("style") || ""); e.setAttribute("data-tabs" + x.k, x.sty || ""); });
      const gid = "${w}-${g}";
      tops.forEach((p, f) => { const o = origs[f]; if (!o) return; o.setAttribute("data-tabf", gid + "." + f); o.setAttribute("data-tabk", String(t.open)); let last = o;
        for (const k of Object.keys(t.states)) { if (+k === t.open) continue; const ch = per[k].some((q) => key(q) === key(p) || under(q, p)); if (!ch) continue;
          const alt = at(t.states[k], p); if (!alt) continue; const c = alt.cloneNode(true); c.setAttribute("data-tabf", gid + "." + f); c.setAttribute("data-tabk", k); c.setAttribute("data-tabh", "");
          last.after(c); last = c; } });
      R.setAttribute("data-tabg", gid); if (t.auto) R.setAttribute("data-tabauto", String(Math.round(t.auto / 100) * 100)); R.querySelectorAll("[data-tabg-live]").forEach((e) => e.removeAttribute("data-tabg-live"));
      const live = at(base, common);
      window.__tabs.push({ w: ${w}, tag: R.tagName.toLowerCase(), cls: R.getAttribute("class") || "", text: nt(live.textContent), html: R.outerHTML, titles: [...t.P.children].map((c) => nt(c.textContent)), up: rowPath.length - common.length });
      return "1:" + t.open; })()`);
    if (ok && ok.startsWith("1")) { got++; if (openK < 0) await clickTab(Number(ok.split(":")[1]) || 0); }
  }
  return got;
}

/** SWITCHES (16 Dec, Accretion "Billed yearly"; owner: "the pricing tab does not work"): a monthly / yearly switch is a Framer variant change, so the
 *  first HTML has only one state and plain mode had no code for it. Each switch on screen is clicked for real; what changes in its section is written on the
 *  elements: the other class list and style (data-swc0/1, data-sws0/1), a number's ratio (data-swn: 14 -> 10 is 0.714, so the client's own prices change in
 *  the same proportion) or other words (data-swt1). Clicked back after. navmenu.ts SWITCH_JS plays it. Returns how many switches were kept. */
// 17 Dec: parts that show another look when clicked, found on the live page: a part of a Framer component (framer-v- class) with no words, no link and a drawing in it (a "+" bar) is clicked for real;
// when its look (the framer-v- class) changes, the new class, style and content are kept in window.__press and the part is clicked back
export async function openPresses(run: (expression: string) => Promise<{ result?: { value?: string } }>, click: (x: number, y: number) => Promise<void>): Promise<number> {
  const val = async (e: string) => (await run(e)).result?.value;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const n = Number(await val(String.raw`(() => { window.__pc = []; window.__press = window.__press || [];
    for (const c of document.querySelectorAll('[class*="framer-v-"]')) { if (c.closest("header,nav")) continue; const r = c.getBoundingClientRect();
      if (r.width < 200 || r.width > 900 || r.height < 60 || r.height > 500) continue;
      if (c.querySelector("a[href],input,textarea,select,video") || (c.textContent || "").trim() || !c.querySelector("svg")) continue;
      window.__pc.push(c); }
    return String(window.__pc.length); })()`) ?? "0");
  let got = 0;
  for (let i = 0; i < Math.min(n, 8); i++) {
    const at = JSON.parse((await val(`(async () => { const c = window.__pc[${i}]; c.scrollIntoView({ block: "center" }); await new Promise((r) => setTimeout(r, 700)); const r = c.getBoundingClientRect(); window.__v0 = (c.getAttribute("class") || "").match(/framer-v-[a-z0-9]+/g) || []; return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); })()`)) ?? "null") as { x: number; y: number } | null;
    if (!at) continue;
    await click(at.x, at.y); await wait(2000);
    const rec = await val(`(() => { const c = window.__pc[${i}]; const v = (c.getAttribute("class") || "").match(/framer-v-[a-z0-9]+/g) || []; if (v.slice().sort().join(" ") === window.__v0.slice().sort().join(" ")) return "0";
      window.__press.push({ key: [...c.classList].filter((x) => !/^framer-v-/.test(x)), base: window.__v0.slice().sort().join(" "), cls: c.getAttribute("class") || "", style: c.getAttribute("style") || "", html: c.innerHTML }); return "1"; })()`);
    if (rec === "1") { got++; await click(at.x, at.y); await wait(2000); }
  }
  return got;
}

export async function openSwitches(run: (expression: string) => Promise<{ result?: { value?: string } }>, click: (x: number, y: number) => Promise<void>): Promise<number> {
  const val = async (e: string) => (await run(e)).result?.value;
  const n = Number(await val(String.raw`(() => {
    const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
    window.__sw = []; const seen = new Set();
    for (const e of document.querySelectorAll("[data-framer-name],[role=switch],[aria-checked]")) {
      if (!shown(e) || e.closest("[data-swg]") || e.closest("header,nav")) continue; const r = e.getBoundingClientRect(); const nm = e.getAttribute("data-framer-name") || "";
      const named = /toggle|switch/i.test(nm) || e.getAttribute("role") === "switch" || e.hasAttribute("aria-checked");
      const pill = r.width >= 24 && r.width <= 90 && r.height >= 12 && r.height <= 44 && r.width > r.height * 1.3 && !(e.textContent || "").trim() && [e, ...e.querySelectorAll("*")].some((x) => getComputedStyle(x).cursor === "pointer");
      if (!(named && r.width <= 160 && r.height <= 60) && !pill) continue;
      if ([...seen].some((s) => s.contains(e) || e.contains(s))) continue; seen.add(e);
      let S = e.closest("section"); if (!S) { S = e; while (S.parentElement && S.parentElement !== document.body && S.parentElement.getBoundingClientRect().height < innerHeight * 1.5) S = S.parentElement; }
      window.__sw.push({ e, S });
    }
    return String(window.__sw.length); })()`)) || 0;
  let kept = 0;
  for (let i = 0; i < n; i++) {
    const at = JSON.parse((await val(`(async () => { const t = window.__sw[${i}]; if (t.e.closest("[data-swbtn]")) return "null"; t.e.scrollIntoView({ block: "center" }); await new Promise((r) => setTimeout(r, 700));
      const snap = () => [...t.S.querySelectorAll("*")].map((x) => [x.getAttribute("class") || "", x.getAttribute("style") || "", x.children.length ? null : (x.textContent || "").trim()]);
      t.els = [...t.S.querySelectorAll("*")]; t.s0 = snap();
      // 16 Dec (Accretion): the middle of "Duration Toggle" is its label "Billed yearly", which does nothing; only the knob track switches. The knob
      // track (a small wide box with no words) is clicked, else the switch's middle
      const knob = [t.e, ...t.e.querySelectorAll("*")].find((x) => { const q = x.getBoundingClientRect(); return q.width >= 20 && q.width <= 90 && q.height >= 10 && q.height <= 44 && q.width >= q.height * 1.2 && !(x.textContent || "").trim(); });
      const r = (knob || t.e).getBoundingClientRect(); return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); })()`)) ?? "null") as { x: number; y: number } | null;
    if (!at) continue;
    await click(at.x, at.y);
    // 16 Dec (Accretion): the yearly prices changed only about 2 s after the click; read at 1.6 s nothing had changed and the switch was dropped.
    // Wait until the section shows a change (up to 6 s), then a moment more so moving parts settle
    const changed = String.raw`(() => { const t = window.__sw[${i}]; return String([...t.S.querySelectorAll("*")].some((x, k) => t.s0[k] && (x.getAttribute("class") || "") !== t.s0[k][0] || t.s0[k] && !x.children.length && (x.textContent || "").trim() !== t.s0[k][2])); })()`;
    for (let w = 0; w < 20 && (await val(changed)) !== "true"; w++) await new Promise((r) => setTimeout(r, 300));
    await new Promise((r) => setTimeout(r, 900));
    const ok = await val(String.raw`(() => { const t = window.__sw[${i}]; const els = [...t.S.querySelectorAll("*")]; if (els.length !== t.els.length || els.some((x, k) => x !== t.els[k])) return "0";
      const s1 = els.map((x) => [x.getAttribute("class") || "", x.getAttribute("style") || "", x.children.length ? null : (x.textContent || "").trim()]);
      const num = (v) => { const m = (v || "").match(/^([^\d]*)(\d[\d,]*(?:\.\d+)?)([^\d]*)$/); return m ? parseFloat(m[2].replace(/,/g, "")) : null; };
      let ch = 0; const wr = [];
      els.forEach((x, k) => { const [c0, st0, tx0] = t.s0[k], [c1, st1, tx1] = s1[k];
        if (c0 !== c1) { wr.push(() => { x.setAttribute("data-swc0", c0); x.setAttribute("data-swc1", c1); }); ch++; }
        if (st0 !== st1) { wr.push(() => { x.setAttribute("data-sws0", st0); x.setAttribute("data-sws1", st1); }); }
        if (tx0 !== null && tx0 !== tx1) { const a = num(tx0), b = num(tx1); wr.push(() => { if (a && b !== null) x.setAttribute("data-swn", String(Math.round(b / a * 10000) / 10000)); else x.setAttribute("data-swt1", tx1 || ""); }); ch++; } });
      if (!ch) return "0"; wr.forEach((f) => f()); t.e.setAttribute("data-swbtn", "");
      // 16 Dec (Accretion): the marks were made on the LIVE page, but the saved HTML is built from the first HTML, so they were lost (0 switches in every
      // build). The smallest box holding the switch and everything it changes is the switch group; it is copied into the first HTML like a tab region
      // (one breakpoint's copy, found there by its words and the width it is shown at)
      const mk = [...t.S.querySelectorAll("[data-swc0],[data-sws0],[data-swn],[data-swt1]"), t.e]; window.__sw.forEach((o) => { if (o !== t && t.S.contains(o.e)) mk.push(o.e); });
      let G = t.e; while (G && G !== t.S && !mk.every((m) => G.contains(m))) G = G.parentElement; t.G = G || t.S; t.G.setAttribute("data-swg", "");
      window.__sw.forEach((o) => { if (o !== t && t.S.contains(o.e)) o.e.setAttribute("data-swbtn", ""); });   // linked switches in the same section
      return "1"; })()`);
    if (ok === "1") kept++;
    await click(at.x, at.y); for (let w = 0; w < 20 && (await val(changed)) === "true"; w++) await new Promise((r) => setTimeout(r, 300)); await new Promise((r) => setTimeout(r, 600));
    // back to the first look (the elements carry both looks; their live class and style are set to look 0)
    await val(`(() => { const t = window.__sw[${i}], S = t.S; S.querySelectorAll("[data-swc0]").forEach((x) => x.setAttribute("class", x.getAttribute("data-swc0"))); S.querySelectorAll("[data-sws0]").forEach((x) => x.setAttribute("style", x.getAttribute("data-sws0")));
      if (t.G && t.G.hasAttribute("data-swg")) { const nt = (v) => (v || "").replace(/\\s+/g, " ").trim();
        (window.__tabs = window.__tabs || []).push({ w: innerWidth, tag: t.G.tagName.toLowerCase(), cls: t.G.getAttribute("class") || "", text: nt(t.G.textContent), html: t.G.outerHTML, titles: null, up: 0 }); }
      return "1"; })()`);
  }
  return kept;
}

export async function openFaqs(run: (expression: string) => Promise<{ result?: { value?: string } }>, click: (x: number, y: number) => Promise<void>): Promise<number> {
  const val = async (e: string) => (await run(e)).result?.value;
  const n = Number(await val(String.raw`(() => {
    const shown = (e) => e.getClientRects().length > 0; let n = 0; window.__faq = [];
    for (const h of document.querySelectorAll("h1,h2,h3,h4,h5,h6,p")) {
      const q = (h.textContent || "").trim(); if (!/\?$/.test(q) || q.length < 8 || q.length > 160 || !shown(h) || h.closest("[data-faq-i]")) continue;
      let it = null, depth = 0; for (let p = h.parentElement, k = 1; p && k <= 5; p = p.parentElement, k++) { if (getComputedStyle(p).cursor !== "pointer" || !(p.textContent || "").trim().startsWith(q)) break; it = p; depth = k; }
      if (!it || it.tagName === "A" || it.closest("a[href]")) continue;
      it.setAttribute("data-faq-i", String(n)); it.setAttribute("data-faq-d", String(depth)); n++;
    }
    if (n < 2) document.querySelectorAll("[data-faq-i]").forEach((e) => e.removeAttribute("data-faq-i"));
    return String(n < 2 ? 0 : n); })()`));
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  let got = 0;
  for (let i = 0; i < n; i++) {
    const at = JSON.parse((await val(String.raw`(async () => { const it = document.querySelector('[data-faq-i="${i}"]'); if (!it) return "null";
      it.scrollIntoView({ block: "center" }); await new Promise((r) => setTimeout(r, 250)); const h = [...it.querySelectorAll("h1,h2,h3,h4,h5,h6,p")].find((x) => /\?$/.test((x.textContent || "").trim()));
      const r = (h || it).getBoundingClientRect(); window.__fq = (h || it).textContent.trim(); window.__fn = it.innerText.trim().length;
      return JSON.stringify({ x: r.left + Math.min(r.width / 2, 60), y: r.top + r.height / 2 }); })()`)) ?? "null") as { x: number; y: number } | null;
    if (!at) continue;
    // 16 Dec: one in two clicks was lost while the box above was still closing (the page moved under the pointer): a missed question is measured and clicked once more
    let ok = "0";
    for (let tryN = 0; tryN < 3 && ok !== "1"; tryN++) {
    if (tryN) { const again = JSON.parse((await val(String.raw`(async () => { const it = document.querySelector('[data-faq-i="${i}"]'); await new Promise((r) => setTimeout(r, 900)); it.scrollIntoView({ block: "center" }); await new Promise((r) => setTimeout(r, 300));
      const h = [...it.querySelectorAll("h1,h2,h3,h4,h5,h6,p")].find((x) => /\?$/.test((x.textContent || "").trim())); const r = (h || it).getBoundingClientRect(); window.__fn = Math.min(window.__fn, it.innerText.trim().length); return JSON.stringify({ x: r.left + Math.min(r.width / 2, 60), y: r.top + r.height / 2 }); })()`)) ?? "null"); if (again) { at.x = again.x; at.y = again.y; } }
    await click(at.x, at.y); await wait(900);
    ok = (await val(String.raw`(() => { const it = document.querySelector('[data-faq-i="${i}"]'); if (!it) return "0";
      const q = window.__fq; if (it.innerText.trim().length <= window.__fn + 15) return "0";
      const ans = [...it.children].find((c) => !(c.textContent || "").includes(q) && (c.innerText || "").trim().length >= 20); if (!ans) return "0";
      const c = ans.cloneNode(true); [c, ...c.querySelectorAll("[style]")].forEach((x) => { const st = (x.getAttribute("style") || "").split(";").filter((d) => d.trim() && !/^\s*(opacity|transform|will-change|filter)\s*:/.test(d)).join(";"); if (st) x.setAttribute("style", st); else x.removeAttribute("style"); });
      const cls = [...it.classList].find((k) => !/^framer-v-/.test(k)) || "";
      window.__faq.push({ q, html: c.outerHTML, cls, depth: Number(it.getAttribute("data-faq-d")) || 1 }); return "1"; })()`)) ?? "0";
    }
    if (ok === "1") { got++; await click(at.x, at.y); await wait(1000); }
  }
  await val("(async () => { scrollTo(0, 0); await new Promise((r) => setTimeout(r, 800)); return '1'; })()");
  return got;
}

export async function captureClean(url: string): Promise<CleanCapture> {
  const dir = await mkdtemp(join(tmpdir(), "elanstercms-clean-")); await mkdir(join(dir, "p"), { recursive: true });
  const b = await openBrowser(join(dir, "p"), true);
  if (!b) { await rm(dir, { recursive: true, force: true }).catch(() => {}); throw new Error("No browser is installed on this server."); }
  // the live page's own motion, recorded in two other browsers while this one reads the page (liverec.ts)
  const liveP = process.env.FLOW_LIVE === "0" ? Promise.resolve({ d: [], m: [] }) : recordLive(url).catch(() => ({ d: [], m: [] }));
  try {
    const { cdp, sessionId } = b;
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
    const loaded = new Promise<void>((r) => { const off = cdp.on("Page.loadEventFired", () => { off(); r(); }); setTimeout(() => { off(); r(); }, 25_000); });
    await cdp.send("Page.navigate", { url }, sessionId); await loaded; await fontsReady((m, p, s) => cdp.send(m, p, s), sessionId);
    // 16 Dec (Dentelle): parts the builder draws only once they come into view (before/after sliders) were still grey frames at the top of the page:
    // the page is walked down once so they are drawn, then read from the top.
    // 17 Dec (Ledgerly/Accretion Payments box): parts that switch to another variant once they have been in view for a moment (a glow box gets its orange gradient and a third layer)
    // were captured in their first state: the switch comes about 2.5 s after the part is in view (measured on the live page), so the walk is slow: 600 px at a time, 1.6 s on each stop (every part is in view ~3 s)
    await cdp.send("Runtime.evaluate", { expression: "(async () => { const H = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight); for (let y = 0; y < H; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 1600)); } await new Promise((r) => setTimeout(r, 1500)); scrollTo(0, 0); await new Promise((r) => setTimeout(r, 1500)); })()", awaitPromise: true }, sessionId).catch(() => {});
    // 16 Dec (Dentelle): FAQ answers the builder draws only after a question is clicked (a Framer variant switch): not in the first HTML, so the copy
    // had questions with nothing to open. Each question is clicked for real (the builder ignores made-up clicks), its answer read, and closed again;
    // the probe puts every answer, closed, under its question, where our own accordion (navmenu.ts) opens it
    await openFaqs((expression) => cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId) as Promise<{ result?: { value?: string } }>,
      async (x, y) => { for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) await cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }, sessionId); }).catch(() => 0);
    { const run = (expression: string) => cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId) as Promise<{ result?: { value?: string } }>;
      const click = async (x: number, y: number) => { for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) await cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }, sessionId); };
      let rows = 0;
      for (const [w, h] of [[390, 844], [900, 1100], [1440, 900]] as const) {
        await cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 }, sessionId); await new Promise((r) => setTimeout(r, 2500));
        rows += await openTabs(run, click, w).catch((e) => { if (process.env.TABS_DEBUG) console.log("tabs error", w, (e as Error).message); return 0; });
        const sw = await openSwitches(run, click).catch(() => 0); if (process.env.TABS_DEBUG) console.log("switches", w, sw);
        if (process.env.TABS_DEBUG) console.log("tabs", w, (await run("JSON.stringify({ found: (window.__tg || []).length, dbg: window.__tabdbg || [] })")).result?.value);
      }
      // 17 Dec: the resizes above rebuild the page parts (a part that had switched to its second look starts again from its first): walked again, slowly, at the final width, so the page is read with every view-triggered look in place
      void rows; await run("(async () => { const H = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight); for (let y = 0; y < H; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 1600)); } await new Promise((r) => setTimeout(r, 1500)); scrollTo(0, 0); await new Promise((r) => setTimeout(r, 1500)); return '1'; })()");
    }
    { const np = await openPresses((expression) => cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId) as Promise<{ result?: { value?: string } }>,
        async (x, y) => { for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) await cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }, sessionId); }).catch(() => 0); if (process.env.CAP_DEBUG) console.log("click looks recorded:", np); }
    if (process.env.CAP_DEBUG) console.log("card state before probe:", ((await cdp.send("Runtime.evaluate", { expression: "[...document.querySelectorAll('div')].filter(x=>/framer-1m1gddq/.test(String(x.className))).map(x=>x.className.match(/framer-v-[a-z0-9]+/)[0]+' '+Math.round(x.getBoundingClientRect().width)+' y'+Math.round(scrollY)).join(' | ')", returnByValue: true }, sessionId)) as { result?: { value?: string } }).result?.value);
    // 16 Dec: with tab rows to place, and four pages captured at once, 60 s was not always enough: 3 minutes
    const res = (await cdp.send("Runtime.evaluate", { expression: CLEAN_PROBE, awaitPromise: true, returnByValue: true }, sessionId, 180_000)) as { result?: { value?: string }; exceptionDetails?: { text?: string; exception?: { description?: string } } };
    if (process.env.TABS_DEBUG) console.log("tab placing", ((await cdp.send("Runtime.evaluate", { expression: "JSON.stringify(window.__tabPlace || [])", returnByValue: true }, sessionId)) as { result?: { value?: string } }).result?.value);
    if (!res.result?.value) throw new Error(`The page could not be read: ${res.exceptionDetails?.exception?.description ?? res.exceptionDetails?.text ?? "no answer"}`);
    const v = JSON.parse(res.result.value) as Omit<CleanCapture, "url" | "platform">; const v0 = v;
    // component frames and windows sized by their script, read at each width and written as CSS per width range (they beat the inline start sizes)
    const evalv = async (expression: string) => ((await cdp.send("Runtime.evaluate", { expression, returnByValue: true }, sessionId)) as { result?: { value?: string } }).result?.value;
    const ranges: Array<[number, number, string]> = [[1440, 900, "(min-width:1200px)"], [900, 1100, "(min-width:810px) and (max-width:1199px)"], [390, 844, "(max-width:809px)"]];
    const stageCss: string[] = [];
    for (const [w, h, mq] of ranges) {
      await cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 }, sessionId);
      await new Promise((r) => setTimeout(r, 2500));
      const got = JSON.parse((await evalv(STAGE_PROBE)) ?? "{}") as Record<string, { frame: string; stage: string }>;
      const rules = Object.entries(got).map(([cls, v]) => {
        const imp = (st: string) => { const ds = st.split(";").map((d) => d.trim()); const centred = ds.some((d) => /^left\s*:/.test(d)) && ds.some((d) => /^top\s*:/.test(d));   // 17 Dec (Payments glow box): a centring translate(-50%,-50%) without left/top beside it (a moment of the page resizing) pushed the first glow layer half its size up and left: only a quarter of the box was covered
          return ds.filter((d) => /^(width|height|left|top|transform|transform-origin|position)\s*:/.test(d) && (centred || !/^transform\s*:/.test(d))).map((d) => d + " !important").join(";"); };
        const nm = v0.rename[cls] ?? cls;
        return `.${nm}>div:first-of-type{${imp(v.frame)}}` + (v.stage ? `.${nm}>div:first-of-type>div:first-of-type{${imp(v.stage)}}` : "");
      });
      if (rules.length) stageCss.push(`@media ${mq}{${rules.join("")}}`);
    }
    v.css += "\n/* component frames sized per width (measured on the live page) */\n" + stageCss.join("\n");
    v.stats.stages = stageCss.length;
    const platform = /framer/i.test(v.css) || Object.keys(v.appear).length ? "framer" : "generic";
    const lv = tagLive(v.html, await liveP, v); v.html = lv.html; v.stats.liveMarked = lv.marked;
    return { url, platform, ...v, motion: lv.motion };
  } finally { await b.close(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

/** The entrance script (plain JS): every element with data-appear plays the builder's own entrance (start values, duration, easing, delay) when it comes on screen,
   with the values of the width variant that matches the screen. Reduced motion skips it. */
export function appearScript(cap: Pick<CleanCapture, "appear" | "variants" | "enters">): string {
  if (!Object.keys(cap.appear).length && !cap.enters?.length) return "";
  return `
// Entrances: the reference's own entrance values per element (start state, duration, easing, delay), played when the element comes on screen.
(function () {
  var APPEAR = ${JSON.stringify(cap.appear)};
  var VARIANTS = ${JSON.stringify(cap.variants)};
  var done = function (el) { el.setAttribute("data-ap-done", ""); };
  var ENTERS = ${JSON.stringify(cap.enters ?? [])};
  // a box of links hidden inside the nav is a closed menu (it opens from the menu button), not a part that fades in
  Array.prototype.forEach.call(document.querySelectorAll("nav [data-enter], header [data-enter], [data-appear] [data-enter]"), function (el) {
    // 16 Dec (Dentelle): no nav tag; the closed panel sits in the top bar (a part near the top of the page, without the main heading)
    var top = el.closest("nav, header, [data-appear]"); if (!top || top.querySelector("h1") || top.getBoundingClientRect().top + window.scrollY > 200) return;
    if (el.querySelectorAll("a[href]").length >= 3) { el.removeAttribute("data-enter"); el.setAttribute("data-menu-panel", ""); }
  });
  // 17 Dec (Ledgerly dashboard): parts that still carry the reference's START state in their own style (opacity 0 and a slide of 10+ px: Framer's "appear") but were never marked as an
  // entrance stayed invisible for good (the invoice cards in the three columns were missing). Each one that has content comes in when it scrolls into view, like the reference
  var lost = []; Array.prototype.forEach.call(document.querySelectorAll('[style*="opacity"]'), function (el) {
    if (el.hasAttribute("data-enter") || el.hasAttribute("data-appear") || el.hasAttribute("data-mo") || el.hasAttribute("data-ap-done")) return;
    var st = (el.getAttribute("style") || "").replace(/ /g, "").toLowerCase();
    if (st.indexOf("opacity:0;") < 0 && !/opacity:0$/.test(st)) return;
    var m = /transform:translate(?:y|3d)?[(](?:0px,)?(-?[0-9.]+)px/.exec(st); if (!m || Math.abs(+m[1]) < 10) return;
    if (el.closest("nav, header, [data-menu-panel], [data-tabh], [data-pressoff], [aria-hidden='true']")) return;
    if (!(el.textContent || "").trim() && !el.querySelector("img, svg, video, canvas")) return;
    lost.push([el, m[1]]);
  });
  if (lost.length && window.IntersectionObserver && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    var lio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; lio.unobserve(e.target); var el = e.target, y = el.__lostY;
      var an = el.animate([{ opacity: 0, transform: "translateY(" + y + "px)" }, { opacity: 1, transform: "none" }], { duration: 800, easing: "cubic-bezier(0.16,1,0.3,1)", fill: "forwards" });
      an.onfinish = function () { el.style.opacity = "1"; el.style.transform = "none"; an.cancel(); }; el.setAttribute("data-ap-done", ""); }); }, { threshold: 0.1 });
    lost.forEach(function (p) { p[0].__lostY = p[1]; lio.observe(p[0]); });
  } else lost.forEach(function (p) { p[0].style.opacity = "1"; p[0].style.transform = "none"; });
  var els = document.querySelectorAll("[data-appear],[data-enter]");
  if (!("animate" in document.documentElement) || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) { Array.prototype.forEach.call(els, done); return; }
  function u(v, unit) { return typeof v === "number" ? v + unit : String(v); }
  function tf(s) {
    var t = "";
    if (s.x != null || s.y != null) t += "translate(" + u(s.x || 0, "px") + "," + u(s.y || 0, "px") + ") ";
    if (s.scale != null) t += "scale(" + s.scale + ") ";
    if (s.scaleX != null) t += "scaleX(" + s.scaleX + ") ";
    if (s.scaleY != null) t += "scaleY(" + s.scaleY + ") ";
    if (s.rotate) t += "rotate(" + u(s.rotate, "deg") + ") ";
    if (s.rotateX) t += "rotateX(" + u(s.rotateX, "deg") + ") ";
    if (s.rotateY) t += "rotateY(" + u(s.rotateY, "deg") + ") ";
    if (s.skewX) t += "skewX(" + u(s.skewX, "deg") + ") ";
    return t.trim() || "none";
  }
  function frame(s, c) { var t = tf(s); var f = { transform: c ? (t === "none" ? c : c + " " + t) : t }; if (s.opacity != null) f.opacity = s.opacity; if (s.filter) f.filter = s.filter; return f; }
  function pick(id) {
    var d = APPEAR[id]; if (!d) return null;
    for (var i = 0; i < VARIANTS.length; i++) if (d[VARIANTS[i].hash] && window.matchMedia(VARIANTS[i].mediaQuery).matches) return d[VARIANTS[i].hash];
    return d["default"] || d[Object.keys(d)[0]];
  }
  function timing(tr) {
    tr = tr || {}; var ease = "cubic-bezier(0.16,1,0.3,1)", dur = 800;
    if (tr.type === "spring") { var k = tr.stiffness || 100, c = tr.damping || 10, m = tr.mass || 1; dur = tr.duration ? tr.duration * 1000 : Math.min(2500, Math.max(400, 4000 * Math.sqrt(m / k) * Math.max(0.6, 10 / Math.max(c, 1)))); if ((c / (2 * Math.sqrt(k * m))) < 0.6) ease = "cubic-bezier(0.34,1.4,0.64,1)"; }
    else { if (tr.duration != null) dur = tr.duration * 1000; if (Array.isArray(tr.ease)) ease = "cubic-bezier(" + tr.ease.join(",") + ")"; else if (typeof tr.ease === "string") ease = { linear: "linear", easeIn: "ease-in", easeOut: "ease-out", easeInOut: "ease-in-out" }[tr.ease] || ease; }
    return { duration: dur, delay: (tr.delay || 0) * 1000, easing: ease, fill: "backwards" };
  }
  function play(el) {
    if (el.hasAttribute("data-enter")) {   // from its hidden start state to the way the page styles it, in the builder's usual timing
      var s = ENTERS[+el.getAttribute("data-enter")] || { o: 0, t: "" };
      if (s.k) { done(el); var lastF = s.k[s.k.length - 1], rest = (lastF.opacity == null || +lastF.opacity === 1) && (!lastF.transform || !/(translate3d[(](?!0px,0px,0px|0%,0%,0px)|scale3d[(](?!1,1,1)|rotate[XYZ][(](?!0deg))/.test(lastF.transform)) && lastF.width == null && lastF.height == null;
        el.animate(s.k, { duration: s.d, delay: s.dl || 0, iterations: s.l ? Infinity : 1, fill: s.l ? "none" : rest ? "backwards" : "both" }); return done(el); }
      var from = { opacity: s.o }; if (s.t) from.transform = s.t;
      // a blur the element starts with (words that come into focus) ends at sharp: the page's own style would keep it blurred
      var bl = el.style.filter; if (bl && /blur/.test(bl)) { from.filter = bl; el.style.filter = "none"; }
      done(el); var cs = getComputedStyle(el), to = { opacity: cs.opacity === "0" ? 1 : cs.opacity, transform: cs.transform === "none" ? "none" : cs.transform }; if (from.filter) to.filter = "none"; if (from.transform && to.transform === "none" && /translate|scale|rotate/.test(from.transform)) to.transform = from.transform.replace(/translate[XYZ3d]*\\([^)]*\\)/g, "translate(0px,0px)").replace(/scale[XYZ3d]*\\([^)]*\\)/g, "scale(1)").replace(/rotate[XYZ3d]*\\([^)]*\\)/g, "rotate(0deg)");
      // two frames, start and end: one frame alone counts as the END, which plays the entrance backwards (visible, fades out, then jumps back)
      el.animate([from, to], { duration: 700, easing: "cubic-bezier(0.16,1,0.3,1)", fill: "backwards" }); return done(el);
    }
    var fx = pick(el.getAttribute("data-appear")); if (!fx) return done(el);
    var c = el.style.getPropertyValue("--center").trim(); el.animate([frame(fx.initial || {}, c), frame(fx.animate || {}, c)], timing(fx.transition)); done(el);
  }
  if (!("IntersectionObserver" in window)) { Array.prototype.forEach.call(els, play); return; }
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); play(e.target); } }); }, { threshold: 0.1 });
  Array.prototype.forEach.call(els, function (el) { var en = el.getAttribute("data-enter"), s = en != null && ENTERS[+en]; if (s && s.p) play(el); else io.observe(el); });   // page-load and looping parts start at once
})();
`;
}

/** Applies the readable names to recorded text (demo events hold class lists and HTML with the builder's names). */
export function renameText(text: string, cap: Pick<CleanCapture, "rename" | "tokens">): string {
  return text.replace(/(?<![\w-])(framer-[A-Za-z0-9_-]+|ssr-variant|hidden-[a-z0-9]+)(?![\w-])/g, (m) => cap.rename[m] ?? m.replace(/^framer-/, "x-")).replace(/--token-[A-Za-z0-9_-]+/g, (m) => cap.tokens[m] ?? m).replace(/--framer-/g, "--t-").replace(/data-framer-/g, "data-");
}

/** The page's fonts as files of the site: each @font-face for Latin text (or with no range) is downloaded to assets/fonts and the CSS points there;
   faces only for other scripts (Cyrillic, Greek, Vietnamese...) are left out. Returns the new CSS and the font files (base64). */
export async function bundleFonts(css: string): Promise<{ css: string; files: Array<{ path: string; b64: string }>; dropped: number }> {
  const files: Array<{ path: string; b64: string }> = []; let dropped = 0; const got = new Map<string, string>();
  const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
  let out = css;
  for (const face of faces) {
    const range = face.match(/unicode-range:\s*([^;}]+)/)?.[1] ?? "";
    const latin = !range || /U\+0{0,2}0?0?(?:00|20)?-?0?0?FF|U\+0-FF|U\+0000-00FF|U\+0020-007F/i.test(range);
    if (!latin) { out = out.replace(face, ""); dropped++; continue; }
    const fam = (face.match(/font-family:\s*"?([^";]+)"?/)?.[1] ?? "font").trim().replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    const weight = face.match(/font-weight:\s*([^;}]+)/)?.[1]?.trim().replace(/\s+/g, "-") ?? "400"; const italic = /font-style:\s*italic/.test(face) ? "-italic" : "";
    let nf = face;
    for (const m of face.matchAll(/url\(\s*["']?(https:[^"')]+)["']?\s*\)/g)) {
      const src = m[1]; let path = got.get(src);
      if (!path) {
        try {
          const r = await fetch(src, { signal: AbortSignal.timeout(15_000) }); if (!r.ok) continue;
          const buf = Buffer.from(await r.arrayBuffer()); if (buf.length > 2_000_000) continue;
          const ext = /\.woff2(\?|$)/i.test(src) || buf.subarray(0, 4).toString() === "wOF2" ? "woff2" : /\.woff(\?|$)/i.test(src) ? "woff" : "ttf";
          path = `assets/fonts/${fam}-${weight}${italic}-${files.length + 1}.${ext}`; files.push({ path, b64: buf.toString("base64") }); got.set(src, path);
        } catch { continue; }
      }
      nf = nf.replace(m[0], `url("../${path}")`);
    }
    out = out.replace(face, nf);
  }
  return { css: out, files, dropped };
}

/** Scroll text reveal (plain JS): text marked data-reveal is split into letters that start faint and light up, left to right, while it scrolls up the screen. */
export function revealScript(): string {
  return `
/* Scroll text reveal: letters light up as the text scrolls past */
(function () {
  var els = document.querySelectorAll("[data-reveal]"); if (!els.length) return;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var items = [];
  Array.prototype.forEach.call(els, function (el) {
    var start = parseFloat(el.getAttribute("data-reveal")) || 0.1; var chars = [];
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 1) return walk(n);
        if (n.nodeType !== 3 || !n.nodeValue.trim()) return;
        var frag = document.createDocumentFragment();
        n.nodeValue.split(/(\\s+)/).forEach(function (w) {
          if (!w) return; if (/^\\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
          var word = document.createElement("span"); word.style.display = "inline-block"; word.style.whiteSpace = "nowrap";
          for (var i = 0; i < w.length; i++) { var c = document.createElement("span"); c.textContent = w[i]; c.style.display = "inline-block"; c.style.opacity = reduce ? 1 : start; c.style.transition = "opacity .25s linear"; word.appendChild(c); chars.push(c); }
          frag.appendChild(word);
        });
        n.parentNode.replaceChild(frag, n);
      });
    };
    walk(el); el.setAttribute("aria-label", el.textContent.replace(/\\s+/g, " ").trim());
    items.push({ el: el, chars: chars, start: start });
  });
  if (reduce) return;
  var tick = function () {
    var vh = window.innerHeight;
    items.forEach(function (it) {
      var r = it.el.getBoundingClientRect(); var p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
      var lit = Math.round(p * it.chars.length);
      for (var i = 0; i < it.chars.length; i++) it.chars[i].style.opacity = i < lit ? 1 : it.start;
    });
  };
  var on = false; window.addEventListener("scroll", function () { if (on) return; on = true; requestAnimationFrame(function () { on = false; tick(); }); }, { passive: true });
  tick();
})();
`;
}
