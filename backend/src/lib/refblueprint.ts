import type { OpenBrowser } from "./rendercheck";
import { motionScript, entranceScript, type CapturedMotion } from "./refmotion";
/* The reference BLUEPRINT: what a person sees when they study a page section by section before rebuilding it, read from the live page in a real browser (no AI).
   Screenshots alone lost the structure: an agent saw "a phone and some cards" and wrote a generic section, where Claude, given the same reference, rebuilt the
   composition (a centred phone with four floating cards of named kinds, a plan list with a dark panel of ticks and crosses) and only changed what was in it.
   For every top-level section this lists: its place and ground, its layout (centred, split, columns), the small label above the heading, the heading with its
   two-tone or accent words, repeated components (cards, rows, logos) with what one of them holds, pictures and mock-ups (phones, floating cards, wide pictures),
   controls (tabs, toggles, accordions, forms, marquees) and motion hooks. The same script runs on the built site, so the two can be compared section by section.
   The words it quotes are the REFERENCE's, given only so its job and its heading pattern can be recognised; they are never content for the client. */

/** one card's measured look (15 Dec: cards must look like the reference's own, section by section) */
export type CardLook = { radius: number; bg: string; border: string; shadow: number; pad: number; align: "left" | "center";
  title?: { px: number; weight: number; font: string; upper: boolean; color: string }; text?: { px: number; color: string };
  pic?: { ratio: number; full: boolean; where: "top" | "fill" | "right" | "bottom" | "middle"; radius: number }; button?: { kind: "filled" | "outline" | "link"; radius: number } };
export type BpCard = { n: number; w: number; h: number; has: string[]; sample: string; look?: CardLook | null };
export type BpSection = {
  i: number; y: number; h: number; tag: string; cls: string; ground: string; dark: boolean; gradient: boolean; layout: string;
  eyebrow?: string; heading?: { tag: string; text: string; size: number; weight: number; accents: string[]; align: string }; lead?: string;
  groups: BpCard[]; media: string[]; /** small free-placed drawings: name, size, where */ stickers?: string[]; /** shaped top or bottom edges */ edges?: string[]; /** decoration and background layers that keep moving on their own */ moving?: string[]; controls: string[]; motion: string[]; buttons: string[];
  /** a PINNED block: its content stays on screen while the page scrolls past it, changing in stages (a scene) or piling cards up (a stack); 14 Dec, Kora */
  pin?: { kind: "scene" | "stack"; stages: number; stickyH: number };
  /** the section drawn as ONE big rounded panel inside its band (14 Dec, Kora: a green team panel, a dark pricing panel and a photo panel all read as "light ground") */
  panel?: { tone: "dark" | "accent" | "light" | "photo"; colour: string; radius: number };
};
export type Blueprint = { url: string; height: number; libs: string[]; sections: BpSection[]; /** the REAL motion (timings, easings, keyframes, GSAP), read on the reference only: refmotion.ts turns it into a theme */ motionCapture?: CapturedMotion };

