/* CLICK TEST (last step of a build): the finished page is opened in a real browser and every thing that looks clickable is clicked
   (tabs, cards, arrows, menu buttons, FAQ questions, toggles). Each must change something the eye sees near it: a size, a place,
   an opacity, a colour or a text. Links that go to another page or another part of the page are only checked for their target.
   Works without recorded clicks: our own scripts (navmenu.ts) are tested the same way as anything else.
   15 Dec: one page after another took 20+ minutes on a 7-page site. Now every (page, width, share of the buttons) is its own run, and several browsers
   work at once (WORKERS); the menu, header and footer are the same on every page, so they are clicked on the home page only. Last, the same test on the
   REFERENCE's home page: a part of the page whose buttons respond on the reference but not on the copy is named. */
import { mkdtemp, mkdir, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { openBrowser } from "../rendercheck";

export type ClickTest = { page?: string; width: number; tried: number; working: string[]; dead: string[]; moving: string[]; brokenLinks: string[]; errors: string[];
  /** per part of the page (outermost header / nav / section / footer, in page order): how many respond and how many were tried */
  bySec?: Record<string, { ok: number; tried: number }> };
type Run = { url: string; page: string; W: number; part: number; parts: number; shared: boolean };

const WORKERS = Math.max(1, Math.min(8, Number(process.env.CLICK_WORKERS) || 6));
const ERRS = `window.__errs = []; addEventListener("error", function (e) { window.__errs.push(e.target && e.target !== window && (e.target.src || e.target.href) ? "missing file " + (e.target.src || e.target.href) : "script error: " + e.message); }, true);`;

/** OPT: { part, parts, shared }. shared = false: the header, nav and footer are skipped (already tested on the home page). */
const PROBE = (o: { part: number; parts: number; shared: boolean }) => `(async () => { const OPT = ${JSON.stringify(o)};` + String.raw`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const name = (el) => ((el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40)) || (el.tagName.toLowerCase() + "." + String(el.getAttribute("class") || "").split(" ")[0]);
  const out = { width: innerWidth, tried: 0, working: [], dead: [], moving: [], brokenLinks: [], errors: [], bySec: {} };
  for (let y = 0; y < document.body.scrollHeight; y += innerHeight) { scrollTo(0, y); await wait(60); }   // every entrance played first
  scrollTo(0, 0); await wait(300);
  const OUTER = "header,nav,footer,section";
  const blocks = [...document.querySelectorAll(OUTER)].filter((b) => !b.parentElement || !b.parentElement.closest(OUTER));
  const sec = (e) => { const i = blocks.findIndex((b) => b.contains(e)); return i < 0 ? "other" : String(i + 1); };
  const isShared = (e) => !!e.closest("header,nav,footer");
  const look = (root) => { const parts = []; for (const e of [root, ...root.querySelectorAll("*")]) { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      parts.push([Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), cs.opacity, cs.visibility, cs.display, cs.backgroundColor, cs.color, cs.transform, e.children.length ? "" : (e.textContent || "").trim().slice(0, 30)].join(",")); }
    return parts.join("|"); };
  const area = (el) => { let a = el; for (let k = 0; k < 8 && a.parentElement && a.parentElement !== document.body; k++) { a = a.parentElement; if (a.getBoundingClientRect().height > innerHeight * 0.6 || a.matches("section,nav,header,footer")) break; } return a; };
  const seen = new Set(); const items = [];
  for (const e of document.querySelectorAll("body *")) {
    if (!e.getClientRects().length) continue; const cs = getComputedStyle(e); if (cs.visibility === "hidden" || +cs.opacity === 0) continue;
    const r = e.getBoundingClientRect(); if (r.width < 10 || r.height < 10) continue;
    const clickable = cs.cursor === "pointer" || e.matches("button,summary,[role=button],[role=tab]");
    if (!clickable || (e.parentElement && getComputedStyle(e.parentElement).cursor === "pointer")) continue;
    if (!OPT.shared && isShared(e)) continue;
    const a = e.closest("a[href]"); const h = a ? a.getAttribute("href") : null;
    if (h && h !== "#") { if (OPT.part === 0 && h.startsWith("#") && h.length > 1 && !document.getElementById(decodeURIComponent(h.slice(1)))) out.brokenLinks.push(name(e) + " → " + h); continue; }   // a link that goes somewhere is not a click on the page
    if (e.closest("form") && e.matches("input,textarea,select,button[type=submit]")) continue;
    const key = name(e) + "@" + Math.round(r.x) + "," + Math.round(r.y + scrollY); if (seen.has(key)) continue; seen.add(key); items.push(e);
  }
  const mine = items.slice(0, 160).filter((_, i) => i % OPT.parts === OPT.part);   // this run's share of the buttons; other runs take the rest at the same time
  for (const e of mine) {
    const s = sec(e); const b = (out.bySec[s] ??= { ok: 0, tried: 0 });
    out.tried++; b.tried++; e.scrollIntoView({ block: "center" }); await wait(200);
    const ar = area(e); const still = look(ar); await wait(500); const before = look(ar); const y0 = scrollY;
    // an area that changes with no click (a carousel, a live demo, a marquee) cannot show whether the click did anything: listed apart, never counted as working
    if (still !== before) { out.tried--; b.tried--; out.moving.push(name(e)); continue; }
    const block = (ev) => { const a = ev.target.closest && ev.target.closest("a[href]"); if (a) ev.preventDefault(); }; document.addEventListener("click", block, true);
    e.click(); await wait(600); document.removeEventListener("click", block, true);
    const changed = look(ar) !== before || document.querySelector(".mp-open,[aria-expanded=true]") || Math.abs(scrollY - y0) > 40;
    (changed ? out.working : out.dead).push(name(e)); if (changed) b.ok++;
    if (changed && (e.getAttribute("aria-expanded") === "true" || document.querySelector(".mp-open"))) { e.click(); await wait(300); }   // close it again (menus, answers)
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  }
  out.errors = OPT.part === 0 ? (window.__errs || []).slice(0, 20) : [];
  return JSON.stringify(out);
})()`;

/** Runs every (page, width, share) at once on WORKERS browsers, each in its own window so no page waits behind a hidden one. */
async function runAll(runs: Run[], allowNet: boolean, onProgress?: (done: number, total: number) => void): Promise<Array<ClickTest & { run: Run }>> {
  const dir = await mkdtemp(join(tmpdir(), "elanstercms-click-"));
  const queue = [...runs]; const out: Array<ClickTest & { run: Run }> = []; let done = 0; let noBrowser = false;
  const worker = async (n: number) => {
    await mkdir(join(dir, `p${n}`), { recursive: true });
    const b = await openBrowser(join(dir, `p${n}`), allowNet); if (!b) { noBrowser = true; return; }
    try {
      const { cdp, sessionId } = b;
      await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: ERRS }, sessionId);
      for (let r = queue.shift(); r; r = queue.shift()) {
        try {
          await cdp.send("Emulation.setDeviceMetricsOverride", { width: r.W, height: r.W < 700 ? 844 : 900, deviceScaleFactor: 1, mobile: r.W < 700 }, sessionId);
          const loaded = new Promise<void>((res) => { const off = cdp.on("Page.loadEventFired", () => { off(); res(); }); setTimeout(() => { off(); res(); }, 20_000); });
          await cdp.send("Page.navigate", { url: r.url }, sessionId); await loaded; await new Promise((res) => setTimeout(res, 1200));
          const v = (await cdp.send("Runtime.evaluate", { expression: PROBE(r), awaitPromise: true, returnByValue: true, timeout: 300_000 }, sessionId, 300_000)) as { result?: { value?: string }; exceptionDetails?: { text?: string } };
          const t = v.exceptionDetails ? null : (JSON.parse(v.result?.value ?? "null") as ClickTest | null);
          if (t) out.push({ ...t, page: r.page, run: r });
        } catch { /* one run that fails (a page that never loads) leaves the others standing */ }
        onProgress?.(++done, runs.length);
      }
    } finally { await b.close(); }
  };
  try { await Promise.all(Array.from({ length: Math.min(WORKERS, runs.length) }, (_, i) => worker(i))); }
  finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
  if (noBrowser && !out.length) throw new Error("No browser is installed on this server.");
  return out;
}

