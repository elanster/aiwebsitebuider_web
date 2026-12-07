/* SCROLL MOTION RECORDER. The entrance sampler (motiondiff.ts) sees things that move ONCE and stop. Most of what makes a reference feel alive is different: a drawing
   that stays pinned while text scrolls past, a highlight that jumps from layer to layer as you scroll, shapes that move with the scroll (scrub, parallax), words that
   light up, numbers that count, strips and shapes that loop forever. This recorder scrolls the page in small steps from the top (after the entrances have played) and,
   at every step, samples the elements twice (right after the scroll and a moment later): a change BETWEEN steps that holds still WITHIN a step is tied to the scroll
   position; a change while the page is not scrolled is time-driven. Then it rests on every section to catch loops. The result is a timeline per section, compared
   section by section with the build, and written as plain words for the plan. Structure and numbers only: never the reference's words, files or pictures. */

/** in-page: the page's sections as [top, height] in page pixels (ES5, never throws) */
export const SECTIONS_PROBE = String.raw`(function(){var out=[];try{
var sy=scrollY,vh=innerHeight,c=document.querySelectorAll('main > section, body > section, main > div > section, [data-framer-name] > section'),list=[].slice.call(c);
if(list.length<3){
 /* builders like Framer and Webflow use plain boxes, no <section>: the sections are the children of the box with the most tall children that together cover half the page */
 var H=document.documentElement.scrollHeight,all=document.querySelectorAll('body *'),best=null,bn=0;
 for(var ai=0;ai<all.length&&ai<6000;ai++){var e=all[ai];if(e.children.length<3)continue;var n=0,sum=0;for(var ci=0;ci<e.children.length;ci++){var hh=e.children[ci].getBoundingClientRect().height;if(hh>=160){n++;sum+=hh}}if(n>bn&&sum>=H*.5){bn=n;best=e}}
 if(best)list=[].slice.call(best.children)}
list.sort(function(p,q){return p.getBoundingClientRect().top-q.getBoundingClientRect().top});
for(var i=0;i<list.length;i++){var r=list[i].getBoundingClientRect();if(r.height<160)continue;var t=Math.round(r.top+sy);if(out.length){var l=out[out.length-1];if(t<l[0]+l[1]-40&&t>=l[0])continue}out.push([t,Math.round(r.height)])}
}catch(e){}return out})()`;

/** in-page: one sample of the elements near the screen. Each row: [key, viewport top, height, opacity, translate x, translate y, scale, colour signature, number in the text or -1] */
export const RECORD_SAMPLER = String.raw`(function(){var out=[];try{
var vw=innerWidth,vh=innerHeight,W=window;if(!W.__mrEls){var pick=[],all=document.querySelectorAll('body *'),n=Math.min(all.length,5000);
 for(var i=0;i<n&&pick.length<700;i++){var e=all[i],tg=e.tagName;if(tg==='SCRIPT'||tg==='STYLE'||tg==='HEAD'||tg==='META'||tg==='LINK'||tg==='NOSCRIPT')continue;
  var svgPart=e.ownerSVGElement&&(tg==='g'||tg==='path'||tg==='rect'||tg==='polygon'||tg==='circle'||tg==='text');
  var own=0;for(var k=0;k<e.childNodes.length;k++){if(e.childNodes[k].nodeType===3&&e.childNodes[k].nodeValue.replace(/\s/g,'').length>0)own=1}
  var r=e.getBoundingClientRect();if(r.width<4||r.height<4)continue;
  if(svgPart||own||tg==='IMG'||tg==='svg'||tg==='SVG'||tg==='CANVAS'||tg==='VIDEO'||e.children.length===0&&r.height>30||r.height>vh*.3&&r.width<vw*.8){pick.push(e);e.setAttribute('data-mr','m'+pick.length)}}
 W.__mrEls=pick}
var els=W.__mrEls;for(var j=0;j<els.length;j++){var e=els[j],r=e.getBoundingClientRect();if(r.bottom<-200||r.top>vh+200)continue;
 var cs=getComputedStyle(e),a=1,tx=0,ty=0,m=/matrix\(([^)]+)\)/.exec(cs.transform||'');
 if(m){var p=m[1].split(',');a=Math.sqrt(p[0]*p[0]+p[1]*p[1]);tx=+p[4];ty=+p[5]}else{var m3=/matrix3d\(([^)]+)\)/.exec(cs.transform||'');if(m3){var q=m3[1].split(',');a=+q[0];tx=+q[12];ty=+q[13]}}
 var tr=(cs.translate||'none');if(tr!=='none'){var tp=tr.split(' ');tx+=parseFloat(tp[0])||0;ty+=parseFloat(tp[1])||0}
 var col=cs.color+'|'+cs.backgroundColor+'|'+(cs.fill||'')+'|'+(cs.stroke||'')+'|'+cs.borderTopColor+(e.classList&&e.classList.contains('sw-w')?'|'+cs.opacity:'');
 var t=e.children.length===0?(e.textContent||''):'',nm=/^\s*[^\d\s]{0,3}\s*(\d[\d,.]*)\s*[^\d\s]{0,4}\s*$/.exec(t),num=nm?parseFloat(nm[1].replace(/,/g,'')):-1;
 out.push([e.getAttribute('data-mr'),Math.round(r.top),Math.round(r.height),Math.round(parseFloat(cs.opacity)*100)/100,Math.round(tx),Math.round(ty),Math.round(a*100)/100,col,num])}
}catch(err){}return out})()`;

