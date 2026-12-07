import type { DraftFile } from "@/db/schema";
import { colourTokens, type ClientTheme } from "./clienttheme";
import { KIT_IDS } from "./motionkit";

/* The reference's REAL motion, turned into a theme. Counting moving elements told the AI "something moves here"; this reads HOW it moves, in the page itself
   (no AI): the CSS animations and transitions with their timing, the @keyframes they use, the Web Animations running (Framer and Motion One use them), and GSAP's
   tweens and ScrollTriggers when the page has GSAP. motionThemeFrom() turns that into a small theme (three durations, two easings, a list of effects of known kinds),
   the client's own motion rules win over it, motionThemeFiles() writes it as theme/motion.json (the editor reads it) and css/theme.css (tokens the build uses),
   motionThemePrompt() tells the build to use them, and motionThemeCheck() proves the built site did. */

/* ---------------- capture (in the page) ---------------- */

export type CapturedAnim = {
  src: "css-animation" | "css-transition" | "waapi"; name: string; target: string; duration: number; delay: number; easing: string;
  /** -1 = infinite */ iterations: number; phase: "load" | "scroll" | "style"; count: number; from?: string; to?: string; props?: string[];
};
export type CapturedTransition = { target: string; prop: string; duration: number; delay: number; easing: string; hover: boolean; count: number };
export type CapturedKeyframes = { name: string; from: string; to: string; props: string[] };
export type CapturedTween = {
  target: string; duration: number; delay: number; ease: string; vars: string[]; stagger?: number; x?: number; y?: number; scale?: number; opacity?: number;
  /** -1 = infinite */ repeat?: number; from: boolean; scrollTrigger: boolean; scrub?: boolean | number;
};
export type CapturedTrigger = { trigger: string; start: string; end: string; scrub: boolean | number; pin: boolean; toggleActions: string; animated: boolean };
export type CapturedHints = {
  reveal: number; split: number; marquee: number; counter: number; typing: number; scramble: number; parallax: number; sticky: number;
  /** strips that fade out at their ends (a gradient mask) */ edges?: number; /** big muted autoplaying videos */ video?: number; /** big canvases (shader or drawn backgrounds) */ canvas?: number;
  /** questions that open and close */ accordion?: number; /** 1 when the fixed menu left the screen while scrolling down */ hidenav?: number; /** big pictures whose clip or size followed the scroll */ grow?: number;
  /** entrances that come into focus (a blur filter) */ blur?: number; /** elements whose scale, turn or blur followed the scroll */ scrub?: number; /** layers that moved with the pointer */ pointer?: number;
  /** letters of split headings */ letters?: number; /** boxes holding three or more sticky cards */ stack?: number;
  /** Lottie players */ lottie?: number; /** 1 when a small fixed element followed the pointer (a custom cursor) */ cursor?: number;
};
export type CapturedMotion = {
  libs: string[]; anims: CapturedAnim[]; transitions: CapturedTransition[]; keyframes: CapturedKeyframes[]; gsap: CapturedTween[]; triggers: CapturedTrigger[];
  hints: CapturedHints; /** per-element entrance motion (side, distance, fade, time) measured by scrolling */ entrances?: CapturedEntrance[]; /** hover changes measured by moving the pointer (refscan), plain words */ hovers?: string[];
};

/** Runs inside the page (ES5, never throws). "load" and "scroll" collect the animations running at that moment into window.__elMotion and return a number;
 *  "final" also reads the computed CSS, the stylesheets' @keyframes, GSAP and ScrollTrigger, and returns a CapturedMotion. Call "load" right after the page
 *  loaded, "scroll" after each scroll step, "final" once at the end (in the same page, without navigating in between). */
