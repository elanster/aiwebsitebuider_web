/* EMPTY SPACE CHECK. Two kinds of hole a reviewer sees at once and no other check measured:
   1. an empty band: a stretch of the page, top to bottom, where nothing is drawn (no text, picture, drawing, field or coloured box). It appears when two paddings stack
      (a block's own bottom padding plus the section's) or when content that was meant to fill a section was removed.
   2. an empty column: a grid whose column holds nothing (a heading pushed into the right column of a two-column head after the label meant for the left one was removed).
   The probe runs in a real browser at desktop width, on the build and on the reference; the build is judged against the reference (a reference with generous space
   allows the same), and with no reference against fixed limits. Geometry only: opacity is ignored, so content waiting for its entrance animation still counts. */

/** in-page (ES5, never throws, writes nothing): { h: page height, bands: [[y, height, above, below]...] largest first, cols: [[desc, track, of, widthPct]] } */
export const SPACING_PROBE = String.raw`(function(){var res={h:0,bands:[],cols:[],alone:[]};try{
var vw=innerWidth,vh=innerHeight,sy=scrollY,H=document.documentElement.scrollHeight;res.h=H;
function desc(e){if(!e)return '';var c=(typeof e.className==='string'?e.className:'').trim().split(/\s+/)[0];return e.tagName.toLowerCase()+(c?'.'+c:'')}
function shown(e){var cs=getComputedStyle(e);return cs.display!=='none'&&cs.visibility!=='hidden'}
var bodyBg=getComputedStyle(document.body).backgroundColor;
var ink=[],all=document.querySelectorAll('body *'),n=Math.min(all.length,8000);
for(var i=0;i<n;i++){var e=all[i],tg=e.tagName;if(tg==='SCRIPT'||tg==='STYLE'||tg==='NOSCRIPT'||tg==='TEMPLATE')continue;if(e.ownerSVGElement)continue;
 var r=e.getBoundingClientRect();if(r.width<2||r.height<2||r.right<0||r.left>vw)continue;
 var media=/^(IMG|svg|SVG|CANVAS|VIDEO|PICTURE|IFRAME|INPUT|TEXTAREA|SELECT|BUTTON)$/.test(tg),own=false;
 if(!media)for(var k=0;k<e.childNodes.length;k++){var c=e.childNodes[k];if(c.nodeType===3&&/\S/.test(c.nodeValue)){own=true;break}}
 var box=false;if(!media&&!own&&r.height>=24&&r.height<vh*1.5&&r.width<vw*.98){var cs=getComputedStyle(e);if((cs.backgroundColor!==bodyBg&&!/rgba\(\d+, \d+, \d+, 0(\.[0-4]\d*)?\)|transparent/.test(cs.backgroundColor))||cs.backgroundImage!=='none')box=true}
 if(!media&&!own&&!box&&r.height>=120&&e.parentElement&&getComputedStyle(e).position==='sticky'&&e.querySelector('img,svg,canvas,video')){var pr=e.parentElement.getBoundingClientRect();ink.push([Math.max(0,pr.top+sy),Math.min(H,pr.bottom+sy),e]);continue}   /* a pinned drawing fills its whole column while you scroll */
 if(!(media||own||box))continue;if(!shown(e))continue;
 ink.push([Math.max(0,r.top+sy),Math.min(H,r.bottom+sy),e])}
ink.sort(function(a,b){return a[0]-b[0]});
var cur=null,last=null,bands=[];for(var j=0;j<ink.length;j++){var it=ink[j];if(!cur){cur=[it[0],it[1]];last=it[2];continue}
 if(it[0]>cur[1]+1){bands.push([Math.round(cur[1]),Math.round(it[0]-cur[1]),desc(last),desc(it[2])]);cur=[it[0],it[1]]}else if(it[1]>cur[1])cur[1]=it[1];if(it[1]>=cur[1])last=it[2]}
bands.sort(function(a,b){return b[1]-a[1]});res.bands=bands.slice(0,8);
var grids=document.querySelectorAll('*');for(var g=0;g<grids.length&&g<8000&&res.cols.length<8;g++){var ge=grids[g];if(/^(BUTTON|A|LABEL|SUMMARY|LI)$/.test(ge.tagName)||ge.children.length<1)continue;var gcs=getComputedStyle(ge);if(gcs.display.indexOf('grid')<0)continue;var gr=ge.getBoundingClientRect();if(gr.width<vw*.45||gr.height<60)continue;
 var tracks=gcs.gridTemplateColumns.split(' ').map(parseFloat).filter(function(x){return x>0});if(tracks.length<2||tracks.length>4)continue;var gapc=parseFloat(gcs.columnGap)||0,x=gr.left+(parseFloat(gcs.paddingLeft)||0)+(parseFloat(gcs.borderLeftWidth)||0);
 var kids=[].filter.call(ge.children,function(k){var kr=k.getBoundingClientRect();return kr.width>1&&kr.height>1&&shown(k)});if(kids.length<1)continue;
 var rng=[];for(var t=0;t<tracks.length;t++){rng.push([x,x+tracks[t]]);x+=tracks[t]+gapc}
 function hits(kr,t){var ov=Math.min(kr.right,rng[t][1])-Math.max(kr.left,rng[t][0]);return ov>tracks[t]*.3}
 for(var t2=0;t2<tracks.length;t2++){if(tracks[t2]<gr.width*.18)continue;var used=false;for(var q=0;q<kids.length&&!used;q++)if(hits(kids[q].getBoundingClientRect(),t2))used=true;
  if(!used)res.cols.push([desc(ge),t2+1,tracks.length,Math.round(tracks[t2]/gr.width*100)])}
 /* a heading alone in a later column: in its own row, the column before it holds nothing (the label meant for it fell to the next row, or was removed) */
 for(var hq=0;hq<kids.length&&res.alone.length<8;hq++){var hk=kids[hq];var hh=/^H[1-3]$/.test(hk.tagName)?hk:hk.querySelector('h1,h2,h3');if(!hh)continue;var hr=hh.getBoundingClientRect();if(hr.top-hk.getBoundingClientRect().top>40)continue;
  var kt=-1;for(var tt=0;tt<rng.length;tt++)if(hr.left>=rng[tt][0]-2&&hr.left<rng[tt][1])kt=tt;if(kt<1)continue;
  for(var lt=0;lt<kt;lt++){if(tracks[lt]<gr.width*.18)continue;var beside=false;
   for(var oq=0;oq<kids.length&&!beside;oq++){if(kids[oq]===hk)continue;var orr=kids[oq].getBoundingClientRect();var vov=Math.min(orr.bottom,hr.bottom)-Math.max(orr.top,hr.top);if(vov>Math.min(hr.height,orr.height)*.3&&hits(orr,lt))beside=true}
   if(!beside){res.alone.push([desc(ge),lt+1,tracks.length,Math.round(hr.top+sy)]);break}}}}
/* squeezed text: a paragraph or heading of real length forced into a strip narrower than 200px at desktop width (a grid column left "auto" next to a wide picture,
   a flex child with no basis): it reads one word per line. Only text the element holds itself, only when the screen is wide. */
res.narrow=[];if(vw>=1000){var tx=document.querySelectorAll('p,h1,h2,h3,h4,li,blockquote,dd');for(var ni=0;ni<tx.length&&ni<4000&&res.narrow.length<6;ni++){var ne=tx[ni];var nt=(ne.textContent||'').replace(/\s+/g,' ').trim();if(nt.length<50||!shown(ne))continue;var nr=ne.getBoundingClientRect();if(nr.width<8||nr.width>=200||nr.height<40)continue;var inn=false;for(var np=ne.parentElement;np&&np!==document.body;np=np.parentElement){if(/^(TABLE|NAV|ASIDE|FOOTER)$/.test(np.tagName)){inn=true;break}}if(inn)continue;res.narrow.push([desc(ne),Math.round(nr.width),Math.round(nr.top+sy),nt.slice(0,40)])}}
/* a big figure that shows a dash instead of a number (a stat with no real value) */
res.dash=0;var lv=document.querySelectorAll('body *');for(var di=0;di<lv.length&&di<8000;di++){var de=lv[di];if(de.children.length||/^(TD|TH|SCRIPT|STYLE)$/.test(de.tagName))continue;if(/^[—–-]$/.test((de.textContent||'').trim())&&parseFloat(getComputedStyle(de).fontSize)>=24&&shown(de))res.dash++}
}catch(err){}return res})()`;