export type Rec = [string, number, number, number, number, number, number, string, number];
/** one scroll step: the scroll position and two samples (right after the scroll, and a moment later without scrolling) */
export type Step = { y: number; a: Rec[]; b: Rec[] };
/** one rest on a section: samples taken over time without scrolling */
export type Rest = { y: number; samples: Rec[][] };

export type SectionMotion = {
  /** index of the section on the page, from 0 */ i: number; /** where it starts, % of the page height */ at: number; h: number;
  /** longest distance (px of scrolling) an element stays pinned in this section, 0 if none */ pinned: number; pinnedH: number;
  /** elements that move or fade in step with the scroll (scrub, parallax) */ scrub: number; /** of those, small text pieces whose opacity follows the scroll (words lighting up) */ words: number;
  /** elements whose colour changes at a scroll position, and at how many different positions */ switchEls: number; switchAt: number;
  /** elements that keep moving with no scrolling (loops) */ loops: number; /** numbers that count */ counters: number;
};
export type Timeline = { height: number; sections: SectionMotion[] };

const changed = (p: Rec, q: Rec, o = { op: 0.04, px: 3, sc: 0.01 }) => Math.abs(p[3] - q[3]) > o.op || Math.abs(p[4] - q[4]) > o.px || Math.abs(p[5] - q[5]) > o.px || Math.abs(p[6] - q[6]) > o.sc;
const byKey = (rs: Rec[]) => new Map(rs.map((r) => [r[0], r] as const));

