/* MEASURED REBUILD, step 1: capture. The reference is opened in a real browser at desktop width, scrolled through (so lazy parts and entrance animations reach
   their end state), and a probe walks the visible page and records a SIMPLIFIED tree: only the elements that matter for the look (text, pictures, links, buttons,
   anything with its own ground, border, corners or shadow, and layout containers), each with its box and the computed styles that build the layout. Builder
   wrappers that add nothing (one child, same box, no look of their own) are collapsed, so a Framer page of 2,000 nested divs becomes a few hundred nodes.
   The reference's words are recorded only so the rebuild can be checked against it and so the writer knows each slot's job and length; they are never shipped.
   Pictures are recorded by size only, never downloaded. */
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fontsReady, openBrowser } from "../rendercheck";
import { PLATFORM_PROBE, type PlatformInfo } from "./platform";

/** One captured node. r = [left, top, width, height] in page pixels. s = computed styles that differ from the defaults (camelCase). */
export type MNode = {
  tag: string; kind: "section" | "box" | "text" | "img" | "svg" | "video" | "link" | "button" | "input" | "hr";
  r: [number, number, number, number]; s: Record<string, string>; c?: MNode[];
  /** text leaf: its runs (a two-tone heading has two runs with different fonts or colours) */ runs?: Array<{ t: string; s: Record<string, string> }>;
  href?: string; alt?: string; ratio?: number; svgBox?: string; level?: number;
  /** an icon or drawing: its own SVG markup with the colours it is drawn in (copied: icons and vectors are kept, photos are not) */ svg?: string;
  /** a picture's address, read only to fetch .svg drawings; photos are never downloaded */ src?: string;
  /** a form field: its type, name and hint text */ field?: { type: string; name: string; ph: string; required: boolean; rows?: number; options?: number };
  /** the element's id in the measured page (data-mid), and the ids of wrappers collapsed into it */ mid?: number; mids?: number[];
  /** its measured entrance or loop (motion tracker) */ m?: Motion; /** what changes when the pointer is over it (hover test) */ hover?: HoverFx[];
};
/** A measured motion. o/x/y/sc/rot/blur = the START state (opacity, offset from the end place in px, scale, turn in degrees, blur in px); the end state is the element's
    own captured style. delay and dur in ms from the moment it entered the screen. loop = it never settled (a ticker or a scroll-linked part); speed = px per second
    sideways for a loop. onLoad = it was on the first screen. */
export type Motion = { o: number; x: number; y: number; sc: number; rot: number; blur: number; delay: number; dur: number; ease: string; loop?: boolean; speed?: number; /** degrees per second for a turning loop */ spin?: number; onLoad?: boolean };
/** One change seen under the pointer: on the hovered element itself (self) or on a part inside it (mid). */
export type HoverFx = { mid: number; self: boolean; prop: "transform" | "opacity" | "backgroundColor" | "color" | "boxShadow" | "filter" | "borderColor"; from: string; to: string; dur: number; ease: string };
export type Capture = { /** widths where the page's own CSS changes layout (from its @media rules) */ bps?: number[]; platform?: PlatformInfo; /** motion that follows the scroll, by data-mid */ scroll?: Record<string, ScrollFx>; url: string; width: number; height: number; pageHeight: number; fonts: string[]; bg: string; root: MNode[] };

/** Runs before the page's own code (ES5, never throws). Every element is given an id (data-mid) the first frame it is on screen, then its own opacity, transform
    and blur are sampled every frame for 3 s (6 s on the first screen, where a loader may delay the opening): the start state, the delay, the duration and the
    easing of each entrance come from these samples, exactly as the page plays them, whatever code drives them. */
