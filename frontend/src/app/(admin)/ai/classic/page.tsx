"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Download, Sparkles, Wand2 } from "lucide-react";
import { api, useToast } from "@/components/ui";
import { ColorField } from "@/components/ColorField";

type Brief = { name: string; kind: string; about: string; audience: string; goals: string[]; tone: string; color: string; mode: string; inspiration: string; pages: string[];
  services: string; features: string[]; phone: string; email: string; address: string; whatsapp: string; social: string; language: string; notes: string };
const EMPTY: Brief = { name: "", kind: "", about: "", audience: "", goals: [], tone: "Professional", color: "#2563eb", mode: "Light", inspiration: "", pages: ["Home", "About", "Services", "Contact"],
  services: "", features: [], phone: "", email: "", address: "", whatsapp: "", social: "", language: "English", notes: "" };
const KINDS = ["Church", "IT company", "Restaurant", "School", "Clinic", "Real estate", "NGO", "Gym", "Salon", "Law firm", "Photography", "Travel agency", "Online shop", "Startup", "Coaching", "Hotel"];
const GOALS = ["Get enquiries and calls", "Sell products online", "Book appointments", "Share information", "Build trust and brand", "Collect donations", "Welcome new visitors", "Recruit people"];
const TONES = ["Professional", "Friendly", "Elegant", "Bold", "Playful", "Minimal"];
const PAGES = ["Home", "About", "Services", "Pricing", "Gallery", "Blog", "Team", "Testimonials", "Events", "FAQ", "Contact"];
const FEATURES = ["WhatsApp button", "Testimonials", "FAQ section", "Pricing table", "Photo gallery", "Newsletter signup", "Google Map link", "Blog preview", "Social links"];
// a design kit = a public GitHub design skill the build is held to (the list comes from the backend: designkits.ts)
type Kit = { id: string; name: string; by: string; group: string; about: string; licence: string; repo: string; chars: number; on: boolean };
const STEPS = ["Your business", "Your visitors", "Look and feel", "Pages and content", "Contact details"];

const dl = (name: string, text: string, type: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };

const Chips = ({ all, on, set, multi = true }: { all: string[]; on: string[]; set: (v: string[]) => void; multi?: boolean }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{all.map((c) => { const sel = on.includes(c);
    return <button type="button" key={c} className={"btn sm" + (sel ? " dark" : "")} aria-pressed={sel} onClick={() => set(multi ? (sel ? on.filter((x) => x !== c) : [...on, c]) : [c])}>{c}</button>; })}</div>);