/** from the recorded steps and rests, the motion of each section (pure, tested) */
export function timelineFrom(steps: Step[], rests: Rest[], sections: [number, number][], height: number, vh = 900): Timeline {
  const secs: [number, number][] = sections.length ? sections : Array.from({ length: Math.max(1, Math.ceil(height / vh)) }, (_, i) => [i * vh, vh] as [number, number]);
  const out: SectionMotion[] = secs.map(([t, h], i) => ({ i, at: Math.round((t / Math.max(1, height)) * 100), h, pinned: 0, pinnedH: 0, scrub: 0, words: 0, switchEls: 0, switchAt: 0, loops: 0, counters: 0 }));
  const secOf = (pageY: number) => { let k = 0; for (let i = 0; i < secs.length; i++) if (pageY >= secs[i][0] - 2) k = i; return out[k]; };
  // every element's path through the scroll steps (the settled sample of each step)
  const path = new Map<string, { y: number; a: Rec; b: Rec }[]>();
  for (const s of steps) { const A = byKey(s.a); for (const b of s.b) { const a = A.get(b[0]); if (!a) continue; const arr = path.get(b[0]) ?? []; arr.push({ y: s.y, a, b }); path.set(b[0], arr); } }
  const scrubSeen = new Map<SectionMotion, Set<string>>(), switchSeen = new Map<SectionMotion, { els: Set<string>; ys: Set<number> }>(), counterSeen = new Map<SectionMotion, Set<string>>();
  for (const [key, arr] of path) {
    if (arr.length < 2) continue;
    // pinned: the top on screen stays put while the page scrolls (a sticky element); a bar that stays at the very top for most of the page is the header, not content
    let run = 0, best = 0, bestAt = 0, bestH = 0;
    for (let i = 1; i < arr.length; i++) {
      const p = arr[i - 1], q = arr[i];
      if (q.y > p.y && Math.abs(q.b[1] - p.b[1]) <= 2 && q.b[1] > -q.b[2] + 50 && q.b[1] < vh - 50) { run += q.y - p.y; if (run > best) { best = run; bestAt = q.y + q.b[1]; bestH = q.b[2]; } } else run = 0;
    }
    const topBar = arr.filter((x) => x.b[1] < 130).length > arr.length * 0.6 && arr[0].b[2] < 160;
    const fixedLayer = best > Math.max(1200, (height - vh) * 0.7);   // fixed for the whole page (a background, a badge): not a pinned section element
    if (best >= 400 && bestH >= 120 && !topBar && !fixedLayer) { const s = secOf(bestAt); if (best > s.pinned) { s.pinned = best; s.pinnedH = bestH; } }
    // scrub: the element changes from step to step but holds still within each step (tied to the scroll, not to a timer)
    let scrubN = 0, from = Infinity, to = -Infinity;
    for (let i = 1; i < arr.length; i++) {
      const p = arr[i - 1], q = arr[i];
      if (changed(p.b, q.b) && !changed(q.a, q.b, { op: 0.02, px: 1, sc: 0.005 })) { scrubN++; from = Math.min(from, q.y); to = Math.max(to, q.y); }
    }
    if (scrubN >= 3 && to - from >= 300) {
      const q = arr.find((x) => x.y === from)!; const s = secOf(from + Math.max(0, q.b[1]));
      const set = scrubSeen.get(s) ?? new Set(); set.add(key); scrubSeen.set(s, set);
      const opOnly = arr.every((x, i) => i === 0 || (Math.abs(x.b[4] - arr[i - 1].b[4]) <= 3 && Math.abs(x.b[5] - arr[i - 1].b[5]) <= 3));
      if (opOnly && arr[0].b[2] < 120) s.words++;
    }
    // colour switch: the colour changes at a scroll position (a highlight following the scroll)
    for (let i = 1; i < arr.length && !topBar; i++) {
      const p = arr[i - 1], q = arr[i];
      if (p.b[7] !== q.b[7] && q.y !== p.y && q.b[1] > 120) { const s = secOf(q.y + Math.max(0, q.b[1])); const sw = switchSeen.get(s) ?? { els: new Set(), ys: new Set() }; sw.els.add(key); sw.ys.add(q.y); switchSeen.set(s, sw); }
    }
    // counter: a number in the text that changes
    const nums = new Set(arr.map((x) => x.b[8]).filter((n) => n >= 0)); if (nums.size >= 3) { const s = secOf(arr[0].y + Math.max(0, arr[0].b[1])); const c = counterSeen.get(s) ?? new Set(); c.add(key); counterSeen.set(s, c); }
  }
  for (const [s, set] of scrubSeen) s.scrub = set.size;
  for (const [s, sw] of switchSeen) { s.switchEls = sw.els.size; s.switchAt = sw.ys.size; }
  // a whole-page restyle (dozens of elements changing colour at the same scroll position: a theme flip, a dark section) is not a highlight that follows the scroll
  { const at = new Map<number, number>(); for (const s of steps) at.set(s.y, 0);
    for (const arr of path.values()) for (let i = 1; i < arr.length; i++) if (arr[i - 1].b[7] !== arr[i].b[7] && arr[i].b[1] > 120) at.set(arr[i].y, (at.get(arr[i].y) ?? 0) + 1);
    const flips = new Set([...at].filter(([, n]) => n >= 40).map(([y]) => y));
    if (flips.size) for (const [s, sw] of switchSeen) { const ys = [...sw.ys].filter((y) => !flips.has(y)); s.switchAt = ys.length; if (!ys.length) s.switchEls = 0; } }
  for (const [s, c] of counterSeen) s.counters = c.size;
  // loops: still changing while the page rests, in both halves of the rest
  for (const r of rests) {
    if (r.samples.length < 3) continue; const [x, y, z] = [byKey(r.samples[0]), byKey(r.samples[1]), byKey(r.samples[2])]; const s = secOf(r.y + 100); let n = 0;
    for (const [k, a] of x) { const b = y.get(k), c = z.get(k); if (b && c && changed(a, b, { op: 0.03, px: 2, sc: 0.01 }) && changed(b, c, { op: 0.03, px: 2, sc: 0.01 }) && a[1] + a[2] > 0 && a[1] < vh) n++; }
    s.loops = Math.max(s.loops, n);
  }
  return { height, sections: out };
}