export const MOTION_TRACK = String.raw`(function(){try{var T=window.__mt={},t0=performance.now(),id=0;
function sty(e){var s=getComputedStyle(e),tr=s.transform,x=0,y=0,sc=1,rot=0,b=0,m;if(tr&&tr!=='none'){if((m=tr.match(/matrix\(([^)]+)\)/))){var p=m[1].split(',').map(parseFloat);sc=Math.sqrt(p[0]*p[0]+p[1]*p[1]);rot=Math.atan2(p[1],p[0])*180/Math.PI;x=p[4];y=p[5]}else if((m=tr.match(/matrix3d\(([^)]+)\)/))){var q=m[1].split(',').map(parseFloat);sc=Math.sqrt(q[0]*q[0]+q[1]*q[1]);x=q[12];y=q[13]}}var bm=(s.filter||'').match(/blur\(([\d.]+)px\)/);if(bm)b=+bm[1];return [+s.opacity,x,y,sc,rot,b]}
function tick(){var now=performance.now()-t0;try{if(document.body){var all=document.body.getElementsByTagName('*');for(var i=0;i<all.length;i++){var e=all[i];if(e.__mid)continue;var r=e.getBoundingClientRect();if(r.width<6||r.height<6||r.bottom<0||r.top>innerHeight)continue;e.__mid=++id;e.setAttribute('data-mid',id);T[id]={enter:now,win:now<1500?10000:3000,s:[[0].concat(sty(e))],el:e}}}
for(var k in T){var t=T[k];if(t.done)continue;var dt=now-t.enter;if(dt>t.win){t.done=1;t.el=null;continue}var v=sty(t.el),l=t.s[t.s.length-1],ch=false;for(var j=0;j<6;j++)if(Math.abs(v[j]-l[j+1])>0.002)ch=true;if(ch&&t.s.length<400)t.s.push([Math.round(dt)].concat(v))}}catch(x){}
if(now<180000)requestAnimationFrame(tick)}requestAnimationFrame(tick)}catch(x){}})()`;

/** in-page (ES5, never throws): hides a full-screen loader layer that sits over the page after load (a builder's preloader) */
export const HIDE_LOADER = String.raw`(function(){try{var n=0,all=document.querySelectorAll('body *');for(var i=0;i<all.length;i++){var e=all[i],s=getComputedStyle(e);if(s.position!=='fixed')continue;var r=e.getBoundingClientRect();if(r.width>=innerWidth*0.9&&r.height>=innerHeight*0.9&&+s.zIndex>=100){e.style.setProperty('display','none','important');n++}}return n}catch(x){return -1}})()`;