export type Spacing = { h: number; bands: [number, number, string, string][]; cols: [string, number, number, number][]; /** headings with nothing beside them in an earlier column: [grid, empty column, columns, y] */ alone?: [string, number, number, number][]; /** big figures showing a dash instead of a number */ dash?: number; /** text squeezed into a strip under 200px at desktop width: [element, width, y, start of the text] */ narrow?: [string, number, number, string][] };

/** fixed limits when there is no reference: an empty band taller than this at desktop width is a hole */
export const BAND_LIMIT = 300;

/** plain findings for the build alone (render check) */
export function spacingIssues(sp: Spacing | null | undefined, page = "the page"): string[] {
  if (!sp) return [];
  const out: string[] = [];
  for (const b of sp.bands.filter((x) => x[1] > BAND_LIMIT && x[0] > 0).slice(0, 3))
    out.push(`${page}: ${b[1]}px of empty space at ${b[0]}px down, between ${b[2] || "the content above"} and ${b[3] || "the content below"}: usually two paddings stacked (a block's own bottom padding plus the section's) or content that was removed; remove one of the paddings or fill the space`);
  for (const c of sp.cols.slice(0, 3))
    out.push(`${page}: column ${c[1]} of ${c[2]} in ${c[0]} is empty (${c[3]}% of its width): the content sits in the other column(s); put the label or a short note in it, or let the content span the whole width`);
  for (const a of (sp.alone ?? []).slice(0, 3))
    out.push(`${page}: the heading at ${a[3]}px down sits alone in a later column of ${a[0]}; column ${a[1]} beside it is empty in that row (the label meant for it is missing or fell to the next row): put the label in column ${a[1]} of the same row (grid-row:1), or let the heading span the full width`);
  for (const t of (sp.narrow ?? []).slice(0, 3))
    out.push(`${page}: the text "${t[3]}…" (${t[0]}, ${t[2]}px down) is squeezed into a strip ${t[1]}px wide, one or two words per line: give its column real room (grid-template-columns:minmax(0,1fr) minmax(0,1fr) instead of "1fr auto" beside a picture, or a min-width) so it reads as lines`);
  if (sp.dash) out.push(`${page}: ${sp.dash} big figure(s) show "—" instead of a number: a stat with no real value looks broken; remove that figure row, or show the real numbers (marked Sample if they are examples)`);
  return out;
}

