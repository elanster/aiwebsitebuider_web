import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertPublicUrl } from "./netguard";
import { fontsReady, openBrowser } from "./rendercheck";
import { motionScript, entranceScript, type CapturedMotion } from "./refmotion";
import { HERO_TRACK, heroMoves, heroTimelineLines, type HeroTrack } from "./refhero";
import { FRAME_PROBE, frameLines, type Frame } from "./refframe";
import { FOOTER_PROBE, footerLines, type Footer } from "./reffooter";
import { COMPONENT_PROBE, canvasLook, componentLines, type SeenComponent } from "./refcomponents";
import sharp from "sharp";
import { SPACING_PROBE, type Spacing } from "./spacingcheck";
import { CARD_PROBE, CARD_READ, cardHover, cardLines, type CardProbe } from "./refcards";
import { VECTOR_PROBE, vectorLines, type VectorStyle } from "./refvectors";
import { BOT_WALL_PROBE, WALL_NOTE } from "./botwall";

/* Reads a LIVE reference the way a designer does: in a real browser that runs the page, not from its raw HTML (which for a builder site such as Framer looks nearly empty: a
   static reader saw one "hero" and a 12px body text on a page with ten sections). It measures the fonts really used (and finds the mono uppercase label style), the sections in order
   with their backgrounds (the light and dark rhythm), canvases and video, what a hover does, and which parts of the page are moving at each scroll position. Where something moves
   it takes more frames, so the AI can SEE an animation (a chat typing, a graph running), not just be told a number. Everything is measured or marked "not observed"; none of the
   reference's words is returned (only structure), and the pictures are only handed to the AI to look at, never stored or put on a site. */

export type ScanShot = { type: "image/jpeg"; b64: string; label: string };
export type MotionRow = { pct: number; moving: number; canvases: number; running: number };
export type ScanResult = { /** the page answered with a security check or a launcher, not the design (botwall.ts) */ blocked?: boolean; /** empty bands and empty grid columns at desktop width (spacingcheck.ts) */ spacing?: Spacing; available: boolean; shots: ScanShot[]; facts: string; error?: string; /** an opening layer (preloader) was seen */ preloader?: boolean; /** the measurements behind the facts, for comparing two pages */ scan?: Scan; motionRows?: MotionRow[]; /** the REAL motion (timings, easings, keyframes, GSAP, measured hovers): refmotion.ts motionThemeFrom() turns it into a theme */ motionCapture?: CapturedMotion; /** the opening sequence measured frame by frame (refhero.ts) */ heroTimeline?: string[]; /** the ready kit components the reference is made of (refcomponents.ts) */ components?: SeenComponent[] };
type Fam = { family: string; count: number; upper: number; size: string; weight: string; tracking: string };
type Block = { y: number; h: number; bg: string; dark: boolean; headings: number; buttons: number; images: number; svgs: number; canvases: number; videos: number; cols: number; sticky: number };
export type Scan = { styled: number; anim: number; trans: number; pictures: number; videos: number; families: Fam[]; h1?: { size: string; weight: string; tracking: string; family: string }; body?: { size: string; family: string }; blocks: Block[]; canvases: { y: number; w: number; h: number }[]; height: number; sticky: number; fixed: number; /** large rounded panels with a dark, image, gradient or grain ground (the product screens usually sit on these) */ panels?: number; /** the median size of the card headings (h3), in px */ h3?: number };