/** in-page (ES5, never throws): the simplified tree (see the header). */
export const CAPTURE_PROBE = String.raw`(function(){try{
var SY=scrollY,VW=document.documentElement.clientWidth;
var KEEP=['display','flexDirection','flexWrap','justifyContent','alignItems','alignSelf','alignContent','rowGap','columnGap','gridTemplateColumns','gridTemplateRows','gridColumnStart','gridColumnEnd','gridRowStart','gridRowEnd','paddingTop','paddingRight','paddingBottom','paddingLeft','flexGrow','flexShrink','flexBasis','position','top','right','bottom','left','zIndex','overflow','backgroundColor','backgroundImage','borderTopLeftRadius','borderTopRightRadius','borderBottomLeftRadius','borderBottomRightRadius','borderTopWidth','borderTopStyle','borderTopColor','borderBottomWidth','borderBottomStyle','borderBottomColor','borderLeftWidth','borderLeftStyle','borderLeftColor','borderRightWidth','borderRightStyle','borderRightColor','boxShadow','opacity','fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing','textTransform','textAlign','color','textDecorationLine','objectFit','objectPosition','whiteSpace','backdropFilter','mixBlendMode','maxWidth','minHeight'];
var DEF={display:'block',flexDirection:'row',flexWrap:'nowrap',justifyContent:'normal',alignItems:'normal',alignSelf:'auto',alignContent:'normal',rowGap:'normal',columnGap:'normal',gridTemplateColumns:'none',gridTemplateRows:'none',gridColumnStart:'auto',gridColumnEnd:'auto',gridRowStart:'auto',gridRowEnd:'auto',paddingTop:'0px',paddingRight:'0px',paddingBottom:'0px',paddingLeft:'0px',flexGrow:'0',flexShrink:'1',flexBasis:'auto',position:'static',top:'auto',right:'auto',bottom:'auto',left:'auto',zIndex:'auto',overflow:'visible',backgroundColor:'rgba(0, 0, 0, 0)',backgroundImage:'none',borderTopLeftRadius:'0px',borderTopRightRadius:'0px',borderBottomLeftRadius:'0px',borderBottomRightRadius:'0px',borderTopWidth:'0px',borderTopStyle:'none',borderBottomWidth:'0px',borderBottomStyle:'none',borderLeftWidth:'0px',borderLeftStyle:'none',borderRightWidth:'0px',borderRightStyle:'none',boxShadow:'none',opacity:'1',fontStyle:'normal',letterSpacing:'normal',textTransform:'none',textDecorationLine:'none',objectFit:'fill',objectPosition:'50% 50%',whiteSpace:'normal',backdropFilter:'none',mixBlendMode:'normal',maxWidth:'none',minHeight:'0px'};
var INLINE={SPAN:1,EM:1,STRONG:1,B:1,I:1,BR:1,SMALL:1,SUP:1,SUB:1,U:1,MARK:1};
var fonts={};
function st(e){var s=getComputedStyle(e),o={};for(var i=0;i<KEEP.length;i++){var k=KEEP[i],v=s[k];if(v===undefined||v===''||DEF[k]===v)continue;if(/^border(Top|Bottom|Left|Right)Color$/.test(k)&&o[k.replace('Color','Width')]===undefined)continue;o[k]=String(v)}
 if(o.backgroundImage&&/url\(/.test(o.backgroundImage))o.backgroundImage='url';
 var f=(s.fontFamily||'').split(',')[0].replace(/["']/g,'').trim();if(f)fonts[f]=1;return o}
function box(e){var r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top+SY),Math.round(r.width),Math.round(r.height)]}
function vis(e){var s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden')return false;var r=e.getBoundingClientRect();return r.width>=1&&r.height>=1}
function look(s){return (s.backgroundColor&&s.backgroundColor!=='rgba(0, 0, 0, 0)')||(s.backgroundImage&&s.backgroundImage!=='none')||(s.borderTopWidth&&s.borderTopStyle&&s.borderTopStyle!=='none')||(s.borderBottomWidth&&s.borderBottomStyle&&s.borderBottomStyle!=='none')||(s.boxShadow&&s.boxShadow!=='none')||(s.borderTopLeftRadius&&parseFloat(s.borderTopLeftRadius)>0&&(s.overflow==='hidden'||s.overflow==='clip'))}
function ownText(e){for(var c=e.firstChild;c;c=c.nextSibling)if(c.nodeType===3&&c.nodeValue.replace(/\s+/g,''))return true;return false}
function onlyInline(e){var any=false;for(var c=e.firstElementChild;c;c=c.nextElementSibling){if(!INLINE[c.tagName])return false;if(!onlyInline(c))return false}return true}
function runs(e,base){var out=[];function walk(n,inh){for(var c=n.firstChild;c;c=c.nextSibling){if(c.nodeType===3){var t=c.nodeValue.replace(/\s+/g,' ');if(t.trim()||(/\s/.test(t)&&out.length))out.push({t:t,s:inh})}else if(c.nodeType===1){if(c.tagName==='BR'){out.push({t:'\n',s:inh});continue}if(!vis(c))continue;var s=getComputedStyle(c),d={};if(s.opacity==='0'||s.visibility==='hidden')continue;var ks=['fontFamily','fontStyle','fontWeight','color','fontSize','letterSpacing','textTransform','textDecorationLine'];for(var i=0;i<ks.length;i++){var k=ks[i];if(s[k]!==getComputedStyle(e)[k])d[k]=String(s[k])}walk(c,d)}}}walk(e,{});
 var m=[];for(var i=0;i<out.length;i++){var p=m[m.length-1];if(p&&JSON.stringify(p.s)===JSON.stringify(out[i].s))p.t+=out[i].t;else m.push({t:out[i].t,s:out[i].s})}
 for(var j=0;j<m.length;j++)m[j].t=m[j].t.replace(/ +/g,' ');if(m.length){m[0].t=m[0].t.replace(/^ /,'');m[m.length-1].t=m[m.length-1].t.replace(/ $/,'')}return m}
function kindOf(e){var t=e.tagName;if(t==='IMG'||t==='PICTURE')return 'img';if(t==='svg'||t==='SVG')return 'svg';if(t==='VIDEO'||t==='CANVAS'||t==='IFRAME')return 'video';if(t==='INPUT'||t==='TEXTAREA'||t==='SELECT')return 'input';if(t==='HR')return 'hr';if(t==='BUTTON')return 'button';if(t==='A')return 'link';return 'box'}
function mo(id){var t=window.__mt&&window.__mt[id];if(!t||t.s.length<2)return null;var S=t.s,a=S[0],z=S[S.length-1];
 var d=[a[1]-z[1],a[2]-z[2],a[3]-z[3],a[4]-z[4],a[5]-z[5],a[6]-z[6]];
 if(!(Math.abs(d[0])>0.05||Math.abs(d[1])>2||Math.abs(d[2])>2||Math.abs(d[3])>0.02||Math.abs(d[4])>1||Math.abs(d[5])>0.5))return null;
 var first=S[1][0],last=z[0],loop=last>t.win-300;
 var w=[Math.abs(d[0]),Math.abs(d[1])/40,Math.abs(d[2])/40,Math.abs(d[3])/0.1,Math.abs(d[4])/10,Math.abs(d[5])/8],k=0;for(var i=1;i<6;i++)if(w[i]>w[k])k=i;
 var half=first+(last-first)/2,p=1;for(var j=1;j<S.length;j++)if(S[j][0]>=half){p=d[k]?(a[k+1]-S[j][k+1])/d[k]:1;break}
 var ease=p>0.8?'cubic-bezier(0.16, 1, 0.3, 1)':p>0.62?'cubic-bezier(0.22, 1, 0.36, 1)':p>0.42?'ease-in-out':'ease-in';
 var o={o:+a[1].toFixed(3),x:Math.round(d[1]),y:Math.round(d[2]),sc:+a[4].toFixed(3),rot:Math.round(d[4]),blur:+a[6].toFixed(1),delay:Math.max(0,first-16),dur:Math.max(100,last-first+16),ease:ease};
 if(loop){o.loop=true;var span=(z[0]-S[1][0])||1;o.speed=Math.round((z[2]-S[1][2])/span*1000);o.spin=Math.round((z[5]-S[1][5])/span*1000)}
 if(t.enter<1500)o.onLoad=true;return o}
function svgText(e){try{var c=e.cloneNode(true),a=[e].concat([].slice.call(e.getElementsByTagName('*'))),b=[c].concat([].slice.call(c.getElementsByTagName('*')));
 for(var i=0;i<a.length&&i<900;i++){var s=getComputedStyle(a[i]);if(/^(path|circle|rect|ellipse|line|polyline|polygon|text|tspan|use|g|svg)$/i.test(a[i].tagName)){b[i].setAttribute('fill',s.fill);b[i].setAttribute('stroke',s.stroke);if(s.stroke!=='none')b[i].setAttribute('stroke-width',s.strokeWidth);if(s.opacity!=='1')b[i].setAttribute('opacity',s.opacity)}b[i].removeAttribute('class');b[i].removeAttribute('style')}
 // an icon drawn with <use href="#id"> points at a shape kept elsewhere on the page (Framer keeps them in one hidden sprite): copy that shape in, with its colours, so the icon stands alone
 var us=c.getElementsByTagName('use'),df=null,got={};for(var u=0;u<us.length&&u<40;u++){var hr=(us[u].getAttribute('href')||us[u].getAttribute('xlink:href')||'');if(hr.charAt(0)!=='#'||got[hr])continue;got[hr]=1;var src=document.getElementById(hr.slice(1));if(!src)continue;var cp=src.cloneNode(true),sa=[src].concat([].slice.call(src.getElementsByTagName('*'))),sb=[cp].concat([].slice.call(cp.getElementsByTagName('*')));for(var j=0;j<sa.length&&j<400;j++){var ss=getComputedStyle(sa[j]);if(/^(path|circle|rect|ellipse|line|polyline|polygon|g)$/i.test(sa[j].tagName)){if(ss.fill&&ss.fill!=='rgb(0, 0, 0)')sb[j].setAttribute('fill',ss.fill);if(ss.stroke&&ss.stroke!=='none'){sb[j].setAttribute('stroke',ss.stroke);sb[j].setAttribute('stroke-width',ss.strokeWidth)}}sb[j].removeAttribute('class');sb[j].removeAttribute('style')}if(!df){df=document.createElementNS('http://www.w3.org/2000/svg','defs');c.insertBefore(df,c.firstChild)}df.appendChild(cp)}
 var r=e.getBoundingClientRect();c.removeAttribute('width');c.removeAttribute('height');if(!c.getAttribute('viewBox'))c.setAttribute('viewBox','0 0 '+Math.round(r.width)+' '+Math.round(r.height));var t=c.outerHTML;return t.length<60000?t:''}catch(x){return ''}}
function node(e,depth){var t=e.tagName;if(depth>40||/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|LINK|META|HEAD)$/.test(t))return null;
 // builders wrap parts in display:contents elements that have no box of their own: look through them
 if(getComputedStyle(e).display==='contents'){var ck=[];for(var cc=e.firstElementChild;cc;cc=cc.nextElementSibling){var cx=node(cc,depth+1);if(cx){if(cx.collapse)ck=ck.concat(cx.c);else ck.push(cx)}}return ck.length?{collapse:true,c:ck}:null}
 if(!vis(e))return null;
 var k=kindOf(e),s=st(e),r=box(e),n={tag:t.toLowerCase(),kind:k,r:r,s:s};var mid=+(e.getAttribute('data-mid')||0);if(mid){n.mid=mid;var mm=mo(mid);if(mm)n.m=mm}
 if(k==='img'){var im=t==='PICTURE'?e.querySelector('img'):e;n.alt=(im&&im.getAttribute('alt'))||'';if(im&&(im.currentSrc||im.src))n.src=im.currentSrc||im.src;n.ratio=im&&im.naturalWidth?+(im.naturalWidth/im.naturalHeight).toFixed(3):(r[3]?+(r[2]/r[3]).toFixed(3):1);if(im&&im!==e){var si=getComputedStyle(im);n.s.objectFit=si.objectFit}return n}
 if(k==='svg'){n.svgBox=e.getAttribute('viewBox')||'';var sv=svgText(e);if(sv)n.svg=sv;return n}
 if(k==='input'){n.field={type:t==='TEXTAREA'?'textarea':t==='SELECT'?'select':(e.getAttribute('type')||'text'),name:e.getAttribute('name')||'',ph:e.getAttribute('placeholder')||'',required:!!e.required,rows:t==='TEXTAREA'?(+e.getAttribute('rows')||4):undefined,options:t==='SELECT'?e.options.length:undefined}}
 if(k==='video'||k==='input'||k==='hr')return n;
 if(/^H[1-6]$/.test(t))n.level=+t[1];
 if(k==='link'||k==='button'){var h=e.getAttribute('href');if(h)n.href=h}
 if((ownText(e)||e.firstElementChild)&&onlyInline(e)&&(e.innerText||'').trim()){n.kind=k==='box'?'text':k;n.runs=runs(e,s);return n}
 var kids=[];for(var c=e.firstElementChild;c;c=c.nextElementSibling){var x=node(c,depth+1);if(x){if(x.collapse)kids=kids.concat(x.c);else kids.push(x)}}
 if(ownText(e)){var tr={tag:'span',kind:'text',r:r,s:{},runs:runs(e,s)};kids.unshift(tr)}
 n.c=kids;
 // a wrapper that adds nothing: no look, no layout of its own, one child with the same box
 if(k==='box'&&!look(s)&&kids.length===1&&!n.level){var ch=kids[0],d=Math.abs(ch.r[0]-r[0])+Math.abs(ch.r[1]-r[1])+Math.abs(ch.r[2]-r[2])+Math.abs(ch.r[3]-r[3]);if(d<=3&&s.position!=='absolute'&&s.position!=='fixed'&&s.position!=='sticky'){
   // keep the outer box's placement in its parent on the child (grid area, flex grow, self alignment)
   if(n.mid){ch.mids=(ch.mids||[]).concat([n.mid]).concat(n.mids||[]);if(n.m&&!ch.m)ch.m=n.m}
   var carry=['gridColumnStart','gridColumnEnd','gridRowStart','gridRowEnd','flexGrow','flexShrink','flexBasis','alignSelf'];for(var i=0;i<carry.length;i++)if(s[carry[i]]!==undefined&&ch.s[carry[i]]===undefined)ch.s[carry[i]]=s[carry[i]];return ch}}
 if(k==='box'&&!look(s)&&kids.length===0)return null;
 return n}
var top=[];var body=document.body;var main=body;
for(var c=main.firstElementChild;c;c=c.nextElementSibling){var x=node(c,0);if(x){if(x.collapse)top=top.concat(x.c);else top.push(x)}}
var bg=getComputedStyle(body).backgroundColor;if(bg==='rgba(0, 0, 0, 0)')bg=getComputedStyle(document.documentElement).backgroundColor;
var bps={};try{for(var si=0;si<document.styleSheets.length;si++){var rl;try{rl=document.styleSheets[si].cssRules}catch(x){continue}for(var ri=0;ri<rl.length&&ri<5000;ri++){var cr=rl[ri];if(cr.media&&cr.conditionText!==undefined){var mt=cr.conditionText,mm2,re=/(max|min)-width:s*([d.]+)px/g;while((mm2=re.exec(mt))){var v=+mm2[2];if(mm2[1]==='min')v=v-1;v=Math.round(v);if(v>=300&&v<=1600)bps[v]=(bps[v]||0)+1}}}}}catch(x){}
return {bps:Object.keys(bps).map(Number).sort(function(a,b){return a-b}),width:VW,height:innerHeight,pageHeight:document.documentElement.scrollHeight,fonts:Object.keys(fonts),bg:bg,root:top}
}catch(x){return {error:String(x&&x.message||x)}}})()`;