export function motionScript(phase: "load" | "scroll" | "final"): string {
  return String.raw`(function(phase){try{
var M=window.__elMotion||(window.__elMotion={anims:{},order:[]});
function hint(e){try{if(!e||e.nodeType!==1)return '';var c=String(e.getAttribute('class')||'').trim().split(/\s+/)[0]||'';return (e.tagName.toLowerCase()+(c?'.'+c.slice(0,28):'')).slice(0,40)}catch(x){return ''}}
function ms(v){if(v===null||v===undefined)return 0;if(typeof v==='number')return isFinite(v)?v:0;var s=String(v).trim(),n=parseFloat(s);if(isNaN(n))return 0;return /ms$/.test(s)?n:n*1000}
function lst(v){return String(v||'').split(/,(?![^(]*\))/).map(function(x){return x.trim()})}
function kfSum(kf){try{if(!kf||!kf.length)return null;var a=kf[0],b=kf[kf.length-1],props=[];kf.forEach(function(k){for(var p in k){if(/^(offset|easing|composite|computedOffset)$/.test(p))continue;if(props.indexOf(p)<0&&props.length<6)props.push(p)}});
 function one(k){var o=[];if(k.transform&&k.transform!=='none')o.push(String(k.transform).slice(0,60));if(k.translate&&k.translate!=='none')o.push('translate '+String(k.translate).slice(0,30));if(k.opacity!==undefined&&k.opacity!=='')o.push('opacity '+k.opacity);if(k.filter&&k.filter!=='none')o.push('filter '+String(k.filter).slice(0,30));return o.join(' ')}
 return {from:one(a),to:one(b),props:props,easing:a.easing}}catch(e){return null}}
function add(k,x){if(M.anims[k]){M.anims[k].count++;return}if(M.order.length>=60)return;M.anims[k]=x;M.order.push(k)}
function take(a){try{var ef=a.effect;if(!ef||!ef.getTiming||a.__elSeen)return;a.__elSeen=1;var t=ef.getTiming(),tg=ef.target;var src=a.animationName!==undefined?'css-animation':a.transitionProperty!==undefined?'css-transition':'waapi';
 var name=String(a.animationName||a.transitionProperty||a.id||'');var dur=Math.round(ms(t.duration));var k=src+'|'+name+'|'+hint(tg)+'|'+dur+'|'+Math.round(ms(t.delay));if(M.anims[k]){M.anims[k].count++;return}
 var kf=null;try{kf=ef.getKeyframes?ef.getKeyframes():null}catch(e){}var s=kfSum(kf);var ease=String(t.easing||'linear');if(ease==='linear'&&s&&s.easing&&s.easing!=='linear')ease=String(s.easing);
 var x={src:src,name:name.slice(0,40),target:hint(tg),duration:dur,delay:Math.round(ms(t.delay)),easing:ease.slice(0,60),iterations:t.iterations===Infinity?-1:(+t.iterations||1),phase:phase==='final'?'scroll':phase,count:1};
 if(s){x.from=s.from;x.to=s.to;x.props=s.props}add(k,x)}catch(e){}}
try{if(document.getAnimations)document.getAnimations().forEach(take)}catch(e){}
// inline style changes while scrolling and while the pointer moves (Webflow interactions and Framer scroll effects change styles frame by frame, never as a named animation)
try{if(!M.mo&&window.MutationObserver&&document.body){M.ls=0;M.lp=0;M.px=0;M.py=0;M.step=0;M.sc=[];M.pt=[];addEventListener('scroll',function(){M.ls=Date.now()},{passive:true});addEventListener('pointermove',function(ev){M.lp=Date.now();M.px=ev.clientX;M.py=ev.clientY},{passive:true});
 M.mo=new MutationObserver(function(ms){var now=Date.now();for(var i=0;i<ms.length;i++){var e=ms[i].target;if(e.nodeType!==1)continue;var st=String(e.getAttribute('style')||'');if(!/transform|scale|rotate|translate|filter|opacity/.test(st))continue;
  if(now-M.ls<300){var k=e.__elS||(e.__elS={steps:[],st:''});if(k.steps.indexOf(M.step)<0&&k.steps.length<20)k.steps.push(M.step);k.st=st;if(M.sc.indexOf(e)<0&&M.sc.length<400)M.sc.push(e)}
  else if(now-M.lp<300&&M.pt.indexOf(e)<0&&M.pt.length<200){var h=null;try{h=document.elementFromPoint(M.px,M.py)}catch(x){}var hw=h?h.getBoundingClientRect():null;if(!h||!(h===e||e.contains(h)||(h.contains(e)&&hw.width<innerWidth*.5&&hw.height<420)))M.pt.push(e)}}});
 M.mo.observe(document.body,{subtree:true,attributes:true,attributeFilter:['style']})}if(phase==='scroll')M.step++}catch(e){}
// effects only the scroll itself shows (a single frame never does): a fixed menu that leaves while scrolling down, and big pictures whose clip or size follows the scroll
try{var Y=window.scrollY||0;if(!M.nav){var hs=document.querySelectorAll('header,nav,[role=banner]');for(var hi=0;hi<hs.length;hi++){var hp=getComputedStyle(hs[hi]).position,hr=hs[hi].getBoundingClientRect();if((hp==='fixed'||hp==='sticky')&&hr.top<=12&&hr.height>20&&hr.width>innerWidth*.6){M.nav=hs[hi];break}}}
 if(M.nav&&Y>200){var nr=M.nav.getBoundingClientRect(),no=parseFloat(getComputedStyle(M.nav).opacity);if(nr.bottom<=4||no<.05)M.navHid=1;else M.navShown=1}
 if(!M.big){M.big=[];var be=document.querySelectorAll('img,video,picture,canvas,[style*=background-image],[class*=image],[class*=media],[class*=video]'),seen=[];for(var bi=0;bi<be.length&&M.big.length<80;bi++){for(var bx=be[bi],lv=0;bx&&bx!==document.body&&lv<3;bx=bx.parentElement,lv++){if(seen.indexOf(bx)>=0)continue;seen.push(bx);try{var br=bx.getBoundingClientRect();if(br.width>=innerWidth*.3&&br.height>=160)M.big.push({e:bx,w:br.width,c:getComputedStyle(bx).clipPath})}catch(x){}}}}
 for(var bj=0;bj<M.big.length;bj++){var B=M.big[bj];if(B.ch)continue;try{var bw=B.e.getBoundingClientRect().width,bc=getComputedStyle(B.e).clipPath;if(bc!==B.c||Math.abs(bw-B.w)>B.w*.12){B.ch=1;M.grow=(M.grow||0)+1}}catch(x){}}}catch(e){}
if(phase!=='final')return M.order.length;
var out={libs:[],anims:[],transitions:[],keyframes:[],gsap:[],triggers:[],hints:{reveal:0,split:0,marquee:0,counter:0,typing:0,scramble:0,parallax:0,sticky:0,edges:0,video:0,canvas:0,accordion:0,hidenav:0,grow:0,blur:0,scrub:0,pointer:0,letters:0,stack:0,lottie:0,cursor:0}};
var G=window.gsap;var ST=window.ScrollTrigger;try{if(!ST&&G&&G.core&&G.core.globals)ST=G.core.globals().ScrollTrigger}catch(e){}
try{if(G)out.libs.push('GSAP');if(ST)out.libs.push('ScrollTrigger');if(window.SplitText||window.SplitType)out.libs.push('split text');if(window.Lenis||document.documentElement.classList.contains('lenis'))out.libs.push('Lenis smooth scroll');if(window.Webflow)out.libs.push('Webflow interactions');if(window.AOS||document.querySelector('[data-aos]'))out.libs.push('AOS');if(window.anime)out.libs.push('anime.js');if(window.Swiper)out.libs.push('Swiper');if(document.querySelector('[data-framer-name],[data-framer-component-type],[data-framer-appear-id]'))out.libs.push('Framer motion')}catch(e){}
// computed CSS: animations and transitions on transform, opacity, filter, clip-path, background
var tr={},trn=0,sc={},all=document.querySelectorAll('body *'),HOV='a,button,[role=button],input[type=submit],summary,[class*=btn],[class*=button],[class*=card],[class*=link],[class*=tile]';
for(var i=0;i<all.length&&i<4000;i++){try{var e=all[i],s=getComputedStyle(e);if(s.position==='sticky')out.hints.sticky++;
 if(s.animationName&&s.animationName!=='none'){var ns=lst(s.animationName),ds=lst(s.animationDuration),dl=lst(s.animationDelay),ts=lst(s.animationTimingFunction),its=lst(s.animationIterationCount);
  for(var j=0;j<ns.length;j++){if(ns[j]==='none')continue;var d=Math.round(ms(ds[j%ds.length])),dd=Math.round(ms(dl[j%dl.length]));var it=its[j%its.length];
   var ak='css-animation|'+ns[j]+'|'+hint(e)+'|'+d+'|'+dd;sc[ak]=(sc[ak]||0)+1;if(!M.anims[ak])add(ak,{src:'css-animation',name:ns[j].slice(0,40),target:hint(e),duration:d,delay:dd,easing:String(ts[j%ts.length]||'ease').slice(0,60),iterations:it==='infinite'?-1:(parseFloat(it)||1),phase:'style',count:1})}}
 if(s.transitionDuration&&s.transitionDuration!=='0s'){var ps=lst(s.transitionProperty),tds=lst(s.transitionDuration),tls=lst(s.transitionDelay),tes=lst(s.transitionTimingFunction);var hov=false;try{hov=e.matches(HOV)}catch(x){}
  for(var p=0;p<ps.length;p++){var pr=ps[p];if(!/^(all|transform|translate|scale|rotate|opacity|filter|clip-path|background|background-color|background-position|box-shadow)$/.test(pr))continue;var td=Math.round(ms(tds[p%tds.length]));if(td<=0)continue;
   var tk=hint(e)+'|'+pr+'|'+td;if(tr[tk]){tr[tk].count++;continue}if(trn>=40)continue;trn++;tr[tk]={target:hint(e),prop:pr,duration:td,delay:Math.round(ms(tls[p%tls.length])),easing:String(tes[p%tes.length]||'ease').slice(0,60),hover:hov,count:1};out.transitions.push(tr[tk])}}}catch(x){}}
for(var sk in sc){if(M.anims[sk])M.anims[sk].count=Math.max(M.anims[sk].count,sc[sk])}
// @keyframes from same-origin stylesheets (a cross-origin sheet throws on cssRules and is skipped)
function sm(k){if(!k)return '';var o=[];var st=k.style;if(st.transform)o.push(st.transform.slice(0,60));if(st.translate)o.push('translate '+st.translate.slice(0,30));if(st.opacity!=='')o.push('opacity '+st.opacity);return o.join(' ')}
function walk(rules,depth){if(!rules||depth>3)return;for(var r=0;r<rules.length&&out.keyframes.length<30;r++){var ru=rules[r];try{if(ru.type===7||(window.CSSKeyframesRule&&ru instanceof CSSKeyframesRule)){var ks=ru.cssRules,fr=null,to=ks[ks.length-1],props=[];for(var kk=0;kk<ks.length;kk++){if(/^(0%|from)$/.test(String(ks[kk].keyText).trim()))fr=ks[kk];if(/^(100%|to)$/.test(String(ks[kk].keyText).trim()))to=ks[kk]}
  for(var q=0;q<ks.length;q++){var st=ks[q].style;for(var z=0;z<st.length&&props.length<6;z++){if(props.indexOf(st[z])<0)props.push(st[z])}}
  if(!out.keyframes.some(function(k){return k.name===ru.name}))out.keyframes.push({name:String(ru.name).slice(0,40),from:sm(fr),to:sm(to),props:props})}else if(ru.cssRules)walk(ru.cssRules,depth+1)}catch(x){}}}
try{for(var sh=0;sh<document.styleSheets.length;sh++){var rs=null;try{rs=document.styleSheets[sh].cssRules}catch(x){rs=null}if(rs)walk(rs,0)}}catch(e){}
// GSAP tweens and ScrollTriggers
try{if(G&&G.globalTimeline&&G.globalTimeline.getChildren){var ch=G.globalTimeline.getChildren(true,true,false);for(var c=0;c<ch.length&&out.gsap.length<40;c++){try{var tw=ch[c],v=tw.vars||{};var keys=Object.keys(v).filter(function(k){return !/^(on[A-Z]|callbackScope|immediateRender|lazy|overwrite|id|data|paused|runBackwards|startAt|parent|defaults)/.test(k)}).slice(0,12);
  var tg=null;try{tg=tw.targets&&tw.targets()[0]}catch(x){}var ease=typeof v.ease==='string'?v.ease:(v.ease?'custom':'');if(!ease){try{var pp=tw.parent;while(pp&&!ease){if(pp.vars&&pp.vars.defaults&&typeof pp.vars.defaults.ease==='string')ease=pp.vars.defaults.ease;pp=pp.parent}}catch(x){}}
  var stg=v.stagger;var sv=typeof stg==='number'?stg:(stg&&typeof stg==='object'?(+stg.each||(+stg.amount||0)/4||0):undefined);var stv=v.scrollTrigger||tw.scrollTrigger;var par=tw.parent;try{while(!stv&&par&&par!==G.globalTimeline){stv=(par.vars&&par.vars.scrollTrigger)||par.scrollTrigger;par=par.parent}}catch(x){}
  var num=function(n){return typeof n==='number'&&isFinite(n)?n:(typeof n==='string'&&/^-?[\d.]+(px)?$/.test(n)?parseFloat(n):undefined)};
  var o={target:hint(tg),duration:Math.round((tw.duration?tw.duration():(+v.duration||0.5))*1000),delay:Math.round((tw.delay?tw.delay():(+v.delay||0))*1000),ease:ease||'power1.out',vars:keys,from:!!(v.runBackwards||v.startAt),scrollTrigger:!!stv};
  if(sv!==undefined)o.stagger=Math.round(sv*1000);var y=num(v.y);if(y===undefined&&v.yPercent!==undefined)y=num(v.yPercent);if(y!==undefined)o.y=y;var x2=num(v.x);if(x2===undefined&&v.xPercent!==undefined)x2=num(v.xPercent);if(x2!==undefined)o.x=x2;if(num(v.scale)!==undefined)o.scale=num(v.scale);var op=num(v.opacity!==undefined?v.opacity:v.autoAlpha);if(op!==undefined)o.opacity=op;
  if(v.repeat!==undefined)o.repeat=+v.repeat;if(stv&&typeof stv==='object'){var sc=stv.vars?stv.vars.scrub:stv.scrub;if(sc!==undefined)o.scrub=typeof sc==='number'?sc:!!sc}
  out.gsap.push(o)}catch(x){}}}}catch(e){}
try{if(ST&&ST.getAll){var sts=ST.getAll();for(var t2=0;t2<sts.length&&out.triggers.length<20;t2++){try{var S=sts[t2],sv2=S.vars||{};var tgt=S.trigger||sv2.trigger;if(typeof tgt==='string')tgt=document.querySelector(tgt);
  out.triggers.push({trigger:hint(tgt),start:typeof sv2.start==='string'?sv2.start.slice(0,30):(typeof S.start==='number'?Math.round(S.start)+'px':''),end:typeof sv2.end==='string'?sv2.end.slice(0,30):(typeof S.end==='number'?Math.round(S.end)+'px':''),scrub:typeof sv2.scrub==='number'?sv2.scrub:!!sv2.scrub,pin:!!(sv2.pin||S.pin),toggleActions:String(sv2.toggleActions||'').slice(0,40),animated:!!S.animation})}catch(x){}}}}catch(e){}
// hooks in the HTML that libraries animate
function q(sel){try{return document.querySelectorAll(sel).length}catch(e){return 0}}
out.hints.reveal=q('[data-aos],[data-scroll],[data-animate],[data-reveal],[data-sal],[data-framer-appear-id],[class*=reveal],[class*=fade-]');out.hints.split=q('.word,.char,.split-line,[class*=split-],[data-splitting]');out.hints.marquee=q('[class*=marquee],[class*=ticker],[data-marquee]');
out.hints.counter=q('[data-count],[data-counter],[data-countup],[class*=counter],[class*=count-up],[class*=countup]');out.hints.typing=q('[class*=typing],[class*=typewriter],[data-typing],[data-typed]');out.hints.scramble=q('[data-scramble],[class*=scramble]');out.hints.parallax=q('[data-parallax],[class*=parallax],[data-speed],[data-scroll-speed],[data-rellax-speed]');
try{var me=document.querySelectorAll('body *');for(var mi=0;mi<me.length&&mi<4000;mi++){var mcs=getComputedStyle(me[mi]);if(/gradient/.test(String(mcs.maskImage||mcs.webkitMaskImage||'')))out.hints.edges++}}catch(e){}
try{var vs=document.querySelectorAll('video');for(var vi=0;vi<vs.length;vi++){var vr=vs[vi].getBoundingClientRect();if(vr.width>=innerWidth*.5&&(vs[vi].autoplay||!vs[vi].paused)&&(vs[vi].muted||vs[vi].loop))out.hints.video++}}catch(e){}
try{var cvs=document.querySelectorAll('canvas');for(var cv=0;cv<cvs.length;cv++){var cr=cvs[cv].getBoundingClientRect();if(cr.width>=innerWidth*.5&&cr.height>=200)out.hints.canvas++}}catch(e){}
out.hints.accordion=q('details')+q('[class*=accordion] [aria-expanded],[class*=faq] [aria-expanded]');out.hints.hidenav=M.navHid?1:0;out.hints.grow=M.grow||0;
try{for(var bk in M.anims){var an=M.anims[bk];if(/blur\(/.test(String(an.from||'')))out.hints.blur+=an.count||1}}catch(e){}
try{(M.sc||[]).forEach(function(e){var k=e.__elS;if(k&&k.steps.length>=3&&/scale|rotate|blur/.test(k.st))out.hints.scrub++;else if(k&&k.steps.length>=3&&/translate/.test(k.st))out.hints.parallax++})}catch(e){}
try{var pts=(M.pt||[]).filter(function(e){return (M.sc||[]).indexOf(e)<0}),cur=pts.filter(function(e){var cs=getComputedStyle(e),r=e.getBoundingClientRect();return cs.position==='fixed'&&cs.pointerEvents==='none'&&r.width<120&&r.height<120});out.hints.cursor=cur.length?1:0;pts=pts.filter(function(e){return cur.indexOf(e)<0});if(pts.length>=2)out.hints.pointer=pts.length}catch(e){}
out.hints.lottie=q('lottie-player,dotlottie-player,[data-animation-type=lottie],[data-lottie],[data-src$=".json"],[data-src$=".lottie"]');
try{var lc=document.querySelectorAll('span,div'),per=new Map();for(var li=0;li<lc.length&&li<8000;li++){var le=lc[li],lt=le.textContent;if(le.children.length===0&&lt&&lt.trim().length===1&&le.parentElement){var pe=le.parentElement.parentElement||le.parentElement;per.set(pe,(per.get(pe)||0)+1)}}per.forEach(function(n){if(n>=8)out.hints.letters+=n})}catch(e){}
try{var sp=new Map(),sa=document.querySelectorAll('body *');for(var si=0;si<sa.length&&si<6000;si++){if(getComputedStyle(sa[si]).position==='sticky'&&sa[si].parentElement){var pp2=sa[si].parentElement;sp.set(pp2,(sp.get(pp2)||0)+1)}}sp.forEach(function(n){if(n>=3)out.hints.stack++})}catch(e){}
for(var a2=0;a2<M.order.length;a2++)out.anims.push(M.anims[M.order[a2]]);
return out}catch(err){return phase==='final'?null:0}})(${JSON.stringify(phase)})`;
}

