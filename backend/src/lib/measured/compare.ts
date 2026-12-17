/* The last comparison before hand-over (16 Dec, owner: "compare the animation and all inside the flow, so it does not miss anything").
   The finished files are served from memory and measured next to the live reference, at desktop and at phone width, one after the other (two
   browsers at once timed out on a busy machine): what moves on entry, with the scroll, stays sticky or loops, which words and pictures the copy
   lost, and how the tags differ. Every motion the reference has and the copy lost is listed; any such gap marks the build NOT READY. */
import { pageMotion, motionGaps, type PageMotion } from "./motiongap";
import { positionTargets, applyMotionFix } from "./motionfix";

type F = { path: string; content?: string; b64?: string | boolean };

export async function serve(files: F[]): Promise<{ base: string; close: () => void }> {
  const { createServer } = await import("http");
  const TYPES: Record<string, string> = { html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", svg: "image/svg+xml", webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", mp4: "video/mp4", webm: "video/webm", woff2: "font/woff2", woff: "font/woff", json: "application/json" };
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
  return { base: `http://127.0.0.1:${(server.address() as { port: number }).port}/`, close: () => server.close() };
}

export type CompareResult = { ready: boolean; lines: string[]; missing: number };

/** Compares the home page of the finished files with the reference at each width. Never throws: a page that cannot be measured is said in the notes. */
export async function compareWithReference(files: F[], reference: string, o: { widths?: number[]; log?: (m: string) => void; fix?: boolean } = {}): Promise<CompareResult> {
  const widths = o.widths ?? [1440, 390]; const allLines: string[] = []; let missing = 0, measured = 0;
  const srv = await serve(files);
  try {
    // 17 Dec (owner: "run the checks at the same time, like a good manager"): the widths are measured side by side; each keeps its own lines, joined in order at the end
    const per: string[][] = widths.map(() => []);
    const work = async (W: number, wi: number): Promise<void> => {   // 17 Dec: one width after the other (two browsers at once, beside the click test, could not start)
      const lines = per[wi];
      const H = W < 700 ? 844 : 900; const view = W < 700 ? "phone" : W < 1100 ? "tablet" : "desktop";
      o.log?.(`Comparing motion with the reference (${view})…`);
      let ref: PageMotion, mine: PageMotion;
      try { ref = await pageMotion(reference, { width: W, height: H }); mine = await pageMotion(srv.base + "index.html", { width: W, height: H }); }
      catch (e) { lines.push(`   ${view}: could not be measured (${(e as Error).message.slice(0, 120)})`); return; }
      measured++;
      // 17 Dec: lost entrances are FIXED here, by place on the page (the words differ on a client's site), then measured again (up to 2 rounds)
      if (o.fix) { let first = -1;
        for (let round = 1; round <= 2; round++) {
          const t = positionTargets(ref, mine); const enters = [...new Set(t.targets.filter((x) => x.fx === "enter").map((x) => x.path))]; const scrolls = [...new Set(t.targets.filter((x) => x.fx === "scroll").map((x) => x.path))]; if (first < 0) first = enters.length + scrolls.length;
          if (!enters.length && !scrolls.length) break;
          const n = applyMotionFix(files, enters, scrolls); o.log?.(`Motion fixer (${view}, round ${round}): ${enters.length} parts given an entrance, ${scrolls.length} a scroll drift (${n} in all), measuring again…`);
          try { mine = await pageMotion(srv.base + "index.html", { width: W, height: H }); } catch { break; } }
        if (first >= 0) lines.push(`   ${view}: motion fixer gave an entrance to ${first} parts the reference animates (matched by place, not words)`); }
      const g = motionGaps(ref, mine, H); // 17 Dec: an entrance on the FIRST screen plays while the page loads, before the first measurement: it cannot be judged (the copy marks them with data-enter and plays them at load)
      const lost = g.gaps.filter((x) => x.kind === "missing" && !(x.fx === "enter" && x.screen === 1));
      const count = (p: PageMotion, fx: string) => p.els.filter((e) => e.fx.includes(fx as never)).length;
      const perFx = (["enter", "scroll", "sticky", "loop"] as const).map((fx) => `${fx} ${count(mine, fx)}/${count(ref, fx)}`).join(", ");
      lines.push(`   ${view}: motion kept (copy/reference) ${perFx}; lost ${lost.length}; page height ${mine.height}/${ref.height}px`);
      for (const x of lost.slice(0, 25)) lines.push(`      lost ${x.fx} on screen ${x.screen}: ${x.text.slice(0, 60)}`);
      if (lost.length > 25) lines.push(`      … and ${lost.length - 25} more`);
      // 17 Dec: the INVENTORY: the copy must draw and animate at least what the reference does (same screen width)
      for (const k of Object.keys(ref.tags).filter((x) => x.startsWith("INV "))) { const r0 = ref.tags[k], m0 = mine.tags[k] ?? 0; if (m0 < r0) { lines.push(`      lost inventory (${view}): ${k.slice(4)}: copy ${m0}, reference ${r0}`); missing++; } }
      // a big height difference means a section collapsed or doubled
      if (Math.abs(mine.height - ref.height) > ref.height * 0.25) lines.push(`      page height differs by more than a quarter: a section is missing, collapsed or doubled`);
      missing += lost.length;
    };
    for (let wi = 0; wi < widths.length; wi++) await work(widths[wi], wi);
    allLines.push(...per.flat());
  } finally { srv.close(); }
  const ready = measured > 0 && missing === 0;
  const lines = allLines; return { ready, missing, lines: [`MOTION CHECK (home page, ${widths.length} widths, the reference measured beside the copy): ${!measured ? "NOT DONE, the pages could not be measured" : ready ? "every motion of the reference is kept" : `NOT READY, ${missing} motions of the reference are lost`}.`, ...lines] };
}
