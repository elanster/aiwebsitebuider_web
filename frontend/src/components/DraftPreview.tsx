"use client";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { resizeBox } from "@/lib/vectorGeometry";

export type DFile = { path: string; content: string; b64?: boolean };
const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml", ico: "image/x-icon",
  woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf", mp4: "video/mp4", webm: "video/webm", json: "application/json", txt: "text/plain" };
const ext = (p: string) => p.split(".").pop()!.toLowerCase();
const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/") + 1) : "");
const norm = (base: string, rel: string) => { const out: string[] = []; for (const s of (base + rel.split(/[?#]/)[0]).split("/")) { if (s === ".") continue; if (s === "..") out.pop(); else out.push(s); } return out.join("/"); };
const local = (h: string) => !/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(h);
const safeJs = (s: string) => s.replace(/<\/script/gi, "<\\/script");
const IMG = /\.(png|jpe?g|gif|webp|svg|avif)$/i;
/** A file as a data: address, exactly as the preview uses it (so a clicked picture can be traced back to its file). */
export const dataUrl = (f: DFile) => `data:${MIME[ext(f.path)] ?? "application/octet-stream"};${f.b64 ? "base64," + f.content : "charset=utf-8," + encodeURIComponent(f.content)}`;

/** Which draft file (or outside address) a picture clicked in the preview came from. */
export function assetPathFor(files: DFile[], src: string): string | null {
  if (!src) return null;
  if (/^https?:\/\//i.test(src)) return src;
  let dec = src; try { dec = decodeURIComponent(src); } catch { /* keep as is */ }
  for (const f of files) { if (!IMG.test(f.path)) continue; const u = dataUrl(f); if (u === src) return f.path; try { if (decodeURIComponent(u) === dec) return f.path; } catch { /* ignore */ } }
  return null;
}

/** Top-level <svg> elements in source order: the same count the backend uses (draftassets.ts svgRanges). */
function tagSvgs(html: string) {
  const re = /<svg\b|<\/svg\s*>/gi; let depth = 0; const starts: number[] = [];
  for (let m; (m = re.exec(html)); ) { if (m[0][1] !== "/") { if (depth++ === 0) starts.push(m.index); } else if (depth > 0) depth--; }
  for (let i = starts.length - 1; i >= 0; i--) html = html.slice(0, starts[i] + 4) + ` data-el-svg="${i}"` + html.slice(starts[i] + 4);
  return html;
}

/* The editor script inside the preview frame (draft editor only). One click SELECTS what is under the pointer (text, picture, icon,
   video or any block), draws a coloured box over it and tells the CMS what it is, so the right-hand panel can show only the options
   that fit. Double-click on text edits it in place (Enter saves, Escape cancels). The CMS can ask the frame to select the parent or the
   whole section, to highlight an element again after the page is rebuilt, or to scroll back. An element is described by its path:
   the index of each ancestor among its element siblings from <body> down, plus the tag names along the way (the server checks both). */
const EDITOR_JS = `(function(){
var s=document.createElement("style");s.textContent=".el-hover{outline:2px dashed #f26f2c!important;outline-offset:2px;cursor:pointer}.el-editing{outline:2px solid #f26f2c!important;outline-offset:2px;background:rgba(242,111,44,.12)!important;cursor:text}iframe{pointer-events:none!important}[data-reveal],.reveal,[data-aos],.fade-in,.fade-up{opacity:1!important;transform:none!important}";(document.head||document.documentElement).appendChild(s);
window.addEventListener("error",function(e){parent.postMessage({elEdit:{type:"dbg",m:String(e.message)+"@"+e.lineno}},"*")});window.addEventListener("click",function(e){parent.postMessage({elEdit:{type:"dbg",m:"click "+e.target.tagName}},"*")},true);var post=function(m){parent.postMessage({elEdit:m},"*")},L=/\\p{L}/u,norm=function(t){return String(t||"").replace(/\\s+/g," ").trim()};
function txt(el){var o="";(function w(n){n.childNodes.forEach(function(c){if(c.nodeType===3)o+=c.nodeValue;else if(c.nodeType===1){if(c.tagName==="BR")o+=" ";else if(!/^(SCRIPT|STYLE|SVG|svg|NOSCRIPT|TEMPLATE)$/.test(c.tagName))w(c)}})})(el);return norm(o)}
function own(el){for(var i=0;i<el.childNodes.length;i++){var n=el.childNodes[i];if(n.nodeType===3&&L.test(n.nodeValue))return true}return false}
function textEl(t){for(var el=t;el&&el!==document.body&&el!==document.documentElement;el=el.parentElement){if(el.closest("svg,script,style"))return null;if(own(el))return el}return null}
function bg(t){for(var el=t,i=0;el&&el.nodeType===1&&i<4;el=el.parentElement,i++){var b=getComputedStyle(el).backgroundImage,m=b&&b.match(/url\\(["']?([\\s\\S]*?)["']?\\)/);if(m)return m[1]}return null}
function pick(t){if(!t||!t.closest||t.closest("#el-add-ui,#el-float-ui,#el-handles"))return null;var fr=t.closest("iframe,video")||(t.querySelector&&t.querySelector(":scope > iframe, :scope > video, :scope > div > iframe"));if(fr)return{k:"video",el:fr,src:fr.getAttribute("src")||fr.currentSrc||""};var img=t.closest("img");if(img)return{k:"image",el:img,src:img.currentSrc||img.src};var sv=t.closest("[data-el-svg]");if(sv)return{k:"svg",el:sv};var te=textEl(t);if(te)return{k:"text",el:te};var b=bg(t);if(b)return{k:"image",el:t,src:b};var cs0=getComputedStyle(t);if(cs0.position==="absolute"||/gradient/.test(cs0.backgroundImage)){for(var a2=t,n2=0;a2&&n2<3;a2=a2.parentElement,n2++){var c2=a2.querySelector("img,[style*=\\"url(\\"]");if(!c2)continue;if(c2.tagName==="IMG")return{k:"image",el:c2,src:c2.currentSrc||c2.src};var m2=getComputedStyle(c2).backgroundImage.match(/url\\(["']?([\\s\\S]*?)["']?\\)/);if(m2)return{k:"image",el:c2,src:m2[1]}}}return null}
function hex(c){var m=String(c).match(/rgba?\\((\\d+)[ ,]+(\\d+)[ ,]+(\\d+)(?:[ ,/]+([\\d.]+%?))?/);if(!m)return"";if(m[4]!==undefined&&parseFloat(m[4])===0)return"transparent";return"#"+[m[1],m[2],m[3]].map(function(x){return(+x).toString(16).padStart(2,"0")}).join("")}
function orig(c){return !window.__elO||window.__elO.has(c)}
function pathOf(el){var path=[],tags=[];for(var n=el;n&&n!==document.body&&n.parentElement;n=n.parentElement){var i=0;for(var c=n.parentElement.firstElementChild;c&&c!==n;c=c.nextElementSibling)if(orig(c))i++;path.unshift(i);tags.unshift(n.tagName.toLowerCase())}return{path:path,tags:tags}}
var selEl=null,hov=null,ed=null,before="",beforeHTML="",cur=-1;
var bx=document.createElement("div");bx.id="el-sel-box";bx.style.cssText="position:absolute;z-index:2147483645;pointer-events:none;border:2px solid #f26f2c;background:rgba(242,111,44,.10);border-radius:4px;display:none;box-sizing:border-box";document.body.appendChild(bx);
function box(el){if(!el||!el.isConnected){bx.style.display="none";fpos();return}var r=el.getBoundingClientRect();bx.style.display="block";bx.style.left=(r.left+scrollX)+"px";bx.style.top=(r.top+scrollY)+"px";bx.style.width=r.width+"px";bx.style.height=r.height+"px";fpos()}
var selKind="",fb=document.createElement("div");fb.id="el-float-ui";fb.style.cssText="position:absolute;z-index:2147483646;display:none;align-items:center;gap:2px;padding:4px;background:#fff;border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,.18);font:600 12.5px system-ui,sans-serif";
var fbb=function(k,t){return'<button type="button" data-f="'+k+'" style="height:30px;padding:0 10px;border:0;border-radius:7px;background:transparent;color:'+(k==="ai"?"#f26f2c":"#1d2433")+';font:inherit;cursor:pointer;white-space:nowrap">'+t+'</button>'};
fb.innerHTML=fbb("move","&#10303; Move")+fbb("edit","Edit text")+'<span data-f-hint style="padding:0 8px;color:#667085;font-weight:500;white-space:nowrap">Hold and drag the picture to adjust it</span>'+fbb("layers","Layers")+fbb("ai","&#10022; Ask AI")+fbb("settings","Settings");document.body.appendChild(fb);
/* Layers: everything under the last click, top first, so a picture below a big vector or an overlay can still be chosen (Alt+click goes one layer down). */
var lay=[],lm=document.createElement("div");lm.style.cssText="position:absolute;left:0;top:100%;margin-top:6px;min-width:200px;max-width:280px;padding:4px;background:#fff;border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,.18);display:none;flex-direction:column;gap:1px";fb.appendChild(lm);
/* The 8 resize handles of a selected icon or vector (kept out of the saved page: the editor only ever saves what the server changes). */
var hd=document.createElement("div");hd.id="el-handles";hd.style.cssText="position:absolute;left:0;top:0;width:0;height:0;z-index:2147483646;display:none";
var HP={nw:[0,0],n:[.5,0],ne:[1,0],e:[1,.5],se:[1,1],s:[.5,1],sw:[0,1],w:[0,.5]},HC={nw:"nwse",se:"nwse",ne:"nesw",sw:"nesw",n:"ns",s:"ns",e:"ew",w:"ew"};
Object.keys(HP).forEach(function(k){var h=document.createElement("div");h.setAttribute("data-h",k);h.title="Drag to resize (Shift keeps the shape)";h.style.cssText="position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;background:#fff;border:2px solid #f26f2c;border-radius:2px;box-sizing:border-box;pointer-events:auto;cursor:"+HC[k]+"-resize";hd.appendChild(h)});document.body.appendChild(hd);
var resizeBox=${resizeBox.toString()};
fb.querySelector('[data-f="move"]').style.cursor="grab";fb.querySelector('[data-f="move"]').title="Drag to move it: among its neighbours, or drop it into a box in any section";
var mv=null,mvLine=document.createElement("div");mvLine.id="el-move-line";mvLine.style.cssText="position:absolute;z-index:2147483646;display:none;background:#f26f2c;border-radius:3px;pointer-events:none;box-shadow:0 0 0 3px rgba(242,111,44,.25)";document.body.appendChild(mvLine);
function sibsOf(el){return [].slice.call(el.parentElement?el.parentElement.children:[]).filter(function(c){return !/^el-/.test(c.id||"")&&(orig(c)||c===el)})}
function shown(c){return c.tagName!=="SCRIPT"&&c.tagName!=="STYLE"&&!c.hidden}
fb.querySelector('[data-f="move"]').addEventListener("mousedown",function(e){if(!selEl||!selEl.parentElement||selEl===document.body)return;e.preventDefault();e.stopPropagation();var all=sibsOf(selEl),s=all.filter(shown);var a=s[0].getBoundingClientRect(),b=(s[1]||s[0]).getBoundingClientRect();mv={el:selEl,all:all,sibs:s,from:all.indexOf(selEl),to:all.indexOf(selEl),row:s.length>1&&Math.abs(a.top-b.top)<12,into:null};selEl.style.opacity=".45";document.documentElement.style.cursor="grabbing";fb.style.display="none"},true);
var BOX={DIV:1,SECTION:1,ARTICLE:1,ASIDE:1,MAIN:1,HEADER:1,FOOTER:1,FIGURE:1,LI:1,UL:1,OL:1,NAV:1,FORM:1},INL={A:1,BUTTON:1,P:1,SPAN:1,LABEL:1,H1:1,H2:1,H3:1,H4:1,H5:1,H6:1,SUMMARY:1};
function bar(x,y,w,h){mvLine.style.display="block";mvLine.style.left=(x+scrollX)+"px";mvLine.style.top=(y+scrollY)+"px";mvLine.style.width=w+"px";mvLine.style.height=h+"px"}
/* dropped outside its own box: it goes INTO the container under the pointer (a picture moved into a card of another section) */
function intoAt(e){var par=mv.el.parentElement,pr=par.getBoundingClientRect();var inPar=e.clientX>=pr.left&&e.clientX<=pr.right&&e.clientY>=pr.top&&e.clientY<=pr.bottom;if(inPar&&!mv.el.hasAttribute("data-el-svg"))return null;
var box=null;for(var n=document.elementFromPoint(e.clientX,e.clientY);n&&n!==document.body&&n!==document.documentElement;n=n.parentElement){if(/^el-/.test(n.id||""))return null;if(mv.el.contains(n))continue;if(inPar&&!INL[n.tagName])continue;if((BOX[n.tagName]||(INL[n.tagName]&&mv.el.hasAttribute("data-el-svg")))&&!n.closest("[data-el-hidden]")){box=n;break}}
if(!box)return null;var all=[].slice.call(box.children).filter(function(c){return c!==mv.el&&!/^el-/.test(c.id||"")&&orig(c)}),kids=all.filter(shown),cs=getComputedStyle(box),row=(cs.display.indexOf("flex")>=0&&cs.flexDirection.indexOf("row")===0)||cs.display.indexOf("grid")>=0,ref=null;
for(var i=0;i<kids.length;i++){var kr=kids[i].getBoundingClientRect();if(row?(e.clientY<kr.top||(e.clientY<kr.bottom&&e.clientX<kr.left+kr.width/2)):e.clientY<kr.top+kr.height/2){ref=kids[i];break}}
var r,at;if(ref){at=all.indexOf(ref);r=ref.getBoundingClientRect();if(row)bar(r.left-2,r.top,4,r.height);else bar(r.left,r.top-2,r.width,4)}
else{at=all.length;var last=kids[kids.length-1];if(last){r=last.getBoundingClientRect();if(row)bar(r.right-2,r.top,4,r.height);else bar(r.left,r.bottom-2,r.width,4)}else{r=box.getBoundingClientRect();bar(r.left+4,r.top+r.height/2-2,Math.max(8,r.width-8),4)}}
return{box:box,at:at}}
document.addEventListener("mousemove",function(e){if(!mv)return;mv.into=intoAt(e);if(mv.into)return;var best=0,bd=1e9;mv.sibs.forEach(function(c,i){var r=c.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),dd=dx*dx+dy*dy;if(dd<bd){bd=dd;best=i}});var tgt=mv.sibs[best];mv.to=mv.all.indexOf(tgt);var r=tgt.getBoundingClientRect(),after=mv.to>mv.from;
if(mv.to===mv.from){mvLine.style.display="none";return}mvLine.style.display="block";if(mv.row){mvLine.style.left=((after?r.right:r.left)+scrollX-2)+"px";mvLine.style.top=(r.top+scrollY)+"px";mvLine.style.width="4px";mvLine.style.height=r.height+"px"}else{mvLine.style.left=(r.left+scrollX)+"px";mvLine.style.top=((after?r.bottom:r.top)+scrollY-2)+"px";mvLine.style.width=r.width+"px";mvLine.style.height="4px"}},true);
document.addEventListener("mouseup",function(){if(!mv)return;var m=mv;mv=null;m.el.style.opacity="";mvLine.style.display="none";document.documentElement.style.cursor="";swallow=true;setTimeout(function(){swallow=false},60);fpos();var p=pathOf(m.el);if(m.into){var q=pathOf(m.into.box);post({type:"moveInto",path:p.path,tags:p.tags,toPath:q.path,toTags:q.tags,at:m.into.at})}else if(m.to!==m.from){post({type:"move",path:p.path,tags:p.tags,to:m.to})}},true);
function hpos(){if(!selEl||selKind!=="svg"||ed||!selEl.isConnected){hd.style.display="none";return}var r=selEl.getBoundingClientRect();hd.style.display="block";[].forEach.call(hd.children,function(h){var p=HP[h.getAttribute("data-h")];h.style.left=(r.left+scrollX+r.width*p[0])+"px";h.style.top=(r.top+scrollY+r.height*p[1])+"px"})}
function fpos(){hpos();if(!selEl||ed||(gm&&gm.moved)||!selEl.isConnected){fb.style.display="none";return}var r=selEl.getBoundingClientRect(),top=r.bottom+scrollY+8;if(r.bottom+48>innerHeight&&r.top>56)top=r.top+scrollY-44;fb.style.display="flex";fb.style.top=top+"px";fb.style.left=Math.max(8,Math.min(r.left+scrollX,scrollX+innerWidth-260))+"px";fb.querySelector('[data-f="edit"]').style.display=selKind==="text"?"":"none";var hint=fb.querySelector("[data-f-hint]");hint.style.display=selKind==="image"||selKind==="svg"?"":"none";hint.textContent=selKind==="svg"?"Drag to move. Use the dots to resize.":"Hold and drag the picture to adjust it";fb.querySelector('[data-f="layers"]').style.display=lay.length>1?"":"none"}
var adj=null,adjT=0,swallow=false;
document.addEventListener("mousedown",function(e){if(ed||!selEl||selKind!=="image"||e.button!==0)return;if(!(selEl===e.target||selEl.contains(e.target)))return;var t=selEl,isImg=t.tagName==="IMG";if(!isImg){for(var n=t,i=0;n&&n.nodeType===1&&i<4;n=n.parentElement,i++){if(/url\\(/.test(getComputedStyle(n).backgroundImage)){t=n;break}}}
var cs=getComputedStyle(t),pp=String((isImg?cs.objectPosition:cs.backgroundPosition)||"50% 50%").split(" "),px=/%/.test(pp[0])?parseFloat(pp[0]):50,py=/%/.test(pp[1]||"")?parseFloat(pp[1]):50,sx=e.clientX,sy=e.clientY;e.preventDefault();
adjT=setTimeout(function(){adj={t:t,img:isImg,x:px,y:py,sx:sx,sy:sy,fit:isImg&&cs.objectFit!=="cover"};if(adj.fit)t.style.objectFit="cover";document.documentElement.style.cursor="grabbing";bx.style.borderStyle="dashed";fb.style.display="none"},250)},true);
document.addEventListener("mousemove",function(e){if(!adj)return;var r=adj.t.getBoundingClientRect();adj.nx=Math.round(Math.max(0,Math.min(100,adj.x-(e.clientX-adj.sx)/Math.max(1,r.width)*100)));adj.ny=Math.round(Math.max(0,Math.min(100,adj.y-(e.clientY-adj.sy)/Math.max(1,r.height)*100)));var v=adj.nx+"% "+adj.ny+"%";if(adj.img)adj.t.style.objectPosition=v;else adj.t.style.backgroundPosition=v},true);
document.addEventListener("mouseup",function(){clearTimeout(adjT);if(!adj)return;var a=adj;adj=null;swallow=true;setTimeout(function(){swallow=false},60);document.documentElement.style.cursor="";bx.style.borderStyle="solid";fpos();if(a.nx===undefined)return;var p=pathOf(a.t);post({type:"imgpos",path:p.path,tags:p.tags,prop:a.img?"objectPosition":"backgroundPosition",value:a.nx+"% "+a.ny+"%",fit:a.fit?"cover":""})},true);
/* Moving and resizing a selected icon or vector. The change shows at once in the frame, then is sent to the server as inline width/height and
   left/top. Never transform or translate: the page's own motion (data-reveal, data-drift, data-parallax) owns those on the same element, and
   left/top (with position:relative for an element in the normal flow) shifts the element without touching its neighbours or that motion. */
var gm=null,nj=null,njT=0,raf=0;
function posBase(el){var cs=getComputedStyle(el),p=cs.position,l=parseFloat(cs.left),t=parseFloat(cs.top);return{stat:p==="static"||p==="sticky",l:isNaN(l)?0:l,t:isNaN(t)?0:t,clr:(p==="absolute"||p==="fixed")&&(cs.right!=="auto"||cs.bottom!=="auto")}}
function moveProps(b,dx,dy){var o={left:Math.round(b.l+dx)+"px",top:Math.round(b.t+dy)+"px"};if(b.stat)o.position="relative";if(b.clr){o.right="auto";o.bottom="auto"}return o}
function applyGeom(el,props){el.style.setProperty("transition","none");for(var k in props)el.style.setProperty(k,props[k])}
function sendGeom(el,props){var p=pathOf(el);post({type:"geom",path:p.path,tags:p.tags,props:props})}
hd.addEventListener("mousedown",function(e){var h=e.target.getAttribute&&e.target.getAttribute("data-h");if(!h||!selEl||e.button!==0)return;e.preventDefault();e.stopPropagation();var r=selEl.getBoundingClientRect();gm={t:"size",h:h,el:selEl,sx:e.clientX,sy:e.clientY,r:{x:r.left,y:r.top,w:r.width,h:r.height},base:posBase(selEl),moved:false};document.documentElement.style.cursor=HC[h]+"-resize"},true);
document.addEventListener("mousedown",function(e){if(ed||gm||e.button!==0||selKind!=="svg"||!selEl||!selEl.isConnected)return;if(e.target.closest&&e.target.closest("#el-float-ui,#el-handles,#el-sec-ui,#el-add-ui"))return;if(!(selEl===e.target||selEl.contains(e.target)))return;e.preventDefault();gm={t:"move",el:selEl,sx:e.clientX,sy:e.clientY,base:posBase(selEl),moved:false}},true);
document.addEventListener("mousemove",function(e){if(!gm)return;var dx=e.clientX-gm.sx,dy=e.clientY-gm.sy;if(!gm.moved&&Math.abs(dx)+Math.abs(dy)<3)return;if(!gm.moved){gm.moved=true;fb.style.display="none";lm.style.display="none"}var props;
if(gm.t==="size"){var b=resizeBox(gm.r,gm.h,dx,dy,e.shiftKey,8),sx=b.x-gm.r.x,sy=b.y-gm.r.y;props=sx||sy?moveProps(gm.base,sx,sy):{};props.width=b.w+"px";props.height=b.h+"px"}else props=moveProps(gm.base,dx,dy);
gm.props=props;applyGeom(gm.el,props);box(gm.el)},true);
document.addEventListener("mouseup",function(){if(!gm)return;var g=gm;gm=null;document.documentElement.style.cursor="";if(!g.moved)return;swallow=true;setTimeout(function(){swallow=false},60);sendGeom(g.el,g.props);box(selEl)},true);
/* Arrow keys nudge a selected icon or vector by 1px (Shift: 10px); a burst of presses is saved as one change. Esc lets go. Undo and redo are handed to the CMS. */
document.addEventListener("keydown",function(e){if(ed||(e.target&&(e.target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))))return;
if((e.ctrlKey||e.metaKey)&&!e.altKey&&/^[zy]$/i.test(e.key)){e.preventDefault();post({type:"key",key:e.key,shift:e.shiftKey});return}
if(e.key==="Escape"&&selEl){e.preventDefault();if(lm.style.display==="flex"){lm.style.display="none";return}clear();post({type:"deselect"});return}
if(selKind!=="svg"||!selEl||!/^Arrow(Left|Right|Up|Down)$/.test(e.key))return;var d=e.shiftKey?10:1,dx=e.key==="ArrowLeft"?-d:e.key==="ArrowRight"?d:0,dy=e.key==="ArrowUp"?-d:e.key==="ArrowDown"?d:0;e.preventDefault();
if(!nj||nj.el!==selEl)nj={el:selEl,base:posBase(selEl),x:0,y:0};nj.x+=dx;nj.y+=dy;nj.props=moveProps(nj.base,nj.x,nj.y);applyGeom(nj.el,nj.props);box(nj.el);
clearTimeout(njT);njT=setTimeout(function(){var n=nj;nj=null;if(n&&n.el.isConnected)sendGeom(n.el,n.props)},350)},true);
/* The box and handles follow the element on scroll too (a drifting or parallax element moves while the page scrolls). */
addEventListener("scroll",function(){if(!selEl||raf)return;raf=requestAnimationFrame(function(){raf=0;box(selEl)})},{passive:true});
/* Which things lie under a point, top first: the elements the browser hits there, plus pictures and vectors that ignore the pointer (pointer-events:none) but are drawn there. */
function stackAt(x,y){var out=[],seen=[];function add(n){if(!n||n.nodeType!==1||n===document.body||n===document.documentElement||n.closest("#el-add-ui,#el-float-ui,#el-handles,#el-sec-ui,#el-sel-box,#el-sec-frame"))return;var p=pick(n);if(p&&seen.indexOf(p.el)<0){seen.push(p.el);out.push(p)}}
document.elementsFromPoint(x,y).forEach(add);[].forEach.call(document.querySelectorAll("img,[data-el-svg]"),function(n){var r=n.getBoundingClientRect();if(r.width>0&&r.height>0&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)add(n)});return out}
/* A large vector (a squiggle or blob laid over a section) is decoration: a plain click goes through it to what lies below. Small icons still select. */
function bigDecor(el){var r=el.getBoundingClientRect(),a=r.width*r.height,v=Math.max(1,innerWidth*innerHeight),cs=getComputedStyle(el),deco=cs.position==="absolute"||cs.position==="fixed"||cs.pointerEvents==="none"||el.getAttribute("aria-hidden")==="true";return a>=.3*v||(deco&&a>=.04*v)}
function smart(t,st,x,y){function S(){return st||(st=stackAt(x,y))}var p=pick(t);
if(p&&p.k==="svg"&&bigDecor(p.el)){var s=S();for(var i=0;i<s.length;i++)if(s[i].el!==p.el&&!(s[i].k==="svg"&&bigDecor(s[i].el)))return s[i];return p}
/* an empty overlay (gradient, tilt or hover layer) or a section background picked instead of the picture inside it */
if(!p||(p.k==="image"&&p.el.tagName!=="IMG"&&p.el!==t)){var s2=S();for(var j=0;j<s2.length;j++){var q=s2[j];if((q.k==="image"&&q.el.tagName==="IMG")||q.k==="video"){if(!p||p.el.contains(q.el))return q;break}}}
return p||{k:"block",el:t}}
function below(st,t){if(!st.length)return{k:"block",el:t};var i=-1;for(var j=0;j<st.length;j++)if(st[j].el===selEl){i=j;break}return st[i<0?0:(i+1)%st.length]}
function lname(p){var el=p.el;if(p.k==="text")return"Text: "+txt(el).slice(0,24);if(p.k==="image")return el.tagName==="IMG"?"Picture":"Background picture";if(p.k==="video")return"Video";return bigDecor(el)?"Large vector":"Icon or vector"}
function showLayers(){lm.textContent="";lay.forEach(function(p,i){var b=document.createElement("button");b.type="button";b.setAttribute("data-f","layer");b.setAttribute("data-i",String(i));b.textContent=lname(p);b.style.cssText="text-align:left;height:30px;padding:0 10px;border:0;border-radius:7px;color:#1d2433;font:inherit;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:"+(p.el===selEl?"#fff1e8":"transparent");lm.appendChild(b)});lm.style.display=lm.style.display==="flex"?"none":"flex"}
addEventListener("resize",function(){box(selEl)});addEventListener("load",function(){box(selEl)});if(window.ResizeObserver)new ResizeObserver(function(){box(selEl)}).observe(document.body);
function attrs(el){return{alt:el.getAttribute("alt")||"",target:el.getAttribute("target")||"",rel:el.getAttribute("rel")||"",ariaLabel:el.getAttribute("aria-label")||"",title:el.getAttribute("title")||""}}
function styleOf(cs){var al=cs.textAlign,w=String(cs.fontWeight),dec=String(cs.textDecorationLine||"none");
return{color:hex(cs.color),background:hex(cs.backgroundColor),fontSize:cs.fontSize,fontWeight:w==="bold"?"700":w==="normal"?"400":(/^[0-9]+$/.test(w)?w:"400"),textAlign:al==="start"?"left":al==="end"?"right":al,borderRadius:cs.borderTopLeftRadius,fontFamily:cs.fontFamily,lineHeight:cs.lineHeight,letterSpacing:cs.letterSpacing,padding:cs.padding,margin:cs.margin,borderWidth:cs.borderTopWidth,borderStyle:cs.borderTopStyle,borderColor:hex(cs.borderTopColor),boxShadow:cs.boxShadow,opacity:cs.opacity,textTransform:cs.textTransform,fontStyle:cs.fontStyle,textDecoration:dec==="none"?"none":dec.split(" ")[0],display:cs.display,width:cs.width}}
function info(el,kind,extra){var cs=getComputedStyle(el),pt=pathOf(el),sec=el.closest("[data-el-sec]"),a=el.closest("a[href]");
var o={type:"select",kind:kind,tag:el.tagName.toLowerCase(),path:pt.path,tags:pt.tags,style:styleOf(cs),attrs:attrs(el),sec:sec?{index:+sec.getAttribute("data-el-sec"),kind:sec.getAttribute("data-el-kind")||"",hidden:sec.hasAttribute("data-el-hidden")}:null,link:null};
if(a&&document.body.contains(a)){var ap=pathOf(a);o.link=Object.assign({href:a.getAttribute("href")||"",path:ap.path,tags:ap.tags},attrs(a))}
var lg=logoOf(el);if(lg){var li=lg.querySelector("img[data-cms-logo-img]");o.logo={isImage:lg.hasAttribute("data-cms-logo-text"),height:li?parseInt(li.style.height,10)||44:44}}
for(var k in extra)o[k]=extra[k];return o}
function logoOf(el){var top=el.closest("header,[class*=header],[class*=navbar]");for(var n=el;n&&n!==document.body;n=n.parentElement){if(n.hasAttribute("data-cms-logo-text"))return n;if(/^(NAV|UL|OL|HEADER|FOOTER|SECTION|MAIN|FORM)$/.test(n.tagName))return null;var t=(n.textContent||"").trim().length<=60&&n.querySelectorAll("*").length<=8;var w=((n.getAttribute("class")||"")+" "+(n.id||"")).toLowerCase().split(/[ _-]+/);if(t&&(w.indexOf("logo")>=0||w.indexOf("brand")>=0||w.indexOf("wordmark")>=0||w.indexOf("sitename")>=0))return n;if(t&&top&&n.tagName==="A"&&/home/i.test(n.getAttribute("aria-label")||"")&&/^(|[.]?[/]?|index[.]html?|[/]index[.]html?|#|#top)$/i.test((n.getAttribute("href")||"").trim()))return n}return null}
function iconColor(el){var all=[el].concat([].slice.call(el.querySelectorAll("*")));for(var i=0;i<all.length;i++){var cs=getComputedStyle(all[i]),s=cs.stroke,f=cs.fill;if(s&&s!=="none"&&hex(s))return hex(s);if(all[i]!==el&&f&&f!=="none"&&hex(f))return hex(f)}return hex(getComputedStyle(el).color)}
function choose(p,layers){if(hov){hov.classList.remove("el-hover");hov=null}selEl=p.el;selKind=p.k;lay=layers||[];lm.style.display="none";try{window.focus()}catch(_){}box(p.el);var x={};if(p.k==="text")x.text=txt(p.el);else if(p.k==="image"||p.k==="video")x.src=p.src;else if(p.k==="svg"){x.index=+p.el.getAttribute("data-el-svg");x.iconColor=iconColor(p.el)}post(info(p.el,p.k==="block"?"block":p.k,x))}
function clear(){selEl=null;box(null)}
document.addEventListener("mouseover",function(e){if(ed||gm)return;var p=e.target.closest&&e.target.closest("#el-handles")?null:smart(e.target,null,e.clientX,e.clientY),el=p&&p.k!=="block"?p.el:null;if(hov&&hov!==el)hov.classList.remove("el-hover");if(el&&el!==selEl){el.classList.add("el-hover");hov=el}},true);
function startEdit(el){ed=el;before=txt(ed);beforeHTML=ed.innerHTML;ed.classList.remove("el-hover");ed.classList.add("el-editing");bx.style.display="none";hd.style.display="none";ed.setAttribute("contenteditable","true");fb.style.display="none";ed.focus()}
function finish(cancel){if(!ed)return;var el=ed;ed=null;el.removeAttribute("contenteditable");el.classList.remove("el-editing");var after=txt(el);box(selEl);if(cancel||!after){el.innerHTML=beforeHTML;return}if(after!==before)post({type:"text",before:before,after:after,tag:el.tagName.toLowerCase()})}
document.addEventListener("click",function(e){if(swallow){e.preventDefault();e.stopPropagation();return}var fbt=e.target.closest&&e.target.closest("#el-float-ui");if(fbt){e.preventDefault();e.stopPropagation();var fk=e.target.closest("[data-f]");if(fk){var fa=fk.getAttribute("data-f");if(fa==="edit"&&selEl)startEdit(selEl);else if(fa==="layers")showLayers();else if(fa==="layer"){var lp=lay[+fk.getAttribute("data-i")];if(lp)choose(lp,lay)}else if(fa!=="move")post({type:"float",action:fa})}return}
if(e.target.closest&&e.target.closest("#el-add-ui")){e.preventDefault();e.stopPropagation();if(cur>=0)post({type:"addAfter",index:cur});return}
var sb=e.target.closest&&e.target.closest("#el-sec-ui [data-act]");if(sb){e.preventDefault();e.stopPropagation();var a=sb.getAttribute("data-act");if(hsec){var hi=+hsec.getAttribute("data-el-sec");if(a==="add")post({type:"addAfter",index:hi});else if(a==="select")choose({k:"block",el:hsec});else post({type:"secAction",index:hi,action:a})}return}
if(e.target.closest&&e.target.closest("#el-sec-ui"))return;
if(ed&&ed.contains(e.target))return;if(ed)finish(false);if(e.target.closest&&e.target.closest("a,button,form,label,summary"))e.preventDefault();
var t=e.target;if(!t||t===document.documentElement||t===document.body){clear();post({type:"deselect"});return}
if(t.closest&&t.closest("#el-handles")){e.preventDefault();e.stopPropagation();return}
/* the layers under the click: a plain click takes the one that is meant (see smart), Alt+click the next one down */
var st=stackAt(e.clientX,e.clientY);e.preventDefault();e.stopPropagation();choose(e.altKey?below(st,t):smart(t,st,e.clientX,e.clientY),st)},true);
document.addEventListener("dblclick",function(e){var p=pick(e.target);if(p&&p.k==="text"){e.preventDefault();choose(p);startEdit(p.el)}},true);
document.addEventListener("keydown",function(e){if(!ed)return;if(e.key==="Escape"){e.preventDefault();finish(true)}else if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();finish(false)}},true);
document.addEventListener("focusout",function(e){if(ed&&e.target===ed)finish(false)},true);
document.addEventListener("paste",function(e){if(!ed)return;e.preventDefault();var t=(e.clipboardData||window.clipboardData).getData("text");document.execCommand("insertText",false,t.replace(/\\s+/g," "))},true);
document.addEventListener("submit",function(e){e.preventDefault()},true);
function byPath(path,tags){var el=document.body;for(var i=0;i<path.length;i++){var k=el.children[path[i]];var n=0,c=null;for(var j=0;j<el.children.length;j++){if(/^el-(sel-box|add-ui|sec-frame|sec-ui|float-ui|handles)$/.test(el.children[j].id)||!orig(el.children[j]))continue;if(n===path[i]){c=el.children[j];break}n++}if(!c||c.tagName.toLowerCase()!==tags[i])return null;el=c}return el}
addEventListener("message",function(e){var d=e.data;if(!d)return;if(typeof d.elScroll==="number")scrollTo(0,d.elScroll);
else if(d.elSelect==="parent"&&selEl&&selEl.parentElement&&selEl.parentElement!==document.body)choose({k:"block",el:selEl.parentElement});
else if(d.elSelect==="section"&&selEl){var s=selEl.closest("[data-el-sec]");if(s)choose({k:"block",el:s})}
else if(d.elHighlight){var el=byPath(d.elHighlight.path,d.elHighlight.tags);if(el){selEl=el;if(d.elHighlight.kind)selKind=d.elHighlight.kind;box(el)}}
else if(d.elStartEdit&&selEl&&selKind==="text")startEdit(selEl);
else if(d.elClear)clear()});
var hsec=null,sf=document.createElement("div");sf.id="el-sec-frame";sf.style.cssText="position:absolute;z-index:2147483644;pointer-events:none;border:2px solid #f26f2c;box-sizing:border-box;display:none";document.body.appendChild(sf);
var I={select:'<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',up:'<path d="M12 19V5M5 12l7-7 7 7"/>',down:'<path d="M12 5v14M19 12l-7 7-7-7"/>',duplicate:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',hide:'<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.6M6.6 6.6C3.9 8.4 2.5 12 2.5 12S6 18 12 18a9.6 9.6 0 0 0 4.4-1"/>',show:'<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="3"/>',delete:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h9"/>',cut:'<circle cx="6" cy="7" r="3"/><circle cx="6" cy="17" r="3"/><path d="M8.6 8.6L20 18M8.6 15.4L20 6"/>',paste:'<path d="M9 4h6v3H9z"/><path d="M15 5h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h3"/><path d="M9 14l2 2 4-4"/>'};
var T={select:"Edit this section",up:"Move up",down:"Move down",duplicate:"Duplicate",hide:"Hide",show:"Show",delete:"Delete",copy:"Copy section",cut:"Cut section (to paste somewhere else)",paste:"Paste the copied section below this one"};
var ib=function(act){return'<button type="button" data-act="'+act+'" title="'+T[act]+'" aria-label="'+T[act]+'" style="width:30px;height:30px;display:grid;place-items:center;border:0;border-radius:6px;background:transparent;color:#1d2433;cursor:pointer"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+I[act]+'</svg></button>'};
var su=document.createElement("div");su.id="el-sec-ui";su.style.cssText="position:fixed;z-index:2147483646;display:none;pointer-events:none";
su.innerHTML='<span data-tag style="position:absolute;left:0;top:0;pointer-events:auto;max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:#fff1e8;color:#c2410c;border:1px solid #f26f2c;padding:4px 10px;border-radius:999px;font:600 12px system-ui,sans-serif"></span><span data-tools style="position:absolute;left:0;top:34px;pointer-events:auto;display:flex;flex-direction:column;gap:1px;padding:3px;background:#fff;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.2)">'+ib("select")+ib("up")+ib("down")+ib("duplicate")+ib("copy")+ib("cut")+ib("paste")+ib("hide")+ib("delete")+'</span><button type="button" data-act="add" style="position:absolute;left:50%;bottom:-15px;transform:translateX(-50%);pointer-events:auto;height:30px;padding:0 14px;border:0;border-radius:999px;background:#f26f2c;color:#fff;font:600 13px system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25);white-space:nowrap">+ Add Section</button>';
document.body.appendChild(su);
var css=document.createElement("style");css.textContent="#el-sec-ui [data-tools] button:hover{background:#fff1e8!important;color:#f26f2c!important}";document.head.appendChild(css);
function secFrame(sec){hsec=sec;if(!sec){sf.style.display="none";su.style.display="none";return}var r=sec.getBoundingClientRect();sf.style.display="block";sf.style.left=(r.left+scrollX)+"px";sf.style.top=(r.top+scrollY)+"px";sf.style.width=r.width+"px";sf.style.height=r.height+"px";
var top=Math.max(8,r.top+8),bottom=Math.min(innerHeight-8,r.bottom);su.style.display="block";su.style.left=(r.left+8)+"px";su.style.width=Math.max(0,r.width-16)+"px";su.style.top=top+"px";su.style.height=Math.max(0,bottom-top)+"px";
su.querySelector("[data-tag]").textContent=sec.getAttribute("data-el-label")||sec.getAttribute("data-el-kind")||"Section";
var hid=sec.hasAttribute("data-el-hidden"),hb=su.querySelector('[data-act="hide"],[data-act="show"]');if(hb){var want=hid?"show":"hide";if(hb.getAttribute("data-act")!==want){hb.outerHTML=ib(want)}}
var edge=sec.getAttribute("data-el-kind")==="footer"||sec.getAttribute("data-el-kind")==="header";["up","down","duplicate","copy","cut","delete"].forEach(function(k){var x=su.querySelector('[data-act="'+k+'"]');if(x)x.style.display=edge?"none":""});
var add=su.querySelector('[data-act="add"]');add.style.display=sec.getAttribute("data-el-kind")==="footer"||r.bottom>innerHeight?"none":""}
document.addEventListener("mousemove",function(e){if(ed)return;if(e.target.closest&&e.target.closest("#el-sec-ui,#el-add-ui,#el-float-ui"))return;var sec=e.target.closest&&e.target.closest("[data-el-sec]");if(sec!==hsec)secFrame(sec||null)},true);
document.addEventListener("mouseleave",function(){secFrame(null)});addEventListener("scroll",function(){if(hsec)secFrame(hsec)},{passive:true});
var st=0;addEventListener("scroll",function(){clearTimeout(st);st=setTimeout(function(){post({type:"scroll",y:scrollY})},150)},{passive:true});

})();`;

export type PreviewSection = { index: number; start: number; kind: string; label?: string };
/** Marks each section's opening tag (data-el-sec, data-el-kind) using the positions the server found, so the editor script can draw the "add a section here" bar and the panel can act on the whole section. */
function tagSections(html: string, secs: PreviewSection[]) {
  for (const s of [...secs].sort((a, b) => b.start - a.start)) {
    const m = /^<[a-zA-Z][\w-]*/.exec(html.slice(s.start, s.start + 40)); if (!m) continue;
    html = html.slice(0, s.start + m[0].length) + ` data-el-sec="${s.index}" data-el-kind="${s.kind}" data-el-label="${(s.kind === "header" ? "Header" : s.kind === "footer" ? "Footer" : s.label ?? s.kind).replace(/["<>&]/g, "").slice(0, 40)}"` + html.slice(s.start + m[0].length);
  }
  return html;
}

/** One page of the website with its CSS, scripts, pictures and fonts put inside it, so it can be shown without saving anything anywhere.
    Links to other pages tell the screen to switch pages. With `editable`, the editor script is added. */
export function srcDoc(files: DFile[], page: string, opts: { editable?: boolean; sections?: PreviewSection[] } = {}) {
  const get = (p: string) => files.find((x) => x.path === p);
  const cssFix = (css: string, dir: string) => css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, _q, u: string) => { if (!local(u) || u.startsWith("data:")) return m; const f = get(norm(dir, u)); return f ? `url(${dataUrl(f).replace(/[()'"\s]/g, (c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))})` : m; });
  const base = dirOf(page); let html = get(page)?.content ?? "";
  // Image paths written in JavaScript (sliders, galleries) resolve against the page at run time, so they are inlined from the page's folder.
  const jsFix = (js: string) => js.replace(/(["'`])([^"'`\s]+?\.(?:png|jpe?g|webp|gif|svg|avif))\1/gi, (m, q: string, u: string) => { if (!local(u)) return m; const f = get(norm(base, u)); return f ? q + dataUrl(f) + q : m; });
  if (opts.editable) html = tagSvgs(tagSections(html, opts.sections ?? []));
  // In the editor, text that an animation cuts into pieces (a word reveal wraps every word in its own hidden span; scramble and typing
  // rewrite the letters) could only be clicked one word at a time and was garbled by typing. The editor shows such text whole; the
  // published site keeps the animation (this changes the preview only, never the files).
  if (opts.editable) html = html.replace(/\sdata-(?:words|scramble|typing)(?:-step)?(?:\s*=\s*(["'])[^"']*\1)?(?=[\s>/])/gi, "")
    .replace(/\sdata-cms-anim\s*=\s*(["'])(?:split-text|typing|scramble)\1/gi, "")
    // the preloader removes itself from the page once loaded, which would shift every element after it and point clicks at the wrong thing:
    // in the editor it stays in the page, hidden
    .replace(/(<[a-z][^<>]*?)\sdata-preloader(?:\s*=\s*(["'])[^"']*\2)?(?=[\s>/])/gi, "$1 hidden");
  html = html.replace(/<link\b[^>]*>/gi, (m) => { const h = m.match(/href=["']([^"']+)["']/i)?.[1]; if (!h || !local(h)) return m; const f = get(norm(base, h)); if (!f) return m;
    return /stylesheet/i.test(m) ? `<style>${cssFix(f.content, dirOf(f.path))}</style>` : /icon/i.test(m) ? m.replace(h, dataUrl(f)) : m; });
  html = html.replace(/<script\b([^>]*)src=["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (m, _a, h: string) => { if (!local(h)) return m; const f = get(norm(base, h)); return f ? `<script>${safeJs(jsFix(f.content))}</script>` : m; });
  html = html.replace(/(<script\b(?![^>]*\bsrc=)[^>]*>)([\s\S]*?)(<\/script>)/gi, (_m, a: string, js: string, b: string) => a + jsFix(js) + b);
  html = html.replace(/(\s(?:src|poster|data-src|data-bg|data-background)=)(["'])([^"']+)\2/gi, (m, pre: string, q: string, h: string) => { if (!local(h)) return m; const f = get(norm(base, h)); return f && !/^(html?|css|js)$/.test(ext(f.path)) ? `${pre}${q}${dataUrl(f)}${q}` : m; });
  html = html.replace(/(\s(?:srcset|data-srcset)=)(["'])([^"']+)\2/gi, (_m, pre: string, q: string, set: string) => pre + q + set.split(",").map((c) => { const [u, ...rest] = c.trim().split(/\s+/); const f = u && local(u) ? get(norm(base, u)) : undefined; return [f ? dataUrl(f) : u, ...rest].join(" "); }).join(", ") + q);
  html = cssFix(html, base);
  // Before the site's own scripts run, note every element the page file has, so the editor counts only those when it says which element was
  // clicked: an element a script adds (a particle canvas at the start of the hero) would shift the count and point every edit at the wrong place.
  if (opts.editable) { const bi = html.search(/<body\b/i); const si = bi < 0 ? -1 : html.slice(bi).search(/<script\b/i); const stamp = `<script>window.__elO=new WeakSet();[].forEach.call(document.getElementsByTagName("*"),function(e){window.__elO.add(e)})</script>`;
    if (si >= 0) html = html.slice(0, bi + si) + stamp + html.slice(bi + si); }
  const nav = opts.editable ? `<script>${EDITOR_JS}</script>`
    : `<script>document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;var h=a.getAttribute("href");if(/^(https?:|mailto:|tel:|#|javascript:)/i.test(h))return;e.preventDefault();parent.postMessage({aiGo:h.split("#")[0].split("?")[0]},"*")});</script>`;
  return html.includes("</body>") ? html.replace("</body>", nav + "</body>") : html + nav;
}

export type SelStyle = { color: string; background: string; fontSize: string; fontWeight: string; textAlign: string; borderRadius: string;
  fontFamily?: string; lineHeight?: string; letterSpacing?: string; padding?: string; margin?: string; borderWidth?: string; borderStyle?: string; borderColor?: string;
  boxShadow?: string; opacity?: string; textTransform?: string; fontStyle?: string; textDecoration?: string; display?: string; width?: string };
export type SelAttrs = { alt: string; target: string; rel: string; ariaLabel: string; title: string };
/** What the editor script reports when something in the preview is clicked. */
export type Selection = { type: "select"; kind: "text" | "image" | "svg" | "video" | "block"; tag: string; path: number[]; tags: string[]; style: SelStyle; attrs: SelAttrs;
  sec: { index: number; kind: string; hidden?: boolean } | null;
  link: { href: string; path: number[]; tags: string[] } & Partial<SelAttrs> | null; text?: string; src?: string; index?: number; iconColor?: string; logo?: { isImage: boolean; height: number } };
export type EditMsg = { type: "text"; before: string; after: string; tag: string } | Selection | { type: "deselect" } | { type: "addAfter"; index: number } | { type: "float"; action: "ai" | "settings" } | { type: "move"; path: number[]; tags: string[]; to: number } | { type: "moveInto"; path: number[]; tags: string[]; toPath: number[]; toTags: string[]; at: number } | { type: "imgpos"; path: number[]; tags: string[]; prop: "objectPosition" | "backgroundPosition"; value: string; fit: string } | { type: "geom"; path: number[]; tags: string[]; props: Record<string, string> } | { type: "secAction"; index: number; action: "up" | "down" | "duplicate" | "hide" | "show" | "delete" | "copy" | "cut" | "paste" };
export type PreviewHandle = { post: (msg: Record<string, unknown>) => void };

/** The website preview: page buttons and a sandboxed frame (the site's scripts can never touch the CMS).
    With `editable` + `onEdit`, clicks inside the page report what was clicked (see EDITOR_JS). `highlight` re-draws the selection box after the page is rebuilt. With `forms`, the page's forms may send (Preview's Test forms). */
export const Preview = forwardRef<PreviewHandle, { files: DFile[]; page: string; setPage: (p: string) => void; height?: string; editable?: boolean; onEdit?: (m: EditMsg) => void; sections?: PreviewSection[] | null; highlight?: { path: number[]; tags: string[]; kind?: string } | null; forms?: boolean }>(
  function Preview({ files, page, setPage, height = "74vh", editable = false, onEdit, sections, highlight, forms = false }, ref) {
    const pages = files.filter((f) => /\.html?$/i.test(f.path)).map((f) => f.path);
    const scroll = useRef<Record<string, number>>({});
    const frame = useRef<HTMLIFrameElement>(null);
    /* The editor shows the page in two frames that take turns: after a save the new version loads in the hidden frame (scroll and selection
       put back), and only then is it shown. Before, the one frame was rebuilt in place, so every save blanked the page and jumped it. */
    const doc = useMemo(() => srcDoc(files, page, { editable, sections: sections ?? [] }), [files, page, editable, sections]);
    const frames = useRef<(HTMLIFrameElement | null)[]>([null, null]);
    const [slots, setSlots] = useState<[string, string]>(() => [doc, ""]);
    const [active, setActive] = useState(0); const activeRef = useRef(0); const pending = useRef<number | null>(null);
    const live = () => (editable ? frames.current[activeRef.current] : frame.current);
    useEffect(() => {
      if (!editable || doc === slots[activeRef.current]) return;
      const next = 1 - activeRef.current; pending.current = next;
      setSlots((s) => { const c: [string, string] = [s[0], s[1]]; c[next] = doc; return c; });
    }, [doc, editable]); // eslint-disable-line react-hooks/exhaustive-deps
    useImperativeHandle(ref, () => ({ post: (msg) => live()?.contentWindow?.postMessage(msg, "*") }), []); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { const h = (e: MessageEvent) => {
      if (e.source !== live()?.contentWindow) return;
      const g = e.data?.aiGo; if (typeof g === "string") { const p = norm(dirOf(page), g) || "index.html"; if (pages.includes(p)) setPage(p); return; }
      const m = e.data?.elEdit; if (!m || typeof m !== "object") return;
      if (m.type === "scroll") { scroll.current[page] = Number(m.y) || 0; return; }
      // Ctrl/Cmd+Z and Y pressed inside the page: keys never leave the frame, so pass them on to the editor's own undo/redo shortcut (DraftHistory)
      if (m.type === "key") { window.dispatchEvent(new KeyboardEvent("keydown", { key: String(m.key), ctrlKey: true, shiftKey: !!m.shift })); return; }
      onEdit?.(m as EditMsg);
    };
      window.addEventListener("message", h); return () => window.removeEventListener("message", h); }, [pages.join("|"), page, onEdit]); // eslint-disable-line
    // After a save the page is rebuilt: put the reader back where they were and draw the selection box again.
    const restoreIn = (f: HTMLIFrameElement | null) => { const w = f?.contentWindow; if (!w) return; const y = scroll.current[page]; if (y) w.postMessage({ elScroll: y }, "*"); if (highlight) w.postMessage({ elHighlight: highlight }, "*"); };
    const restore = () => restoreIn(frame.current);
    // the hidden frame finished loading the new version: settle it, then show it (a short pause lets the scroll land before the swap)
    const loaded = (i: number) => {
      if (pending.current === i) { restoreIn(frames.current[i]); setTimeout(() => { pending.current = null; activeRef.current = i; setActive(i); }, 60); }
      else if (i === activeRef.current) restoreIn(frames.current[i]);
    };
    const nameOf = (f: string) => { const b = f.replace(/\.html?$/i, "").split("/").pop() ?? f; return b === "index" ? "Home" : b.replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase()); };
    if (editable) return (<div style={{ border: "1px solid var(--line)", borderRadius: "var(--r-md, 12px)", background: "var(--card)", boxShadow: "0 6px 24px rgba(0,0,0,.06)", overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 12px", borderBottom: "1px solid var(--line)", background: "var(--panel)" }}>
        <span aria-hidden="true" style={{ display: "inline-flex", gap: 5 }}>{["#ff5f57", "#febc2e", "#28c840"].map((c) => <i key={c} style={{ width: 10, height: 10, borderRadius: "50%", background: c, opacity: .55 }} />)}</span>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--muted)" }}>Page
          <select value={page} onChange={(e) => setPage(e.target.value)} aria-label="Page to edit" style={{ font: "600 13px system-ui, sans-serif", padding: "5px 8px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)" }}>
            {pages.map((p) => <option key={p} value={p}>{nameOf(p)}</option>)}</select></label>
        <span style={{ marginLeft: "auto", fontSize: 12.5, color: "var(--muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{page}</span>
      </div>
      <div style={{ position: "relative", height }}>
        {[0, 1].map((i) => slots[i] ? <iframe key={i} ref={(el) => { frames.current[i] = el; }} onLoad={() => loaded(i)} title={i === active ? "Website preview" : "Website preview (loading the new version)"} aria-hidden={i !== active}
          tabIndex={i === active ? 0 : -1} sandbox="allow-scripts" srcDoc={slots[i]} style={{ position: "absolute", inset: 0, display: "block", width: "100%", height: "100%", border: 0, background: "#fff", visibility: i === active ? "visible" : "hidden", pointerEvents: i === active ? "auto" : "none" }} /> : null)}
      </div>
    </div>);
    return (<div className="card" style={{ padding: 12 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>{pages.map((p) => <button key={p} className={"btn sm" + (page === p ? " dark" : "")} onClick={() => setPage(p)}>{p}</button>)}</div>
      <iframe ref={frame} onLoad={restore} title="Website preview" sandbox={`allow-scripts allow-popups allow-popups-to-escape-sandbox${forms ? " allow-forms" : ""}`} srcDoc={doc} style={{ width: "100%", height, border: "1px solid #e5e7eb", borderRadius: 12, background: "#fff" }} />
    </div>);
  });