/** Opens the reference, lets it settle (loader, entrance animations, lazy parts) and captures its simplified tree at the given width. */
export async function captureReference(url: string, o: { width?: number; height?: number; allowLocal?: boolean; hover?: boolean } = {}): Promise<Capture & { error?: string }> {
  const W = o.width ?? 1440, H = o.height ?? 900;
  const dir = await mkdtemp(join(tmpdir(), "elanstercms-measure-")); await mkdir(join(dir, "p"), { recursive: true });
  const b = await openBrowser(join(dir, "p"), true);
  if (!b) { await rm(dir, { recursive: true, force: true }).catch(() => {}); throw new Error("No browser is installed on this server."); }
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  try {
    const { cdp, sessionId } = b;
    const evalv = async <T>(expression: string): Promise<T | undefined> => ((await cdp.send("Runtime.evaluate", { expression, returnByValue: true }, sessionId)) as { result?: { value?: T } }).result?.value;
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: W < 700 }, sessionId);
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: MOTION_TRACK }, sessionId).catch(() => null);
    const loaded = new Promise<void>((r) => { const off = cdp.on("Page.loadEventFired", () => { off(); r(); }); setTimeout(() => { off(); r(); }, 25_000); });
    await cdp.send("Page.navigate", { url }, sessionId); await loaded; await fontsReady((m, p, s) => cdp.send(m, p, s), sessionId); await wait(3500);
    // scroll down in screen steps so lazy pictures load and every entrance animation runs to its end, then back to the top
    const total = (await evalv<number>("document.documentElement.scrollHeight")) ?? H;
    // slow enough that each entrance plays out while it is measured (they are timed from the frame they come on screen)
    for (let y = 0; y < total; y += Math.round(H * 0.6)) { await evalv(`scrollTo(0,${y})`); await wait(700); }
    await evalv(`scrollTo(0,document.documentElement.scrollHeight)`); await wait(1200);
    await evalv("scrollTo(0,0)"); await wait(1500);
    await evalv(HIDE_LOADER);
    const cap = await evalv<Capture & { error?: string }>(CAPTURE_PROBE);
    if (!cap) throw new Error("The page could not be measured.");
    cap.platform = await evalv<PlatformInfo>(PLATFORM_PROBE);
    await fetchSvgPictures(cap, async (expr) => ((await cdp.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }, sessionId)) as { result?: { value?: unknown } }).result?.value);
    cap.scroll = await scrollLinked(evalv, wait, H);
    if (!cap.error && o.hover !== false) await hoverTest(cap, evalv, (x, y) => cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y }, sessionId).then(() => undefined), wait);
    return { ...cap, url };
  } finally { await b.close(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

/** in-page (ES5): the hover-relevant styles of an element and the parts inside it, by data-mid */
const HOVER_SNAP = (mid: number) => String.raw`(function(){var e=document.querySelector('[data-mid="${mid}"]');if(!e)return null;var out={},list=[e].concat([].slice.call(e.querySelectorAll('[data-mid]'),0,40));
for(var i=0;i<list.length;i++){var x=list[i],s=getComputedStyle(x);out[x.getAttribute('data-mid')]={transform:s.transform,opacity:s.opacity,backgroundColor:s.backgroundColor,color:s.color,boxShadow:s.boxShadow,filter:s.filter,borderColor:s.borderTopColor,dur:s.transitionDuration,ease:s.transitionTimingFunction}}return out})()`;

/** The hover test: the pointer is moved over one sample of each kind of link, button and card (up to 18), and every style that changes on it or on the parts
    inside it is recorded with its transition time. These become :hover rules in the rebuild. */
async function hoverTest(cap: Capture, evalv: <T>(e: string) => Promise<T | undefined>, move: (x: number, y: number) => Promise<void>, wait: (ms: number) => Promise<void>) {
  const cands: MNode[] = []; const seen = new Set<string>();
  const walk = (ns: MNode[]) => { for (const n of ns) { const pointer = n.kind === "link" || n.kind === "button" || (n.s.backgroundColor || n.s.boxShadow || n.s.borderTopLeftRadius) && n.r[2] >= 60 && n.r[2] < cap.width * 0.9;
    if (pointer && n.mid && n.r[3] >= 16) { const sig = `${n.kind}|${Math.round(n.r[2] / 20)}|${Math.round(n.r[3] / 20)}|${n.s.backgroundColor ?? ""}|${n.c?.length ?? 0}`; if (!seen.has(sig)) { seen.add(sig); cands.push(n); } }
    if (n.c) walk(n.c); } };
  walk(cap.root);
  type Snap = Record<string, Record<string, string>>;
  for (const n of cands.slice(0, 18)) {
    const at = await evalv<[number, number] | null>(`(function(){var e=document.querySelector('[data-mid="${n.mid}"]');if(!e)return null;e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]})()`);
    if (!at) continue; await move(2, 2); await wait(450);
    const before = await evalv<Snap>(HOVER_SNAP(n.mid!)); await move(at[0], at[1]); await wait(900); const after = await evalv<Snap>(HOVER_SNAP(n.mid!)); await move(2, 2);
    if (!before || !after) continue; const fx: HoverFx[] = [];
    for (const id of Object.keys(after)) { const a = before[id], b = after[id]; if (!a) continue;
      for (const p of ["transform", "opacity", "backgroundColor", "color", "boxShadow", "filter", "borderColor"] as const) if (a[p] !== b[p]) fx.push({ mid: +id, self: +id === n.mid, prop: p, from: a[p], to: b[p], dur: Math.round((parseFloat(b.dur) || 0.3) * 1000), ease: (b.ease || "ease").split(/,(?![^(]*\))/)[0].trim() }); }
    if (fx.length) n.hover = fx.slice(0, 8);
  }
  await evalv("scrollTo(0,0)");
}

/** Removes anything active from copied SVG markup (scripts, event handlers, embedded HTML, javascript: links). */
export function cleanSvg(svg: string): string {
  return svg.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "").replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "")
    .replace(/(href\s*=\s*["'])\s*javascript:[^"']*/gi, "$1#").replace(/\s(data-[a-z-]+|data-framer[a-z-]*)="[^"]*"/gi, "");
}

/** .svg files shown as pictures are drawings or icons, not photos: their markup is fetched (same as the page would) and kept, at most 40 and 60 KB each. */
async function fetchSvgPictures(cap: Capture, evalAsync: (e: string) => Promise<unknown>) {
  const list: MNode[] = []; const walk = (ns: MNode[]) => { for (const n of ns) { if (n.kind === "img" && n.src && /\.svg(\?|#|$)/i.test(n.src)) list.push(n); if (n.c) walk(n.c); } }; walk(cap.root);
  for (const n of list.slice(0, 40)) {
    const t = await evalAsync(`fetch(${JSON.stringify(n.src)}).then(function(r){return r.ok?r.text():''}).catch(function(){return ''})`).catch(() => "");
    if (typeof t === "string" && /^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(t) && t.length < 60000) { n.svg = cleanSvg(t.replace(/^\s*<\?xml[^>]*>/, "")); n.kind = "svg"; }
  }
  const clean = (ns: MNode[]) => { for (const n of ns) { if (n.svg) n.svg = cleanSvg(n.svg); delete n.src; if (n.c) clean(n.c); } }; clean(cap.root);
}

/** Motion that follows the scroll (parallax, scrubbed scale or fade): after every entrance has played, the page is scrolled again in small steps and each
    element's own transform and opacity are read against where it sits on the screen. Anything that still changes now moves with the scroll; a straight
    line through the readings gives how much per screen height. */
export type ScrollFx = { y?: number; x?: number; sc?: number; o?: number; rot?: number; at: Record<string, number> };
async function scrollLinked(evalv: <T>(e: string) => Promise<T | undefined>, wait: (ms: number) => Promise<void>, H: number): Promise<Record<string, ScrollFx>> {
  const total = (await evalv<number>("document.documentElement.scrollHeight")) ?? H; const rows: Record<string, number[][]> = {};
  for (let y = 0; y < total - H / 2; y += Math.round(H / 4)) {
    await evalv(`scrollTo(0,${y})`); await wait(260);
    const got = await evalv<Record<string, number[]>>(String.raw`(function(){var o={},all=document.querySelectorAll('[data-mid]');for(var i=0;i<all.length;i++){var e=all[i],r=e.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight||r.height<8)continue;var s=getComputedStyle(e),t=s.transform,x=0,yy=0,sc=1,rot=0,m;if(t&&t!=='none'&&(m=t.match(/matrix(([^)]+))/))){var p=m[1].split(',').map(parseFloat);sc=Math.sqrt(p[0]*p[0]+p[1]*p[1]);rot=Math.atan2(p[1],p[0])*180/Math.PI;x=p[4];yy=p[5]}o[e.getAttribute('data-mid')]=[((r.top-yy)+r.height/2)/innerHeight,yy,x,sc,+s.opacity,rot]}return o})()`) ?? {};
    for (const [k, v] of Object.entries(got)) (rows[k] = rows[k] ?? []).push(v);
  }
  const out: Record<string, ScrollFx> = {}; const names = ["y", "x", "sc", "o", "rot"] as const; const tol = [3, 3, 0.02, 0.05, 2];
  for (const [k, rs] of Object.entries(rows)) {
    if (rs.length < 3) continue; const fx: ScrollFx = { at: {} };
    names.forEach((nm, i) => { const vals = rs.map((r) => r[i + 1]); if (Math.max(...vals) - Math.min(...vals) < tol[i]) return;
      const xs = rs.map((r) => r[0]); const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = vals.reduce((a, b) => a + b, 0) / vals.length;
      const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0); if (sxx < 0.01) return; const slope = xs.reduce((a, x, j) => a + (x - mx) * (vals[j] - my), 0) / sxx;
      fx[nm] = +slope.toFixed(3); fx.at[nm] = +(my - slope * 0.5).toFixed(3);   // value when the element's middle is in the middle of the screen
    });
    if (Object.keys(fx.at).length) out[k] = fx;
  }
  return out;
}

/** Counts of a captured tree, for reports and tests. */
export function countNodes(nodes: MNode[]): Record<string, number> {
  const out: Record<string, number> = {}; const walk = (ns: MNode[]) => { for (const n of ns) { out[n.kind] = (out[n.kind] ?? 0) + 1; out.all = (out.all ?? 0) + 1; if (n.c) walk(n.c); } };
  walk(nodes); return out;
}