/** The shares of one page and width put back together: one result per page and width. */
function merge(parts: Array<ClickTest & { run: Run }>): ClickTest[] {
  const by = new Map<string, ClickTest>();
  for (const p of parts) {
    const k = `${p.page}@${p.run.W}`; const m = by.get(k) ?? { page: p.page, width: p.run.W, tried: 0, working: [], dead: [], moving: [], brokenLinks: [], errors: [], bySec: {} };
    m.tried += p.tried; m.working.push(...p.working); m.dead.push(...p.dead); m.moving.push(...p.moving); m.brokenLinks.push(...p.brokenLinks); m.errors.push(...p.errors);
    for (const [s, v] of Object.entries(p.bySec ?? {})) { const x = (m.bySec![s] ??= { ok: 0, tried: 0 }); x.ok += v.ok; x.tried += v.tried; }
    by.set(k, m);
  }
  return [...by.values()];
}

/** Home page at every width (in PARTS shares each); every other page once at desktop, without the header, nav and footer. */
const HOME_PARTS = 3;
function plan(home: string, widths: number[], others: string[]): Run[] {
  const page = (u: string) => u.split("/").pop() || "index.html";
  return [...widths.flatMap((W) => Array.from({ length: HOME_PARTS }, (_, part) => ({ url: home, page: page(home), W, part, parts: HOME_PARTS, shared: true }))),
    ...others.map((u) => ({ url: u, page: page(u), W: widths[0], part: 0, parts: 1, shared: false }))];
}

