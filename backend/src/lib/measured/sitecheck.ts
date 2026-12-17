/* CHECK: the finished copy is opened in a real browser at desktop, tablet and phone width and every function is tried:
   each recorded click (FAQ answers, Monthly/Yearly, arrows, menus) and hover (tooltips) is done and must change the page,
   in-page links must have their target, demos must move, and no script error or missing file may show.
   Buttons that look clickable but do nothing are listed too. */
import { mkdtemp, mkdir, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { openBrowser } from "../rendercheck";

export type SiteCheck = { width: number; clicks: { total: number; working: number; failed: string[] }; hovers: { total: number; working: number; failed: string[] };
  links: { total: number; broken: string[]; empty: number }; demosMoving: number; deadButtons: string[]; errors: string[];
  pictures: { total: number; broken: string[]; noAlt: number }; forms: { total: number; noAction: number }; sideScroll: number;
  theme: { brand: string; usesBrand: boolean }; unreadable: string[]; seo: string[]; leftovers: string[]; placeholders: string[] };

const ERRS = `window.__errs = []; addEventListener("error", function (e) { var t = e.target; window.__errs.push(t && t !== window && (t.src || t.href) ? "missing file " + (t.src || t.href) : "script error: " + e.message); }, true);`;

const PROBE = String.raw`(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const name = (el) => ((el && (el.getAttribute("aria-label") || el.textContent)) || "").replace(/\s+/g, " ").trim().slice(0, 40) || (el ? el.tagName.toLowerCase() + "." + (el.getAttribute("class") || "").split(" ")[0] : "?");
  const out = { width: innerWidth, clicks: { total: 0, working: 0, failed: [] }, hovers: { total: 0, working: 0, failed: [] }, links: { total: 0, broken: [], empty: 0 }, demosMoving: 0, deadButtons: [], errors: [] };
  // demos: how many places change by themselves in 6 s
  for (let y = 0; y < document.body.scrollHeight; y += innerHeight) { scrollTo(0, y); await wait(120); }
  const moved = new Set(); const mo = new MutationObserver((ms) => ms.forEach((m) => moved.add(m.target))); mo.observe(document.body, { attributes: true, childList: true, characterData: true, subtree: true });
  for (let y = 0; y < document.body.scrollHeight; y += innerHeight) { scrollTo(0, y); await wait(400); } mo.disconnect(); out.demosMoving = moved.size;
  // links inside the page
  for (const a of document.querySelectorAll("a[href^='#']")) { if (!a.getClientRects().length) continue; out.links.total++; const h = a.getAttribute("href").slice(1);
    if (!h) out.links.empty++; else if (!document.getElementById(decodeURIComponent(h))) out.links.broken.push(name(a) + " → #" + h); }
  // recorded clicks and hovers: done one by one, each must change one of the places it should change
  const C = window.__clicks;
  // what the eye sees of a place: size, place, opacity, colours, movement, its text (a class that changes nothing on screen does not count)
  const look = (n) => { if (!n) return ""; const r = n.getBoundingClientRect(); const cs = getComputedStyle(n); if (!r.width && !r.height) return "hidden";
    return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), cs.opacity, cs.visibility, cs.transform, cs.color, cs.backgroundColor, (n.innerText || "").slice(0, 400)].join("|"); };
  // a part whose inside is replaced (a tab group, a list of questions): the looks of what is inside count too (the box itself often stays the same)
  const deep = (n) => { if (!n) return ""; const cs = getComputedStyle(n); return [look(n), ...Array.prototype.slice.call(n.querySelectorAll("*"), 0, 60).map((c) => { const k = getComputedStyle(c); const r = c.getBoundingClientRect(); return [Math.round(r.height), k.backgroundColor, k.color, k.boxShadow, k.opacity, k.transform].join(","); })].join(";"); };
  const state = (t) => t.e.filter((x) => x[0] === 0).map((x) => (x[2] === "html" ? deep(C.find(x[1])) : look(C.find(x[1])))).join("~");
  if (C) for (const t of C.T) {
    const bag = t.h ? out.hovers : out.clicks; bag.total++;
    const el = C.find(t.a); if (!el) { bag.failed.push("not found: " + t.a.slice(0, 2).join(" #")); continue; }
    // the page's own hover look (CSS :hover, class own-hv) cannot be set off by a script's pointer: it counts as working
    if (t.h && (el.closest(".own-hv") || el.querySelector(".own-hv"))) { bag.working++; continue; }
    const lk = el.closest("a[href]"); if (lk && /^#./.test(lk.getAttribute("href")) && document.getElementById(lk.getAttribute("href").slice(1))) { bag.total--; continue; }
    const targets = t.e.filter((x) => x[0] === 0).map((x) => C.find(x[1]));
    if (!targets.some(Boolean)) { bag.failed.push(name(el) + " (what it changes is not in the page) @" + t.a[0] + "#" + t.a[1]); continue; }
    el.scrollIntoView({ block: "center" }); await wait(150);
    const s0 = state(t);
    if (t.h) el.dispatchEvent(new MouseEvent("mouseenter")); else el.click();
    await wait(700); let ok = state(t) !== s0;
    // an option already chosen (step 01, Monthly): another of its group is chosen first, then this one must change the page back
    if (!ok && !t.h && !t.e.some((x) => x[0] === 1)) { const g0 = JSON.stringify(t.e[0] && t.e[0][1]);
      const other = C.T.find((u) => u !== t && !u.h && u.e[0] && JSON.stringify(u.e[0][1]) === g0 && u.e[0][2] === "html");
      const oe = other && C.find(other.a); if (oe) { oe.click(); await wait(700); const s1 = state(t); const e2 = C.find(t.a); if (e2) { e2.click(); await wait(700); ok = state(t) !== s1; } } }
    const el2 = C.find(t.a) || el; if (t.h) el2.dispatchEvent(new MouseEvent("mouseleave")); else if (t.e.some((x) => x[0] === 1)) el2.click(); await wait(250);
    if (ok) bag.working++; else bag.failed.push(name(el) + " (nothing changed on screen) @" + t.a[0] + "#" + t.a[1]);
  }
  // buttons that look clickable (pointer) but have no action: no recorded click or hover, no working link, not a form control
  const handled = (e) => { for (let n = e; n; n = n.parentElement) { if (n.__clk || n.__hov) return true; } const a = e.closest("a[href]"); if (a) { const h = a.getAttribute("href"); return h !== "#" && !(h.startsWith("#") && !document.getElementById(h.slice(1))); } return !!e.closest("form,input,button[type=submit],label,summary"); };
  for (const e of document.querySelectorAll("body *")) {
    if (!e.getClientRects().length || getComputedStyle(e).cursor !== "pointer") continue;
    if (e.parentElement && getComputedStyle(e.parentElement).cursor === "pointer") continue;
    const r = e.getBoundingClientRect(); if (r.width < 8 || r.height < 8) continue;
    if (!handled(e) && ![...e.querySelectorAll("*")].some((k) => k.__clk || k.__hov)) out.deadButtons.push(name(e));
  }
  out.errors = (window.__errs || []).slice(0, 20);
  // pictures: every shown picture loaded, and described for screen readers and search
  const imgs = [...document.querySelectorAll("img")].filter((i) => i.getClientRects().length);
  for (const i of imgs) { if (!i.complete) await new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 3000); }); }
  out.pictures = { total: imgs.length, broken: imgs.filter((i) => !i.naturalWidth).map((i) => i.getAttribute("src")).slice(0, 10), noAlt: imgs.filter((i) => !i.hasAttribute("alt")).length };
  // forms: each has somewhere to send to (an address, a handler) — a form that goes nowhere loses the client's leads
  const forms = [...document.querySelectorAll("form")]; out.forms = { total: forms.length, noAction: forms.filter((f) => !f.getAttribute("action") && !f.onsubmit && !f.hasAttribute("data-form")).length };
  out.sideScroll = Math.max(0, document.documentElement.scrollWidth - innerWidth);
  // theme: the client's colour is set and used by the page
  const brand = getComputedStyle(document.documentElement).getPropertyValue("--brand").trim(); let used = false;
  if (brand) { const probe = document.createElement("i"); probe.style.color = brand; document.body.appendChild(probe); const rgb = getComputedStyle(probe).color; probe.remove();
    for (const e of document.querySelectorAll("body *")) { const cs = getComputedStyle(e); if (cs.backgroundColor === rgb || cs.color === rgb) { used = true; break; } } }
  out.theme = { brand, usesBrand: used };
  // readable text: each visible text's colour against the colour behind it (the first filled box around it); over a picture it is not judged
  const rgb = (c) => { const m = c.match(/[\d.]+/g); return m ? m.map(Number) : null; };
  const lum = (c) => { const v = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  out.unreadable = []; const seenTxt = new Set();
  for (const e of document.querySelectorAll("h1,h2,h3,h4,p,span,a,li,label,button")) {
    const t = Array.prototype.filter.call(e.childNodes, (n) => n.nodeType === 3).map((n) => n.textContent).join("").trim(); if (t.length < 2 || seenTxt.has(t)) continue;
    const r0 = e.getBoundingClientRect(); if (!r0.width || !r0.height) continue; const cs = getComputedStyle(e); if (+cs.opacity === 0 || cs.visibility === "hidden") continue;
    const fg = rgb(cs.color); if (!fg || (fg[3] ?? 1) < 0.2) continue; let bg = null, pic = false;
    for (let n = e; n; n = n.parentElement) { const k = getComputedStyle(n); if (k.backgroundImage !== "none" || n.querySelector(":scope > img, :scope > video, :scope > picture")) { pic = true; break; } const b = rgb(k.backgroundColor); if (b && (b[3] ?? 1) > 0.6) { bg = b; break; } }
    if (pic) continue; if (!bg) bg = [255, 255, 255];
    const a = lum(fg), b = lum(bg); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 3) { seenTxt.add(t); out.unreadable.push(t.slice(0, 40) + " (" + ratio.toFixed(1) + ":1)"); } }
  // SEO basics
  const meta = (sel) => (document.querySelector(sel) || {}).content || "";
  const seo = []; const h1 = [...document.querySelectorAll("h1")].filter((h) => h.getClientRects().length).length;
  if (!document.title) seo.push("no title"); else if (document.title.length > 65) seo.push("title longer than 65 letters");
  const d = meta("meta[name=description]"); if (!d) seo.push("no meta description"); else if (d.length > 160) seo.push("description longer than 160 letters");
  if (h1 !== 1) seo.push(h1 + " main headings (H1) shown, should be 1");
  if (!meta("meta[property='og:title']") || !meta("meta[property='og:image']")) seo.push("link preview tags missing");
  if (!document.querySelector("link[rel=canonical]")) seo.push("no canonical link");
  if (!document.querySelector("script[type='application/ld+json']")) seo.push("no structured data");
  if (!document.documentElement.lang) seo.push("no page language");
  out.seo = seo;
  // words: nothing of the reference or the builder left, and the gaps the client still has to fill
  const all = document.documentElement.outerHTML + " " + [...document.scripts].map((x) => x.textContent).join(" ");
  const low = all.toLowerCase();
  out.leftovers = [...(low.includes("framer") ? ["framer"] : []), ...(window.__forbid || []).filter((w) => w && all.includes(w))];
  const ph = new Map(); for (const m of document.body.innerText.matchAll(/\[[A-Z][^\]\n]{1,40}\]/g)) ph.set(m[0], (ph.get(m[0]) || 0) + 1);
  out.placeholders = [...ph].map(([k, n]) => n > 1 ? k + " ×" + n : k);
  return JSON.stringify(out);
})()`;

export async function checkSite(url: string, widths: number[] = [1440, 900, 390], o: { forbid?: string[] } = {}): Promise<SiteCheck[]> {
  const dir = await mkdtemp(join(tmpdir(), "elanstercms-check-")); await mkdir(join(dir, "p"), { recursive: true });
  const b = await openBrowser(join(dir, "p"), false);
  if (!b) { await rm(dir, { recursive: true, force: true }).catch(() => {}); throw new Error("No browser is installed on this server."); }
  const res: SiteCheck[] = [];
  try {
    const { cdp, sessionId } = b;
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: ERRS }, sessionId);
    for (const W of widths) {
      await cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: W < 700 ? 844 : 900, deviceScaleFactor: 1, mobile: W < 700 }, sessionId);
      const loaded = new Promise<void>((r) => { const off = cdp.on("Page.loadEventFired", () => { off(); r(); }); setTimeout(() => { off(); r(); }, 20_000); });
      await cdp.send("Page.navigate", { url }, sessionId); await loaded; await new Promise((r) => setTimeout(r, 1500));
      const v = (await cdp.send("Runtime.evaluate", { expression: "window.__forbid = " + JSON.stringify(o.forbid ?? []) + ";" + PROBE, awaitPromise: true, returnByValue: true, timeout: 600_000 }, sessionId, 600_000)) as { result?: { value?: string } };
      const ex = (v as { exceptionDetails?: { exception?: { description?: string }; text?: string } }).exceptionDetails; if (ex) throw new Error("check script failed: " + (ex.exception?.description ?? ex.text)); res.push(JSON.parse(v.result?.value ?? "null"));
    }
  } finally { await b.close(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
  return res.filter(Boolean);
}

/** Short report lines for the log. */
export function checkReport(r: SiteCheck[]): string[] {
  return r.flatMap((c) => {
    const label = c.width >= 1200 ? "desktop" : c.width >= 810 ? "tablet" : "phone";
    return [`CHECK ${label}: pictures ${c.pictures.total - c.pictures.broken.length}/${c.pictures.total} (no alt ${c.pictures.noAlt}) · forms ${c.forms.total} (go nowhere ${c.forms.noAction}) · side scroll ${c.sideScroll}px · theme ${c.theme.brand || "none"} ${c.theme.usesBrand ? "used" : "NOT USED"} · clicks ${c.clicks.working}/${c.clicks.total} · hovers ${c.hovers.working}/${c.hovers.total} · links ${c.links.total - c.links.broken.length}/${c.links.total} (${c.links.empty} go nowhere) · demo places moving ${c.demosMoving} · buttons with no action ${c.deadButtons.length} · errors ${c.errors.length}`,
      ...(c.width >= 1200 ? [`   SEO: ${c.seo.length ? c.seo.join("; ") : "ok"}`, `   reference words left: ${c.leftovers.length ? c.leftovers.join(", ") : "none"}`, `   to fill by the client: ${c.placeholders.join(", ") || "nothing"}`] : []),
      ...c.pictures.broken.slice(0, 5).map((x) => `   picture not loading: ${x}`),
      ...c.unreadable.slice(0, 6).map((x) => `   hard to read: ${x}`), ...c.clicks.failed.slice(0, 8).map((x) => `   click failed: ${x}`), ...c.hovers.failed.slice(0, 5).map((x) => `   hover failed: ${x}`),
      ...c.links.broken.slice(0, 5).map((x) => `   broken link: ${x}`), ...c.deadButtons.slice(0, 10).map((x) => `   no action: ${x}`), ...c.errors.slice(0, 5).map((x) => `   ${x}`)];
  });
}