const active = (s: SectionMotion) => s.pinned > 0 || s.scrub > 0 || s.switchAt >= 2 || s.loops > 0 || s.counters > 0;

/** the timeline as plain words: one line per section that does something beyond entrances */
export function timelineText(t: Timeline | null | undefined, who = "the reference"): string {
  if (!t || !t.sections.some(active)) return "";
  const lines = t.sections.filter(active).map((s) => {
    const bits: string[] = [];
    if (s.pinned) bits.push(`an element ${s.pinnedH}px tall stays pinned for ${s.pinned}px of scrolling`);
    if (s.switchAt >= 2) bits.push(`${s.switchEls} element(s) change colour at ${s.switchAt} different scroll positions (a highlight that follows the scroll)`);
    if (s.words >= 6) bits.push(`${s.words} words light up one by one as you scroll`);
    const moving = s.scrub - (s.words >= 6 ? s.words : 0); if (moving > 0) bits.push(`${moving} element(s) move or fade in step with the scroll (scrub/parallax)`);
    if (s.loops) bits.push(`${s.loops} element(s) keep moving on their own (a loop)`);
    if (s.counters) bits.push(`${s.counters} number(s) count up`);
    return `- section ${s.i + 1} (starts at ${s.at}% of the page): ${bits.join("; ")}.`;
  });
  return `SCROLL MOTION OF ${who.toUpperCase()} (recorded by scrolling it in a real browser; build the same behaviour in the same sections):\n${lines.join("\n")}`;
}

export type TimelineGap = { id: string; severity: "high" | "medium" | "low"; what: string; ref: string; mine: string; fix: string };

