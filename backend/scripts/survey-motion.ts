// Motion survey: opens Framer and Webflow template previews in a real browser and records HOW they move, so the motion kit can be compared with what the
// templates really do. A screenshot is one frame and shows no motion; this records the motion itself:
//  - the animations the page runs (CSS, Web Animations as Framer uses them, GSAP and ScrollTrigger) with the study step's own capture (refmotion.ts),
//  - every inline style change while the page loads, while it scrolls, while it sits still and while the pointer moves (Webflow interactions and Framer
//    scroll effects change styles frame by frame and are invisible to an animation list),
//  - how elements enter (side, distance, fade), and page features (sticky stacks, split text, custom cursor, Lottie, video, 3D, blend modes).
// Run: npx tsx scripts/survey-motion.ts [--framer 40] [--webflow 40] [--themeforest 0] [--jobs 3] [--redo]   then   npx tsx scripts/survey-motion.ts --report
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { allRefs, type Ref } from "../src/lib/framerrefs";
import { openBrowser } from "../src/lib/rendercheck";
import { motionScript, entranceScript, type CapturedMotion } from "../src/lib/refmotion";

const FILE = join(process.cwd(), "data", "motion-survey.json");
const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
type Mut = Record<string, { load: number; scroll: number; idle: number; pointer: number; els: number; eg: string }>;
type Probe = Record<string, number | string | boolean>;
type Row = { slug: string; name: string; platform: "framer" | "webflow" | "themeforest"; groups: string[]; url: string; at: string; error?: string; capture?: CapturedMotion | null; mut?: Mut; classes?: Record<string, number>; probe?: Probe };

const load = (): Record<string, Row> => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {});
// Windows can hold the file for a moment (indexer, antivirus): a failed write is tried again, and a save that still fails is skipped (the next one writes everything)
const save = (all: Record<string, Row>) => {
  const text = JSON.stringify(all, null, 1) + "\n";
  for (let i = 0; i < 5; i++) { try { writeFileSync(FILE, text); return; } catch { const t = Date.now() + 300 * (i + 1); while (Date.now() < t) { /* wait */ } } }
  console.log("(could not save this time; the next save writes it)");
};

/* In the page: records every inline style and class change, by phase (window.__svPhase), as "property" -> counts, without the values. */
const WATCH = `(function(){if(window.__sv)return 1;var S=window.__sv={mut:{},cls:{},els:new WeakMap(),n:0};window.__svPhase='load';
function hint(e){try{var c=String(e.getAttribute('class')||'').trim().split(/\\s+/)[0]||'';return (e.tagName.toLowerCase()+(c?'.'+c.slice(0,24):'')).slice(0,36)}catch(x){return ''}}
function parse(s){var o={};String(s||'').split(';').forEach(function(d){var i=d.indexOf(':');if(i>0)o[d.slice(0,i).trim().toLowerCase()]=d.slice(i+1).trim()});return o}
function key(p,v){if(p==='transform'||p==='-webkit-transform'){var k=[];if(/translate3d|translateX|translateY|translate\\(/.test(v))k.push('translate');if(/scale/.test(v))k.push('scale');if(/rotate|skew/.test(v))k.push(/skew/.test(v)?'skew':'rotate');if(/matrix/.test(v))k.push('matrix');if(/perspective/.test(v))k.push('perspective');return k.length?'transform:'+k.join('+'):'transform'}
 if(/^--/.test(p))return 'var';return p}
new MutationObserver(function(ms){for(var i=0;i<ms.length&&S.n<200000;i++){var m=ms[i],e=m.target;if(e.nodeType!==1)continue;S.n++;var ph=window.__svPhase;
 if(m.attributeName==='style'){var a=parse(m.oldValue),b=parse(e.getAttribute('style'));var seen={};for(var p in b){if(a[p]!==b[p]){var k=key(p,b[p]);if(seen[k])continue;seen[k]=1;var r=S.mut[k]||(S.mut[k]={load:0,scroll:0,idle:0,pointer:0,els:0,eg:'',set:[]});r[ph]++;
   if(r.set.length<400&&r.set.indexOf(e)<0){r.set.push(e);r.els++}if(!r.eg)r.eg=hint(e)+' '+p+': '+String(b[p]).slice(0,60)}}}
 else if(m.attributeName==='class'){var o=' '+(m.oldValue||'')+' ',nw=String(e.getAttribute('class')||'').split(/\\s+/);for(var j=0;j<nw.length;j++){var c=nw[j];if(c&&o.indexOf(' '+c+' ')<0&&!/^(framer-|css-)[a-z0-9]{5,}$/i.test(c)){var ck=ph+':'+c.replace(/[0-9]+/g,'#').slice(0,30);S.cls[ck]=(S.cls[ck]||0)+1}}}}})
 .observe(document.documentElement,{subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['style','class']});return 1})()`;
