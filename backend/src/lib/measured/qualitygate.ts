/* QUALITY GATE (15 Dec 2026): the flow looks at its own website before it hands it over.
   Every page opens in a real browser at desktop and phone width and is checked for what a person would see as broken:
   script errors, files that do not load, the template's own names or menu pages left in, a logo you cannot read, a photo that does
   not fill its place, text still hidden after the page has settled, a page wider than the screen, and numbers the client never gave.
   What can be fixed safely is fixed in the files (then the gate looks again); the rest is listed, and the site is marked NOT READY. */
import { mkdtemp, mkdir, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { openBrowser } from "../rendercheck";
import { askJSON } from "./aijson";

type F = { path: string; content?: string; b64?: string | boolean };
export type GateProblem = { page: string; width: number; kind: string; what: string; sel?: string; info?: string };
export type GateResult = { ready: boolean; problems: GateProblem[]; fixed: string[]; checked: number };

/* collects script errors and files that fail to load, from the first line of the page on */
const ERRS = `window.__qe = []; addEventListener("error", function (e) { var t = e.target; if (t && t !== window && (t.src || t.href)) window.__qe.push("file did not load: " + (t.getAttribute("src") || t.getAttribute("href"))); else window.__qe.push("script error: " + (e.message || "")); }, true);
addEventListener("unhandledrejection", function (e) { window.__qe.push("script error: " + (e.reason && e.reason.message || e.reason)); });`;

/* in-page: what a person would see as wrong (runs after the page has settled) */
export const PROBE = (words: string[], facts: string) => `(async () => {
  var out = []; var W = innerWidth; var add = function (kind, what, el) { out.push({ kind: kind, what: String(what).slice(0, 160), sel: el ? csel(el) : undefined, info: el ? desc(el) : undefined }); };
  var desc = function (e) { var cs = getComputedStyle(e), p = e.parentElement, ps = p ? getComputedStyle(p) : null, r = e.getBoundingClientRect(); var cls = typeof e.className === "string" ? e.className : "";
    return e.tagName.toLowerCase() + (cls ? " ." + cls.trim().split(/\\s+/).join(".") : "") + " | " + Math.round(r.width) + "x" + Math.round(r.height) + " at x" + Math.round(r.left) + " y" + Math.round(r.top + scrollY) + " | color " + cs.color + " | background " + cs.backgroundColor + (cs.backgroundImage !== "none" ? " " + cs.backgroundImage.slice(0, 80) : "") + " | font " + cs.fontSize + "/" + cs.lineHeight + " | " + cs.display + " " + cs.position + (ps ? " | parent: " + ps.display + " " + ps.position + " " + Math.round(p.getBoundingClientRect().width) + "x" + Math.round(p.getBoundingClientRect().height) + " overflow " + ps.overflow : "") + " | html: " + e.outerHTML.replace(/\\s+/g, " ").slice(0, 260); };
  // a selector the AI fix round can use for the element a problem is about
  var csel = function (e) { var p = []; for (var n = e; n && n !== document.body && n.parentElement; n = n.parentElement) { if (n.id && /^[A-Za-z][\\w-]*$/.test(n.id)) { p.unshift("#" + n.id); break; } var i = Array.prototype.indexOf.call(n.parentElement.children, n) + 1; p.unshift(n.tagName.toLowerCase() + ":nth-child(" + i + ")"); } var q = (p[0] && p[0].charAt(0) === "#" ? "" : "body>") + p.join(">"); try { return document.querySelector(q) === e ? q : undefined; } catch (x) { return undefined; } };
  (window.__qe || []).forEach(function (e) { add(/^file/.test(e) ? "missing file" : "script error", e); });
  // pictures that did not load
  Array.prototype.forEach.call(document.images, function (im) { if (im.complete && im.naturalWidth === 0 && im.getAttribute("src") && !/^data:image\\/svg/i.test(im.getAttribute("src"))) add("missing file", "picture: " + im.getAttribute("src")); });
  // the template's own names (its brand, its maker, the builder) anywhere a visitor reads
  var text = document.body.innerText; ${JSON.stringify(words)}.forEach(function (w) { var m = text.match(new RegExp("[^\\\\n]{0,30}\\\\b" + w + "\\\\b[^\\\\n]{0,30}", "i")); if (m) add("template left", w + ": \\"" + m[0].trim() + "\\""); });
  Array.prototype.forEach.call(document.querySelectorAll("img[alt]"), function (im) { ${JSON.stringify(words)}.forEach(function (w) { if (new RegExp("\\\\b" + w + "\\\\b", "i").test(im.alt)) add("template left", "picture description: " + im.alt); }); });
  // the template's own pages in the menu (style guide, licences, changelog, password page) or its dropdown lists
  Array.prototype.forEach.call(document.querySelectorAll("header a[href], nav a[href], .w-nav a[href]"), function (a) { var h = a.getAttribute("href") || ""; if (/style-?guide|licen[cs]e|changelog|\\/401\\b|password|template-info|webflow\\.io|framer\\.(website|com)/i.test(h)) add("template left", "menu link: " + (a.textContent || "").trim() + " -> " + h); });
  if (document.querySelector(".w-nav-menu .w-dropdown")) add("template left", "menu still has the template's dropdown lists");
  // 17 Dec (Ledgerly): the template's NAME can be drawn in the footer as a picture, a CSS mask or SVG lettering, so no text search finds it. A big drawn
  // wide shape in the footer that is not the client's logo or name text is the template's name (found here, for every site)
  { var ft = document.querySelector("footer") || Array.prototype.slice.call(document.querySelectorAll("section, [id*=footer], [class*=footer]")).pop(); if (ft) {
    var bigFt = function (e, why) { var r = e.getBoundingClientRect(); if (r.width >= 280 && r.height > 20 && r.width / r.height >= 2.4) add("template left", "the footer holds a big drawn name or logo (" + why + ") that is not the client's, " + Math.round(r.width) + "x" + Math.round(r.height) + "px"); };
    Array.prototype.forEach.call(ft.querySelectorAll("*"), function (e) { var cs = getComputedStyle(e); var mk = cs.maskImage || cs.webkitMaskImage;
      if (mk && mk !== "none" && !/::after/.test("") && getComputedStyle(e, "::after").content === "none") bigFt(e, "CSS mask");
      else if (e.tagName === "IMG" && !/logo-img|own-wordmark/.test(e.className) && /\\\\.(png|webp|svg)(\\\\?|$)/i.test(e.getAttribute("src") || "")) bigFt(e, "picture");
      else if (e.tagName === "svg" && !e.classList.contains("own-wordmark") && e.querySelectorAll("path").length >= 4 && !e.closest("a")) bigFt(e, "svg drawing"); }); } }
  // 16 Dec (Ledgerly): icons drawn with <use href="#id"> point at shapes the copy did not keep, so the FAQ plus signs and the pricing ticks were blank. Found here, by the flow itself
  { var gone = 0; Array.prototype.forEach.call(document.querySelectorAll("use"), function (u) { var h = u.getAttribute("href") || u.getAttribute("xlink:href") || ""; if (h.charAt(0) === "#" && !document.getElementById(h.slice(1))) gone++; }); if (gone) add("icon missing", gone + " icons point at a shape that is not on the page (they show blank)"); }
  // a logo you cannot read: its ink against what is really behind it
  var lcv = document.createElement("canvas").getContext("2d"); var lpx = function (c) { lcv.clearRect(0, 0, 1, 1); lcv.fillStyle = "rgba(0,0,0,0)"; lcv.fillStyle = c; lcv.fillRect(0, 0, 1, 1); var d = lcv.getImageData(0, 0, 1, 1).data; return "rgb(" + d[0] + ", " + d[1] + ", " + d[2] + ")"; };
  var lum = function (c) { c = lpx(c); var m = (c.match(/[\\d.]+/g) || [0, 0, 0]).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
  var solid = function (c) { var m = c.match(/rgba\\([^)]*,\\s*([\\d.]+)\\)/); return c !== "transparent" && (!m || +m[1] >= 0.5); };
  Array.prototype.forEach.call(document.querySelectorAll(".logo"), function (lg) { var r = lg.getBoundingClientRect(); if (!r.width || r.top > 400) return; if (lg.querySelector("img")) return; if (!(lg.textContent || "").trim()) return;   // 18 Dec: an empty mark (its letter sits on the brand colour, drawn by the page itself) has no ink to read

    var under = document.elementsFromPoint(r.left + Math.min(r.width / 2, 40), r.top + r.height / 2), bg = null;
    for (var i = 0; i < under.length && !bg; i++) { var u = under[i]; if (lg.contains(u)) continue; var cs = getComputedStyle(u); if (cs.backgroundImage !== "none") { var g = (cs.backgroundImage.match(/rgba?[(][^)]*[)]/g) || []).filter(function (x) { return !/,\\s*0(\\.0+)?[)]$/.test(x); }); bg = g.length ? g[0] : cs.backgroundImage.indexOf("url(") >= 0 ? "rgb(40, 40, 40)" : null; } else if (solid(cs.backgroundColor)) bg = cs.backgroundColor; }
    bg = bg || "rgb(255, 255, 255)"; if (Math.abs(lum(getComputedStyle(lg).color) - lum(bg)) < 0.3) add("unreadable logo", "logo ink " + getComputedStyle(lg).color + " on " + bg); });
  // a photo that does not fill the shaped place it sits in (an oval, an arch): the template's photo had that place's shape, a stock photo may not
  Array.prototype.forEach.call(document.querySelectorAll("img[data-pic], img[src*='assets/images/i']"), function (im) { var p = im.parentElement; if (!p) return; var pc = getComputedStyle(p), ir = im.getBoundingClientRect(), pr = p.getBoundingClientRect();
    if (pr.height > 40 && pc.overflow !== "visible" && ir.height < pr.height * 0.92 && getComputedStyle(im).objectFit !== "cover") { im.setAttribute("data-gate-fill", ""); add("photo not filling", (im.getAttribute("src") || "") + " fills " + Math.round(ir.height) + " of " + Math.round(pr.height) + "px"); } });
  // 17 Dec (Ledgerly dome): a wide picture shown as a thin strip (its width is 3x more stretched than the picture itself: 1221 x 48 of a 1920 x 676 picture) is a start size the page never
  // replaced, not a design. Found by the flow itself, not by a person looking at the page
  Array.prototype.forEach.call(document.querySelectorAll("img"), function (im) { var r = im.getBoundingClientRect(); if (r.width < 300 || r.height < 4 || !im.naturalWidth || !im.naturalHeight) return; if (im.closest("[data-menu-panel], [data-tabh]") || im.hasAttribute("data-grow")) return;   /* a picture that grows with the scroll starts as a strip on purpose */
    var shown = r.width / r.height, own = im.naturalWidth / im.naturalHeight; if (shown > own * 3 && shown > 8) add("picture squashed", (im.getAttribute("src") || "").slice(-40) + " shown " + Math.round(r.width) + "x" + Math.round(r.height) + " but is " + im.naturalWidth + "x" + im.naturalHeight, im); });
  // 17 Dec (Ledgerly, "1st tab not open"): a page loads with its FIRST tab open (its description is shown, so its title is the tall one). Found by the flow itself: if another title is the
  // open one at load, the tab area is wrong
  Array.prototype.forEach.call(document.querySelectorAll("[data-tabg]"), function (R) { var bs = Array.prototype.filter.call(R.querySelectorAll("[data-tabbtn]"), function (b) { return b.closest("[data-tabg]") === R && !b.closest("[data-tabh]") && b.getBoundingClientRect().height > 0; });
    if (bs.length < 3) return; var hs = bs.map(function (b) { return b.getBoundingClientRect().height; }), mx = Math.max.apply(null, hs), mn = Math.min.apply(null, hs);
    if (mx > mn * 1.25 && hs.filter(function (h) { return Math.abs(h - mx) < 2; }).length === 1 && hs.indexOf(mx) !== 0) add("first tab not open", "tab " + (hs.indexOf(mx) + 1) + " of " + bs.length + " is open at load, the first one is closed", bs[0]); });
  // text still hidden once the page has settled (scrolled through, entrances played)
  for (var y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise(function (r) { setTimeout(r, 120); }); }
  scrollTo(0, 0); await new Promise(function (r) { setTimeout(r, 1500); });
  var hidden = Array.prototype.filter.call(document.querySelectorAll("h1, h2, h3, p, a.button, [class*='button']"), function (e) { if (e.closest("[data-menu-panel]")) return false; /* 18 Dec: a code-built app screen (data-own-screen) is a mock-up: its cards sit in animated demo states, so its words are not page text that must be visible */ if (e.closest("[data-own-screen]")) return false; /* 16 Dec (Ledgerly): a closed tab's description and the other tabs' panels are hidden on purpose until their tab is opened */ if (e.closest("[data-tabg], [data-tabbtn]") || e.closest("[data-swg]") && e.closest("[data-swt1],[data-sws0]")) return false; var o = 1; for (var n = e; n && n !== document.body; n = n.parentElement) { var ncs = getComputedStyle(n); if (ncs.display === "contents") continue; /* 17 Dec: a wrapper with display:contents has no box, so its opacity hides nothing */ o *= +ncs.opacity; } var r = e.getBoundingClientRect(); return /[A-Za-z0-9]{2}/.test(e.textContent || "") && r.width > 2 && r.height > 2 && o < 0.05 && !e.closest(".w-slide:not([data-wfk-active])") && !e.closest("[data-ix-open], [data-ix-close], .w-nav-overlay, .w-dropdown-list, .w-tab-pane:not(.w--tab-active), [aria-hidden='true']"); });
  /* 17 Dec: name the ancestor that carries the opacity (the one to fix), so the repair rounds can act on it */
  var dim = function (e) { for (var n = e; n && n !== document.body; n = n.parentElement) { var c = getComputedStyle(n); if (c.display !== "contents" && +c.opacity < 0.05) return n; } return e; };
  if (hidden.length) { add("hidden text", hidden.length + " pieces, first: \\"" + (hidden[0].textContent || "").trim().slice(0, 50) + "\\"", dim(hidden[0])); hidden.slice(1, 6).forEach(function (h) { add("hidden text", (h.textContent || "").trim().slice(0, 50), dim(h)); }); }
  // 16 Dec (Dentelle): grey placeholder photos and a top bar half off the screen passed the gate unseen
  var empties = Array.prototype.filter.call(document.querySelectorAll("img"), function (im) { var r = im.getBoundingClientRect(); return /placeholder\\.webp/.test(im.getAttribute("src") || "") && r.width > 40 && r.height > 40 && getComputedStyle(im).visibility !== "hidden"; });
  if (empties.length) add("empty photo", empties.length + " grey placeholder pictures, first: " + (empties[0].getAttribute("data-pic") || "") + " at " + Math.round(empties[0].getBoundingClientRect().top + scrollY) + "px");
  Array.prototype.forEach.call(document.querySelectorAll("header, nav, [data-appear], body > * > *"), function (e) { var r = e.getBoundingClientRect(); if (r.top > 160 || r.bottom < 0 || r.width < 200 || r.height > 400) return;
    if (r.right > W + 4 && r.left > 4 && getComputedStyle(e).position !== "static") add("off screen", "top bar ends at " + Math.round(r.right) + "px on a " + W + "px screen"); });
  // 16 Dec (Ember from Aveline): text a box with hidden overflow cuts off (the second copy of a link that rolls in on hover, a slider card off to
  // the side) is not seen by a visitor: it was judged anyway and listed as unreadable (light words on the page colour) and as overlapping its own copy
  var cutOff = function (e) { var r = e.getBoundingClientRect(); if (r.right < 2 || r.left > innerWidth - 2) return true;
    for (var a = e.parentElement; a && a !== document.body; a = a.parentElement) { var cs = getComputedStyle(a); if (cs.overflow === "visible" && cs.overflowX === "visible" && cs.overflowY === "visible" && cs.clipPath === "none") continue;
      var ar = a.getBoundingClientRect(), ix = Math.min(r.right, ar.right) - Math.max(r.left, ar.left), iy = Math.min(r.bottom, ar.bottom) - Math.max(r.top, ar.top);
      if (ix <= 0 || iy <= 0 || ix * iy < r.width * r.height * 0.5) return true; } return false; };
  // text in nearly the same colour as what is behind it (16 Dec: dark words on a deep brand colour)
  var gcv = document.createElement("canvas").getContext("2d"); var px = function (c) { gcv.clearRect(0, 0, 1, 1); gcv.fillStyle = "rgba(0,0,0,0)"; gcv.fillStyle = c; gcv.fillRect(0, 0, 1, 1); var d = gcv.getImageData(0, 0, 1, 1).data; return "rgb(" + d[0] + ", " + d[1] + ", " + d[2] + ", " + d[3] + ")"; };
  var rel = function (c) { c = px(c); var m = (c.match(/[\\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
  var faint = 0, faintEx = "", fseen = [], faintEls = [];
  // what is really under each text (an absolute top bar sits over a banner, not over its parent's box): read on screen, a screen at a time
  for (var fy = 0; fy < document.documentElement.scrollHeight; fy += innerHeight) { scrollTo(0, fy); await new Promise(function (r) { setTimeout(r, 160); });
    Array.prototype.forEach.call(document.querySelectorAll("h1, h2, h3, h4, h5, h6, p, a, span, li, label"), function (e) { if (e.children.length || fseen.indexOf(e) >= 0 || (e.textContent || "").trim().length < 3) return; var r = e.getBoundingClientRect(); if (!r.width || !r.height || r.top < 0 || r.bottom > innerHeight) return; fseen.push(e);
      var o = 1; for (var n = e; n && n !== document.body; n = n.parentElement) { var ncs2 = getComputedStyle(n); if (ncs2.display === "contents") continue; o *= +ncs2.opacity; } if (o < 0.5 || cutOff(e)) return;
      var under = document.elementsFromPoint(r.left + Math.min(r.width / 2, 30), r.top + r.height / 2), bg = null;
      // 16 Dec (Ledgerly about page): the sticky dark top bar lay over a cream subtitle while the page was read, and its colour was taken as the
      // background (a false "unreadable" that the fix then turned white on cream). Only what lies UNDER the words counts; words covered by a bar are skipped
      var from = -1; for (var z = 0; z < under.length; z++) if (under[z] === e || under[z].contains(e)) { from = z; break; } if (from < 0) return;
      for (var i = from; i < under.length && !bg; i++) { var u = under[i]; if (u === e || e.contains(u) || u.contains(e) && u.tagName !== "BODY" && !solid(getComputedStyle(u).backgroundColor) && getComputedStyle(u).backgroundImage === "none") continue; var cs = getComputedStyle(u);
        if (u.tagName === "IMG" || u.tagName === "VIDEO" || u.tagName === "CANVAS") return;
        if (cs.backgroundImage !== "none") { if (cs.backgroundImage.indexOf("url(") >= 0) return; var gs = cs.backgroundImage.match(/rgba?[(][^)]*[)]|#[0-9a-fA-F]{3,8}/g) || []; if (!gs.length) return;
          var gv = gs.map(function (g) { return px(g).match(/[0-9]+/g).map(Number); }).filter(function (v) { return v[3] > 120; }); if (!gv.length) continue; var ur = u.getBoundingClientRect(), gy = r.top + r.height / 2;
          var gf = ur.height > 0 ? Math.max(0, Math.min(1, (gy - ur.top) / ur.height)) : 0.5; if (/to (left|right)|90deg|270deg|radial/.test(cs.backgroundImage)) gf = 0.5;
          var gat = gf * (gv.length - 1), gi = Math.min(Math.max(0, gv.length - 2), Math.floor(gat)), gw = gv.length > 1 ? gat - gi : 0, ga = gv[gi], gb = gv[Math.min(gv.length - 1, gi + 1)];
          bg = "rgb(" + [0, 1, 2].map(function (k) { return Math.round(ga[k] + (gb[k] - ga[k]) * gw); }).join(", ") + ")"; break; } if (solid(cs.backgroundColor)) bg = cs.backgroundColor; }
      bg = bg || "rgb(255, 255, 255)"; var L1 = rel(getComputedStyle(e).color), L2 = rel(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      if (ratio < (e.tagName === "P" ? 4.5 : 3)) { faint++; if (!faintEx) faintEx = "'" + e.textContent.trim().slice(0, 30) + "' " + getComputedStyle(e).color + " on " + bg; if (faintEls.length < 10) faintEls.push([e, "'" + e.textContent.trim().slice(0, 30) + "' " + getComputedStyle(e).color + " on " + bg]); } }); }
  scrollTo(0, 0);
  if (faint) add("unreadable text", faint + " pieces, first: " + faintEx, faintEls[0] && faintEls[0][0]);
  faintEls.slice(1).forEach(function (x) { add("unreadable text", x[1], x[0]); });
  // 16 Dec (strict): a ribbon (ticker) that stands still, text piled on other text, a logo whose colour does not match its menu
  var rrows = []; Array.prototype.forEach.call(document.querySelectorAll("li[aria-setsize], .ticker-item, [data-ticker] > *"), function (it) { var r = it.parentElement; if (r && rrows.indexOf(r) < 0 && r.getClientRects().length) rrows.push(r); });
  var rpos = rrows.map(function (r) { return r.firstElementChild ? r.firstElementChild.getBoundingClientRect().left : 0; });
  await new Promise(function (r) { setTimeout(r, 1500); });
  rrows.forEach(function (r, i) { var now = r.firstElementChild ? r.firstElementChild.getBoundingClientRect().left : 0; if (Math.abs(now - rpos[i]) < 3) add("ribbon not moving", "the ribbon \\"" + (r.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 50) + "\\" stands still", r); });
  var leaves = Array.prototype.filter.call(document.querySelectorAll("h1, h2, h3, h4, h5, h6, p, a, span, li, label, button"), function (e) { if (e.closest("[data-menu-panel], [aria-hidden=true], [data-ribbon]")) return false; var t = ""; for (var c = e.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) t += c.data; if (t.trim().length < 3) return false; var r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false; var o = 1; for (var n = e; n && n !== document.body; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o > 0.5 && getComputedStyle(e).visibility !== "hidden" && !cutOff(e); });
  var lapN = 0;
  for (var a1 = 0; a1 < leaves.length && lapN < 6; a1++) for (var b1 = a1 + 1; b1 < leaves.length; b1++) { var A = leaves[a1], B = leaves[b1]; if (A.contains(B) || B.contains(A)) continue; var ra = A.getBoundingClientRect(), rb = B.getBoundingClientRect();
    var ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top); if (ix <= 2 || iy <= 2) continue;
    if (ix >= 10 && iy >= 5 && iy > 0.18 * Math.min(ra.height, rb.height)) { lapN++; add("text overlaps text", "\\"" + A.textContent.trim().slice(0, 30) + "\\" lies over \\"" + B.textContent.trim().slice(0, 30) + "\\"", A); break; } }
  Array.prototype.forEach.call(document.querySelectorAll(".logo"), function (lg) { if (lg.querySelector("img") || !lg.getClientRects().length) return; var c = getComputedStyle(lg).color;
    if (/^rgb\\((0, 0, 238|85, 26, 139)\\)$/.test(c)) { add("logo colour", "the logo has a plain link colour " + c, lg); return; }
    var bar = lg.closest("nav, header, footer") || lg.parentElement.parentElement; var menu = Array.prototype.filter.call(bar.querySelectorAll("a, p, span"), function (e) { return !lg.contains(e) && !e.contains(lg) && !e.children.length && (e.textContent || "").trim().length > 2 && e.getClientRects().length; })[0]; if (!menu) return;
    var ma = (px(getComputedStyle(menu).color).match(/[0-9]+/g) || []).map(Number), la = (px(c).match(/[0-9]+/g) || []).map(Number), d = Math.abs(ma[0] - la[0]) + Math.abs(ma[1] - la[1]) + Math.abs(ma[2] - la[2]);
    var gray = Math.max(la[0], la[1], la[2]) - Math.min(la[0], la[1], la[2]) < 30; var bb = (px(getComputedStyle(document.documentElement).getPropertyValue("--brand").trim() || "#000").match(/[0-9]+/g) || []).map(Number), db = Math.abs(bb[0] - la[0]) + Math.abs(bb[1] - la[1]) + Math.abs(bb[2] - la[2]);
    if (d > 120 && gray === false && db > 60) add("logo colour", "logo " + c + " does not match its menu " + getComputedStyle(menu).color, lg); });
  // wider than the screen (a sideways scroll on a phone)
  if (document.documentElement.scrollWidth > W + 2) add("sideways scroll", "page is " + document.documentElement.scrollWidth + "px on a " + W + "px screen");
  // numbers a visitor reads as facts ("40K+ clients") that the client never gave
  var facts = ${JSON.stringify(facts)}; var seen = {};
  (text.match(/\\b\\d[\\d,.]*\\s?(k|m|\\+|%)\\+?/gi) || []).forEach(function (n) { var d = n.replace(/[^\\d]/g, ""); if (d && !seen[n] && facts.indexOf(d) < 0) { seen[n] = 1; add("made-up number", n.trim()); } });
  // the same heading or the same card text twice on one page (a writer that filled every card of a row with one text)
  var tally = {}; Array.prototype.forEach.call(document.querySelectorAll("h1, h2, h3, h4, p"), function (e) { var t = (e.textContent || "").replace(/\\s+/g, " ").trim(); if (t.length < 12 || /^\\[.*\\]$/.test(t) || e.closest("a, button, header, footer, nav, .w-nav, [aria-hidden='true'], [data-own-screen], [data-swg]")) return;   /* 18 Dec (Ledgerly): plan cards share feature lines ("Mobile and desktop access"): that is not a writer filling cards with one text; two plans with one NAME are still caught by "repeated name" */   /* a button label ("Our services" on every card) and a [placeholder] may repeat (15 Dec) */ var r = e.getBoundingClientRect(); if (!r.width) return; var tk = e.tagName + "|" + t; tally[tk] = (tally[tk] || 0) + 1; });   /* 18 Dec: counted per tag: the same words as a breadcrumb, a title and a list item (an app screen shows its client three ways) are not one text written three times */
  Object.keys(tally).forEach(function (k) { var t = k.slice(k.indexOf("|") + 1); if (tally[k] > 1 && !/^billed (yearly|monthly|annually)/i.test(t)) add("repeated text", tally[k] + "x '" + t.slice(0, 70) + "'"); });
  // 17 Dec (Ledgerly): two pricing plans were both named "Basic". A SHORT heading (3-11 letters) twice among the headings of one section is a card name written twice
  Array.prototype.forEach.call(document.querySelectorAll("section, main > div, [data-section]"), function (sec) { var c = {}; if (!/[$€£]\\s?\\d|per month|\\/ ?mo\\b|\\bfree\\b/i.test(sec.innerText || "")) return; Array.prototype.forEach.call(sec.querySelectorAll("h2, h3, h4"), function (e) { var t = (e.textContent || "").replace(/\\s+/g, " ").trim(); if (t.length < 3 || t.length > 11 || e.closest("a, button, header, footer, nav, [data-own-screen], [aria-hidden=true], [role=img], aside")) return; var r = e.getBoundingClientRect(); if (!r.width) return; c[t] = (c[t] || 0) + 1; }); Object.keys(c).forEach(function (t) { if (c[t] > 1) add("repeated name", c[t] + "x '" + t + "' in one section (two cards share a name)"); }); });
  // rolling counters (each digit a column of 0-9): from each "+", "%", "k" sign, read the digits SHOWN beside it (inside its box), left to right
  Array.prototype.forEach.call(document.querySelectorAll("body *"), function (sign) { if (sign.children.length || !/^\\s*([+%]|[kKmM]\\+?)\\s*$/.test(sign.textContent || "")) return;
    var box = sign.parentElement; if (!box || !/\\d/.test(box.textContent || "")) return; var br = box.getBoundingClientRect(); if (!br.width) return;
    if (br.height > 120 || br.width > 220) return;   /* 17 Dec: a rolling counter is a small box; a whole app screen drawn in code (a board with a "+" and two counts) is not one */
    var digits = Array.prototype.filter.call(box.querySelectorAll("*"), function (e) { if (e.children.length || !/^\\s*\\d+\\s*$/.test(e.textContent || "")) return false; var r = e.getBoundingClientRect(), cy = r.top + r.height / 2; return r.width && cy > br.top && cy < br.bottom; })
      .sort(function (x, y) { return x.getBoundingClientRect().left - y.getBoundingClientRect().left; }).map(function (e) { return e.textContent.trim(); }).join("");
    var shown = digits + sign.textContent.trim(); if (digits && digits.length <= 7 && facts.indexOf(digits) < 0 && !seen[shown]) { seen[shown] = 1; add("made-up number", "counter shows " + shown + " (not in the client's facts)"); } });
  return JSON.stringify(out);
})()`;

/** Opens every page at each width and lists what is wrong. */
/* 17 Dec (owner: "the AI must check all and find and fix, like you did by hand"): the gate USES the page like a visitor: every top-menu link, every question of an FAQ list.
   It runs after the probe. Problems are named with the element's selector so the repair rounds can act on them. */
const INTERACT = String.raw`(async () => {
  var out = []; var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var csel = function (el) { var p = []; for (var n = el; n && n !== document.body && p.length < 7; n = n.parentElement) { var i = Array.prototype.indexOf.call(n.parentElement.children, n) + 1; p.unshift(n.tagName.toLowerCase() + ":nth-child(" + i + ")"); } return "body>" + p.join(">"); };
  var add = function (kind, what, el) { out.push({ kind: kind, what: String(what).slice(0, 160), sel: el ? csel(el) : undefined }); };
  var shown = function (e) { var r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4; };
  // the top menu: every link to a part of this page must land on that part
  var links = Array.prototype.filter.call(document.querySelectorAll("nav a[href^='#'], header a[href^='#']"), function (a) { return shown(a) && a.getAttribute("href").length > 1; });
  var seenHref = {};
  for (var i = 0; i < links.length; i++) { var a = links[i], h = a.getAttribute("href"); if (seenHref[h]) continue; seenHref[h] = 1;
    var t = document.getElementById(h.slice(1)); if (!t) { add("menu link goes nowhere", """ + (a.textContent || "").trim() + "" -> " + h + " (no such part)", a); continue; }
    scrollTo(0, 0); await sleep(250); a.click(); await sleep(1300); var top = t.getBoundingClientRect().top;
    if (top < -40 || top > innerHeight * 0.6) add("menu link lands wrong", """ + (a.textContent || "").trim() + "" -> " + h + " lands " + Math.round(top) + "px from the top of the screen", a); }
  scrollTo(0, 0);
  // FAQ lists: each question opens, shows its whole answer, and closes with the question still in view
  var qs = Array.prototype.filter.call(document.querySelectorAll("[aria-expanded]"), function (b) { return shown(b) && !b.closest("nav, header, [data-menu-panel]") && (b.textContent || "").trim().length > 6; });
  if (qs.length >= 2) { var card = function (q) { var n = q; for (var k = 0; n && n !== document.body && k < 8; k++, n = n.parentElement) { var cs = getComputedStyle(n); if (/hidden|clip/.test(cs.overflow + cs.overflowY) && n.getBoundingClientRect().width > 300 && n.contains(q)) return n; } return q.parentElement; };
    for (var j = 0; j < Math.min(qs.length, 6); j++) { var q = qs[j]; q.scrollIntoView({ block: "center" }); await sleep(250); var c = card(q), h0 = c.getBoundingClientRect().height;
      q.click(); await sleep(900); var r1 = c.getBoundingClientRect(), qr = q.getBoundingClientRect();
      var leaves = Array.prototype.filter.call(c.querySelectorAll("*"), function (e) { return !e.children.length && (e.textContent || "").trim().length > 40; });
      var cut = leaves.some(function (e) { var er = e.getBoundingClientRect(); return er.height > 2 && er.bottom > r1.bottom + 3; });
      if (r1.height < h0 + 8 || cut) add("question does not open", """ + (q.textContent || "").trim().slice(0, 50) + "" opens to " + Math.round(r1.height) + "px (closed " + Math.round(h0) + "px)" + (cut ? ", answer cut off" : ""), q);
      q.click(); await sleep(900); var r2 = c.getBoundingClientRect(), qr2 = q.getBoundingClientRect();
      if (qr2.top < r2.top - 2 || qr2.bottom > r2.bottom + 2 || Math.abs(r2.height - h0) > 6) add("question does not close", """ + (q.textContent || "").trim().slice(0, 50) + "" after closing: question " + (qr2.top < r2.top - 2 ? "out of its box" : "in place") + ", height " + Math.round(r2.height) + "px (was " + Math.round(h0) + "px)", q); } }
  return JSON.stringify(out);
})()`;

async function look(files: F[], widths: number[], words: string[], facts: string): Promise<GateProblem[]> {
  const { createServer } = await import("http");
  const TYPES: Record<string, string> = { html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", svg: "image/svg+xml", webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", mp4: "video/mp4", webm: "video/webm", woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", json: "application/json", ico: "image/x-icon" };
  const byPath = new Map(files.map((f) => [f.path.replace(/^\/+/, ""), f]));
  const server = createServer((req, res) => {
    const p = decodeURIComponent((req.url ?? "/").split("?")[0]).replace(/^\/+/, "") || "index.html"; const f = byPath.get(p);
    if (!f) { res.writeHead(404); res.end(); return; }
    const body = typeof f.b64 === "string" ? Buffer.from(f.b64, "base64") : f.b64 === true ? Buffer.from(f.content ?? "", "base64") : Buffer.from(f.content ?? "", "utf8");
    res.writeHead(200, { "content-type": TYPES[p.split(".").pop()!.toLowerCase()] ?? "application/octet-stream" }); res.end(body);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
  const pages = [...byPath.keys()].filter((p) => /\.html$/.test(p) && !/^(404|article)\.html$/.test(p)).sort((a, b) => (a === "index.html" ? -1 : b === "index.html" ? 1 : a.localeCompare(b)));
  const runs = pages.flatMap((page) => widths.map((W) => ({ page, W })));
  const dir = await mkdtemp(join(tmpdir(), "elanstercms-gate-")); const out: GateProblem[] = []; let noBrowser = false;
  const worker = async (n: number) => {
    await mkdir(join(dir, `p${n}`), { recursive: true }); const b = await openBrowser(join(dir, `p${n}`), false); if (!b) { noBrowser = true; return; }
    try {
      const { cdp, sessionId } = b; await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: ERRS }, sessionId);
      for (let r = runs.shift(); r; r = runs.shift()) {
        try {
          await cdp.send("Emulation.setDeviceMetricsOverride", { width: r.W, height: r.W < 700 ? 844 : 900, deviceScaleFactor: 1, mobile: r.W < 700 }, sessionId);
          const loaded = new Promise<void>((res) => { const off = cdp.on("Page.loadEventFired", () => { off(); res(); }); setTimeout(() => { off(); res(); }, 20_000); });
          await cdp.send("Page.navigate", { url: base + r.page }, sessionId); await loaded; await new Promise((res) => setTimeout(res, 1500));
          const v = (await cdp.send("Runtime.evaluate", { expression: PROBE(words, facts), awaitPromise: true, returnByValue: true, timeout: 120_000 }, sessionId, 120_000)) as { result?: { value?: string }; exceptionDetails?: { text?: string } };
          if (v.exceptionDetails) out.push({ page: r.page, width: r.W, kind: "check failed", what: v.exceptionDetails.text ?? "" });
          else for (const p of JSON.parse(v.result?.value ?? "[]") as Array<{ kind: string; what: string; sel?: string; info?: string }>) out.push({ page: r.page, width: r.W, ...p });
          if (!v.exceptionDetails && process.env.FLOW_GATE_INTERACT !== "0") { const iv = (await cdp.send("Runtime.evaluate", { expression: INTERACT, awaitPromise: true, returnByValue: true, timeout: 90_000 }, sessionId, 90_000)) as { result?: { value?: string }; exceptionDetails?: { text?: string } };
            if (!iv.exceptionDetails) for (const p of JSON.parse(iv.result?.value ?? "[]") as Array<{ kind: string; what: string; sel?: string }>) out.push({ page: r.page, width: r.W, ...p }); }
        } catch (e) { out.push({ page: r.page, width: r.W, kind: "check failed", what: (e as Error).message.slice(0, 120) }); }
      }
    } finally { await b.close(); }
  };
  try { await Promise.all(Array.from({ length: Math.min(6, runs.length) }, (_, i) => worker(i))); }
  finally { server.close(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
  if (noBrowser && !out.length) throw new Error("No browser is installed on this server.");
  return out;
}

/** Safe, plain fixes in the files for what the gate found; returns what it did. */
function repair(files: F[], problems: GateProblem[], o: { clientName: string; words: string[] }): string[] {
  const done: string[] = []; const css = files.find((f) => f.path === "css/style.css");
  // a stock photo that does not fill its shaped place: it fills it (cropped), like the template's own photo did
  // every page CSS file (a page built from a reference page has its own, 16 Dec)
  if (css && problems.some((p) => p.kind === "photo not filling") && !css.content!.includes("/* gate: photos fill their place */")) {
    for (const c of files.filter((f) => /^css\/(?!style\.css)[\w-]+\.css$/.test(f.path) && f.content)) c.content += `\n/* gate: photos fill their place */\nimg[src^="assets/images/i"]{object-fit:cover}\n`;
    css.content += `\n/* gate: photos fill their place */\nimg[src^="assets/images/i"]{object-fit:cover}\n:where(div,figure,a)>img[src^="assets/images/i"]:only-child{width:100%;height:100%}\n`; done.push("stock photos set to fill their shaped places");
  }
  // the template's own name left in the text: the client's name instead (only in text, never in a file name or address)
  const left = new Set(problems.filter((p) => p.kind === "template left").map((p) => p.what.split(":")[0].toLowerCase()));
  const names = o.words.filter((w) => left.has(w.toLowerCase()) && !/^(webflow|framer|template)$/i.test(w));
  if (names.length) { let n = 0; for (const f of files) if (f.content && /\.html$/.test(f.path)) { const before = f.content;
    f.content = f.content.replace(/>([^<>]+)</g, (m, t: string) => ">" + names.reduce((s, w) => s.replace(new RegExp(`\\b${w}\\b`, "gi"), o.clientName), t) + "<").replace(/(\salt=")([^"]*)(")/g, (m, a, t: string, z) => a + names.reduce((s, w) => s.replace(new RegExp(`\\b${w}\\b`, "gi"), o.clientName), t) + z);
    if (f.content !== before) n++; } if (n) done.push(`the template's name (${names.join(", ")}) replaced by the client's on ${n} pages`); }
  // the template's own pages in the menu: those links go
  if (problems.some((p) => p.kind === "template left" && /^menu link/.test(p.what))) { let n = 0; for (const f of files) if (f.content && /\.html$/.test(f.path)) { const before = f.content;
    f.content = f.content.replace(/<a\b[^>]*href="[^"]*(style-?guide|licen[cs]e|changelog|\/401\b|template-info)[^"]*"[^>]*>[\s\S]*?<\/a>/gi, ""); if (f.content !== before) n++; } if (n) done.push(`the template's own pages taken out of the menu on ${n} pages`); }
  return done;
}

/* 16 Dec (STRICT CORRECTION): what the plain fixes leave (dark words on a dark band, a logo in the wrong colour, text piled on text, text still hidden)
   goes to the AI with each element's selector and what the browser measured; it answers with CSS for those elements. The CSS goes into a <style> on
   THAT page only (the selectors count children, so they fit one page), and the gate looks again. Two rounds at most; what is left stays NOT READY. */
const AI_FIXABLE = /^(unreadable text|unreadable logo|logo colour|text overlaps text|hidden text|off screen|photo not filling)$/;
const AI_SYSTEM = `You fix a finished static website that a strict checker opened in a browser. For each problem you get the page, the screen width, the element's CSS selector
and what the browser measured (size, place, colours, font, display, its parent, its HTML). Answer with JSON only:
{"rules":[{"page":"index.html","sel":"the selector given, or that selector followed by a child part","css":"color:#fff;background-color:var(--brand-deep)","why":"one line"}]}
Rules: fix the cause the visitor sees. Unreadable text: change the text colour (or its own background) so it reads clearly on what is behind it, using the theme
colours var(--brand), var(--brand-dark), var(--brand-deep), var(--brand-ink), #fff or #151515. A logo: the colour of its menu words, or var(--brand). Text over text:
give the holder room (height:auto, position:static, margin, gap, line-height) so nothing overlaps. Hidden text: opacity:1;visibility:visible;transform:none.
Never hide or delete content, never change words or pictures, no url(). A media query is allowed only as "@media (max-width:600px)" in the field "media".`;

async function aiRound(files: F[], todo: GateProblem[], log?: (m: string) => void): Promise<{ n: number; requests: number }> {
  const css = files.find((f) => f.path === "css/style.css")?.content ?? "";
  const theme = /:root\s*\{[^}]*--brand[^}]*\}/.exec(css)?.[0] ?? "";
  const seen = new Set<string>(); const lines: string[] = [];
  for (const p of todo) { const k = p.page + p.sel + p.kind; if (seen.has(k) || lines.length >= 30) continue; seen.add(k);
    lines.push(`- page ${p.page} at ${p.width}px | ${p.kind}: ${p.what}\n  selector: ${p.sel}\n  measured: ${p.info ?? "(none)"}`); }
  const r = await askJSON<{ rules?: Array<{ page?: string; sel?: string; css?: string; media?: string }> }>({ system: AI_SYSTEM, messages: [{ role: "user", content: `Theme: ${theme}\n\nProblems:\n${lines.join("\n")}` }], maxTokens: 3000, tier: "main" });
  if (process.env.FLOW_GATE_DEBUG) require("fs").writeFileSync(process.env.FLOW_GATE_DEBUG, JSON.stringify({ asked: lines, answer: r.value }, null, 1));
  const byPage = new Map<string, string>(); let n = 0;
  const given = new Set(todo.map((p) => p.page + "|" + p.sel));
  for (const x of r.value.rules ?? []) {
    const page = x.page ?? "index.html", sel = (x.sel ?? "").trim(); if (!sel || /[{};<]|\/\*/.test(sel)) continue;
    if (![...given].some((g) => g.startsWith(page + "|") && sel.startsWith(g.slice(page.length + 1)))) continue;   // only the elements the checker named (or inside them)
    const decl = (x.css ?? "").split(";").map((d) => d.trim()).filter(Boolean).map((d) => { const i = d.indexOf(":"); return [d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).trim()]; })
      .filter(([k, v]) => /^[a-z-]+$/.test(k) && !!v && !/[{}<>]|url\(|expression|javascript:/i.test(v) && k !== "content" && !(k === "display" && /none/i.test(v)) && !(k === "visibility" && /hidden|collapse/i.test(v)) && !(k === "opacity" && parseFloat(v) < 0.9))
      .map(([k, v]) => `${k}:${v.replace(/\s*!important/i, "")} !important`).join(";");
    if (!decl) continue; n++;
    const rule = `${sel}{${decl}}`; byPage.set(page, (byPage.get(page) ?? "") + (x.media && /max-width:\s*\d+px/.test(x.media) ? `@media (max-width:${x.media.match(/max-width:\s*(\d+)px/)![1]}px){${rule}}` : rule) + "\n");
  }
  for (const [page, rules] of byPage) { const f = files.find((ff) => ff.path === page); if (!f?.content) continue;
    f.content = f.content.includes("<style data-gate-ai>") ? f.content.replace("<style data-gate-ai>", `<style data-gate-ai>\n${rules}`) : f.content.replace(/<\/head>/i, `<style data-gate-ai>\n${rules}</style>\n</head>`); }
  log?.(`gate: the AI gave ${n} CSS fixes for ${seen.size} problems`);
  return { n, requests: r.requests };
}

/** The gate: look, fix what is safe, look again; ready only when nothing a visitor would notice is left. */
export async function qualityGate(files: F[], o: { clientName: string; templateWords: string[]; facts: string; widths?: number[]; log?: (m: string) => void }): Promise<GateResult> {
  const widths = o.widths ?? [1440, 390]; const words = [...new Set(o.templateWords.filter((w) => w && w.length >= 3 && !new RegExp(`\\b${w}\\b`, "i").test(o.clientName)))];
  let problems = await look(files, widths, words, o.facts); const fixed: string[] = [];
  const done = repair(files, problems, { clientName: o.clientName, words }); fixed.push(...done);
  if (done.length) { o.log?.(`gate: fixed ${done.length} kinds of problem, looking again`); problems = await look(files, widths, words, o.facts); }
  for (let round = 1; round <= 2 && process.env.FLOW_GATE_AI !== "0"; round++) {
    const todo = problems.filter((p) => AI_FIXABLE.test(p.kind) && p.sel); if (!todo.length) break;
    try { const r = await aiRound(files, todo, o.log); if (!r.n) break;
      fixed.push(`AI fix round ${round}: ${r.n} CSS fixes for ${[...new Set(todo.map((p) => p.kind))].join(", ")}`); }
    catch (e) { fixed.push(`AI fix round ${round} could not run (${(e as Error).message.slice(0, 80)})`); break; }
    problems = await look(files, widths, words, o.facts);
  }
  // "made-up number" is listed for the client to confirm, not a reason to hold the site back
  const blocking = problems.filter((p) => p.kind !== "made-up number");
  return { ready: !blocking.length, problems, fixed, checked: new Set(problems.map((p) => p.page)).size };
}

/** Short lines for the build notes: one line per kind of problem, with where it is. */
export function gateReport(g: GateResult): string[] {
  const lines = [g.ready ? "QUALITY GATE: PASSED (every page opened at desktop and phone width; no errors, missing files, template leftovers, unreadable logo, unfilled photos or hidden text)" : "QUALITY GATE: NOT READY. Fix these before the site goes to the client:"];
  for (const f of g.fixed) lines.push(`   fixed by the gate: ${f}`);
  const kinds = new Map<string, GateProblem[]>(); for (const p of g.problems) kinds.set(p.kind, [...(kinds.get(p.kind) ?? []), p]);
  for (const [k, ps] of kinds) { const uniq = [...new Set(ps.map((p) => p.what))]; lines.push(`   ${k} (${ps.length}): ${uniq.slice(0, 4).join(" | ")}${uniq.length > 4 ? ` | +${uniq.length - 4} more` : ""} [${[...new Set(ps.map((p) => `${p.page}@${p.width}`))].slice(0, 4).join(", ")}]`); }
  return lines;
}