const SCAN = `(function(){
function cs(e){return getComputedStyle(e);}
function kidsOf(p){var o=[],c=p.children||[];for(var i=0;i<c.length;i++){if(cs(c[i]).display==='contents')o=o.concat(kidsOf(c[i]));else o.push(c[i]);}return o;}
function bgOf(e){var x=e;for(var i=0;i<14&&x;i++){var c=cs(x).backgroundColor;if(c&&c!=='rgba(0, 0, 0, 0)'&&c!=='transparent')return c;x=x.parentElement;}return 'rgb(255, 255, 255)';}
function lum(c){var m=c.match(/[0-9.]+/g);if(!m||m.length<3)return 1;return (0.2126*(+m[0])+0.7152*(+m[1])+0.0722*(+m[2]))/255;}
function hex(c){var m=c.match(/[0-9.]+/g);if(!m||m.length<3)return c;function h(n){n=Math.round(+n);return (n<16?'0':'')+n.toString(16);}return '#'+h(m[0])+h(m[1])+h(m[2]);}
var out={families:[],blocks:[],canvases:[],height:document.documentElement.scrollHeight,sticky:0,fixed:0,styled:0,anim:0,trans:0,pictures:document.querySelectorAll('img,picture').length,videos:document.querySelectorAll('video').length};
var fam={},lfam={},all=document.querySelectorAll('body *'),texts=0;
for(var i=0;i<all.length&&i<5000;i++){var e=all[i],s=cs(e);if(s.position==='sticky')out.sticky++;if(s.position==='fixed')out.fixed++;if(s.animationName&&s.animationName!=='none')out.anim++;if(s.transitionDuration&&s.transitionDuration!=='0s')out.trans++;var sa=e.getAttribute('style');if(sa&&/transform|opacity|will-change/.test(sa))out.styled++;
 var own='';for(var k=0;k<e.childNodes.length;k++){if(e.childNodes[k].nodeType===3)own+=e.childNodes[k].nodeValue;}
 if(own.trim().length<2)continue;if(own.trim().length>=50){var lk=cs(e).fontFamily.split(',')[0].replace(/["']/g,'')+'|'+cs(e).fontSize;lfam[lk]=(lfam[lk]||0)+1;}var r=e.getBoundingClientRect();if(r.width<2||r.height<2||s.visibility==='hidden'||s.display==='none')continue;texts++;
 var f=s.fontFamily.split(',')[0].replace(/["']/g,'').trim(),key=f+'|'+s.fontSize+'|'+s.fontWeight+'|'+s.letterSpacing;var x=fam[key];
 if(!x){x=fam[key]={family:f,count:0,upper:0,size:s.fontSize,weight:s.fontWeight,tracking:s.letterSpacing};}x.count++;if(s.textTransform==='uppercase')x.upper++;}
var list=[];for(var q in fam)list.push(fam[q]);list.sort(function(a,b){return b.count-a.count;});out.families=list.slice(0,8);
var h1=document.querySelector('h1');if(h1){var hs=cs(h1);out.h1={size:hs.fontSize,weight:hs.fontWeight,tracking:hs.letterSpacing,family:hs.fontFamily.split(',')[0].replace(/["']/g,'')};}
var bk=null,bc=0;for(var q2 in lfam){if(lfam[q2]>bc){bc=lfam[q2];bk=q2;}}if(bk){var pr=bk.split('|');out.body={family:pr[0],size:pr[1]};}
var cand=[];for(var j=0;j<all.length&&j<6000;j++){var el=all[j],r2=el.getBoundingClientRect();if(!(el instanceof SVGElement)&&r2.width>=innerWidth*0.85&&r2.height>=220&&r2.height<=4200&&r2.top+scrollY>-20&&cs(el).position!=='absolute'&&cs(el).position!=='fixed')cand.push({el:el,top:r2.top+scrollY,h:r2.height});}
cand.sort(function(a,b){return a.top-b.top||b.h-a.h;});var chosen=[];
for(var c=0;c<cand.length;c++){var cc=cand[c],clash=false;for(var d=0;d<chosen.length;d++){var o=chosen[d],ov=Math.min(o.top+o.h,cc.top+cc.h)-Math.max(o.top,cc.top);if(ov>0.5*Math.min(o.h,cc.h)){clash=true;break;}}if(!clash)chosen.push(cc);}
chosen.sort(function(a,b){return a.top-b.top;});
for(var n=0;n<chosen.length&&n<24;n++){var b=chosen[n],el2=b.el,bg=bgOf(el2),st=0,cols=1;var kids=el2.querySelectorAll('*');for(var z=0;z<kids.length&&z<800;z++){if(cs(kids[z]).position==='sticky')st++;}
 var flow=kidsOf(el2).filter(function(k){var p=cs(k).position,q=k.getBoundingClientRect();return p!=='absolute'&&p!=='fixed'&&q.width>40&&q.height>40;});var rs=flow.map(function(k){return k.getBoundingClientRect();});
 for(var a=0;a<rs.length;a++){var row=1;for(var c2=0;c2<rs.length;c2++){if(c2!==a&&rs[c2].top<rs[a].bottom-20&&rs[c2].bottom>rs[a].top+20&&(rs[c2].left>=rs[a].right-4||rs[c2].right<=rs[a].left+4))row++;}if(row>cols)cols=row;}
 /* the cards often sit one or two levels down (a wrapper holding the heading and then the grid): the widest row found in any wide container of the section counts (page builders nest the cards five or more levels down), cards only (80px tall or more, so a row of buttons is not a column layout) */
 var sub=[].slice.call(el2.querySelectorAll('*'),0,1500).filter(function(k){return k.children.length>=2&&k.getBoundingClientRect().width>=innerWidth*0.5});for(var s2=0;s2<sub.length&&s2<300;s2++){var inner=kidsOf(sub[s2]).filter(function(k){var p=cs(k).position;return p!=='absolute'&&p!=='fixed'}).map(function(k){return k.getBoundingClientRect();}).filter(function(q){return q.width>60&&q.height>80&&q.left>-4&&q.right<innerWidth+4;});for(var a2=0;a2<inner.length;a2++){var row2=1;for(var c3=0;c3<inner.length;c3++){if(c3!==a2&&inner[c3].top<inner[a2].bottom-20&&inner[c3].bottom>inner[a2].top+20&&(inner[c3].left>=inner[a2].right-4||inner[c3].right<=inner[a2].left+4))row2++;}if(row2>cols)cols=row2;}}
 out.blocks.push({y:Math.round(b.top),h:Math.round(b.h),bg:hex(bg),dark:lum(bg)<0.35,headings:el2.querySelectorAll('h1,h2,h3').length,buttons:el2.querySelectorAll('button,a[role=button],[class*=button],[class*=btn]').length,images:el2.querySelectorAll('img,picture,.ui-window,.ui-phone,[data-mockscreen]').length,svgs:el2.querySelectorAll('svg').length,canvases:el2.querySelectorAll('canvas').length,videos:el2.querySelectorAll('video').length,cols:cols,sticky:st});}
out.styled+=document.querySelectorAll('[data-reveal],[data-aos],[data-animate],[data-framer-appear-id],[class*="reveal"],[data-from],[data-stagger]>*,[data-words],[data-scrollwords],[data-parallax],[data-drift],[data-tilt],[data-mask]').length;var cv=document.querySelectorAll('canvas');for(var v=0;v<cv.length&&v<24;v++){var cr=cv[v].getBoundingClientRect();if(cr.width>60&&cr.height>60)out.canvases.push({y:Math.round(cr.top+scrollY),w:Math.round(cr.width),h:Math.round(cr.height)});}
var pn=0;for(var p1=0;p1<all.length&&p1<6000;p1++){var pe=all[p1],pr=pe.getBoundingClientRect();if(pr.width>=innerWidth*0.4&&pr.width<innerWidth*0.97&&pr.height>=240&&pr.height<=1400){var ps=cs(pe),br=parseFloat(ps.borderTopLeftRadius)||0,bi=ps.backgroundImage&&ps.backgroundImage!=='none',bcol=ps.backgroundColor,dk=bcol&&bcol!=='rgba(0, 0, 0, 0)'&&lum(bcol)<0.35;if(br>=8&&(bi||dk))pn++;}}
out.panels=pn;var hh=document.querySelectorAll('h3'),h3s=[];for(var h4=0;h4<hh.length&&h4<200;h4++){var hr=hh[h4].getBoundingClientRect();if(hr.width>2&&hr.height>2)h3s.push(parseFloat(cs(hh[h4]).fontSize)||0);}h3s.sort(function(a,b){return a-b;});out.h3=h3s.length?h3s[Math.floor(h3s.length/2)]:0;
return out;})()`;