/** Runs inside the page (ES5, no imports). Returns a Blueprint without url. Scroll the page to the bottom first so lazy parts exist. */
export const BLUEPRINT_SCRIPT = String.raw`(function(){
var H=document.documentElement.scrollHeight, W=innerWidth;
function vis(e){var r=e.getBoundingClientRect();var s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'}
function lookOf(ex){try{var cs=function(e){return getComputedStyle(e)};var er=ex.getBoundingClientRect(),ea=er.width*er.height;
var hasLook=function(x){var c=cs(x);return (rgb(c.backgroundColor)&&!/, 0\)$/.test(c.backgroundColor))||(c.backgroundImage&&c.backgroundImage!=='none'&&!/url/.test(c.backgroundImage))||(parseFloat(c.borderTopWidth)||0)>0||(c.boxShadow&&c.boxShadow!=='none')||(parseFloat(c.borderTopLeftRadius)||0)>=4};
var sf=null,best=0,q=[ex];for(var d=0;d<6&&q.length;d++){var nq=[];for(var i=0;i<q.length;i++){var x=q[i],xr=x.getBoundingClientRect(),xa=xr.width*xr.height;if(xa>=ea*0.4&&xa<=ea*1.1&&hasLook(x)&&xa>best*1.05){sf=x;best=xa}if(xa===0||xa>=ea*0.4)for(var k=0;k<x.children.length&&nq.length<400;k++)nq.push(x.children[k])}q=nq}
var S=sf||ex,c=cs(S),sr=S.getBoundingClientRect();
var t=S.querySelector('h2,h3,h4,h5,h6,strong,[class*=title],[class*=Title]'),tc=t?cs(t):null;var ps=[].filter.call(S.querySelectorAll('p'),function(x){return x!==t&&!t||!t.contains(x)});var pc=ps.length?cs(ps[0]):null;
var im=S.querySelector('img,picture,video');var ir=im?im.getBoundingClientRect():null;var ic=im?cs(im.closest('figure,picture,div')||im):null;
var txtEl=t||ps[0];var tr=txtEl?txtEl.getBoundingClientRect():null;
var pad=tr?Math.round(Math.max(0,Math.min(tr.left-sr.left,sr.right-tr.right))):0;
var bw=parseFloat(c.borderTopWidth)||0;var sh=c.boxShadow&&c.boxShadow!=='none'?(parseFloat((c.boxShadow.match(/(-?[\d.]+)px/g)||[])[2])||0):0;
var bgimg=c.backgroundImage&&c.backgroundImage!=='none'&&!/url/.test(c.backgroundImage)?'gradient':'';
var o={radius:Math.round(parseFloat(c.borderTopLeftRadius)||0),bg:rgb(c.backgroundColor)&&!/, 0\)$/.test(c.backgroundColor)?hex(c.backgroundColor):(bgimg||'none'),border:bw?Math.round(bw)+'px '+hex(c.borderTopColor):'none',shadow:Math.round(sh),pad:pad,
 align:tc&&tc.textAlign==='center'?'center':'left'};
if(tc)o.title={px:Math.round(parseFloat(tc.fontSize)),weight:+tc.fontWeight||400,font:tc.fontFamily.split(',')[0].replace(/["']/g,''),upper:tc.textTransform==='uppercase',color:hex(tc.color)};
if(pc)o.text={px:Math.round(parseFloat(pc.fontSize)),color:hex(pc.color)};
if(ir&&ir.width>40){o.pic={ratio:Math.round(ir.width/Math.max(1,ir.height)*100)/100,full:ir.width>=sr.width*0.9,where:ir.top-sr.top<sr.height*0.2?(ir.height>sr.height*0.85?'fill':'top'):(ir.left-sr.left>sr.width*0.4?'right':ir.bottom>sr.bottom-sr.height*0.2?'bottom':'middle'),radius:Math.round(parseFloat(ic.borderTopLeftRadius)||0)}}
var b=S.querySelector('a,button');if(b){var bc=cs(b);o.button={kind:rgb(bc.backgroundColor)&&!/, 0\)$/.test(bc.backgroundColor)?'filled':(parseFloat(bc.borderTopWidth)||0)>0?'outline':'link',radius:Math.round(parseFloat(bc.borderTopLeftRadius)||0)}}
return o}catch(e){return null}}
function abs(e){var r=e.getBoundingClientRect();return {x:Math.round(r.left),y:Math.round(r.top+scrollY),w:Math.round(r.width),h:Math.round(r.height)}}
function txt(e){return (e.innerText||e.textContent||'').replace(/\s+/g,' ').trim()}
function rgb(c){var m=/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c||'');return m?{r:+m[1],g:+m[2],b:+m[3],a:m[4]===undefined?1:+m[4]}:null}
function hex(c){var o=rgb(c);if(!o)return c;return '#'+[o.r,o.g,o.b].map(function(v){return ('0'+Math.round(v).toString(16)).slice(-2)}).join('')}
function nameOf(e){var src=(e.currentSrc||(e.getAttribute&&e.getAttribute('src'))||'');if(!src&&e.tagName==='DIV'){var m=/url\(["']?([^"')]+)/.exec(getComputedStyle(e).backgroundImage);if(m)src=m[1]}var base='';try{base=decodeURIComponent(src.split('?')[0].split('/').pop()||'')}catch(x){base=''}if(/^data:/.test(src))base='';base=base.replace(/\.(svg|png|webp|jpe?g|gif|avif)$/i,'');if(/^[a-z0-9]{16,}$/i.test(base)&&/\d/.test(base))base='';base=base.replace(/^[0-9a-f]{12,}[_-]/i,'').replace(/[_-]+/g,' ').replace(/\b[0-9a-f]{8,}\b/gi,'').replace(/\b(v\d+|\d+|mb|dt|img|image|icon|vector|svg|copy|min|webp|png|group|frame)\b/gi,'').replace(/\s+/g,' ').trim();var alt=((e.getAttribute&&(e.getAttribute('alt')||e.getAttribute('aria-label')))||'').trim();var cls=String(e.className&&e.className.baseVal!==undefined?e.className.baseVal:(e.className||'')).replace(/[_-]+/g,' ').replace(/\b(w|image|img|icon|svg|embed|absolute|position)\b/gi,'').replace(/\s+/g,' ').trim().split(' ').slice(0,2).join(' ');return ((alt&&alt.length<30?alt:'')||base||cls||'drawing').toLowerCase().slice(0,32)}
function fillOf(e){if(e.tagName!=='svg')return '';var p=e.querySelector('path,circle,rect,ellipse,polygon');if(!p)return '';var f=getComputedStyle(p).fill;var o=rgb(f);return o&&o.a>0?hex(f):''}
function shapeOf(e){if(e.tagName!=='svg')return 'shape';var d=[].map.call(e.querySelectorAll('path'),function(p){return p.getAttribute('d')||''}).join(' ');return /[CcQqSsAa]/.test(d)?'curved':/[Ll]/.test(d)?'angled':'shape'}
function lum(o){return (0.2126*o.r+0.7152*o.g+0.0722*o.b)/255}
function ground(e){var n=e;while(n&&n.nodeType===1){var s=getComputedStyle(n);var c=rgb(s.backgroundColor);if(s.backgroundImage&&s.backgroundImage!=='none'&&/gradient/.test(s.backgroundImage))return {c:c&&c.a>0.5?c:{r:250,g:250,b:250,a:1},grad:true};if(c&&c.a>0.5)return {c:c,grad:false};n=n.parentElement}return {c:{r:255,g:255,b:255,a:1},grad:false}}
// the sections: the element whose children stack down the page (most blocks over 120px tall, covering most of its height); fixed and absolute layers are ignored
function stack(el){var rs=[];[].forEach.call(el.children,function(c){if(!vis(c)||/^(SCRIPT|STYLE|NOSCRIPT|LINK)$/.test(c.tagName))return;var cs=getComputedStyle(c);var r=c.getBoundingClientRect();if(cs.position==='fixed'||(cs.position==='absolute'&&r.height<H*0.5))return;var y=r.top+scrollY;if(r.height>=120&&y>=-10&&y+r.height<=H+50)rs.push(r)});rs.sort(function(p,q){return p.top-q.top});var n=0,cover=0,bottom=-1e9;rs.forEach(function(r){if(r.top>=bottom-12){n++;cover+=r.height;bottom=r.bottom}});return {n:n,cover:cover}}
var root=document.body,best=-1;[].forEach.call(document.querySelectorAll('body, body *'),function(el){if(el.children.length<2)return;var r=el.getBoundingClientRect();if(r.height<H*0.5)return;var st=stack(el);if(st.n>=2&&st.cover>=r.height*0.6&&st.n>best){best=st.n;root=el}});
var secs=[];[].forEach.call(root.children,function(k){if(!vis(k)||/^(SCRIPT|STYLE|NOSCRIPT|LINK)$/.test(k.tagName))return;var cs=getComputedStyle(k);if(cs.position==='fixed'||cs.position==='absolute')return;var kb=abs(k);if(kb.h>=120&&kb.y>=-10&&kb.y+kb.h<=H+50)secs.push(k)});
// builders (Framer) nest the page many layers deep: then the sections are the outermost full-width bands shorter than half the page
if(secs.length<4){var bands=[].filter.call(document.querySelectorAll('body *'),function(e){if(!vis(e))return false;var cs=getComputedStyle(e);if(cs.position==='fixed')return false;var r=abs(e);return r.w>=W*0.8&&r.h>=120&&r.h<H*0.45&&r.y>=-10&&r.y+r.h<=H+50});
  var top=bands.filter(function(e){var p=e.parentElement;while(p&&p!==document.body){if(bands.indexOf(p)>=0)return false;p=p.parentElement}return true});
  top.sort(function(a,b){return abs(a).y-abs(b).y});var last=-1e9;var picked=[];top.forEach(function(e){var r=abs(e);if(r.y>=last-12){picked.push(e);last=r.y+r.h}});if(picked.length>secs.length)secs=picked}
// the page footer often sits outside the block that holds the sections (12 Dec: Sola's <footer> follows <main>, so it was never measured): add it last
var ft=document.querySelector('footer,[role=contentinfo]');if(ft&&vis(ft)&&secs.indexOf(ft)<0&&!secs.some(function(k){return k.contains(ft)||ft.contains(k)})){var fb=abs(ft),lb=secs.length?abs(secs[secs.length-1]):{y:0,h:0};if(fb.h>=80&&fb.y>=lb.y+lb.h-20)secs.push(ft)}
var libs=[];if(window.gsap)libs.push('GSAP');if(window.ScrollTrigger)libs.push('ScrollTrigger');if(window.SplitText||window.SplitType)libs.push('split text');if(window.Lenis||document.documentElement.classList.contains('lenis'))libs.push('Lenis smooth scroll');if(window.Webflow)libs.push('Webflow interactions');if(window.Swiper)libs.push('Swiper');if(window.AOS)libs.push('AOS');if(document.querySelector('[data-framer-name],[data-framer-component-type]'))libs.push('Framer motion');
window.__bpMove=[];
// PINNED BLOCKS (14 Dec, Kora): a sticky part inside a much taller block stays on screen while the page scrolls by, changing in stages. Builders show it as
// several screen-tall slices; the slices inside one block are ONE section, a scene (one view that changes) or a stack (several sticky cards that pile up)
var VH=innerHeight,pins=[];[].forEach.call(document.querySelectorAll('body *'),function(e){if(getComputedStyle(e).position!=='sticky'||!vis(e))return;var P=e.parentElement;if(!P)return;var eb=abs(e),pb=abs(P);if(eb.h<VH*0.4||pb.w<W*0.6||pb.h<Math.max(eb.h*1.4,VH*1.4))return;if(pb.h>H*0.5||e.closest('header,nav,[role=banner],[role=navigation]')||e.querySelector('nav'))return;if(pins.some(function(q){return q.P===P}))return;var n=[].filter.call(P.children,function(c){return getComputedStyle(c).position==='sticky'}).length;pins.push({P:P,b:pb,stickyH:eb.h,stack:n>=2,n:n})});
pins=pins.filter(function(q){return !pins.some(function(o){return o!==q&&o.P.contains(q.P)&&!o.stack})});
var pinOf=new Map();pins.forEach(function(q){var inside=[];secs.forEach(function(k,j){var kb=abs(k);if(kb.y>=q.b.y-20&&kb.y<q.b.y+q.b.h-100)inside.push(j)});var info={kind:q.stack?'stack':'scene',stages:q.stack?q.n:Math.max(2,Math.round((q.b.h-q.stickyH)/VH)+1),stickyH:Math.round(q.stickyH)};if(inside.length>=2){secs.splice(inside[0],inside.length,q.P);pinOf.set(q.P,info)}else if(inside.length===1){pinOf.set(secs[inside[0]],info)}else{var host=secs.filter(function(k){return k.contains(q.P)})[0];if(host&&!pinOf.has(host))pinOf.set(host,info)}});
var out=secs.slice(0,24).map(function(s,i){
  var b=abs(s),g=ground(s),dark=lum(g.c)<0.35;
  // a fixed or sticky footer (a "reveal" footer) reports where it sits on screen, not on the page (14 Dec: Architecture X's footer came out at 261px, so its picture showed the hero): it follows the section before it
  if(i>0){var pb=abs(secs[i-1]);if(b.y<pb.y+pb.h-20){var H2=Math.max(document.documentElement.scrollHeight,innerHeight);b={x:b.x,y:Math.max(pb.y+pb.h,H2-b.h),w:b.w,h:b.h}}}
  // PANEL (14 Dec, Kora): a rounded box covering most of the band with its own ground is what the eye sees as the section's ground
  var panel=null;(function(){var best=null,ba=0;[].forEach.call(s.querySelectorAll('*'),function(e){var r=e.getBoundingClientRect();if(r.width<b.w*0.6||r.height<120||r.width*r.height<b.w*b.h*0.3)return;var cs=getComputedStyle(e);if(/text/.test(cs.backgroundClip+" "+(cs.webkitBackgroundClip||"")))return;var rad=parseFloat(cs.borderTopLeftRadius)||0;if(rad<8)return;var c=rgb(cs.backgroundColor);var photo=/url\(/.test(cs.backgroundImage)||[].some.call(e.children,function(k){var kr=k.getBoundingClientRect();return (k.tagName==='IMG'||k.tagName==='VIDEO'||(k.querySelector&&k.querySelector(':scope>img,:scope>video')))&&kr.width>=r.width*0.9&&kr.height>=r.height*0.9});if(!photo&&!(c&&c.a>0.6))return;if(!photo&&r.height<b.h*0.5)return;if(!photo&&Math.abs(lum(c)-lum(g.c))<0.06&&Math.max(c.r,c.g,c.b)-Math.min(c.r,c.g,c.b)<30)return;var a=r.width*r.height;if(a>ba){ba=a;best={e:e,c:c,photo:photo,rad:rad}}});if(!best)return;var c=best.c||{r:0,g:0,b:0,a:1};var sat=Math.max(c.r,c.g,c.b)-Math.min(c.r,c.g,c.b);panel={tone:best.photo?'photo':lum(c)<0.35?'dark':sat>=60?'accent':'light',colour:hex('rgb('+c.r+','+c.g+','+c.b+')'),radius:Math.round(best.rad)}})();
  var hs=[].filter.call(s.querySelectorAll('h1,h2,h3'),vis);var h=hs[0];var head=null,eyebrow=null,lead=null;
  if(h){var hc=getComputedStyle(h);var accents=[];
    // a heading written as several sibling lines of the same size (builders do "Powerful" + coloured "Features" + "To Manage...") is read as one heading
    var parts=[h],sib=h.nextElementSibling;while(sib&&parts.length<5){var ss=getComputedStyle(sib);if(parseFloat(ss.fontSize)>=parseFloat(hc.fontSize)*0.8&&txt(sib).length&&txt(sib).length<90&&!/^(P|UL|OL|A|BUTTON)$/.test(sib.tagName)){parts.push(sib);sib=sib.nextElementSibling}else break}
    var whole=parts.map(txt).join(' ');
    parts.slice(1).forEach(function(x){var xs=getComputedStyle(x);if(xs.color!==hc.color||xs.fontFamily!==hc.fontFamily||xs.fontStyle!==hc.fontStyle||(xs.backgroundImage&&xs.backgroundImage!=='none'))accents.push(txt(x)+' ('+(xs.fontStyle==='italic'?'italic ':'')+(xs.fontFamily!==hc.fontFamily?xs.fontFamily.split(',')[0].replace(/["']/g,'')+' ':'')+(xs.backgroundImage&&/gradient/.test(xs.backgroundImage)?'gradient':hex(xs.color))+')')});
    parts.forEach(function(pp){[].forEach.call(pp.querySelectorAll('span,em,strong,i,b,mark'),function(x){var xs=getComputedStyle(x);var t=txt(x);if(!t||t.length>60)return;if(xs.color!==hc.color||xs.fontFamily!==hc.fontFamily||xs.fontStyle!==hc.fontStyle||(xs.backgroundImage&&xs.backgroundImage!=='none'))accents.push(t+' ('+(xs.fontStyle==='italic'?'italic ':'')+(xs.fontFamily!==hc.fontFamily?xs.fontFamily.split(',')[0].replace(/["']/g,'')+' ':'')+(xs.backgroundImage&&/gradient/.test(xs.backgroundImage)?'gradient':hex(xs.color))+')')})});
    head={tag:h.tagName,text:whole.slice(0,140),size:Math.round(parseFloat(hc.fontSize)),weight:+hc.fontWeight,accents:accents.filter(function(a,j){return accents.indexOf(a)===j}).slice(0,4),align:hc.textAlign};
    // the small label just above the heading
    var p=h;for(var k=0;k<3&&p&&!eyebrow;k++){var prev=p.previousElementSibling;while(prev&&!vis(prev))prev=prev.previousElementSibling;if(prev){var t=txt(prev);var ps=getComputedStyle(prev);if(t&&t.length<70&&abs(prev).h<70){eyebrow=t+' ('+(parseFloat(ps.borderRadius)>12?'pill':'label')+(ps.textTransform==='uppercase'?', uppercase':'')+(ps.borderStyle!=='none'&&parseFloat(ps.borderWidth)>0?', outlined':'')+')'}break}p=p.parentElement}
    var last=parts[parts.length-1];var nx=last.nextElementSibling||(h.parentElement&&h.parentElement.nextElementSibling);if(nx&&nx.tagName==='P')lead=txt(nx).slice(0,140)}
  // layout: the widest row of large blocks
  var blocks=[].filter.call(s.querySelectorAll('div,article,figure,li,img,picture,a'),function(e){if(!vis(e))return false;var r=abs(e);return r.w>W*0.18&&r.w<W*0.95&&r.h>80});
  var rows={};blocks.forEach(function(e){var r=abs(e);var key=Math.round(r.y/40);(rows[key]=rows[key]||[]).push(r)});
  var cols=1;Object.keys(rows).forEach(function(k){var xs=[];rows[k].forEach(function(r){if(xs.every(function(x){return Math.abs(x-r.x)>40}))xs.push(r.x)});var n=xs.filter(function(x){return rows[k].some(function(r){return r.x===x&&!rows[k].some(function(o){return o!==r&&o.x<=r.x&&o.x+o.w>=r.x+r.w&&o.w>r.w})})}).length;if(n>cols&&n<=6)cols=n});
  var layout=(head&&head.align==='center'?'centred heading':'left heading')+(cols>1?', '+cols+' columns':'');
  // repeated components: 3 or more siblings of one kind
  var groups=[];var seen=[];[].forEach.call(s.querySelectorAll('*'),function(par){if(seen.indexOf(par)>=0||!vis(par))return;var ks=[].filter.call(par.children,function(c){return vis(c)&&abs(c).h>40&&abs(c).w>60});if(ks.length<3)return;var sig=function(c){return c.tagName+'.'+(c.className&&c.className.baseVal===undefined?String(c.className).split(' ')[0]:'')};var main=sig(ks[0]);var same=ks.filter(function(c){return sig(c)===main});if(same.length<3||same.length<ks.length*0.6)return;if(groups.some(function(g){return g.el.contains(par)}))return;
    var ex=same[0];var has=[];if(ex.querySelector('img,picture'))has.push('picture');if(ex.querySelector('svg')&&!ex.querySelector('img'))has.push('icon');if(ex.querySelector('h2,h3,h4,h5,h6,strong'))has.push('title');if(ex.querySelector('p'))has.push('text');if(ex.querySelector('a,button'))has.push('link or button');if(/[★⭐]/.test(txt(ex))||ex.querySelectorAll('svg').length>=5)has.push('stars');if(ex.querySelectorAll('li').length>=3)has.push('list of '+ex.querySelectorAll('li').length);if(/\$|€|£|\d+%|\d{2,}/.test(txt(ex)))has.push('numbers');var er=abs(ex);if([].some.call(ex.querySelectorAll('img,svg'),function(x){var xr=abs(x);var pp=getComputedStyle(x).position,pq=x.parentElement?getComputedStyle(x.parentElement).position:'';return (pp==='absolute'||pq==='absolute')&&xr.w>=er.w*0.6&&xr.h>=er.h*0.4}))has.push('a coloured shape behind it');
    var r=abs(ex);var lk=lookOf(ex);groups.push({el:par,n:same.length,w:r.w,h:r.h,has:has,sample:txt(ex).slice(0,90),look:lk});[].forEach.call(par.querySelectorAll('*'),function(x){seen.push(x)})});
  // section edges: wide, short shapes on the top or bottom of the section (curves, waves, scallops) and sections cut or masked to a shape
  var edges=[],edgeEls=[];var cs0=getComputedStyle(s);
  if(cs0.clipPath&&cs0.clipPath!=='none')edges.push('the section is cut to a shape ('+cs0.clipPath.slice(0,40)+')');
  if((cs0.maskImage&&cs0.maskImage!=='none')||(cs0.webkitMaskImage&&cs0.webkitMaskImage!=='none'))edges.push('the section is masked to a shape');
  [].forEach.call(s.querySelectorAll('img,svg,div'),function(e){if(edges.length>=4||!vis(e))return;if(e.tagName==='svg'&&e.parentElement&&e.parentElement.closest('svg'))return;var r=abs(e);if(r.w<W*0.6||r.h<12||r.h>180)return;
    if(e.tagName==='DIV'){var es=getComputedStyle(e);if(e.children.length||!(es.backgroundImage&&/url\(/.test(es.backgroundImage)))return}
    var top=r.y<b.y+70,bot=r.y+r.h>b.y+b.h-70;if(top===bot)return;edgeEls.push(e);var f=fillOf(e);
    edges.push((top?'top':'bottom')+' edge: '+shapeOf(e)+' '+nameOf(e)+', '+r.h+'px tall'+(f?', filled '+f:''))});
  // small drawings (stickers, doodles): small pictures placed freely around headings, pictures and edges, not icons inside cards or buttons
  var stick=[],stEls=[];[].forEach.call(s.querySelectorAll('img,svg'),function(e){if(stEls.length>=10||!vis(e)||edgeEls.indexOf(e)>=0)return;if(e.tagName==='svg'&&e.parentElement&&e.parentElement.closest('svg'))return;var r=abs(e);if(r.w<24||r.h<24||r.w>230||r.h>230)return;if(e.closest('a,button,nav,form,label'))return;
    var free=false,n=e;for(var k=0;k<3&&n&&n!==s;k++){var ps=getComputedStyle(n).position;var nr=abs(n);if((ps==='absolute'||ps==='fixed')&&nr.w<=280&&nr.h<=280){free=true;break}n=n.parentElement}
    var srcx=e.tagName==='IMG'?(e.currentSrc||e.getAttribute('src')||''):'';if(e.tagName==='IMG'&&(/\.(jpe?g|webp|avif)(\?|$)/i.test(srcx)||parseFloat(getComputedStyle(e).borderRadius)>=r.w*0.45))return;
    var nm=nameOf(e);if(!free&&!/doodle|shape|sticker|deco|element|vector|ornament|illustr/i.test((e.getAttribute('src')||'')+' '+String(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className)))return;
    if(nm==='drawing'&&Math.max(r.w,r.h)<44)return;
    stEls.push(e);var hz=r.x+r.w/2<W*0.33?'left':r.x+r.w/2>W*0.66?'right':'centre';var vt=(r.y+r.h/2-b.y)/Math.max(1,b.h);var vz=vt<0.15?'top edge':vt<0.4?'upper':vt<0.7?'middle':vt<0.9?'lower':'bottom edge';
    var near='';if(h){var hr=abs(h);if(Math.abs(r.x+r.w/2-(hr.x+hr.w/2))<hr.w/2+200&&Math.abs(r.y+r.h/2-(hr.y+hr.h/2))<hr.h/2+140)near=', by the heading'}
    var sty='';if(e.tagName==='svg'){var cols=[],line=false;[].forEach.call(e.querySelectorAll('path,circle,rect,ellipse,polygon,polyline,line'),function(q){var qs=getComputedStyle(q);var f=rgb(qs.fill),k=rgb(qs.stroke);if(k&&k.a>0&&parseFloat(qs.strokeWidth)>0&&(!f||f.a===0))line=true;[f,k].forEach(function(o){if(o&&o.a>0){var hx=hex('rgb('+o.r+','+o.g+','+o.b+')');if(cols.indexOf(hx)<0)cols.push(hx)}})});sty=(line?'line drawing':'filled drawing')+(cols.length?' in '+cols.slice(0,3).join(', '):'')}
    stick.push(nm+' '+Math.max(r.w,r.h)+'px ('+vz+' '+hz+near+')'+(sty?', '+sty:srcx&&/\.(svg|png|gif)(\?|$)/i.test(srcx)?' @@'+srcx+'@@':''))});
  var unnamed=stick.filter(function(x){return /^drawing /.test(x)});if(unnamed.length>1){stick=stick.filter(function(x){return !/^drawing /.test(x)});stick.push(unnamed.length+' unnamed drawings ('+unnamed.map(function(x){return x.replace(/^drawing /,'')}).slice(0,4).join(', ')+'): see what they show in the screenshot')}
  // MOVING BACKGROUND: decoration and background layers that keep moving on their own (CSS or Web animations that loop; script-driven loops are caught after a pause, below)
  var moving=[],seenM=[];var bgLayer=function(t){var tr=abs(t);if(tr.w<20)return '';if(stEls.indexOf(t)>=0||stEls.some(function(x){return t.contains(x)}))return 'a drawing ('+nameOf(stEls.filter(function(x){return x===t||t.contains(x)})[0])+')';var ts=getComputedStyle(t);if(txt(t).length>2||t.querySelector('a,button,input'))return '';if(edgeEls.indexOf(t)>=0)return 'an edge shape';if(tr.w>=b.w*0.4&&tr.h>=80)return 'a large background layer';if(ts.position==='absolute'||ts.position==='fixed')return 'a background shape';return ''};
  try{document.getAnimations().forEach(function(a){var t=a.effect&&a.effect.target;if(!t||t.nodeType!==1||!s.contains(t)||moving.length>=6)return;var tm=a.effect.getTiming?a.effect.getTiming():{};if(tm.iterations!==Infinity)return;var nm=bgLayer(t);if(!nm)return;var ks='';try{ks=JSON.stringify(a.effect.getKeyframes())}catch(e){}
    var what=/backgroundPosition|background-position/i.test(ks)?'drifts its colours':/rotate\(|"rotate"/.test(ks)?'turns':/scale/.test(ks)?'pulses':/transform|translate/.test(ks)?'floats':/opacity/.test(ks)?'fades in and out':'moves';var key=nm.split(' (')[0]+what;if(seenM.indexOf(key)>=0)return;seenM.push(key);var dur=Math.round((tm.duration||0)/100)/10;moving.push(nm+' '+what+(dur?' ('+dur+'s a cycle, endless)':' (endless)'))})}catch(e){}
  if(s.querySelector('animate,animateTransform,animateMotion'))moving.push('an SVG drawing animates itself');
  if([].some.call(s.querySelectorAll('canvas'),function(c){var r=abs(c);return vis(c)&&r.w>=b.w*0.4}))moving.push('a drawn canvas fills the background (moving shapes or a shader)');
  // remember the candidates for the script-loop check
  window.__bpMove=window.__bpMove||[];[].concat(stEls,[].filter.call(s.querySelectorAll('div,img,svg'),function(e){return vis(e)&&!!bgLayer(e)&&stEls.indexOf(e)<0}).slice(0,12)).forEach(function(e){var cs=getComputedStyle(e);window.__bpMove.push({e:e,sec:i,label:bgLayer(e),tf:cs.transform+'|'+cs.backgroundPosition+'|'+cs.opacity})});
  // a picture or video seen through a SHAPED WINDOW: a big shape (svg background) laid over it in the ground colour, or the picture itself masked or clipped
  var bigMedia=[].filter.call(s.querySelectorAll('img,video,picture'),function(e){var r=abs(e);return vis(e)&&r.w>W*0.3&&r.h>200});
  [].forEach.call([s].concat([].slice.call(s.querySelectorAll('div'))),function(e){if(!vis(e))return;var es=getComputedStyle(e);if(!(es.backgroundImage&&/url\([^)]*\.svg/i.test(es.backgroundImage)))return;var r=abs(e);if(r.w<W*0.6||r.h<b.h*0.5)return;
    var nm=nameOf(e);if(bigMedia.length){var m=abs(bigMedia[0]);edges.push('SHAPED WINDOW: the '+(bigMedia[0].tagName==='VIDEO'?'video':'picture')+' ('+m.w+'x'+m.h+(m.x+m.w>=W-4?', bleeding off the right edge':m.x<=4?', bleeding off the left edge':'')+(m.y<=b.y+4?' and the top':'')+') shows through a shape cut in a '+nm+' layer laid over it, so its inner edge is a soft wavy curve, not a box')}else edges.push('background shape across the section: '+nm)});
  bigMedia.forEach(function(e){var es=getComputedStyle(e),ps=e.parentElement?getComputedStyle(e.parentElement):es;var cp=es.clipPath!=='none'?es.clipPath:ps.clipPath!=='none'?ps.clipPath:'';var mk=[es.maskImage,es.webkitMaskImage,ps.maskImage,ps.webkitMaskImage].filter(function(x){return x&&x!=='none'})[0];if(cp||mk)edges.push('SHAPED WINDOW: the '+(e.tagName==='VIDEO'?'video':'picture')+' is '+(cp?'clipped to '+cp.slice(0,40):'masked to a shape ('+nameOf({tagName:'DIV',getAttribute:function(){return ''},className:'',currentSrc:(/url\(["']?([^"')]+)/.exec(mk)||[])[1]||''})+')'))});
  // a SPLIT GROUND (14 Dec, Architecture X): a full-width band in another colour fills the top or bottom part of the section, usually the next section's ground,
  // and the big picture sits across the colour change, so it seems to overlap two sections
  try{var sbg=getComputedStyle(s).backgroundColor,splitDone=false;[].forEach.call(s.querySelectorAll('div'),function(e){if(splitDone||!vis(e))return;var r=abs(e);if(r.w<W*0.9||r.h<120||r.h>b.h*0.7)return;var c=getComputedStyle(e).backgroundColor;var cm=/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(c||'');if(!cm||(cm[4]!==undefined&&+cm[4]<.5)||c===sbg)return;var low=Math.abs((r.y+r.h)-(b.y+b.h))<=8,high=Math.abs(r.y-b.y)<=8;if(!low&&!high)return;var dark=(+cm[1]*.299+ +cm[2]*.587+ +cm[3]*.114)<90;var line=low?r.y:r.y+r.h;var pic=bigMedia.filter(function(m){var mr=abs(m);return mr.y<line-40&&mr.y+mr.h>line+40})[0];splitDone=true;edges.push('SPLIT GROUND: the '+(low?'lower':'upper')+' '+Math.round(r.h)+'px of this section is a full-width '+(dark?'dark':'light')+' band ('+c+')'+(pic?', and the big picture ('+abs(pic).w+'x'+abs(pic).h+') sits across the colour change, part on each ground, so it seems to overlap the '+(low?'next':'previous')+' section':'')+'. Build it: the section keeps its own ground, a band in the '+(low?'next':'previous')+' section ground fills that part (an absolutely placed full-width block behind the content), and the picture sits on top across the line.')})}catch(err){}
  // pictures and mock-ups
  var media=[];var imgs=[].filter.call(s.querySelectorAll('img,picture,video,canvas,svg'),function(e){var r=abs(e);return vis(e)&&r.w>120&&r.h>80&&edgeEls.indexOf(e)<0&&stEls.indexOf(e)<0});
  imgs.slice(0,8).forEach(function(e){var r=abs(e);var kind=e.tagName==='VIDEO'?'video':e.tagName==='CANVAS'?'drawn canvas':e.tagName==='svg'?'drawing':'picture';var ratio=r.h/r.w;var desc=kind+' '+r.w+'x'+r.h;if(kind==='picture'&&ratio>1.6&&r.w<520)desc='PHONE-shaped picture '+r.w+'x'+r.h;if(r.w>W*0.6)desc='WIDE '+desc;if(r.w>W*0.3&&r.w<W*1.2&&r.x+r.w>=W-4)desc+=' bleeding off the right edge';else if(r.w>W*0.3&&r.w<W*1.2&&r.x<=4)desc+=' bleeding off the left edge';else if(r.w<W*0.6){var cx=r.x+r.w/2;desc+=cx<W*0.42?' on the left':cx>W*0.58?' on the right':' in the middle'}var alt=e.getAttribute&&e.getAttribute('alt');if(alt)desc+=' "'+alt.slice(0,40)+'"';media.push(desc)});
  var floats=[].filter.call(s.querySelectorAll('div'),function(e){var st=getComputedStyle(e);var r=abs(e);return vis(e)&&st.position==='absolute'&&st.boxShadow!=='none'&&r.w>120&&r.h>60&&r.w<W*0.4});
  if(floats.length)media.push(floats.length+' floating card(s) over the picture: '+floats.slice(0,4).map(function(f){var t=txt(f);return '"'+t.slice(0,40)+'"'}).join(', '));
  var mocks=[].filter.call(s.querySelectorAll('div'),function(e){var r=abs(e);var st=getComputedStyle(e);return vis(e)&&r.w>=230&&r.w<=460&&r.h/r.w>1.7&&parseFloat(st.borderRadius)>=24});
  if(mocks.length&&!media.some(function(m){return /PHONE/.test(m)}))media.push('PHONE mock-up built in code ('+abs(mocks[0]).w+'x'+abs(mocks[0]).h+')');
  // controls
  var controls=[];var q=function(sel){return [].filter.call(s.querySelectorAll(sel),vis).length};
  if(q('[role=tab],.w-tab-link,[class*=tab-link]'))controls.push(q('[role=tab],.w-tab-link,[class*=tab-link]')+' tabs');
  if(q('details,[class*=accordion],[class*=faq-item],[class*=faq-question]'))controls.push('accordion of '+q('details,[class*=accordion-item],[class*=faq-item],[class*=faq-question]'));
  if(q('input[type=checkbox],input[type=radio],[role=switch],[class*=toggle],[class*=switch]'))controls.push('toggle or radio choice');
  if(q('input[type=email],input[type=text],textarea'))controls.push('form with '+q('input,textarea,select')+' field(s)');
  if(q('[class*=marquee],[class*=ticker],[class*=logo-slider],[class*=scroll-track]'))controls.push('moving strip (marquee)');
  // an angled ribbon of words across the full width (15 Dec, Progym: a tilted accent strip under the hero), often a ticker without a marquee class
  if([].some.call(s.querySelectorAll('*'),function(e){var t=getComputedStyle(e).transform;var m=t&&t.match(/matrix\(([^)]+)\)/);if(!m)return false;var v=m[1].split(',').map(Number);var deg=Math.abs(Math.atan2(v[1],v[0])*180/Math.PI);var r=e.getBoundingClientRect();return deg>=1&&deg<=15&&r.width>=W*0.8&&r.height<260&&r.height>20&&(e.innerText||'').trim().length>8}))controls.push('angled moving strip');
  if(q('.swiper,.w-slider,[class*=slider],[class*=carousel]'))controls.push('slider or carousel');
  var tick=s.querySelectorAll('[class*=check],[class*=tick]').length,cross=s.querySelectorAll('[class*=cross],[class*=close],[class*=minus]').length;if(tick>=3)controls.push('ticked list'+(cross>=1?' with crosses for what is not included':''));
  // motion hooks
  var motion=[];var wid=s.querySelectorAll('[data-w-id]').length;if(wid)motion.push(wid+' Webflow interaction(s)');
  var aos=s.querySelectorAll('[data-aos],[data-scroll],[data-animate],[class*=reveal],[class*=fade-]').length;if(aos)motion.push(aos+' scroll-reveal element(s)');
  var st=[].filter.call(s.querySelectorAll('*'),function(e){var p=getComputedStyle(e).position;return p==='sticky'}).length;if(st||getComputedStyle(s).position==='sticky')motion.push('sticky part');
  var split=s.querySelectorAll('.word,.char,.line,[class*=split]').length;if(split>5)motion.push('text split into words or letters ('+split+')');
  var anims=[];try{document.getAnimations().forEach(function(a){var t=a.effect&&a.effect.target;if(t&&s.contains(t)){var n=a.animationName||a.transitionProperty||'scripted';if(anims.indexOf(n)<0)anims.push(n)}})}catch(e){}if(anims.length)motion.push('running: '+anims.slice(0,5).join(', '));
  var buttons=[].filter.call(s.querySelectorAll('a,button'),function(e){var r=abs(e);var cs=getComputedStyle(e);return vis(e)&&r.h>=32&&r.h<=72&&txt(e).length<30&&(cs.backgroundColor!=='rgba(0, 0, 0, 0)'||parseFloat(cs.borderWidth)>0)}).slice(0,4).map(function(e){var cs=getComputedStyle(e);return '"'+txt(e)+'" ('+(parseFloat(cs.borderRadius)>=20?'pill':'rounded '+Math.round(parseFloat(cs.borderRadius))+'px')+(rgb(cs.backgroundColor)&&rgb(cs.backgroundColor).a>0.5?', filled '+hex(cs.backgroundColor):', outlined')+')'});
  return {pin:pinOf.get(s),panel:panel||undefined,i:i+1,y:b.y,h:b.h,tag:s.tagName.toLowerCase(),cls:String(s.className&&s.className.baseVal===undefined?s.className:'').split(' ').slice(0,2).join('.'),ground:hex('rgb('+g.c.r+','+g.c.g+','+g.c.b+')'),dark:dark,gradient:g.grad,layout:layout,eyebrow:eyebrow||undefined,heading:head||undefined,lead:lead||undefined,groups:groups.slice(0,4).map(function(g){return {n:g.n,w:g.w,h:g.h,has:g.has,sample:g.sample,look:g.look||undefined}}),media:media,stickers:stick,edges:edges,moving:moving,controls:controls,motion:motion,buttons:buttons};
});
return {height:H,libs:libs,sections:out};
})()`;

