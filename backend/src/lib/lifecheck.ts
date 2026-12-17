// Life check (14 Dec, Kora): the user said our builds "feel lifeless" next to the reference. The other checks count entrances while scrolling; none of them
// moves a real mouse or watches the page at rest, so hover reactions, things that drift or loop on their own, scroll-linked movement (parallax) and
// pointer-follow effects were never compared. This drives a real browser over both sites the same way and reports what the reference does that ours does not.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertPublicUrl } from "./netguard";
import { fontsReady, openBrowser } from "./rendercheck";

export type Life = {
  /** interactive things probed with the mouse, and how many visibly reacted (colour, shadow, size, movement in it or its children) */
  hoverProbed: number; hoverReacted: number;
  /** of those, how many moved or grew (transform or size), not only changed colour */
  hoverMoved: number;
  /** elements whose position or look changes while nobody scrolls or moves the mouse (marquees, tickers, drifting shapes, loops) */
  idleMoving: number;
  /** elements that move a little with the scroll while already on screen (parallax, scroll-linked scale or fade) */
  scrollLinked: number;
  /** elements that follow the pointer in the first screen (glow, tilt, magnetic buttons) */
  pointerFollow: number;
  /** headings revealed word by word or letter by letter */
  splitHeadings: number;
};

/* in-page helpers: a stable signature of every visible element's look, keyed by its place in the document */
const SIG = `(function(){var out={};var all=document.body.getElementsByTagName('*');var vh=innerHeight;for(var i=0;i<all.length&&i<6000;i++){var e=all[i];var r=e.getBoundingClientRect();if(r.width<8||r.height<8||r.bottom<0||r.top>vh)continue;var c=getComputedStyle(e);if(c.visibility==='hidden')continue;out[i]=[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height),c.transform+" "+(c.translate||"")+" "+(c.scale||"")+" "+(c.rotate||""),c.opacity,c.backgroundColor,c.color,c.boxShadow,c.filter].join('|')}return out})()`;
const TARGETS = `(function(){var vh=innerHeight,vw=innerWidth;var seen=[];var list=[].slice.call(document.querySelectorAll('a,button,[role=button],summary,[class*=card],[class*=Card],article')).filter(function(e){return !/(card|Card)(__|-)(?!grid)/.test(typeof e.className==='string'?e.className:'')||e.matches('a,button')});var out=[];for(var i=0;i<list.length&&out.length<24;i++){var e=list[i];var r=e.getBoundingClientRect();if(r.width<40||r.height<24||r.width>vw*0.9||r.height>vh*0.9)continue;if(e.closest('header,nav')&&out.filter(function(o){return o.nav}).length>=3)continue;if(seen.some(function(s){return s.contains(e)||e.contains(s)}))continue;seen.push(e);out.push({i:i,nav:!!e.closest('header,nav')})}return out.map(function(o){return o.i})})()`;
const CENTRE = (n: number) => `(function(){var list=[].slice.call(document.querySelectorAll('a,button,[role=button],summary,[class*=card],[class*=Card],article')).filter(function(e){return !/(card|Card)(__|-)(?!grid)/.test(typeof e.className==='string'?e.className:'')||e.matches('a,button')});var e=list[${n}];if(!e)return null;e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();var all=document.body.getElementsByTagName('*');var idx=[];for(var i=0;i<all.length;i++){if(all[i]===e||e.contains(all[i]))idx.push(i);if(idx.length>40)break}return {x:r.left+r.width/2,y:r.top+r.height/2,idx:idx}})()`;
const SPLIT = `(function(){var n=0;[].slice.call(document.querySelectorAll('h1,h2')).forEach(function(h){var kids=h.querySelectorAll('span,div');var words=(h.textContent||'').trim().split(/\\s+/).length;if(words>=3&&kids.length>=words*0.8)n++});return n})()`;