const SAMPLE = `(function(){var r=[],all=document.querySelectorAll('body *');for(var i=0;i<all.length&&r.length<400;i++){var e=all[i],b=e.getBoundingClientRect();if(b.bottom<0||b.top>innerHeight||b.width<4||b.height<4)continue;var s=getComputedStyle(e);r.push(s.transform+'|'+s.opacity+'|'+(s.translate||''));}
var cv=0,c=document.querySelectorAll('canvas');for(var k=0;k<c.length;k++){var cb=c[k].getBoundingClientRect();if(cb.bottom>0&&cb.top<innerHeight&&cb.width>60)cv++;}
return {sig:r,canvases:cv,running:document.getAnimations?document.getAnimations().length:0};})()`;

const HOVER_MARK = `(function(){var out=[],els=[].slice.call(document.querySelectorAll('button,a')).filter(function(e){var b=e.getBoundingClientRect();return b.width>50&&b.height>24&&b.top>=0&&b.top<innerHeight&&getComputedStyle(e).visibility!=='hidden';}).slice(0,4);
els.forEach(function(e,i){e.setAttribute('data-scan-hover',String(i));var s=getComputedStyle(e),b=e.getBoundingClientRect();out.push({i:i,x:b.left+b.width/2,y:b.top+b.height/2,bg:s.backgroundColor,color:s.color,tf:s.transform,sh:s.boxShadow,op:s.opacity,bd:s.borderColor});});return out;})()`;
const HOVER_READ = (i: number) => `(function(){var e=document.querySelector('[data-scan-hover="${i}"]');if(!e)return null;var s=getComputedStyle(e);return {bg:s.backgroundColor,color:s.color,tf:s.transform,sh:s.boxShadow,op:s.opacity,bd:s.borderColor};})()`;