export async function clickTest(url: string, widths: number[] = [1440, 390], others: string[] = [], onProgress?: (done: number, total: number) => void): Promise<ClickTest[]> {
  return merge(await runAll(plan(url, widths, others), false, onProgress));
}

/** The click test on files that are not served anywhere yet (a fresh build): they are served from memory on a free local port for the test only.
    reference: the template's live home page; its own home page is tested at the same time (desktop) and compared part by part (referenceReport). */
export async function clickTestFiles(files: Array<{ path: string; content?: string; b64?: string | boolean }>, widths: number[] = [1440, 390], o: { reference?: string; onProgress?: (done: number, total: number) => void } = {}): Promise<ClickTest[] & { reference?: ClickTest }> {
  const { createServer } = await import("http");
  const TYPES: Record<string, string> = { html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", svg: "image/svg+xml", webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", mp4: "video/mp4", webm: "video/webm", woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", json: "application/json" };
  const byPath = new Map(files.map((f) => [f.path.replace(/^\/+/, ""), f]));
  const server = createServer((req, res) => {
    const p = decodeURIComponent((req.url ?? "/").split("?")[0]).replace(/^\/+/, "") || "index.html"; const f = byPath.get(p);
    if (!f) { res.writeHead(404); res.end(); return; }
    const body = typeof f.b64 === "string" ? Buffer.from(f.b64, "base64") : f.b64 === true ? Buffer.from(f.content ?? "", "base64") : Buffer.from(f.content ?? "", "utf8");
    const type = TYPES[p.split(".").pop()!.toLowerCase()] ?? "application/octet-stream";
    // 16 Dec (Ledgerly): browsers ask for videos in ranges; a server that answers only whole files made a video fail in the test ("missing file")
    const rg = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ""));
    if (rg && (rg[1] || rg[2])) { const size = body.length; const a = rg[1] ? +rg[1] : Math.max(0, size - +rg[2]); const z = rg[1] && rg[2] ? Math.min(+rg[2], size - 1) : size - 1;
      if (a >= size || a > z) { res.writeHead(416, { "content-range": `bytes */${size}` }); res.end(); return; }
      res.writeHead(206, { "content-type": type, "accept-ranges": "bytes", "content-range": `bytes ${a}-${z}/${size}`, "content-length": String(z - a + 1) }); res.end(body.subarray(a, z + 1)); return; }
    res.writeHead(200, { "content-type": type, "accept-ranges": "bytes", "content-length": String(body.length) }); res.end(body);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as { port: number }).port;
  const base = `http://127.0.0.1:${port}/`;
  const others = [...byPath.keys()].filter((p) => /\.html$/.test(p) && p !== "index.html" && !/^(404|article)\.html$/.test(p)).map((p) => base + p);   // 404 and the article page are CMS shells, not the client's pages
  try {
    // the copy (local, no outside network) and the reference (live, needs the network) run side by side
    const [copy, ref] = await Promise.all([
      clickTest(base + "index.html", widths, others, o.onProgress),
      o.reference ? runAll(Array.from({ length: HOME_PARTS }, (_, part) => ({ url: o.reference!, page: "reference", W: widths[0], part, parts: HOME_PARTS, shared: true })), true).then((r) => merge(r)[0], () => undefined) : Promise.resolve(undefined),
    ]);
    return Object.assign(copy, { reference: ref });
  } finally { server.close(); }
}