const diffCount = (a: Record<string, string>, b: Record<string, string>, only?: Set<string>): { changed: number; moved: number } => {
  let changed = 0, moved = 0;
  for (const k of Object.keys(a)) {
    if (only && !only.has(k)) continue;
    const x = a[k], y = b[k]; if (!y || x === y) continue;
    changed++; const p = x.split("|"), q = y.split("|");
    if (p[4] !== q[4] || Math.abs(+p[2] - +q[2]) > 1 || Math.abs(+p[3] - +q[3]) > 1 || Math.abs(+p[0] - +q[0]) > 1 || Math.abs(+p[1] - +q[1]) > 1) moved++;
  }
  return { changed, moved };
};

/** Measures how alive a page is, or null (no browser, bad address). allowLocal lets the build measure its own served draft. */
export async function measureLife(url: string, o: { allowLocal?: boolean } = {}): Promise<Life | null> {
  try { const u = new URL(url); if (!o.allowLocal) { if (u.protocol !== "https:") return null; await assertPublicUrl(u, true); } } catch { return null; }
  const dir = await mkdtemp(join(tmpdir(), "elanstercms-life-"));
  const b = await openBrowser(join(dir, ".profile"), true);
  if (!b) { await rm(dir, { recursive: true, force: true }).catch(() => {}); return null; }
  const { cdp, sessionId } = b;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const ev = async <T>(expression: string): Promise<T | undefined> => ((await cdp.send("Runtime.evaluate", { expression, returnByValue: true }, sessionId)) as { result?: { value?: T } }).result?.value;
  const mouse = (x: number, y: number) => cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y }, sessionId);
  try {
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
    const loaded = new Promise<void>((r) => { const off = cdp.on("Page.loadEventFired", () => { off(); r(); }); setTimeout(() => { off(); r(); }, 25_000); });
    await cdp.send("Page.navigate", { url }, sessionId); await loaded; await fontsReady((m, p, s) => cdp.send(m, p, s), sessionId); await wait(1500);
    const H = (await ev<number>("document.documentElement.scrollHeight")) ?? 0;
    for (let y = 0; y < H; y += 800) { await ev(`window.scrollTo(0,${y})`); await wait(120); }   // play every entrance once, so they do not count as motion below
    await ev("window.scrollTo(0,0)"); await wait(1200);
    await mouse(5, 5); await wait(300);
    const splitHeadings = (await ev<number>(SPLIT)) ?? 0;
    // pointer follow: sweep the mouse across the first screen
    const p0 = (await ev<Record<string, string>>(SIG)) ?? {};
    for (const [x, y] of [[300, 300], [720, 450], [1100, 600]]) { await mouse(x, y); await wait(250); }
    const p1 = (await ev<Record<string, string>>(SIG)) ?? {};
    await mouse(5, 5); await wait(600);
    // idle: three looks at rest in three places of the page, 1.6 s apart
    let idleMoving = 0, scrollLinked = 0;
    for (const f of [0.15, 0.45, 0.75]) {
      await ev(`window.scrollTo(0,${Math.round(H * f)})`); await wait(1500);
      const a = (await ev<Record<string, string>>(SIG)) ?? {}; await wait(1600);
      const c = (await ev<Record<string, string>>(SIG)) ?? {};
      idleMoving += diffCount(a, c).moved;
      // scroll-linked: a small scroll, then compare where things sit against where a plain scroll would put them
      await ev("window.scrollBy(0,160)"); await wait(500);
      const d = (await ev<Record<string, string>>(SIG)) ?? {}; const moving = new Set(Object.keys(a).filter((k) => a[k] !== c[k]));
      for (const k of Object.keys(c)) { if (moving.has(k) || !d[k]) continue; const p = c[k].split("|"), q = d[k].split("|"); const dy = +p[1] - +q[1]; if ((Math.abs(dy - 160) > 6 && Math.abs(dy) > 2 && p[3] === q[3]) || p[4] !== q[4] || p[5] !== q[5]) scrollLinked++; }
    }
    const pointerFollow = Math.max(0, diffCount(p0, p1).moved - 0);
    // hover: real mouse over up to 24 interactive things
    await ev("window.scrollTo(0,0)"); await wait(400);
    const targets = (await ev<number[]>(TARGETS)) ?? [];
    let hoverProbed = 0, hoverReacted = 0, hoverMoved = 0;
    for (const n of targets.slice(0, 16)) {
      await mouse(5, 5); const t = await ev<{ x: number; y: number; idx: number[] } | null>(CENTRE(n)); if (!t) continue; await wait(500);
      const before = (await ev<Record<string, string>>(SIG)) ?? {};
      await mouse(t.x, t.y); await wait(650);
      const after = (await ev<Record<string, string>>(SIG)) ?? {};
      const own = new Set(t.idx.map(String)); const dd = diffCount(before, after, own);
      hoverProbed++; if (dd.changed) hoverReacted++; if (dd.moved) hoverMoved++;
    }
    return { hoverProbed, hoverReacted, hoverMoved, idleMoving: Math.min(idleMoving, 60), scrollLinked: Math.min(scrollLinked, 200), pointerFollow: Math.min(pointerFollow, 60), splitHeadings };
  } catch { return null; }
  finally { await b.close(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

export type LifeGap = { id: string; owner: "motion" | "components" | "tokens"; severity: "high" | "medium"; what: string; fix: string };

/** What makes the reference feel alive that ours lacks. Each gap names the agent that can add it. */
export function compareLife(ref: Life, mine: Life | null): LifeGap[] {
  if (!mine) return [];
  const out: LifeGap[] = []; const share = (l: Life) => (l.hoverProbed ? l.hoverReacted / l.hoverProbed : 0);
  if (ref.hoverProbed >= 4 && share(ref) >= 0.5 && share(mine) < share(ref) - 0.25)
    out.push({ id: "life-hover", owner: "components", severity: "high", what: `Our buttons and cards barely react to the mouse: ${mine.hoverReacted} of ${mine.hoverProbed} react, against ${ref.hoverReacted} of ${ref.hoverProbed} on the reference`, fix: "give every button, card and link a hover state: a colour or shade change on buttons, a small lift or picture zoom on cards, an arrow that slides; use transition 250-400ms ease" });
  if (ref.hoverMoved >= 3 && mine.hoverMoved < ref.hoverMoved / 2)
    out.push({ id: "life-hover-move", owner: "components", severity: "medium", what: `On the reference ${ref.hoverMoved} hovered things move or grow (a lift, a zoom, a sliding arrow); ours ${mine.hoverMoved}`, fix: "on hover, lift cards a few pixels or zoom their picture to about 1.04, and slide button arrows a few pixels" });
  if (ref.idleMoving >= 3 && mine.idleMoving < Math.max(1, ref.idleMoving / 3))
    out.push({ id: "life-idle", owner: "motion", severity: "high", what: `Nothing moves on our page at rest; on the reference ${ref.idleMoving} things drift, loop or tick while you read`, fix: "add quiet movement that plays without scrolling: a logo or word strip that scrolls sideways (data-marquee), a slow drift on the hero picture, a number or badge that ticks; keep it slow and stop it for reduced motion" });
  if (ref.scrollLinked >= 6 && mine.scrollLinked < ref.scrollLinked / 3)
    out.push({ id: "life-scroll", owner: "motion", severity: "high", what: `The reference moves things with the scroll while they are on screen (${ref.scrollLinked} parts: parallax pictures, scaling panels); ours ${mine.scrollLinked}`, fix: "give large pictures and panels scroll-linked movement: data-parallax on photos (small, 8-15%), data-scale-in on big panels as they enter" });
  if (ref.pointerFollow >= 2 && mine.pointerFollow < 1)
    out.push({ id: "life-pointer", owner: "motion", severity: "medium", what: `Parts of the reference's first screen follow the mouse (${ref.pointerFollow}); ours do not`, fix: "add a pointer-follow effect to the first screen: a soft glow or a slight tilt on the hero picture (data-tilt or data-glow)" });
  if (ref.splitHeadings >= 2 && mine.splitHeadings < ref.splitHeadings / 2)
    out.push({ id: "life-split", owner: "motion", severity: "medium", what: `The reference reveals ${ref.splitHeadings} headings word by word; ours ${mine.splitHeadings}`, fix: "reveal the big headings word by word (data-split=\"words\")" });
  return out;
}