/* A preloader is gone before a page has finished loading, so the scan (which looks after load) never saw one. This probe starts before the page's
   own code, looks every 80 ms for four seconds for a layer that covers the whole screen and sits on top of it, and records when it came and went.
   A layer that never goes away is a fixed background, not a preloader. Only its shape is kept: whether it shows text, a number or a bar, its colour
   and how long it stayed; never its words. */
export const PRELOAD_PROBE = `(function(){var t0=Date.now(),seen=null;function bgc(s){var c=s.backgroundColor;return c&&c!=='rgba(0, 0, 0, 0)'&&c!=='transparent'?c:'';}
function check(){var now=Date.now()-t0,found=null,W=innerWidth,H=innerHeight;if(document.body){var els=document.body.querySelectorAll('*');
for(var i=0;i<els.length&&i<2500;i++){var e=els[i],s=getComputedStyle(e);if(s.position!=='fixed'&&s.position!=='absolute')continue;var r=e.getBoundingClientRect();if(r.width<W*.9||r.height<H*.9||r.top>4||r.left>4)continue;
if(+s.opacity<.5||s.visibility==='hidden'||s.display==='none'||!bgc(s))continue;if(!(parseInt(s.zIndex,10)>=1))continue;var tx=(e.innerText||'').trim();
found={bg:bgc(s),text:tx.length>0,number:/\\d\\s*%|^\\s*\\d{1,3}\\s*$/m.test(tx),bar:!!e.querySelector('progress,[class*=bar],[class*=progress],[class*=line]')};break;}}
if(found){if(!seen)seen={from:now,shows:found};seen.to=now;}else if(seen&&seen.gone==null){seen.gone=now;}window.__cmsPreload=seen;
if(now<4000&&!(seen&&seen.gone!=null))setTimeout(check,80);}check();})();`;
type Preload = { from: number; to: number; gone?: number; shows: { bg: string; text: boolean; number: boolean; bar: boolean } } | null;

/** The preloader as a fact for the planner, or "" when none was seen (a covering layer that never left is not one). */
export function preloadFact(p: Preload): string {
  if (!p || p.gone == null || p.gone - p.from < 150) return "";
  const shows = [p.shows.text ? "a name or a word" : "", p.shows.number ? "a number counting" : "", p.shows.bar ? "a line or bar" : ""].filter(Boolean);
  return `PRELOADER observed: when the page opens, a full-screen layer (${hexOf(p.shows.bg)}${shows.length ? `, showing ${shows.join(" and ")}` : ""}) covers it for about ${((p.gone - p.from) / 1000).toFixed(1)} s, then goes away. Recreate it with the motion kit's preloader module (motion id "preloader")${p.shows.number ? ", the count style" : ""}.`;
}

const hexOf = (c: string) => { const m = c.match(/[0-9.]+/g); if (!m || m.length < 3) return c; const h = (n: string) => Math.round(+n).toString(16).padStart(2, "0"); return `#${h(m[0])}${h(m[1])}${h(m[2])}`; };

