/* The reference's FRAME: the thin lines and patterns that give a page its structure and that a plain rebuild forgets. A probe runs in the scanned page (ES5, never
   throws) and measures: vertical rails on both sides of the content column, horizontal hairlines between sections, thin line elements that run down the page,
   and a repeating grid, stripe or dot background. The result becomes plain instructions for the build ("draw the same lines"). Only geometry and the kind of
   line are reported: never the reference's words, files or pictures. */

import { compareFooter } from "./reffooter";

export type Frame = {
  rails?: { left: number; right: number; width: number; color: string; tall: number; /** inner line pairs inside the column (14 Dec: Architecture X splits its column in thirds with a second pair), as fractions 0..1 of the column width */ inner?: number[] };
  lines?: { xs: number[]; count: number };
  rules?: { sections: number; total: number };
  pattern?: { kind: string; size: number };
  ticks?: { count: number; step: number };
  diamonds?: { count: number };
  /** small round dots where section lines meet the side lines */ dots?: { count: number };
  headerH?: number;
};

export const FRAME_PROBE = String.raw`(function(){var o={};try{
var vw=innerWidth,vh=innerHeight,H=Math.max(document.documentElement.scrollHeight,vh);
function R(e){return e.getBoundingClientRect()}
function vis(c){var m=/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(c||'');return !!m&&(m[4]===undefined||+m[4]>.05)}
function hx(c){var m=/rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c||'');if(!m)return'';function h(n){n=(+n).toString(16);return n.length<2?'0'+n:n}return '#'+h(m[1])+h(m[2])+h(m[3])}
var els=document.querySelectorAll('body *'),n=Math.min(els.length,2500);
var rail=null,rules=0,secRules=0,xs=[],lineEls=0,pat=null,stack={},istack={};
for(var i=0;i<n;i++){var e=els[i],cs=getComputedStyle(e),r=R(e);
 if(r.width<=0||r.height<=0)continue;
 if(!rail&&r.width>vw*.5&&r.height>Math.min(H*.5,vh*1.5)&&parseFloat(cs.borderLeftWidth)>=1&&cs.borderLeftStyle!=='none'&&vis(cs.borderLeftColor)&&parseFloat(cs.borderRightWidth)>=1&&cs.borderRightStyle!=='none'&&vis(cs.borderRightColor)){rail={left:Math.round(r.left),right:Math.round(r.right),width:parseFloat(cs.borderLeftWidth),color:hx(cs.borderLeftColor),tall:Math.round(r.height)}}
 if(!rail&&r.width>vw*.5&&r.height>60&&parseFloat(cs.borderLeftWidth)>=1&&cs.borderLeftStyle!=='none'&&vis(cs.borderLeftColor)&&parseFloat(cs.borderRightWidth)>=1&&cs.borderRightStyle!=='none'&&vis(cs.borderRightColor)){var sk=Math.round(r.left)+'|'+Math.round(r.right);var st=stack[sk]||(stack[sk]={h:0,top:1e9,bot:0,w:parseFloat(cs.borderLeftWidth),c:hx(cs.borderLeftColor)});var ty=r.top+scrollY;if(ty>=st.bot-2||ty+r.height<=st.top+2){st.h+=r.height}st.top=Math.min(st.top,ty);st.bot=Math.max(st.bot,ty+r.height)}
 if(r.width>vw*.08&&r.width<=vw*.6&&r.height>60&&parseFloat(cs.borderLeftWidth)>=1&&cs.borderLeftStyle!=='none'&&vis(cs.borderLeftColor)&&parseFloat(cs.borderRightWidth)>=1&&cs.borderRightStyle!=='none'&&vis(cs.borderRightColor)&&!/^(A|BUTTON|INPUT|SELECT|TEXTAREA|IMG|LABEL)$/.test(e.tagName)){var ik=Math.round(r.left)+'|'+Math.round(r.right);istack[ik]=(istack[ik]||0)+r.height}
 if(r.width<=3&&r.height>vh*1.2&&vis(cs.backgroundColor)){lineEls++;if(xs.length<8)xs.push(Math.round(r.left))}
 if(r.width>vw*.6&&parseFloat(cs.borderTopWidth)>=1&&cs.borderTopStyle!=='none'&&vis(cs.borderTopColor)){rules++;if(e.tagName==='SECTION'||e.tagName==='FOOTER'||e.tagName==='HEADER')secRules++}
 else if(r.width>vw*.6&&r.height<=2&&vis(cs.backgroundColor)&&e.children.length===0)rules++;
 if(!pat){var bi=cs.backgroundImage||'',bs=cs.backgroundSize||'';var sz=/(\d+(?:\.\d+)?)px/.exec(bs);var s=sz?+sz[1]:0;
  if(bi.indexOf('repeating-linear-gradient')>=0||bi.indexOf('repeating-radial-gradient')>=0)pat={kind:bi.indexOf('radial')>=0?'dots':'stripes',size:s||16};
  else if(bi.indexOf('gradient')>=0&&s>0&&s<=120&&r.width>vw*.3&&r.height>200)pat={kind:'grid',size:s};
 }
}
if(!rail){var bk=null,bh=0;for(var k in stack)if(stack[k].h>bh){bh=stack[k].h;bk=k}if(bk&&bh>Math.min(H*.5,vh*3)){var lr=bk.split('|');rail={left:+lr[0],right:+lr[1],width:stack[bk].w,color:stack[bk].c,tall:Math.round(bh)};var inn=[];for(var k3 in istack){var p3=k3.split('|'),l3=+p3[0],r3=+p3[1];if(l3>rail.left+20&&r3<rail.right-20&&istack[k3]>bh*.5){var cw=rail.right-rail.left;inn.push(Math.round((l3-rail.left)/cw*1000)/1000,Math.round((r3-rail.left)/cw*1000)/1000)}}if(inn.length)rail.inner=inn.sort().filter(function(v,i,a){return a.indexOf(v)===i}).slice(0,6)}}   // side lines drawn section by section (Framer): the boxes share the same left and right edge
if(!rail){var ps=[document.body,document.documentElement];for(var q=0;q<ps.length&&!rail;q++){var pc=getComputedStyle(ps[q],'::before'),pr=R(ps[q]);if(pc.content!=='none'&&parseFloat(pc.borderLeftWidth)>=1&&pc.borderLeftStyle!=='none'&&parseFloat(pc.borderRightWidth)>=1&&parseFloat(pc.height)>Math.min(H*.5,vh*1.5)){var pw=parseFloat(pc.width)||0,cx=pr.left+pr.width/2;rail={left:Math.round(cx-pw/2),right:Math.round(cx+pw/2),width:parseFloat(pc.borderLeftWidth),color:hx(pc.borderLeftColor),tall:Math.round(parseFloat(pc.height))}}}}
var tk=[],dm=0,dots=0,hh=0;for(var t=0;t<n;t++){var te=els[t],tr=R(te);if(tr.width<=0)continue;var tc=getComputedStyle(te);if((tc.position==='fixed'||tc.position==='sticky')&&tr.top<=2&&tr.width>vw*.6&&tr.height<200&&!hh)hh=Math.round(tr.height);if(tr.width<=16&&tr.height<=2&&vis(tc.backgroundColor)&&tr.top+scrollY>vh)tk.push(Math.round(tr.top+scrollY));if(tr.width>=5&&tr.width<=16&&Math.abs(tr.width-tr.height)<=2&&/matrix\(0\.7|matrix\(\.7|rotate\(45/.test(tc.transform||''))dm++;if(rail&&tr.width>=3&&tr.width<=12&&Math.abs(tr.width-tr.height)<=1&&parseFloat(tc.borderTopLeftRadius)>=tr.width/2-.5&&(vis(tc.backgroundColor)||parseFloat(tc.borderTopWidth)>=1)&&(Math.abs(tr.left+tr.width/2-rail.left)<=12||Math.abs(tr.left+tr.width/2-rail.right)<=12))dots++}
var ps2=document.querySelectorAll('section');for(var sx=0;sx<ps2.length&&sx<40;sx++){var pb=getComputedStyle(ps2[sx],'::before');if(pb.content!=='none'&&parseFloat(pb.width)>=5&&parseFloat(pb.width)<=16&&/matrix\(0\.7|matrix\(\.7/.test(pb.transform||''))dm++}
var bb=getComputedStyle(document.body,'::after');if(bb.content!=='none'&&/1\d\dpx/.test(bb.backgroundSize||'')&&/gradient/.test(bb.backgroundImage||'')){tk.push(1);tk.push(2);o.ticks={count:Math.round(H/120)*2,step:120}}
if(!o.ticks&&tk.length>=6){tk.sort(function(a,b){return a-b});var ds=[];for(var q2=1;q2<tk.length;q2++){var df=tk[q2]-tk[q2-1];if(df>20)ds.push(df)}ds.sort(function(a,b){return a-b});o.ticks={count:tk.length,step:ds.length?ds[Math.floor(ds.length/2)]:120}}
if(rail){var seen2={};for(var m2=0;m2<n;m2++){var me=els[m2],mr=R(me);if(mr.width>=10&&mr.width<=22&&mr.height>=6&&mr.height<=14&&(me.tagName==='svg'||me.tagName==='DIV')){var cx=mr.left+mr.width/2;if(Math.abs(cx-rail.left)<=14||Math.abs(cx-rail.right)<=14){seen2[Math.round(mr.top+scrollY)+':'+(cx<vw/2?'l':'r')]=1}}}var mk=0;for(var k2 in seen2)mk++;if(mk>dm)dm=mk}
if(dm>=2)o.diamonds={count:dm};if(dots>=2)o.dots={count:dots};if(hh)o.headerH=hh;
if(rail)o.rails=rail;
if(lineEls>=2)o.lines={xs:xs,count:lineEls};
if(rules>=2)o.rules={sections:secRules,total:rules};
if(pat)o.pattern=pat;
}catch(err){}return o})()`;

