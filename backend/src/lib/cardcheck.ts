import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertPublicUrl } from "./netguard";
import { CARD_PROBE, CARD_READ, cardHover, type CardProbe, type CardStyle } from "./refcards";
import { fontsReady, openBrowser } from "./rendercheck";

/* CARD CHECK (12 Dec: the cards of a build looked different from the reference's and nothing measured it). Our build's cards are measured with the same
   in-page probe that measured the reference (refcards.ts: radius, border, shadow, padding, ground, pictures, title size, hover), and the two are compared
   number by number, in code, for any reference. The differences go to the components agents with the reference's values as the fix. */

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** The most common card style on a page and its hover, or null (no browser, no cards). */
export async function measureCards(url: string, o: { allowLocal?: boolean } = {}): Promise<CardStyle | null> {
  try { const u = new URL(url); if (!o.allowLocal) { if (u.protocol !== "https:") return null; await assertPublicUrl(u, true); } } catch { return null; }
  const dir = await mkdtemp(join(tmpdir(), "elanstercms-cards-"));
  const b = await openBrowser(join(dir, ".profile"), true);
  if (!b) { await rm(dir, { recursive: true, force: true }).catch(() => {}); return null; }
  const { cdp, sessionId } = b;
  const ev = async <T>(expression: string): Promise<T | undefined> => ((await cdp.send("Runtime.evaluate", { expression, returnByValue: true }, sessionId)) as { result?: { value?: T } }).result?.value;
  try {
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
    const loaded = new Promise<void>((r) => { const off = cdp.on("Page.loadEventFired", () => { off(); r(); }); setTimeout(() => { off(); r(); }, 25_000); });
    await cdp.send("Page.navigate", { url }, sessionId); await loaded; await fontsReady((m, p, s) => cdp.send(m, p, s), sessionId); await wait(1500);
    const H = (await ev<number>("document.documentElement.scrollHeight")) ?? 0;
    for (let y = 0; y < H; y += 800) { await ev(`window.scrollTo(0,${y})`); await wait(150); }
    await ev("window.scrollTo(0,0)"); await wait(300);
    const cp = await ev<CardProbe | null>(CARD_PROBE); if (!cp) return null;
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: cp.x, y: cp.y }, sessionId); await wait(600);
    const after = await ev<Parameters<typeof cardHover>[1]>(CARD_READ).catch(() => null);
    const { x: _x, y: _y, before, ...style } = cp; void _x; void _y;
    return { ...style, hover: cardHover(before, after) };
  } catch { return null; }
  finally { await b.close(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

export type CardGap = { id: string; severity: "high" | "medium"; what: string; fix: string };
/** The reference's cards against ours, value by value. */
export function compareCards(ref: CardStyle, mine: CardStyle | null): CardGap[] {
  if (ref.count < 2) return [];
  if (!mine) return [{ id: "card-missing", severity: "medium", what: `The reference has ${ref.count} cards in ${ref.groups} group(s); our page has no card group the probe can find`, fix: "Build the card groups the reference has, in its card style" }];
  const out: CardGap[] = []; const g = (id: string, severity: CardGap["severity"], what: string, fix: string) => out.push({ id: `card-${id}`, severity, what, fix });
  if (Math.abs(ref.radius - mine.radius) > Math.max(4, ref.radius * 0.35)) g("radius", "medium", `Card corners are ${mine.radius}px round, the reference's ${ref.radius}px`, `Set the card radius to about ${ref.radius}px`);
  if ((ref.border === "none") !== (mine.border === "none")) g("border", "medium", `Card border is ${mine.border}, the reference's ${ref.border}`, ref.border === "none" ? "Remove the card border" : `Give the cards a ${ref.border} border`);
  if (ref.shadow !== mine.shadow) g("shadow", ref.shadow === "none" || mine.shadow === "none" ? "medium" : "medium", `Card shadow is ${mine.shadow}, the reference's ${ref.shadow}`, ref.shadow === "none" ? "Remove the card shadow" : `Give the cards a ${ref.shadow} shadow`);
  if (ref.ground !== mine.ground) g("ground", "medium", `Card ground is ${mine.ground} than the page, the reference's ${ref.ground}`, `Make the card ground ${ref.ground === "same" ? "the same as the page" : ref.ground === "image" ? "a picture" : `${ref.ground} than the page`}`);
  if (ref.padding >= 8 && Math.abs(ref.padding - mine.padding) > Math.max(8, ref.padding * 0.4)) g("padding", "medium", `Card inner space is ${mine.padding}px, the reference's ${ref.padding}px`, `Set the card padding to about ${ref.padding}px`);
  if (ref.picture && !mine.picture) g("picture", "high", "The reference's cards lead with a picture; ours do not", "Put a picture or a product screen at the top of each card");
  if (ref.titlePx >= 12 && Math.abs(ref.titlePx - mine.titlePx) > Math.max(3, ref.titlePx * 0.25)) g("title", "medium", mine.titlePx ? `Card titles are ${mine.titlePx}px, the reference's ${ref.titlePx}px` : `Our cards have no title; the reference's have ${ref.titlePx}px titles`, `Give each card a title at about ${ref.titlePx}px`);
  if (ref.widthPx >= 120 && Math.abs(ref.widthPx - mine.widthPx) > ref.widthPx * 0.35) { const per = Math.max(1, Math.round(1280 / (ref.widthPx + 24))); g("width", "high", `Cards are ${mine.widthPx}px wide, the reference's ${ref.widthPx}px`, `Make the cards about ${ref.widthPx}px wide: ${per} per row on a desktop`); }
  if (ref.hover && ref.hover !== "none" && (!mine.hover || mine.hover === "none")) g("hover", "medium", `The reference's cards react to the mouse (${ref.hover}); ours do not`, `Give the cards the same hover: ${ref.hover}`);
  return out;
}