export function scanFacts(s: Scan, hovers: string[], motion: string[]): string {
  const L: string[] = [];
  const mono = s.families.filter((f) => /mono|code|courier|consolas/i.test(f.family) || (f.upper / f.count > 0.6 && f.count > 3));
  const fam = s.families.slice(0, 5).map((f) => `${f.family} ${f.size}/${f.weight}${f.tracking !== "normal" ? ` tracking ${f.tracking}` : ""}${f.upper / f.count > 0.6 ? " UPPERCASE" : ""} (${f.count} text elements)`).join("; ");
  L.push(`FONTS measured in a real browser (most used first): ${fam}.${s.h1 ? ` The main heading is ${s.h1.family} ${s.h1.size}, weight ${s.h1.weight}, tracking ${s.h1.tracking}.` : ""}${s.body ? ` Paragraph text is ${s.body.family} ${s.body.size}.` : ""}${mono.length ? ` A second, monospace or uppercase label style is used for ${mono.map((f) => `${f.family} ${f.size}${f.upper / f.count > 0.6 ? " uppercase" : ""}`).join(", ")} (small labels, buttons, tags): reproduce it.` : ""}`);
  if (s.blocks.length) {
    L.push(`SECTIONS measured in order, top to bottom (structure only; the page is ${s.height}px tall, ${s.sticky} sticky and ${s.fixed} fixed parts): ` + s.blocks.map((b, i) => `${i + 1}. at ${b.y}px, ${b.h}px tall, ${b.dark ? "DARK" : "light"} ground ${b.bg}, ${b.headings} heading(s), ${b.buttons} button(s)${b.images ? `, ${b.images} picture(s)` : ""}${b.svgs ? `, ${b.svgs} drawing(s)` : ""}${b.canvases ? `, ${b.canvases} canvas(es)` : ""}${b.videos ? `, ${b.videos} video(s)` : ""}${b.cols > 1 ? `, ${b.cols} columns` : ""}${b.sticky ? ", a sticky part" : ""}`).join("; ") + `. Light and dark rhythm: ${s.blocks.map((b) => (b.dark ? "dark" : "light")).join(" / ")}.`);
  } else L.push("SECTIONS: could not be measured (not observed).");
  if (s.canvases.length) L.push(`CANVASES: ${s.canvases.length} drawn surfaces (${s.canvases.slice(0, 6).map((c) => `${c.w}x${c.h} at ${c.y}px`).join(", ")}): script-drawn or WebGL art or product animation. Recreate the look with the kit's art module, not with a library.`);
  if (hovers.length) L.push(`HOVER measured: ${hovers.join("; ")}.`);
  if (motion.length) L.push(`MOTION at each scroll position (measured by sampling the page twice 0.7 s apart; extra frames were taken where something moves): ${motion.join("; ")}.`);
  L.push("Anything not listed above was not observed.");
  return L.join("\n");
}

const CANVAS_ALONE = String.raw`(function(){var cv=[].slice.call(document.querySelectorAll('canvas')),best=null,ba=0;cv.forEach(function(c){var r=c.getBoundingClientRect(),a=r.width*r.height;if(a>ba){ba=a;best=c}});if(!best||ba<innerWidth*innerHeight*.2)return null;
window.__cvY=scrollY;best.scrollIntoView({block:'start'});var gb='',up=best;while(up&&!gb){var bc=getComputedStyle(up).backgroundColor;var al=bc&&bc.indexOf('rgba')===0?parseFloat(bc.split(',')[3]):1;if(bc&&bc!=='transparent'&&al>0.5)gb=bc;up=up.parentElement}var st=document.createElement('style');st.id='__cv-alone';st.textContent='body *{visibility:hidden!important;transition:none!important}canvas{visibility:visible!important}'+(gb?'html,body{background:'+gb+'!important}':'');document.head.appendChild(st);
var r=best.getBoundingClientRect();return {x:Math.max(0,r.left),y:Math.max(0,r.top),w:Math.min(innerWidth,r.right)-Math.max(0,r.left),h:Math.min(innerHeight,r.bottom)-Math.max(0,r.top)}})()`;
const CANVAS_BACK = `(function(){var s=document.getElementById('__cv-alone');if(s)s.remove();scrollTo(0,window.__cvY||0)})()`;

