/* MEASURED REBUILD, the JavaScript generator. Writes js/script.js from the JSON's animations: every entrance plays from its MEASURED start state (opacity,
   offset, scale, turn, blur) to the element's place, with the measured delay, duration and easing, when the element comes on screen (on load for the first
   screen); numbers count up to their value. Plain JavaScript (Web Animations API and IntersectionObserver), no library. People who ask for less motion get
   the final state at once. Changing an animation in the JSON rewrites only this file. */
import type { Site } from "./ir";

export function motionScript(site: Site): string {
  const table: Record<string, unknown[]> = {}; const scroll: Record<string, unknown> = {};
  for (let [id, a] of Object.entries(site.animations)) {
    const ok = /^(linear|ease|ease-in|ease-out|ease-in-out|cubic-bezier\([-\d.\s,]+\))$/i.test(a.ease) ? a.ease : "ease-out"; a = { ...a, ease: ok };
    if (a.kind === "entrance") table[id] = [0, a.o, a.x, a.y, a.sc, a.rot, a.blur, Math.round(a.delay), Math.round(a.dur), a.ease, a.onLoad ? 1 : 0];
    else if (a.kind === "scroll" && a.fx) scroll[id] = a.fx;
    else if (a.kind === "counter") { table[id] = [1, 0, 0, 0, 1, 0, 0, Math.round(a.delay), Math.round(a.dur), a.ease, 0]; }
  }
  return `/* Generated from site.json (animations). Each entry: [type, opacity, x, y, scale, turn, blur, delay ms, duration ms, easing, first screen]. */
(function () {
  var A = ${JSON.stringify(table)};
  var els = [].slice.call(document.querySelectorAll("[data-a]"));
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function done(e) { e.setAttribute("data-a-done", ""); }
  function count(e, a) {
    var t = e.textContent, m = t.match(/^([^\\d-]*)(-?[\\d,]*\\.?\\d+)(.*)$/); if (!m) return done(e);
    var end = parseFloat(m[2].replace(/,/g, "")), dec = (m[2].split(".")[1] || "").length, comma = m[2].indexOf(",") >= 0, t0 = null;
    function fmt(v) { var s = v.toFixed(dec); return comma ? s.replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",") : s; }
    done(e); e.textContent = m[1] + fmt(0) + m[3];
    function step(now) { if (t0 === null) t0 = now; var p = Math.min(1, (now - t0) / a[8]); p = 1 - Math.pow(1 - p, 3); e.textContent = m[1] + fmt(end * p) + m[3]; if (p < 1) requestAnimationFrame(step); else e.textContent = t; }
    setTimeout(function () { requestAnimationFrame(step); }, a[7]);
  }
  function play(e) {
    var a = A[e.getAttribute("data-a")]; if (!a) return done(e);
    if (a[0] === 1) return count(e, a);
    var from = { opacity: a[1], transform: "translate(" + a[2] + "px," + a[3] + "px) scale(" + a[4] + ") rotate(" + a[5] + "deg)" };
    if (a[6] > 0) from.filter = "blur(" + a[6] + "px)";
    done(e);
    // one keyframe: the animation ends on the element's own styles from style.css
    if (e.animate) e.animate([from], { duration: a[8], delay: a[7], easing: a[9], fill: "backwards" });
  }
  /* scroll-linked motion: each value = its value with the element in the middle of the screen + measured change per screen height */
  var S = ${JSON.stringify(scroll)}, sl = [].slice.call(document.querySelectorAll("[data-s]")), ticking = false;
  function scrollFx() {
    ticking = false; var vh = innerHeight;
    sl.forEach(function (e) {
      var f = S[e.getAttribute("data-s")]; if (!f) return; var r = e.getBoundingClientRect(), base = (r.top - (e.__y || 0) + r.height / 2) / vh; if (base < -1 || base > 2) return;
      var d = base - 0.5, at = f.at; function v(k, def) { return at[k] === undefined ? def : at[k] + f[k] * d; }
      function cl(n, a, b) { return Math.max(a, Math.min(b, n)); }
      var y = cl(v("y", 0), -400, 400), x = cl(v("x", 0), -400, 400), sc = cl(v("sc", 1), 0.6, 1.6), rot = cl(v("rot", 0), -180, 180); e.__y = y;
      e.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) scale(" + sc.toFixed(3) + ") rotate(" + rot.toFixed(1) + "deg)";
      if (at.o !== undefined) e.style.opacity = Math.max(0, Math.min(1, v("o", 1))).toFixed(3);
    });
  }
  if (!calm && sl.length) { addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(scrollFx); } }, { passive: true }); addEventListener("resize", scrollFx); scrollFx(); }
  if (calm || !("IntersectionObserver" in window)) { els.forEach(done); return; }
  var io = new IntersectionObserver(function (list) {
    list.forEach(function (x) { if (x.isIntersecting) { io.unobserve(x.target); play(x.target); } });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
  els.forEach(function (e) { io.observe(e); });
})();
`;
}
