/* The phone menu: when the menu button at the top of the page has no recorded click at this width (the reference's top bar changes while scrolling,
   so its menu cannot always be recorded), the page gets its own: the button opens a panel with the top bar's links, in the theme's colours. */
export const NAV_CSS = `
/* own hovers: every link and button that has no recorded hover gets one (filled buttons lift and darken, text links take the brand colour) */
.own-hv{transition:transform .25s cubic-bezier(.22,.8,.24,1),filter .25s,box-shadow .25s,color .2s}
.own-hv.own-fill:hover{transform:translateY(-2px);filter:brightness(1.18) saturate(1.05);box-shadow:0 10px 24px color-mix(in srgb, var(--brand) 35%, transparent)}
.own-hv.own-fill.own-light:hover{filter:brightness(.9);box-shadow:0 8px 20px rgba(0,0,0,.1)}
.own-hv.own-fill:active{transform:translateY(0);filter:brightness(.95);box-shadow:none}
.own-hv:not(.own-fill):hover,.own-hv:not(.own-fill):hover *{color:var(--brand)!important;--t-text-color:var(--brand)}
.own-hv:not(.own-fill):hover svg{transform:translateX(2px);transition:transform .25s}

/* number counters drawn by the builder's own component (empty in a copy): the size-holder text beside them is shown instead */
:has(> number-flow-react:empty) > span[aria-hidden],:has(> * > number-flow-react:empty) > span[aria-hidden],:has(> number-flow:empty) > span[aria-hidden],:has(> * > number-flow:empty) > span[aria-hidden]{visibility:visible !important}
/* a text logo in a small holder the builder showed with its own code: shown, at its own size */
:has(> .logo){visibility:visible !important;width:auto !important;min-width:max-content !important;height:auto !important;overflow:visible !important;opacity:1 !important;justify-content:flex-start !important}
a:has(.logo){width:auto !important;min-width:max-content !important;overflow:visible !important}   /* 16 Dec (Dentelle): the template's 197px logo link cut the name off */
.logo{font-weight:600;font-size:22px;letter-spacing:-.03em;line-height:1;white-space:nowrap;color:var(--logo-ink,inherit)}
.logo[data-mark]::before{content:attr(data-mark);display:inline-flex;align-items:center;justify-content:center;width:1.25em;height:1.25em;margin-right:.38em;border-radius:.3em;background:var(--brand);color:#fff;font-size:.82em;font-weight:700;letter-spacing:0;vertical-align:-.18em}

/* the reference's menu panel: closed until its menu button is clicked */
[data-stack-hide]{opacity:0 !important;visibility:hidden !important;pointer-events:none !important}
[data-menu-panel]{opacity:0 !important;pointer-events:none !important;transform:translateY(-8px);transition:opacity .3s ease,transform .35s cubic-bezier(.22,.8,.24,1)}
[data-menu-panel].mp-open{opacity:1 !important;pointer-events:auto !important;transform:none}
/* the open panel itself is drawn by the builder on click: here it is a full-height panel in the brand colour on the right, its links dark, above the page */
:has(> [data-menu-panel].mp-open){position:fixed !important;top:0 !important;right:0 !important;left:auto !important;bottom:0 !important;height:100vh !important;width:min(320px,86vw) !important;padding:88px 32px 32px !important;background:var(--brand) !important;z-index:9999 !important;overflow:auto !important;display:flex !important;flex-direction:column !important;align-items:flex-end !important;gap:28px !important;box-shadow:-24px 0 60px rgba(0,0,0,.35);transform:none !important;opacity:1 !important}
[data-menu-panel].mp-open{position:static !important;inset:auto !important;width:auto !important;height:auto !important}   /* the link groups (main links, legal links) stack inside one panel */
[data-menu-panel].mp-open *{color:#141414 !important;--t-text-color:#141414;filter:none !important}
body:has([data-menu-panel].mp-open) nav{z-index:10000 !important}

/* the phone menu (own build) */
.mnav{position:fixed;left:0;right:0;top:var(--mnav-top,64px);z-index:9999;background:#fff;border-bottom:1px solid rgba(0,0,0,.08);box-shadow:0 18px 40px rgba(0,0,0,.08);
  padding:12px 20px 20px;display:flex;flex-direction:column;gap:2px;opacity:0;transform:translateY(-8px);pointer-events:none;transition:opacity .25s,transform .3s cubic-bezier(.22,.8,.24,1)}
.mnav.open{opacity:1;transform:none;pointer-events:auto}
.mnav a{display:block;padding:12px 4px;font-family:var(--mnav-font,inherit);font-weight:500;font-size:17px;line-height:1.3;color:#111;text-decoration:none;border-bottom:1px solid rgba(0,0,0,.06);transition:color .2s,padding-left .25s}
.mnav a:hover{color:var(--brand);padding-left:10px}
.mnav a.cta{margin-top:12px;border:0;border-radius:8px;text-align:center;background:var(--brand);color:var(--brand-ink,#fff)}
.mnav a.cta:hover{background:var(--brand-dark);color:var(--brand-ink,#fff);padding-left:4px}
.mnav a.cta{font-family:inherit;font-size:15px;letter-spacing:.04em}
/* 16 Dec (Ember): on desktop the menu is a card under the button in the site heading font, not a thin strip across the page */
@media (min-width:810px){.mnav{left:50%;right:auto;width:min(480px,92vw);border:1px solid rgba(0,0,0,.08);border-radius:14px;padding:18px 28px 24px;transform:translate(-50%,-8px)}.mnav.open{transform:translate(-50%,0)}.mnav a:not(.cta){font-size:30px;font-weight:400;padding:12px 4px}}
`;

