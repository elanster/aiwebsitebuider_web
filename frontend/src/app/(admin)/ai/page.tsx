"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Camera, Check, Layers, LayoutDashboard, PenTool, Shapes, Sparkles, Box, Wand2, ExternalLink } from "lucide-react";
import { api, useToast } from "@/components/ui";
import { ColorField } from "@/components/ColorField";

/* DESIGN TASTE DISCOVERY. The customer answers simple visual questions (small mood tiles drawn here: colours, shapes, type samples, never screenshots of websites),
   then gives the business details, and the CMS ranks the REAL references of its library (backend lib/tastematch.ts, documented points, no AI), picks the best one and builds
   the website with the existing "fresh website in a reference's design" flow. Nothing here invents a match score. */

type Taste = { kind: string; styles: string[]; layout: string; color: string; type: string; motion: string; visuals: string[]; avoid: string[] };
const NO_TASTE: Taste = { kind: "", styles: [], layout: "", color: "", type: "", motion: "", visuals: [], avoid: [] };
type Biz = { name: string; about: string; audience: string; services: string; pages: string[]; features: string[]; phone: string; email: string; whatsapp: string; address: string; social: string; language: string; color: string; color2: string; site: string; existing: string; notes: string };
const NO_BIZ: Biz = { name: "", about: "", audience: "", services: "", pages: ["Home", "About", "Services", "Contact"], features: [], phone: "", email: "", whatsapp: "", address: "", social: "", language: "English", color: "#2563eb", color2: "", site: "", existing: "", notes: "" };
type Match = { slug: string; name: string; creator: string | null; url: string; preview?: string; categoryLabels: string[]; description: string; points: number; outOf: number; reasons: string[]; purposeMatch: boolean; tags?: string[]; measured?: boolean };
type Result = { matches: Match[]; noGoodMatch: boolean; message: string; basis: string; rules: string[] };

const KINDS = ["SaaS", "Technology", "Agency", "Business", "E-commerce", "Portfolio", "Startup", "Gym or fitness", "Restaurant", "Clinic or wellness", "Church", "School", "Other"];
const PAGES = ["Home", "About", "Services", "Pricing", "Gallery", "Blog", "Team", "Testimonials", "Events", "FAQ", "Contact"];
const FEATURES = ["WhatsApp button", "Testimonials", "FAQ section", "Pricing table", "Photo gallery", "Newsletter signup", "Google Map link", "Blog preview", "Social links"];

