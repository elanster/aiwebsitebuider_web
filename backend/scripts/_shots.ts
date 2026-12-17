/* TEMPORARY: screenshots of a page at given scroll places: url outPrefix width y1,y2,... [settleMs] (waits after each scroll, so entrances finish) */
import { writeFileSync, mkdtempSync } from "fs";
import { tmpdir } from "os"; import { join } from "path";
import { openBrowser } from "../src/lib/rendercheck";
(async () => {
  const [url, out, w, ys, settle = "1800"] = process.argv.slice(2);
  const b = await openBrowser(mkdtempSync(join(tmpdir(), "shots-")), true); if (!b) throw new Error("no browser");
  const { cdp, sessionId } = b; const W = +w, H = W < 700 ? 844 : 900;
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: W < 700 }, sessionId);
  const loaded = new Promise<void>((r) => { const off = cdp.on("Page.loadEventFired", () => { off(); r(); }); setTimeout(r, 25000); });
  await cdp.send("Page.navigate", { url }, sessionId); await loaded; await new Promise((r) => setTimeout(r, 2500));
  for (const y of ys.split(",").map(Number)) {
    // walk down to the place, as a visitor scrolls (entrances fire on the way)
    await cdp.send("Runtime.evaluate", { expression: `window.scrollTo({top:${y},behavior:"instant"})` }, sessionId); await new Promise((r) => setTimeout(r, +settle));
    const s = (await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 60 }, sessionId)) as { data: string };
    writeFileSync(`${out}-${y}.jpg`, Buffer.from(s.data, "base64")); }
  await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