/** Plain instructions for the build prompt. Empty when the reference has no such lines. */
export function frameLines(f: Frame | null | undefined): string[] {
  if (!f || typeof f !== "object") return [];
  const out: string[] = [];
  if (f.rails) out.push(`- vertical rails: the content column has a ${f.rails.width}px line on its left and right edge (${f.rails.left}px and ${f.rails.right}px on a 1440px screen, ${f.rails.color || "a light hairline"}) running the whole height of the page${f.rails.inner?.length ? `, plus ${f.rails.inner.length} inner line(s) inside the column at ${f.rails.inner.map((v) => Math.round(v * 100) + "%").join(", ")} of its width (inner columns: rails ${f.rails.inner.map((v) => v.toFixed(3)).join(",")})` : ""}; these lines are DRAWN BY CODE for the whole page (on light and dark sections): do not draw side or column lines yourself, and align columns, card gaps and text to them.`);
  if (f.lines) out.push(`- ${f.lines.count} thin vertical line element(s) run down the page (at ${f.lines.xs.slice(0, 6).join(", ")}px): draw them as 1px absolutely positioned lines or a column grid behind the sections.`);
  if (f.rules) out.push(`- horizontal hairlines: ${f.rules.total} full-width line(s) (${f.rules.sections} on section edges): put a 1px border-top on each section and the footer, same neutral tint.`);
  if (f.pattern) out.push(`- a repeating ${f.pattern.kind} background of about ${f.pattern.size}px behind a block or the hero: draw it in CSS (repeating-linear-gradient or a small inline SVG pattern) in a very faint tint of OUR palette.`);
  if (f.ticks && (f.rails || f.lines)) out.push(`- small tick marks (about ${f.ticks.count} in all, one every ${f.ticks.step}px) sit just outside both side lines: draw them (a repeating 1px gradient 10px wide on a full-height pseudo-element).`);
  if (f.dots && (f.rails || f.lines)) out.push(`- ${f.dots.count} small round dots (about 6px, page-coloured fill, 1px line-coloured outline) sit where each section line meets a side line: draw one on both ends of every section's top edge.`);
  if (f.diamonds && (f.rails || f.lines)) out.push(`- ${f.diamonds.count} small diamond markers (a 8px square turned 45 degrees, 1px dark outline, page-coloured fill) sit where each section line meets a side line: draw them on every section's top edge, both sides.`);
  if (f.headerH && f.rails) out.push(`- the side lines start BELOW the header (the header is ${f.headerH}px tall) and do not run through it.`);
  return out.length ? ["FRAME LINES MEASURED ON THE REFERENCE (part of its look; a rebuild without them looks unfinished, so draw them; use OUR colours, not the reference's):", ...out] : [];
}

