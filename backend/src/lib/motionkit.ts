import type { DraftFile } from "@/db/schema";
import { SIGNATURE_KIT, SIGNATURE_TRIGGERS } from "./motionkit-signature";
import { COMPONENT_KIT, COMPONENT_TRIGGERS } from "./motionkit-components";
import { EXTRA_KIT, EXTRA_TRIGGERS } from "./motionkit-extra";
import { SURVEY_KIT, SURVEY_TRIGGERS } from "./motionkit-survey";

/* The motion kit: our own small, dependency-free, tested building blocks for pages that move the way the best SaaS and product sites do. A scroll-linked step list with
   a sticky menu, tabs that switch product screens, filter chips that filter, counters and progress bars that run when seen, a marquee, reveals, parallax, a header that
   reacts to scrolling; and the "wow" set that makes a page memorable: 3D tilt, a cursor spotlight, an animated colour mesh, headlines that rise word by word, a gallery that
   scrolls sideways while you scroll down, a before/after slider, magnetic buttons, clip-path image wipes, a page ground that changes between sections, a reading-progress bar.
   The pointer effects (tilt, spotlight, magnetic) switch themselves off for touch screens, and every effect stands still for reduced motion. Each module is driven by data attributes in the page's plain HTML, so the words stay editable text. Nothing is loaded from outside, nothing uses eval,
   the page is complete without JavaScript (the script adds the "js" class only after it started), and everything respects reduced motion. The plan picks the modules the
   design truly uses; only those are written into js/kit.js and css/kit.css. The UI building blocks (windows, phones, chips, bars) are plain CSS classes that use the site's
   own colour variables (--bg, --ink, --muted, --line, --accent, --on-accent, --radius). */

export type KitModule = { id: string; use: string; doc: string; js: string; css: string };

const BASE_JS = String.raw`var d=document,rm=matchMedia('(prefers-reduced-motion: reduce)').matches,fine=matchMedia('(hover: hover) and (pointer: fine)').matches,io=function(fn,o){return 'IntersectionObserver' in window?new IntersectionObserver(fn,o):null;},each=function(sel,fn,root){[].slice.call((root||d).querySelectorAll(sel)).forEach(fn);},whenShown=function(el,fn){var seen=false,panel=el.closest?el.closest('[data-step-panel]'):null,o=io(function(es){es.forEach(function(e){if(e.isIntersecting&&!seen){seen=true;fn(el);if(!panel)o.unobserve(el);}});},{threshold:.35});if(o)o.observe(el);else fn(el);if(panel&&'MutationObserver' in window){var was=panel.classList.contains('is-active');new MutationObserver(function(){var now=panel.classList.contains('is-active');if(now&&!was){seen=true;fn(el);}was=now;}).observe(panel,{attributes:true,attributeFilter:['class']});}};`;