export function navMenuScript(brand: string): string {
  return `
/* Before/after slider (16 Dec, Dentelle): two pictures, the top one cut at the handle; the template's script is not copied, so dragging (the invisible
   range input over it, or a pointer anywhere on it) moves the cut and the handle */
(function () {
  Array.prototype.forEach.call(document.querySelectorAll("[data-ba]"), function (box) {
    var range = box.querySelector('input[type="range"]'), cut = null, knob = null;
    Array.prototype.forEach.call(box.querySelectorAll("*"), function (x) { var st = x.getAttribute("style") || ""; if (!cut && /clip-path:\s*inset/.test(st)) cut = x; else if (!knob && x !== range && /left:\s*50%/.test(st) && /position:\s*absolute/.test(st) && !x.querySelector("input")) knob = x; });
    if (!cut) return;
    function set(v) { v = Math.max(0, Math.min(100, v)); cut.style.clipPath = "inset(0px 0px 0px " + v + "%)"; if (knob) knob.style.left = v + "%"; }
    if (range) { range.min = "0"; range.max = "100"; range.value = "50"; range.style.opacity = "0"; range.style.cursor = "ew-resize"; range.addEventListener("input", function () { set(+range.value); }); }
    else box.addEventListener("pointermove", function (ev) { if (ev.buttons !== 1) return; var r = box.getBoundingClientRect(); set((ev.clientX - r.left) / r.width * 100); });
  });
})();
/* Wave ribbon: an empty SVG path (the template computed its shape while running) above a box of same-size photo tiles with no position.
   Our own wave in the path's colour, with the tiles gliding along it and tilting with the slope; still with reduced motion (16 Dec, Agenciex footer) */
(function () {
  Array.prototype.forEach.call(document.querySelectorAll("svg"), function (svg) {
    var path = svg.querySelector("path"); if (!path || path.getAttribute("d") || svg.children.length !== 1) return;
    var host = svg.parentElement; if (!host) return; var tiles = [];
    Array.prototype.forEach.call(host.parentElement ? host.parentElement.querySelectorAll("img") : [], function (im) { var t = im.parentElement; if (t && getComputedStyle(t).position === "absolute" && t.offsetWidth > 20 && t.offsetWidth < 200) tiles.push(t); });
    if (tiles.length < 5) return;
    var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, t0 = performance.now();
    // the template's fill colour may be a variable the copy does not have: then the ribbon takes the brand colour
    var fc = getComputedStyle(path).fill; if (!fc || fc === "none" || fc === "rgb(0, 0, 0)") path.style.fill = "var(--brand)";
    function frame(now) {
      var W = svg.clientWidth || host.clientWidth, H = svg.clientHeight || host.clientHeight; if (!W || !H) { requestAnimationFrame(frame); return; }
      var ph = still ? 0 : (now - t0) / 4000, A = H * 0.2, mid = H * 0.5, L = W * 0.9;
      function y(x) { return mid + A * Math.sin((x / L) * 2 * Math.PI + ph); } function thick(x) { return 14 + 26 * (0.5 + 0.5 * Math.sin((x / W) * Math.PI * 1.3 + 0.6)); }
      var top = [], bot = []; for (var x = -20; x <= W + 20; x += 8) { top.push(x + "," + (y(x) - thick(x) / 2).toFixed(1)); bot.unshift(x + "," + (y(x) + thick(x) / 2).toFixed(1)); }
      path.setAttribute("d", "M" + top.join(" L") + " L" + bot.join(" L") + " Z");
      // the template's spacing: about two tile widths apart; the rest wait off-screen and slide in
      var gap = tiles[0].offsetWidth * 2.1, loop = Math.max(W + 160, gap * tiles.length), shift = still ? 0 : ((now - t0) / 1000) * 40;
      tiles.forEach(function (t, i) { var x = ((i * gap + shift) % loop) - 80; var slope = Math.atan2(y(x + 4) - y(x - 4), 8) * 180 / Math.PI;
        t.style.transform = "translate(" + (x - t.offsetWidth / 2).toFixed(1) + "px," + (y(x) - t.offsetHeight / 2).toFixed(1) + "px) rotate(" + slope.toFixed(1) + "deg)"; });
      if (!still) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
})();
/* Readable text: the template's text colours were picked for its own colours; on the client's colour some no longer read (16 Dec, Agenciex:
   dark text on deep teal panels). Text on a solid fill it cannot be read on takes white or near-black, whichever reads better. Text over a picture is left alone. */
(function () {
  var cv = document.createElement("canvas").getContext("2d"); function rgb(c) { cv.clearRect(0, 0, 1, 1); cv.fillStyle = "rgba(0,0,0,0)"; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); var d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3]]; }
  function lum(a) { a = a.slice(0, 3).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  // a gradient is read as the average of its colours (16 Dec, Dentelle: the hero heading sat on a brand-colour gradient and was never checked);
  // a picture (url) behind the words is left alone
  // the colour at the words' own height: a top-to-bottom gradient from deep brand colour to pale is dark behind a heading near its top
  function under(cs, box, cy) { var bi = cs.backgroundImage; if (bi === "none") return null; if (/url\\(/.test(bi)) return "pic";
    var cols = bi.match(/rgba?\\([^)]*\\)|#[0-9a-fA-F]{3,8}\\b/g) || []; if (!cols.length) return "pic"; var vs = cols.map(rgb), n = vs.length, bgc = rgb(cs.backgroundColor);
    var br = box.getBoundingClientRect(), f = br.height > 0 ? Math.max(0, Math.min(1, (cy - br.top) / br.height)) : 0.5;
    if (/to (left|right)|90deg|270deg|radial/.test(bi)) f = 0.5; var at = f * (n - 1), i = Math.min(n - 2, Math.floor(at)), w = n > 1 ? at - i : 0;
    var a = vs[Math.max(0, i)], b = vs[Math.min(n - 1, i + 1)], v = [0, 1, 2, 3].map(function (k) { return a[k] + (b[k] - a[k]) * w; });
    if (v[3] < 200 && bgc[3] > 230) return bgc; return v[3] > 120 ? [v[0], v[1], v[2], 255] : "pic"; }
  function fix1(t) { fix(t, true); }
  function fix(root, only) { Array.prototype.forEach.call(only ? [root] : root ? [root].concat([].slice.call(root.querySelectorAll("*"))) : document.querySelectorAll("body *"), function (t) {
    if (![].some.call(t.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim().length > 0; })) return; var r = t.getBoundingClientRect(); if (r.width < 2) return;
    // a colour this script set before is taken off first, so the words are judged again as they are now (a top bar that turns dark when scrolled, then clear again)
    if (t.hasAttribute("data-ink-fix")) { t.style.removeProperty("color"); t.removeAttribute("data-ink-fix"); }
    // what is painted behind the words: a parent's fill, or a layer of a parent laid behind them (16 Dec, Dentelle: the hero's blue gradient is a
    // separate absolute box beside the heading, not its parent, so the white heading was judged against the cream page and turned black)
    var cx = r.left + Math.min(r.width / 2, 30), cy = r.top + r.height / 2;
    // half hidden (an entrance still playing): judged again once it has arrived
    var op = 1; for (var q = t; q && q !== document.body; q = q.parentElement) op *= +getComputedStyle(q).opacity; if (op < 0.5) return;
    var bg = null, onScreen = cy > 0 && cy < innerHeight && cx > 0 && cx < innerWidth;
    // 16 Dec (Lumen): judged by walking the parents, text on a pale card was taken to sit on a dark layer and turned white. On screen, what the
    // browser really paints under the words decides (the elements under that point, from the words' own box down), like the quality gate reads it
    if (onScreen && document.elementsFromPoint) { var st = document.elementsFromPoint(cx, cy), from = -1;
      for (var z = 0; z < st.length; z++) if (st[z] === t || st[z].contains(t)) { from = z; break; }
      if (from >= 0) { for (var z2 = from; z2 < st.length && !bg; z2++) { var u = st[z2]; if (u !== t && t.contains(u)) continue;
          if (/^(IMG|VIDEO|CANVAS|PICTURE|svg)$/.test(u.tagName)) return; var us = getComputedStyle(u), uu = under(us, u, cy); if (uu === "pic") return; if (uu) { bg = uu; break; }
          var uc = rgb(us.backgroundColor); if (uc[3] > 230) bg = uc; }
        if (!bg) bg = rgb(getComputedStyle(document.body).backgroundColor)[3] > 230 ? rgb(getComputedStyle(document.body).backgroundColor) : [255, 255, 255, 255]; } }
    if (!bg) for (var p = t; p; p = p.parentElement) {
      if (p !== t) for (var k = 0; k < p.children.length; k++) { var l = p.children[k]; if (l.contains(t)) continue;
        var ls = getComputedStyle(l); if ((ls.position !== "absolute" && ls.position !== "fixed") || ls.visibility === "hidden" || +ls.opacity === 0 || ls.display === "none") continue;
        var lr = l.getBoundingClientRect(); if (cx < lr.left || cx > lr.right || cy < lr.top || cy > lr.bottom) continue;
        if (/^(IMG|VIDEO|CANVAS|PICTURE)$/.test(l.tagName) || l.querySelector("img,video,canvas,picture")) return;
        var lu = under(ls, l, cy); if (lu === "pic") return; if (lu) { bg = lu; break; }
        var lc = rgb(ls.backgroundColor); if (lc[3] > 230) { bg = lc; break; } }
      if (bg) break;
      var cs = getComputedStyle(p); if (p.tagName === "IMG" || p.tagName === "VIDEO") return; var pu = under(cs, p, cy); if (pu === "pic") return; if (pu) { bg = pu; break; }
      var c = rgb(cs.backgroundColor); if (c[3] > 230) { bg = c; break; } }
    if (!bg) return; var tcs = getComputedStyle(t), tc = rgb(tcs.color);
    // body text needs more contrast than big headings (4.5 for paragraphs and small words, 3 for large ones: the usual reading rule)
    var need = t.tagName === "P" || parseFloat(tcs.fontSize) < 18 ? 4.5 : 3; if (tc[3] < 60 || ratio(tc, bg) >= need) return;
    var w = ratio([255, 255, 255], bg), k = ratio([21, 21, 21], bg); t.style.setProperty("color", w >= k ? "#fff" : "#151515", "important"); t.setAttribute("data-ink-fix", "");
  }); }
  // 16 Dec (Lumen): fixed only at load, text that arrives later (entrances, ribbon copies, the phone layout) kept unreadable colours; each text is
  // judged when it comes on screen and again a moment later, once its entrance has played
  if ("IntersectionObserver" in window) { var seen = new WeakSet(), io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; var t = e.target; fix1(t); setTimeout(function () { fix1(t); }, 1300); }); }, { threshold: 0.2 });
    var watch = function () { Array.prototype.forEach.call(document.querySelectorAll("body *"), function (t) { if (seen.has(t)) return; if (![].some.call(t.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim().length > 0; })) return; seen.add(t); io.observe(t); }); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch); else watch(); addEventListener("load", function () { watch(); setTimeout(watch, 1500); }); }
  // bars that stay on screen (fixed or sticky top bars) change their fill while the page scrolls (16 Dec, MedSpa Glow → gym: the bar turned dark
  // on scroll and its dark menu words and blue logo vanished): they are judged again while scrolling, a few times a second at most
  var bars = null, busy = false;
  addEventListener("scroll", function () { if (busy) return; busy = true; setTimeout(function () { busy = false;
    if (!bars) bars = [].filter.call(document.querySelectorAll("body *"), function (e) { var p = getComputedStyle(e).position; return (p === "fixed" || p === "sticky") && e.getBoundingClientRect().height < 300; });
    bars.forEach(function (b) { fill(b); fix(b); }); }, 250); }, { passive: true });
  // a see-through top bar over the page once scrolled (16 Dec, MedSpa Glow → gym: the template's builder script gives it its scrolled fill, which is
  // not copied, so the menu words lay over the page's own text): it takes the page colour and a soft line while scrolled, and is clear again at the top
  function fill(b) { var r = b.getBoundingClientRect(); if (r.top > 12 || r.height > 200 || r.width < innerWidth * 0.6) return;
    var on = scrollY > 40, cs = getComputedStyle(b);
    if (b.hasAttribute("data-bar-fill")) { if (!on) { b.style.removeProperty("background-color"); b.style.removeProperty("box-shadow"); b.removeAttribute("data-bar-fill"); } return; }
    if (!on || rgb(cs.backgroundColor)[3] > 40 || cs.backgroundImage !== "none") return;
    // a bar whose own pill or panel already has a fill keeps its look
    if ([].some.call(b.querySelectorAll("*"), function (k) { var kr = k.getBoundingClientRect(); return kr.width > r.width * 0.5 && rgb(getComputedStyle(k).backgroundColor)[3] > 200; })) return;
    var page = rgb(getComputedStyle(document.body).backgroundColor); var col = page[3] > 200 ? "rgb(" + page[0] + "," + page[1] + "," + page[2] + ")" : "#fff";
    b.style.setProperty("background-color", col, "important"); b.style.setProperty("box-shadow", "0 1px 0 rgba(0,0,0,.08)"); b.setAttribute("data-bar-fill", ""); }
  if (document.readyState === "complete") fix(); else addEventListener("load", function () { fix(); }); setTimeout(function () { fix(); }, 1500);
})();
/* Growing panel: a tall coloured panel the template widens as its section scrolls in (Agenciex "Brands we build": 10% to 100%). The copy kept its
   start width, so its white text sat on white (15 Dec). It now grows with the scroll; with reduced motion it is simply full width. */
(function () {
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var panels = Array.prototype.filter.call(document.querySelectorAll("[style*='width']"), function (e) {
    var m = (e.getAttribute("style") || "").match(/(^|;)\\s*width:\\s*([\\d.]+)%/); if (!m || +m[2] >= 60) return false;
    var c = getComputedStyle(e); return c.backgroundColor !== "rgba(0, 0, 0, 0)" && c.backgroundColor !== "transparent" && e.getBoundingClientRect().height > 300 && e.parentElement && e.parentElement.getBoundingClientRect().width > 500;
  }).map(function (e) { return { e: e, w0: +(e.getAttribute("style").match(/width:\\s*([\\d.]+)%/)[1]) }; });
  if (!panels.length) return;
  function draw() { panels.forEach(function (p) { if (still) { p.e.style.width = "100%"; return; } var t = p.e.parentElement.getBoundingClientRect().top; var k = Math.max(0, Math.min(1, (innerHeight - t) / (innerHeight * 0.9))); p.e.style.width = (p.w0 + (100 - p.w0) * k).toFixed(2) + "%"; }); }
  addEventListener("scroll", function () { requestAnimationFrame(draw); }, { passive: true }); addEventListener("resize", draw); draw();
})();
/* Card ring (data-own-band): a showcase the template drew in 3D on a canvas ("Drag to spin"), rebuilt as a ring of its cards in CSS 3D. It turns
   slowly on its own, stops on hover, and turns with a drag or swipe; with reduced motion it stays still (15 Dec, Agenciex hero) */
(function () {
  Array.prototype.forEach.call(document.querySelectorAll("[data-own-band]"), function (band) {
    var cards = Array.prototype.slice.call(band.children).filter(function (c) { return c.querySelector && c.querySelector("img"); }); var n = cards.length; if (n < 3) return;
    var ring = document.createElement("div"); ring.className = "own-ring"; band.appendChild(ring); cards.forEach(function (c) { ring.appendChild(c); });
    // set here, not in the CSS: the flow drops CSS rules for classes the page does not have yet
    var imp = function (el, k, v) { el.style.setProperty(k, v, "important"); };
    [["inset", "0"], ["top", "0"], ["left", "0"], ["right", "0"], ["bottom", "0"], ["transform", "none"], ["overflow", "visible"], ["padding", "0"], ["display", "block"], ["width", "auto"], ["height", "auto"]].forEach(function (p) { imp(band, p[0], p[1]); });
    band.style.perspective = "1500px"; ring.style.cssText = "position:absolute;left:0;right:0;top:0;bottom:0;transform-style:preserve-3d;will-change:transform";
    var w = Math.min(220, innerWidth * 0.42), R = Math.max(w * 1.1, (w + 24) / (2 * Math.tan(Math.PI / n)));
    cards.forEach(function (c, k) { Array.prototype.forEach.call(c.children, function (k, j) { if (j === 0) { imp(k, "position", "relative"); imp(k, "width", "100%"); imp(k, "height", "auto"); k.style.aspectRatio = "3 / 4"; k.style.borderRadius = "14px"; k.style.overflow = "hidden"; } else { imp(k, "position", "relative"); imp(k, "transform", "none"); imp(k, "inset", "auto"); imp(k, "width", "auto"); k.style.marginTop = "10px"; k.style.textAlign = "center"; } });
      imp(c, "position", "absolute"); imp(c, "display", "block"); c.style.left = "50%"; c.style.top = "50%"; imp(c, "width", w + "px"); c.style.margin = "0"; c.style.transformStyle = "preserve-3d"; c.style.transform = "translate(-50%,-50%) rotateY(" + (k * 360 / n) + "deg) translateZ(" + R + "px)"; c.style.backfaceVisibility = "hidden"; });
    var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, hover = false, down = false, x0 = 0, a0 = 0, a = 0, moved = 0, v = 0, last = 0;
    function draw() { ring.style.transform = "translateZ(" + (-R) + "px) rotateX(-6deg) rotateY(" + a + "deg)"; }
    band.addEventListener("mouseenter", function () { hover = true; }); band.addEventListener("mouseleave", function () { hover = false; });
    band.addEventListener("pointerdown", function (e) { down = true; moved = 0; x0 = e.clientX; a0 = a; last = e.clientX; band.style.cursor = "grabbing"; });
    window.addEventListener("pointerup", function () { down = false; band.style.cursor = ""; });
    band.addEventListener("pointermove", function (e) { if (!down) return; moved = Math.abs(e.clientX - x0); a = a0 + (e.clientX - x0) * 0.25; v = (e.clientX - last) * 0.25; last = e.clientX; draw(); });
    band.addEventListener("click", function (e) { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
    band.addEventListener("dragstart", function (e) { e.preventDefault(); });
    function step() { if (!down) { if (Math.abs(v) > 0.05) { a += v; v *= 0.94; } else if (!still && !hover) a -= 0.12; } draw(); requestAnimationFrame(step); }
    draw(); requestAnimationFrame(step);
  });
})();
/* 18 Dec (Ledgerly "see"): a video turned into a code screen sat in a box with rounded corners that does not clip (the reference clips the video itself), so the panel showed square corners. The screen takes the nearest rounded ancestor's radius. */
(function () {
  Array.prototype.forEach.call(document.querySelectorAll("[data-fromvideo]"), function (v) {
    var a = v.parentElement; for (var k = 0; a && k < 6; k++, a = a.parentElement) { var r = getComputedStyle(a).borderRadius; if (r && r !== "0px") { v.style.borderRadius = r; v.style.overflow = "hidden"; break; } }
  });
})();
/* Stacked slides: a fade-in block that sits exactly on a visible sibling is a hidden slide of the reference (shown later by its own buttons), not an entrance: it stays hidden, so two texts never pile up. */
(function () {
  function box(e) { var r = e.getBoundingClientRect(); return r; }
  Array.prototype.forEach.call(document.querySelectorAll("[data-enter]"), function (el) {
    var p = el.parentElement; if (!p) return; if (el.closest("[data-tabg]")) return; /* 18 Dec (Ledgerly, "dashboard not working"): the panels of a tab group sit on each other by design and the tab script shows the chosen one; the code-built panels carry text, so this rule hid three of four for good (!important) */ var a = box(el); if (a.width < 200 || a.height < 100) return;
    Array.prototype.some.call(p.children, function (s) {
      if (s === el || s.hasAttribute("data-enter") || s.hasAttribute("data-stack-hide")) return false;
      var b = box(s); if (b.width < 200 || b.height < 100) return false; var w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 0 && h > 0 && w * h > 0.6 * Math.min(a.width * a.height, b.width * b.height) && (s.textContent || "").trim()) { el.setAttribute("data-stack-hide", ""); return true; }
      return false; });
  });
})();
/* Slide arrows: the small text-less buttons next to a set of stacked slides step through them (the hidden ones above). */
(function () {
  var groups = []; Array.prototype.forEach.call(document.querySelectorAll("[data-stack-hide]"), function (el) { var p = el.parentElement; if (groups.indexOf(p) < 0) groups.push(p); });
  groups.forEach(function (p) {
    var slides = Array.prototype.filter.call(p.children, function (c) { var r = c.getBoundingClientRect(); return r.width >= 200 && r.height >= 100; });
    if (slides.length < 2) return; var at = slides.findIndex(function (s) { return !s.hasAttribute("data-stack-hide"); });
    var host = p, btns = [];
    for (var k = 0; k < 5 && host && btns.length < 2; k++) { host = host.parentElement; if (!host) break;
      btns = Array.prototype.filter.call(host.querySelectorAll("*"), function (b) { if (p.contains(b)) return false; var r = b.getBoundingClientRect(); return r.width >= 16 && r.width <= 90 && r.height >= 16 && r.height <= 90 && !(b.textContent || "").trim() && (b.tagName === "BUTTON" || getComputedStyle(b).cursor === "pointer"); });
      btns = btns.filter(function (b) { return !btns.some(function (o) { return o !== b && o.contains(b); }); }); }
    if (btns.length < 2) return; btns.sort(function (a, b) { return a.getBoundingClientRect().left - b.getBoundingClientRect().left; });
    function show(i) { at = (i + slides.length) % slides.length; slides.forEach(function (s, j) { if (j === at) s.removeAttribute("data-stack-hide"); else s.setAttribute("data-stack-hide", ""); }); }
    btns[0].addEventListener("click", function (e) { e.preventDefault(); show(at - 1); });
    btns[btns.length - 1].addEventListener("click", function (e) { e.preventDefault(); show(at + 1); });
  });
})();
/* Slideshow (16 Dec, Dentelle phone "Treatments" 01–05): a row of slides (a list) inside a box that clips it; the builder's script moved the row and
   played it by itself, so the copy stood on slide 1 and its arrows did nothing. Our own: the two buttons beside it step the row one slide; it moves on by
   itself every 5 s while on screen, until the visitor uses an arrow or touches it. Reduced motion: no autoplay. */
(function () {
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  Array.prototype.forEach.call(document.querySelectorAll("ul"), function (ul) {
    var box = ul.parentElement; if (!box || ul.children.length < 2 || getComputedStyle(box).overflow !== "hidden" || getComputedStyle(ul).display !== "flex") return;
    var slide = function (li) { return getComputedStyle(li).display === "contents" ? li.firstElementChild : li; };
    var first = slide(ul.children[0]), second = slide(ul.children[1]); if (!first || !second) return;
    var step = function () { return second.getBoundingClientRect().left - first.getBoundingClientRect().left; };
    if (!(step() > 40) || ul.scrollWidth <= box.clientWidth + 4 && step() * (ul.children.length - 1) <= box.clientWidth) return;
    var host = box, btns = [];
    for (var k = 0; k < 7 && host && btns.length < 2; k++) { host = host.parentElement; if (!host) break;
      btns = Array.prototype.filter.call(host.querySelectorAll("button, [role=button], [aria-label*=revious], [aria-label*=ext]"), function (b) { return !ul.contains(b) && b.getClientRects().length && !(b.textContent || "").trim(); });
      btns = btns.filter(function (b) { return !btns.some(function (o) { return o !== b && o.contains(b); }); }); }
    var at = 0, n = ul.children.length, user = false;
    ul.style.transition = "transform .6s cubic-bezier(.22,1,.36,1)";
    function go(i) { var d = step(); at = (i + n) % n; ul.style.transform = "translateX(" + (-at * d) + "px)"; }
    if (btns.length >= 2) { btns.sort(function (a, b) { var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return ra.left - rb.left || ra.top - rb.top; });
      btns[0].addEventListener("click", function (e) { e.preventDefault(); user = true; go(at - 1); });
      btns[btns.length - 1].addEventListener("click", function (e) { e.preventDefault(); user = true; go(at + 1); }); }
    ["pointerdown", "touchstart"].forEach(function (t) { box.addEventListener(t, function () { user = true; }, { passive: true }); });
    if (calm) return; var seen = false;
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }, { threshold: 0.4 }).observe(box);
    setInterval(function () { if (seen && !user && !document.hidden) go(at + 1); }, 5000);
    addEventListener("resize", function () { go(at); });
  });
})();
/* Bar charts: a fill bar captured at height 0% grows to the number in its label when it scrolls into view (the builder's own chart script is not copied). */
(function () {
  var bars = Array.prototype.filter.call(document.querySelectorAll("div[style*='height:0%']"), function (b) { return /position:\\s*absolute/.test(b.getAttribute("style")) && /bottom:\\s*0/.test(b.getAttribute("style")); });
  bars.forEach(function (b) {
    var lab = b.parentElement && Array.prototype.find.call(b.parentElement.children, function (s) { return s !== b && /\\d/.test(s.textContent || ""); });
    var n = lab ? parseFloat((lab.textContent.match(/\\d+(\\.\\d+)?/) || [])[0]) : NaN; if (!(n > 0)) return; n = Math.min(100, n);
    b.style.transition = "height 1.1s cubic-bezier(.2,.7,.2,1)";
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { b.style.height = n + "%"; io.disconnect(); } }); }, { threshold: 0.2 });
    io.observe(b.parentElement);
  });
})();
/* Placeholders on a dark page: the light placeholder picture is dimmed to a dark grey box, so it does not glare until the client's photo replaces it. */
(function () {
  var m = getComputedStyle(document.body).backgroundColor.match(/\\d+/g); if (!m) return;
  if ((0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 > 0.3) return;
  Array.prototype.forEach.call(document.querySelectorAll("img[src*='placeholder']"), function (i) { i.style.filter = "grayscale(1) brightness(.32)"; });
})();
/* Card tabs: a row of cards where one is open (wide) and the others closed (narrow): a click opens that card and closes the other.
   The builder draws the open card's content on click; here the open card's layout is reused with the clicked card's own number, title and label. */
(function () {
  function leaves(e) { return Array.prototype.filter.call(e.querySelectorAll("p,h1,h2,h3,h4,h5,h6"), function (x) { return !x.querySelector("p,h1,h2,h3,h4,h5,h6"); }); }
  function txt(e) { return (e.textContent || "").replace(/\\s+/g, " ").trim(); }
  var titles = {};   // hidden copies (other widths) show "02 Verified Contacts verification": number + title + label
  Array.prototype.forEach.call(document.querySelectorAll("a,div"), function (c) { var l = leaves(c); if (l.length !== 3) return; var n = txt(l[0]); if (/^\\d{2}$/.test(n)) titles[n + "|" + txt(l[2])] = txt(l[1]); });
  Array.prototype.forEach.call(document.querySelectorAll("div"), function (row) {
    var kids = Array.prototype.filter.call(row.children, function (k) { return k.getClientRects().length; }); if (kids.length < 3 || kids.length > 6) return;
    var ws = kids.map(function (k) { return k.getBoundingClientRect().width; }), hs = kids.map(function (k) { return k.getBoundingClientRect().height; });
    var wide = kids.filter(function (k, i) { return ws[i] > 1.6 * Math.min.apply(null, ws); }); if (wide.length !== 1 || Math.min.apply(null, hs) < 250) return;
    if (!kids.every(function (k) { var l = leaves(k); return l.length >= 2 && /^\\d{1,2}$/.test(txt(l[0])); })) return;
    var open = wide[0], openHTML = open.innerHTML, openCls = open.className, narrow = kids.filter(function (k) { return k !== open; })[0], narrowHTML = narrow.innerHTML, narrowCls = narrow.className;
    var data = kids.map(function (k) { var l = leaves(k), n = txt(l[0]), lab = txt(l[l.length - 1]); return k === open ? { n: n, lab: lab, t: txt(l[1]), d: l.length > 3 ? txt(l[2]) : "" } : { n: n, lab: lab, t: titles[n + "|" + lab] || lab, d: "" }; });
    function fill(k, html, d, isOpen) { k.innerHTML = html; var l = leaves(k); l[0].textContent = d.n; l[l.length - 1].textContent = d.lab;
      if (isOpen && l.length >= 3) { l[1].textContent = d.t; if (l.length > 3) { l[2].textContent = d.d; l[2].style.display = d.d ? "" : "none"; } } }
    kids.forEach(function (k, i) { k.style.cursor = "pointer"; k.addEventListener("click", function () { if (k.className === openCls) return;
      kids.forEach(function (o, j) { var isOpen = o === k; o.className = isOpen ? openCls : narrowCls; fill(o, isOpen ? openHTML : narrowHTML, data[j], isOpen); }); }); });
  });
})();
/* Own review arrows: while the reviews are still placeholders (the client has not given any), there is one review: the counter says 01/01 and the arrows rest */
(function () {
  function setup() {
    Array.prototype.forEach.call(document.querySelectorAll("button[aria-label], a[aria-label]"), function (b) {
      if (!/^(next|previous|prev)\\b/i.test(b.getAttribute("aria-label") || "")) return;
      var box = b; for (var i = 0; i < 8 && box && !/\\[[^\\]]*(words|customer)[^\\]]*\\]/i.test(box.innerText || ""); i++) box = box.parentElement;
      if (!box || !/\\[[^\\]]*(words|customer)[^\\]]*\\]/i.test(box.innerText || "")) return;
      b.style.opacity = ".35"; b.style.pointerEvents = "none"; b.setAttribute("aria-disabled", "true"); b.title = "More reviews show here once they are added";
      Array.prototype.forEach.call(box.querySelectorAll("*"), function (e) { if (e.children.length === 0 && /^\\s*\\d{2}\\s*\\/\\s*\\d{2}\\s*$/.test(e.textContent)) e.textContent = e.textContent.replace(/\\d{2}\\s*$/, "01"); });
      // the counter's total on its own ("05" beside "01"): one review for now
      Array.prototype.forEach.call(box.querySelectorAll("*"), function (e) { if (e.children.length === 0 && /^\\s*\\/?\\s*\\d{2}\\s*$/.test(e.textContent)) e.textContent = e.textContent.replace(/\\d{2}/, "01"); });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(setup, 40); }); else setTimeout(setup, 40);
})();

/* Own accordion: a button followed by a closed answer box (height 0, hidden overflow) is a question; a click opens it smoothly and closes the others of its list */
(function () {
  function shown(e) { return e.getClientRects().length > 0; }
  function setup() {
    var keys = {};
    Array.prototype.forEach.call(document.querySelectorAll("div, section"), function (e) {
      var p = e.previousElementSibling; if (!p || !shown(e) || e.getBoundingClientRect().height >= 1) return;
      var cs = getComputedStyle(e); if (!/hidden|clip/.test(cs.overflow + cs.overflowY) || (e.textContent || "").trim().length < 20) return;
      if (!(p.tagName === "BUTTON" || getComputedStyle(p).cursor === "pointer" || e.hasAttribute("data-faq-a"))) return;
      var k = (e.getAttribute("class") || "").split(/\\s+/)[0]; if (k) keys[k] = 1;
    });
    Object.keys(keys).forEach(function (k) {
      var items = Array.prototype.filter.call(document.getElementsByClassName(k), function (e) { return shown(e) && e.previousElementSibling; });
      items.forEach(function (ans) {
        var btn = ans.previousElementSibling; if (btn.__acc) return; btn.__acc = 1; btn.style.cursor = "pointer"; btn.setAttribute("aria-expanded", ans.getBoundingClientRect().height > 1 ? "true" : "false");
        ans.style.transition = "height .4s cubic-bezier(.22,.8,.24,1)";
        var icon = Array.prototype.filter.call(btn.querySelectorAll("*"), function (x) { return /rotate\\(9\\d/.test(x.getAttribute("style") || ""); })[0];
        if (icon) { icon.__rot = icon.style.transform; icon.style.transition = "transform .35s"; }
        function set(open) {
          var h = ans.scrollHeight; ans.style.height = (open ? 0 : ans.getBoundingClientRect().height) + "px"; ans.offsetHeight;
          ans.style.height = open ? h + "px" : "0px"; btn.setAttribute("aria-expanded", open ? "true" : "false");
          if (icon) icon.style.transform = open ? "rotate(0deg)" : icon.__rot;
          if (open) setTimeout(function () { if (btn.getAttribute("aria-expanded") === "true") ans.style.height = "auto"; }, 420);
        }
        if (ans.getBoundingClientRect().height > 1 && icon) icon.style.transform = "rotate(0deg)";
        btn.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation();
          var open = btn.getAttribute("aria-expanded") !== "true";
          if (open) items.forEach(function (o) { if (o !== ans && o.previousElementSibling.getAttribute("aria-expanded") === "true") { o.previousElementSibling.click(); } });
          set(open); });
      });
    });
  }
  // 16 Dec (Accretion FAQ, Framer variants): the answer is not 0 px itself; its PARENT is cut at the question's height (overflow clip) and the answer
  // hangs below the cut. The parent is what opens: from its closed height to its full height; the other answers of the list close
  function setup2() {
    var groups = [];
    Array.prototype.forEach.call(document.querySelectorAll("div"), function (e) {
      var p = e.previousElementSibling; if (!p || e.__acc2 || !shown(e) || (e.textContent || "").trim().length < 20) return;
      var q = (p.textContent || "").trim(); if (q.length < 4 || q.length > 200 || getComputedStyle(p).cursor !== "pointer") return;
      var C = e.parentElement, cs = C && getComputedStyle(C); if (!C || !/hidden|clip/.test(cs.overflow + cs.overflowY)) return;
      var cr = C.getBoundingClientRect(), er = e.getBoundingClientRect(); if (cr.height < 4 || er.top < cr.bottom - 3 || C.scrollHeight < cr.height + 10) return;
      groups.push({ C: C, ans: e, btn: p, h0: cr.height });
    });
    if (groups.length < 2) return; groups.forEach(function (g) { g.ans.__acc2 = 1; });
    groups.forEach(function (g) { g.btn.setAttribute("aria-expanded", "false"); g.btn.setAttribute("role", "button"); g.btn.setAttribute("tabindex", "0");
      g.C.style.transition = "height .4s cubic-bezier(.22,.8,.24,1)"; g.C.style.justifyContent = "flex-start"; g.C.style.alignContent = "flex-start";   /* centred content would spill equally above the question when the box is cut */ var icon = g.btn.querySelector("svg"); if (icon) { icon.style.transition = "transform .35s"; g.icon = icon; } });
    // 17 Dec (Ledgerly): the card around the answer (and its wrapper, and the list) is fixed at the closed height by the builder's own rules, so the opened answer
    // was cut off. Every wrapper that holds the cut box, and the same-height fill layers beside them, grows by the same amount and goes back when closed
    var common = groups[0].C.parentElement; while (common && !groups.every(function (g) { return common.contains(g.C); })) common = common.parentElement;
    groups.forEach(function (g) { g.chain = []; var seen = [];
      var add = function (el) { if (el && seen.indexOf(el) < 0 && el !== document.body) { seen.push(el); g.chain.push({ el: el, h0: el.getBoundingClientRect().height }); } };
      var a = g.C.parentElement, top = null;
      while (a && a !== document.body) { add(a); if (a === common) { top = a; break; } a = a.parentElement; }
      // above the list: wrappers that are exactly as tall as the list grow with it
      for (var up = top && top.parentElement, k = 0; up && up !== document.body && k < 3 && Math.abs(up.getBoundingClientRect().height - top.getBoundingClientRect().height) < 3; up = up.parentElement, k++) add(up);
      // fill and border layers beside the cut box and its wrappers (same height as the thing they sit behind)
      g.chain.slice().concat([{ el: g.C, h0: g.h0 }]).forEach(function (c) { var p = c.el.parentElement; if (!p || c.el === common) return; Array.prototype.forEach.call(p.children, function (sb) { var r = sb.getBoundingClientRect(); if (sb !== c.el && !groups.some(function (o) { return sb.contains(o.C); }) && r.height > 20 && Math.abs(r.height - c.h0) < 3) add(sb); }); });
      g.chain.forEach(function (c) { c.el.style.transition = "height .4s cubic-bezier(.22,.8,.24,1)"; }); });
    function set(g, open) {
      if (open && g.ans.getBoundingClientRect().height < 2) g.ans.style.height = "auto";
      var from = g.C.getBoundingClientRect().height; g.C.style.height = from + "px"; g.C.offsetHeight;
      var full = open ? g.C.scrollHeight : g.h0; var delta = open ? full - g.h0 : 0;
      g.chain.forEach(function (c) { c.el.style.height = (c.h0 + delta) + "px"; });
      g.C.style.height = full + "px"; g.btn.setAttribute("aria-expanded", open ? "true" : "false");
      // a clipped box can be scrolled by the browser (focus, scroll anchoring) while it resizes; the question must stay in view
      var home = function () { g.C.scrollTop = 0; g.chain.forEach(function (c) { c.el.scrollTop = 0; }); }; home(); setTimeout(home, 60); setTimeout(home, 450);
      if (g.icon) g.icon.style.transform = open ? "rotate(45deg)" : "";
    }
    groups.forEach(function (g) {
      function go(ev) { ev.preventDefault(); ev.stopPropagation(); var open = g.btn.getAttribute("aria-expanded") !== "true";
        groups.forEach(function (o) { if (o !== g && o.btn.getAttribute("aria-expanded") === "true") set(o, false); });
        set(g, open); }
      // the whole row takes the click, as on the reference (a border or fill layer lies over the question and would catch it)
      var row = g.C; for (var up = g.C.parentElement, n = 0; up && n < 4 && getComputedStyle(up).cursor === "pointer" && (up.textContent || "").trim().indexOf((g.btn.textContent || "").trim()) === 0; up = up.parentElement, n++) row = up;
      row.addEventListener("click", go); row.style.cursor = "pointer";
      g.btn.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") go(ev); });
    });
  }
  /* 18 Dec (Ledgerly, owner: "FAQ and tabs not working"): the page is large and its layout, fonts and entrance animations settle after the first 60 ms; the lists were looked for once and, when the rows were not yet in their final shape, never again (dead FAQ). Looked for again after the full load and twice later; a row is only taken once it has been wired. */
  function all() { setup(); setup2(); }
  function later() { setTimeout(all, 30); addEventListener("load", function () { setTimeout(all, 200); setTimeout(all, 1200); setTimeout(all, 3000); }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", later); else later();
})();

/* 17 Dec (Ledgerly): the builder's ticker (a row of logos that slides) is written invisible (opacity:0) and revealed and moved by the builder's own script, which the copy does not have.
   Each such row is shown and slid in an endless loop: the items repeat until they fill the width, then the row moves by the width of one set */
(function () {
  function run() {
    Array.prototype.forEach.call(document.querySelectorAll("section"), function (sec) {
      if (sec.__tick) return; var st = sec.getAttribute("style") || ""; if (!/opacity:\s*0/.test(st) || !/display:\s*flex/.test(st)) return;
      var ul = sec.querySelector(":scope > ul"); if (!ul || ul.children.length < 3) return; var sr = sec.getBoundingClientRect(); if (sr.width < 80 || sr.height < 8) return;
      sec.__tick = 1; sec.style.opacity = "1"; sec.style.overflow = "hidden"; var fade = "linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent)"; sec.style.webkitMaskImage = fade; sec.style.maskImage = fade;   /* the reference's rows fade out at both edges */
      var items = Array.prototype.filter.call(ul.children, function (li) { return li.getAttribute("aria-hidden") !== "true"; }); if (!items.length) items = Array.prototype.slice.call(ul.children, 0, Math.max(1, Math.floor(ul.children.length / 2)));
      var cs = getComputedStyle(ul), gap = parseFloat(cs.columnGap || cs.gap) || 0;
      function setW() { return items.reduce(function (t, li) { return t + li.getBoundingClientRect().width + gap; }, 0); }
      var W = setW(); if (W < 20) return;
      var total = function () { return Array.prototype.reduce.call(ul.children, function (t, li) { return t + li.getBoundingClientRect().width + gap; }, 0); };
      var guard = 0; while (total() < sr.width + W * 1.2 && guard++ < 12) items.forEach(function (li) { var c = li.cloneNode(true); c.setAttribute("aria-hidden", "true"); ul.appendChild(c); });
      ul.style.justifyContent = "flex-start"; ul.style.flexShrink = "0"; ul.style.width = "max-content"; ul.style.willChange = "transform";
      if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      var speed = 45; ul.animate([{ transform: "translate3d(0,0,0)" }, { transform: "translate3d(" + (-W) + "px,0,0)" }], { duration: Math.max(4000, W / speed * 1000), iterations: Infinity, easing: "linear" });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(run, 80); }); else setTimeout(run, 80);
  addEventListener("load", function () { setTimeout(run, 200); }); addEventListener("resize", function () { setTimeout(run, 300); });
})();

/* own hovers for links and buttons the reference's recording has none for */
(function () {
  function fill(e) { for (var n = e, i = 0; n && i < 3; n = n.firstElementChild, i++) { var b = getComputedStyle(n).backgroundColor; if (b && !/rgba\\(0, 0, 0, 0\\)|transparent/.test(b)) return b; } return ""; }
  // the template's own hovers: its CSS :hover rules and its recorded hover looks (data-ix). A link that has one keeps it; ours is only for the rest
  // (15 Dec: our brand-colour text on hover covered the template's white text on a brand fill, so the button's words vanished)
  var HOVERS = [];
  try { Array.prototype.forEach.call(document.styleSheets, function (sh) { var rs; try { rs = sh.cssRules; } catch (x) { return; } (function walk(list) { Array.prototype.forEach.call(list, function (r) { if (r.cssRules && !r.selectorText) return walk(r.cssRules); var t = r.selectorText || ""; if (t.indexOf(":hover") < 0 || t.indexOf("own-hv") >= 0) return; t.split(",").forEach(function (one) { var i = one.indexOf(":hover"); if (i < 0) return; var base = one.slice(0, i).replace(/^.*body:has[(]/, "").trim(); if (base) HOVERS.push(base); }); }); })(rs); }); } catch (x) { /* no rules read */ }
  function hasOwn(e) { if (e.matches("[data-ix]") || e.querySelector("[data-ix]")) return true; for (var k = 0; k < HOVERS.length; k++) { try { if (e.matches(HOVERS[k]) || e.closest(HOVERS[k])) return true; } catch (x) { /* a selector this browser cannot test */ } } return false; }
  function go() { Array.prototype.forEach.call(document.querySelectorAll("a[href], button"), function (e) {
    if (e.querySelector("img") && !e.textContent.trim() || e.closest(".mnav") || hasOwn(e)) return; var f = fill(e);
    // every link and button gets the plain CSS hover: filled ones lift and darken, text links take the brand colour
    e.classList.add("own-hv"); if (f) { e.classList.add("own-fill"); var m = f.match(/[\\d.]+/g); if (m && (0.3 * m[0] + 0.59 * m[1] + 0.11 * m[2]) > 185) e.classList.add("own-light"); } }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(go, 50); }); else setTimeout(go, 50);
})();

/* Sticky banner: the background stays while the banner's words scroll away (the builder's own scroll effect is not copied) */
(function () {
  function setup() {
    var h1 = Array.prototype.filter.call(document.querySelectorAll("h1"), function (h) { return h.getClientRects().length; })[0]; if (!h1) return;
    var st = h1.parentElement; while (st && st !== document.body && getComputedStyle(st).position !== "sticky") st = st.parentElement;
    if (!st || st === document.body || st.getBoundingClientRect().height < window.innerHeight * 0.6) return;
    var box = h1; while (box.parentElement && box.parentElement !== st) box = box.parentElement;   // the banner's content block (the background is its sibling)
    if (box === st || box.__sc) return; box.__sc = 1; box.style.willChange = "transform,opacity"; if (getComputedStyle(box).position === "static") box.style.position = "relative"; box.style.zIndex = "2";   // the words stay above the background layer (it has its own z-index)
    var start = st.getBoundingClientRect().top + window.scrollY, tick = false;
    function on() { tick = false; var y = window.scrollY - start, from = window.innerHeight * 0.3, d = Math.max(0, y - from) * 2;   // gone before the next part's words arrive, so the two never overlap
      box.style.transform = d ? "translateY(" + (-d) + "px)" : ""; box.style.opacity = String(Math.max(0, 1 - d / (window.innerHeight * 0.9))); box.style.visibility = d > window.innerHeight * 0.9 ? "hidden" : ""; }
    window.addEventListener("scroll", function () { if (!tick) { tick = true; requestAnimationFrame(on); } }, { passive: true }); on();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(setup, 60); }); else setTimeout(setup, 60);
})();

/* Text logo: the colour of the top bar's own text next to it (a link's default blue never shows) */
(function () {
  function setup() { Array.prototype.forEach.call(document.querySelectorAll(".logo"), function (lg) {
    var bar = lg.closest("nav, header") || lg.parentElement.parentElement; var ref = Array.prototype.filter.call(bar.querySelectorAll("p, span, a"), function (e) { return e !== lg && !e.contains(lg) && e.children.length === 0 && (e.textContent || "").trim() && e.getClientRects().length && !/^rgb\\((0, 0, 238|85, 26, 139)\\)$/.test(getComputedStyle(e).color); })[0];   // 16 Dec: a plain link's default blue (or visited purple) was copied into the logo
    if (!ref) { var t = document.querySelector("h1"); ref = t; } if (ref) { var ink = getComputedStyle(ref).color, lum = function (s) { var m = (s.match(/[\\d.]+/g) || [0, 0, 0]).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
      var clear = function (c) { if (!c || c === "transparent") return true; var m = c.match(/rgba\\([^)]*,\\s*([\\d.]+)\\)/); return !!m && +m[1] < 0.1; };   // 15 Dec: rgba(221,221,221,0) is see-through too
      var bg = "rgba(0, 0, 0, 0)"; for (var p = lg; p && p !== document.body && p !== document.documentElement && clear(bg); p = p.parentElement) bg = getComputedStyle(p === null ? document.body : p).backgroundColor; if (clear(bg)) {   // a see-through bar over the hero (15 Dec: a dark ink was chosen against the light page under a dark hero): what is really behind the logo
        var r = lg.getBoundingClientRect(), under = document.elementsFromPoint ? document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2) : [];
        bg = ""; for (var k = 0; k < under.length && !bg; k++) { var u = under[k]; if (lg.contains(u) || u.contains(lg)) continue; var cs = getComputedStyle(u); if (cs.backgroundImage !== "none") { var g = cs.backgroundImage.match(/rgba?\\([^)]*\\)/); bg = g ? g[0] : "rgb(40, 40, 40)"; } /* a gradient: its first colour; a photo: dark (text over photos is light) */ else if (!clear(cs.backgroundColor) && !/rgba\\([^)]*,\\s*0?\\.[0-4]\\d*\\)/.test(cs.backgroundColor)) bg = cs.backgroundColor; }   // a faint glow (under 50%) is not the background
        if (!bg) bg = getComputedStyle(document.body).backgroundColor; }
      if (Math.abs(lum(ink) - lum(bg)) < 0.4) ink = lum(bg) < 0.5 ? "#f2eeec" : "#141414";   // too close to its background (a dark ink on a dark bar): plain light or dark
      lg.style.setProperty("--logo-ink", ink); }
    if (!lg.querySelector("img")) { var wm = ((lg.textContent || "").trim() || ((lg.closest("a") || {}).textContent || "").trim()).charAt(0).toUpperCase(); if (wm) lg.setAttribute("data-mark", wm); }   // 18 Dec (GreenKeeper): the mark is empty when the home link also shows the name as text; the letter then comes from that name (before: a plain green square with no letter); no letter, no square. our own mark: the first letter on the brand colour (same as the tab icon)
    // the top bar's logo shows at once; a logo further down (the footer) keeps its part's entrance (16 Dec: the footer was shown, then hidden and faded in)
    var holder = lg.closest("[data-enter]"); if (holder && holder.getBoundingClientRect().top + window.scrollY < window.innerHeight) holder.setAttribute("data-ap-done", ""); }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup); else setTimeout(setup, 0);
})();

/* Ribbon (ticker / marquee): the builder moved it with its own code, so the copy stood still (16 Dec, Ironworks). A row of ticker items
   (li with aria-setsize, .ticker-item, [data-ticker]) inside a clipped box gets copies of its items and slides left without end. */
(function () {
  function run() {
    var rows = []; Array.prototype.forEach.call(document.querySelectorAll("li[aria-setsize], .ticker-item, [data-ticker] > *"), function (it) { var r = it.parentElement; if (r && rows.indexOf(r) < 0) rows.push(r); });
    rows.forEach(function (row) {
      if (row.hasAttribute("data-ribbon") || !row.getClientRects().length) return; var box = row.parentElement; if (!box) return;
      var items = Array.prototype.filter.call(row.children, function (c) { return c.getAttribute("aria-hidden") !== "true" && !c.hasAttribute("data-ribbon-copy"); }); if (items.length < 2) return;
      row.setAttribute("data-ribbon", "");
      setTimeout(function () { if (getComputedStyle(row).animationName !== "none") return;   // it already moves by its own CSS
        var bw = box.getBoundingClientRect().width || innerWidth; box.style.overflow = "hidden";
        row.style.setProperty("width", "max-content", "important"); row.style.setProperty("max-width", "none", "important"); row.style.setProperty("flex-wrap", "nowrap", "important"); row.style.setProperty("justify-content", "flex-start", "important");
        var first = items[0], copies = [], guard = 0;
        var add = function () { items.forEach(function (it) { var c = it.cloneNode(true); c.setAttribute("aria-hidden", "true"); c.setAttribute("data-ribbon-copy", ""); row.appendChild(c); copies.push(c); }); };
        add(); var period = copies[0].offsetLeft - first.offsetLeft; if (period < 20) return;
        while (row.scrollWidth < bw + period * 1.2 && guard++ < 12) add();
        var speed = Math.max(30, Math.min(80, period / 20)), start = performance.now(), paused = false, off = 0;
        row.addEventListener("mouseenter", function () { paused = true; }); row.addEventListener("mouseleave", function () { paused = false; });
        (function tick(now) { if (!paused) off = ((now - start) / 1000 * speed) % period; else start = now - off / speed * 1000; row.style.translate = (-off).toFixed(1) + "px 0"; requestAnimationFrame(tick); })(start);
      }, 400);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else setTimeout(run, 0);
  addEventListener("load", run);
})();

/* Background sparkles: a full-size canvas the builder drew on with its own code gets soft drifting light dots (our own drawing) */
(function () {
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  function start(cv) {
    var ctx = cv.getContext("2d"); if (!ctx || cv.__sp) return; cv.__sp = 1; var dots = [], w = 0, h = 0, dpr = Math.min(2, window.devicePixelRatio || 1), on = true;
    function size() { var r = cv.getBoundingClientRect(); w = r.width; h = r.height; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(160, w * h / 9000)); dots = []; for (var i = 0; i < n; i++) dots.push({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.6 + 0.3, a: Math.random() * 0.6 + 0.15, vx: (Math.random() - 0.5) * 0.12, vy: -Math.random() * 0.25 - 0.03, t: Math.random() * 6.28 }); }
    function draw() { if (on) { ctx.clearRect(0, 0, w, h); for (var i = 0; i < dots.length; i++) { var d = dots[i]; d.x += d.vx; d.y += d.vy; d.t += 0.02; if (d.y < -4) { d.y = h + 4; d.x = Math.random() * w; } if (d.x < -4) d.x = w + 4; if (d.x > w + 4) d.x = -4;
      ctx.globalAlpha = d.a * (0.6 + 0.4 * Math.sin(d.t)); ctx.fillStyle = "#fff"; ctx.shadowColor = "rgba(255,255,255,.8)"; ctx.shadowBlur = d.r * 4; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill(); } } requestAnimationFrame(draw); }
    size(); draw(); window.addEventListener("resize", function () { clearTimeout(cv.__t); cv.__t = setTimeout(size, 150); });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { on = es[0].isIntersecting; }).observe(cv);
  }
  function setup() { Array.prototype.forEach.call(document.querySelectorAll("canvas"), function (cv) { var r = cv.getBoundingClientRect(); if (r.width > 200 && r.height > 150) start(cv); }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(setup, 50); }); else setTimeout(setup, 50);
})();

/* A sticky list of steps beside a column of step blocks (16 Dec, Dentelle "How it works"): the step on screen lights up and a click scrolls to it */
(function () {
  function norm(t) { return (t || "").replace(/\\s+/g, " ").trim().toLowerCase(); }
  function setup() {
    Array.prototype.forEach.call(document.querySelectorAll("body *"), function (st) {
      if (st.__spy || getComputedStyle(st).position !== "sticky") return; var sr = st.getBoundingClientRect(); if (!sr.width || sr.height > 450) return;
      var seen = {}, rows = [];
      Array.prototype.forEach.call(st.querySelectorAll("*"), function (e) { if (e.children.length) return; var t = norm(e.textContent), r = e.getBoundingClientRect();
        if (t.length < 3 || t.length > 40 || !r.width || parseFloat(getComputedStyle(e).fontSize) < 18 || seen[t]) return; seen[t] = 1; rows.push({ leaf: e, t: t }); });
      if (rows.length < 2 || rows.length > 6) return;
      var all = document.querySelectorAll("body *"), ok = true;
      rows.forEach(function (row) { var tg = null; for (var i = 0; i < all.length && !tg; i++) { var e = all[i]; if (e.children.length || st.contains(e) || norm(e.textContent) !== row.t) continue; var r = e.getBoundingClientRect(); if (r.width && r.top + scrollY >= sr.top + scrollY - 200) tg = e; } if (!tg) ok = false; row.tg = tg; });
      if (!ok) return; st.__spy = 1;
      // the row: the largest box around the leaf that holds no other step
      rows.forEach(function (row) { var el = row.leaf; while (el.parentElement && el.parentElement !== st && !rows.some(function (o) { return o !== row && el.parentElement.contains(o.leaf); })) el = el.parentElement; row.el = el; el.style.cursor = "pointer"; el.style.transition = "opacity .3s ease";
        el.addEventListener("click", function (ev) { ev.preventDefault(); window.scrollTo({ top: row.tg.getBoundingClientRect().top + window.scrollY - 140, behavior: "smooth" }); }); });
      var icons = rows.map(function (row) { return row.el.querySelector("svg, img"); });
      function update() { var act = 0; rows.forEach(function (row, i) { if (row.tg.getBoundingClientRect().top < window.innerHeight * 0.55) act = i; });
        rows.forEach(function (row, i) { row.el.style.opacity = i === act ? "1" : "0.42"; if (icons[i]) icons[i].style.visibility = i === act ? "visible" : "hidden"; }); }
      window.addEventListener("scroll", update, { passive: true }); update();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(setup, 300); }); else setTimeout(setup, 300);
})();

/* A sticky list driven by scrolling (16 Dec, Dentelle "How we help"): a tall box holds a sticky list of items; as the page scrolls through the box the
   next item becomes the active one (its colour, its marker), as on the reference; a click scrolls to that item's place */
(function () {
  function setup() {
    Array.prototype.forEach.call(document.querySelectorAll("body *"), function (st) {
      if (st.__spy || getComputedStyle(st).position !== "sticky") return; var box = st.parentElement, sr = st.getBoundingClientRect(); if (!box || !sr.width) return;
      var bh = box.getBoundingClientRect().height; if (bh < sr.height * 2.2) return;
      var leaves = Array.prototype.filter.call(st.querySelectorAll("*"), function (e) { return !e.children.length && (e.textContent || "").trim().length > 2 && (e.textContent || "").trim().length < 40 && parseFloat(getComputedStyle(e).fontSize) >= 24 && e.getBoundingClientRect().width; });
      if (leaves.length < 3 || leaves.length > 9) return; var fs0 = getComputedStyle(leaves[0]).fontSize; if (leaves.some(function (l) { return getComputedStyle(l).fontSize !== fs0; })) return;
      var c0 = getComputedStyle(leaves[0]).color, c1 = getComputedStyle(leaves[1]).color; st.__spy = 1;
      // the active item's marker (a dot or arrow beside it): the part of its row the other rows do not have
      var marker = null, depth = 0; for (var n = leaves[0], d = 0; n && n !== st && d < 8; n = n.parentElement, d++) { var p = n.parentElement; if (p && p.children.length > 1 && !leaves.some(function (o) { return o !== leaves[0] && p.contains(o); })) { marker = Array.prototype.find.call(p.children, function (c) { return !c.contains(leaves[0]); }); depth = d + 1; break; } }
      function up(e, k) { for (var i = 0; i < k && e; i++) e = e.parentElement; return e; }
      var n = leaves.length, act = -1;
      function at(i) { var bt = box.getBoundingClientRect().top + window.scrollY, span = bh - sr.height; return bt + span * (i + 0.5) / n - (parseFloat(getComputedStyle(st).top) || 0); }
      function update() { var bt = box.getBoundingClientRect().top, span = Math.max(1, bh - sr.height), pr = Math.min(0.999, Math.max(0, (-bt + (parseFloat(getComputedStyle(st).top) || 0)) / span)), i = Math.floor(pr * n); if (i === act) return; act = i;
        leaves.forEach(function (l, k) { l.style.color = k === i ? c0 : c1; l.style.transition = "color .3s ease"; });
        if (marker) { var host = up(leaves[i], depth); if (host && marker.parentElement !== host) host.insertBefore(marker, host.firstChild); } }
      leaves.forEach(function (l, k) { var row = l; while (row.parentElement && row.parentElement !== st && !leaves.some(function (o) { return o !== l && row.parentElement.contains(o); })) row = row.parentElement; row.style.cursor = "pointer";
        row.addEventListener("click", function (ev) { ev.preventDefault(); window.scrollTo({ top: at(k), behavior: "smooth" }); }); });
      window.addEventListener("scroll", update, { passive: true }); update();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(setup, 250); }); else setTimeout(setup, 250);
})();

/* The reference's own menu panel (a box of links hidden in the top bar): the menu button beside it opens and closes it */
(function () {
  function setup() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-menu-panel]"), function (panel) {
      var nav = panel.closest("nav, header, [data-appear]"); if (!nav || !nav.getClientRects().length || panel.__mp) return;
      var btns = Array.prototype.filter.call(nav.querySelectorAll("button, [role=button], div, a"), function (e) {
        if (panel.contains(e) || e.contains(panel)) return false;
        var tx = (e.textContent || "").trim(), named = /^(menu\\s*)+$/i.test(tx);
        var r = e.getBoundingClientRect(); if (!r.width || r.width > (named ? 160 : 64) || r.height > 64 || r.left < window.innerWidth * 0.5) return false;
        if (tx.length > 3 && !named) return false;
        return e.tagName === "BUTTON" || getComputedStyle(e).cursor === "pointer" || !!e.querySelector("svg") || e.children.length >= 2;
      });
      var btn = btns.sort(function (a, b) { var d = b.getBoundingClientRect().right - a.getBoundingClientRect().right; return Math.abs(d) > 2 ? d : (b.contains(a) ? 1 : 0) - (a.contains(b) ? 1 : 0); })[0];   // the whole button (the outermost box at that spot), not one line of its icon
      if (!btn) return; panel.__mp = 1; window.__ownPanel = 1;
      function toggle(open) { panel.classList.toggle("mp-open", open); btn.setAttribute("aria-expanded", open ? "true" : "false"); }
      btn.setAttribute("aria-label", "Menu"); btn.setAttribute("aria-expanded", "false"); btn.setAttribute("role", "button"); btn.style.cursor = "pointer"; btn.style.pointerEvents = "auto";
      var inBtn = function (e) { var r = btn.getBoundingClientRect(); return r.width && e.clientX >= r.left - 6 && e.clientX <= r.right + 6 && e.clientY >= r.top - 6 && e.clientY <= r.bottom + 6; };
      document.addEventListener("click", function (e) { if (inBtn(e) && !panel.contains(e.target)) { e.preventDefault(); e.stopPropagation(); toggle(!panel.classList.contains("mp-open")); return; }
        if (!panel.contains(e.target)) toggle(false); }, true);
      panel.addEventListener("click", function (e) { if (e.target.closest("a")) toggle(false); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") toggle(false); });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup); else setTimeout(setup, 0);
  window.addEventListener("resize", function () { clearTimeout(setup.t); setup.t = setTimeout(setup, 200); });
})();

/* The phone menu: opened by the top bar's menu button when the page has no recorded menu for it */
(function () {
  var BRAND = ${JSON.stringify(brand)};
  function setup() {
    if (window.__ownPanel || document.querySelector("nav.mnav")) return;
    // 16 Dec (Ember, from Aveline): the top bar's "≡ MENU" button sits in the middle at EVERY width and opens a full-screen menu the copy never
    // got, so it did nothing on desktop either. A button named Menu in the top bar gets this menu at any width; a plain icon button on phones only.
    var named = Array.prototype.filter.call(document.querySelectorAll("button, [role=button], div, a"), function (e) {
      var tx = (e.textContent || "").replace(/\\s+/g, " ").trim(); if (!/^(≡\\s*)?menu$/i.test(tx)) return false;
      var r = e.getBoundingClientRect(); return r.width && r.top < 90 && r.width <= 160 && r.height <= 64 && (e.tagName === "BUTTON" || getComputedStyle(e).cursor === "pointer" || e.hasAttribute("tabindex"));
    }).sort(function (a, b) { return (b.contains(a) ? 1 : 0) - (a.contains(b) ? 1 : 0); })[0];
    if (!named && window.innerWidth >= 810) return;
    var btn = named || Array.prototype.filter.call(document.querySelectorAll("button, [role=button], div, a"), function (e) {
      if (e.__clk || e.closest("a[href]") && !/^#?$/.test(e.closest("a[href]").getAttribute("href") || "")) return false;
      var r = e.getBoundingClientRect(); if (!r.width || r.top > 90 || r.left < window.innerWidth * 0.6 || r.width > 64 || r.height > 64) return false;
      return e.tagName === "BUTTON" || getComputedStyle(e).cursor === "pointer" || !!e.querySelector("svg");
    })[0];
    if (!btn) return;
    // the top bar's links: links before the page's first heading (every width's copy of the top bar is there), once each
    // no main heading (16 Dec, Lumen: the hero is a photo only): the first section heading ends the top bar instead, or every link on the page was listed
    var h1 = document.querySelector("h1") || document.querySelector("h2"), seen = {}, links = [];
    Array.prototype.forEach.call(document.querySelectorAll("a[href]"), function (a) {
      if (h1 && (a.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING) === 0) return;
      if (a.querySelector(".logo, img, svg") && !(a.textContent || "").trim().match(/\\s/)) return; if (a.querySelector(".logo")) return;   // the logo is not a menu item
      var t = (a.textContent || "").replace(/\\s+/g, " ").trim().replace(/^(.+?)\\s*\\1$/, "$1"); if (!t || t.split(" ").length > 4 || t === BRAND || seen[t.toLowerCase()]) return;
      if (/^new\\b/i.test(t)) return; seen[t.toLowerCase()] = 1; links.push([t, a.getAttribute("href"), a.getAttribute("target")]);
    });
    // a top bar with no links of its own (only the logo and a booking button): the site's pages from the footer's navigation instead. Each link
    // there holds its word twice (a hover roll), so a doubled word is read once; a link going nowhere (#) is left out
    if (links.filter(function (l) { return !/^(mailto|tel):/i.test(l[1] || ""); }).length < 3) {
      var cta = links.filter(function (l) { return /^(mailto|tel):/i.test(l[1] || "") || /book|reserve|contact|start/i.test(l[0]); })[0];
      links = []; seen = {};
      Array.prototype.forEach.call(document.querySelectorAll("a[href]"), function (a) {
        var h = a.getAttribute("href") || ""; if (!/\\.html?(#.*)?$/i.test(h) || /^https?:/i.test(h)) return;
        var t = (a.textContent || "").replace(/\\s+/g, " ").trim(); t = t.replace(/^(.+?)\\s*\\1$/, "$1"); if (!t || t.split(" ").length > 4 || t === BRAND || seen[t.toLowerCase()]) return;
        if (/^(privacy|terms|cookies?|404|legal|imprint)/i.test(t)) return; seen[t.toLowerCase()] = 1; links.push([t, h, a.getAttribute("target")]);
      });
      if (!links.some(function (l) { return /^(index\\.html|\\.\\/|\\/)$/.test(l[1]); })) links.unshift(["Home", "index.html", null]);
      if (cta) links.push([cta[0].replace(/^(.+?)\\s*\\1$/, "$1"), cta[1], cta[2]]);
    }
    if (!links.length) return;
    var p = document.createElement("nav"); p.className = "mnav"; p.setAttribute("aria-label", "Menu");
    links.forEach(function (l, i) { var a = document.createElement("a"); a.textContent = l[0]; a.href = l[1]; if (l[2]) { a.target = l[2]; a.rel = "noopener"; }
      if (i === links.length - 1 || /start|sign ?up|get started|free/i.test(l[0])) a.className = "cta"; p.appendChild(a); });
    document.body.appendChild(p);
    var hf = document.querySelector("h2, h1"); if (hf) p.style.setProperty("--mnav-font", getComputedStyle(hf).fontFamily);   // the site heading font
    var top = btn.closest("header, nav") || btn.parentElement; p.style.setProperty("--mnav-top", Math.round(Math.max(48, btn.getBoundingClientRect().bottom + 12)) + "px");
    function toggle(open) { p.classList.toggle("open", open); btn.setAttribute("aria-expanded", open ? "true" : "false"); }
    btn.setAttribute("aria-label", "Menu"); btn.setAttribute("role", "button"); btn.style.cursor = "pointer"; btn.style.pointerEvents = "auto";
    // 16 Dec (Lumen, phone): the top bar's own box lay over the button (or the button ignored taps), so a tap never reached it: a tap anywhere
    // inside the button's area counts, whatever box is on top
    var inBtn = function (e) { var r = btn.getBoundingClientRect(); return e.clientX >= r.left - 6 && e.clientX <= r.right + 6 && e.clientY >= r.top - 6 && e.clientY <= r.bottom + 6; };
    document.addEventListener("click", function (e) { if (inBtn(e) && !p.contains(e.target)) { e.preventDefault(); e.stopPropagation(); toggle(!p.classList.contains("open")); return; }
      if (!p.contains(e.target)) toggle(false); }, true);
    p.addEventListener("click", function (e) { if (e.target.closest("a")) toggle(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") toggle(false); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup); else setTimeout(setup, 0);
})();
`;
}

