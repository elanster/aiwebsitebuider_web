/* The reference's CARD look, measured in the browser (MULTI-AGENT-FLOW §8 "add card measurements"): cards that look designed are what separate
   a template from an "AI-made" page, so the components agent is given the reference's real numbers (corner radius, border, shadow, padding,
   ground, title size) and what a card does under the pointer, instead of inventing them. Cards are found by shape, not by class name: three or
   more siblings of about the same size that sit on their own ground, border or shadow. Only styles and sizes are read, never content. */

export type CardStyle = { count: number; groups: number; radius: number; border: string; shadow: "none" | "soft" | "strong"; padding: number; ground: "same" | "lighter" | "darker" | "image"; /** most cards carry a picture (picture cards) */ picture: boolean; widthPx: number; titlePx: number; hover?: string };

/** in-page (ES5, never throws): the most common card style on the page; marks one visible sample card for the hover test. */
export const CARD_PROBE = String.raw`(function(){try{
function cs(e){return getComputedStyle(e);}
function lum(c){var m=(c||'').match(/[0-9.]+/g);if(!m||m.length<3)return -1;if(m.length>3&&+m[3]===0)return -1;return (0.2126*(+m[0])+0.7152*(+m[1])+0.0722*(+m[2]))/255;}
function bgOf(e){var x=e;for(var i=0;i<14&&x;i++){var c=cs(x).backgroundColor;if(lum(c)>=0)return c;x=x.parentElement;}return 'rgb(255, 255, 255)';}
function sig(e){var s=cs(e);return lum(s.backgroundColor)>=0||(s.backgroundImage&&s.backgroundImage!=='none')||(parseFloat(s.borderTopWidth)||0)>0||(s.boxShadow&&s.boxShadow!=='none')||(parseFloat(s.borderTopLeftRadius)||0)>=6;}
/* builders (Framer, Webflow) wrap a card's look one to four levels down: the surface is the first element filling most of the box that has a ground, border, shadow or rounded corners */
function surface(e){var r=e.getBoundingClientRect(),a=r.width*r.height,q=[e];for(var d=0;d<5&&q.length;d++){var nq=[];for(var i=0;i<q.length;i++){var x=q[i],xr=x.getBoundingClientRect();if(xr.width*xr.height>=a*0.8){if(sig(x))return x;for(var c=0;c<x.children.length;c++)nq.push(x.children[c]);}}q=nq;}return null;}
var groups=[],all=document.querySelectorAll('body *'),used=[];
for(var i=0;i<all.length&&i<8000;i++){var p=all[i],k=p.children;if(!k||k.length<2||k.length>16)continue;
 var rs=[];for(var j=0;j<k.length;j++){var r=k[j].getBoundingClientRect();if(r.width>=160&&r.width<=760&&r.height>=110&&r.height<=1000)rs.push(k[j]);}
 if(rs.length<2)continue;var w0=rs[0].getBoundingClientRect().width,same=rs.filter(function(x){return Math.abs(x.getBoundingClientRect().width-w0)/w0<0.2;});if(same.length<2)continue;
 var sf=same.map(surface).filter(Boolean);if(sf.length<2||used.indexOf(sf[0])>=0)continue;used.push(sf[0]);
 var s=cs(sf[0]),pg=bgOf(p),own=lum(s.backgroundColor);groups.push({p:p,e:sf[0],s:s,pg:pg,own:own,bi:s.backgroundImage&&s.backgroundImage!=='none',pic:sf[0].querySelectorAll('img,picture,video').length>0,bw:parseFloat(s.borderTopWidth)||0,sh:s.boxShadow&&s.boxShadow!=='none',n:sf.length});}
if(!groups.length)return null;
function key(g){return Math.round(parseFloat(g.s.borderTopLeftRadius)||0)+'|'+g.bw+'|'+(g.sh?1:0)+'|'+(g.pic?1:0);}
var tally={},best=null;for(var a=0;a<groups.length;a++){var kk=key(groups[a]);tally[kk]=(tally[kk]||0)+groups[a].n;if(!best||tally[kk]>tally[key(best)])best=groups[a];}
var s=best.s,blur=0,m=(s.boxShadow||'').match(/(-?[0-9.]+)px\s+(-?[0-9.]+)px\s+([0-9.]+)px/);if(m)blur=+m[3];
var lp=lum(best.pg),lo=best.own,ground=best.bi?'image':lo<0||Math.abs(lo-lp)<0.03?'same':lo>lp?'lighter':'darker';
var host=best.e.closest('a,article,li')||best.e.parentElement||best.e,t=host.querySelector('h2,h3,h4,strong')||best.e.querySelector('h2,h3,h4,strong'),tp=t?Math.round(parseFloat(cs(t).fontSize)||0):0;
var cards=0,pics=0;for(var b=0;b<groups.length;b++){cards+=groups[b].n;if(groups[b].pic)pics+=groups[b].n;}
best.e.scrollIntoView({block:'center'});var r2=best.e.getBoundingClientRect();best.e.setAttribute('data-scan-card','1');
return {count:cards,groups:groups.length,radius:Math.round(parseFloat(s.borderTopLeftRadius)||0),border:best.bw?best.bw+'px '+s.borderTopColor:'none',shadow:!best.sh?'none':blur>=24?'strong':'soft',padding:Math.round(parseFloat(s.paddingTop)||0),ground:ground,picture:pics*2>=cards,widthPx:Math.round(r2.width),titlePx:tp,x:r2.left+r2.width/2,y:r2.top+r2.height/2,
 before:{tf:s.transform,sh:s.boxShadow,bg:s.backgroundColor,bd:s.borderTopColor,img:(function(){var m=best.e.querySelector('img,video');return m?cs(m).transform+'|'+cs(m).filter:'';})()}};
}catch(err){return null;}})()`;
export const CARD_READ = `(function(){var e=document.querySelector('[data-scan-card]');if(!e)return null;var s=getComputedStyle(e);var m=e.querySelector('img,video');return {tf:s.transform,sh:s.boxShadow,bg:s.backgroundColor,bd:s.borderTopColor,img:m?getComputedStyle(m).transform+'|'+getComputedStyle(m).filter:''};})()`;
type Look = { tf: string; sh: string; bg: string; bd: string; /** the card picture's transform and filter */ img?: string };
export type CardProbe = Omit<CardStyle, "hover"> & { x: number; y: number; before: Look };