export const KIT: KitModule[] = [
  { id: "stagger", use: "makes every child of a container enter one after another (a list, a grid of cards, the content of a section): the way the reference animates nearly every line and card; needs reveal",
    doc: `data-stagger="rise|fade|left|right|scale" on a container (a section's content block, a list, a grid): each direct child enters in turn, about 70 ms apart. Put it on EVERY list, grid, card row and content block so the page animates throughout, not only the headings. Optional data-stagger-step="90" (ms).`,
    js: String.raw`function stagger(){each('[data-stagger]',function(root){var kind=root.getAttribute('data-stagger')||'rise',step=parseInt(root.getAttribute('data-stagger-step'),10)||70,kids=[].slice.call(root.children);kids.forEach(function(k,i){if(!k.hasAttribute('data-reveal')){k.setAttribute('data-reveal',kind);k.setAttribute('data-delay',String(Math.min(i*step,700)));}});});}`,
    css: "" },
  { id: "reveal", use: "elements that rise, fade or slide in once as they scroll into view",
    doc: `data-reveal="rise|fade|left|right|scale|blur|blur-rise|flip" on any element (blur and blur-rise come into focus, the most used entrance on Framer templates; flip tips up from its bottom edge like the 3D entrances of Webflow templates), optional data-delay="120" (ms) for a stagger. Vary the kinds; do not put the same one on everything. It moves with the CSS translate and scale properties, so your own transform on the same element (a rotateY tilt, a perspective card) is kept.`,
    js: String.raw`function reveal(){var els=[].slice.call(d.querySelectorAll('[data-reveal]'));if(!els.length)return;var show=function(t){if(t.classList.contains('is-in'))return;var dl=t.getAttribute('data-delay');if(dl)t.style.transitionDelay=dl+'ms';t.classList.add('is-in');if(o)o.unobserve(t);};var o=io(function(es){es.forEach(function(e){if(e.isIntersecting)show(e.target);});},{threshold:0,rootMargin:'0px 0px -6% 0px'});if(!o||rm){els.forEach(function(e){e.classList.add('is-in');});return;}var sweep=function(){els.forEach(function(e){if(e.classList.contains('is-in'))return;var r=e.getBoundingClientRect();if(!r.width||!r.height||r.right<0||r.left>innerWidth||r.top<innerHeight*.94)show(e);});};els.forEach(function(e){o.observe(e);});sweep();var busy=false;addEventListener('scroll',function(){if(!busy){busy=true;requestAnimationFrame(function(){busy=false;sweep();});}},{passive:true});}`,
    css: String.raw`html,body{overflow-x:clip}.js [data-reveal]{opacity:0;transition:opacity var(--motion-ms,.7s) cubic-bezier(.22,1,.36,1),translate var(--motion-ms,.7s) cubic-bezier(.22,1,.36,1),scale var(--motion-ms,.7s) cubic-bezier(.22,1,.36,1),filter .8s cubic-bezier(.22,1,.36,1),rotate .8s cubic-bezier(.22,1,.36,1)}
.js [data-reveal=rise]{translate:0 24px}.js [data-reveal=left]{translate:-28px 0}.js [data-reveal=right]{translate:28px 0}.js [data-reveal=scale]{scale:.96}
.js [data-reveal=blur]{filter:blur(14px);scale:1.03}.js [data-reveal=blur-rise]{filter:blur(10px);translate:0 28px}.js [data-reveal=flip]{rotate:x 75deg;transform-origin:50% 100%;translate:0 20px}
.js [data-reveal].is-in{opacity:1;translate:none;scale:none;filter:none;rotate:none}
@media (prefers-reduced-motion:reduce){.js [data-reveal]{opacity:1;translate:none;scale:none;filter:none;rotate:none;transition:none}}` },
  { id: "stepper", use: "a sticky list of steps beside panels that scroll; the active step follows the scroll (the Saasbright 'Collect requests, Plan the roadmap, Track the work' pattern)",
    doc: `<section class="ui-stepper" data-stepper><ol class="ui-stepper-nav" data-stepper-nav><li><a href="#step-1" data-step="1">Step name</a></li>...</ol><div class="ui-stepper-panels"><article id="step-1" data-step-panel="1">heading, text and a product screen (.ui-window)</article>...</div></section>. The script marks the active step and panel (.is-active, data-active on the section, --step-progress 0 to 1).`,
    js: String.raw`function stepper(){each('[data-stepper]',function(root){var links=[].slice.call(root.querySelectorAll('[data-step]')),panels=[].slice.call(root.querySelectorAll('[data-step-panel]'));if(!links.length||!panels.length)return;function set(n){root.setAttribute('data-active',n);links.forEach(function(l){var on=l.getAttribute('data-step')===String(n);if(l.parentNode)l.parentNode.classList.toggle('is-active',on);if(on)l.setAttribute('aria-current','step');else l.removeAttribute('aria-current');});panels.forEach(function(p){p.classList.toggle('is-active',p.getAttribute('data-step-panel')===String(n));});root.style.setProperty('--step-progress',((n-1)/Math.max(1,panels.length-1)).toFixed(3));}set(1);var o=io(function(es){es.forEach(function(e){if(e.isIntersecting)set(Number(e.target.getAttribute('data-step-panel')));});},{rootMargin:'-45% 0px -45% 0px'});if(o)panels.forEach(function(p){o.observe(p);});links.forEach(function(l){l.addEventListener('click',function(ev){var t=root.querySelector('[data-step-panel="'+l.getAttribute('data-step')+'"]');if(t){ev.preventDefault();t.scrollIntoView({behavior:rm?'auto':'smooth',block:'center'});}});});});}`,
    css: String.raw`.ui-stepper{display:grid;grid-template-columns:minmax(180px,.34fr) 1fr;gap:clamp(24px,5vw,64px);align-items:start}
.ui-stepper-nav{position:sticky;top:96px;list-style:none;margin:0;padding:0;display:grid;gap:4px}
.ui-stepper-nav li{border-left:2px solid var(--line,#ddd);padding-left:16px}
.ui-stepper-nav a{display:block;padding:8px 0;color:var(--muted,#777);text-decoration:none;font-size:1.25rem;transition:color .25s}
.ui-stepper-nav li.is-active{border-left-color:var(--accent,#2563eb)}.ui-stepper-nav li.is-active a{color:var(--ink,#111)}
.ui-stepper-panels>[data-step-panel]{min-height:70vh;padding-block:24px}
.js .ui-stepper-panels>[data-step-panel]{opacity:.35;transition:opacity .4s}.js .ui-stepper-panels>[data-step-panel].is-active{opacity:1}
@media (max-width:820px){.ui-stepper{grid-template-columns:1fr}.ui-stepper-nav{position:static;display:flex;flex-wrap:wrap;gap:8px 20px}.ui-stepper-nav li{border-left:0;padding-left:0}.ui-stepper-nav a{font-size:1rem}.ui-stepper-panels>[data-step-panel]{min-height:0}}
@media (prefers-reduced-motion:reduce){.js .ui-stepper-panels>[data-step-panel]{opacity:1;transition:none}}` },
  { id: "tabs", use: "tabs that switch between product screens (Timeline, Board, List, Updates)",
    doc: `<div data-tabs><div role="tablist"><button role="tab" id="t1" aria-controls="p1" aria-selected="true">Timeline</button><button role="tab" id="t2" aria-controls="p2" aria-selected="false">Board</button></div><div role="tabpanel" id="p1" aria-labelledby="t1">...</div><div role="tabpanel" id="p2" aria-labelledby="t2">...</div></div>. Arrow keys, Home and End work. Without JavaScript every panel shows.`,
    js: String.raw`function tabs(){each('[data-tabs]',function(root){var btns=[].slice.call(root.querySelectorAll('[role="tab"]')),panels=[].slice.call(root.querySelectorAll('[role="tabpanel"]'));if(!btns.length)return;function show(i,focus){btns.forEach(function(b,k){b.setAttribute('aria-selected',k===i?'true':'false');b.tabIndex=k===i?0:-1;});panels.forEach(function(p,k){p.hidden=k!==i;});if(focus)btns[i].focus();}var start=0;btns.forEach(function(b,k){if(b.getAttribute('aria-selected')==='true')start=k;});show(start);btns.forEach(function(b,i){b.addEventListener('click',function(){show(i);});b.addEventListener('keydown',function(e){var n=null;if(e.key==='ArrowRight')n=(i+1)%btns.length;else if(e.key==='ArrowLeft')n=(i-1+btns.length)%btns.length;else if(e.key==='Home')n=0;else if(e.key==='End')n=btns.length-1;if(n!==null){e.preventDefault();show(n,true);}});});});}`,
    css: String.raw`[role=tablist]{display:flex;gap:4px;border-bottom:1px solid var(--line,#ddd);flex-wrap:wrap}
[role=tab]{appearance:none;background:none;border:0;border-bottom:2px solid transparent;padding:10px 14px;font:inherit;color:var(--muted,#777);cursor:pointer;margin-bottom:-1px}
[role=tab][aria-selected=true]{color:var(--ink,#111);border-bottom-color:var(--accent,#2563eb)}
[role=tab]:focus-visible{outline:2px solid var(--accent,#2563eb);outline-offset:2px}` },
  { id: "filter", use: "chips that really filter a list of rows (All, Customers, Team)",
    doc: `<div data-filter-group="requests"><button data-filter="all" aria-pressed="true">All 48</button><button data-filter="customers" aria-pressed="false">Customers 31</button></div> and rows <li data-filter-item="requests" data-tags="customers">...</li>. A row with several tags: data-tags="customers team".`,
    js: String.raw`function filter(){each('[data-filter-group]',function(root){var scope=root.getAttribute('data-filter-group'),chips=[].slice.call(root.querySelectorAll('[data-filter]')),rows=[].slice.call(d.querySelectorAll('[data-filter-item="'+scope+'"]'));chips.forEach(function(c){c.addEventListener('click',function(){var f=c.getAttribute('data-filter');chips.forEach(function(x){x.setAttribute('aria-pressed',x===c?'true':'false');});rows.forEach(function(r){var tags=(r.getAttribute('data-tags')||'').split(/\s+/);r.hidden=!(f==='all'||tags.indexOf(f)>-1);});});});});}`,
    css: String.raw`[data-filter-group]{display:flex;gap:6px;flex-wrap:wrap}
[data-filter]{appearance:none;border:1px solid var(--line,#ddd);background:var(--bg,#fff);color:var(--ink,#111);border-radius:999px;padding:4px 12px;font:inherit;font-size:.85rem;cursor:pointer}
[data-filter][aria-pressed=true]{background:var(--ink,#111);color:var(--bg,#fff);border-color:var(--ink,#111)}
[data-filter]:focus-visible{outline:2px solid var(--accent,#2563eb);outline-offset:2px}` },
  { id: "counters", use: "numbers that count up once when seen (only for numbers the client really gave)",
    doc: `<span data-count>128</span> (the final number is the element's own text; prefix and suffix such as $ or % are kept).`,
    js: String.raw`function counters(){var els=[].slice.call(d.querySelectorAll('[data-count]'));if(!els.length||rm)return;function run(el){var raw=el.textContent,m=raw.match(/[0-9][0-9,.]*/);if(!m)return;var num=parseFloat(m[0].replace(/,/g,'')),dec=(m[0].split('.')[1]||'').length,pre=raw.slice(0,m.index),post=raw.slice(m.index+m[0].length),t0=null;function f(t){if(t0===null)t0=t;var p=Math.min(1,(t-t0)/1200),v=num*(1-Math.pow(1-p,3));el.textContent=pre+(dec?v.toFixed(dec):Math.round(v).toLocaleString('en-US'))+post;if(p<1)requestAnimationFrame(f);else el.textContent=raw;}requestAnimationFrame(f);}var o=io(function(es){es.forEach(function(e){if(e.isIntersecting){run(e.target);o.unobserve(e.target);}});},{threshold:.6});if(o)els.forEach(function(e){o.observe(e);});}`,
    css: String.raw`[data-count]{font-variant-numeric:tabular-nums}` },
  { id: "countdown", use: "a live countdown (days, hours, minutes, seconds) to a real date the client gave, such as an event or a launch",
    doc: `<div data-countdown><time datetime="2027-06-14T18:30">14 Jun 2027, 18:30</time> ... <b data-cd="d">00</b> days <b data-cd="h">00</b> hours <b data-cd="m">00</b> mins <b data-cd="s">00</b> secs</div> (the date is read from the time element's own text, so editing the words changes the countdown; datetime is the fallback).`,
    js: String.raw`function countdown(){var M={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};function when(t){var s=(t.textContent||'').trim(),m=/(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})(?:[,\s]+(?:at\s+)?(\d{1,2})[:.](\d{2})\s*(am|pm)?)?/i.exec(s);if(m&&M[m[2].toLowerCase()]!==undefined){var h=Number(m[4]||0);if(m[6]&&m[6].toLowerCase()==='pm'&&h<12)h+=12;if(m[6]&&m[6].toLowerCase()==='am'&&h===12)h=0;return new Date(Number(m[3]),M[m[2].toLowerCase()],Number(m[1]),h,Number(m[5]||0)).getTime();}var a=Date.parse(t.getAttribute('datetime')||'');return isNaN(a)?null:a;}each('[data-countdown]',function(el){var t=el.querySelector('time'),at=t?when(t):null;if(at===null)return;var parts={d:86400000,h:3600000,m:60000,s:1000};function tick(){var left=Math.max(0,at-Date.now());el.classList.toggle('is-done',left===0);var r=left;['d','h','m','s'].forEach(function(k){var v=Math.floor(r/parts[k]);r-=v*parts[k];[].forEach.call(el.querySelectorAll('[data-cd="'+k+'"]'),function(n){n.textContent=k==='d'?String(v):String(v).padStart(2,'0');});});return left>0;}if(tick()){var iv=setInterval(function(){if(!tick())clearInterval(iv);},1000);}});}`,
    css: String.raw`[data-cd]{font-variant-numeric:tabular-nums}` },
  { id: "bars", use: "progress and timeline bars that fill once when seen",
    doc: `<div class="ui-bar"><span class="ui-bar-fill" style="--w:68%" data-bar="68"></span></div> (the inline --w is the final width, so it also shows without JavaScript).`,
    js: String.raw`function bars(){var els=[].slice.call(d.querySelectorAll('[data-bar]'));if(!els.length||rm)return;var o=io(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.style.setProperty('--w',e.target.getAttribute('data-bar')+'%');o.unobserve(e.target);}});},{threshold:.4});if(!o)return;els.forEach(function(e){e.style.setProperty('--w','0%');o.observe(e);});}`,
    css: String.raw`.ui-bar{height:26px;background:var(--line,#e5e7eb);border-radius:var(--radius,6px);overflow:hidden}
.ui-bar-fill{display:block;height:100%;width:var(--w,100%);background:var(--accent,#2563eb);color:var(--on-accent,#fff);font-size:.8rem;padding:0 10px;display:flex;align-items:center;transition:width 1.1s cubic-bezier(.22,1,.36,1)}` },
  { id: "marquee", use: "a slow scrolling strip of short items (languages, integrations, customers the client names)",
    doc: `<div data-marquee><div class="marquee-track"><span>English</span><span>Tamil</span>...</div></div>. The script repeats the items once so the loop is seamless; it pauses on hover and stands still for reduced motion. data-marquee="up" scrolls a COLUMN upward instead (give it a height, e.g. style="height:520px"): quote or update cards in one or two tall columns, as SaaS testimonial walls show them; data-marquee="up" data-speed="slow" for the second column.`,
    js: String.raw`function marquee(){each('[data-marquee]',function(root){var t=root.querySelector('.marquee-track');if(!t||rm||t.getAttribute('data-ready'))return;var c=t.cloneNode(true);c.setAttribute('aria-hidden','true');c.setAttribute('data-ready','1');t.setAttribute('data-ready','1');t.parentNode.appendChild(c);root.classList.add('is-running');});}`,
    css: String.raw`[data-marquee]{display:flex;overflow:hidden;gap:0}
.marquee-track{display:flex;flex:none;gap:40px;padding-right:40px;min-width:100%;justify-content:space-around}
[data-marquee].is-running .marquee-track{animation:kit-marquee 32s linear infinite}
[data-marquee]:hover .marquee-track{animation-play-state:paused}
[data-marquee=up]{flex-direction:column;-webkit-mask:linear-gradient(transparent,#000 12%,#000 88%,transparent);mask:linear-gradient(transparent,#000 12%,#000 88%,transparent)}
[data-marquee=up] .marquee-track{flex-direction:column;min-width:0;min-height:100%;padding:0 0 16px;gap:16px;justify-content:flex-start}
[data-marquee=up].is-running .marquee-track{animation:kit-marquee-up 40s linear infinite}
[data-marquee=up][data-speed=slow].is-running .marquee-track{animation-duration:52s}
@keyframes kit-marquee-up{to{transform:translateY(-100%)}}
@keyframes kit-marquee{to{transform:translateX(-100%)}}
@media (prefers-reduced-motion:reduce){[data-marquee=up]{overflow-y:auto}[data-marquee]{overflow-x:auto}[data-marquee] .marquee-track{animation:none}}` },
  { id: "parallax", use: "a picture or layer that moves slower than the page (hero picture only; never text)",
    doc: `data-parallax="0.15" on a picture wrapper (0.1 to 0.25). Off on phones and for reduced motion. It uses the CSS translate property, so your own transform (a tilt or rotation) on the same element is kept.`,
    js: String.raw`function parallax(){var els=[].slice.call(d.querySelectorAll('[data-parallax]'));if(!els.length||rm)return;var busy=false;function upd(){busy=false;if(innerWidth<768){els.forEach(function(e){e.style.translate='';});return;}els.forEach(function(e){var t=parseFloat((e.style.translate||'0 0').split(' ')[1])||0,r=e.getBoundingClientRect(),f=parseFloat(e.getAttribute('data-parallax'))||.15,vh=Math.min(innerHeight,1100),c=r.top-t+r.height/2-vh/2,lim=Math.min(64,r.height*.08),y=Math.max(-lim,Math.min(lim,-c*f));e.style.translate='0 '+y.toFixed(1)+'px';});}addEventListener('scroll',function(){if(!busy){busy=true;requestAnimationFrame(upd);}},{passive:true});upd();}`,
    css: String.raw`[data-parallax]{will-change:translate}` },
  { id: "header", use: "a header that changes once the page is scrolled (shadow or background)",
    doc: `data-header on the <header>; the script adds .is-scrolled after 8px of scrolling. Style .is-scrolled yourself.`,
    js: String.raw`function header(){var h=d.querySelector('[data-header]');if(!h)return;function f(){h.classList.toggle('is-scrolled',scrollY>8);}addEventListener('scroll',f,{passive:true});f();}`,
    css: "" },
  { id: "typing", use: "a chat that types out: a question appears, then the answer is typed (the Accrue 'Ask anything' screen); replays when its step becomes active",
    doc: `<div class="ui-chat" data-typing><p data-type="user">The question</p><p data-type="bot">The answer, typed out letter by letter.</p></div>. Messages show one after another; a "bot" message types. Without JavaScript all messages show.`,
    js: String.raw`function typing(){each('[data-typing]',function(root){var msgs=[].slice.call(root.querySelectorAll('[data-type]'));if(!msgs.length||rm)return;msgs.forEach(function(m){m.setAttribute('data-full',m.textContent);});var token=0;function reset(){msgs.forEach(function(m){m.classList.remove('is-typing');m.textContent=m.getAttribute('data-full');m.hidden=true;});}reset();function play(){var t=++token,i=0;reset();(function next(){if(t!==token||i>=msgs.length)return;var m=msgs[i++];m.hidden=false;var full=m.getAttribute('data-full');if(m.getAttribute('data-type')==='bot'){m.textContent='';m.classList.add('is-typing');var k=0;(function tick(){if(t!==token)return;k+=2;m.textContent=full.slice(0,k);if(k<full.length)setTimeout(tick,22);else{m.classList.remove('is-typing');setTimeout(next,500);}})();}else setTimeout(next,700);})();}whenShown(root,play);});}`,
    css: String.raw`[data-type]{max-width:82%;margin:0 0 10px;padding:10px 14px;border-radius:14px;font-size:.92rem;line-height:1.5}
[data-type=user]{margin-left:auto;background:var(--ink,#111);color:var(--bg,#fff)}
[data-type=bot]{background:var(--bg-alt,#f4f4f5);color:var(--ink,#111)}
[data-type][hidden]{display:none}[data-type].is-typing::after{content:"|";margin-left:1px;opacity:.6}` },
  { id: "flow", use: "a workflow graph that runs: nodes switch on one after another and the connecting lines move (the Accrue 'Flow automation' screen); replays when its step becomes active",
    doc: `<div class="ui-flow" data-flow><div data-flow-node>Trigger</div><svg><path data-flow-line d="M0 10H60"/></svg><div data-flow-node class="is-core">Action</div>...</div>. Nodes light in order; each line after a node animates. Give every node and line the attribute; order in the page is the order they run. Without JavaScript all nodes show.`,
    js: String.raw`function flow(){each('[data-flow]',function(root){var nodes=[].slice.call(root.querySelectorAll('[data-flow-node]')),lines=[].slice.call(root.querySelectorAll('[data-flow-line]'));if(!nodes.length||rm)return;var token=0;function play(){var t=++token,i=0;nodes.forEach(function(n){n.classList.remove('is-on');});lines.forEach(function(l){l.classList.remove('is-live');});(function step(){if(t!==token||!root.isConnected)return;if(i<nodes.length){nodes[i].classList.add('is-on');if(lines[i])lines[i].classList.add('is-live');i++;setTimeout(step,650);}else setTimeout(play,3000);})();}root.classList.add('is-armed');whenShown(root,play);});}`,
    css: String.raw`.js [data-flow].is-armed [data-flow-node]{opacity:.45;transition:opacity .4s,background .4s,color .4s}
.js [data-flow].is-armed [data-flow-node].is-on{opacity:1}
[data-flow-node]{border:1px solid var(--line,#ddd);border-radius:var(--radius,8px);padding:10px 14px;background:var(--bg,#fff);font-size:.85rem}
[data-flow-node].is-core.is-on{background:var(--ink,#111);color:var(--bg,#fff);border-color:var(--ink,#111)}
[data-flow-line]{fill:none;stroke:var(--muted,#888);stroke-width:1.5;stroke-dasharray:4 4;opacity:.45}
[data-flow-line].is-live{opacity:1;stroke:var(--ink,#111);animation:kit-dash 1s linear infinite}
@keyframes kit-dash{to{stroke-dashoffset:-16}}
@media (prefers-reduced-motion:reduce){[data-flow-line].is-live{animation:none}}` },
  { id: "spark", use: "a small line chart that draws itself (inside stat cards)",
    doc: `<span data-spark="3,5,4,8,7,10"></span> (the numbers are the points; colour is the text colour; size the span with CSS, e.g. width 100px, height 28px). The line draws once when seen.`,
    js: String.raw`function spark(){each('[data-spark]',function(el){var pts=(el.getAttribute('data-spark')||'').split(',').map(Number).filter(function(n){return !isNaN(n);});if(pts.length<2||el.getAttribute('data-ready'))return;el.setAttribute('data-ready','1');var w=100,h=28,mn=Math.min.apply(null,pts),mx=Math.max.apply(null,pts),rg=(mx-mn)||1,ns='http://www.w3.org/2000/svg',s=d.createElementNS(ns,'svg');s.setAttribute('viewBox','0 0 '+w+' '+h);s.setAttribute('preserveAspectRatio','none');s.setAttribute('aria-hidden','true');s.setAttribute('class','kit-spark');var p=d.createElementNS(ns,'polyline');p.setAttribute('points',pts.map(function(v,i){return (i*w/(pts.length-1)).toFixed(1)+','+(h-2-((v-mn)/rg)*(h-4)).toFixed(1);}).join(' '));p.setAttribute('fill','none');p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','1.5');p.setAttribute('vector-effect','non-scaling-stroke');p.setAttribute('pathLength','1');s.appendChild(p);el.appendChild(s);if(rm)return;p.style.strokeDasharray='1';p.style.strokeDashoffset='1';whenShown(el,function(){p.style.transition='none';p.style.strokeDashoffset='1';void p.getBoundingClientRect();p.style.transition='stroke-dashoffset 1.2s cubic-bezier(.22,1,.36,1)';p.style.strokeDashoffset='0';});});}`,
    css: String.raw`[data-spark]{display:inline-block;width:100px;height:28px;color:var(--accent,#2563eb)}.kit-spark{width:100%;height:100%;display:block}` },
  { id: "dots", use: "a dotted progress bar that fills (the Accrue 'plan attainment' bar)",
    doc: `<div data-dots="86" data-dots-count="24">86%</div> (the number is the share filled; the text inside is replaced by the dots and kept as the accessible label).`,
    js: String.raw`function dots(){each('[data-dots]',function(el){var pct=Math.max(0,Math.min(100,parseFloat(el.getAttribute('data-dots'))||0)),n=parseInt(el.getAttribute('data-dots-count'),10)||24,label=el.textContent.trim()||pct+'%';el.textContent='';var cells=[];for(var i=0;i<n;i++){var c=d.createElement('i');c.className='kit-dot';el.appendChild(c);cells.push(c);}var on=Math.round(n*pct/100);el.setAttribute('role','img');el.setAttribute('aria-label',label);function fill(){cells.forEach(function(c,i){c.classList.toggle('is-on',i<on);c.style.transitionDelay=rm?'0ms':(i*25)+'ms';});}if(rm){fill();return;}whenShown(el,function(){cells.forEach(function(c){c.classList.remove('is-on');});void el.offsetWidth;fill();});});}`,
    css: String.raw`[data-dots]{display:flex;gap:4px;flex-wrap:nowrap;align-items:center}
.kit-dot{display:block;flex:1;max-width:10px;aspect-ratio:1;border-radius:2px;background:var(--line,#e5e7eb);transition:background .3s}
.kit-dot.is-on{background:var(--ink,#111)}` },
  { id: "orbit", use: "icons placed on a circle that slowly turns (an integrations visual)",
    doc: `<div data-orbit><span><svg>...</svg></span><span>...</span><span>...</span></div> (each child holds ONE inner element; the circle turns slowly and the icons stay upright; size it with CSS width, radius with --r).`,
    js: String.raw`function orbit(){each('[data-orbit]',function(el){var kids=[].slice.call(el.children);kids.forEach(function(k,i){k.style.setProperty('--i',i);k.style.setProperty('--n',kids.length);});});}`,
    css: String.raw`[data-orbit]{--r:min(38vw,130px);position:relative;width:min(100%,360px);aspect-ratio:1;margin-inline:auto;animation:kit-orbit 60s linear infinite}
[data-orbit]>*{position:absolute;top:50%;left:50%;width:48px;height:48px;margin:-24px;display:grid;place-items:center;border-radius:50%;background:var(--bg,#fff);border:1px solid var(--line,#e5e7eb);transform:rotate(calc(360deg / var(--n,6) * var(--i,0))) translate(var(--r)) rotate(calc(-360deg / var(--n,6) * var(--i,0)))}
[data-orbit]>*>*{display:block;animation:kit-orbit 60s linear infinite reverse}
@keyframes kit-orbit{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){[data-orbit],[data-orbit]>*>*{animation:none}}` },
  { id: "ruler", use: "tabs with a ruler of tick marks and a marker that slides to the chosen tab (the Accrue use-case tabs; add data-ruler to a data-tabs block)",
    doc: `<div data-tabs data-ruler> ... the same markup as tabs ... </div> (a ruler and a sliding marker appear under the tab list).`,
    js: String.raw`function ruler(){each('[data-tabs][data-ruler]',function(root){var list=root.querySelector('[role="tablist"]');if(!list)return;var ind=d.createElement('span');ind.className='kit-ruler-ind';ind.setAttribute('aria-hidden','true');list.appendChild(ind);function place(){var a=list.querySelector('[aria-selected="true"]');if(!a)return;var lb=list.getBoundingClientRect(),ab=a.getBoundingClientRect();ind.style.left=(ab.left-lb.left+ab.width/2)+'px';}place();root.addEventListener('click',function(){setTimeout(place,0);});root.addEventListener('keydown',function(){setTimeout(place,0);});addEventListener('resize',place);});}`,
    css: String.raw`[data-ruler] [role=tablist]{position:relative;justify-content:space-between;border-bottom:0;padding-bottom:30px}
[data-ruler] [role=tab]{border-bottom:0;flex:1;text-align:center}
[data-ruler] [role=tablist]::after{content:"";position:absolute;left:0;right:0;bottom:8px;height:12px;background:repeating-linear-gradient(90deg,var(--line,#ddd) 0 1px,transparent 1px 14px)}
.kit-ruler-ind{position:absolute;bottom:4px;width:2px;height:20px;background:var(--ink,#111);transform:translateX(-1px);transition:left .4s cubic-bezier(.22,1,.36,1)}
@media (prefers-reduced-motion:reduce){.kit-ruler-ind{transition:none}}` },
  { id: "menu", use: "a dropdown menu in the header (Solutions, Company): opens on click, closes on Escape or a click outside",
    doc: `<div data-menu><button type="button" data-menu-button aria-expanded="false">Solutions</button><div data-menu-panel><a href="...">...</a></div></div>.`,
    js: String.raw`function menu(){each('[data-menu]',function(root){var btn=root.querySelector('[data-menu-button]'),panel=root.querySelector('[data-menu-panel]');if(!btn||!panel)return;function set(o){btn.setAttribute('aria-expanded',o?'true':'false');panel.hidden=!o;}set(false);btn.addEventListener('click',function(e){e.stopPropagation();set(btn.getAttribute('aria-expanded')!=='true');});d.addEventListener('click',function(e){if(!root.contains(e.target))set(false);});root.addEventListener('keydown',function(e){if(e.key==='Escape'){set(false);btn.focus();}});});}`,
    css: String.raw`[data-menu]{position:relative;display:inline-block}
[data-menu-button]{appearance:none;background:none;border:0;font:inherit;color:inherit;cursor:pointer;padding:6px 0}
[data-menu-panel]{position:absolute;top:calc(100% + 8px);left:0;min-width:220px;background:var(--bg,#fff);border:1px solid var(--line,#e5e7eb);border-radius:var(--radius,8px);padding:8px;z-index:70;display:grid;gap:2px}
[data-menu-panel][hidden]{display:none}[data-menu-panel] a{padding:8px 10px;border-radius:6px;color:var(--ink,#111);text-decoration:none;white-space:nowrap}[data-menu-panel] a:hover{background:var(--line,#f1f1f1)}
[data-menu-button]{display:inline-flex;align-items:center;gap:6px}[data-menu-button]::after{content:"";display:inline-block;flex:none;width:6px;height:6px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:translateY(-2px) rotate(45deg);transition:transform .2s}[data-menu-button][aria-expanded="true"]::after{transform:translateY(1px) rotate(225deg)}
@media(hover:hover) and (min-width:861px){[data-menu]:hover>[data-menu-panel][hidden],[data-menu]:focus-within>[data-menu-panel][hidden]{display:grid}}
@media(max-width:860px){[data-menu]{display:block}[data-menu-panel]{position:static;min-width:0;border:0;background:none;padding:0 0 0 14px}[data-menu-panel] a{color:inherit}}` },
  { id: "scramble", use: "the letters of short labels and buttons run through random characters and settle, once when seen and again on hover (the Accrue label and button effect)",
    doc: `data-scramble on a short text element with no child elements (a label, a button's text span, a nav link). Best in a monospace font so nothing shifts. It replays on hover and keyboard focus of the nearest link or button; still for reduced motion.`,
    js: String.raw`function scramble(){each('[data-scramble]',function(el){if(el.children.length)return;var t=el.textContent;if(!t.trim())return;var host=el.closest('a,button')||el,busy=false,chars='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%/_';function run(){if(busy||rm)return;busy=true;var n=0,len=t.length,steps=Math.min(16,len+6);var id=setInterval(function(){n++;var out='';for(var i=0;i<len;i++){var c=t[i];out+=(c===' '||i<(n/steps)*len)?c:chars[(Math.random()*chars.length)|0];}el.textContent=out;if(n>=steps){clearInterval(id);el.textContent=t;busy=false;}},34);}host.addEventListener('mouseenter',run);host.addEventListener('focus',run,true);var o=io(function(es){if(es[0].isIntersecting){run();if(o)o.disconnect();}},{threshold:0.6});if(o)o.observe(el);});}`,
    css: String.raw`[data-scramble]{font-variant-ligatures:none}` },
  { id: "art", use: "an animated brushed-metal canvas behind a hero product window (drawn with our own code, no 3D library; paused off screen, still for reduced motion)",
    doc: `<canvas data-art="metal" class="ui-art"></canvas> inside a positioned box; size it with CSS (the canvas fills its box). Decorative: it is hidden from screen readers. Tint it to the theme with hex colours on the canvas or a parent: --art-light (the shine), --art-mid (the body), --art-dark (the grooves); without them it is silver.`,
    js: String.raw`function art(){each('canvas[data-art]',function(cv){var ctx=cv.getContext&&cv.getContext('2d');if(!ctx)return;cv.setAttribute('aria-hidden','true');var cs=getComputedStyle(cv);function rgb(v,def){var m=/^#([0-9a-f]{6})$/i.exec((cs.getPropertyValue(v)||'').trim());if(!m)return def;var n=parseInt(m[1],16);return [(n>>16)&255,(n>>8)&255,n&255].join(',');}var L=rgb('--art-light','255,255,255'),M=rgb('--art-mid','150,152,158'),D=rgb('--art-dark','30,32,36');var dpr=Math.min(2,devicePixelRatio||1),W=2,H=2,t=0,vis=true,tick=0;function draw(){ctx.clearRect(0,0,W,H);var bands=14,span=Math.hypot(W,H),bw=span/bands;ctx.save();ctx.translate(W/2,H/2);ctx.rotate(-0.9);for(var i=-2;i<bands+2;i++){var x=-span/2+i*bw+((t*bw*0.15)%(bw*2)),g=ctx.createLinearGradient(x,0,x+bw,0),k=(Math.sin(i*1.7+t*0.6)+1)/2;g.addColorStop(0,'rgba('+L+','+(0.55+0.3*k).toFixed(2)+')');g.addColorStop(0.45,'rgba('+M+','+(0.25+0.4*k).toFixed(2)+')');g.addColorStop(0.55,'rgba('+D+','+(0.1+0.35*k).toFixed(2)+')');g.addColorStop(1,'rgba('+L+',0.5)');ctx.fillStyle=g;ctx.fillRect(x,-span/2,bw,span);}ctx.restore();}function size(){var r=cv.getBoundingClientRect();W=Math.max(2,Math.round(r.width*dpr));H=Math.max(2,Math.round(r.height*dpr));cv.width=W;cv.height=H;draw();}size();addEventListener('resize',size);if(rm)return;var o=io(function(es){vis=es[0].isIntersecting;},{threshold:0});if(o)o.observe(cv);(function loop(){tick++;if(vis&&!d.hidden&&tick%2===0){t+=0.032;draw();}requestAnimationFrame(loop);})();});}`,
    css: String.raw`canvas[data-art]{display:block;width:100%;height:100%;position:absolute;inset:0}.ui-art-box{position:relative;overflow:hidden;background:var(--bg-alt,#f4f4f5)}` },
  /* The "wow" modules. Rules they all follow: the page is complete without JavaScript (every hidden or moved state is set only after the script armed the element, with .is-armed or under .js);
     reduced motion gets the finished state; only transform, opacity and clip-path move, so nothing shifts the layout; colours come from the site's own variables. */
  { id: "tilt", use: "cards and hero mock-ups that tilt in 3D toward the pointer with a moving highlight (desktop only)",
    doc: `data-tilt on a card, a .ui-window or a hero mock-up; optional data-tilt-max="8" (degrees, up to 20). The element leans toward the mouse and a soft --accent highlight follows it (drawn on the element's ::after, so do not use that pseudo-element yourself). Only for mouse pointers: touch screens and reduced motion get the plain element.`,
    js: String.raw`function tilt(){each('[data-tilt]',function(el){if(rm||!fine)return;var max=Math.min(20,parseFloat(el.getAttribute('data-tilt-max'))||8),busy=false,px=0,py=0;el.classList.add('is-armed');function paint(){busy=false;el.style.setProperty('--rx',(-py*max).toFixed(2)+'deg');el.style.setProperty('--ry',(px*max).toFixed(2)+'deg');el.style.setProperty('--gx',((px+1)*50).toFixed(1)+'%');el.style.setProperty('--gy',((py+1)*50).toFixed(1)+'%');}function queue(){if(!busy){busy=true;requestAnimationFrame(paint);}}el.addEventListener('pointermove',function(e){if(e.pointerType&&e.pointerType!=='mouse')return;var r=el.getBoundingClientRect();if(!r.width||!r.height)return;px=Math.max(-1,Math.min(1,(e.clientX-r.left)/r.width*2-1));py=Math.max(-1,Math.min(1,(e.clientY-r.top)/r.height*2-1));el.classList.add('is-tilting');queue();});el.addEventListener('pointerleave',function(){px=0;py=0;el.classList.remove('is-tilting');queue();});});}`,
    css: String.raw`[data-tilt].is-armed{transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .6s cubic-bezier(.22,1,.36,1);will-change:transform}
[data-tilt].is-armed.is-tilting{transition-duration:.12s}
[data-tilt].is-armed::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .3s;background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),color-mix(in srgb,var(--accent,#2563eb) 22%,transparent),transparent 60%)}
[data-tilt].is-armed.is-tilting::after{opacity:1}
@media (prefers-reduced-motion:reduce){[data-tilt].is-armed{transform:none;transition:none}[data-tilt].is-armed::after{display:none}}` },
  { id: "spotlight", use: "a soft light that follows the cursor across a section or card grid, with a glowing card border (desktop only)",
    doc: `data-spotlight on a section or a grid of cards: a soft --accent light follows the mouse over the container and each direct child (or each [data-spotlight-card] inside it) gets a glowing border where the light touches it. The script sets --mx and --my (px) on the container and on every card, so you can use them in your own CSS. Uses ::before of the container and ::after of the cards. Mouse only; static for touch and reduced motion.`,
    js: String.raw`function spotlight(){each('[data-spotlight]',function(root){if(rm||!fine)return;var cards=[].slice.call(root.querySelectorAll('[data-spotlight-card]'));if(!cards.length)cards=[].slice.call(root.children);cards.forEach(function(c){c.classList.add('kit-spot-card');});root.classList.add('is-armed');var busy=false,x=0,y=0;function paint(){busy=false;var rr=root.getBoundingClientRect();root.style.setProperty('--mx',x+'px');root.style.setProperty('--my',y+'px');cards.forEach(function(c){var r=c.getBoundingClientRect();c.style.setProperty('--mx',(x-(r.left-rr.left))+'px');c.style.setProperty('--my',(y-(r.top-rr.top))+'px');});}root.addEventListener('pointermove',function(e){if(e.pointerType&&e.pointerType!=='mouse')return;var r=root.getBoundingClientRect();x=e.clientX-r.left;y=e.clientY-r.top;root.classList.add('is-lit');if(!busy){busy=true;requestAnimationFrame(paint);}});root.addEventListener('pointerleave',function(){root.classList.remove('is-lit');});});}`,
    css: String.raw`:where([data-spotlight].is-armed){position:relative}
[data-spotlight].is-armed{isolation:isolate}
[data-spotlight].is-armed::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit;opacity:0;transition:opacity .4s;background:radial-gradient(480px circle at var(--mx,50%) var(--my,50%),color-mix(in srgb,var(--accent,#2563eb) 13%,transparent),transparent 70%)}
[data-spotlight].is-lit::before{opacity:1}
:where(.kit-spot-card){position:relative}
.kit-spot-card::after{content:"";position:absolute;inset:0;padding:1px;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .3s;background:radial-gradient(240px circle at var(--mx,50%) var(--my,50%),var(--accent,#2563eb),transparent 70%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
[data-spotlight].is-lit .kit-spot-card::after{opacity:1}
@media (prefers-reduced-motion:reduce){[data-spotlight].is-armed::before,.kit-spot-card::after{transition:none}}` },
  { id: "mesh", use: "a slowly drifting colour-mesh background behind a hero or section, CSS only and GPU friendly",
    doc: `data-mesh on a box (hero, section, card): two oversized layers of soft colour blobs drift slowly behind its content (drawn with ::before and ::after, so keep those free). Colours: set --mesh-1, --mesh-2, --mesh-3 on the box or a parent (any colour); without them it uses tints of --accent. Only transform moves; it pauses off screen and stands still for reduced motion. The box needs no extra markup; give it a background of its own colour (--bg) if you want a solid base.`,
    js: String.raw`function mesh(){each('[data-mesh]',function(el){if(rm)return;el.classList.add('is-armed');var o=io(function(es){es.forEach(function(e){e.target.classList.toggle('is-idle',!e.isIntersecting);});},{threshold:0});if(o)o.observe(el);});}`,
    css: String.raw`[data-mesh]{position:relative;isolation:isolate;overflow:hidden}
[data-mesh]::before,[data-mesh]::after{content:"";position:absolute;inset:-30%;z-index:-1;pointer-events:none;will-change:transform}
[data-mesh]::before{background:radial-gradient(40% 40% at 25% 30%,var(--mesh-1,color-mix(in srgb,var(--accent,#2563eb) 45%,transparent)),transparent 70%),radial-gradient(35% 35% at 75% 25%,var(--mesh-2,color-mix(in srgb,var(--accent,#2563eb) 25%,transparent)),transparent 70%);animation:kit-mesh-a 28s ease-in-out infinite alternate}
[data-mesh]::after{background:radial-gradient(45% 45% at 60% 75%,var(--mesh-3,color-mix(in srgb,var(--accent,#2563eb) 32%,var(--bg,#fff))),transparent 70%);opacity:.85;animation:kit-mesh-b 36s ease-in-out infinite alternate}
[data-mesh].is-idle::before,[data-mesh].is-idle::after{animation-play-state:paused}
@keyframes kit-mesh-a{from{transform:translate3d(-4%,-3%,0) rotate(0deg) scale(1)}to{transform:translate3d(5%,4%,0) rotate(14deg) scale(1.12)}}
@keyframes kit-mesh-b{from{transform:translate3d(4%,3%,0) rotate(0deg) scale(1.08)}to{transform:translate3d(-5%,-4%,0) rotate(-12deg) scale(1)}}
@media (prefers-reduced-motion:reduce){[data-mesh]::before,[data-mesh]::after{animation:none}}` },
  { id: "words", use: "a headline whose words rise one by one out of a mask when scrolled into view",
    doc: `data-words on a heading or short paragraph (plain text, inline <em>/<strong>/<a> are fine): when it scrolls into view each word rises out of a clipped line, about 60 ms apart (data-words-step="90" changes the gap in ms). The script wraps the words in aria-hidden spans and puts the full text in aria-label, so screen readers read the heading once; without JavaScript, or with reduced motion, the heading is ordinary visible text. Use on the h1 and the section h2s, not on body text.`,
    js: String.raw`function words(){each('[data-words]',function(el){if(rm||el.getAttribute('data-ready')||!('IntersectionObserver' in window))return;var label=el.textContent.replace(/\s+/g,' ').trim(),step=parseInt(el.getAttribute('data-words-step'),10)||60,n=0;if(!label)return;el.setAttribute('data-ready','1');el.setAttribute('aria-label',label);function walk(node){[].slice.call(node.childNodes).forEach(function(c){if(c.nodeType===3){var frag=d.createDocumentFragment();c.nodeValue.split(/(\s+)/).forEach(function(p){if(!p)return;if(/^\s+$/.test(p)){frag.appendChild(d.createTextNode(' '));return;}var w=d.createElement('span'),i=d.createElement('span');w.className='kit-w';w.setAttribute('aria-hidden','true');i.className='kit-wi';i.textContent=p;i.style.transitionDelay=Math.min(n++*step,900)+'ms';w.appendChild(i);frag.appendChild(w);});c.parentNode.replaceChild(frag,c);}else if(c.nodeType===1&&c.tagName!=='BR')walk(c);});}walk(el);el.classList.add('is-armed');var o=io(function(es){es.forEach(function(e){if(e.isIntersecting){el.classList.add('is-in');o.disconnect();}});},{threshold:.2});o.observe(el);});}`,
    css: String.raw`[data-words] .kit-w{display:inline-block;overflow:hidden;vertical-align:top;padding:0 .06em .14em;margin:0 -.06em -.14em}
[data-words].is-armed .kit-wi{display:inline-block;transform:translate3d(0,112%,0);transition:transform .85s cubic-bezier(.22,1,.36,1)}
[data-words].is-armed.is-in .kit-wi{transform:none}
@media (prefers-reduced-motion:reduce){[data-words].is-armed .kit-wi{transform:none;transition:none}}
@media print{[data-words].is-armed .kit-wi{transform:none}}` },
  { id: "hscroll", use: "a gallery that glides sideways while the visitor scrolls down (a sticky section); a swipeable row on phones",
    doc: `<section data-hscroll><h2>Optional heading</h2><div class="hscroll-track"><article>card</article><article>card</article>...</div></section>. On screens 768px wide and up the section pins and the track slides left as the page scrolls (the script sets the section height and --hs-progress 0 to 1 on it; any heading in the section stays pinned with it); on phones, short windows and for reduced motion the track is a normal swipeable row with snap points. Give the section no padding and no ancestor with overflow hidden (sticky needs it); put side padding on .hscroll-track; the gap is --hs-gap. Cards size themselves (about 62vw, max 520px); use 4 or more.`,
    js: String.raw`function hscroll(){each('[data-hscroll]',function(sec){var track=sec.querySelector('.hscroll-track');if(!track)return;if(!track.hasAttribute('tabindex'))track.setAttribute('tabindex','0');if(rm)return;var stage=null,dist=0,busy=false;function arm(){if(stage)return;stage=d.createElement('div');stage.className='kit-hs-stage';while(sec.firstChild)stage.appendChild(sec.firstChild);sec.appendChild(stage);sec.classList.add('is-armed');}function disarm(){if(!stage)return;while(stage.firstChild)sec.appendChild(stage.firstChild);sec.removeChild(stage);stage=null;sec.classList.remove('is-armed');sec.style.height='';sec.style.removeProperty('--hs-progress');track.style.transform='';}function update(){busy=false;if(!stage)return;var r=sec.getBoundingClientRect(),p=Math.max(0,Math.min(1,-r.top/Math.max(1,dist)));track.style.transform='translate3d('+(-dist*p).toFixed(1)+'px,0,0)';sec.style.setProperty('--hs-progress',p.toFixed(3));}function measure(){if(innerWidth<768||innerHeight<480){disarm();return;}arm();dist=track.scrollWidth-stage.clientWidth;if(dist<24){disarm();return;}sec.style.height=(dist+innerHeight)+'px';update();}function queue(){if(!busy){busy=true;requestAnimationFrame(update);}}track.addEventListener('focusin',function(e){if(!stage)return;var card=e.target;while(card.parentNode&&card.parentNode!==track)card=card.parentNode;if(card.parentNode!==track)return;var tr=track.getBoundingClientRect(),cr=card.getBoundingClientRect(),want=(cr.left-tr.left)-(stage.clientWidth-cr.width)/2,p=Math.max(0,Math.min(1,want/Math.max(1,dist)));stage.scrollLeft=0;scrollTo(0,scrollY+sec.getBoundingClientRect().top+p*dist);});addEventListener('scroll',queue,{passive:true});addEventListener('resize',measure);addEventListener('load',measure);measure();});}`,
    css: String.raw`[data-hscroll] .hscroll-track{display:flex;gap:var(--hs-gap,clamp(14px,2vw,24px));overflow-x:auto;scroll-snap-type:x proximity;padding-bottom:12px}
[data-hscroll] .hscroll-track>*{flex:0 0 min(78vw,440px);scroll-snap-align:start}
.kit-hs-stage{position:sticky;top:0;height:100vh;overflow:hidden;display:flex;flex-direction:column;justify-content:center}
[data-hscroll].is-armed .hscroll-track{overflow:visible;width:max-content;min-width:100%;scroll-snap-type:none;padding-bottom:0;will-change:transform}
[data-hscroll].is-armed .hscroll-track>*{flex-basis:min(62vw,520px)}
@media (prefers-reduced-motion:reduce){[data-hscroll] .hscroll-track{scroll-behavior:auto;will-change:auto}}` },
  { id: "compare", use: "a before/after slider: drag a handle (or use the arrow keys) to wipe between two pictures",
    doc: `<div data-compare data-compare-start="50"><img src="before.jpg" alt="Before: ..."><img src="after.jpg" alt="After: ..."></div> (exactly two children, any elements of the same size; the FIRST shows on the left of the handle, the SECOND on the right; optional data-compare-before="Before" and data-compare-after="After" name the sides for screen readers). The script adds a real range input (keyboard: arrows, Home, End; mouse and touch: drag anywhere) and a handle, and sets --pos on the box. Without JavaScript the two children simply stack and both show.`,
    js: String.raw`function compare(){each('[data-compare]',function(el){var kids=[].slice.call(el.children);if(kids.length<2||el.getAttribute('data-ready'))return;el.setAttribute('data-ready','1');var a=kids[0],b=kids[1],start=parseFloat(el.getAttribute('data-compare-start')),la=el.getAttribute('data-compare-before')||'Before',lb=el.getAttribute('data-compare-after')||'After';start=isNaN(start)?50:Math.max(0,Math.min(100,start));a.classList.add('kit-cmp-a');b.classList.add('kit-cmp-b');var bar=d.createElement('span'),knob=d.createElement('span'),rg=d.createElement('input');bar.className='kit-cmp-bar';bar.setAttribute('aria-hidden','true');knob.className='kit-cmp-knob';bar.appendChild(knob);rg.type='range';rg.min='0';rg.max='100';rg.step='1';rg.value=String(start);rg.className='kit-cmp-range';rg.setAttribute('aria-label',la+' and '+lb+': move to compare');function set(){var v=Number(rg.value);el.style.setProperty('--pos',v+'%');rg.setAttribute('aria-valuetext',v+'% '+la+', '+(100-v)+'% '+lb);}rg.addEventListener('input',set);el.appendChild(rg);el.appendChild(bar);el.classList.add('is-armed');set();});}`,
    css: String.raw`[data-compare].is-armed{position:relative;display:grid;overflow:hidden;user-select:none}
[data-compare].is-armed>.kit-cmp-a,[data-compare].is-armed>.kit-cmp-b{grid-area:1/1;display:block;width:100%;height:100%;min-width:0;object-fit:cover}
[data-compare].is-armed>.kit-cmp-a{z-index:1;clip-path:inset(0 calc(100% - var(--pos,50%)) 0 0)}
.kit-cmp-bar{position:absolute;top:0;bottom:0;left:var(--pos,50%);width:2px;margin-left:-1px;background:var(--bg,#fff);pointer-events:none;z-index:3}
.kit-cmp-knob{position:absolute;top:50%;left:50%;width:36px;height:36px;margin:-18px;border-radius:50%;background:var(--bg,#fff);border:2px solid var(--ink,#111);color:var(--ink,#111);display:grid;place-items:center;font-size:.8rem;line-height:1}
.kit-cmp-knob::before{content:"\2039\00a0\203a"}
.kit-cmp-range{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize;z-index:4;touch-action:pan-y;appearance:none;-webkit-appearance:none;background:transparent}
.kit-cmp-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:2px;height:48px}
.kit-cmp-range::-moz-range-thumb{width:2px;height:48px;border:0}
.kit-cmp-range:focus-visible~.kit-cmp-bar .kit-cmp-knob{outline:2px solid var(--accent,#2563eb);outline-offset:3px}` },
  { id: "magnetic", use: "buttons and links that lean a little toward the pointer when it comes near (desktop only)",
    doc: `data-magnetic on a button or link; optional value is the strength, data-magnetic="0.3" (0.1 to 0.5, default 0.25). When the mouse is within about 48px the element drifts toward it (the CSS translate property, so your own hover transforms still work) and eases back when it leaves. Use on 1 to 3 primary buttons only. Not for touch screens or reduced motion.`,
    js: String.raw`function magnetic(){var els=[].slice.call(d.querySelectorAll('[data-magnetic]'));if(!els.length||rm||!fine)return;var items=els.map(function(e){if(getComputedStyle(e).display==='inline')e.style.display='inline-block';return {e:e,s:Math.min(.5,parseFloat(e.getAttribute('data-magnetic'))||.25),x:0,y:0};}),busy=false,px=-9999,py=-9999;function paint(){busy=false;items.forEach(function(it){var r=it.e.getBoundingClientRect(),cx=r.left-it.x+r.width/2,cy=r.top-it.y+r.height/2,dx=px-cx,dy=py-cy,near=Math.hypot(dx,dy)<Math.max(r.width,r.height)/2+48,tx=near?dx*it.s:0,ty=near?dy*it.s:0;if(Math.abs(tx-it.x)<.1&&Math.abs(ty-it.y)<.1)return;it.x=tx;it.y=ty;it.e.style.translate=tx.toFixed(1)+'px '+ty.toFixed(1)+'px';});}function queue(){if(!busy){busy=true;requestAnimationFrame(paint);}}addEventListener('pointermove',function(e){if(e.pointerType&&e.pointerType!=='mouse')return;px=e.clientX;py=e.clientY;queue();},{passive:true});d.documentElement.addEventListener('pointerleave',function(){px=-9999;py=-9999;queue();});}`,
    css: String.raw`[data-magnetic]{transition:translate .35s cubic-bezier(.22,1,.36,1);will-change:translate}
@media (prefers-reduced-motion:reduce){[data-magnetic]{translate:none!important;transition:none}}` },
  { id: "maskreveal", use: "pictures and boxes uncovered by a clip-path wipe (from the left, right, bottom, top or a growing circle) as they scroll in",
    doc: `data-mask="left|right|up|down|circle" on an image, a figure or a box: it is uncovered once when scrolled into view (left: the edge moves to the right; up: it moves upward from the bottom; circle: grows from the centre); direct <img>, <picture> and <video> children also settle from a slight zoom. Optional data-delay="150" (ms). Visible without JavaScript, for reduced motion and when printed. Vary the directions; do not combine with data-reveal on the same element.`,
    js: String.raw`function maskreveal(){var els=[].slice.call(d.querySelectorAll('[data-mask]'));if(!els.length)return;function show(t){var dl=t.getAttribute('data-delay');if(dl)t.style.transitionDelay=dl+'ms';t.classList.add('is-wiped');}var wait=els.filter(function(e){if(rm||!/^(left|right|up|down|circle)$/.test(e.getAttribute('data-mask'))){e.classList.add('is-wiped');return false;}return true;});if(!wait.length)return;var tk=0;function check(){wait=wait.filter(function(t){var r=t.getBoundingClientRect();if(r.top<innerHeight*.88&&r.bottom>0){show(t);return false;}return true;});if(!wait.length){removeEventListener('scroll',on);removeEventListener('resize',on);}}function on(){if(!tk)tk=requestAnimationFrame(function(){tk=0;check();});}addEventListener('scroll',on,{passive:true});addEventListener('resize',on);check();}`,
    css: String.raw`.js [data-mask]{transition:clip-path 1s cubic-bezier(.77,0,.18,1)}
.js [data-mask=left]:not(.is-wiped){clip-path:inset(-60px 100% -60px -60px)}
.js [data-mask=right]:not(.is-wiped){clip-path:inset(-60px -60px -60px 100%)}
.js [data-mask=up]:not(.is-wiped){clip-path:inset(100% -60px -60px -60px)}
.js [data-mask=down]:not(.is-wiped){clip-path:inset(-60px -60px 100% -60px)}
.js [data-mask=circle]:not(.is-wiped){clip-path:circle(0% at 50% 50%)}
.js [data-mask].is-wiped{clip-path:inset(-60px)}.js [data-mask=circle].is-wiped{clip-path:circle(80% at 50% 50%)}
.js [data-mask]>img,.js [data-mask]>picture,.js [data-mask]>video{transition:transform 1.4s cubic-bezier(.22,1,.36,1)}
.js [data-mask]:not(.is-wiped)>img,.js [data-mask]:not(.is-wiped)>picture,.js [data-mask]:not(.is-wiped)>video{transform:scale(1.08)}
@media (prefers-reduced-motion:reduce){.js [data-mask]{clip-path:none!important;transition:none}.js [data-mask]>img,.js [data-mask]>picture,.js [data-mask]>video{transform:none!important;transition:none}}
@media print{.js [data-mask]{clip-path:none!important}}` },
  { id: "scrollcolor", use: "the page ground and ink colours change smoothly as dark, light or coloured sections cross the middle of the screen",
    doc: `data-ground="dark|light|#0b1d3a" on a section: while it is across the middle of the screen the page's --bg, --ink, --muted and --line tokens change (smooth colour fade), then return to the site's own values after it. dark and light are the darker and lighter of the site's own --bg and --ink (so the palette is inverted, nothing new is invented); a hex or any CSS colour gives that ground with whichever of the two inks reads better. Needs --bg and --ink defined in :root. Style sections with var(--bg) and var(--ink), not fixed colours, so they follow. Reduced motion: the change is instant.`,
    js: String.raw`function scrollcolor(){var secs=[].slice.call(d.querySelectorAll('[data-ground]'));if(!secs.length||!('IntersectionObserver' in window))return;var root=d.documentElement,cs=getComputedStyle(root),bg0=cs.getPropertyValue('--bg').trim(),ink0=cs.getPropertyValue('--ink').trim(),cx=d.createElement('canvas').getContext('2d');if(!bg0||!ink0||!cx)return;function lum(c){cx.clearRect(0,0,1,1);cx.fillStyle='#000';cx.fillStyle=c;cx.fillRect(0,0,1,1);var p=cx.getImageData(0,0,1,1).data;return (.2126*p[0]+.7152*p[1]+.0722*p[2])/255;}var dark=lum(bg0)<lum(ink0)?bg0:ink0,light=dark===bg0?ink0:bg0,mix=!!(window.CSS&&CSS.supports&&CSS.supports('color','color-mix(in srgb,red,blue)')),cur=null,last=null,timer=0;function apply(g){if(g===last)return;last=g;if(g){var bg=bg0,ink=ink0;if(g==='dark'){bg=dark;ink=light;}else if(g==='light'){bg=light;ink=dark;}else if(window.CSS&&CSS.supports&&CSS.supports('color',g)){bg=g;ink=lum(g)>.5?dark:light;}root.style.setProperty('--bg',bg);root.style.setProperty('--ink',ink);if(mix){root.style.setProperty('--muted','color-mix(in srgb,'+ink+' 62%,'+bg+')');root.style.setProperty('--line','color-mix(in srgb,'+ink+' 16%,'+bg+')');}}else['--bg','--ink','--muted','--line'].forEach(function(k){root.style.removeProperty(k);});root.setAttribute('data-ground-now',g||'');if(!rm){root.classList.add('is-grounding');clearTimeout(timer);timer=setTimeout(function(){root.classList.remove('is-grounding');},900);}}var o=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)cur=e.target;else if(cur===e.target)cur=null;});apply(cur?cur.getAttribute('data-ground'):null);},{rootMargin:'-50% 0px -50% 0px'});secs.forEach(function(s){o.observe(s);});}`,
    css: String.raw`html.is-grounding *,html.is-grounding *::before,html.is-grounding *::after{transition:background-color .7s ease,color .7s ease,border-color .7s ease,fill .7s ease,stroke .7s ease!important}
@media (prefers-reduced-motion:reduce){html.is-grounding *,html.is-grounding *::before,html.is-grounding *::after{transition:none!important}}` },
  { id: "progress", use: "a thin reading-progress bar fixed to the top of the page (only when the reference shows one or the client asks for it; never by default)",
    doc: `<div data-progress aria-hidden="true"></div> anywhere in the body (best right after <body>): a 3px bar in --accent fixed to the top fills as the page is read. Optional data-progress="#article" (a CSS selector) measures that element instead of the whole page. Hidden without JavaScript.`,
    js: String.raw`function progress(){each('[data-progress]',function(bar){bar.setAttribute('aria-hidden','true');var sel=bar.getAttribute('data-progress'),tgt=null,busy=false;try{tgt=sel&&sel!=='page'?d.querySelector(sel):null;}catch(e){tgt=null;}function upd(){busy=false;var p=0;if(tgt){var r=tgt.getBoundingClientRect(),span=r.height-innerHeight;p=span>0?-r.top/span:(r.bottom<=innerHeight?1:0);}else{var h=d.documentElement.scrollHeight-innerHeight;p=h>0?scrollY/h:0;}bar.style.setProperty('--p',Math.max(0,Math.min(1,p)).toFixed(4));}function queue(){if(!busy){busy=true;requestAnimationFrame(upd);}}addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue);upd();});}`,
    css: String.raw`[data-progress]{display:none}
.js [data-progress]{display:block;position:fixed;top:0;left:0;right:0;height:3px;z-index:90;pointer-events:none;background:var(--accent,#2563eb);transform-origin:0 50%;transform:scaleX(var(--p,0));transition:transform .12s linear}
@media (prefers-reduced-motion:reduce){.js [data-progress]{transition:none}}` },
  // The preloader is plain CSS first: it covers the first screen at the first paint (css/kit.css loads in the head) and lifts by itself after about
  // two seconds even without JavaScript; the script lifts it as soon as the page has loaded (never sooner than 0.7 s, so it does not flash).
  { id: "preloader", use: "a short loading screen when the page opens (the name or logo, a line or a 0-100 count), then it lifts away (only when the reference has a preloader; never by default)",
    doc: `<div class="ui-preloader" data-preloader="fade|curtain|count" aria-hidden="true"><span class="ui-preloader-mark">the client's name or logo</span><span class="ui-preloader-bar"></span></div> as the FIRST element in <body>, on every page: it covers the screen while the page loads, then lifts away (fade: it fades; curtain: it slides up; count: a number runs to 100% inside <span class="ui-preloader-count">0%</span>). It never stays longer than about two seconds, even without JavaScript, and is never shown for reduced motion or in print. Colours come from --bg, --ink, --accent and --line. Only when the reference has a preloader.`,
    js: String.raw`function preloader(){var p=d.querySelector('[data-preloader]');if(!p)return;var c=p.querySelector('.ui-preloader-count');if(c&&!rm){var n=0,iv=setInterval(function(){n=Math.min(100,n+Math.max(1,Math.ceil((100-n)/6)));c.textContent=n+'%';if(n>=100)clearInterval(iv);},60);}function done(){setTimeout(function(){p.classList.add('is-done');setTimeout(function(){if(p.parentNode)p.parentNode.removeChild(p);},800);},Math.max(0,700-(window.performance?performance.now():0)));}if(d.readyState==='complete')done();else addEventListener('load',done);}`,
    css: String.raw`[data-preloader]{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;align-content:center;gap:18px;background:var(--bg,#fff);color:var(--ink,#111);pointer-events:none;animation:kpl-fade .5s cubic-bezier(.7,0,.2,1) 2s forwards}
[data-preloader].is-done{animation:kpl-fade2 .5s cubic-bezier(.7,0,.2,1) forwards}
[data-preloader=curtain]{animation-name:kpl-up}[data-preloader=curtain].is-done{animation-name:kpl-up2}
.ui-preloader-mark{font-size:clamp(22px,3vw,34px);font-weight:600;letter-spacing:-.03em}
.ui-preloader-bar{position:relative;display:block;width:min(220px,50vw);height:2px;overflow:hidden;background:var(--line,#e5e5e5)}
.ui-preloader-bar::after{content:"";position:absolute;inset:0;background:var(--accent,#2563eb);transform-origin:0 50%;animation:kpl-bar 1.6s cubic-bezier(.4,0,.2,1) forwards}
.ui-preloader-count{font:600 14px var(--mono,ui-monospace,monospace);color:var(--muted,#666)}
@keyframes kpl-fade{to{opacity:0;visibility:hidden}}@keyframes kpl-fade2{to{opacity:0;visibility:hidden}}
@keyframes kpl-up{to{transform:translateY(-100%);visibility:hidden}}@keyframes kpl-up2{to{transform:translateY(-100%);visibility:hidden}}
@keyframes kpl-bar{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@media (prefers-reduced-motion:reduce){[data-preloader]{display:none}}@media print{[data-preloader]{display:none}}` },
  // A row of cards that is wider than the screen is a CAROUSEL, never a bare scrolling strip with a browser scrollbar under it.
  { id: "carousel", use: "a row of cards (quotes, products, posts, team) that slides: arrows, dots, swipe and drag, arrow keys, optional autoplay; no visible scrollbar",
    doc: `<div class="ui-carousel" data-carousel aria-label="what the row holds"><ul class="ui-carousel-track"><li>card</li><li>card</li>...</ul></div> for ANY row of cards that does not fit the width (data-carousel="peek": one wide card in the centre with its neighbours cut off at both edges, starting on the second card: a platform or product row like SaaS references show it) (quotes, products, posts, team, events). Never write your own overflow-x:auto row: a bare scrollbar under cards looks unfinished. The script adds previous/next buttons and dots, swipe and mouse drag, and arrow keys; data-carousel="auto" also moves on every 5 s (paused on hover and focus, never for reduced motion). Card width: --carousel-item (default min(380px, 85%)); gap: --carousel-gap. Without JavaScript the row still scrolls by touch.`,
    js: String.raw`function carousel(){each('[data-carousel]',function(c){var t=c.querySelector('.ui-carousel-track')||c.firstElementChild;if(!t||c.querySelector('.ui-carousel-nav'))return;t.classList.add('ui-carousel-track');if(c.getAttribute('data-carousel')==='peek'&&t.children[1])setTimeout(function(){var m=t.children[1];t.scrollLeft=m.offsetLeft-(t.clientWidth-m.offsetWidth)/2;},60);var items=[].slice.call(t.children);if(items.length<2)return;function mk(tag,cls,label,text){var e=d.createElement(tag);if(cls)e.className=cls;if(label)e.setAttribute('aria-label',label);if(text)e.textContent=text;if(tag==='button')e.type='button';return e;}var nav=mk('div','ui-carousel-nav'),dots=mk('div','ui-carousel-dots','Choose a slide'),arrows=mk('div','ui-carousel-arrows'),prev=mk('button','','Previous','←'),next=mk('button','','Next','→');dots.setAttribute('role','group');arrows.appendChild(prev);arrows.appendChild(next);nav.appendChild(dots);nav.appendChild(arrows);c.appendChild(nav);items.forEach(function(it,i){var b=d.createElement('button');b.type='button';b.setAttribute('aria-label','Slide '+(i+1));b.addEventListener('click',function(){go(i);});dots.appendChild(b);});function step(){return items[1]?Math.max(1,items[1].offsetLeft-items[0].offsetLeft):Math.max(1,t.clientWidth);}function idx(){return Math.round(t.scrollLeft/step());}function go(i){i=Math.max(0,Math.min(items.length-1,i));t.scrollTo({left:items[i].offsetLeft-items[0].offsetLeft,behavior:rm?'auto':'smooth'});}function upd(){var max=t.scrollWidth-t.clientWidth,i=idx();c.classList.toggle('is-static',max<4);prev.disabled=t.scrollLeft<4;next.disabled=t.scrollLeft>max-4;[].forEach.call(dots.children,function(b,k){b.setAttribute('aria-current',k===i?'true':'false');});}prev.addEventListener('click',function(){go(idx()-1);});next.addEventListener('click',function(){go(idx()+1);});var u=0;t.addEventListener('scroll',function(){clearTimeout(u);u=setTimeout(upd,60);},{passive:true});addEventListener('resize',upd);if(!t.hasAttribute('tabindex'))t.setAttribute('tabindex','0');t.addEventListener('keydown',function(e){if(e.key==='ArrowRight'){e.preventDefault();go(idx()+1);}else if(e.key==='ArrowLeft'){e.preventDefault();go(idx()-1);}});var down=false,moved=false,sx=0,sl=0;t.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse'||e.button!==0)return;down=true;moved=false;sx=e.clientX;sl=t.scrollLeft;t.classList.add('is-dragging');});t.addEventListener('pointermove',function(e){if(!down)return;if(Math.abs(e.clientX-sx)>4)moved=true;t.scrollLeft=sl-(e.clientX-sx);});addEventListener('pointerup',function(){if(!down)return;down=false;t.classList.remove('is-dragging');go(idx());});t.addEventListener('click',function(e){if(moved){e.preventDefault();e.stopPropagation();moved=false;}},true);if(c.getAttribute('data-carousel')==='auto'&&!rm){setInterval(function(){if(c.matches(':hover')||c.contains(d.activeElement)||d.hidden)return;var max=t.scrollWidth-t.clientWidth;if(t.scrollLeft>=max-4)go(0);else go(idx()+1);},5000);}upd();});}`,
    css: String.raw`.ui-carousel{position:relative}
.ui-carousel-track{display:flex;gap:var(--carousel-gap,18px);overflow-x:auto;scroll-snap-type:x mandatory;list-style:none;margin:0;padding:4px 2px;overscroll-behavior-x:contain}
[data-carousel=peek] .ui-carousel-track{padding-inline:max(16px,calc((100% - min(62%,780px))/2))}
[data-carousel=peek] .ui-carousel-track>*{flex:0 0 min(62%,780px);scroll-snap-align:center}
@media (max-width:700px){[data-carousel=peek] .ui-carousel-track>*{flex-basis:84%}}
.ui-carousel-track>*{flex:0 0 var(--carousel-item,min(380px,85%));scroll-snap-align:start}
.js .ui-carousel-track{scrollbar-width:none;cursor:grab}.js .ui-carousel-track::-webkit-scrollbar{display:none}.js .ui-carousel-track.is-dragging{cursor:grabbing;scroll-snap-type:none;user-select:none}
.ui-carousel-track:focus-visible{outline:2px solid var(--accent,#2563eb);outline-offset:4px}
.ui-carousel-nav{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:22px}
.ui-carousel.is-static .ui-carousel-nav{display:none}
.ui-carousel-dots{display:flex;flex-wrap:wrap}
.ui-carousel-dots button{width:28px;height:28px;display:grid;place-items:center;padding:0;border:0;background:none;cursor:pointer}
.ui-carousel-dots button::before{content:"";width:8px;height:8px;border-radius:999px;background:var(--line,#ddd);transition:width .3s,background .3s}
.ui-carousel-dots button[aria-current=true]::before{width:24px;background:var(--accent,#2563eb)}
.ui-carousel-arrows{display:flex;gap:8px}
.ui-carousel-arrows button{width:44px;height:44px;border-radius:999px;border:1px solid var(--line,#ddd);background:var(--bg,#fff);color:var(--ink,#111);font-size:18px;cursor:pointer;transition:background .2s,color .2s,opacity .2s}
.ui-carousel-arrows button:hover:not(:disabled){background:var(--ink,#111);color:var(--bg,#fff)}
.ui-carousel-arrows button:disabled{opacity:.35;cursor:default}
@media (prefers-reduced-motion:reduce){.ui-carousel-dots button::before{transition:none}}` },
  { id: "aurora", use: "a soft aurora of blurred colour that slowly turns and breathes behind a hero or section (CSS only)",
    doc: `data-aurora on a box (hero, section, card): two blurred colour fields turn and breathe behind its content (drawn with ::before and ::after, so keep those free). Colours: --aurora-1, --aurora-2 (any colour); without them tints of --accent are used. Pauses off screen, still for reduced motion.`,
    js: String.raw`function aurora(){each('[data-aurora]',function(el){if(rm)return;var o=io(function(es){es.forEach(function(e){e.target.classList.toggle('is-idle',!e.isIntersecting);});},{threshold:0});if(o)o.observe(el);});}`,
    css: String.raw`[data-aurora]{position:relative;isolation:isolate;overflow:hidden}
[data-aurora]::before,[data-aurora]::after{content:"";position:absolute;z-index:-1;pointer-events:none;border-radius:50%;filter:blur(70px);will-change:transform}
[data-aurora]::before{width:60%;aspect-ratio:1;left:-10%;top:-30%;background:var(--aurora-1,color-mix(in srgb,var(--accent,#2563eb) 55%,transparent));opacity:.55;animation:kit-aurora-a 22s ease-in-out infinite alternate}
[data-aurora]::after{width:55%;aspect-ratio:1;right:-10%;bottom:-35%;background:var(--aurora-2,color-mix(in srgb,var(--accent,#2563eb) 30%,#f0abfc));opacity:.5;animation:kit-aurora-b 26s ease-in-out infinite alternate}
[data-aurora].is-idle::before,[data-aurora].is-idle::after{animation-play-state:paused}
@keyframes kit-aurora-a{0%{transform:translate(0,0) rotate(0) scale(1)}100%{transform:translate(30%,25%) rotate(80deg) scale(1.25)}}
@keyframes kit-aurora-b{0%{transform:translate(0,0) rotate(0) scale(1.1)}100%{transform:translate(-28%,-22%) rotate(-70deg) scale(.9)}}
@media (prefers-reduced-motion:reduce){[data-aurora]::before,[data-aurora]::after{animation:none}}` },
  { id: "floaters", use: "small shapes (rings, plus signs, dots, squares) drifting and turning slowly in the background of a hero or section",
    doc: `data-floaters on a box (it gets position:relative): 9 small decorative shapes drift behind its content. Optional value picks the shape: data-floaters="ring" (also plus, dot, square, mix; default mix). Colour is --accent at low strength. Pauses off screen, hidden for reduced motion.`,
    js: String.raw`function floaters(){each('[data-floaters]',function(el){if(rm)return;var kind=el.getAttribute('data-floaters')||'mix',names=['ring','plus','dot','square'],wrap=d.createElement('div');wrap.className='kit-floaters';wrap.setAttribute('aria-hidden','true');for(var i=0;i<9;i++){var s=d.createElement('i'),k=kind==='mix'||names.indexOf(kind)<0?names[i%4]:kind;s.className='kit-fl kit-fl-'+k;s.style.cssText='left:'+((i*37+11)%92)+'%;top:'+((i*53+7)%86)+'%;--s:'+(14+(i*7)%26)+'px;--t:'+(14+(i*5)%16)+'s;--dl:-'+(i*2.3).toFixed(1)+'s;--dx:'+(i%2?1:-1)*(12+(i*3)%20)+'px;--dy:'+(i%3?-1:1)*(18+(i*5)%24)+'px';wrap.appendChild(s);}el.insertBefore(wrap,el.firstChild);var o=io(function(es){es.forEach(function(e){e.target.classList.toggle('is-idle',!e.isIntersecting);});},{threshold:0});if(o)o.observe(el);});}`,
    css: String.raw`[data-floaters]{position:relative;overflow:hidden}
.kit-floaters{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden}
[data-floaters]>*:not(.kit-floaters){position:relative;z-index:1}
.kit-fl{position:absolute;width:var(--s);height:var(--s);color:color-mix(in srgb,var(--accent,#2563eb) 45%,transparent);animation:kit-fl var(--t) ease-in-out var(--dl) infinite alternate;will-change:transform}
.kit-fl-ring{border:2px solid currentColor;border-radius:50%}
.kit-fl-dot{background:currentColor;border-radius:50%;transform:scale(.45)}
.kit-fl-square{border:2px solid currentColor;border-radius:4px}
.kit-fl-plus{background:linear-gradient(currentColor,currentColor) center/100% 2px no-repeat,linear-gradient(currentColor,currentColor) center/2px 100% no-repeat}
[data-floaters].is-idle .kit-fl{animation-play-state:paused}
@keyframes kit-fl{0%{transform:translate(0,0) rotate(0)}100%{transform:translate(var(--dx),var(--dy)) rotate(160deg)}}
@media (prefers-reduced-motion:reduce){.kit-floaters{display:none}}` },
  { id: "gridmove", use: "a faint grid or dot pattern that slowly slides behind a section and fades out at the edges (CSS only)",
    doc: `data-gridmove on a box: a fine line grid slides slowly behind the content and fades toward the edges (drawn with ::before, keep it free). data-gridmove="dots" gives a dot pattern instead. Colour follows --line. Still for reduced motion.`,
    js: String.raw`function gridmove(){each('[data-gridmove]',function(el){if(rm)return;var o=io(function(es){es.forEach(function(e){e.target.classList.toggle('is-idle',!e.isIntersecting);});},{threshold:0});if(o)o.observe(el);});}`,
    css: String.raw`[data-gridmove]{position:relative;isolation:isolate;overflow:hidden}
[data-gridmove]::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background-image:linear-gradient(var(--line,#e5e7eb) 1px,transparent 1px),linear-gradient(90deg,var(--line,#e5e7eb) 1px,transparent 1px);background-size:48px 48px;-webkit-mask-image:radial-gradient(70% 70% at 50% 40%,#000,transparent);mask-image:radial-gradient(70% 70% at 50% 40%,#000,transparent);animation:kit-grid 18s linear infinite}
[data-gridmove=dots]::before{background-image:radial-gradient(var(--line,#cbd5e1) 1.5px,transparent 1.6px);background-size:24px 24px}
[data-gridmove].is-idle::before{animation-play-state:paused}
@keyframes kit-grid{to{background-position:48px 48px}}
@media (prefers-reduced-motion:reduce){[data-gridmove]::before{animation:none}}` },
  { id: "waves", use: "layered waves that flow sideways along the bottom of a section, a moving divider between two sections",
    doc: `<div class="wave-wrap" data-waves></div> placed as the last child of a section (or between sections). It draws three layered waves that flow at different speeds. Colour is the box's text colour (color: var(--bg-alt) to match the next section). Give it a height with CSS if the default 90px does not fit. Still for reduced motion.`,
    js: String.raw`function waves(){each('[data-waves]',function(el){if(el.querySelector('svg'))return;var N='http://www.w3.org/2000/svg',p='M0 60 C150 20 350 100 600 60 S1050 20 1200 60 V120 H0Z',svg=d.createElementNS(N,'svg');svg.setAttribute('viewBox','0 0 1200 120');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');for(var i=0;i<3;i++){var g=d.createElementNS(N,'g');g.setAttribute('class','kit-wv kit-wv'+i);for(var k=0;k<2;k++){var q=d.createElementNS(N,'path');q.setAttribute('d',p);q.setAttribute('transform','translate('+(k*1200)+','+(i*8)+')');g.appendChild(q);}svg.appendChild(g);}el.appendChild(svg);});}`,
    css: String.raw`[data-waves]{display:block;width:100%;height:90px;overflow:hidden;line-height:0;color:var(--bg-alt,#f4f4f5)}
[data-waves] svg{width:200%;height:100%;display:block}
[data-waves] path{fill:currentColor}
.kit-wv0{opacity:.35;animation:kit-wv 18s linear infinite}.kit-wv1{opacity:.6;animation:kit-wv 12s linear infinite}.kit-wv2{opacity:1;animation:kit-wv 8s linear infinite}
@keyframes kit-wv{to{transform:translateX(-1200px)}}
@media (prefers-reduced-motion:reduce){.kit-wv0,.kit-wv1,.kit-wv2{animation:none}}` },
  { id: "rays", use: "slow rotating light rays (a soft conic glow) behind a hero heading or a product picture",
    doc: `data-rays on a box: a faint conic light turns slowly behind its content (drawn with ::before, keep it free). Colour: --ray (any colour) or a tint of --accent. Pauses off screen, still for reduced motion.`,
    js: String.raw`function rays(){each('[data-rays]',function(el){if(rm)return;var o=io(function(es){es.forEach(function(e){e.target.classList.toggle('is-idle',!e.isIntersecting);});},{threshold:0});if(o)o.observe(el);});}`,
    css: String.raw`[data-rays]{position:relative;isolation:isolate;overflow:hidden}
[data-rays]::before{content:"";position:absolute;left:50%;top:50%;width:160%;aspect-ratio:1;z-index:-1;pointer-events:none;margin:-80% 0 0 -80%;background:conic-gradient(from 0deg,transparent 0 8%,var(--ray,color-mix(in srgb,var(--accent,#2563eb) 28%,transparent)) 12%,transparent 20% 45%,var(--ray,color-mix(in srgb,var(--accent,#2563eb) 22%,transparent)) 52%,transparent 60% 80%,var(--ray,color-mix(in srgb,var(--accent,#2563eb) 18%,transparent)) 86%,transparent 94%);-webkit-mask-image:radial-gradient(closest-side,#000 30%,transparent);mask-image:radial-gradient(closest-side,#000 30%,transparent);animation:kit-rays 40s linear infinite}
[data-rays].is-idle::before{animation-play-state:paused}
@keyframes kit-rays{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){[data-rays]::before{animation:none}}` },
  { id: "particles", use: "tiny dots that drift and join with thin lines when they come close (a network look) behind a hero",
    doc: `data-particles on a box: a canvas of about 40 small dots fills it behind the content; near dots are joined by faint lines and the dots lean away from the pointer. Colour is the box's --accent. Pauses off screen, not drawn for reduced motion or small phones.`,
    js: String.raw`function particles(){each('[data-particles]',function(el){if(rm||innerWidth<600)return;var c=d.createElement('canvas');c.setAttribute('aria-hidden','true');c.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none';el.style.position=el.style.position||'relative';el.insertBefore(c,el.firstChild);var x=c.getContext('2d'),w=0,h=0,P=[],on=true,mx=-999,my=-999,col=(getComputedStyle(el).getPropertyValue('--accent')||'#2563eb').trim()||'#2563eb';function size(){var r=el.getBoundingClientRect(),k=Math.min(devicePixelRatio||1,2);w=r.width;h=r.height;c.width=w*k;c.height=h*k;x.setTransform(k,0,0,k,0,0);}size();addEventListener('resize',size);for(var i=0;i<40;i++)P.push({x:Math.random()*w,y:Math.random()*h,vx:(Math.random()-.5)*.35,vy:(Math.random()-.5)*.35});el.addEventListener('pointermove',function(e){var r=el.getBoundingClientRect();mx=e.clientX-r.left;my=e.clientY-r.top;});el.addEventListener('pointerleave',function(){mx=my=-999;});var o=io(function(es){on=es[0].isIntersecting;if(on)tick();},{threshold:0});if(o)o.observe(el);function tick(){if(!on)return;x.clearRect(0,0,w,h);x.fillStyle=col;x.strokeStyle=col;for(var i=0;i<P.length;i++){var p=P[i],dx=p.x-mx,dy=p.y-my,dd=dx*dx+dy*dy;if(dd<9000){p.vx+=dx*.00004;p.vy+=dy*.00004;}p.x+=p.vx;p.y+=p.vy;if(p.x<0||p.x>w)p.vx*=-1;if(p.y<0||p.y>h)p.vy*=-1;x.globalAlpha=.5;x.beginPath();x.arc(p.x,p.y,1.8,0,6.283);x.fill();for(var j=i+1;j<P.length;j++){var q=P[j],ax=p.x-q.x,ay=p.y-q.y,a=ax*ax+ay*ay;if(a<14000){x.globalAlpha=.22*(1-a/14000);x.beginPath();x.moveTo(p.x,p.y);x.lineTo(q.x,q.y);x.stroke();}}}requestAnimationFrame(tick);}tick();});}`,
    css: String.raw`[data-particles]>*:not(canvas){position:relative;z-index:1}` },
  { id: "draw", use: "an icon or line drawing whose strokes draw themselves when it scrolls into view (put it on any inline <svg>, such as the ready icons or a hand-made vector)",
    doc: `<svg data-draw viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5">…paths…</svg>. Every path, line, circle, polyline and rect inside draws itself in sequence once when seen. Optional data-draw="slow" for a longer draw. Without JavaScript or with reduced motion the drawing is simply shown. Also works on a wrapper (<div data-draw>) holding several svgs.`,
    js: String.raw`function draw(){each('[data-draw]',function(el){var shapes=[].slice.call(el.querySelectorAll('path,line,circle,polyline,polygon,rect,ellipse'));if(!shapes.length||rm)return;var slow=el.getAttribute('data-draw')==='slow';shapes.forEach(function(s,i){var len=1;try{len=s.getTotalLength()||1;}catch(e){}s.style.strokeDasharray=len;s.style.strokeDashoffset=len;s.style.transition='stroke-dashoffset '+(slow?1.8:1.1)+'s cubic-bezier(.65,0,.35,1) '+(i*.12)+'s';});var o=io(function(es){es.forEach(function(e){if(e.isIntersecting){shapes.forEach(function(s){s.style.strokeDashoffset=0;});o.unobserve(e.target);}});},{threshold:.4});if(o)o.observe(el);else shapes.forEach(function(s){s.style.strokeDashoffset=0;});});}`,
    css: String.raw`[data-draw] *{stroke-linecap:round;stroke-linejoin:round}` },
  { id: "drift", use: "a mock-up, card or picture that glides a little against the page while you scroll (scroll-linked depth, works together with data-reveal on the same element)",
    doc: `data-drift="0.06" on a mock-up window, card or picture (0.03 to 0.1; a negative number glides the other way, so neighbours move at different speeds). It uses the CSS translate property, so it never clashes with data-reveal or data-tilt on the same element. Never on text. Off on phones and for reduced motion.`,
    js: String.raw`function drift(){var els=[].slice.call(d.querySelectorAll('[data-drift]'));if(!els.length||rm)return;var busy=false;function upd(){busy=false;var on=innerWidth>=768;els.forEach(function(e){if(!on){e.style.removeProperty('--drift');return;}var r=e.getBoundingClientRect();if(r.bottom<-200||r.top>innerHeight+200)return;var f=parseFloat(e.getAttribute('data-drift'))||.06;e.style.setProperty('--drift',((r.top+r.height/2-innerHeight/2)*-f).toFixed(1)+'px');});}addEventListener('scroll',function(){if(!busy){busy=true;requestAnimationFrame(upd);}},{passive:true});addEventListener('resize',upd);upd();}`,
    css: String.raw`[data-drift]{translate:0 var(--drift,0px);will-change:translate}
@media (prefers-reduced-motion:reduce){[data-drift]{translate:none}}` },
  ...SIGNATURE_KIT,
  ...COMPONENT_KIT,
  ...EXTRA_KIT,
  ...SURVEY_KIT,
];