/* ---------------- per-element entrance motion ---------------- */

/** How one group of elements enters on the reference: where it starts (a side and a distance), whether it fades or scales, how long it takes. Measured, not guessed:
 *  the page is read at load (below the fold, Framer-style appear effects sit in their hidden start state), 220 ms after each scroll stop (how far along they are),
 *  and at the end (which ones arrived). Hero entrances that already ran before the first read come from the Web Animations capture instead. */
export type CapturedEntrance = { target: string; from: "left" | "right" | "above" | "below" | "none"; distance: number; fade: boolean; scale?: number; duration?: number; count: number };

/** Runs inside the page (ES5, never throws). "snap" at load (before any scroll), "mid" about 220 ms after each scroll stop, "read" at the end (returns CapturedEntrance[]). */
export function entranceScript(phase: "snap" | "mid" | "read"): string {
  return String.raw`(function(phase){try{
var E=window.__elEnter||(window.__elEnter={els:[],t:0});
function hint(e){try{var c=String(e.getAttribute('class')||'').trim().split(/\s+/)[0]||'';return (e.tagName.toLowerCase()+(c?'.'+c.slice(0,28):'')).slice(0,40)}catch(x){return ''}}
function st(e){var s=getComputedStyle(e),tx=0,ty=0,sc=1;var tr=s.translate;if(tr&&tr!=='none'){var p=tr.split(/\s+/);tx=parseFloat(p[0])||0;ty=parseFloat(p[1])||0}
 var m=s.transform;if(m&&m!=='none'){var mm=/^matrix\(([^)]+)\)/.exec(m);if(mm){var a=mm[1].split(',');sc=parseFloat(a[0])||1;tx+=parseFloat(a[4])||0;ty+=parseFloat(a[5])||0}else{var m3=/^matrix3d\(([^)]+)\)/.exec(m);if(m3){var b=m3[1].split(',');sc=parseFloat(b[0])||1;tx+=parseFloat(b[12])||0;ty+=parseFloat(b[13])||0}}}
 return {tx:tx,ty:ty,sc:sc,op:parseFloat(s.opacity)}}
function away(s){return Math.abs(s.tx)>3||Math.abs(s.ty)>3||Math.abs(s.sc-1)>.02||s.op<.95}
function inview(e){var r=e.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight}
if(phase==='snap'){var all=document.querySelectorAll('body *');for(var i=0;i<all.length&&i<3000&&E.els.length<500;i++){var e=all[i];try{var r=e.getBoundingClientRect();if(r.width<16||r.height<10)continue;var s=st(e);if(!away(s))continue;E.els.push({e:e,pre:s,mid:null})}catch(x){}}return E.els.length}
if(phase==='mid'){E.els.forEach(function(o){try{if(!o.mid&&inview(o.e))o.mid=st(o.e)}catch(x){}});return 1}
var g={};E.els.forEach(function(o){try{var en=st(o.e);if(away(en))return;var p=o.pre,dx=p.tx,dy=p.ty,side='none',dist=0;
 if(Math.abs(dx)>=Math.abs(dy)&&Math.abs(dx)>3){side=dx<0?'left':'right';dist=Math.abs(dx)}else if(Math.abs(dy)>3){side=dy<0?'above':'below';dist=Math.abs(dy)}
 var dur;if(o.mid){var q=dist>3?1-(Math.abs(side==='left'||side==='right'?o.mid.tx:o.mid.ty)/dist):(p.op<.95?(o.mid.op-p.op)/Math.max(.05,1-p.op):-1);if(q>.05&&q<.95)dur=Math.max(300,Math.min(2400,Math.round(220/q/50)*50))}
 var k=hint(o.e)+'|'+side+'|'+Math.round(dist/10)*10+'|'+(p.op<.95?1:0);
 var r=g[k];if(!r){r=g[k]={target:hint(o.e),from:side,distance:Math.round(dist/5)*5,fade:p.op<.95,count:0,ds:[]};if(Math.abs(p.sc-1)>.02)r.scale=Math.round(p.sc*100)/100}r.count++;if(dur)r.ds.push(dur)}catch(x){}});
var out=[];for(var k2 in g){var r2=g[k2];if(r2.ds.length){r2.ds.sort(function(a,b){return a-b});r2.duration=r2.ds[Math.floor(r2.ds.length/2)]}delete r2.ds;out.push(r2)}
out.sort(function(a,b){return b.count-a.count});return out.slice(0,40)}catch(err){return phase==='read'?[]:0}})(${JSON.stringify(phase)})`;
}

