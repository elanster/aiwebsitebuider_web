/* The reference's VECTOR style, inspected in the browser: icons, illustrations and decorative drawings. The reference's own SVG files are only
   looked at, never kept or put on a client's site (a template's artwork is licensed to its buyers): what is measured is the STYLE, so the
   build draws its own vectors the same way (line or filled, stroke width, icon size, how many colours, gradients, motion) in the client's colours. */

export type VectorStyle = {
  icons: number; iconStyle: "line" | "filled" | "mixed" | "none"; iconStrokePx: number; iconSizePx: number; iconColours: number;
  art: number; artStyle: "line" | "filled" | "mixed" | "none"; artColours: number; gradients: boolean; animated: number; decor: number; svgImages: number;
};

/** in-page (ES5, never throws): counts and styles of the visible SVGs. */
export const VECTOR_PROBE = String.raw`(function(){try{
function cs(e){return getComputedStyle(e);}
function med(a){if(!a.length)return 0;a=a.slice().sort(function(x,y){return x-y;});return a[a.length>>1];}
/* builders (Framer) draw icons as <use href=#id> pointing at a shared symbol: the symbol's shapes are measured, with the paint the <use> passes down */
var SH='path,circle,rect,line,polyline,polygon,ellipse';
function shapes(svg){var out=[].slice.call(svg.querySelectorAll(SH)),us=svg.querySelectorAll('use');for(var u=0;u<us.length&&u<20;u++){var h=us[u].getAttribute('href')||us[u].getAttribute('xlink:href')||'';var t=h.charAt(0)==='#'?document.getElementById(h.slice(1)):null;if(t){if(t.matches&&t.matches(SH))out.push(t);out=out.concat([].slice.call(t.querySelectorAll(SH)));}}return out;}
function kind(svg){var line=0,fill=0,cols={},sw=[],els=shapes(svg);
 for(var i=0;i<els.length&&i<200;i++){var s=cs(els[i]),st=s.stroke,fi=s.fill,w=parseFloat(s.strokeWidth)||0;
  var hasS=st&&st!=='none'&&w>0,hasF=fi&&fi!=='none'&&!/rgba\(0, 0, 0, 0\)/.test(fi);
  if(hasS&&!hasF){line++;sw.push(w);cols[st]=1;}else if(hasF){fill++;cols[fi]=1;if(hasS)cols[st]=1;}}
 return {line:line,fill:fill,cols:Object.keys(cols).length,sw:med(sw)};}
function style(l,f){return !l&&!f?'none':l>=f*3?'line':f>=l*3?'filled':'mixed';}
var svgs=[].slice.call(document.querySelectorAll('svg')),icons=[],art=[],decor=0,grad=false,anim=0;
for(var i=0;i<svgs.length&&i<600;i++){var v=svgs[i],r=v.getBoundingClientRect(),s=cs(v);if(r.width<6||r.height<6||s.visibility==='hidden'||s.display==='none')continue;
 if(v.querySelector('linearGradient,radialGradient'))grad=true;
 if(v.querySelector('animate,animateTransform,animateMotion')||(s.animationName&&s.animationName!=='none'))anim++;
 var k=kind(v);
 if(r.width<=64&&r.height<=64){k.size=Math.round(Math.max(r.width,r.height));icons.push(k);}
 else if(r.width>=160||r.height>=160){art.push(k);var p=v.parentElement&&cs(v.parentElement).position;if(s.position==='absolute'||p==='absolute')decor++;}}
var il=0,ifl=0,ic=[],iw=[],is=[];for(var a=0;a<icons.length;a++){il+=icons[a].line;ifl+=icons[a].fill;ic.push(icons[a].cols);if(icons[a].sw)iw.push(icons[a].sw);is.push(icons[a].size);}
var al=0,af=0,ac=[];for(var b=0;b<art.length;b++){al+=art[b].line;af+=art[b].fill;ac.push(art[b].cols);}
var imgs=[].slice.call(document.querySelectorAll('img')).filter(function(m){return /\.svg(\?|$)/i.test(m.currentSrc||m.src||'');}).length;
return {icons:icons.length,iconStyle:style(il,ifl),iconStrokePx:Math.round(med(iw)*10)/10,iconSizePx:med(is),iconColours:med(ic),art:art.length,artStyle:style(al,af),artColours:med(ac),gradients:grad,animated:anim,decor:decor,svgImages:imgs};
}catch(err){return null;}})()`;

/** The facts line (refscan puts it in the facts text; designbrief.ts reads it back). */
export function vectorLines(v: VectorStyle | null | undefined): string[] {
  if (!v || (!v.icons && !v.art && !v.svgImages)) return [];
  return [`VECTOR STYLE MEASURED ON THE REFERENCE (inspected only: draw OUR OWN vectors this way, in OUR colours; never reuse the reference's drawings): icons ${v.icons} (${v.iconStyle}, stroke ${v.iconStrokePx}px, size ${v.iconSizePx}px, ${v.iconColours} colour(s)); illustrations ${v.art} (${v.artStyle}, ${v.artColours} colour(s)); gradients ${v.gradients ? "yes" : "no"}; animated ${v.animated}; decorative ${v.decor}; svg pictures ${v.svgImages}.`];
}

export function readVectorLine(facts: string): VectorStyle | undefined {
  const m = /VECTOR STYLE MEASURED ON THE REFERENCE \([^)]*\): icons (\d+) \((line|filled|mixed|none), stroke ([\d.]+)px, size (\d+)px, (\d+) colour\(s\)\); illustrations (\d+) \((line|filled|mixed|none), (\d+) colour\(s\)\); gradients (yes|no); animated (\d+); decorative (\d+); svg pictures (\d+)\./.exec(facts);
  if (!m) return undefined;
  return { icons: +m[1], iconStyle: m[2] as VectorStyle["iconStyle"], iconStrokePx: +m[3], iconSizePx: +m[4], iconColours: +m[5], art: +m[6], artStyle: m[7] as VectorStyle["artStyle"], artColours: +m[8], gradients: m[9] === "yes", animated: +m[10], decor: +m[11], svgImages: +m[12] };
}