/* TABS (16 Dec, Aveline "Ways to dine"): the capture kept each tab's parts beside the first tab's (data-tabf = the part, data-tabk = the tab, data-tabh =
   hidden). A click (or Enter) on a title (data-tabbtn) shows, for every part of its region, the version of that tab, or the first tab's when that part
   does not change for it. Works in every width layout (each has its own region). */
export const TABS_CSS = "\n[data-pressoff]{display:none!important}\n[data-presssrc],[data-pressalt]{cursor:pointer}\n[data-tabh]{display:none!important}\n[data-tabbtn]{cursor:pointer}\n";
export const TABS_JS = String.raw`
(function () {
  document.querySelectorAll("[data-tabg]").forEach(function (R) {
    var own = function (e) { return e.closest("[data-tabg]") === R; };
    var parts = {}; [].forEach.call(R.querySelectorAll("[data-tabf]"), function (e) { if (!own(e)) return; var f = e.getAttribute("data-tabf"); (parts[f] = parts[f] || []).push(e); });
    var first = {}; Object.keys(parts).forEach(function (f) { var o = parts[f].filter(function (e) { return !e.hasAttribute("data-tabh"); })[0]; first[f] = o || parts[f][0]; });
    // 16 Dec (Accretion): the switch is animated like the reference: a part that comes in fades in, a title row that opens or closes changes height smoothly
    var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, cur = null;
    // 17 Dec (Ledgerly): the tab pictures are stacked videos, one per title; the recorded looks missed one title, so two videos showed at once and a title
    // showed the first one's picture. With as many big videos as titles, title number k shows video k and the others fade out
    var vids = [].filter.call(R.querySelectorAll("video,[data-fromvideo]"), function (v) { return own(v) && !v.closest("[data-tabh]"); }), nb = {};
    [].forEach.call(R.querySelectorAll("[data-tabbtn]"), function (b) { if (own(b)) nb[b.getAttribute("data-tabbtn")] = 1; });
    var allv = vids; var pan = function (k) { /* 18 Dec (Ledgerly, "dashboard not working"): the page has one set of panels per screen width and only the set that is drawn counts, else 12 panels never matched 4 titles and no title switched its panel */ vids = allv.filter(function (v) { return v.getClientRects().length; }); if (vids.length < 2 || vids.length !== Object.keys(nb).length) return; var j = +k; vids.forEach(function (v, i) { v.style.transition = still ? "none" : "opacity .45s ease"; v.style.opacity = i === j ? "1" : "0"; v.loop = i === j;
      /* the chosen title's video restarts from its first picture and loops (the clips end on an empty panel, so a single play would leave it blank); the others rest */
      try { if (i === j) { v.currentTime = 0; if (v.play) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } } else { v.pause(); } } catch (e) {} }); };
    function show(k) {
      var rows = [].filter.call(R.querySelectorAll("[data-tabcd]"), own), h0 = rows.map(function (e) { return e.getBoundingClientRect().height; });
      Object.keys(parts).forEach(function (f) { var l = parts[f], hit = l.filter(function (e) { return e.getAttribute("data-tabk") === k; })[0] || first[f];
        l.forEach(function (e) { if (e === hit) { var was = e.hasAttribute("data-tabh"); e.removeAttribute("data-tabh"); if (was && !still && e.animate) e.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 400, easing: "cubic-bezier(.2,.7,.2,1)" }); } else e.setAttribute("data-tabh", ""); }); });
      rows.forEach(function (e) { var c = e.getAttribute("data-tabc" + k), o = e.getAttribute("data-tabo" + k);
        e.setAttribute("class", c !== null ? c : e.getAttribute("data-tabcd")); var sd = e.getAttribute("data-tabsd"); if (sd !== null) { var sk = e.getAttribute("data-tabs" + k); e.setAttribute("style", sk !== null ? sk : sd); } e.style.opacity = o !== null ? o : e.getAttribute("data-tabod");
        /* 18 Dec (Ledgerly, "dashboard not working"): a panel that comes in with its tab may still carry the page's entrance mark (data-enter) whose rule holds it at opacity 0 until the entrance has played; it never played for a panel that was hidden at load, so the chosen tab showed an empty panel. A panel the tab shows is done with its entrance */
        if (e.style.opacity !== "0" && (e.hasAttribute("data-enter") || e.hasAttribute("data-appear") || e.hasAttribute("data-mo-h"))) { e.setAttribute("data-ap-done", ""); e.setAttribute("data-mo-done", ""); } });
      if (!still) rows.forEach(function (e, i) { var h1 = e.getBoundingClientRect().height; if (Math.abs(h1 - h0[i]) < 2 || !e.animate) return; e.animate([{ height: h0[i] + "px", overflow: "hidden" }, { height: h1 + "px", overflow: "hidden" }], { duration: 350, easing: "cubic-bezier(.2,.7,.2,1)" }); });
      cur = k; pan(k);
      [].forEach.call(R.querySelectorAll("[data-tabbtn]"), function (b) { if (own(b)) b.setAttribute("aria-selected", b.getAttribute("data-tabbtn") === k && !b.closest("[data-tabh]") ? "true" : "false"); });
    }
    { var ko = R.querySelector("[data-tabk]:not([data-tabh])"); pan(ko ? ko.getAttribute("data-tabk") : "0"); }
    [].forEach.call(R.querySelectorAll("[data-tabbtn]"), function (b) { if (!own(b)) return; b.setAttribute("role", "tab"); b.setAttribute("tabindex", "0"); });
    R.addEventListener("click", function (ev) { var b = ev.target.closest && ev.target.closest("[data-tabbtn]"); if (!b || !own(b)) return; ev.preventDefault(); show(b.getAttribute("data-tabbtn")); });
    R.addEventListener("keydown", function (ev) { if (ev.key !== "Enter" && ev.key !== " ") return; var b = ev.target.closest && ev.target.closest("[data-tabbtn]"); if (!b || !own(b)) return; ev.preventDefault(); show(b.getAttribute("data-tabbtn")); });
    // tabs that move on by themselves on the reference (data-tabauto = ms): the same here, only while the region is on screen; a click restarts the wait
    var every = +R.getAttribute("data-tabauto"); if (every > 0 && !still) {
      var btns = function () { return [].filter.call(R.querySelectorAll("[data-tabbtn]"), function (b) { return own(b) && !b.closest("[data-tabh]") && b.getBoundingClientRect().height > 0; }); };
      var seen = false; if (window.IntersectionObserver) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }).observe(R); else seen = true;
      var last = Date.now(); R.addEventListener("click", function () { last = Date.now(); });
      setInterval(function () { if (!seen || Date.now() - last < every) return; var l = btns(); if (l.length < 2) return; var keys = l.map(function (b) { return b.getAttribute("data-tabbtn"); });
        var i = keys.indexOf(cur === null ? keys[0] : cur); show(keys[(i + 1) % keys.length]); last = Date.now(); }, 250);
    }
  });
})();
/* GROW ON SCROLL (17 Dec, Accretion dome under the logo row, and its turned copy at the end): on the reference this picture starts as a thin strip (3rem) and gets taller as the page is
   scrolled up to it (measured: about 0.3 px more height for every px scrolled, from when its top is 48 px above the bottom of the window, up to its full shape). The capture marks it data-grow="start px". */
(function () {
  var els = [].slice.call(document.querySelectorAll("img[data-grow]")); if (!els.length || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return; var tick = 0;
  function run() { tick = 0; var vh = window.innerHeight; els.forEach(function (im) { var r0 = im.getBoundingClientRect(); if (!r0.width) return; var st = +im.getAttribute("data-grow") || 48; var asp = (im.style.aspectRatio || "").split("/"); var full = +im.getAttribute("data-grow-max") || (asp.length === 2 ? r0.width * (+asp[1]) / (+asp[0]) : 0); if (!full) return;
      var top = r0.top; var h = Math.max(st, Math.min(full, st + 0.3 * (vh - 48 - top)));
      im.style.aspectRatio = asp.join("/"); im.style.height = Math.round(h) + "px"; im.setAttribute("data-grown", "1"); }); }
  function ask() { if (!tick) tick = requestAnimationFrame(run); }
  // 18 Dec (Ledgerly, "see the gap"): the picture's own background is a different pale colour than the section behind it (the section's gradient follows the client's colour, the
  // picture was only tinted), so its top and side edges showed as a hard rectangle. Its top and sides fade into whatever is behind; its base (where it meets the dark section) stays solid
  var FADE = "linear-gradient(to bottom, transparent 0, #000 38%), linear-gradient(to right, transparent 0, #000 9%, #000 91%, transparent 100%)";
  els.forEach(function (im) { im.style.height = (+im.getAttribute("data-grow") || 48) + "px"; im.style.webkitMaskImage = FADE; im.style.maskImage = FADE; im.style.webkitMaskComposite = "source-in"; im.style.maskComposite = "intersect"; });
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); run();
})();
/* PLUS BAR (17 Dec, Accretion "+" card under the cards of its AI section): on the reference a click on the empty bar with a plus makes a task card come in over it with a glowing edge.
   The reference does that in its own script (no look to copy), so ours does it with the cards that are already on the page (they sit faded around the bar): the bar is found by its shape
   when it is clicked (no words, one drawing, 250-500 wide, 50-130 high, with two or more cards with words beside it); the next card is copied over it, a second click puts it away */
(function () {
  /* 17 Dec (Ledgerly, "+" bar): the page's first HTML holds the bar WITH its task card under it (one component, 276 high); the reference's own script folds it to the bar alone after
     loading and brings the card in when the bar is clicked. So: the card that sits right under an empty bar with one drawing is folded away at load, and a click on the bar
     (whatever layer takes the click) brings it in with a glowing edge, a second click folds it again */
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function barShape(d) { if ((d.textContent || "").trim() || d.querySelectorAll("svg").length !== 1) return false; var r = d.getBoundingClientRect(); return r.width > 250 && r.width < 500 && r.height > 50 && r.height < 130; }
  function cardUnder(b) { for (var x = b, n = 0; x && x !== document.body && n < 4; x = x.parentElement, n++) { var nx = x.nextElementSibling; if (nx && (nx.textContent || "").trim() && nx.getBoundingClientRect().height > 100 && nx.getBoundingClientRect().width < 520) return nx; } return null; }
  function scan() { [].forEach.call(document.querySelectorAll("div"), function (d) { if (d.__plusCard || d.closest("[data-plusov]")) return; if (d.children.length > 6 || !barShape(d)) return; var c = cardUnder(d); if (!c || c.__plusBar) return;
      d.__plusCard = c; c.__plusBar = d; c.__plusDisp = c.style.display; c.style.display = "none"; d.style.cursor = "pointer"; }); }
  function brand() { return (getComputedStyle(document.documentElement).getPropertyValue("--brand") || "").trim() || "#0c636c"; }
  document.addEventListener("click", function (ev) {
    var stack = document.elementsFromPoint && ev.clientX !== undefined ? document.elementsFromPoint(ev.clientX, ev.clientY) : [ev.target], bar = null;
    for (var i = 0; i < stack.length && !bar; i++) for (var p = stack[i]; p && p !== document.body; p = p.parentElement) { if (p.__plusCard) { bar = p; break; } }
    if (!bar) return; var c = bar.__plusCard, show = c.style.display === "none";
    if (show) { c.style.display = c.__plusDisp || ""; c.style.boxShadow = "0 0 0 1px " + brand() + ",0 0 38px " + brand() + "88"; c.style.borderRadius = c.style.borderRadius || "20px"; bar.style.boxShadow = "0 0 0 1px " + brand() + ",0 0 24px " + brand() + "66";
      if (c.animate && !reduce) c.animate([{ opacity: 0, transform: "translateY(-8px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 350, easing: "cubic-bezier(.16,1,.3,1)" }); }
    else { c.style.display = "none"; c.style.boxShadow = ""; bar.style.boxShadow = ""; }
  }, true);
  var t0 = 0; function run() { scan(); if (++t0 < 6) setTimeout(run, 500); } run(); var rz; window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(scan, 250); });
})();
(function () {
  var idx = 0, shown = null, barOf = null;
  function isBar(p) { if (!p || (p.textContent || "").trim() || p.querySelectorAll("svg").length !== 1) return false; var r = p.getBoundingClientRect(); return r.width > 250 && r.width < 500 && r.height > 50 && r.height < 130; }
  function cardsNear(bar) { var col = bar.parentElement; while (col && col !== document.body) { var cs = [].filter.call(col.querySelectorAll('[class*="-part-"]'), function (e) { var r = e.getBoundingClientRect(); return e !== bar && !bar.contains(e) && !e.hasAttribute("data-plusov") && (e.textContent || "").trim() && r.width > 250 && r.width < 500 && r.height > 120 && r.height < 320; });
      if (cs.length >= 2) return { col: col, cards: cs }; col = col.parentElement; } return null; }
  function away() { if (shown) { shown.remove(); shown = null; } if (barOf) { barOf.style.removeProperty("box-shadow"); barOf = null; } }
  document.addEventListener("click", function (ev) {
    var bar = null;
    for (var gi = document.elementsFromPoint ? document.elementsFromPoint(ev.clientX, ev.clientY) : [], gj = 0; gj < gi.length; gj++) for (var gp = gi[gj]; gp && gp !== document.body; gp = gp.parentElement) if (gp.__plusCard) return;
    // 17 Dec: a glow box or another layer can sit over the bar and take the click, so every layer under the pointer is looked at, not only the one that was hit
    var stack = document.elementsFromPoint && ev.clientX !== undefined ? document.elementsFromPoint(ev.clientX, ev.clientY) : [ev.target];
    if (shown && stack.some(function (x) { return x.hasAttribute && x.hasAttribute("data-plusov"); })) { away(); return; }
    for (var si = 0; si < stack.length && !bar; si++) for (var p = stack[si]; p && p !== document.body; p = p.parentElement) { if (p.className && /-part-/.test(String(p.className)) && isBar(p)) { bar = p; break; } }
    if (!bar) return; if (shown) { away(); return; }
    var f = cardsNear(bar); if (!f) return; var src = f.cards[idx++ % f.cards.length];
    var cr = f.col.getBoundingClientRect(), br = bar.getBoundingClientRect(), sr = src.getBoundingClientRect();
    var colPos = getComputedStyle(f.col).position; if (colPos === "static") return;
    var brand = (getComputedStyle(document.documentElement).getPropertyValue("--brand") || "").trim() || "#0c636c";
    var ov = src.cloneNode(true); ov.setAttribute("data-plusov", "");
    ov.style.cssText += ";position:absolute;left:" + Math.round(br.left - cr.left) + "px;top:" + Math.round(br.bottom - cr.top - sr.height) + "px;width:" + Math.round(br.width) + "px;margin:0;opacity:1;z-index:5;border-radius:20px;background:#141414;box-shadow:0 0 0 1px " + brand + ",0 0 38px " + brand + "88";
    [].forEach.call(ov.querySelectorAll("*"), function (x) { if (getComputedStyle(x).opacity === "0") x.style.opacity = "1"; });
    f.col.appendChild(ov); shown = ov; barOf = bar; bar.style.boxShadow = "0 0 0 1px " + brand + ",0 0 24px " + brand + "66";
    if (ov.animate && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) ov.animate([{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 350, easing: "cubic-bezier(.16,1,.3,1)" });
  });
})();
/* CLICK LOOKS (17 Dec): a part with a recorded clicked look (data-presssrc) and its hidden twin right after it: a click on either swaps them, the one that comes in fades in */
(function () {
  [].forEach.call(document.querySelectorAll("[data-presssrc]"), function (a) {
    var b = a.nextElementSibling; if (!b || !b.hasAttribute("data-pressoff")) return; b.setAttribute("data-pressalt", ""); var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    function flip(ev) { if (ev.target.closest && ev.target.closest("a[href]")) return; var showB = b.hasAttribute("data-pressoff"), inn = showB ? b : a, out = showB ? a : b;
      out.setAttribute("data-pressoff", ""); inn.removeAttribute("data-pressoff"); if (!still && inn.animate) inn.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: "ease-out" }); }
    a.addEventListener("click", flip); b.addEventListener("click", flip);
  });
})();
/* SWITCHES (16 Dec, Accretion "Billed yearly"): the capture (cssclone.openSwitches) wrote both looks on the elements of the switch's section; a click
   on any switch of the section flips all of them, prices are multiplied by the recorded ratio (the client's own prices, rounded like the reference) */
(function () {
  [].forEach.call(document.querySelectorAll("[data-swg]"), function (S) {
    var on = 0, still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    [].forEach.call(S.querySelectorAll("[data-swbtn]"), function (b) { b.setAttribute("role", "switch"); b.setAttribute("tabindex", "0"); b.setAttribute("aria-checked", "false"); b.style.cursor = "pointer"; });
    function flip() { on = 1 - on;
      [].forEach.call(S.querySelectorAll("[data-swc0]"), function (x) { x.setAttribute("class", x.getAttribute(on ? "data-swc1" : "data-swc0")); });
      [].forEach.call(S.querySelectorAll("[data-sws0]"), function (x) { x.setAttribute("style", x.getAttribute(on ? "data-sws1" : "data-sws0")); });
      [].forEach.call(S.querySelectorAll("[data-swn],[data-swt1]"), function (x) {
        if (!x.hasAttribute("data-swo")) x.setAttribute("data-swo", x.textContent);
        var o = x.getAttribute("data-swo"), v = o;
        if (on && x.hasAttribute("data-swt1")) v = x.getAttribute("data-swt1");
        else if (on) { var m = o.match(/^([^\d]*)(\d[\d,]*(?:\.\d+)?)([^\d]*)$/); if (m) { var n = parseFloat(m[2].replace(/,/g, "")) * +x.getAttribute("data-swn"); var d = /\./.test(m[2]) ? 2 : 0; v = m[1] + n.toFixed(d) + m[3]; } }
        if (x.textContent !== v) { x.textContent = v; if (!still && x.animate) x.animate([{ opacity: 0, transform: "translateY(40%)" }, { opacity: 1, transform: "none" }], { duration: 350, easing: "cubic-bezier(.2,.7,.2,1)" }); } });
      [].forEach.call(S.querySelectorAll("[data-swbtn]"), function (b) { b.setAttribute("aria-checked", on ? "true" : "false"); }); }
    S.addEventListener("click", function (ev) { var b = ev.target.closest && ev.target.closest("[data-swbtn]"); if (b && S.contains(b)) { ev.preventDefault(); flip(); } });
    S.addEventListener("keydown", function (ev) { var b = ev.target.closest && ev.target.closest("[data-swbtn]"); if (b && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); flip(); } });
  });
})();
/* TOP BAR ON SCROLL UP (16 Dec, owner: "the nav bar is not found" while scrolling): the template's top bar sits over the hero and scrolls away with it, so
   in the middle of a long page there was no way to the menu. Scrolling up brings it back, fixed at the top on the hero's colour; scrolling down hides it;
   at the top of the page it is the template's own bar again. Every width. */
(function () {
  if (window.__ownBar) return; window.__ownBar = 1;
  var home = [].filter.call(document.querySelectorAll("a[href]"), function (a) { var r = a.getBoundingClientRect(); return r.top >= 0 && r.top < 90 && r.height > 0 && /^(#top|#|index\.html|\.\/|\/)$/.test(a.getAttribute("href")); })[0];
  if (!home) return;
  var bar = null; for (var p = home.parentElement; p && p !== document.body; p = p.parentElement) { var r = p.getBoundingClientRect(); if (r.height > 160) break; if (r.width >= innerWidth * 0.7 && r.top <= 12) bar = p; }
  if (!bar) return;
  var cs = getComputedStyle(bar); if (cs.position === "fixed" || cs.position === "sticky") return;
  // the colour behind the bar at the top of the page: the first painted box under its middle, else light or dark after its own text
  var bg = "", br = bar.getBoundingClientRect();
  var under = document.elementsFromPoint ? document.elementsFromPoint(br.left + br.width / 2, br.top + Math.min(br.height / 2, 30)) : [];
  for (var i = 0; i < under.length && !bg; i++) { if (bar.contains(under[i])) continue; var c = getComputedStyle(under[i]).backgroundColor; if (c && !/rgba\(.*,\s*0\)$|transparent/.test(c)) bg = c; }
  if (!bg) { var tc = (getComputedStyle(home).color.match(/\d+/g) || [0, 0, 0]).map(Number); bg = tc[0] * 0.3 + tc[1] * 0.59 + tc[2] * 0.11 > 140 ? "#141414" : "#ffffff"; }
  var keep = bar.getAttribute("style") || "", ph = null, on = false, last = scrollY, h = br.height;
  function fix() { if (on) return; on = true; br = bar.getBoundingClientRect();
    if (cs.position !== "absolute") { ph = document.createElement("div"); ph.style.height = h + "px"; bar.parentNode.insertBefore(ph, bar); }
    bar.style.cssText = keep + ";position:fixed;top:0;left:" + Math.max(0, br.left) + "px;width:" + br.width + "px;margin:0;z-index:9990;background:" + bg + ";box-shadow:0 2px 14px rgba(0,0,0,.18);transform:translateY(-100%);transition:transform .3s ease";
    requestAnimationFrame(function () { requestAnimationFrame(function () { bar.style.transform = "translateY(0)"; }); }); }
  function unfix() { if (!on) return; on = false; bar.setAttribute("style", keep); if (!keep) bar.removeAttribute("style"); if (ph) { ph.remove(); ph = null; } }
  addEventListener("scroll", function () { var y = scrollY, up = y < last - 2, down = y > last + 2; if (!up && !down) return; last = y;
    if (y <= h) { unfix(); return; }
    if (up) fix(); else if (on && !document.querySelector("nav.mnav.open, .mnav.on")) bar.style.transform = "translateY(-100%)";
    if (up && on) bar.style.transform = "translateY(0)"; }, { passive: true });
  addEventListener("resize", function () { if (on) { unfix(); } });
})();
`;