/* The mood tiles. Each is a few colours, one shape and one type sample: the feeling of a style, never a page of a website. */
type Tile = { bg: string; fg: string; accent: string; font: string; weight: number; shape: "circle" | "bars" | "frame" | "blob" | "grid" | "none" | "ring" | "diamond"; sample: string };
const STYLE_TILES: Record<string, Tile> = {
  "Minimal": { bg: "#f7f7f5", fg: "#161616", accent: "#161616", font: "Inter, system-ui, sans-serif", weight: 400, shape: "ring", sample: "Less." },
  "Premium": { bg: "#efe9df", fg: "#2b2620", accent: "#b08d57", font: "Georgia, 'Times New Roman', serif", weight: 400, shape: "frame", sample: "Refined" },
  "Dark cinematic": { bg: "radial-gradient(circle at 70% 35%, #3a1f6e, #0b0a14 60%)", fg: "#f4f1ff", accent: "#8b5cf6", font: "Inter, system-ui, sans-serif", weight: 700, shape: "circle", sample: "Night" },
  "Editorial": { bg: "#f4efe6", fg: "#1a1a1a", accent: "#c2362b", font: "Georgia, 'Times New Roman', serif", weight: 700, shape: "bars", sample: "Issue 04" },
  "Bold creative": { bg: "#ffd23f", fg: "#111", accent: "#ee4266", font: "Impact, 'Arial Black', sans-serif", weight: 900, shape: "blob", sample: "LOUD" },
  "Futuristic": { bg: "linear-gradient(135deg,#06141f,#0f3d5c)", fg: "#d8f3ff", accent: "#22d3ee", font: "'Courier New', ui-monospace, monospace", weight: 600, shape: "diamond", sample: "v2.0" },
  "Friendly and modern": { bg: "#fff4ec", fg: "#2a2a2a", accent: "#ff7a45", font: "'Trebuchet MS', system-ui, sans-serif", weight: 600, shape: "blob", sample: "Hello!" },
  "Brutalist": { bg: "#e8e8e8", fg: "#000", accent: "#000", font: "'Courier New', monospace", weight: 700, shape: "frame", sample: "RAW" },
  "Glassmorphism": { bg: "linear-gradient(135deg,#7c9cff,#c78bff)", fg: "#fff", accent: "#ffffff66", shape: "circle", font: "Inter, system-ui, sans-serif", weight: 600, sample: "Glass" },
  "Retro": { bg: "#f6e3c3", fg: "#5a2d0c", accent: "#d9482b", font: "Georgia, serif", weight: 700, shape: "ring", sample: "Since '82" },
  "Luxury": { bg: "#111", fg: "#e9d7a8", accent: "#c9a24b", font: "Georgia, serif", weight: 400, shape: "frame", sample: "Maison" },
  "Organic": { bg: "#eef3e4", fg: "#2f3d22", accent: "#7a9a4b", font: "Georgia, serif", weight: 400, shape: "blob", sample: "Grown" },
  "Corporate": { bg: "#eef2f7", fg: "#0f2740", accent: "#1f5fbf", font: "Inter, system-ui, sans-serif", weight: 600, shape: "bars", sample: "Trusted" },
};
const COLOR_SWATCH: Record<string, string[]> = {
  "Light and neutral": ["#fafaf8", "#e9e7e2", "#bdb9b0", "#2b2b2b"], "Dark and moody": ["#0b0b10", "#1c1b26", "#4a3f73", "#c9b8ff"], "Soft pastel": ["#ffe3ec", "#e3f0ff", "#e6f7e8", "#fff3d6"],
  "Bold and vibrant": ["#ff3d71", "#ffd23f", "#2de2e6", "#6c2bd9"], "Earthy and natural": ["#e8dcc5", "#a68a64", "#6b705c", "#3f4238"], "Monochrome": ["#ffffff", "#bdbdbd", "#6b6b6b", "#111111"],
  "Black and gold": ["#0b0b0b", "#2a2417", "#c9a24b", "#f1e3b8"], "Navy and white": ["#ffffff", "#dbe5f5", "#2d5aa8", "#0f2244"], "Green and fresh": ["#f2fbf0", "#bfe8b4", "#4caf50", "#1f5130"],
  "Warm sunset": ["#fff1e0", "#ffc27a", "#f2683c", "#7a1f3d"], "Pastel neon": ["#fdf0ff", "#ffb3f0", "#7df9ff", "#a3ff5c"],
};
const LAYOUT_BLOCKS: Record<string, [number, number, number, number][]> = {   // x, y, w, h in a 100 x 64 box: only the arrangement of blocks
  "Centered": [[30, 8, 40, 8], [20, 20, 60, 12], [38, 38, 24, 8]], "Split layout": [[6, 10, 40, 8], [6, 24, 40, 20], [54, 8, 40, 48]], "Asymmetric": [[6, 8, 56, 14], [6, 28, 30, 28], [44, 34, 50, 22]],
  "Grid-based": [[6, 8, 28, 22], [36, 8, 28, 22], [66, 8, 28, 22], [6, 34, 28, 22], [36, 34, 28, 22], [66, 34, 28, 22]], "Bento-style": [[6, 8, 56, 26], [66, 8, 28, 26], [6, 38, 28, 20], [36, 38, 58, 20]],
  "Full-screen hero": [[4, 4, 92, 56], [30, 22, 40, 8], [38, 36, 24, 8]], "Magazine": [[6, 6, 58, 30], [68, 6, 26, 12], [68, 22, 26, 12], [6, 40, 28, 18], [38, 40, 26, 18], [68, 40, 26, 18]],
  "Long scroll story": [[20, 4, 60, 10], [6, 20, 40, 14], [54, 20, 40, 14], [20, 40, 60, 10], [6, 54, 88, 8]],
};
const TYPE_SAMPLES: Record<string, { font: string; weight: number; spacing?: string; style?: string }> = {
  "Modern and clean": { font: "Inter, system-ui, sans-serif", weight: 500 }, "Elegant and refined": { font: "Georgia, 'Times New Roman', serif", weight: 400, style: "italic" },
  "Bold and expressive": { font: "Impact, 'Arial Black', sans-serif", weight: 900, spacing: ".02em" }, "Minimal and simple": { font: "'Helvetica Neue', Arial, sans-serif", weight: 300, spacing: ".08em" },
};
const MOTION_ICON: Record<string, string> = { "Subtle transitions": "fade", "Smooth scroll animations": "rise", "Interactive animations": "hop", "3D and cinematic motion": "spin" };
const VISUAL_ICON: Record<string, React.ReactNode> = { "Real photography": <Camera size={26} />, "3D renders": <Box size={26} />, "Abstract graphics": <Shapes size={26} />, "Illustrations": <PenTool size={26} />, "Product screenshots": <LayoutDashboard size={26} />, "Mixed visuals": <Layers size={26} /> };