const READ = `(function(){var S=window.__sv;if(!S)return null;var mut={};for(var k in S.mut){var r=S.mut[k];mut[k]={load:r.load,scroll:r.scroll,idle:r.idle,pointer:r.pointer,els:r.els,eg:r.eg}}
var cls={};Object.keys(S.cls).sort(function(a,b){return S.cls[b]-S.cls[a]}).slice(0,40).forEach(function(k){cls[k]=S.cls[k]});return {mut:mut,cls:cls}})()`;

/* In the page: features a list of animations does not show. */
const PROBE = `(function(){var o={},all=document.querySelectorAll('body *'),W=innerWidth;function q(s){try{return document.querySelectorAll(s).length}catch(e){return 0}}
var sticky=0,stickyTops={},blend=0,persp=0,bf=0,cursorNone=0,fixedSmall=0,dash=0,bigText=0,outline=0,gradText=0,maskEl=0,clip=0,hscroll=0;
for(var i=0;i<all.length&&i<6000;i++){var e=all[i],s=getComputedStyle(e);if(s.position==='sticky'){sticky++;stickyTops[s.top]=(stickyTops[s.top]||0)+1}
 if(s.mixBlendMode&&s.mixBlendMode!=='normal')blend++;if(s.perspective&&s.perspective!=='none'||s.transformStyle==='preserve-3d')persp++;if(s.backdropFilter&&s.backdropFilter!=='none'||s.webkitBackdropFilter&&s.webkitBackdropFilter!=='none')bf++;
 if(s.cursor==='none')cursorNone++;var r=e.getBoundingClientRect();if(s.position==='fixed'&&r.width>4&&r.width<90&&r.height<90&&s.pointerEvents==='none')fixedSmall++;
 if(s.webkitTextStroke&&parseFloat(s.webkitTextStrokeWidth)>0&&/transparent|rgba\\(0, 0, 0, 0\\)/.test(s.webkitTextFillColor||s.color))outline++;if(/text/.test(s.backgroundClip||s.webkitBackgroundClip||'')&&/gradient|url/.test(s.backgroundImage))gradText++;
 if(parseFloat(s.fontSize)>=150)bigText++;if(s.clipPath&&s.clipPath!=='none')clip++;if(s.maskImage&&s.maskImage!=='none'||s.webkitMaskImage&&s.webkitMaskImage!=='none')maskEl++;
 if(e.tagName==='path'&&s.strokeDasharray&&s.strokeDasharray!=='none')dash++;if(r.width>W*2.2&&s.display.indexOf('flex')>=0&&e.parentElement&&getComputedStyle(e.parentElement).position==='sticky')hscroll++}
var maxTop=0;for(var t in stickyTops)maxTop=Math.max(maxTop,stickyTops[t]);
var spans=document.querySelectorAll('span,div'),single=0;for(var j=0;j<spans.length&&j<8000;j++){var tx=spans[j].textContent;if(spans[j].children.length===0&&tx&&tx.trim().length===1)single++}
o.sticky=sticky;o.stickyStack=maxTop;o.blend=blend;o.persp3d=persp;o.backdrop=bf;o.cursorNone=cursorNone;o.cursorDot=fixedSmall;o.svgDash=dash;o.bigText=bigText;o.outlineText=outline;o.gradText=gradText;o.mask=maskEl;o.clip=clip;o.hscroll=hscroll;o.singleChars=single;
o.lottie=q('lottie-player,dotlottie-player,[data-animation-type=lottie],[data-src*=".json"],[class*=lottie]');o.rive=q('canvas[class*=rive],[data-rive]');o.video=q('video');o.videoAuto=q('video[autoplay]');o.iframeVideo=q('iframe[src*=youtube],iframe[src*=vimeo]');
o.canvas=q('canvas');o.svg=q('svg');o.details=q('details');o.tabs=q('[role=tab],.w-tab-link');o.slider=q('.w-slider,.swiper,[class*=carousel],[class*=slider],[data-framer-name*=Slide i],[data-framer-name*=Carousel i]');
o.ticker=q('[data-framer-name*=Ticker i],[class*=marquee],[class*=ticker]');o.appear=q('[data-framer-appear-id]');o.wid=q('[data-w-id]');o.ix2=!!(window.Webflow&&document.documentElement.getAttribute('data-wf-page'));
o.navFixed=(function(){var h=document.querySelector('header,nav,[data-framer-name*=Nav i],.w-nav');if(!h)return '';return getComputedStyle(h).position})();
o.preloader=q('[class*=preload],[class*=loader],[data-framer-name*=Loader i],[data-framer-name*=Preload i]');o.counter=q('[class*=counter],[class*=count-up],[data-framer-name*=Counter i]');
o.pageTransition=q('[class*=transition],[class*=page-wipe],[data-framer-name*=Transition i]');o.cursorName=q('[class*=cursor],[data-framer-name*=Cursor i]');o.height=document.documentElement.scrollHeight;
return o})()`;