/** What changed under the pointer, in words ("lifts or scales, its shadow changes"); "no change" when nothing did. */
export function cardHover(before: Look, after: Look | null | undefined): string {
  if (!after) return "not observed";
  const ch: string[] = [];
  if (after.tf !== before.tf) ch.push("it lifts, tilts or scales");
  if (after.sh !== before.sh) ch.push("its shadow changes");
  if (after.bg !== before.bg) ch.push("its ground changes");
  if (after.bd !== before.bd) ch.push("its border lights up");
  if ((after.img ?? "") !== (before.img ?? "")) ch.push("its picture zooms or changes tone");
  return ch.length ? ch.join(", ") : "no change";
}

/** The facts line (refscan puts it in the facts text, designbrief.ts reads it back). */
export function cardLines(c: CardStyle | null | undefined): string[] {
  if (!c || !c.count) return [];
  return [`CARD STYLE MEASURED ON THE REFERENCE (${c.count} cards in ${c.groups} group(s); build every card like this, in OUR colours): radius ${c.radius}px; border ${c.border}; shadow ${c.shadow}; padding ${c.padding}px; ground ${c.ground}; ${c.picture ? "picture cards" : "text cards"}; width about ${c.widthPx}px; card title ${c.titlePx || "?"}px; on hover: ${c.hover ?? "not observed"}.`];
}

/** Reads the facts line back into numbers. */
export function readCardLine(facts: string): CardStyle | undefined {
  const m = /CARD STYLE MEASURED ON THE REFERENCE \((\d+) cards in (\d+) group\(s\)[^)]*\): radius (\d+)px; border ([^;]+); shadow (none|soft|strong); padding (\d+)px; ground (same|lighter|darker|image); (picture|text) cards; width about (\d+)px; card title (\d+|\?)px; on hover: ([^.]+)\./.exec(facts);
  if (!m) return undefined;
  return { count: +m[1], groups: +m[2], radius: +m[3], border: m[4].trim(), shadow: m[5] as CardStyle["shadow"], padding: +m[6], ground: m[7] as CardStyle["ground"], picture: m[8] === "picture", widthPx: +m[9], titlePx: m[10] === "?" ? 0 : +m[10], hover: m[11].trim() };
}