/** Short report lines. */
export function clickReport(r: ClickTest[] & { reference?: ClickTest }): string[] {
  const lines = r.flatMap((c) => [`CLICK TEST ${c.page ?? "index.html"} ${c.width}px: ${c.working.length}/${c.tried} respond${c.moving?.length ? ` (${c.moving.length} more sit in a moving area and could not be judged)` : ""}`, ...[...new Set(c.dead)].slice(0, 25).map((x) => `   no response: ${x}`), ...[...new Set(c.brokenLinks)].slice(0, 8).map((x) => `   broken link: ${x}`), ...[...new Set(c.errors)].slice(0, 5).map((x) => `   ${x}`)]);
  return [...lines, ...referenceReport(r)];
}

/** LAST CHECK against the reference: the home page's parts in page order, how many buttons respond on the reference and on the copy (desktop). */
export function referenceReport(r: ClickTest[] & { reference?: ClickTest }): string[] {
  const ref = r.reference; const home = r.find((c) => c.page === "index.html" && c.width === r[0]?.width);
  if (!ref) return ["REFERENCE CHECK: the reference could not be opened, so the copy was not compared with it."];
  if (!home) return [];
  const secs = [...new Set([...Object.keys(ref.bySec ?? {}), ...Object.keys(home.bySec ?? {})])].sort((a, b) => (Number(a) || 999) - (Number(b) || 999));
  // 18 Dec (Ledgerly): the parts are numbered by the page's own header / section / footer blocks. When the copy has a different number of blocks than the reference (the
  // builder splits or joins them), part N of one is not part N of the other: then only the totals can be compared. The parts are compared one by one only on equal counts
  const nb = (x: ClickTest) => Object.keys(x.bySec ?? {}).filter((k) => k !== "other").length;
  const sameBlocks = nb(ref) === nb(home);
  const behind = sameBlocks ? secs.map((s) => ({ s, ref: ref.bySec?.[s]?.ok ?? 0, copy: home.bySec?.[s]?.ok ?? 0 })).filter((x) => x.copy < x.ref)
    : home.working.length < ref.working.length ? [{ s: "all", ref: ref.working.length, copy: home.working.length }] : [];
  return [`REFERENCE CHECK (desktop home page): reference ${ref.working.length}/${ref.tried} respond, copy ${home.working.length}/${home.tried}.`,
    ...(behind.length ? behind.map((x) => `   part ${x.s} of the page: ${x.ref} respond on the reference, ${x.copy} on the copy`) : ["   every part of the page responds at least as often as on the reference."])];
}