/** The UI building blocks for product mockups: always written when any module is used, because the modules animate these. Plain CSS, the site's own variables. */
const UI_CSS = String.raw`.ui-window{background:var(--bg,#fff);border:1px solid var(--line,#e5e7eb);border-radius:calc(var(--radius,8px) + 4px);overflow:hidden;box-shadow:0 12px 32px rgba(0,0,0,.08)}
.ui-window-bar{display:flex;align-items:center;gap:6px;padding:10px 14px;border-bottom:1px solid var(--line,#e5e7eb);color:var(--muted,#777);font-size:.8rem}
.ui-window-bar i{width:9px;height:9px;border-radius:50%;background:var(--line,#ddd);display:inline-block}
.ui-window-bar span{margin:0 auto}
.ui-app{display:grid;grid-template-columns:200px 1fr;min-height:320px}
.ui-sidebar{border-right:1px solid var(--line,#e5e7eb);padding:14px;display:grid;gap:2px;align-content:start;font-size:.9rem}
.ui-sidebar a,.ui-sidebar span{display:block;padding:7px 10px;border-radius:var(--radius,6px);color:var(--muted,#666);text-decoration:none}
.ui-sidebar .is-current{background:var(--line,#f1f1f1);color:var(--ink,#111)}
.ui-main{padding:18px 20px;display:grid;gap:14px;align-content:start}
.ui-phone{width:min(300px,100%);margin-inline:auto;border:8px solid var(--ink,#111);border-radius:36px;background:var(--bg,#fff);overflow:hidden;padding:18px 14px;display:grid;gap:12px}
.ui-chip{display:inline-block;border:1px solid var(--line,#ddd);border-radius:999px;padding:2px 10px;font-size:.8rem;color:var(--muted,#555);background:var(--bg,#fff)}
.ui-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--muted,#999);margin-right:6px}
.ui-dot.is-accent{background:var(--accent,#2563eb)}.ui-dot.is-ink{background:var(--ink,#111)}
.ui-row{display:grid;grid-template-columns:auto 1fr auto auto;gap:14px;align-items:center;padding:12px 14px;border-top:1px solid var(--line,#e5e7eb)}
.ui-row[hidden]{display:none}
.ui-row small{display:block;color:var(--muted,#777)}
.ui-kpi{border:1px solid var(--line,#e5e7eb);border-radius:var(--radius,8px);padding:12px 14px}
.ui-kpi b{display:block;font-size:1.6rem;line-height:1.2}
.ui-float{border:1px solid var(--line,#e5e7eb);border-radius:calc(var(--radius,8px) + 2px);background:var(--bg,#fff);padding:14px 16px;box-shadow:0 12px 32px rgba(0,0,0,.1);font-size:.9rem}
.ui-sample{font-size:.75rem;color:var(--muted,#777)}
.ui-frame{position:relative}
.ui-frame::before,.ui-frame::after{content:"";position:absolute;top:0;bottom:0;width:1px;background:var(--line,#e5e7eb);pointer-events:none}
.ui-frame::before{left:0}.ui-frame::after{right:0}
.ui-rule{border-top:1px solid var(--line,#e5e7eb)}
.ui-dark{--bg:#0e0b0a;--bg-alt:#181514;--ink:#fff;--muted:#a8a29e;--line:#2a2523;background:var(--bg);color:var(--ink)}
.ui-mono{font-family:var(--mono,ui-monospace,"SF Mono",Menlo,Consolas,monospace);text-transform:uppercase;letter-spacing:.02em;font-size:.78rem}
.ui-tag{display:inline-flex;align-items:center;gap:8px;border:1px solid var(--line,#e5e7eb);border-radius:6px;padding:4px 10px;background:var(--bg,#fff)}
.ui-chat{display:flex;flex-direction:column;padding:16px;min-height:200px}
.sample-tag{display:inline-block;margin-left:8px;padding:1px 8px;border:1px dashed var(--line,#cbd5e1);border-radius:999px;font-size:.7rem;font-weight:500;letter-spacing:.04em;text-transform:uppercase;color:var(--muted,#777);vertical-align:middle}
@media (max-width:700px){.ui-app{grid-template-columns:1fr}.ui-sidebar{display:none}}`;

