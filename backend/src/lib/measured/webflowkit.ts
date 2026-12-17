/* WEBFLOW PARTS WITHOUT WEBFLOW'S SCRIPT (15 Dec). A Webflow template runs its tabs, mobile menu, dropdowns, sliders and FAQ toggles with webflow.js,
   which the clean copy does not take (it is Webflow's code, tied to its hosting). The parts keep Webflow's own class names and CSS, so a small script of
   ours sets the same state classes webflow.js would (w--current, w--tab-active, w--open) and shows the matching pane. Framer copies use navmenu.ts. */
// fallbacks only, at zero weight (:where), so the template's own rules always win (15 Dec: our .w-slider-mask{overflow:hidden} came after the
// template's .service-slider-mask{overflow:visible} and cut a row of four cards down to one)
export const WEBFLOW_CSS = `
:where(.w-tab-pane){display:none}:where(.w-tab-pane.w--tab-active){display:block}
:where(.w-nav-overlay){display:none}.w-nav[data-wfk-open] .w-nav-menu{display:block!important}
:where(.w-dropdown-list){display:none}:where(.w-dropdown-list.w--open){display:block}
:where(.w-slider-mask){overflow:hidden;white-space:nowrap}:where(.w-slide){display:inline-block;white-space:normal;vertical-align:top;transition:transform .5s ease}
`;

export const webflowScript = () => String.raw`
/* the template's click looks (a side panel, an off-canvas menu): an open button switches its word on <body data-ix-on>, a close button takes it away */
document.addEventListener("click", function (e) { var o = e.target.closest && e.target.closest("[data-ix-open],[data-ix-close]"); if (!o) return;
  var b = document.body, on = (b.getAttribute("data-ix-on") || "").split(" ").filter(Boolean), k = o.getAttribute("data-ix-open");
  if (k) { var i = on.indexOf(k); if (i < 0) on.push(k); else on.splice(i, 1); } else { k = o.getAttribute("data-ix-close"); on = on.filter(function (x) { return x !== k; }); }
  if (o.tagName === "A" && /^#?$/.test(o.getAttribute("href") || "")) e.preventDefault(); b.setAttribute("data-ix-on", on.join(" ")); });
(function () {
  if (!document.querySelector(".w-tabs,.w-nav,.w-dropdown,.w-slider")) return;
  // tabs: a link per pane, matched by data-w-tab
  document.querySelectorAll(".w-tabs").forEach(function (tabs) {
    var links = tabs.querySelectorAll(".w-tab-link"), panes = tabs.querySelectorAll(".w-tab-pane");
    function show(name) {
      links.forEach(function (l) { var on = l.getAttribute("data-w-tab") === name; l.classList.toggle("w--current", on); l.setAttribute("aria-selected", on ? "true" : "false"); });
      panes.forEach(function (p) { p.classList.toggle("w--tab-active", p.getAttribute("data-w-tab") === name); });
    }
    links.forEach(function (l) { l.addEventListener("click", function (e) { e.preventDefault(); show(l.getAttribute("data-w-tab")); }); });
    var first = tabs.querySelector(".w-tab-link.w--current") || links[0]; if (first) show(first.getAttribute("data-w-tab"));
  });
  // mobile menu: the menu button opens and closes the menu
  document.querySelectorAll(".w-nav").forEach(function (nav) {
    var btn = nav.querySelector(".w-nav-button"); if (!btn) return;
    btn.addEventListener("click", function () { var open = !nav.hasAttribute("data-wfk-open"); if (open) nav.setAttribute("data-wfk-open", ""); else nav.removeAttribute("data-wfk-open"); btn.classList.toggle("w--open", open); btn.setAttribute("aria-expanded", open ? "true" : "false"); });
    nav.querySelectorAll(".w-nav-menu a").forEach(function (a) { a.addEventListener("click", function () { nav.removeAttribute("data-wfk-open"); btn.classList.remove("w--open"); btn.setAttribute("aria-expanded", "false"); }); });
  });
  // dropdowns: the toggle opens its list; a click elsewhere closes it
  document.querySelectorAll(".w-dropdown").forEach(function (dd) {
    var t = dd.querySelector(".w-dropdown-toggle"), list = dd.querySelector(".w-dropdown-list"); if (!t || !list) return;
    t.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); var open = !list.classList.contains("w--open"); list.classList.toggle("w--open", open); t.classList.toggle("w--open", open); t.setAttribute("aria-expanded", open ? "true" : "false"); });
    document.addEventListener("click", function (e) { if (!dd.contains(e.target)) { list.classList.remove("w--open"); t.classList.remove("w--open"); t.setAttribute("aria-expanded", "false"); } });
  });
  // sliders: arrows and dots move one slide
  document.querySelectorAll(".w-slider").forEach(function (sl) {
    var slides = sl.querySelectorAll(".w-slide"), i = 0; if (!slides.length) return;
    var dots = sl.querySelector(".w-slider-nav");
    var dur = +sl.getAttribute("data-duration") || 500; slides.forEach(function (s) { s.style.transition = "transform " + dur + "ms ease"; });
    // a mask that shows several cards at once (Spabes: four) stops at the last full row, then starts again: moving on to the very last card
    // left empty space on the right (15 Dec)
    function last() { var m = sl.querySelector(".w-slider-mask") || sl, w = slides[0].getBoundingClientRect().width || 1, room = Math.min(innerWidth, document.documentElement.clientWidth) - Math.max(0, m.getBoundingClientRect().left);
      return Math.max(0, slides.length - Math.max(1, Math.ceil(room / w - 0.05))); }
    function go(n) { var L = last(); i = n > L ? 0 : n < 0 ? L : n; slides.forEach(function (s, k) { s.style.transform = "translateX(" + (-100 * i) + "%)"; if (k === i) s.setAttribute("data-wfk-active", ""); else s.removeAttribute("data-wfk-active"); });
      if (dots) dots.querySelectorAll(".w-slider-dot").forEach(function (d, k) { d.classList.toggle("w-active", k === i); }); }
    var l = sl.querySelector(".w-slider-arrow-left"), r = sl.querySelector(".w-slider-arrow-right");
    if (l) l.addEventListener("click", function () { go(i - 1); }); if (r) r.addEventListener("click", function () { go(i + 1); });
    if (dots && !dots.children.length) slides.forEach(function (_, k) { var d = document.createElement("div"); d.className = "w-slider-dot"; d.addEventListener("click", function () { go(k); }); dots.appendChild(d); });
    go(0);
    // autoplay, as the template set it (data-autoplay, data-delay); paused while the pointer is on the slider
    if (sl.getAttribute("data-autoplay") === "true" && slides.length > 1) { var hold = false, wait = (+sl.getAttribute("data-delay") || 4000) + dur;
      sl.addEventListener("mouseenter", function () { hold = true; }); sl.addEventListener("mouseleave", function () { hold = false; });
      setInterval(function () { if (!hold && !document.hidden) go(i + 1); }, wait); }
  });
})();
`;