/** The entrances as plain sentences for the build prompt: which side, how far, fade, how long, and which kit attribute reproduces it. */
export function entranceLines(en: CapturedEntrance[] | undefined, max = 14): string[] {
  const rows = (en ?? []).filter((e) => e.from !== "none" || e.fade || e.scale).slice(0, max);
  return rows.map((e) => {
    const side = e.from === "left" ? "slides in from the left" : e.from === "right" ? "slides in from the right" : e.from === "below" ? "rises up from below" : e.from === "above" ? "drops in from above" : e.scale ? "scales in" : "fades in";
    const attr = e.from === "left" ? "left" : e.from === "right" ? "right" : e.from === "below" ? "down" : e.from === "above" ? "up" : "";
    const how = attr ? `data-from="${attr}" data-dist="${e.distance}"` : `data-reveal="${e.scale ? "scale" : "fade"}"`;
    return `${e.target} (${e.count} element${e.count > 1 ? "s" : ""}) ${side}${e.distance ? ` by ${e.distance}px` : ""}${e.fade && e.from !== "none" ? " while fading" : ""}${e.duration ? `, about ${e.duration}ms` : ""}: use ${how}`;
  });
}

/** Joins two captures of one page (for example a load capture and an after-scroll capture), without duplicates. */
export function mergeCaptured(a: CapturedMotion | null | undefined, b: CapturedMotion | null | undefined): CapturedMotion | null {
  if (!a) return b ?? null; if (!b) return a;
  const uniq = <T>(xs: T[], key: (x: T) => string, cap: number) => { const seen = new Set<string>(); return xs.filter((x) => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, cap); };
  const hints = { ...a.hints }; for (const k of Object.keys(hints) as (keyof CapturedHints)[]) hints[k] = Math.max(a.hints[k] ?? 0, b.hints?.[k] ?? 0);
  return {
    libs: [...new Set([...a.libs, ...b.libs])],
    anims: uniq([...a.anims, ...b.anims], (x) => `${x.src}|${x.name}|${x.target}|${x.duration}|${x.delay}`, 60),
    transitions: uniq([...a.transitions, ...b.transitions], (x) => `${x.target}|${x.prop}|${x.duration}`, 40),
    keyframes: uniq([...a.keyframes, ...b.keyframes], (x) => x.name, 30),
    gsap: uniq([...a.gsap, ...b.gsap], (x) => JSON.stringify(x), 40),
    triggers: uniq([...a.triggers, ...b.triggers], (x) => JSON.stringify(x), 20),
    hints, hovers: [...new Set([...(a.hovers ?? []), ...(b.hovers ?? [])])],
    entrances: uniq([...(a.entrances ?? []), ...(b.entrances ?? [])], (x) => `${x.target}|${x.from}|${x.distance}|${x.fade}`, 40),
  };
}

/* ---------------- the theme ---------------- */

export type MotionKind = "reveal" | "stagger" | "parallax" | "marquee" | "counter" | "typing" | "scramble" | "hover" | "loop" | "pin" | "split-text" | "edges" | "hide-nav" | "video-bg" | "grow" | "canvas-bg" | "accordion" | "blur-in" | "scrub" | "pointer" | "letters" | "stack" | "lottie" | "cursor" | "other";
export type MotionTrigger = "load" | "scroll" | "hover" | "loop";
export type MotionEffect = { id: string; kind: MotionKind; trigger: MotionTrigger; duration: number; delay: number; easing: string; distance?: number; selectorHint?: string; observed: string };
export type MotionTheme = {
  source: "reference" | "client" | "default"; libraries: string[];
  durations: { fast: number; base: number; slow: number }; easings: { standard: string; emphasis: string }; effects: MotionEffect[]; /** how each group of elements enters on the reference (side, distance, fade, time) */ entrances?: CapturedEntrance[];
};

export const DEFAULT_DURATIONS = { fast: 180, base: 400, slow: 700 } as const;
export const DEFAULT_EASINGS = { standard: "cubic-bezier(0.22, 1, 0.36, 1)", emphasis: "cubic-bezier(0.65, 0, 0.35, 1)" } as const;
export const MOTION_THEME_LINK = `<link rel="stylesheet" href="css/theme.css">`;

const bez = (...n: number[]) => `cubic-bezier(${n.join(", ")})`;
// GSAP's eases as CSS curves (the usual equivalents: power1 = quad, power2 = cubic, power3 = quart, power4 = quint)
const GSAP_EASES: Record<string, Record<"in" | "out" | "inout", string>> = {
  power1: { in: bez(0.11, 0, 0.5, 0), out: bez(0.5, 1, 0.89, 1), inout: bez(0.45, 0, 0.55, 1) },
  power2: { in: bez(0.32, 0, 0.67, 0), out: bez(0.33, 1, 0.68, 1), inout: bez(0.65, 0, 0.35, 1) },
  power3: { in: bez(0.5, 0, 0.75, 0), out: bez(0.25, 1, 0.5, 1), inout: bez(0.76, 0, 0.24, 1) },
  power4: { in: bez(0.64, 0, 0.78, 0), out: bez(0.22, 1, 0.36, 1), inout: bez(0.83, 0, 0.17, 1) },
  sine: { in: bez(0.12, 0, 0.39, 0), out: bez(0.61, 1, 0.88, 1), inout: bez(0.37, 0, 0.63, 1) },
  expo: { in: bez(0.7, 0, 0.84, 0), out: bez(0.16, 1, 0.3, 1), inout: bez(0.87, 0, 0.13, 1) },
  circ: { in: bez(0.55, 0, 1, 0.45), out: bez(0, 0.55, 0.45, 1), inout: bez(0.85, 0, 0.15, 1) },
  back: { in: bez(0.36, 0, 0.66, -0.56), out: bez(0.34, 1.56, 0.64, 1), inout: bez(0.68, -0.6, 0.32, 1.6) },
};
const ALIAS: Record<string, string> = { quad: "power1", cubic: "power2", quart: "power3", quint: "power4", strong: "power4", elastic: "back", bounce: "back" };

/** A GSAP ease name ("power2.out", "expo.inOut", "Power3.easeOut", "none") as a CSS timing function; unknown and custom eases give the default curve. */
export function gsapEase(name: string | undefined | null): string {
  const s = String(name ?? "").trim().toLowerCase();
  if (!s) return GSAP_EASES.power1.out;   // GSAP's own default
  if (s === "none" || s === "linear" || /^linear\./.test(s)) return "linear";
  const m = /^([a-z]+?)(\d)?(?:\.|$)(?:ease)?(inout|in|out)?/.exec(s.replace(/\(.*$/, ""));
  if (!m) return DEFAULT_EASINGS.standard;
  let fam = m[1] + (m[2] ?? ""); fam = ALIAS[fam] ?? fam; if (fam === "power0") return "linear";
  const curves = GSAP_EASES[fam]; if (!curves) return DEFAULT_EASINGS.standard;
  return curves[(m[3] as "in" | "out" | "inout" | undefined) ?? "out"];
}

const KEYWORD_EASES: Record<string, string> = { ease: bez(0.25, 0.1, 0.25, 1), "ease-in": bez(0.42, 0, 1, 1), "ease-out": bez(0, 0, 0.58, 1), "ease-in-out": bez(0.42, 0, 0.58, 1) };
/** A CSS timing function in one spelling, so the same curve is counted once. */
export function cssEase(e: string | undefined | null): string {
  const s = String(e ?? "").trim().toLowerCase();
  if (!s) return KEYWORD_EASES.ease;
  if (KEYWORD_EASES[s]) return KEYWORD_EASES[s];
  if (s === "linear") return "linear";
  const m = /^cubic-bezier\(([^)]*)\)$/.exec(s);
  if (m) { const n = m[1].split(",").map((x) => parseFloat(x)); if (n.length === 4 && n.every((x) => Number.isFinite(x))) return bez(...n.map((x) => +x.toFixed(3))); }
  // Framer writes springs as long linear(...) curves; the page script caps each easing at 60 characters, so they arrive cut off and are not valid CSS.
  // A spring settles fast and soft, so it becomes the emphasis curve; any other function that is cut off or unknown falls back to "ease".
  if (/^linear\(/.test(s)) return /\)$/.test(s) && s.length <= 400 ? s : bez(0.22, 1, 0.36, 1);
  if (/^steps\(\s*\d+(\s*,\s*[a-z-]+)?\s*\)$/.test(s)) return s;
  return KEYWORD_EASES.ease;
}