/* Compare what the reference's page shows (frame lines, ready components) with what the built page shows, from the facts text both scans produced.
   Anything the reference has and the build lacks becomes a measured gap for the fix step ("compare-" ids), with the instruction for the ready component. */
type G = { id: string; severity: "high" | "medium" | "low"; what: string; ref: string; mine: string; fix: string };
const FRAME_KEYS: { id: string; re: RegExp; what: string; fix: string; severity: G["severity"] }[] = [
  { id: "compare-frame-rails", re: /- vertical rails:/, what: "Side lines are missing", severity: "high", fix: "Draw one continuous line pair on the left and right edge of the content column for the whole page height (body::before, position absolute, full height, 1px, neutral tint), on top of every section, header and footer." },
  { id: "compare-frame-lines", re: /- \d+ thin vertical line/, what: "Thin vertical lines are missing", severity: "medium", fix: "Draw the thin vertical lines or column grid behind the sections as 1px lines." },
  { id: "compare-frame-hairlines", re: /- horizontal hairlines:/, what: "Section hairlines are missing", severity: "medium", fix: "Give each section and the footer a 1px border-top in a neutral tint." },
  { id: "compare-frame-ticks", re: /- small tick marks/, what: "Tick marks beside the side lines are missing", severity: "medium" as const, fix: "Draw small 1px tick marks just outside both side lines at the same spacing (repeating gradient on a full-height pseudo-element)." },
  { id: "compare-frame-dots", re: /- \d+ small round dots/, what: "Round dots where the section lines meet the side lines are missing", severity: "medium" as const, fix: "Draw a 6px round dot (page-coloured fill, 1px line-coloured outline) on both ends of every section's top edge, centred on the side lines." },
  { id: "compare-frame-diamonds", re: /- \d+ small diamond markers/, what: "Diamond markers at the section lines are missing", severity: "medium", fix: "Draw an 8px rotated square marker where each section line meets each side line." },
  { id: "compare-frame-pattern", re: /- a repeating (grid|dots|stripes) background/, what: "A repeating grid or stripe background is missing", severity: "medium", fix: "Draw the repeating background in CSS (repeating-linear-gradient or a small inline SVG pattern) in a very faint tint of the client palette behind the same block." },
];
const COMP_FIX: Record<string, string> = {
  dust: "use the kit's data-dust on the statement or hero section (dark field, content above it)", bigtitle: "add the huge muted section titles with data-bigtitle", accordion: "use the kit's data-accordion for the services",
  marquee: "add a looping ticker with data-marquee", scrollwords: "use data-scrollwords on the big statement", poly: "use data-poly for the floating faceted shapes",
  isocube: "replace the still hero drawing with the kit's animated <div data-isocube=\"4\" data-band=\"1\"></div>",
  pixels: "put data-pixels=\"70\" on the box of each product picture, product screen and card picture so it appears block by block as it scrolls in; where the client has no picture, put a drawn product screen (data-mockscreen) in that box",
  layerstack: "rebuild the pinned layer drawing with data-layerstack (inline svg, layers as data-layer-part groups) so the matching layer lights up as each text block scrolls by",
};
export function compareFacts(refFacts: string, mineFacts: string, mineHtml = ""): G[] {
  const out: G[] = [];
  for (const k of FRAME_KEYS) if (k.re.test(refFacts) && !k.re.test(mineFacts)) out.push({ id: k.id, severity: k.severity, what: k.what, ref: "present", mine: "missing", fix: k.fix });
  const comps = (t: string) => new Set([...t.matchAll(/^- (dust|bigtitle|accordion|marquee|scrollwords|poly|layerstack|isocube|pixels): the reference has/gm)].map((m) => m[1]));
  const mine = comps(mineFacts); mine.delete("layerstack");   // a still picture pinned beside text looks the same to the probe: only the kit's scroll-linked stack counts
  for (const c of ["dust", "bigtitle", "accordion", "marquee", "scrollwords", "poly", "layerstack", "isocube", "pixels"]) if (new RegExp(`\\bdata-${c}\\b`).test(mineHtml)) mine.add(c);   // a kit component drawn by script is not seen by the page probe: its attribute counts
  for (const c of comps(refFacts)) if (!mine.has(c)) out.push({ id: `compare-component-${c}`, severity: "medium", what: `The ${c} component is missing`, ref: "present", mine: "missing", fix: COMP_FIX[c] });
  return out.concat(compareFooter(refFacts, mineFacts));
}