/** Runs in the page after a pause: which remembered decoration layers moved on their own (script loops such as Webflow interactions), by section. */
export const MOVED_SCRIPT = String.raw`(function(){var out=[];(window.__bpMove||[]).forEach(function(m){try{var cs=getComputedStyle(m.e);if(cs.transform+'|'+cs.backgroundPosition+'|'+cs.opacity!==m.tf)out.push({sec:m.sec,label:m.label})}catch(e){}});return out})()`;

/** Runs in the page: for each drawing file, whether it is a LINE drawing (little ink in its box) or a FILLED one, and its colours. Reads the file's code (same-origin or CORS) and draws it on a canvas. */
export const DRAWING_STYLE_SCRIPT = String.raw`async function(srcs){var out={};await Promise.all(srcs.map(async function(src){try{var res=await fetch(src);if(!res.ok)return;var blob=await res.blob();var cols=[];if(/svg/.test(blob.type)||/\.svg(\?|$)/i.test(src)){var t=await blob.text();(t.match(/(?:fill|stroke|stop-color)\s*[=:]\s*"?(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\b/g)||[]).forEach(function(m){var c=m.replace(/.*(#[0-9a-fA-F]+).*/,'$1').toLowerCase();if(c.length===4)c='#'+c[1]+c[1]+c[2]+c[2]+c[3]+c[3];if(c!=='#ffffff'&&cols.indexOf(c)<0)cols.push(c)});blob=new Blob([t],{type:'image/svg+xml'})}
var url=URL.createObjectURL(blob);var img=new Image();await new Promise(function(ok,no){img.onload=ok;img.onerror=no;img.src=url});var cv=document.createElement('canvas');cv.width=cv.height=80;var g=cv.getContext('2d');g.drawImage(img,0,0,80,80);var d=g.getImageData(0,0,80,80).data,ink=0;for(var i=3;i<d.length;i+=4)if(d[i]>60)ink++;URL.revokeObjectURL(url);var share=ink/6400;
out[src]=(share<0.2?'line drawing':share<0.45?'drawing with some fill':'filled shape')+(cols.length?' in '+cols.slice(0,3).join(', '):'')}catch(e){}}));return out}`;