/** compare section by section: a behaviour the reference has in a section must exist in the build near the same place (within 15% of the page) */
export function compareTimelines(ref: Timeline, mine: Timeline): TimelineGap[] {
  const out: TimelineGap[] = [];
  const near = (s: SectionMotion) => mine.sections.filter((m) => Math.abs(m.at - s.at) <= 15 || (m.at <= s.at && s.at < m.at + (m.h / Math.max(1, mine.height)) * 100));
  for (const s of ref.sections.filter(active)) {
    const ms = near(s), where = `section ${s.i + 1} (at ${s.at}% of the page)`, n = s.i + 1;
    const has = (f: (m: SectionMotion) => boolean) => ms.some(f);
    if (s.pinned && s.switchAt >= 2 && !has((m) => m.pinned > 0 && m.switchAt >= 2))
      out.push({ id: `compare-timeline-${n}-layerstack`, severity: "high", what: `In ${where} a drawing stays pinned while the text scrolls and the highlight moves to the part that matches the text`, ref: `pinned ${s.pinned}px, ${s.switchAt} highlight changes`, mine: has((m) => m.pinned > 0) ? "pinned, but nothing changes as you scroll" : "nothing pinned, nothing changes", fix: "Build this section with the kit's data-layerstack: text blocks with data-layer=\"1\"..., an INLINE svg in data-layer-art with each part as <g data-layer-part=\"1\">, never a still <img>." });
    else if (s.pinned && !has((m) => m.pinned > 0))
      out.push({ id: `compare-timeline-${n}-pinned`, severity: "medium", what: `In ${where} an element stays pinned while the page scrolls past it`, ref: `${s.pinnedH}px tall, pinned for ${s.pinned}px`, mine: "nothing pinned", fix: "Put the picture or panel in a column next to the long content and give it position:sticky; top:96px; align-self:start (relative on phones)." });
    else if (s.switchAt >= 2 && !has((m) => m.switchAt >= 2))
      out.push({ id: `compare-timeline-${n}-switch`, severity: "medium", what: `In ${where} colours change as you scroll (a highlight following the scroll)`, ref: `${s.switchEls} element(s), ${s.switchAt} positions`, mine: "no colour changes while scrolling", fix: "Use data-layerstack (or data-dock for a section indicator) so the active item is highlighted as its text reaches the middle of the screen." });
    if (s.words >= 6 && !has((m) => m.words >= 6))
      out.push({ id: `compare-timeline-${n}-words`, severity: "medium", what: `In ${where} the words of a statement light up one by one as you scroll`, ref: `${s.words} words`, mine: "none", fix: "Put data-scrollwords on that statement." });
    const moving = s.scrub - (s.words >= 6 ? s.words : 0);
    if (moving >= 2 && !has((m) => m.scrub - (m.words >= 6 ? m.words : 0) >= 1))
      out.push({ id: `compare-timeline-${n}-scrub`, severity: "medium", what: `In ${where} elements move with the scroll (parallax or scrub)`, ref: `${moving} element(s)`, mine: "nothing moves with the scroll", fix: "Give the pictures and drawings of this section data-drift=\"-0.08\" (or data-parallax) so they move at a different speed from the page." });
    if (s.loops >= 1 && !has((m) => m.loops >= 1))
      out.push({ id: `compare-timeline-${n}-loop`, severity: "low", what: `In ${where} something keeps moving on its own`, ref: `${s.loops} element(s)`, mine: "everything is still", fix: "Add the looping motion with the kit: data-marquee for strips, data-poly for floating shapes, data-mockscreen for a product screen, or a slow CSS animation on the drawing." });
    if (s.counters >= 1 && !has((m) => m.counters >= 1))
      out.push({ id: `compare-timeline-${n}-counter`, severity: "low", what: `In ${where} numbers count up`, ref: `${s.counters} number(s)`, mine: "static numbers", fix: "Put data-count on the numbers." });
  }
  return out.slice(0, 10);
}

type Eval = <T>(expression: string) => Promise<T | undefined>;

/** record the page already open in the browser (call after the entrances have played). Returns null if nothing could be read. */
export async function recordTimeline(evalv: Eval, o: { vh?: number; maxSteps?: number; restMs?: number } = {}): Promise<Timeline | null> {
  const vh = o.vh ?? 900, wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const height = (await evalv<number>("document.documentElement.scrollHeight")) ?? 0; if (height < vh) return null;
  await evalv("window.scrollTo(0,0)"); await wait(400);
  const sections = (await evalv<[number, number][]>(SECTIONS_PROBE)) ?? [];
  const span = height - vh, stepPx = Math.max(150, Math.ceil(span / (o.maxSteps ?? 60)));
  const steps: Step[] = [];
  for (let y = 0; y <= span + stepPx - 1; y += stepPx) {
    const yy = Math.min(y, span); await evalv(`window.scrollTo(0,${yy})`); await wait(220);
    const a = (await evalv<Rec[]>(RECORD_SAMPLER)) ?? []; await wait(160); const b = (await evalv<Rec[]>(RECORD_SAMPLER)) ?? [];
    steps.push({ y: yy, a, b }); if (yy >= span) break;
  }
  const rests: Rest[] = [];
  for (const [t] of sections.slice(0, 12)) {
    const y = Math.min(Math.max(0, t - 60), span); await evalv(`window.scrollTo(0,${y})`); await wait(o.restMs ?? 900);
    const samples: Rec[][] = []; for (let k = 0; k < 3; k++) { samples.push((await evalv<Rec[]>(RECORD_SAMPLER)) ?? []); if (k < 2) await wait(450); }
    rests.push({ y, samples });
  }
  return timelineFrom(steps, rests, sections, height, vh);
}