/** How far a summarised transform moves ("translateY(40px)", "translate3d(0px, 40px, 0px)", "matrix(1, 0, 0, 1, 0, 40)", "translate 0px 40px"). */
export function distanceOf(t: string | undefined): number | undefined {
  const s = t ?? ""; let m: RegExpExecArray | null;
  const px = (v: string) => { const n = parseFloat(v); return Number.isFinite(n) && n !== 0 ? Math.round(Math.abs(n)) : undefined; };
  if ((m = /translateY\(\s*(-?[\d.]+)px/i.exec(s))) return px(m[1]);
  if ((m = /translateX\(\s*(-?[\d.]+)px/i.exec(s))) return px(m[1]);
  if ((m = /translate(?:3d)?\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px/i.exec(s))) return px(m[2]) ?? px(m[1]);
  if ((m = /matrix\(\s*[^,]+,[^,]+,[^,]+,[^,]+,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)/i.exec(s))) return px(m[2]) ?? px(m[1]);
  if ((m = /translate\s+(-?[\d.]+)px(?:\s+(-?[\d.]+)px)?/i.exec(s))) return (m[2] ? px(m[2]) : undefined) ?? px(m[1]);
  return undefined;
}

type Raw = Omit<MotionEffect, "id"> & { weight: number; measured: boolean };
const KIND_DEFAULTS: Record<MotionKind, { trigger: MotionTrigger; duration: number; easing?: string }> = {
  reveal: { trigger: "scroll", duration: 600 }, stagger: { trigger: "scroll", duration: 600 }, "split-text": { trigger: "load", duration: 800 },
  parallax: { trigger: "scroll", duration: 0, easing: "linear" }, marquee: { trigger: "loop", duration: 30000, easing: "linear" }, counter: { trigger: "scroll", duration: 1200 },
  typing: { trigger: "scroll", duration: 1500, easing: "linear" }, scramble: { trigger: "hover", duration: 550, easing: "linear" }, hover: { trigger: "hover", duration: 200 },
  loop: { trigger: "loop", duration: 6000, easing: "ease-in-out" }, pin: { trigger: "scroll", duration: 0, easing: "linear" }, other: { trigger: "load", duration: 400 },
  edges: { trigger: "loop", duration: 0, easing: "linear" }, "hide-nav": { trigger: "scroll", duration: 400 }, "video-bg": { trigger: "loop", duration: 0, easing: "linear" },
  grow: { trigger: "scroll", duration: 0, easing: "linear" }, "canvas-bg": { trigger: "loop", duration: 0, easing: "linear" }, accordion: { trigger: "hover", duration: 350 },
  "blur-in": { trigger: "scroll", duration: 800 }, scrub: { trigger: "scroll", duration: 0, easing: "linear" }, pointer: { trigger: "hover", duration: 0, easing: "linear" },
  letters: { trigger: "scroll", duration: 900 }, stack: { trigger: "scroll", duration: 0, easing: "linear" }, lottie: { trigger: "loop", duration: 0, easing: "linear" }, cursor: { trigger: "hover", duration: 0, easing: "linear" },
};

const SPLIT_RE = /\b(word|words|char|chars|letter|letters|split|line-inner|split-line)\b|^span\.(w|c|l)\b/i;
const kfOf = (c: CapturedMotion, name: string) => c.keyframes.find((k) => k.name === name);

/** Each captured animation, transition, tween and trigger as one raw effect of a known kind. */
function classify(c: CapturedMotion): Raw[] {
  const out: Raw[] = [];
  const push = (r: Omit<Raw, "measured"> & { measured?: boolean }) => out.push({ measured: true, ...r });
  // css animations, transitions seen running, Web Animations
  const groups = new Map<string, CapturedAnim[]>();
  for (const a of c.anims) { if (a.duration <= 0 && a.iterations !== -1) continue; const k = `${a.src}|${a.src === "css-transition" ? a.target : a.name || a.target}|${a.duration}`; groups.set(k, [...(groups.get(k) ?? []), a]); }
  for (const g of groups.values()) {
    const a = g[0]; const kf = a.src === "css-animation" ? kfOf(c, a.name) : undefined;
    // a transition group holds one record per property (opacity, transform) of the same elements
    const names = [...new Set(g.map((x) => x.name))];
    const from = g.map((x) => x.from).find((x) => distanceOf(x) !== undefined) || a.from || kf?.from || ""; const to = a.to || kf?.to || ""; const name = `${names.join(" ")} ${a.target}`;
    const delays = [...new Set(g.map((x) => x.delay))].sort((p, q) => p - q); const count = Math.max(1, Math.round(g.reduce((n, x) => n + x.count, 0) / names.length));
    const easing = cssEase(a.easing); const dist = distanceOf(from) ?? distanceOf(a.src === "css-animation" ? "" : to);
    const what = a.src === "css-animation" ? `CSS animation "${a.name}"` : a.src === "css-transition" ? `CSS transition on ${names.join(", ")}` : "Web Animation";
    const fromTo = from || to ? ` (${from || "-"} to ${to || "-"})` : "";
    let kind: MotionKind; let trigger: MotionTrigger;
    if (a.iterations === -1) {
      trigger = "loop";
      kind = /marquee|ticker|scroll-x|slide-x|logos?-|infinite-?scroll|loop-x/i.test(name) || /translateX\(\s*-?\d+(\.\d+)?%|translate3d\(\s*-?\d+(\.\d+)?%/i.test(to) ? "marquee"
        : /typ|caret|cursor|blink/i.test(name) ? "typing" : "loop";
    } else {
      trigger = a.phase === "load" ? "load" : a.phase === "scroll" ? "scroll" : /aos|reveal|scroll|inview|in-view|animate|appear|sal-/i.test(name) || c.hints.reveal > 0 ? "scroll" : "load";
      kind = SPLIT_RE.test(a.target) || /split|word|char|letter/i.test(a.name) ? "split-text" : /typ/i.test(a.name) ? "typing" : delays.length >= 3 ? "stagger" : "reveal";
      if (a.src === "css-transition" && !/opacity|transform|translate|scale|clip|filter|all/i.test(names.join(" "))) continue;
    }
    const step = delays.length >= 3 ? Math.round((delays[delays.length - 1] - delays[0]) / (delays.length - 1)) : 0;
    push({ kind, trigger, duration: a.duration, delay: delays[0] ?? 0, easing, distance: dist, selectorHint: a.target || undefined, weight: count,
      observed: `${what}${fromTo}, ${a.duration}ms${a.iterations === -1 ? " looping" : ""}, ${easing}, on ${count} element(s)${a.target ? ` such as ${a.target}` : ""}${step ? `, one after another ${step}ms apart` : ""}` });
  }
  // gsap tweens
  for (const t of c.gsap) {
    const v = new Set(t.vars); const loop = t.repeat === -1; const moves = ["y", "x", "yPercent", "xPercent", "opacity", "autoAlpha", "scale", "rotation", "rotate", "clipPath"].some((k) => v.has(k));
    let kind: MotionKind;
    if (loop && (v.has("x") || v.has("xPercent"))) kind = "marquee";
    else if (loop) kind = "loop";
    else if (t.scrub && (v.has("y") || v.has("yPercent") || v.has("x") || v.has("scale") || v.has("backgroundPosition"))) kind = "parallax";
    else if (v.has("scrambleText")) kind = "scramble";
    else if (v.has("text")) kind = "typing";
    else if (v.has("innerText") || v.has("textContent") || v.has("snap")) kind = "counter";
    else if (SPLIT_RE.test(t.target)) kind = "split-text";
    else if (t.stagger) kind = "stagger";
    else if (moves) kind = "reveal";
    else kind = "other";
    const trigger: MotionTrigger = loop ? "loop" : t.scrollTrigger ? "scroll" : "load";
    const dist = t.y !== undefined && t.y !== 0 ? Math.round(Math.abs(t.y)) : t.x !== undefined && t.x !== 0 ? Math.round(Math.abs(t.x)) : undefined;
    push({ kind, trigger, duration: kind === "parallax" ? 0 : t.duration, delay: t.delay, easing: gsapEase(t.ease), distance: kind === "marquee" ? undefined : dist, selectorHint: t.target || undefined, weight: 1,
      observed: `GSAP ${t.from ? "from" : "to"} tween (${t.vars.join(", ")}), ${t.duration}ms, ease ${t.ease}${t.stagger ? `, stagger ${t.stagger}ms` : ""}${t.scrollTrigger ? `, ScrollTrigger${t.scrub !== undefined && t.scrub !== false ? ` scrub ${t.scrub}` : ""}` : ""}${t.target ? `, on ${t.target}` : ""}` });
  }
  for (const s of c.triggers) {
    if (s.pin) push({ kind: "pin", trigger: "scroll", duration: 0, delay: 0, easing: "linear", selectorHint: s.trigger || undefined, weight: 1, measured: false,
      observed: `ScrollTrigger pins ${s.trigger || "a section"} from "${s.start}" to "${s.end}"${s.scrub !== false ? `, scrubbed (${s.scrub})` : ""}` });
    else if (s.scrub !== false && !s.animated) push({ kind: "parallax", trigger: "scroll", duration: 0, delay: 0, easing: "linear", selectorHint: s.trigger || undefined, weight: 1, measured: false,
      observed: `ScrollTrigger scrubbed by scroll on ${s.trigger || "a section"} (${s.start} to ${s.end})` });
  }
  // declared transitions: hovers, and reveal hooks of libraries such as AOS
  // a card whose transition was seen running while scrolling is a scroll reveal, not a hover
  const revealed = new Set(c.anims.filter((a) => a.src === "css-transition" && a.phase !== "style").map((a) => a.target));
  const hov = new Map<string, CapturedTransition[]>();
  for (const t of c.transitions) {
    if (t.hover && revealed.has(t.target) && !/^(a|button|summary|input)\b/.test(t.target)) continue;
    if (t.hover) { const k = `${t.duration}|${cssEase(t.easing)}`; hov.set(k, [...(hov.get(k) ?? []), t]); continue; }
    if (/aos|reveal|fade|animate|inview|in-view|appear|sal-/i.test(t.target) && /all|opacity|transform|translate/.test(t.prop))
      push({ kind: "reveal", trigger: "scroll", duration: t.duration, delay: t.delay, easing: cssEase(t.easing), selectorHint: t.target, weight: t.count, observed: `CSS transition on ${t.prop}, ${t.duration}ms, ${cssEase(t.easing)}, on ${t.count} element(s) such as ${t.target}` });
  }
  for (const g of hov.values()) {
    const t = g[0]; const props = [...new Set(g.map((x) => x.prop))]; const n = g.reduce((s, x) => s + x.count, 0);
    push({ kind: "hover", trigger: "hover", duration: t.duration, delay: t.delay, easing: cssEase(t.easing), selectorHint: t.target, weight: n, observed: `hover transition on ${props.join(", ")}, ${t.duration}ms, ${cssEase(t.easing)}, on ${n} control(s) such as ${[...new Set(g.map((x) => x.target))].slice(0, 3).join(", ")}` });
  }
  const changes = (c.hovers ?? []).filter((h) => !/no change/.test(h));
  if (changes.length) {
    const h = out.find((r) => r.kind === "hover");
    if (h) h.observed += `; under the pointer: ${changes.join("; ")}`;
    else push({ kind: "hover", trigger: "hover", duration: KIND_DEFAULTS.hover.duration, delay: 0, easing: DEFAULT_EASINGS.standard, weight: changes.length, measured: false, observed: `under the pointer: ${changes.join("; ")} (timing not observed)` });
  }
  // hooks marked in the HTML whose timing was not seen
  const HINT_KIND: [keyof CapturedHints, MotionKind, string][] = [["reveal", "reveal", "scroll-reveal"], ["split", "split-text", "split text"], ["marquee", "marquee", "marquee"], ["counter", "counter", "counter"], ["typing", "typing", "typing"], ["scramble", "scramble", "scramble"], ["parallax", "parallax", "parallax"],
    ["edges", "edges", "a soft fade at the ends of a scrolling strip (gradient mask)"], ["hidenav", "hide-nav", "a menu that slides away while scrolling down"], ["video", "video-bg", "a muted looping background video"],
    ["grow", "grow", "a big picture that grows (clip or size) with the scroll"], ["canvas", "canvas-bg", "a moving drawn or shader background (canvas)"], ["accordion", "accordion", "questions that open and close"],
    ["blur", "blur-in", "entrances that come into focus (blur to sharp)"], ["scrub", "scrub", "elements whose size, turn or blur follows the scroll"], ["pointer", "pointer", "layers that drift with the mouse"],
    ["letters", "letters", "headings that come in letter by letter"], ["stack", "stack", "cards that pile up while scrolling (sticky stack)"],
    ["lottie", "lottie", "Lottie animations (After Effects exports)"], ["cursor", "cursor", "a custom cursor that follows the mouse"]];
  for (const [h, kind, label] of HINT_KIND) {
    const n = c.hints?.[h] ?? 0; if (!n || out.some((r) => r.kind === kind || (kind === "reveal" && r.kind === "stagger"))) continue;
    const d = KIND_DEFAULTS[kind];
    out.push({ kind, trigger: d.trigger, duration: d.duration, delay: 0, easing: d.easing ? cssEase(d.easing) : DEFAULT_EASINGS.standard, weight: n, measured: false, observed: `${n} element(s) marked for ${label} in the page (timing not observed, default used)` });
  }
  return out;
}

const round10 = (n: number) => Math.max(0, Math.round(n / 10) * 10);
const pct = (xs: number[], p: number) => xs[Math.min(xs.length - 1, Math.max(0, Math.round((xs.length - 1) * p)))];

function pickDurations(raws: Raw[]): MotionTheme["durations"] | null {
  const xs: number[] = [];
  for (const r of raws) if (r.measured && r.duration > 0 && r.duration <= 3000 && !["loop", "marquee", "pin", "parallax"].includes(r.kind)) for (let i = 0; i < Math.min(5, Math.max(1, r.weight)); i++) xs.push(r.duration);
  if (!xs.length) return null; xs.sort((a, b) => a - b);
  const base = round10(pct(xs, 0.5)); let fast = round10(pct(xs, 0.15)), slow = round10(pct(xs, 0.85));
  if (fast >= base) fast = round10(Math.max(80, base * 0.5)); if (slow <= base) slow = round10(base * 1.6);
  if (fast >= base) fast = round10(base * 0.5);
  return { fast, base, slow };
}

function pickEasings(raws: Raw[]): MotionTheme["easings"] | null {
  const n = new Map<string, number>();
  for (const r of raws) if (r.measured && r.easing && r.easing !== "linear" && !/^steps/.test(r.easing) && !["loop", "marquee"].includes(r.kind)) n.set(r.easing, (n.get(r.easing) ?? 0) + Math.min(5, Math.max(1, r.weight)) * (r.kind === "hover" ? 0.5 : 1));   // hovers count half: the standard curve is the one the page moves with
  const top = [...n].sort((a, b) => b[1] - a[1]).map(([e]) => e); if (!top.length) return null;
  const standard = top[0]; const emphasis = top[1] ?? (standard === DEFAULT_EASINGS.emphasis ? DEFAULT_EASINGS.standard : DEFAULT_EASINGS.emphasis);
  return { standard, emphasis };
}

/** Which kind of effect a client's words name ("staggered cards", "word-by-word heading", "hover lift", ...); "other" when none fits. */
export function kindOfWords(s: string): MotionKind {
  const RULES: [RegExp, MotionKind][] = [[/stagger|one after another|cascade/i, "stagger"], [/letter by letter|per letter|each letter/i, "letters"], [/word|letter|split|text reveal|char/i, "split-text"], [/scramble/i, "scramble"], [/typing|typewriter/i, "typing"],
    [/parallax/i, "parallax"], [/marquee|ticker|scrolling strip|logo strip/i, "marquee"], [/count/i, "counter"], [/sticky|stepper|steps|pin/i, "pin"], [/hover|lift|tilt/i, "hover"],
    [/fade(d|s)? (the )?(edge|end|side)s?|edge fade|soft edges?/i, "edges"], [/hid(e|es|ing) (the )?(menu|nav|header)|(menu|nav|header) (that )?hides/i, "hide-nav"], [/video (background|hero|banner)|background video/i, "video-bg"],
    [/grow|expand(s|ing)? (picture|image|photo)|zoom(s|ing)? out on scroll/i, "grow"], [/shader|wave|flowing lines|lines background|canvas/i, "canvas-bg"], [/faq|accordion|question/i, "accordion"], [/blur|focus/i, "blur-in"], [/letter by letter|per letter|each letter|character/i, "letters"],
    [/lottie|after effects/i, "lottie"], [/custom cursor|cursor (dot|follower)|follows the cursor/i, "cursor"], [/stack(ed|ing)? cards|cards? (that )?(pile|stack)/i, "stack"], [/follow(s|ing)? the (mouse|cursor|pointer)|mouse (parallax|move)/i, "pointer"], [/scroll(-| )?(linked|scrub|driven)|scales? (up |down )?(on|with) scroll|rotates? (on|with) scroll/i, "scrub"],
    [/float|bob|pulse|spin|orbit|loop/i, "loop"], [/fade|reveal|rise|entrance|slide/i, "reveal"]];
  return RULES.find(([re]) => re.test(s))?.[1] ?? "other";
}

/** Turns captured motion into the theme; the client's motion rules (clienttheme.ts) win: "none", only, never and speed. */
export function motionThemeFrom(captured: CapturedMotion | null | undefined, clientMotion?: ClientTheme["motion"] | null): MotionTheme {
  const raws = captured ? classify(captured) : [];
  const durations = pickDurations(raws); const easings = pickEasings(raws);
  // one effect per kind, trigger and timing, the most seen first
  const groups = new Map<string, Raw>();
  for (const r of raws) {
    const k = `${r.kind}|${r.trigger}|${Math.round(r.duration / 50)}|${r.easing}`; const g = groups.get(k);
    if (!g) { groups.set(k, { ...r }); continue; }
    g.weight += r.weight; if (g.distance === undefined) g.distance = r.distance; if (g.observed.length < 400 && !g.observed.includes(r.observed)) g.observed += `; ${r.observed}`;
  }
  let effects = [...groups.values()].sort((a, b) => b.weight - a.weight).slice(0, 24);
  let theme: MotionTheme = {
    source: raws.length ? "reference" : "default", libraries: [...(captured?.libs ?? [])],
    durations: durations ?? { ...DEFAULT_DURATIONS }, easings: easings ?? { ...DEFAULT_EASINGS }, effects: [],
  };
  const cm = clientMotion; const clientSays = !!cm && (!!cm.overall.trim() || !!cm.speed.trim() || cm.use.length > 0 || cm.never.length > 0);
  if (cm && clientSays) {
    theme.source = "client";
    const factor = /fast|quick|snappy|brisk/i.test(cm.speed) ? 0.7 : /slow|calm|gentle|relaxed|soft/i.test(cm.speed) ? 1.4 : 1;
    if (factor !== 1) {
      theme.durations = { fast: round10(theme.durations.fast * factor), base: round10(theme.durations.base * factor), slow: round10(theme.durations.slow * factor) };
      effects = effects.map((e) => ({ ...e, duration: round10(e.duration * factor), delay: round10(e.delay * factor) }));
    }
    if (/none/i.test(cm.overall)) effects = effects.filter((e) => e.kind === "hover");
    else {
      const never = new Set<MotionKind>(cm.never.map(kindOfWords).filter((k) => k !== "other")); effects = effects.filter((e) => !never.has(e.kind));
      const use = cm.use.map((u) => ({ u, k: kindOfWords(u) }));
      if (cm.only) { const keep = new Set<MotionKind>(use.map((x) => x.k)); effects = effects.filter((e) => keep.has(e.kind)); }
      for (const { u, k } of use) {
        if (never.has(k) || (k !== "other" && effects.some((e) => e.kind === k))) continue;
        const d = KIND_DEFAULTS[k];
        effects.push({ kind: k, trigger: d.trigger, duration: round10(d.duration * factor), delay: 0, easing: d.easing ? cssEase(d.easing) : theme.easings.standard, weight: 0, measured: false, observed: `the client asked for "${u}"` });
      }
    }
  }
  const per = new Map<string, number>();
  theme = { ...theme, effects: effects.map((r) => {
    const n = (per.get(r.kind) ?? 0) + 1; per.set(r.kind, n);
    const e: MotionEffect = { id: `${r.kind}-${n}`, kind: r.kind, trigger: r.trigger, duration: Math.round(r.duration), delay: Math.round(r.delay), easing: r.easing || theme.easings.standard, observed: r.observed.slice(0, 500) };
    if (r.distance !== undefined) e.distance = r.distance; if (r.selectorHint) e.selectorHint = r.selectorHint;
    return e;
  }) };
  const ent = (captured?.entrances ?? []).filter((e) => e.from !== "none" || e.fade || e.scale);
  if (ent.length && !(cm && /none/i.test(cm.overall))) theme.entrances = ent.slice(0, 30);
  return theme;
}

/* ---------------- files, prompt, check ---------------- */

const nearestToken = (t: MotionTheme, ms: number) => { const d = t.durations; const c: [string, number][] = [["--dur-fast", d.fast], ["--dur-base", d.base], ["--dur-slow", d.slow]]; return c.sort((a, b) => Math.abs(a[1] - ms) - Math.abs(b[1] - ms))[0][0]; };

/** theme/motion.json (the theme as data, for the editor) and css/theme.css (tokens, the client's colours and type when given, kit timing, reduced motion). Plain text files. */
export function motionThemeFiles(theme: MotionTheme, clientTheme?: ClientTheme | null): DraftFile[] {
  const v: string[] = [`  --dur-fast: ${theme.durations.fast}ms;`, `  --dur-base: ${theme.durations.base}ms;`, `  --dur-slow: ${theme.durations.slow}ms;`, `  --ease-standard: ${theme.easings.standard};`, `  --ease-emphasis: ${theme.easings.emphasis};`];
  if (clientTheme) {
    for (const [k, val] of colourTokens(clientTheme)) v.push(`  ${k}: ${val};`);
    const fam = (s: string) => s.split(",").map((x) => x.trim().replace(/^["']|["']$/g, "")).filter(Boolean).map((x) => (/\s/.test(x) && !/^(serif|sans-serif|monospace|system-ui)$/.test(x) ? `"${x}"` : x)).join(", ");
    if (clientTheme.headingFont) v.push(`  --font-heading: ${fam(clientTheme.headingFont)};`);
    if (clientTheme.bodyFont || clientTheme.headingFont) v.push(`  --font-body: ${fam(clientTheme.bodyFont || clientTheme.headingFont)};`);
    if (/^\d{3}$/.test(clientTheme.headingWeight.trim())) v.push(`  --heading-weight: ${clientTheme.headingWeight.trim()};`);
    const r = /(\d+(?:\.\d+)?)(px|rem|em)?/.exec(clientTheme.radius); if (r) v.push(`  --radius: ${r[1]}${r[2] ?? "px"};`);
  }
  const extra: string[] = [];
  const reveal = theme.effects.find((e) => e.kind === "reveal" || e.kind === "stagger");
  if (reveal) {
    extra.push(`/* the kit's reveals (data-reveal, data-stagger) with the reference's timing */`, `.js [data-reveal]{transition-duration:var(${nearestToken(theme, reveal.duration)});transition-timing-function:var(--ease-standard)}`);
    if (reveal.distance && reveal.distance <= 160) extra.push(`.js [data-reveal=rise]{transform:translateY(${reveal.distance}px)}`);
  }
  const marquee = theme.effects.find((e) => e.kind === "marquee" && e.duration >= 4000);
  if (marquee) extra.push(`[data-marquee].is-running .marquee-track{animation-duration:${Math.round(marquee.duration / 1000)}s}`);
  const css = [
    `/* Theme tokens: motion ${theme.source === "reference" ? "read from the reference's real animations" : theme.source === "client" ? "from the client's theme" : "defaults"} (theme/motion.json). Load after css/kit.css and before css/style.css; time every transition and animation with these. */`,
    `:root{`, ...v, `}`, ...extra,
    `@media (prefers-reduced-motion: reduce){`, `  :root{--dur-fast:0ms;--dur-base:0ms;--dur-slow:0ms}`,
    `  *,*::before,*::after{animation-duration:.01ms !important;animation-iteration-count:1 !important;transition-duration:.01ms !important;scroll-behavior:auto !important}`, `}`,
  ].join("\n") + "\n";
  return [{ path: "theme/motion.json", content: JSON.stringify(theme, null, 2) + "\n" }, { path: "css/theme.css", content: css }];
}

/** The motion kit module (motionkit.ts) that makes each kind, when one does. */
const KIT_FOR: Partial<Record<MotionKind, { id: string; how: string }>> = {
  reveal: { id: "reveal", how: 'data-reveal="rise" (or fade, left, right, scale)' }, stagger: { id: "stagger", how: "data-stagger on the container" },
  parallax: { id: "parallax", how: 'data-parallax="0.15" on the picture wrapper' }, marquee: { id: "marquee", how: "data-marquee with a .marquee-track" },
  counter: { id: "counters", how: "data-count on the number" }, typing: { id: "typing", how: "data-typing chat" }, scramble: { id: "scramble", how: "data-scramble on short labels" },
  pin: { id: "stepper", how: "data-stepper (a sticky list beside scrolling panels), or position: sticky" },
  hover: { id: "hover", how: 'data-hover="zoom lift arrow" on the card or link (keep only what the reference does: zoom = the picture grows a little, lift = the card rises, arrow = the button arrow slides)' },
  edges: { id: "edges", how: "data-edges on the strip (with data-marquee), --edge: 10% for the fade width" }, "hide-nav": { id: "hidenav", how: "data-hide-nav on the sticky <header>" },
  "video-bg": { id: "videobg", how: "data-video-bg on the section with a muted looping <video> (the client's own file, a poster picture first) and a data-video-toggle pause button" },
  grow: { id: "grow", how: 'data-grow="30" on the picture box (it opens from a small window to full size while its section scrolls in)' }, "canvas-bg": { id: "lines", how: "data-lines on the hero or band (flowing lines drawn in 2D, never WebGL)" },
  accordion: { id: "faq", how: "data-faq on the section holding the <details> questions" },
  "blur-in": { id: "reveal", how: 'data-reveal="blur" (or "blur-rise" when it also rises) on the elements that come into focus' }, scrub: { id: "scrub", how: 'data-scrub="scale .85 1; rotate -4 0" (the properties and values the reference moves) on the picture or card' },
  pointer: { id: "pointer", how: 'data-pointer on the section, data-depth="20" to "50" on the pictures and shapes that drift (negative for back layers)' }, letters: { id: "letters", how: 'data-letters="blur" or "rise" on one short plain-text heading' },
  stack: { id: "stack", how: "data-stack on the box whose direct children are the cards" },
  lottie: { id: "lottie", how: 'data-lottie="animations/name.json" with role="img" and an aria-label (the client\'s own file; add the "lottie" library from the catalogue), or a still picture when the client has no animation file' },
  cursor: { id: "cursor", how: 'data-cursor on <body>, data-cursor-label="View" on work cards' }, loop: { id: "floatfx", how: 'data-float="bob|spin|pulse|sway" on the element that floats' },
};
const HOW_ELSE: Record<MotionKind, string> = {
  reveal: "", stagger: "", parallax: "", marquee: "", counter: "", typing: "", scramble: "", pin: "",
  "split-text": "each word of the heading in its own span.word, rising in turn (animation-delay steps)", hover: "a :hover rule with transition timed by the tokens",
  loop: "an @keyframes animation with animation-iteration-count: infinite", other: "CSS transitions or animations timed by the tokens",
  edges: "mask-image: linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent) on the strip", "hide-nav": "a sticky header that gets transform: translateY(-100%) while scrolling down",
  "video-bg": "a muted looping <video> behind the hero with a pause button", grow: "a picture whose clip-path inset shrinks to 0 as its section scrolls in", "canvas-bg": "a 2D canvas drawing behind the hero (never WebGL)",
  accordion: "<details> questions whose answer height is animated",
  "blur-in": "elements that start blurred and transparent and come into focus", scrub: "styles computed from the scroll position", pointer: "layers moved by the pointer position", letters: "each letter in its own span, rising in turn", stack: "sticky cards in one column", lottie: "the client's Lottie file played by the lottie library", cursor: "a small fixed dot moved by the pointer",
};

/** The orders for the build: use the tokens and reproduce each effect. */
export function motionThemePrompt(theme: MotionTheme): string {
  const d = theme.durations, e = theme.easings;
  const head = theme.source === "reference" ? `MOTION THEME, read from the reference's REAL animations${theme.libraries.length ? ` (made with ${theme.libraries.join(", ")})` : ""}`
    : theme.source === "client" ? "MOTION THEME, from the client's own motion rules (they win over the reference)" : "MOTION THEME (no motion was observed on the reference: these are calm defaults)";
  const L = [
    `${head}. theme/motion.json and css/theme.css are already written: do not rewrite them and do not redefine their tokens.`,
    `- Link css/theme.css in every page's <head>, after css/kit.css and before css/style.css.`,
    `- Time EVERY transition and animation with the tokens: var(--dur-fast) = ${d.fast}ms (hovers, small controls), var(--dur-base) = ${d.base}ms (reveals), var(--dur-slow) = ${d.slow}ms (large entrances); easing var(--ease-standard) = ${e.standard} for most moves, var(--ease-emphasis) = ${e.emphasis} for the hero and big moves.`,
  ];
  if (theme.effects.length) {
    L.push("- Reproduce each of these effects with the same trigger and timing:");
    theme.effects.forEach((x, i) => {
      const kit = KIT_FOR[x.kind]; const use = kit && KIT_IDS.includes(kit.id) ? `kit "${kit.id}": ${kit.how}` : HOW_ELSE[x.kind];
      L.push(`  ${i + 1}. ${x.kind} on ${x.trigger}${x.duration ? `, ${x.duration}ms` : ""}${x.delay ? ` after ${x.delay}ms` : ""}, ${x.easing}${x.distance ? `, moving ${x.distance}px` : ""}${x.selectorHint ? ` (reference: ${x.selectorHint})` : ""}: ${use}.`);
    });
  } else L.push("- No entrance or scroll effects: only hover and focus changes timed by the tokens.");
  const entl = entranceLines(theme.entrances);
  if (entl.length) { L.push("- ENTRANCES MEASURED ON THE REFERENCE, element by element (side, distance, fade, time). Give the matching elements of your page the same entrance with the attribute shown; vary the sides exactly like this, do not use one rise everywhere:"); entl.forEach((x) => L.push(`  * ${x}`)); }
  L.push("- Reduced motion is handled in css/theme.css; keep any motion of your own behind @media (prefers-reduced-motion: no-preference) as well.");
  return L.join("\n");
}

export type MotionCheck = { id: string; label: string; status: "ok" | "warn" | "fail"; detail: string };

/** How the check finds each kind in the built files (html, own css, own js). */
const FIND: Record<MotionKind, (h: string, c: string, j: string) => boolean> = {
  reveal: (h, c, j) => /data-reveal=|data-stagger/.test(h) || /gsap\.(from|to|fromTo)\([^)]*(opacity|autoAlpha|y\s*:)/.test(j) || (/@keyframes/.test(c) && /animation(-name)?\s*:/.test(c)) || /IntersectionObserver/.test(j),
  stagger: (h, _c, j) => /data-stagger/.test(h) || /stagger\s*:/.test(j),
  parallax: (h, _c, j) => /data-parallax=/.test(h) || /scrub\s*:/.test(j),
  marquee: (h, c) => /data-marquee/.test(h) || (/@keyframes/.test(c) && /translateX\(\s*-\d/.test(c) && /infinite/.test(c)),
  counter: (h, _c, j) => /data-count\b/.test(h) || /innerText\s*:|textContent\s*=.*toLocaleString/.test(j),
  typing: (h, _c, j) => /data-typing/.test(h) || /typewriter|TextPlugin|text\s*:\s*\{/.test(j),
  scramble: (h, _c, j) => /data-scramble/.test(h) || /scrambleText/.test(j),
  pin: (h, c, j) => /data-stepper/.test(h) || /position\s*:\s*sticky/.test(c) || /pin\s*:\s*true/.test(j),
  "split-text": (h, c, j) => /class="[^"]*\b(word|split|char)\b|data-split|data-splitting/.test(h) || /splitting|SplitType|SplitText/i.test(j) || /\.(word|char)\b[^{]*\{[^}]*animation/.test(c),
  hover: (_h, c) => /:hover/.test(c) && /transition/.test(c),
  loop: (h, c, j) => /data-orbit|data-flow/.test(h) || /animation\s*:[^;]*infinite|animation-iteration-count\s*:\s*infinite/.test(c) || /repeat\s*:\s*-1/.test(j),
  edges: (h, c) => /data-edges/.test(h) || /mask-image\s*:[^;]*gradient/.test(c),
  "hide-nav": (h, _c, j) => /data-hide-nav/.test(h) || /translateY\(\s*-100%/.test(j),
  "video-bg": (h) => /data-video-bg/.test(h) || /<video[^>]*\bautoplay/.test(h),
  grow: (h, c) => /data-grow/.test(h) || /clip-path\s*:\s*inset\([^)]*var\(/.test(c),
  "canvas-bg": (h, _c, j) => /data-lines|data-waves|data-mesh|data-aurora/.test(h) || /getContext\(\s*['"]2d/.test(j),
  accordion: (h, _c, j) => /data-faq/.test(h) || (/<details/.test(h) && /animate\(/.test(j)),
  "blur-in": (h, c) => /data-reveal="blur|data-letters="blur/.test(h) || /filter\s*:\s*blur\(/.test(c),
  scrub: (h, _c, j) => /data-scrub=/.test(h) || /scrub\s*:/.test(j),
  pointer: (h, _c, j) => /data-pointer\b|data-tilt/.test(h) || /(pointermove|mousemove)/.test(j),
  letters: (h, _c, j) => /data-letters/.test(h) || /SplitText|SplitType|splitting/i.test(j),
  lottie: (h, _c, j) => /data-lottie=|lottie-player/.test(h) || /loadAnimation\(/.test(j),
  cursor: (h, _c, j) => /data-cursor(?![\w-])/.test(h) || /pointermove|mousemove/.test(j),
  stack: (h, c) => /data-stack\b/.test(h) || (c.match(/position\s*:\s*sticky/g) ?? []).length >= 2,
  other: () => true,
};

/** Proves the built site uses the motion theme: css/theme.css linked, its tokens used, and an implementation for each kind of effect. */
export function motionThemeCheck(files: DraftFile[], theme: MotionTheme): MotionCheck[] {
  const pages = files.filter((f) => !f.b64 && /\.html?$/i.test(f.path));
  const own = files.filter((f) => !f.b64 && !/^css\/(kit|theme)\.css$|^js\/kit\.js$|(^|\/)vendor\//i.test(f.path));
  const html = pages.map((f) => f.content).join("\n");
  const css = own.filter((f) => /\.css$/i.test(f.path)).map((f) => f.content).join("\n") + pages.map((f) => (f.content.match(/<style[\s\S]*?<\/style>|style="[^"]*"/gi) ?? []).join("\n")).join("\n");
  const js = own.filter((f) => /\.js$/i.test(f.path)).map((f) => f.content).join("\n") + pages.map((f) => (f.content.match(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi) ?? []).join("\n")).join("\n");
  const out: MotionCheck[] = [];
  const hasFile = files.some((f) => f.path === "css/theme.css");
  const linked = pages.filter((f) => /<link[^>]+href=["'](?:\.\/|\.\.\/|\/)*css\/theme\.css["']/i.test(f.content));
  out.push({ id: "motion-theme-linked", label: "The motion theme (css/theme.css) is loaded", status: !hasFile || !linked.length ? "fail" : linked.length < pages.length ? "warn" : "ok",
    detail: !hasFile ? "css/theme.css is missing; write the motion theme files." : !linked.length ? "No page links css/theme.css." : linked.length < pages.length ? `Not linked on: ${pages.filter((p) => !linked.includes(p)).map((p) => p.path).join(", ")}.` : `Linked on all ${pages.length} page(s).` });
  const durUsed = /var\(\s*--dur-(fast|base|slow)\b/.test(css + js); const easeUsed = /var\(\s*--ease-(standard|emphasis)\b/.test(css + js);
  out.push({ id: "motion-theme-tokens", label: "Transitions and animations use the motion tokens", status: durUsed && easeUsed ? "ok" : durUsed || easeUsed ? "warn" : "fail",
    detail: durUsed && easeUsed ? "var(--dur-*) and var(--ease-*) are used." : `Not used: ${[!durUsed && "var(--dur-fast|base|slow)", !easeUsed && "var(--ease-standard|emphasis)"].filter(Boolean).join(" and ")}. Time transitions and animations with them.` });
  const kinds = [...new Set(theme.effects.map((e) => e.kind))].filter((k) => k !== "other");
  for (const k of kinds) {
    const ok = FIND[k](html, css, js); const kit = KIT_FOR[k];
    out.push({ id: `motion-effect-${k}`, label: `The reference's ${k} effect is reproduced`, status: ok ? "ok" : "fail",
      detail: ok ? "Found in the site." : `Not found. Add it: ${kit ? `kit "${kit.id}": ${kit.how}` : HOW_ELSE[k]}.` });
  }
  return out;
}