async function survey(r: Ref, jobDir: string): Promise<Row> {
  const platform = /webflow/.test(r.preview ?? "") || r.source === "webflow" ? "webflow" : r.source === "other" ? "themeforest" : "framer";
  const row: Row = { slug: r.slug, name: r.name, platform, groups: r.categories, url: r.preview!, at: new Date().toISOString() };
  const b = await openBrowser(join(jobDir, "p-" + Math.random().toString(36).slice(2)), true); if (!b) return { ...row, error: "no browser" };
  const ev = async <T,>(expression: string): Promise<T | undefined> => { const res = await b.cdp.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, b.sessionId) as { result?: { value?: T } }; return res.result?.value; };
  const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));
  const phase = (p: string) => ev(`window.__svPhase=${JSON.stringify(p)}`);
  const guard = setTimeout(() => { void b.close(); }, 120_000);
  try {
    await b.cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }, b.sessionId);
    await b.cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `document.addEventListener('DOMContentLoaded',function(){${WATCH}})` }, b.sessionId);
    const loaded = new Promise<void>((res) => { const off = b.cdp.on("Page.loadEventFired", () => { off(); res(); }); setTimeout(() => { off(); res(); }, 25_000); });
    await b.cdp.send("Page.navigate", { url: r.preview! }, b.sessionId); await loaded;
    // a ThemeForest preview shows the real demo inside a frame: measure the demo itself, not the frame page around it
    if (/themeforest\.net\/item\/.*full_screen_preview/.test(r.preview!)) {
      const demo = await ev<string>("(function(){var f=document.querySelector('iframe.full-screen-preview__frame')||document.querySelector('iframe');return f?f.src:''})()");
      if (!demo || !/^https:\/\//.test(demo)) throw new Error("the ThemeForest preview shows no demo frame");
      row.url = demo;
      const again = new Promise<void>((res) => { const off = b.cdp.on("Page.loadEventFired", () => { off(); res(); }); setTimeout(() => { off(); res(); }, 25_000); });
      await b.cdp.send("Page.navigate", { url: demo }, b.sessionId); await again;
    }
    await ev(WATCH); await ev(motionScript("load")); await ev(entranceScript("snap"));
    await wait(2500);
    const height = (await ev<number>("document.documentElement.scrollHeight")) ?? 4000;
    await phase("scroll");
    const steps = Math.min(18, Math.max(2, Math.ceil((height - 900) / 650)));
    for (let i = 1; i <= steps; i++) {
      const y = Math.round(((height - 900) * i) / steps);
      // the wheel, not scrollTo: smooth-scroll libraries (Lenis on 278 of 1030 measured templates) ignore scrollTo jumps
      await b.cdp.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 720, y: 450, deltaX: 0, deltaY: 650 }, b.sessionId).catch(() => undefined);
      await wait(160); await ev(`(Math.abs(scrollY-${y})>400)&&scrollTo(0,${y})`);
      await wait(120); await ev(entranceScript("mid")); await wait(420); await ev(motionScript("scroll"));
    }
    await phase("idle"); await ev("scrollTo(0, Math.round(document.documentElement.scrollHeight/3))"); await wait(400); await ev("window.__svPhase='idle'"); await wait(2500);
    await phase("pointer");
    for (const [x, y] of [[200, 200], [700, 300], [1200, 500], [400, 700], [900, 150], [1300, 800]]) { await b.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y }, b.sessionId).catch(() => undefined); await wait(250); }
    row.capture = await ev<CapturedMotion | null>(motionScript("final")) ?? null;
    if (row.capture) { const en = await ev<CapturedMotion["entrances"]>(entranceScript("read")); if (en?.length) row.capture.entrances = en; }
    const rd = await ev<{ mut: Mut; cls: Record<string, number> }>(READ); if (rd) { row.mut = rd.mut; row.classes = rd.cls; }
    row.probe = await ev<Probe>(PROBE);
  } catch (e) { row.error = (e as Error).message.slice(0, 200); }
  finally { clearTimeout(guard); await b.close(); }
  return row;
}