/** What the page's largest canvas draws ("lines" or "dust"), from a screenshot of the canvas with everything else hidden. Null when there is no large canvas or nothing drawn. */
async function canvasLookOf(send: (m: string, p: Record<string, unknown>) => Promise<unknown>, evalv: <T>(e: string) => Promise<T | undefined>, wait: (ms: number) => Promise<void>): Promise<"lines" | "dust" | "glow" | "glow-follow" | null> {
  const y0 = (await evalv<number>("scrollY")) ?? 0; await evalv("scrollTo(0,0)"); await wait(1200);   // a page may only keep its canvas while it is on screen
  const box = await evalv<{ x: number; y: number; w: number; h: number } | null>(CANVAS_ALONE.replace("window.__cvY=scrollY", `window.__cvY=${Math.round(y0)}`));
  if (!box || box.w < 100 || box.h < 100) { await evalv(CANVAS_BACK); return null; }
  try {
    await wait(400);
    const s = (await send("Page.captureScreenshot", { format: "png", fromSurface: true, captureBeyondViewport: false })) as { data?: string };
    if (!s.data) return null;
    const { data, info } = await sharp(Buffer.from(s.data, "base64")).extract({ left: Math.round(box.x), top: Math.round(box.y), width: Math.floor(box.w), height: Math.floor(box.h) })
      .resize({ width: 720 }).greyscale().raw().toBuffer({ resolveWithObject: true });
    const look = canvasLook(data, info.width, info.height);
    if (look !== "glow") return look;
    // does the glow follow the mouse? Two pictures with the mouse still give the idle drift; then the mouse moves across, and a much larger change means it follows
    const grab = async () => { const sh = (await send("Page.captureScreenshot", { format: "png", fromSurface: true, captureBeyondViewport: false })) as { data?: string }; return sh.data ? sharp(Buffer.from(sh.data, "base64")).extract({ left: Math.round(box.x), top: Math.round(box.y), width: Math.floor(box.w), height: Math.floor(box.h) }).resize({ width: 160 }).greyscale().raw().toBuffer() : null; };
    const diff = (a: Buffer | null, b: Buffer | null) => { if (!a || !b || a.length !== b.length) return 0; let t = 0; for (let i = 0; i < a.length; i++) t += Math.abs(a[i] - b[i]); return t / a.length; };
    const move = (x: number, y: number) => send("Input.dispatchMouseEvent", { type: "mouseMoved", x: Math.round(x), y: Math.round(y) });
    await move(box.x + box.w * 0.2, box.y + box.h * 0.3); await wait(700); const a = await grab(); await wait(700); const b = await grab();
    for (let i = 1; i <= 6; i++) { await move(box.x + box.w * (0.2 + 0.1 * i), box.y + box.h * (0.3 + 0.07 * i)); await wait(60); }
    await wait(600); const c = await grab();
    return diff(b, c) > diff(a, b) * 2 + 1.5 ? "glow-follow" : "glow";
  } finally { await evalv(CANVAS_BACK); }
}

