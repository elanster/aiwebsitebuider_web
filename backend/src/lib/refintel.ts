import { sniffImage, safeFetch } from "./netguard";
import type { Spacing } from "./spacingcheck";
import type { AIImage } from "./ai";
import type { Ref } from "./framerrefs";
import { detectReferenceDesign } from "./refdesign";
import { scanReference, type MotionRow, type Scan } from "./refscan";
import { entranceLines } from "./refmotion";
import { WALL_NOTE } from "./botwall";

/* What the AI is shown about a reference so it can design a NEW website in its look, the way a person would after looking at it: the reference's real fonts, colours, sizes,
   radii, widths and section order (read from its live page, no AI), and its cover picture (the listing's own preview image) so the model can SEE the style. Nothing of the
   reference's words, pictures or code is passed on as content. */

export type RefIntel = { /** the reference's empty bands and columns, to judge the build's spacing against */ spacing?: Spacing; facts: string; /** the reference opens with a full-screen layer (preloader) */ preloader?: boolean; cover?: AIImage; /** screenshots of the LIVE reference taken by a real browser: top, scrolled, phone (only to be looked at, never stored) */ shots?: AIImage[]; /** what each picture in shots shows, in order */ shotLabels?: string[]; /** the measurements behind the facts, to compare the built site with the reference */ scan?: Scan; motionRows?: MotionRow[] };

export async function refIntel(ref: Ref): Promise<RefIntel> {
  const measured = await detectReferenceDesign(ref).catch(() => "");
  // Label what this is: values measured from the live page. Anything not listed was NOT observed and must not be guessed into a fact; none of it is information about the client.
  const facts = measured.trim() ? `OBSERVED on the reference's live page (measured, not guessed; anything not listed here was not observed). This describes the reference's design only, never the client:\n${measured.trim()}` : "";
  let cover: AIImage | undefined;
  for (const url of [ref.thumb, ref.image].filter((u): u is string => !!u && /^https:\/\//i.test(u)).slice(0, 2)) {
    try {
      const r = await safeFetch(url, { maxBytes: 4_000_000, timeoutMs: 12_000, httpsOnly: true, headers: { "user-agent": "ElansterCMS-DesignResearch/1.0", accept: "image/*" } }); if (!r.ok) continue;
      const type = sniffImage(r.buf); if (type !== "image/png" && type !== "image/jpeg" && type !== "image/webp") continue;
      cover = { type, b64: r.buf.toString("base64") }; break;
    } catch { /* try the next picture */ }
  }
  // look at the live page the way a person would: a real browser, scrolled, on desktop and phone, with measured facts about its motion
  let shots: AIImage[] | undefined; let labels: string[] | undefined; let browserFacts = ""; let scan: Scan | undefined; let motionRows: MotionRow[] | undefined; let preloader = false; let spacing: Spacing | undefined; let blocked = false;
  const live = [ref.preview].find((u): u is string => !!u && /^https:\/\//i.test(u));
  // a heavy page can load too slowly while the build's other browser checks run at once (14 Dec, Progym: fonts "." and no sections, while the same scan alone measured
  // everything): an empty measure is taken again once, so the agents never build blind
  const scanOnce = async (u: string) => { const r = await scanReference(u); return (r.scan?.families?.length ?? 0) > 0 || r.blocked ? r : scanReference(u).then((again) => ((again.scan?.families?.length ?? 0) > 0 ? again : r)).catch(() => r); };
  if (live) { try { const r = await scanOnce(live); if (r.blocked) blocked = true; spacing = r.spacing; if (r.shots.length) { shots = r.shots.map((s) => ({ type: s.type, b64: s.b64 })); labels = r.shots.map((s) => s.label); browserFacts = r.facts; { const el = entranceLines(r.motionCapture?.entrances, 16); if (el.length) browserFacts += ["", "MEASURED ENTRANCE MOTION on the reference, element by element (side, distance, fade, time). Give the matching elements of the new page the same entrance with the attribute shown, and vary the sides exactly like this instead of one rise everywhere:", ...el.map((x) => "- " + x)].join("\n"); } scan = r.scan; motionRows = r.motionRows; preloader = !!r.preloader; } } catch { /* the page may not open; the design facts and the cover still work */ } }
  // the static reader cannot run a builder page (it saw one "hero" and a 12px body on a ten-section page), so its type-size and section lines are dropped when the browser measured them
  const staticFacts = browserFacts ? facts.split("\n").filter((l) => !/^(Type sizes|Section structure|Colour variables)/i.test(l.trim())).join("\n") : facts;
  return { facts: [blocked ? WALL_NOTE : "", staticFacts, browserFacts].filter(Boolean).join("\n"), cover, shots, shotLabels: labels, scan, motionRows, preloader, spacing };
}