type Q = { key: keyof Taste; title: string; help: string; options: string[]; multi: boolean; max?: number };
const QS: Q[] = [
  { key: "kind", title: "What kind of website are you creating?", help: "Pick the closest one. You can type your own at the end.", options: KINDS, multi: false },
  { key: "styles", title: "Which visual style do you like?", help: "Pick up to three. Each tile shows real websites from our library that fit it.", options: [...Object.keys(STYLE_TILES), "Custom"], multi: true, max: 3 },
  { key: "layout", title: "Which layout feels right?", help: "Real websites that use this arrangement.", options: [...Object.keys(LAYOUT_BLOCKS), "Let AI decide"], multi: false },
  { key: "color", title: "Which colour mood do you prefer?", help: "You choose your exact brand colour later.", options: [...Object.keys(COLOR_SWATCH), "Custom colors"], multi: false },
  { key: "type", title: "What typography do you prefer?", help: "The way the letters feel.", options: [...Object.keys(TYPE_SAMPLES), "Let AI decide"], multi: false },
  { key: "motion", title: "How much animation do you like?", help: "Watch each one move.", options: Object.keys(MOTION_ICON), multi: false },
  { key: "visuals", title: "What kind of visuals do you prefer?", help: "Pick any.", options: Object.keys(VISUAL_ICON), multi: true },
  { key: "avoid", title: "What should the AI avoid?", help: "Pick any. These take points off references that do the opposite.", options: ["Excessive gradients", "Too many cards", "Clutter", "Generic layouts", "Excessive animations", "Stock-looking images"], multi: true },
];

type Example = { slug: string; name: string; thumb: string };
const Mood = ({ q, o, ex }: { q: Q; o: string; ex?: Example[] }) => {
  const box: React.CSSProperties = { width: "100%", height: 96, borderRadius: 12, overflow: "hidden", position: "relative", display: "grid", placeItems: "center" };
  // Real pictures first: the library's own listing thumbnails of references that fit this answer. The drawn tile below is only the fallback.
  if (ex?.length && q.key !== "motion") { const n: number = 1;   // one real picture per tile: fast to load and easy to read
    return <div style={{ ...box, height: 110, display: "grid", gridTemplateColumns: n === 1 ? "1fr" : n === 2 ? "1fr 1fr" : "2fr 1fr", gridTemplateRows: n === 3 ? "1fr 1fr" : "1fr", gap: 2, background: "#e6e8ee" }} aria-hidden="true">
      {ex.slice(0, n).map((e, i) => /* eslint-disable-next-line @next/next/no-img-element -- the library's own listing thumbnails, hotlinked */ <img key={e.slug} src={e.thumb} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" title={e.name} style={{ width: "100%", height: "100%", objectFit: "cover", gridRow: n === 3 && i === 0 ? "1 / span 2" : undefined, display: "block" }} />)}
      {q.key === "color" && COLOR_SWATCH[o] && <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 12, display: "flex" }}>{COLOR_SWATCH[o].map((c) => <i key={c} style={{ flex: 1, background: c }} />)}</div>}
    </div>; }
  if (q.key === "styles" && STYLE_TILES[o]) { const t = STYLE_TILES[o];
    return <div style={{ ...box, background: t.bg, color: t.fg }} aria-hidden="true">
      {t.shape === "circle" && <i style={{ position: "absolute", right: 14, top: 10, width: 46, height: 46, borderRadius: "50%", background: t.accent, boxShadow: `0 0 28px ${t.accent}` }} />}
      {t.shape === "ring" && <i style={{ position: "absolute", right: 14, top: 12, width: 40, height: 40, borderRadius: "50%", border: `2px solid ${t.accent}` }} />}
      {t.shape === "frame" && <i style={{ position: "absolute", inset: 10, border: `1px solid ${t.accent}` }} />}
      {t.shape === "bars" && <><i style={{ position: "absolute", left: 12, right: 12, top: 12, height: 3, background: t.accent }} /><i style={{ position: "absolute", left: 12, right: 12, bottom: 12, height: 1, background: t.fg }} /></>}
      {t.shape === "blob" && <i style={{ position: "absolute", left: 10, bottom: -10, width: 64, height: 64, borderRadius: "46% 54% 60% 40%", background: t.accent }} />}
      {t.shape === "diamond" && <i style={{ position: "absolute", right: 16, top: 16, width: 34, height: 34, transform: "rotate(45deg)", border: `2px solid ${t.accent}`, boxShadow: `0 0 18px ${t.accent}` }} />}
      <span style={{ position: "relative", fontFamily: t.font, fontWeight: t.weight, fontSize: 26, letterSpacing: "-.01em" }}>{t.sample}</span></div>; }
  if (q.key === "color" && COLOR_SWATCH[o]) return <div style={{ ...box, display: "flex" }} aria-hidden="true">{COLOR_SWATCH[o].map((c) => <i key={c} style={{ flex: 1, background: c }} />)}</div>;
  if (q.key === "layout" && LAYOUT_BLOCKS[o]) return <div style={{ ...box, background: "#f1f2f6" }} aria-hidden="true"><svg viewBox="0 0 100 64" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">{LAYOUT_BLOCKS[o].map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} rx={2} fill={i === 0 ? "#4f46e5" : "#c7cbe0"} />)}</svg></div>;
  if (q.key === "type" && TYPE_SAMPLES[o]) { const t = TYPE_SAMPLES[o]; return <div style={{ ...box, background: "#f6f6f4", color: "#161616" }} aria-hidden="true"><span style={{ fontFamily: t.font, fontWeight: t.weight, letterSpacing: t.spacing, fontStyle: t.style, fontSize: 30 }}>Aa Bb</span></div>; }
  if (q.key === "motion" && MOTION_ICON[o]) return <div style={{ ...box, background: "#f1f2f6" }} aria-hidden="true"><i className={`tm-dot tm-${MOTION_ICON[o]}`} /></div>;
  if (q.key === "visuals" && VISUAL_ICON[o]) return <div style={{ ...box, background: "#f1f2f6", color: "#4f46e5" }} aria-hidden="true">{VISUAL_ICON[o]}</div>;
  return null;
};