export const KIT_IDS = KIT.map((k) => k.id);
export const kitCatalog = () => KIT.map((k) => `- ${k.id}: ${k.use}.`).join("\n");

/** Resolves the planner's picks (unknown names dropped; the UI blocks come with any pick). */
export function pickKit(ids: unknown): KitModule[] {
  const want = new Set((Array.isArray(ids) ? ids : []).map((x) => String(x).toLowerCase().trim()).filter((x) => KIT_IDS.includes(x)));
  if (want.has("stagger")) want.add("reveal");
  return KIT.filter((k) => want.has(k.id));
}

/** The two files written into the draft, and the tags that load them. Returns nothing when no module was chosen. */
export function buildKit(mods: KitModule[]): { files: DraftFile[]; head: string; body: string; doc: string } {
  if (!mods.length) return { files: [], head: "", body: "", doc: "" };
  const calls = mods.map((m) => `${m.id}()`).join(";");
  const js = `(function(){try{${BASE_JS}${mods.map((m) => m.js).join("")}var go=function(){try{${calls};d.documentElement.classList.add('js');}catch(e){}};if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',go);else go();}catch(e){}})();\n`;   // go() waits for the parsed page: a script in the head (or one that runs early) must still find its elements
  // [hidden] always hides: an agent's own display:flex on a tab panel or menu otherwise shows every hidden panel at once (11 Dec: four feature panels stacked 1520px tall)
  const css = ["[hidden]{display:none!important}", UI_CSS, ...mods.map((m) => m.css)].filter(Boolean).join("\n") + "\n";
  const doc = `MOTION KIT ALREADY LOADED (js/kit.js and css/kit.css; do not write these effects again in your own script). css/kit.css loads BEFORE css/style.css, so your own rules win. The kit's CSS reads these custom properties: define ALL of them in :root of css/style.css: --bg (the surface of windows and panels, usually white), --bg-alt (a quiet panel tint), --ink (text), --muted (secondary text), --line (hairlines), --accent, --on-accent (text on the accent), --radius, and --mono (a monospace font stack, used by .ui-mono). Drive the modules with data attributes in plain HTML:\n${mods.map((m) => `- ${m.id}: ${m.doc}`).join("\n")}\nProduct mockups are built from page elements, not pictures: .ui-window (with .ui-window-bar), .ui-app with .ui-sidebar and .ui-main, .ui-phone, .ui-row, .ui-chip, .ui-dot (.is-accent, .is-ink), .ui-kpi, .ui-float, .ui-sample. Their words and numbers come from the client's own product; any sample figure is marked with a small .ui-sample note "Sample data".`;
  return { files: [{ path: "js/kit.js", content: js }, { path: "css/kit.css", content: css }], head: `<link rel="stylesheet" href="css/kit.css">`, body: `<script src="js/kit.js"></script>`, doc };
}