/** Opens a page in an already open browser (desktop 1440), scrolls down so lazy parts and scroll animations run, and reads its blueprint. */
export async function readBlueprint(b: OpenBrowser, url: string, whose: "reference" | "site" = "reference"): Promise<{ bp: Blueprint; text: string }> {
  const { cdp, sessionId: s } = b; const T = 20_000; const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }, s, T);
  const loaded = new Promise<void>((r) => { const off = cdp.on("Page.loadEventFired", () => { off(); r(); }); setTimeout(() => { off(); r(); }, 20_000); });
  await cdp.send("Page.navigate", { url }, s, T); await loaded; await wait(2000);
  const ev = async <T>(expression: string) => ((await cdp.send("Runtime.evaluate", { expression, returnByValue: true }, s, T)) as { result?: { value?: T } }).result?.value;
  const evAsync = async <T>(expression: string) => ((await cdp.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, s, T)) as { result?: { value?: T } }).result?.value;
  const h = (await ev<number>("document.documentElement.scrollHeight")) ?? 900;
  const live = whose === "reference";   // the real motion is read while the page runs: what moves on load, then what moves at each scroll step
  if (live) { await ev(entranceScript("snap")).catch(() => undefined); await ev(motionScript("load")).catch(() => undefined); }
  for (let y = 0; y < Math.min(h, 30_000); y += 600) { await ev(`window.scrollTo(0,${y})`); await wait(220); if (live) { await ev(entranceScript("mid")).catch(() => undefined); await ev(motionScript("scroll")).catch(() => undefined); } }
  await wait(800); await ev("window.scrollTo(0,0)"); await wait(400);
  const got = await ev<Omit<Blueprint, "url">>(BLUEPRINT_SCRIPT);
  if (got?.sections?.length) {
    await wait(1200);
    const moved = await ev<{ sec: number; label: string }[]>(MOVED_SCRIPT).catch(() => undefined);
    for (const m of moved ?? []) { const x = got.sections[m.sec]; if (!x) continue; x.moving = x.moving ?? []; const kind = m.label.split(" (")[0]; if (x.moving.length < 6 && !x.moving.some((t) => t.startsWith(kind))) x.moving.push(`${m.label} floats (moved by script, endless)`); }
    const srcs = [...new Set(got.sections.flatMap((x) => (x.stickers ?? []).map((t) => /@@(.+)@@/.exec(t)?.[1]).filter((v): v is string => !!v)))].slice(0, 40);
    const styles = srcs.length ? await evAsync<Record<string, string>>(`(${DRAWING_STYLE_SCRIPT})(${JSON.stringify(srcs)})`).catch(() => undefined) : undefined;
    for (const x of got.sections) if (x.stickers) x.stickers = x.stickers.map((t) => t.replace(/ @@(.+)@@$/, (_, u: string) => (styles?.[u] ? `, ${styles[u]}` : "")));
  }
  const motion = live ? await ev<CapturedMotion | null>(motionScript("final")).catch(() => null) : null;
  if (motion) { const en = await ev<NonNullable<CapturedMotion["entrances"]>>(entranceScript("read")).catch(() => undefined); if (en?.length) motion.entrances = en; }
  const bp: Blueprint = { url, height: got?.height ?? h, libs: got?.libs ?? [], sections: got?.sections ?? [], ...(motion ? { motionCapture: motion } : {}) };
  return { bp, text: blueprintText(bp, whose) };
}