const toneFor = (styles: string[]) => styles.includes("Friendly and modern") ? "Friendly" : styles.includes("Premium") || styles.includes("Editorial") ? "Elegant" : styles.some((s) => ["Bold creative", "Dark cinematic", "Futuristic"].includes(s)) ? "Bold" : styles.includes("Minimal") ? "Minimal" : "Professional";
const SAVE = "elanster-taste-v1";

export default function TasteDiscovery() {
  const router = useRouter(); const { toast, el } = useToast();
  const [phase, setPhase] = useState<"taste" | "business" | "match" | "build">("taste"); const [qi, setQi] = useState(0);
  const [t, setT] = useState<Taste>(NO_TASTE); const [other, setOther] = useState(""); const [b, setB] = useState<Biz>(NO_BIZ);
  const [res, setRes] = useState<Result | null>(null); const [pick, setPick] = useState(""); const [extUrl, setExtUrl] = useState("");
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [reading, setReading] = useState(""); const [more, setMore] = useState(false);
  const loaded = useRef(false);
  const [exs, setExs] = useState<Record<string, Example[]>>({});
  const exKind = t.kind === "Other" ? other.trim() : t.kind;
  // real pictures for the tiles, chosen from the library to suit the kind of site picked in question 1
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the pictures when the kind of site changes
  useEffect(() => { let off = false; api(`/api/v1/admin/ai/taste/examples?kind=${encodeURIComponent(exKind)}`).then((r) => { if (!off) setExs(r.examples ?? {}); }).catch(() => { /* the drawn tiles stay */ }); return () => { off = true; }; }, [exKind]);
  // save and resume on this device
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reading this device's saved answers after the first render (reading earlier would not match the server page)
  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(SAVE) ?? "null"); if (s?.t) { setT(s.t); setB({ ...NO_BIZ, ...s.b }); setOther(s.other ?? ""); setPhase(s.phase === "build" || s.phase === "match" ? "business" : s.phase ?? "taste"); setQi(s.qi ?? 0); } } catch { /* nothing saved */ } loaded.current = true; }, []);
  useEffect(() => { if (!loaded.current) return; try { localStorage.setItem(SAVE, JSON.stringify({ t, b, other, phase, qi })); } catch { /* storage off */ } }, [t, b, other, phase, qi]);

  const kindText = t.kind === "Other" ? other.trim() : t.kind;
  const profile = useMemo(() => ({ ...t, kind: kindText }), [t, kindText]);
  const q = QS[qi]; const chosen = q ? (q.multi ? (t[q.key] as string[]) : [t[q.key] as string].filter(Boolean)) : [];
  const choose = (o: string) => { if (!q) return; setT((x) => { const cur = x[q.key];
    if (q.multi) { const a = cur as string[]; return { ...x, [q.key]: a.includes(o) ? a.filter((y) => y !== o) : q.max && a.length >= q.max ? a : [...a, o] }; }
    return { ...x, [q.key]: cur === o ? "" : o }; }); };
  const setBiz = <K extends keyof Biz>(k: K, v: Biz[K]) => setB((x) => ({ ...x, [k]: v }));
  const tog = (k: "pages" | "features", v: string) => setBiz(k, b[k].includes(v) ? b[k].filter((x) => x !== v) : [...b[k], v]);

  const bizOk = b.name.trim().length >= 2 && b.about.trim().length >= 10 && kindText.length >= 2;
  // One press after the business step: the AI searches the library, takes the best reference it can really open (or the website the person named) and builds. The person is
  // not asked to choose again at the end; the pick and its reasons are shown while the build runs, and "Change the reference" stays available after an error.
  const find = async () => { setErr(""); setBusy("Searching the reference library…");
    try { const r: Result = await api("/api/v1/admin/ai/taste", { method: "POST", body: profile });
      let slug = r.matches[0]?.slug ?? ""; let out = r;
      if (extUrl.trim().length >= 4) { setBusy("Opening the website you like…");
        const l = await api("/api/v1/admin/inspiration/link", { method: "POST", body: { url: extUrl.trim() } });
        out = { ...r, matches: [{ slug: l.slug, name: l.name, creator: null, url: l.url, preview: l.url, categoryLabels: [], description: "The website address you gave.", points: 0, outOf: 0, reasons: ["You named this website as the one you like."], purposeMatch: true }, ...r.matches.filter((m) => m.slug !== l.slug)] }; slug = l.slug; }
      setRes(out); setPick(slug); setBusy("");
      if (!slug) { setPhase("match"); return; }
      await build(slug); }
    catch (e) { setErr((e as Error).message); setBusy(""); } };
  const useUrl = async () => { setErr(""); setBusy("Checking that website…");
    try { const r = await api("/api/v1/admin/inspiration/link", { method: "POST", body: { url: extUrl.trim() } }); setRes((x) => x ? { ...x, matches: [{ slug: r.slug, name: r.name, creator: null, url: r.url, preview: r.url, categoryLabels: [], description: "The website address you gave.", points: 0, outOf: 0, reasons: ["You chose this website yourself."], purposeMatch: true }, ...x.matches.filter((m) => m.slug !== r.slug)] } : x); setPick(r.slug); setExtUrl(""); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(""); } };
  const readSite = async () => { setReading("Reading your website…");
    try { const r = await api("/api/v1/admin/import-site", { method: "POST", body: { url: b.site.trim() } });
      setB((x) => ({ ...x, existing: r.existing ? String(r.existing).slice(0, 40000) : x.existing, color: r.color || x.color, phone: x.phone || r.phone || "", email: x.email || r.email || "", address: x.address || r.address || "" }));
      setReading(`Read ${r.pages?.length ?? 0} page(s) of ${r.host}. Check the fields and change anything.`); } catch (e) { setReading((e as Error).message); } };

  const brief = () => {
    const taste = [t.styles.length ? `styles: ${t.styles.join(", ")}` : "", t.layout && `layout: ${t.layout}`, t.color && `colour mood: ${t.color}`, t.type && `typography: ${t.type}`, t.motion && `animation: ${t.motion}`, t.visuals.length ? `visuals: ${t.visuals.join(", ")}` : "", t.avoid.length ? `avoid: ${t.avoid.join(", ")}` : ""].filter(Boolean).join("; ");
    return { name: b.name.trim(), kind: kindText, about: b.about.trim(), audience: b.audience, goals: [], tone: toneFor(t.styles), color: b.color, mode: /dark/i.test(t.color) || t.styles.includes("Dark cinematic") ? "Dark" : /light/i.test(t.color) ? "Light" : "Auto",
      inspiration: "", pages: b.pages.length ? b.pages : ["Home"], services: b.services, features: b.features, phone: b.phone, email: b.email, address: b.address, whatsapp: b.whatsapp, social: b.social, language: b.language || "English",
      notes: [b.notes.trim(), taste && `The customer's design taste: ${taste}.`].filter(Boolean).join("\n").slice(0, 1200), fidelity: "close", imageStyle: t.visuals.includes("Real photography") ? "photos" : t.visuals.includes("Illustrations") ? "illustrations" : "reference" };
  };
  const build = async (slug: string) => { if (!slug) return; setPick(slug); setErr(""); setPhase("build"); setBusy("Starting…");
    try {
      // every template build is the clean flow (15 Dec): same layout and animations, the client's words, colours and photos; templates are bought, so their shapes stay
      const d = await api(`/api/v1/admin/inspiration/${slug}/flow`, { method: "POST", body: { name: b.name.trim(), brief: brief(), licensed: true } });
      // 16 Dec (Ledgerly): one check that the busy backend answered with a timeout or error page ended the wait with "Something went wrong", while
      // the build went on and saved the draft. A failed check is tried again; only a real build error, a lost build (404) or ten failures in a row stop
      for (let waited = 0, miss = 0; ; waited += 3) { await new Promise((r) => setTimeout(r, 3000));
        let j: { state?: string; step?: string; error?: string; draftId?: string };
        try { j = await api(`/api/v1/admin/inspiration/${slug}/flow?job=${d.job}`); miss = 0; }
        catch (e) { const st = (e as { status?: number }).status; if (st === 404 || st === 401 || ++miss >= 10) throw new Error(st === 404 ? `${(e as Error).message} Check Drafts: it may have saved.` : (e as Error).message); setBusy("Building… (waiting for the server)"); continue; }
        setBusy(j.step || "Building…");
        if (j.state === "error" || j.state === "failed") throw new Error(j.error || "The build failed.");
        if (j.state === "done" && j.draftId) { try { localStorage.removeItem(SAVE); } catch { /* ok */ } toast("Draft created"); router.push(`/drafts/${j.draftId}`); return; }
        if (waited > 3 * 3600) throw new Error("This is taking much longer than expected. Check the Drafts list in a few minutes."); }
    } catch (e) { setErr((e as Error).message); setBusy(""); setPhase("match"); } };

  const steps = ["Your taste", "Your business", "AI picks a reference and builds"]; const si = Math.min(2, ["taste", "business", "match", "build"].indexOf(phase));
  const head = <div style={{ marginBottom: 18 }}><h1 style={{ fontSize: "clamp(1.7rem,3.6vw,2.6rem)", margin: "0 0 6px" }}><Sparkles size={26} style={{ verticalAlign: "-4px" }} /> Create a website that feels like you</h1>
    <p className="mut" style={{ maxWidth: 680, margin: 0 }}>Tell us what you like. We search real websites in our library, pick the closest one and build yours in that design, with your own words.</p>
    <div style={{ display: "flex", gap: 6, margin: "16px 0 0", maxWidth: 680 }} aria-label={`Step ${si + 1} of 3`}>{steps.map((s, i) => <div key={s} style={{ flex: 1 }}><div style={{ height: 6, borderRadius: 4, background: i <= si ? "var(--accent, #4f46e5)" : "#e5e7eb", transition: "background .3s" }} /><small className={i === si ? "" : "mut"} style={{ fontWeight: i === si ? 700 : 400 }}>{s}</small></div>)}</div></div>;
  const status = busy ? <div className="card" role="status" style={{ marginBottom: 14, maxWidth: 760 }}><b>{busy}</b>{phase === "build" && <p className="mut" style={{ margin: "6px 0 0" }}>The AI is designing your website. This takes a few minutes. Please keep this page open.</p>}<div className="skel" aria-busy="true" style={{ marginTop: 10 }}><div /><div /></div></div> : null;
  const css = <style>{`
    .tm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:12px}
    .tm-opt{border:2px solid #e5e7eb;background:#fff;border-radius:16px;padding:8px;text-align:left;cursor:pointer;display:grid;gap:8px;transition:transform .18s,border-color .18s,box-shadow .18s}
    .tm-opt:hover{transform:translateY(-2px);box-shadow:0 8px 22px #0001}.tm-opt[aria-pressed=true]{border-color:var(--accent,#4f46e5);box-shadow:0 0 0 3px #4f46e533}
    .tm-opt b{font-size:14px;padding:0 4px 4px;display:flex;justify-content:space-between;align-items:center}
    .tm-dot{width:30px;height:30px;border-radius:50%;background:var(--accent,#4f46e5);display:block}
    .tm-fade{animation:tmfade 1.6s ease-in-out infinite}.tm-rise{animation:tmrise 1.6s ease-in-out infinite;border-radius:8px}.tm-hop{animation:tmhop 1s ease-in-out infinite}.tm-spin{animation:tmspin 2.4s linear infinite;border-radius:6px;transform-style:preserve-3d}
    @keyframes tmfade{0%,100%{opacity:.15}50%{opacity:1}}@keyframes tmrise{0%{transform:translateY(22px);opacity:0}60%,100%{transform:none;opacity:1}}@keyframes tmhop{0%,100%{transform:translateY(8px) scale(1.1,.9)}50%{transform:translateY(-14px)}}@keyframes tmspin{to{transform:perspective(200px) rotateY(360deg) rotateX(20deg)}}
    @media (prefers-reduced-motion:reduce){.tm-dot{animation:none!important}}
    .tm-panel{animation:tmin .25s ease both}@keyframes tmin{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  `}</style>;

  if (phase === "taste" && q) return (<>{css}{head}{status}
    <div className="card tm-panel" key={qi} style={{ maxWidth: 900 }}>
      <small className="mut">Question {qi + 1} of {QS.length}</small>
      <h2 style={{ margin: "4px 0 4px" }}>{q.title}</h2><p className="mut" style={{ marginTop: 0 }}>{q.help}{q.multi && q.max ? ` (up to ${q.max})` : q.multi ? " (pick any)" : ""}</p>
      <div className="tm-grid" role={q.multi ? "group" : "radiogroup"} aria-label={q.title}>{q.options.map((o) => { const on = chosen.includes(o);
        return <button type="button" key={o} className="tm-opt" aria-pressed={on} onClick={() => choose(o)}><Mood q={q} o={o} ex={exs[o]} /><b>{o}{on && <Check size={16} color="var(--accent,#4f46e5)" />}</b></button>; })}</div>
      {q.key === "kind" && t.kind === "Other" && <div className="field" style={{ marginTop: 12 }}><label htmlFor="t-o">Tell us the kind of website *</label><input id="t-o" type="text" value={other} onChange={(e) => setOther(e.target.value)} placeholder="Dance school, law firm, bakery…" maxLength={80} /></div>}
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
        <button className="btn" disabled={qi === 0} onClick={() => setQi(qi - 1)}><ArrowLeft size={15} /> Back</button>
        <span style={{ display: "flex", gap: 8 }}>
          {qi > 0 && <button className="btn" onClick={() => { setT((x) => ({ ...x, [q.key]: q.multi ? [] : "" })); if (qi < QS.length - 1) setQi(qi + 1); else setPhase("business"); }}>Skip</button>}
          <button className="btn dark" disabled={q.key === "kind" && (!t.kind || (t.kind === "Other" && other.trim().length < 2))} onClick={() => qi < QS.length - 1 ? setQi(qi + 1) : setPhase("business")}>{qi < QS.length - 1 ? "Continue" : "Next: your business"} <ArrowRight size={15} /></button></span></div>
    </div>{el}</>);

  if (phase === "business") return (<>{css}{head}{status}
    <div className="card tm-panel" style={{ maxWidth: 760 }}>
      <h2 style={{ marginTop: 0 }}>Tell us about your business</h2><p className="mut" style={{ marginTop: 0 }}>The more real detail you give, the less the website reads like AI. Your own words are used exactly; nothing is made up as a fact.</p>
      <div className="field"><label htmlFor="b-n">Business name *</label><input id="b-n" type="text" value={b.name} onChange={(e) => setBiz("name", e.target.value)} maxLength={80} placeholder="Ironworks Gym" /></div>
      <div className="field"><label htmlFor="b-a">What you do, in 2 or 3 sentences *</label><textarea id="b-a" rows={3} value={b.about} onChange={(e) => setBiz("about", e.target.value)} maxLength={1200} placeholder="What you do, where you are, and what makes you different." /></div>
      <div className="field"><label htmlFor="b-au">Who is the website for? <span className="mut">(your typical visitor)</span></label><input id="b-au" type="text" value={b.audience} onChange={(e) => setBiz("audience", e.target.value)} maxLength={300} /></div>
      <div className="field"><label htmlFor="b-s">Services, products or classes <span className="mut">(one per line, with prices or times if you have them)</span></label><textarea id="b-s" rows={4} value={b.services} onChange={(e) => setBiz("services", e.target.value)} maxLength={1500} /></div>
      <div className="field"><label>Pages</label><div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{PAGES.map((p) => <button type="button" key={p} className={"btn sm" + (b.pages.includes(p) ? " dark" : "")} aria-pressed={b.pages.includes(p)} onClick={() => tog("pages", p)}>{p}</button>)}</div></div>
      <div className="field"><label>Extra features</label><div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{FEATURES.map((p) => <button type="button" key={p} className={"btn sm" + (b.features.includes(p) ? " dark" : "")} aria-pressed={b.features.includes(p)} onClick={() => tog("features", p)}>{p}</button>)}</div></div>
      <div className="field"><label htmlFor="b-site">Your current website <span className="mut">(optional: we read its words, contacts, logo and colour to fill this form)</span></label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><input id="b-site" type="url" inputMode="url" value={b.site} onChange={(e) => setBiz("site", e.target.value)} placeholder="https://yourbusiness.com" style={{ flex: "1 1 260px" }} /><button type="button" className="btn dark sm" disabled={!!reading && reading.startsWith("Reading") || b.site.trim().length < 4} onClick={readSite}>Read my website</button></div>
        {reading && <small role="status" className="mut" style={{ display: "block", marginTop: 6 }}>{reading}</small>}</div>
      <div className="field"><label htmlFor="b-e">Anything else you have <span className="mut">(paste text: prices, plans, FAQs, stories; up to 40,000 characters)</span></label><textarea id="b-e" rows={5} value={b.existing} onChange={(e) => setBiz("existing", e.target.value.slice(0, 40000))} /></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div className="field"><label htmlFor="b-c">Main brand colour</label><ColorField id="b-c" label="Main brand colour" value={b.color} onChange={(h) => setBiz("color", h)} /></div>
        <div className="field"><label htmlFor="b-c2">Second colour <span className="mut">(optional)</span></label><ColorField id="b-c2" label="Second colour" value={b.color2 || "#111111"} onChange={(h) => setBiz("color2", h)} /></div></div>
      <button type="button" className="btn sm" onClick={() => setMore(!more)} aria-expanded={more}>{more ? "Hide contact details" : "Add contact details"}</button>
      {more && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
        <div className="field"><label htmlFor="b-p">Phone</label><input id="b-p" type="text" value={b.phone} onChange={(e) => setBiz("phone", e.target.value)} maxLength={60} /></div>
        <div className="field"><label htmlFor="b-em">Email</label><input id="b-em" type="text" value={b.email} onChange={(e) => setBiz("email", e.target.value)} maxLength={120} /></div>
        <div className="field"><label htmlFor="b-w">WhatsApp</label><input id="b-w" type="text" value={b.whatsapp} onChange={(e) => setBiz("whatsapp", e.target.value)} maxLength={40} /></div>
        <div className="field"><label htmlFor="b-l">Website language</label><input id="b-l" type="text" value={b.language} onChange={(e) => setBiz("language", e.target.value)} maxLength={30} /></div>
        <div className="field" style={{ gridColumn: "1 / -1" }}><label htmlFor="b-ad">Address</label><input id="b-ad" type="text" value={b.address} onChange={(e) => setBiz("address", e.target.value)} maxLength={200} /></div>
        <div className="field" style={{ gridColumn: "1 / -1" }}><label htmlFor="b-so">Social links</label><input id="b-so" type="text" value={b.social} onChange={(e) => setBiz("social", e.target.value)} maxLength={300} /></div></div>}
      <div className="field" style={{ marginTop: 12 }}><label htmlFor="b-like">A website you like <span className="mut">(optional: the AI builds in its design; leave empty and the AI picks the closest reference from your answers)</span></label><input id="b-like" type="url" inputMode="url" value={extUrl} onChange={(e) => setExtUrl(e.target.value)} placeholder="https://example.framer.website/" /></div>
      {err && <p className="err-text" role="alert">{err}</p>}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16 }}><button className="btn" onClick={() => { setPhase("taste"); setQi(QS.length - 1); }}><ArrowLeft size={15} /> Back to your taste</button>
        <button className="btn dark" disabled={!bizOk || !!busy} onClick={find}><Wand2 size={15} /> Build my website</button></div>
    </div>{el}</>);

  if ((phase === "match" || phase === "build") && res) { const chosenM = res.matches.find((m) => m.slug === pick);
    return (<>{css}{head}{status}
    {phase === "build" && chosenM && <div className="card tm-panel" style={{ maxWidth: 760, marginBottom: 14 }}><h2 style={{ marginTop: 0 }}>Building your website in the style you chose</h2><p style={{ marginTop: 0 }}>Your own website is being made in that look, with your words, your colour and your photos.</p>{chosenM.tags?.length ? <p className="mut" style={{ margin: "0 0 8px" }}>The style: {chosenM.tags.join(" · ")}</p> : null}</div>}
    <div className="tm-panel" style={{ maxWidth: 900, display: phase === "build" ? "none" : undefined }}>
      <div className="card" style={{ marginBottom: 14 }}>
        <h2 style={{ marginTop: 0 }}>{err ? "The build stopped: choose another reference or try again" : res.noGoodMatch ? "No close match in our library" : `We picked ${res.matches[0]?.name} for you`}</h2>
        <p style={{ marginTop: 0 }}>{res.message}</p>
        <small className="mut">Matched on {res.basis}. You can change the pick below.</small></div>
      <div style={{ display: "grid", gap: 12 }}>{res.matches.map((m, i) => { const on = m.slug === pick;
        return <div key={m.slug} className="card" style={{ margin: 0, border: on ? "2px solid var(--accent,#4f46e5)" : undefined, display: "grid", gap: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <b style={{ fontSize: 17 }}>{i === 0 && !res.noGoodMatch ? "★ " : ""}{m.name}{m.creator ? <span className="mut" style={{ fontWeight: 400 }}> · {m.creator}</span> : null}</b>
            <span className="mut">{m.outOf ? `${m.points} of ${m.outOf} points` : "chosen by you"}{m.categoryLabels.length ? ` · ${m.categoryLabels.join(", ")}` : ""}</span></div>
          {m.tags?.length ? <small className="mut">Its design: {m.tags.join(" · ")}</small> : null}
          <ul style={{ margin: "2px 0 4px 18px", padding: 0 }}>{m.reasons.length ? m.reasons.map((r) => <li key={r}>{r}</li>) : <li className="mut">No question matched this reference&apos;s listing text.</li>}</ul>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {m.preview && <a className="btn sm" href={m.preview} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> Look at it</a>}
            <button type="button" className={"btn sm" + (on ? " dark" : "")} aria-pressed={on} onClick={() => setPick(m.slug)}>{on ? "Chosen" : "Choose this one"}</button></div></div>; })}</div>
      <details style={{ margin: "14px 0" }}><summary>How the points are counted</summary><ul style={{ marginTop: 8 }}>{res.rules.map((r) => <li key={r}>{r}</li>)}</ul></details>
      <div className="field"><label htmlFor="m-u">Have your own website in mind? <span className="mut">(optional: paste its address and we use it as the reference)</span></label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><input id="m-u" type="url" inputMode="url" value={extUrl} onChange={(e) => setExtUrl(e.target.value)} placeholder="https://example.framer.website/" style={{ flex: "1 1 260px" }} /><button type="button" className="btn sm" disabled={extUrl.trim().length < 4 || !!busy} onClick={useUrl}>Use this website</button></div></div>
      {err && <p className="err-text" role="alert">{err}</p>}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16, flexWrap: "wrap", gap: 8 }}><button className="btn" onClick={() => setPhase("taste")}><ArrowLeft size={15} /> Change my taste</button>
        <span style={{ display: "flex", gap: 8 }}><Link className="btn" href="/ai/classic">Use the classic form</Link>
          <button className="btn dark" disabled={!pick || !!busy} onClick={() => build(pick)}><Wand2 size={15} /> Build my website like {chosenM?.name ?? "it"}</button></span></div>
    </div>{el}</>); }

  // the match is searched again after a reload (the result is not saved, only the answers)
  return (<>{css}{head}{status}<div className="card" style={{ maxWidth: 760 }}><p>Your answers are saved. Press the button to continue.</p><button className="btn dark" disabled={!bizOk || !!busy} onClick={find}>Choose the reference</button> <button className="btn" onClick={() => setPhase("taste")}>Back to the questions</button></div>{el}</>);
}