/** The modules a site built from a text brief gets (one AI call writes the whole site, so it is handed a broad set and the unused ones are pruned). */
export const BRIEF_KIT = ["reveal", "stagger", "header", "counters", "parallax", "marquee", "words", "maskreveal", "tilt", "magnetic", "spotlight", "mesh", "carousel", "edges", "faq", "hover", "letters", "scrub", "roll", "floatfx"];

/** Adds the kit to a finished site: writes js/kit.js and css/kit.css (the draft's own copies win if it has them), links them on every page that does
    not link them yet (the stylesheet before the site's own, the script before </body>, paths fitted to the page's folder), then ships only the
    modules the pages use. */
export function shipKit(files: DraftFile[], mods: KitModule[]): { files: DraftFile[]; used: string[]; removed: string[] } {
  const kit = buildKit(mods); if (!kit.files.length) return { files, used: [], removed: [] };
  let out = [...files.filter((f) => !kit.files.some((k) => k.path === f.path)), ...kit.files];
  out = out.map((f) => {
    if (f.b64 || !/\.html?$/i.test(f.path)) return f;
    const up = "../".repeat(f.path.split("/").length - 1); let html = f.content;
    if (!/kit\.css/.test(html)) {
      const link = `<link rel="stylesheet" href="${up}css/kit.css">`;
      const at = html.search(/<link[^>]+href=["'][^"']*css\/style\.css/i);
      html = at >= 0 ? html.slice(0, at) + link + "\n" + html.slice(at) : html.replace(/<\/head>/i, `${link}\n</head>`);
    }
    if (!/kit\.js/.test(html)) html = html.replace(/<\/body>/i, `<script src="${up}js/kit.js"></script>\n</body>`);
    return html === f.content ? f : { ...f, content: html };
  });
  const pr = pruneKit(out);
  return { files: pr.files, used: mods.map((m) => m.id).filter((id) => !pr.removed.includes(id)), removed: pr.removed };
}

/** Adds kit modules to a site that may already have the kit, keeping the modules it has (shipKit alone would replace them), then ships only what
    the pages use. For a section added from the library or a fix that brings a carousel to a site whose kit had none. */
export function addKitModules(files: DraftFile[], ids: string[]): DraftFile[] {
  const js = files.find((f) => f.path === "js/kit.js")?.content ?? "";
  const have = KIT.filter((k) => js.includes("function " + k.id + "(")).map((k) => k.id);
  if (ids.every((id) => have.includes(id))) return files;
  return shipKit(files, pickKit([...new Set([...have, ...ids])])).files;
}

/** What moves on this site already: the kit modules it ships (with how to use each) and the editor's own animations, for an AI that changes the
    site, so a change uses the same motion instead of dropping it or writing a second animation system. Empty when the site has none. */
export function siteMotionNote(files: DraftFile[]): string {
  const js = files.find((f) => f.path === "js/kit.js")?.content ?? "";
  const shipped = KIT.filter((k) => js.includes("function " + k.id + "("));
  const editor = files.some((f) => f.path === "js/cms-motion.js");
  if (!shipped.length && !editor) return "";
  const lines = [...shipped.map((k) => `- ${k.doc}`), ...(editor ? ["- Elements with data-cms-anim and data-cms-anim-opts are animated by the editor's runtime: keep those attributes exactly, and give new items the same two attributes as their neighbours."] : [])];
  return `MOTION THIS SITE ALREADY HAS (use it; do not write your own animation script or @keyframes):\n${lines.join("\n")}\nGive new content the same kind of motion as the content around it (an entrance on new sections, items in turn in new lists and grids).`;
}

/** Puts the kit's and the libraries' stylesheet links BEFORE the site's own stylesheet link, so the site's rules win over the kit's defaults. */
export function placeKitHead(head: string, kitHead: string): string {
  if (!kitHead) return head;
  const at = Math.max(head.indexOf('href="css/style.css"'), head.indexOf("href='css/style.css'"));
  if (at < 0) return kitHead + "\n" + head;
  const start = head.lastIndexOf("<link", at);
  return start < 0 ? kitHead + "\n" + head : head.slice(0, start) + kitHead + "\n" + head.slice(start);
}

const TRIGGERS: Record<string, string> = { stagger: "data-stagger", scramble: "data-scramble", reveal: "data-reveal", stepper: "data-stepper", tabs: "data-tabs", filter: "data-filter-group", counters: "data-count", countdown: "data-countdown", bars: "data-bar", marquee: "data-marquee", parallax: "data-parallax", header: "data-header", typing: "data-typing", flow: "data-flow", spark: "data-spark", dots: "data-dots", orbit: "data-orbit", ruler: "data-ruler", menu: "data-menu", art: "data-art", tilt: "data-tilt", spotlight: "data-spotlight", mesh: "data-mesh", words: "data-words", hscroll: "data-hscroll", compare: "data-compare", magnetic: "data-magnetic", maskreveal: "data-mask", scrollcolor: "data-ground", progress: "data-progress", preloader: "data-preloader", carousel: "data-carousel", aurora: "data-aurora", floaters: "data-floaters", gridmove: "data-gridmove", waves: "data-waves", rays: "data-rays", particles: "data-particles", draw: "data-draw", drift: "data-drift" };
Object.assign(TRIGGERS, SIGNATURE_TRIGGERS, COMPONENT_TRIGGERS, EXTRA_TRIGGERS, SURVEY_TRIGGERS);

/** The kit modules a piece of HTML drives through its data attributes (a stagger needs the reveal module too). */
export function kitNeeds(html: string): string[] {
  const ids = KIT.filter((k) => TRIGGERS[k.id] && new RegExp(TRIGGERS[k.id] + "(?=[\\s=>])").test(html)).map((k) => k.id);
  if (ids.includes("stagger") && !ids.includes("reveal")) ids.push("reveal");
  return ids;
}

/** One stylesheet and one script with the given modules, for a preview frame that cannot load the site files by path. */
export function kitInline(ids: string[]): { css: string; js: string } {
  const k = buildKit(pickKit(ids)); const f = (p: string) => k.files.find((x) => x.path === p)?.content ?? "";
  return { css: f("css/kit.css"), js: f("js/kit.js") };
}

/** After the pages are assembled: ship only the kit modules the pages actually use (a module chosen in the plan but never used is dead JavaScript). */
export function pruneKit(files: DraftFile[]): { files: DraftFile[]; removed: string[] } {
  const js = files.find((f) => f.path === "js/kit.js"); const css = files.find((f) => f.path === "css/kit.css");
  if (!js || !css) return { files: [...files], removed: [] };
  const html = files.filter((f) => !f.b64 && /\.html?$/i.test(f.path)).map((f) => f.content).join("\n");
  const shipped = KIT.filter((k) => js.content.includes("function " + k.id + "("));
  // the whole attribute, as kitNeeds reads it: "data-float" must not count as used because a page has "data-floaters"
  const used = shipped.filter((k) => (!!TRIGGERS[k.id] && new RegExp(TRIGGERS[k.id] + "(?=[\\s=>])").test(html)) || (k.id === "reveal" && html.includes("data-stagger")));
  const removed = shipped.filter((k) => !used.includes(k)).map((k) => k.id);
  if (!removed.length) return { files: [...files], removed: [] };
  const stripTag = (h: string, tag: string) => h.split(tag).join("");
  const uiOnly = !used.length && html.includes("ui-");
  const rebuilt = used.length ? buildKit(used).files : [];
  const dropScript = !used.length, dropLink = !used.length && !uiOnly;   // the script tag goes when no module is left; the stylesheet tag goes when no block is used either
  const tidy = (h: string) => { let c = h; if (dropScript) c = stripTag(stripTag(c, '<script src="js/kit.js"></script>\n'), '<script src="js/kit.js"></script>'); if (dropLink) c = stripTag(stripTag(c, '<link rel="stylesheet" href="css/kit.css">\n'), '<link rel="stylesheet" href="css/kit.css">'); return c; };
  const next = files.filter((f) => f.path !== "js/kit.js" && f.path !== "css/kit.css").map((f) => (f.b64 || !/\.html?$/i.test(f.path) ? f : { ...f, content: tidy(f.content) }));
  if (used.length) next.push(...rebuilt);
  else if (uiOnly) next.push({ path: "css/kit.css", content: UI_CSS + "\n" });
  return { files: next, removed };
}