/** Opens a live public https page and returns pictures (top, down the page, extra frames where something moves, a phone view) plus measured facts. */
export async function scanReference(url: string, o: { allowLocal?: boolean; maxShots?: number; stops?: number } = {}): Promise<ScanResult> {
  try { const u = new URL(url); if (!o.allowLocal) { if (u.protocol !== "https:") return { available: true, shots: [], facts: "", error: "Only https pages can be opened." }; await assertPublicUrl(u, true); } }
  catch (e) { return { available: true, shots: [], facts: "", error: (e as Error).message }; }
  const dir = await mkdtemp(join(tmpdir(), "elanstercms-scan-")); await mkdir(join(dir, "p"), { recursive: true });
  const b = await openBrowser(join(dir, "p"), true);
  if (!b) { await rm(dir, { recursive: true, force: true }).catch(() => {}); return { available: false, shots: [], facts: "" }; }
  const shots: ScanShot[] = []; const cap = o.maxShots ?? 20; const hovers: string[] = []; const motion: string[] = []; const motionRows: MotionRow[] = [];
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  try {
    const { cdp, sessionId } = b;
    const evalv = async <T>(expression: string): Promise<T | undefined> => ((await cdp.send("Runtime.evaluate", { expression, returnByValue: true }, sessionId)) as { result?: { value?: T } }).result?.value;
    const open = async (w: number, h: number) => {
      await cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 }, sessionId);
      const loaded = new Promise<void>((r) => { const off = cdp.on("Page.loadEventFired", () => { off(); r(); }); setTimeout(() => { off(); r(); }, 20_000); });
      await cdp.send("Page.navigate", { url }, sessionId); await loaded; await fontsReady((m, p, s) => cdp.send(m, p, s), sessionId); await wait(2500);
    };
    const shot = async (label: string, force = false) => { if (shots.length >= cap && !force) return; const s = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 70, fromSurface: true, captureBeyondViewport: false }, sessionId) as { data?: string }; if (s.data) shots.push({ type: "image/jpeg", b64: s.data, label }); };
    // the preloader probe runs before the page's own code, from the first moment the page exists (it is gone by the time the page has loaded)
    const heroInj = await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: HERO_TRACK }, sessionId).catch(() => null) as { identifier?: string } | null;
    const probe = await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: PRELOAD_PROBE }, sessionId).catch(() => null) as { identifier?: string } | null;
    await open(1440, 900);
    // a security check or a marketplace launcher is not the design: give it a few seconds to move on by itself, then report it instead of measuring it
    if (await evalv<boolean>(BOT_WALL_PROBE)) { await wait(6000); if (await evalv<boolean>(BOT_WALL_PROBE)) return { available: true, shots: [], facts: "", blocked: true, error: WALL_NOTE }; }
    const preload =preloadFact((await evalv<Preload>("window.__cmsPreload || null")) ?? null);
    if (probe?.identifier) await cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: probe.identifier }, sessionId).catch(() => undefined);
    if (heroInj?.identifier) await cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: heroInj.identifier }, sessionId).catch(() => undefined);
    const heroLines = heroTimelineLines(heroMoves(await evalv<HeroTrack>("window.__heroTrack || null").catch(() => undefined)));
    const scan = await evalv<Scan>(SCAN);
    // components are probed at the top too: some are only there before they play (a picture's block grid is removed once it has been revealed by the scroll below)
    const compTop = await evalv<SeenComponent[]>(COMPONENT_PROBE).catch(() => undefined);
    await evalv(entranceScript("snap")).catch(() => undefined);   // below-the-fold elements still in their hidden start state: where each will come from
    await evalv(motionScript("load")).catch(() => undefined);   // what is moving right after load (entrances): kept in the page for the final read
    // hover: what a button or link does under the pointer
    const marks = (await evalv<{ i: number; x: number; y: number; bg: string; color: string; tf: string; sh: string; op: string; bd: string }[]>(HOVER_MARK)) ?? [];
    for (const m of marks) {
      await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: m.x, y: m.y }, sessionId); await wait(450);
      const a = await evalv<{ bg: string; color: string; tf: string; sh: string; op: string; bd: string }>(HOVER_READ(m.i));
      if (a) { const ch: string[] = []; if (a.bg !== m.bg) ch.push(`background ${hexOf(m.bg)} to ${hexOf(a.bg)}`); if (a.color !== m.color) ch.push(`text ${hexOf(m.color)} to ${hexOf(a.color)}`); if (a.tf !== m.tf) ch.push("it moves or scales"); if (a.sh !== m.sh) ch.push("its shadow changes"); if (a.op !== m.op) ch.push(`opacity ${m.op} to ${a.op}`); if (a.bd !== m.bd) ch.push("its border changes"); hovers.push(`control ${m.i + 1}: ${ch.length ? ch.join(", ") : "no change"}`); }
    }
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 5, y: 5 }, sessionId);
    const height = scan?.height ?? 900; const stops = Math.min(o.stops ?? 14, Math.max(1, Math.ceil((height - 900) / 820)));   // frames overlap a little, so no strip of the page is ever skipped (a 10 000px page used to lose a third of its sections)
    await shot("desktop, top of the page");
    let extras = Math.max(0, cap - (stops + 2));   // frames beyond one per stop, the top and the phone view: spent only where something really moves
    for (let i = 0; i <= stops; i++) {
      const y = i === 0 ? 0 : Math.round(((height - 900) * i) / stops);
      // the two motion samples are taken right after the scroll, while the entrances it set off are still playing (sampled after the screenshot, a 650 ms
      // entrance had always finished, so only endless loops counted as "moving" on the reference and on the build alike)
      type Sample = { sig: string[]; canvases: number; running: number };
      let s1: Sample | undefined, s2: Sample | undefined;
      if (i > 0) {
        await evalv(`window.scrollTo(0, ${y})`); await wait(150); s1 = await evalv<Sample>(SAMPLE); await wait(70); await evalv(entranceScript("mid")).catch(() => undefined);
        await wait(480); s2 = await evalv<Sample>(SAMPLE); await evalv(motionScript("scroll")).catch(() => undefined); await wait(300);
        await shot(`desktop, scrolled to ${Math.round((y / Math.max(1, height - 900)) * 100)}% of the page`);
      } else { s1 = await evalv<Sample>(SAMPLE); await evalv(motionScript("scroll")).catch(() => undefined); await wait(700); s2 = await evalv<Sample>(SAMPLE); }
      if (s1 && s2) {
        const moving = s1.sig.reduce((n, v, k) => n + (s2.sig[k] !== undefined && s2.sig[k] !== v ? 1 : 0), 0);
        motionRows.push({ pct: Math.round((y / Math.max(1, height - 900)) * 100), moving, canvases: s2.canvases, running: s2.running });
        const note = `${Math.round((y / Math.max(1, height - 900)) * 100)}%: ${moving} elements moving, ${s2.canvases} canvas(es) in view, ${s2.running} animations running`;
        if (moving >= 3 && extras >= 2) {
          extras -= 2; motion.push(note + " (extra frames taken)");
          await shot(`desktop, the same view 0.7 s later (something moves here)`, true); await wait(800); await shot(`desktop, the same view 1.5 s later (something moves here)`, true);
        } else motion.push(note);
      }
    }
    const captured = await evalv<CapturedMotion | null>(motionScript("final")).catch(() => null);
    if (captured) { captured.hovers = hovers; const en = await evalv<NonNullable<CapturedMotion["entrances"]>>(entranceScript("read")).catch(() => undefined); if (en?.length) captured.entrances = en; }
    const compEnd = await evalv<SeenComponent[]>(COMPONENT_PROBE).catch(() => undefined); const compSeen = [...(compEnd ?? []), ...(compTop ?? []).filter((c) => !(compEnd ?? []).some((e) => e.id === c.id))];
    // a large canvas read as particles may really draw thin flowing lines: a WebGL canvas cannot be read back, so look at a picture of the canvas alone
    const dustAt = compSeen.findIndex((c) => c.id === "dust");
    if (dustAt >= 0) {
      const look = await canvasLookOf((m, p) => cdp.send(m, p, sessionId), evalv, wait).catch(() => null);
      if (look === "lines") compSeen[dustAt] = { id: "lines", why: "a large canvas that draws thin flowing lines behind the content" };
      if (look === "glow" || look === "glow-follow") compSeen[dustAt] = { id: "glow", why: `a large canvas with a soft field of glowing colour that drifts on its own${look === "glow-follow" ? " and leans toward the mouse" : ""}`, ...(look === "glow-follow" ? { mode: "follow" } : {}) };
    }
    const compLines = componentLines(compSeen);
    const frameSeen = await evalv<Frame>(FRAME_PROBE).catch(() => undefined); const frameText = frameLines(frameSeen);
    const footSeen = await evalv<Footer | null>(FOOTER_PROBE).catch(() => null); const footText = footerLines(footSeen);   // the closing band, for the shared _footer.html
    // the card look (radius, border, shadow, padding, ground) and what a card does under the pointer, for the components agent
    const vectorText = vectorLines(await evalv<VectorStyle | null>(VECTOR_PROBE).catch(() => null));   // icons and drawings: their style, inspected only
    let cardText: string[] = [];
    try { const cp = await evalv<CardProbe | null>(CARD_PROBE); if (cp) { await wait(300); await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: cp.x, y: cp.y }, sessionId); await wait(600); const after = await evalv<Parameters<typeof cardHover>[1]>(CARD_READ).catch(() => null); await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 5, y: 5 }, sessionId); cardText = cardLines({ ...cp, hover: cardHover(cp.before, after) }); } } catch { /* cards could not be measured */ }
    const spacing = await evalv<Spacing>(SPACING_PROBE).catch(() => undefined);   // empty bands and empty grid columns at desktop width, to judge the build against
    await open(390, 844); await shot("phone, top of the page", true);
    return { available: true, shots, preloader: !!preload, facts: scan ? [scanFacts(scan, hovers, motion), preload, heroLines.join("\n"), compLines.join("\n"), frameText.join("\n"), cardText.join("\n"), vectorText.join("\n"), footText.join("\n")].filter(Boolean).join("\n") : "", ...(heroLines.length ? { heroTimeline: heroLines } : {}), ...(compSeen?.length ? { components: compSeen } : {}), scan, motionRows, ...(captured ? { motionCapture: captured } : {}), ...(spacing ? { spacing } : {}) };
  } catch (e) { return { available: true, shots, facts: "", error: (e as Error).message }; }
  finally { await b.close(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

/** Which of the reference's pictures to show a call that can only take a few: the top of the page, one from the middle, the last, and the phone view; the repeated frames of one moving view are left out. */
export function pickReferenceShots<T>(shots: T[], labels: string[], n: number): T[] {
  const idx = labels.map((_, i) => i); const desktop = idx.filter((i) => !/later|phone/.test(labels[i] ?? ""));
  const pick = [...new Set([desktop[0], desktop[Math.floor(desktop.length / 2)], desktop[desktop.length - 1]])].filter((i): i is number => i !== undefined);
  const phone = idx.find((i) => /phone/.test(labels[i] ?? ""));
  if (phone !== undefined) pick.push(phone);
  return pick.slice(0, n).map((i) => shots[i]).filter((x) => x !== undefined);
}