export type SpacingGap = { id: string; severity: "high" | "medium" | "low"; what: string; ref: string; mine: string; fix: string };

/** the build against the reference: emptier than the reference is a gap, as spacious as the reference is not */
export function compareSpacing(ref: Spacing | null | undefined, mine: Spacing | null | undefined): SpacingGap[] {
  if (!ref || !mine) return [];
  const out: SpacingGap[] = [];
  const refMax = ref.bands.filter((b) => b[0] > 0)[0]?.[1] ?? 0, allow = Math.max(BAND_LIMIT * 0.8, refMax * 1.25 + 40);
  const big = mine.bands.filter((b) => b[0] > 0 && b[1] > allow);
  if (big.length) out.push({ id: "compare-space-band", severity: big[0][1] > allow * 1.6 ? "high" : "medium", what: `${big.length} empty band(s) taller than any on the reference`, ref: `largest ${refMax}px`, mine: big.slice(0, 3).map((b) => `${b[1]}px at ${b[0]}px (between ${b[2]} and ${b[3]})`).join("; "), fix: `Bring each band under about ${Math.round(allow)}px: remove the doubled padding (the last block's own bottom padding inside a section that already has section padding) or fill the space with the content that belongs there.` });
  const refCols = ref.cols.length;
  if (mine.cols.length > refCols) out.push({ id: "compare-space-column", severity: "medium", what: `${mine.cols.length - refCols} grid column(s) left empty that the reference fills`, ref: `${refCols} empty column(s)`, mine: mine.cols.slice(0, 3).map((c) => `column ${c[1]} of ${c[2]} in ${c[0]}`).join("; "), fix: "Fill the empty column with what the reference has there (the section label, a number, a short note) or make the content span the full width; never leave a grid column with nothing in it." });
  const refAlone = ref.alone?.length ?? 0, mineAlone = mine.alone ?? [];
  if (mineAlone.length > refAlone) out.push({ id: "compare-space-heading", severity: "high", what: `${mineAlone.length - refAlone} heading(s) sit alone in a later column with nothing beside them, which the reference never does`, ref: `${refAlone} such heading(s)`, mine: mineAlone.slice(0, 4).map((a) => `in ${a[0]} at ${a[3]}px (column ${a[1]} empty)`).join("; "), fix: "Put each heading's label in the empty column of the same row (grid-row:1 on both), as the reference lays them out, or let the heading span the full width." });
  const narrow = (mine.narrow ?? []).length - (ref.narrow ?? []).length;
  if (narrow > 0) out.push({ id: "compare-space-narrow", severity: "high", what: `${narrow} text block(s) squeezed into a strip under 200px wide, one or two words per line`, ref: "text in readable lines", mine: (mine.narrow ?? []).slice(0, 3).map((t) => `"${t[3]}…" ${t[1]}px wide at ${t[2]}px`).join("; "), fix: "Give the text's column real room: a two-column row is grid-template-columns:minmax(0,1fr) minmax(0,1fr) (never \"1fr auto\" beside a picture, which lets the picture take the width), and pictures get max-width:100%." });
  if ((mine.dash ?? 0) > (ref.dash ?? 0)) out.push({ id: "compare-space-dash", severity: "high", what: `${mine.dash} big figure(s) show "—" instead of a number`, ref: "real numbers", mine: `${mine.dash} dash(es)`, fix: "Remove the figure row, or show the real numbers (marked Sample if they are examples); never a dash as a stat." });
  return out;
}