/* Picks a spread of templates: round-robin over categories, so one kind of site does not fill the sample. */
function pick(refs: Ref[], n: number, have: Record<string, Row>, redo: boolean): Ref[] {
  const by = new Map<string, Ref[]>();
  for (const r of refs) { if (!redo && have[r.slug] && !have[r.slug].error) continue; const g = r.categories[0] ?? "other"; if (!by.has(g)) by.set(g, []); by.get(g)!.push(r); }
  for (const l of by.values()) l.sort((a, b) => (b.price ?? 0) - (a.price ?? 0) || a.slug.localeCompare(b.slug));   // paid templates first: they carry the richest motion
  const out: Ref[] = []; const lists = [...by.values()];
  for (let i = 0; out.length < n && lists.some((l) => l.length > i); i++) for (const l of lists) if (l[i] && out.length < n) out.push(l[i]);
  return out;
}

function report(all: Record<string, Row>) {
  const rows = Object.values(all).filter((r) => !r.error && r.capture);
  for (const plat of ["framer", "webflow", "themeforest", "all"] as const) {
    const rs = rows.filter((r) => plat === "all" || r.platform === plat); if (!rs.length) continue;
    const share = (f: (r: Row) => boolean) => `${Math.round((rs.filter(f).length / rs.length) * 100)}%`;
    console.log(`\n=== ${plat}: ${rs.length} templates ===`);
    const props = new Map<string, { sites: number; scroll: number; idle: number; pointer: number; load: number; eg: string }>();
    for (const r of rs) for (const [k, v] of Object.entries(r.mut ?? {})) { const p = props.get(k) ?? { sites: 0, scroll: 0, idle: 0, pointer: 0, load: 0, eg: v.eg }; p.sites++; if (v.scroll > 20) p.scroll++; if (v.idle > 20) p.idle++; if (v.pointer > 5) p.pointer++; if (v.load > 5) p.load++; props.set(k, p); }
    console.log("style changes (sites with it | changed while scrolling | idle (loops) | pointer | load) e.g.");
    for (const [k, p] of [...props].sort((a, b) => b[1].sites - a[1].sites).slice(0, 30)) console.log(`  ${k.padEnd(28)} ${String(p.sites).padStart(3)} | ${p.scroll} | ${p.idle} | ${p.pointer} | ${p.load}   ${p.eg}`);
    const pr = (k: string, min = 1) => share((r) => Number(r.probe?.[k] ?? 0) >= min);
    console.log("features:", ["sticky", "stickyStack:3", "blend", "persp3d", "backdrop", "cursorNone", "cursorDot", "svgDash", "bigText", "outlineText", "gradText", "mask", "clip", "hscroll", "singleChars:30", "lottie", "rive", "videoAuto", "iframeVideo", "canvas", "details", "tabs", "slider", "ticker", "preloader", "counter", "pageTransition", "cursorName"].map((k) => { const [n, m] = k.split(":"); return `${n} ${pr(n, Number(m ?? 1))}`; }).join(", "));
    console.log("hints:", ["reveal", "split", "marquee", "counter", "parallax", "edges", "video", "canvas", "accordion", "hidenav", "grow"].map((k) => `${k} ${share((r) => Number((r.capture!.hints as Record<string, number>)[k] ?? 0) > 0)}`).join(", "));
    console.log("libs:", [...new Set(rs.flatMap((r) => r.capture!.libs))].map((l) => `${l} ${share((r) => r.capture!.libs.includes(l))}`).join(", "));
    const ent = new Map<string, number>(); for (const r of rs) for (const s of new Set((r.capture!.entrances ?? []).map((e) => `${e.from}${e.fade ? "+fade" : ""}${e.scale ? "+scale" : ""}`))) ent.set(s, (ent.get(s) ?? 0) + 1);
    console.log("entrances (sites):", [...ent].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", "));
    const kf = new Map<string, number>(); for (const r of rs) for (const a of r.capture!.anims) { const k = `${a.src}:${(a.props ?? []).join("+") || a.name}:${a.iterations === -1 ? "loop" : "once"}`; kf.set(k, (kf.get(k) ?? 0) + 1); }
    console.log("animations (count over sites):", [...kf].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, n]) => `${k} ${n}`).join(" | "));
    const cl = new Map<string, number>(); for (const r of rs) for (const k of Object.keys(r.classes ?? {})) cl.set(k, (cl.get(k) ?? 0) + 1);
    console.log("classes added (sites):", [...cl].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, n]) => `${k} ${n}`).join(", "));
    const hv = rs.flatMap((r) => r.capture!.transitions.filter((t) => t.hover).map((t) => t.prop)); const hc = new Map<string, number>(); for (const h of hv) hc.set(h, (hc.get(h) ?? 0) + 1);
    console.log("hover transitions (elements):", [...hc].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k} ${n}`).join(", "));
  }
  const err = Object.values(all).filter((r) => r.error); if (err.length) console.log(`\n${err.length} failed: ${err.slice(0, 8).map((r) => `${r.slug} (${r.error?.slice(0, 50)})`).join("; ")}`);
}

(async () => {
  const all = load();
  if (process.argv.includes("--report")) { report(all); process.exit(0); }
  const refs = allRefs().filter((r) => !!r.preview && /^https:\/\//.test(r.preview));
  const redo = process.argv.includes("--redo");
  const fr = pick(refs.filter((r) => r.source === "framer" && /framer\.(website|app|ai)|framer\.media/.test(r.preview!)), Number(arg("--framer") ?? 40), all, redo);
  const wf = pick(refs.filter((r) => /\.webflow\.io/.test(r.preview!)), Number(arg("--webflow") ?? 40), all, redo);
  // ThemeForest (and other HTML) templates: their live demo pages, the third platform the builder takes references from
  const tf = pick(refs.filter((r) => r.source === "other" && !/themeforest\.net\//.test(r.preview!)), Number(arg("--themeforest") ?? 0), all, redo);
  const todo = [...fr, ...wf, ...tf]; const jobs = Math.max(1, Math.min(5, Number(arg("--jobs") ?? 3)));
  console.log(`${fr.length} Framer + ${wf.length} Webflow + ${tf.length} ThemeForest templates, ${jobs} at a time`);
  const dir = await mkdtemp(join(tmpdir(), "motion-survey-")); let next = 0, done = 0;
  const worker = async () => { while (next < todo.length) { const r = todo[next++]; const row = await survey(r, dir); all[r.slug] = row; save(all); done++;
    console.log(`${done}/${todo.length} ${row.platform} ${r.name.slice(0, 30)}: ${row.error ? "error " + row.error.slice(0, 60) : `${Object.keys(row.mut ?? {}).length} style props move, ${row.capture?.anims.length ?? 0} animations, ${row.capture?.entrances?.length ?? 0} entrance groups`}`); } };
  await Promise.all(Array.from({ length: jobs }, worker));
  await rm(dir, { recursive: true, force: true }).catch(() => {});
  report(all); process.exit(0);
})();