/** The blueprint as the agent reads it: one block per section. */
export function blueprintText(bp: Blueprint, whose: "reference" | "site" = "reference"): string {
  if (!bp.sections.length) return "";
  const lines = bp.sections.map((s) => {
    const parts = [
      `S${s.i} <${s.tag}${s.cls ? `.${s.cls}` : ""}> at ${s.y}px, ${s.h}px tall, ${s.dark ? "DARK" : "light"} ground ${s.ground}${s.gradient ? " (gradient)" : ""}; ${s.layout}`,
      s.eyebrow ? `  label above heading: ${s.eyebrow}` : "",
      s.heading ? `  ${s.heading.tag} ${s.heading.size}px/${s.heading.weight}: "${s.heading.text}"${s.heading.accents.length ? ` - accent words: ${s.heading.accents.join("; ")}` : ""}` : "",
      s.lead ? `  lead: "${s.lead}"` : "",
      ...s.groups.map((g) => `  repeated: ${g.n} x ${g.w}x${g.h} blocks, each with ${g.has.join(", ") || "text"} - e.g. "${g.sample}"`),
      s.media.length ? `  pictures and mock-ups: ${s.media.join("; ")}` : "",
      s.stickers?.length ? `  small drawings (stickers): ${s.stickers.join("; ")}` : "",
      s.edges?.length ? `  ${s.edges.join("; ")}` : "",
      s.moving?.length ? `  moving background: ${s.moving.join("; ")}` : "",
      s.controls.length ? `  controls: ${s.controls.join("; ")}` : "",
      s.buttons.length ? `  buttons: ${s.buttons.join(", ")}` : "",
      s.motion.length ? `  motion: ${s.motion.join("; ")}` : "",
    ];
    return parts.filter(Boolean).join("\n");
  });
  const head = whose === "reference"
    ? `BLUEPRINT OF THE REFERENCE (read from its live page in a real browser; ${bp.sections.length} sections, ${bp.height}px tall${bp.libs.length ? `; motion made with ${bp.libs.join(", ")}` : ""}). The quoted words are the reference's, shown only so each section's job and heading pattern can be recognised; never use them as the client's content.`
    : `BLUEPRINT OF YOUR SITE (${bp.sections.length} sections, ${bp.height}px tall${bp.libs.length ? `; ${bp.libs.join(", ")}` : ""}).`;
  return `${head}\n${lines.join("\n")}`;
}