/** AI Create: the client answers questions, the CMS writes design.json + PROMPT.md from the answers, the AI builds the website, and it can be changed by describing what to change. */
export default function AiCreate() {
  const router = useRouter(); const { toast, el } = useToast();
  const [b, setB] = useState<Brief>(EMPTY); const [step, setStep] = useState(0); const [stage, setStage] = useState<"ask" | "review">("ask");
  // the design object is read freely below (palette, typography...): its shape is the backend's design.json
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [out, setOut] = useState<{ design: any; promptMd: string; aiReady: boolean } | null>(null); const [tab, setTab] = useState<"md" | "json">("md");
  const [busy, setBusy] = useState(""); const [err, setErr] = useState("");
  const [kits, setKits] = useState<Kit[]>([]); const [kitOn, setKitOn] = useState<string[]>([]); const [kitMax, setKitMax] = useState(6); const [kitExtra, setKitExtra] = useState("");
  useEffect(() => { let live = true;
    api("/api/v1/admin/ai/kits").then((r) => { if (!live) return; setKits(r.kits); setKitMax(r.max); setKitOn(r.kits.filter((k: Kit) => k.on).map((k: Kit) => k.id)); }).catch(() => { /* no kits listed: the build simply runs without them */ });
    return () => { live = false; }; }, []);
  // the size of what the chosen kits add to the build (one skill is cut at 20,000 characters; about 4 characters per token)
  const kitTokens = Math.round(Math.min(kits.filter((k) => kitOn.includes(k.id)).reduce((n, k) => n + Math.min(k.chars, 20000), 0), 120_000) / 4);
  const set = <K extends keyof Brief>(k: K, v: Brief[K]) => setB((x) => ({ ...x, [k]: v }));
  const valid = [b.name.trim().length >= 2 && b.kind.trim().length >= 2 && b.about.trim().length >= 10, true, true, b.pages.length > 0, true][step];

  const review = async () => { setErr(""); setBusy("Preparing your design brief…");
    try { setOut(await api("/api/v1/admin/ai/brief", { method: "POST", body: b })); setStage("review"); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); } };
  const build = async () => { setErr(""); setBusy("The AI is designing your website. This takes 1 to 3 minutes…");
    try { const g = await api("/api/v1/admin/ai/generate", { method: "POST", body: { brief: b, kits: kitOn, skills: kitExtra } });
      // the fix pass, as its own step: the checks find what is off and the AI fixes it; a failed pass keeps the site as it was built
      let files: { path: string; content: string; b64?: boolean }[] = g.files; const notes: string[] = Array.isArray(g.notes) ? g.notes.filter((n: unknown) => typeof n === "string") : [];
      setBusy("Checking the site and fixing what is off. This takes about a minute…");
      try { const fx = await api("/api/v1/admin/ai/fix", { method: "POST", body: { brief: b, kits: kitOn, files: files.filter((f) => !f.b64) } });
        files = files.map((f) => fx.files.find((x: { path: string }) => x.path === f.path) ?? f); notes.push(...(fx.notes ?? []));
      } catch (e) { notes.push(`The fix pass could not run (${(e as Error).message}); the site is saved as it was built.`); }
      const d = await api("/api/v1/admin/drafts", { method: "POST", body: { kind: "ai", name: b.name, brief: b, files, notes: notes.slice(0, 20).map((n: string) => n.slice(0, 600)) } });
      toast("Draft created"); router.push(`/drafts/${d.id}`); } catch (e) { setErr((e as Error).message); setBusy(""); } };

  const head = <div className="head"><div><h1><Sparkles size={22} style={{ verticalAlign: "-3px" }} /> Create with AI</h1><p>Answer a few questions. The CMS writes a design brief and the AI builds a draft you can change. GitHub comes only at the end.</p></div></div>;
  const status = busy ? <div className="card" role="status" style={{ marginBottom: 14 }}><b>{busy}</b><div className="skel" aria-busy="true" style={{ marginTop: 10 }}><div /><div /></div></div> : null;

  if (stage === "ask") return (<>{head}{status}
    <div className="card" style={{ maxWidth: 760 }}>
      <div style={{ display: "flex", gap: 6, marginBottom: 16 }} aria-label={`Step ${step + 1} of ${STEPS.length}`}>{STEPS.map((s, i) => <div key={s} title={s} style={{ flex: 1, height: 6, borderRadius: 4, background: i <= step ? "var(--accent, #4f46e5)" : "#e5e7eb" }} />)}</div>
      <h2>{step + 1}. {STEPS[step]}</h2>
      {step === 0 && <>
        <div className="field"><label htmlFor="a-n">Business or organisation name *</label><input id="a-n" type="text" value={b.name} onChange={(e) => set("name", e.target.value)} placeholder="Hope Fellowship" /></div>
        <div className="field"><label htmlFor="a-k">What kind of website is this? *</label><input id="a-k" type="text" value={b.kind} onChange={(e) => set("kind", e.target.value)} placeholder="Church, restaurant, IT company…" style={{ marginBottom: 8 }} />
          <Chips all={KINDS} on={[b.kind]} set={(v) => set("kind", v[0])} multi={false} /></div>
        <div className="field"><label htmlFor="a-a">Describe it in 2 or 3 sentences *</label><textarea id="a-a" rows={4} value={b.about} onChange={(e) => set("about", e.target.value)} placeholder="What you do, where you are, and what makes you special." /></div></>}
      {step === 1 && <>
        <div className="field"><label htmlFor="a-au">Who will visit the website?</label><input id="a-au" type="text" value={b.audience} onChange={(e) => set("audience", e.target.value)} placeholder="Families, small business owners, students…" /></div>
        <div className="field"><label>What should the website achieve? <span className="mut">(pick any)</span></label><Chips all={GOALS} on={b.goals} set={(v) => set("goals", v)} /></div></>}
      {step === 2 && <>
        <div className="field"><label>Tone</label><Chips all={TONES} on={[b.tone]} set={(v) => set("tone", v[0])} multi={false} /></div>
        <div className="field"><label htmlFor="a-c">Main colour</label><ColorField id="a-c" label="Main colour" value={b.color} onChange={(h) => set("color", h)} /></div>
        <div className="field"><label>Light or dark?</label><Chips all={["Light", "Dark", "Auto"]} on={[b.mode]} set={(v) => set("mode", v[0])} multi={false} /></div>
        <div className="field"><label htmlFor="a-i">Websites or styles you like <span className="mut">(optional)</span></label><input id="a-i" type="text" value={b.inspiration} onChange={(e) => set("inspiration", e.target.value)} placeholder="Clean like Stripe, warm like Airbnb…" /><small>Used only as a style hint. The AI never copies another website.</small></div>
        {kits.length > 0 && <div className="field"><label>Design kits <span className="mut">(written rules from GitHub that keep the site from looking AI-made)</span></label>
          <div style={{ display: "grid", gap: 8 }}>{kits.map((k) => { const sel = kitOn.includes(k.id); const full = !sel && kitOn.length >= kitMax;
            return <label key={k.id} className="card" style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 12px", margin: 0, cursor: full ? "not-allowed" : "pointer", opacity: full ? 0.55 : 1, border: sel ? "2px solid var(--accent, #4f46e5)" : undefined }}>
              <input type="checkbox" checked={sel} disabled={full} onChange={() => setKitOn(sel ? kitOn.filter((x) => x !== k.id) : [...kitOn, k.id])} style={{ marginTop: 3 }} />
              <span><b>{k.name}</b> <span className="mut">· {k.by} · {k.group} · {k.licence}</span><br /><small>{k.about}</small></span></label>; })}</div>
          <div style={{ display: "flex", gap: 6, margin: "8px 0 4px" }}><button type="button" className="btn sm" onClick={() => setKitOn(kits.slice(0, kitMax).map((k) => k.id))}>Use all kits</button><button type="button" className="btn sm" onClick={() => setKitOn(kits.filter((k) => k.on).map((k) => k.id))}>Defaults</button></div>
          <small>{kitOn.length} of {kitMax} selected · adds about {kitTokens.toLocaleString()} tokens to the build (with many kits each one is shortened a little so all fit). Each kit is fixed to one reviewed version on GitHub.</small>
          <input id="a-kx" type="text" aria-label="Extra GitHub link" value={kitExtra} onChange={(e) => setKitExtra(e.target.value)} placeholder="Extra GitHub link to a SKILL.md or a skills folder (optional)" style={{ marginTop: 8 }} /></div>}</>}
      {step === 3 && <>
        <div className="field"><label>Pages *</label><Chips all={PAGES} on={b.pages} set={(v) => set("pages", v)} /></div>
        <div className="field"><label htmlFor="a-s">Services, products or ministries <span className="mut">(one per line)</span></label><textarea id="a-s" rows={4} value={b.services} onChange={(e) => set("services", e.target.value)} /></div>
        <div className="field"><label>Extra features</label><Chips all={FEATURES} on={b.features} set={(v) => set("features", v)} /></div></>}
      {step === 4 && <>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div className="field"><label htmlFor="a-p">Phone</label><input id="a-p" type="text" value={b.phone} onChange={(e) => set("phone", e.target.value)} /></div>
          <div className="field"><label htmlFor="a-e">Email</label><input id="a-e" type="text" value={b.email} onChange={(e) => set("email", e.target.value)} /></div>
          <div className="field"><label htmlFor="a-w">WhatsApp number</label><input id="a-w" type="text" value={b.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} /></div>
          <div className="field"><label htmlFor="a-l">Website language</label><input id="a-l" type="text" value={b.language} onChange={(e) => set("language", e.target.value)} /></div></div>
        <div className="field"><label htmlFor="a-ad">Address</label><input id="a-ad" type="text" value={b.address} onChange={(e) => set("address", e.target.value)} /></div>
        <div className="field"><label htmlFor="a-so">Social links</label><input id="a-so" type="text" value={b.social} onChange={(e) => set("social", e.target.value)} placeholder="Instagram, Facebook, YouTube addresses" /></div>
        <div className="field"><label htmlFor="a-no">Anything else the AI should know?</label><textarea id="a-no" rows={3} value={b.notes} onChange={(e) => set("notes", e.target.value)} /></div></>}
      {err && <p className="err-text" role="alert">{err}</p>}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14 }}>
        <button className="btn" disabled={step === 0 || !!busy} onClick={() => setStep(step - 1)}><ArrowLeft size={15} /> Back</button>
        {step < STEPS.length - 1 ? <button className="btn dark" disabled={!valid} onClick={() => setStep(step + 1)}>Next <ArrowRight size={15} /></button>
          : <button className="btn dark" disabled={!!busy || !valid} onClick={review}>Review my brief <ArrowRight size={15} /></button>}</div>
    </div>{el}</>);

  if (stage === "review" && out) return (<>{head}{status}
    <div className="card" style={{ maxWidth: 900 }}>
      <h2>Your design brief</h2>
      <p className="mut">From your answers the CMS wrote a design file and a prompt. The AI builds a draft from them. You can play with it, and publish later. Download both files to keep or reuse.</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "10px 0" }}>{Object.entries(out.design.palette).slice(0, 7).map(([k, v]) => <span key={k} title={k} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}><i style={{ width: 18, height: 18, borderRadius: 5, background: v as string, border: "1px solid #0002", display: "inline-block" }} />{k}</span>)}</div>
      <div style={{ display: "flex", gap: 8, margin: "12px 0" }}>
        <button className={"btn sm" + (tab === "md" ? " dark" : "")} onClick={() => setTab("md")}>PROMPT.md</button><button className={"btn sm" + (tab === "json" ? " dark" : "")} onClick={() => setTab("json")}>design.json</button>
        <span style={{ flex: 1 }} /><button className="btn sm" onClick={() => tab === "md" ? dl("PROMPT.md", out.promptMd, "text/markdown") : dl("design.json", JSON.stringify(out.design, null, 2), "application/json")}><Download size={14} /> Download</button></div>
      <pre style={{ maxHeight: 360, overflow: "auto", background: "#0f172a", color: "#e2e8f0", padding: 16, borderRadius: 12, fontSize: 12.5, whiteSpace: "pre-wrap" }}>{tab === "md" ? out.promptMd : JSON.stringify(out.design, null, 2)}</pre>
      {!out.aiReady && <p className="err-text">The AI is not connected yet. Add ANTHROPIC_API_KEY to the backend settings, then come back. You can still download the files above.</p>}
      {kitOn.length > 0 && <p className="mut">Design kits that will guide the AI: {kits.filter((k) => kitOn.includes(k.id)).map((k) => k.name).join(", ")}{kitExtra.trim() ? " + your extra link" : ""}. They are read from GitHub when you click Build.</p>}
      {err && <p className="err-text" role="alert">{err}</p>}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14 }}><button className="btn" onClick={() => setStage("ask")}><ArrowLeft size={15} /> Edit answers</button>
        <button className="btn dark" disabled={!!busy || !out.aiReady} onClick={build}><Wand2 size={15} /> Build my website with AI</button></div>
    </div>{el}</>);
  return null;
}
