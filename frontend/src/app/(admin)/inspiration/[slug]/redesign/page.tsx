"use client";
import { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CircleAlert, CircleHelp, Loader2, MessageCircleQuestion, Sparkles } from "lucide-react";
import { BuildProgress, type Progress } from "@/components/BuildProgress";

/** A browser notification when a long build ends (only if the person allowed them; asked when the build starts). */
const notify = (title: string, body: string) => { try { if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(title, { body }); } catch { /* not available here */ } };
const askNotify = () => { try { if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission(); } catch { /* fine without */ } };
import { api, useToast } from "@/components/ui";
import type { Ref } from "@/lib/gallery";
import { PromoArt } from "@/components/Illustrations";
import "../../../templates/market.css";

type Asset = { name: string; type: string; b64: string };
// in the order a site's menu reads: whatever order they are clicked in, the pages keep this order (Home first, Contact last)
const PAGES = ["Home", "About", "Menu", "Features", "Services", "Integrations", "Security", "Pricing", "Gallery", "Events", "Blog", "Team", "Testimonials", "FAQ", "Contact"];
/** The page choices follow the kind of business: a café can add a Menu, a software product Features, Integrations and Security; neither is offered a page that makes no sense for it. */
function pagesFor(purpose: string): string[] {
  const p = purpose.toLowerCase();
  const food = /caf[eé]|coffee|bakery|bake|restaurant|bistro|bar|pub|food|kitchen|pizza|grill|tea/.test(p);
  const soft = /saas|software|app|platform|startup|tool|ai|tech|it company|digital/.test(p);
  return PAGES.filter((x) => (x !== "Menu" || food) && (!/^(Features|Integrations|Security)$/.test(x) || soft) && (x !== "Services" || !soft) && (x !== "Events" || !soft));
}
/** Good starting choices for the kind of business, so most owners just press Build: a bakery gets a Menu and photos, a church its Events,
    software its Features and Pricing. Used only while the owner has not changed these choices themselves. */
function startFor(purpose: string): { pages: string[]; tone: string; features: string[] } {
  const p = purpose.toLowerCase(); const local = ["Google Map link"];
  if (/caf[eé]|coffee|bakery|bake|cake|restaurant|bistro|\bbar\b|pub|food|kitchen|pizza|grill|\btea\b/.test(p)) return { pages: ["Home", "About", "Menu", "Gallery", "Contact"], tone: "Friendly", features: [...local, "Testimonials"] };
  if (/church|ministr|faith|temple|mosque/.test(p)) return { pages: ["Home", "About", "Events", "Contact"], tone: "Friendly", features: local };
  if (/saas|software|\bapp\b|platform|startup|\bai\b|tech|it company|digital/.test(p)) return { pages: ["Home", "Features", "Pricing", "FAQ", "Contact"], tone: "Professional", features: ["Testimonials", "FAQ section"] };
  if (/salon|beauty|spa\b|gym|fitness|yoga|clinic|dent|physio/.test(p)) return { pages: ["Home", "About", "Services", "Pricing", "Contact"], tone: "Friendly", features: [...local, "Testimonials"] };
  if (/photo|art|design|studio|portfolio/.test(p)) return { pages: ["Home", "About", "Gallery", "Contact"], tone: "Elegant", features: [] };
  return { pages: ["Home", "About", "Services", "Contact"], tone: "Professional", features: [] };
}
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
/** A new business type also moves the pages, tone and features to its starting choices, unless the owner already changed them. */
function withPurpose<T extends { purpose: string; pages: string[]; tone: string; features: string[] }>(x: T, purpose: string): T {
  const was = startFor(x.purpose), now = startFor(purpose);
  return { ...x, purpose, pages: same(x.pages, was.pages) ? now.pages : x.pages, tone: x.tone === was.tone ? now.tone : x.tone, features: same(x.features, was.features) ? now.features : x.features };
}
const inOrder = (chosen: string[]) => [...PAGES.filter((p) => chosen.includes(p)), ...chosen.filter((p) => !PAGES.includes(p))];

/* The form's examples follow the kind of business typed in step 1: a café saw "Sunday services" and "not true of other churches". */
type Examples = { services: string; wants: string; pains: string; different: string; limits: string; site: string; others: string; audience: string };
function examplesFor(purpose: string): Examples {
  const p = purpose.toLowerCase();
  if (/caf[eé]|coffee|bakery|bake|restaurant|bistro|bar\b|pub|food|kitchen|pizza|grill|tea/.test(p)) return { others: "other cafés and restaurants nearby",
    services: "Signature latte - honey and cardamom - from ₹260\nAll-day brunch\nFresh bakes from 7 a.m.", wants: "A warm, appetising site. A big photo of our food at the top with the opening hours right under it.\nMake booking a table easy to find.",
    pains: "Can I book a table? Yes, we confirm within a day.\nDo you have vegetarian or vegan dishes? Yes, every day.", different: "Never more than 20 seats; everything baked here each morning", limits: "No delivery; no outdoor seating", site: "https://www.yourcafe.com", audience: "e.g. neighbours, people working nearby, families at the weekend" };
  if (/church|ministry|parish|mosque|temple|faith|worship/.test(p)) return { others: "other churches",
    services: "Sunday services\nYouth ministry\nCommunity outreach", wants: "A calm, light site. A big photo of our building at the top with the Sunday times right under it.\nMake the prayer request form easy to find.",
    pains: "Will I understand the service? Both Tamil and English are used.\nWhat about my children? There is a Sunday room for ages 3 to 10.", different: "Services in Tamil and English side by side", limits: "No parking lot; street parking only", site: "https://www.yourchurch.org", audience: "e.g. young families in the neighbourhood, new members" };
  if (/saas|software|app\b|platform|startup|tool|ai\b|tech|it company|digital/.test(p)) return { others: "other tools like yours",
    services: "Automated reports\nTeam workspaces\nIntegrations with your tools", wants: "A clean, confident site. Show the product screen at the top and a clear 'Start free' button.",
    pains: "Is my data safe? Encrypted and stored in the EU.\nCan I try it first? 14 days free, no card.", different: "Set up in five minutes, no engineer needed", limits: "No on-premise version", site: "https://www.yourproduct.com", audience: "e.g. small teams, operations managers, founders" };
  if (/salon|spa|beauty|barber|hair|nail|yoga|gym|fitness|studio/.test(p)) return { others: "other studios nearby",
    services: "Haircut and styling - 45 min - from ₹600\nColour\nTreatments", wants: "A bright, relaxing site with our best work up front and booking one tap away.",
    pains: "Do I need to book? Walk-ins welcome when a chair is free.\nWhich products do you use? Vegan, cruelty-free.", different: "Every appointment starts with a free consultation", limits: "No home visits", site: "https://www.yoursalon.com", audience: "e.g. busy professionals, brides, regulars nearby" };
  if (/clinic|dental|doctor|health|hospital|therapy|physio|care/.test(p)) return { others: "other clinics",
    services: "General check-ups\nDental cleaning\nEmergency appointments", wants: "A calm, trustworthy site with our timings and a booking button at the top.",
    pains: "Do you take insurance? Most major insurers.\nCan I see a doctor today? Same-day slots each morning.", different: "Evening appointments until 9 p.m.", limits: "No house calls", site: "https://www.yourclinic.com", audience: "e.g. families, older patients, people nearby" };
  return { others: "others in your field",
    services: "Your main service\nA second service\nA third service", wants: "Describe the site like you would to a designer: the feeling, what goes at the top, what must be easy to find.",
    pains: "A question people ask before choosing you, with your answer.\nAnother one.", different: "Something true about you that is not true of others", limits: "Something you do not do", site: "https://www.yourbusiness.com", audience: "e.g. who comes to you most often" };
}
const FUNC = ["WhatsApp button", "Testimonials", "FAQ section", "Pricing table", "Photo gallery", "Newsletter signup", "Google Map link", "Blog preview", "Social links"];
// Each tone maps to a real font pairing and shape language in aibrief.ts — this is what actually tailors the design to the business's taste.
const TONES: { key: string; help: string }[] = [
  { key: "Professional", help: "clean sans-serif, confident" }, { key: "Friendly", help: "rounded, warm" }, { key: "Elegant", help: "serif headlines, refined" },
  { key: "Bold", help: "heavy type, high contrast" }, { key: "Playful", help: "rounded, colourful, energetic" }, { key: "Minimal", help: "light weight, lots of space" },
];
const GOALS = ["Get more enquiries", "Sell products online", "Build trust & credibility", "Explain our services clearly", "Showcase our work", "Collect donations", "Grow a mailing list", "Recruit members or volunteers", "Book appointments"];
type Question = { key: string; question: string; placeholder: string };
// Checked as the person types (not just "required"): wrong-looking input gets a plain-language reason, not a silent disabled button.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+0-9][0-9 ()+-]{5,24}$/;
function check(name: string, value: string, min: number, max: number): { ok: boolean; msg: string } {
  const v = value.trim();
  if (name === "email") return !v ? { ok: true, msg: "" } : EMAIL_RE.test(v) ? { ok: true, msg: "" } : { ok: false, msg: "That doesn't look like a full email address (name@example.com)." };
  if (name === "phone" || name === "whatsapp") return !v ? { ok: true, msg: "" } : PHONE_RE.test(v) ? { ok: true, msg: "" } : { ok: false, msg: "Use digits only, with +, spaces or - (no letters)." };
  if (v.length < min) return { ok: false, msg: `A few more words, please (at least ${min} character${min === 1 ? "" : "s"}).` };
  if (v.length > max) return { ok: false, msg: `That's too long (keep it under ${max} characters).` };
  return { ok: true, msg: "" };
}
/** A small checkmark once the field is valid, or a plain-language reason once it's been touched and isn't. Says nothing before that. */
function FieldCheck({ touched, state }: { touched: boolean; state: { ok: boolean; msg: string } }) {
  if (!touched) return null;
  return state.ok ? <small style={{ color: "var(--ok, #16a34a)", display: "flex", alignItems: "center", gap: 4 }}><Check size={13} /> Looks good</small>
    : <small className="err-text" role="alert" style={{ display: "flex", alignItems: "center", gap: 4 }}><CircleAlert size={13} /> {state.msg}</small>;
}
const readFile = (f: File): Promise<Asset> => new Promise((ok, no) => {
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return no(new Error("Use a PNG, JPG or WebP picture"));
  if (f.size > 2_400_000) return no(new Error(`${f.name} is bigger than 2.4 MB`));
  const r = new FileReader(); r.onload = () => ok({ name: f.name, type: f.type, b64: String(r.result).split(",")[1] }); r.onerror = () => no(new Error("Could not read the file")); r.readAsDataURL(f);
});

// Five steps, one screen at a time, each with its own plain-language "what is this for" hint — click through instead of one long scrolling form.
const STEPS = [
  { label: "Your business", help: "Tell us who you are and what you do. Have a website already? Paste its address and press Read: the form fills itself." },
  { label: "Photos & contact", help: "Add your logo and photos, and how people reach you. Leave out anything you do not have." },
  { label: "Build", help: "Check the pages and your colour, then press Build. Everything else is chosen for you." },
] as const;
/** Quick picks for the business type, so nobody has to think of a word. */
const KINDS = ["Gardening", "Cleaning service", "Cake shop", "Café", "Restaurant", "Tailor", "Salon", "Gym", "Clinic", "Plumber", "Church", "School", "Shop", "Photographer", "Podcast"];

/** A row of numbered steps you click through, instead of one long scrolling form. A step can be revisited once reached;
    it cannot be skipped ahead of without passing the step before it. */
function Stepper({ step, furthest, onJump }: { step: number; furthest: number; onJump: (i: number) => void }) {
  return (<div role="tablist" aria-label="Steps" style={{ display: "flex", alignItems: "center", marginBottom: 20 }}>
    {STEPS.map((s, i) => (<div key={s.label} style={{ display: "flex", alignItems: "center", flex: i < STEPS.length - 1 ? 1 : undefined }}>
      <button type="button" role="tab" aria-selected={step === i} aria-label={`Step ${i + 1}: ${s.label}`} disabled={i > furthest} onClick={() => onJump(i)}
        style={{ display: "flex", alignItems: "center", gap: 8, border: 0, background: "none", cursor: i <= furthest ? "pointer" : "default", padding: 0, opacity: i > furthest ? 0.4 : 1 }}>
        <span style={{ width: 28, height: 28, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 700, flexShrink: 0,
          background: i < step ? "var(--ok, #16a34a)" : i === step ? "var(--ink)" : "var(--soft)", color: i <= step ? "#fff" : "var(--muted)" }}>{i < step ? <Check size={14} /> : i + 1}</span>
        <span style={{ fontSize: 13, fontWeight: step === i ? 700 : 500, color: step === i ? "var(--ink)" : "var(--muted)", whiteSpace: "nowrap" }} className="step-label">{s.label}</span>
      </button>
      {i < STEPS.length - 1 && <span style={{ flex: 1, height: 2, background: i < step ? "var(--ok, #16a34a)" : "var(--line)", margin: "0 10px" }} />}
    </div>))}
  </div>);
}

/** Redesign workflow, as a 5-step wizard: about → taste → content → pages → contact. AI builds an original website using the
    reference as inspiration only. The "Taste" step feeds aibrief.ts's font/style mapping directly, so answering it in detail
    is what makes the result fit the business instead of reading as a generic site. */
const DEFAULT_F = {
  purpose: "", name: "", about: "", audience: "", services: "", tone: "Professional", mode: "Light", goals: [] as string[],
  existing: "", color: "#2563eb", color2: "", pages: ["Home", "About", "Services", "Contact"], features: [] as string[], extra: "",
  phone: "", email: "", whatsapp: "", address: "", social: "", language: "English", fidelity: "close", imageStyle: "reference",
  skills: "",   // GitHub links to design skills the finished site is reviewed against
  pains: "", different: "", limits: "",   // the fact sheet the copy is built from (aibrief.ts)
  wants: "",   // the client's own description of the website: it outranks every setting and is never shortened to fit other notes
};
// a running build survives closing or reloading this page: its job is remembered and the page picks it up again
const jobKey = (slug: string) => `redesign-job:${slug}`;
type SavedJob = { job: string; route: string; draftId?: string };
type Saved = { f: typeof DEFAULT_F; qs: Question[] | null; qa: Record<string, string>; step: number; furthest: number };
// Everything typed autosaves here (never the logo/photos — those are often too large for localStorage's quota, and
// the point is just to survive an accidental refresh or a long wait, not to be a real draft store). Cleared once the
// website is actually created, so a finished redesign never leaves stale data behind for next time.
const storeKey = (slug: string) => `redesign-draft:${slug}`;
const loadSaved = (slug: string): Saved | null => { try { const raw = localStorage.getItem(storeKey(slug)); return raw ? JSON.parse(raw) : null; } catch { return null; } };
const saveNow = (slug: string, s: Saved) => { try { localStorage.setItem(storeKey(slug), JSON.stringify(s)); } catch { /* storage full or unavailable: autosave just stops working silently */ } };
const clearSaved = (slug: string) => { try { localStorage.removeItem(storeKey(slug)); } catch { /* nothing to clear */ } };

export default function Redesign({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params); const router = useRouter(); const { toast, el } = useToast();
  const [ref, setRef] = useState<Ref | null>(null);
  const [f, setF] = useState(DEFAULT_F);
  const [logo, setLogo] = useState<Asset | null>(null); const [imgs, setImgs] = useState<Asset[]>([]); const [screens, setScreens] = useState<Asset[]>([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({}); const touch = (k: string) => setTouched((t) => ({ ...t, [k]: true }));
  const [qs, setQs] = useState<Question[] | null>(null); const [qa, setQa] = useState<Record<string, string>>({}); const [qBusy, setQBusy] = useState(false); const [qErr, setQErr] = useState("");
  const [step, setStep] = useState(0); const [furthest, setFurthest] = useState(0); const [how, setHow] = useState<"fresh" | "clone" | "claude">("claude"); /* one way only: the reference build */ const [demoUrl, setDemoUrl] = useState(""); const [stepText, setStepText] = useState(""); const [oldSite, setOldSite] = useState(""); const [reading, setReading] = useState(false); const [readSummary, setReadSummary] = useState("");
  const [restored, setRestored] = useState(false);
  // "Build like Claude": the big prompt made from this form (readable and editable before the build), and the draft that fills in while the AI works
  const [promptText, setPromptText] = useState(""); const [promptBusy, setPromptBusy] = useState(false); const [liveDraft, setLiveDraft] = useState("");
  // the prompt as it was made, and from which answers: a changed form makes it out of date, an edit by the person is kept
  const [promptBase, setPromptBase] = useState(""); const [promptKey, setPromptKey] = useState(""); const [researchAtBuild, setResearchAtBuild] = useState(false);
  const [jobId, setJobId] = useState("");
  /** "part 2 of 5, step 12 of at most 60" while a build runs, and when it started (for the time so far and left) */
  const [progress, setProgress] = useState<Progress | null>(null); const [startedAt, setStartedAt] = useState(0);
  /** a "Build like Claude" draft whose build was cut off (a server restart): it can be continued from the files it saved */
  const [resumeDraft, setResumeDraft] = useState("");
  // what this build will take and cost, worked out from the pages, pictures and model before it starts (shown under the prompt)
  const [estimate, setEstimate] = useState<{ steps: number; minutes: { low: number; high: number }; cost: { low: number; high: number; known: boolean }; basis: string } | null>(null);
  const loadedFrom = useRef<string | null>(null);
  useEffect(() => { api(`/api/v1/admin/inspiration/${slug}`).then((r: Ref) => { setRef(r); }).catch((e) => toast(e.message, true)); }, [slug]); // eslint-disable-line
  // Restore once per slug, before the first autosave would otherwise overwrite it with the blank starting state.
  useEffect(() => {
    if (loadedFrom.current === slug) return; loadedFrom.current = slug;
    const saved = loadSaved(slug);
    // Answers saved before the newest fields existed still load (the missing ones start empty).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) { setF({ ...DEFAULT_F, ...saved.f }); setQs(saved.qs); setQa(saved.qa); setStep(saved.step); setFurthest(saved.furthest); setRestored(true); }
    // the business type picked on Templates ("Cake shop & bakery") is not asked again
    let kind = new URLSearchParams(window.location.search).get("kind")?.trim().slice(0, 80);
    try { kind ||= sessionStorage.getItem("cms.kind")?.trim().slice(0, 80); } catch { /* storage off */ }
    if (kind && !saved?.f?.purpose) setF((x) => (x.purpose ? x : withPurpose(x, kind)));
  }, [slug]);
  // Autosave text answers (debounced) whenever they change, skipping the very first render so restoring doesn't re-save itself.
  const firstSave = useRef(true);
  useEffect(() => {
    if (firstSave.current) { firstSave.current = false; return; }
    const t = setTimeout(() => saveNow(slug, { f, qs, qa, step, furthest }), 400);
    return () => clearTimeout(t);
  }, [slug, f, qs, qa, step, furthest]);
  const set = (k: keyof typeof f, v: string | string[]) => setF((x) => (k === "purpose" && typeof v === "string" ? withPurpose(x, v) : { ...x, [k]: v }));
  const tog = (k: "pages" | "features" | "goals", v: string) => set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v]);
  const len = (v: string, min: number, max: number) => v.trim().length >= min && v.trim().length <= max;
  // Same limits the server checks (briefSchema in aibrief.ts): going over now blocks the step instead of failing at the end.
  const basicsReady = len(f.purpose, 2, 80) && len(f.name, 2, 80) && len(f.about, 10, 1200) && len(f.audience, 0, 300) && len(f.services, 0, 1500) && len(f.extra, 0, 1200);
  const contactReady = check("email", f.email, 0, 120).ok && check("phone", f.phone, 0, 60).ok && check("whatsapp", f.whatsapp, 0, 40).ok;
  const ok = basicsReady && f.pages.length > 0 && contactReady;
  // What each step itself needs before moving on (step 2 "Content" and step 1 "Taste" have no hard requirement).
  const stepReady = [basicsReady, contactReady, f.pages.length > 0];
  const goTo = (i: number) => { if (i <= furthest) setStep(i); };
  const next = () => { touch("purpose"); touch("name"); touch("about"); if (!stepReady[step]) return; const n = Math.min(step + 1, STEPS.length - 1); setStep(n); setFurthest((f0) => Math.max(f0, n)); setRestored(false); };
  const askQuestions = async () => { setQErr(""); setQBusy(true);
    try { const r = await api(`/api/v1/admin/inspiration/${slug}/questions`, { method: "POST", body: { purpose: f.purpose, name: f.name, about: f.about, audience: f.audience, services: f.services, tone: f.tone, existing: f.existing, pages: f.pages } });
      setQs(r.questions); setQa({}); } catch (x) { setQErr((x as Error).message); } finally { setQBusy(false); } };
  // Making the website uses AI (1 to 3 minutes). It starts only from the "Create my website" button on the last step; Enter in a field
  // or any other form submit just moves to the next step (see `go` below).
  const briefBody = () => {
    const qaNotes = (qs ?? []).map((q) => qa[q.key]?.trim()).map((a, i) => a && `${(qs as Question[])[i].question} ${a}`).filter(Boolean).join("\n");
    return { name: f.name, kind: f.purpose, about: f.about, audience: f.audience, services: f.services, tone: f.tone, mode: f.mode, goals: f.goals,
      // the person's own words come first, so the AI's follow-up answers are what gets cut when the notes are too long (Build like Claude gets the words separately, in full)
      color: f.color, pages: inOrder(f.pages), features: f.features, notes: [how === "claude" ? "" : f.wants.trim(), f.extra, qaNotes].filter(Boolean).join("\n").slice(0, 1200), pains: (f.pains ?? "").slice(0, 1200), different: (f.different ?? "").slice(0, 600), limits: (f.limits ?? "").slice(0, 400), phone: f.phone, email: f.email, whatsapp: f.whatsapp, address: f.address,
      social: f.social, language: f.language, inspiration: `Reference: ${ref?.name}`, fidelity: f.fidelity || "close", imageStyle: f.imageStyle || "reference" };
  };
  const route = how === "clone" ? "clone" : how === "claude" ? "claude" : "fresh";
  /** The big prompt the long AI works from, made from this form. Free (no AI call); the person can read and change it before building. */
  // the answers a prompt was made from: when they change, a prompt the person did not edit is made again at build time instead of sending an old one
  const promptKeyNow = () => JSON.stringify({ b: briefBody(), w: f.wants, e: f.existing, o: oldSite.trim() });
  const promptStale = !!promptText && promptKey !== promptKeyNow();
  const promptEdited = !!promptText && promptText !== promptBase;
  const showPrompt = async () => { setPromptBusy(true); setErr("");
    try { const r = await api(`/api/v1/admin/inspiration/${slug}/claude`, { method: "POST", body: { name: f.name.trim(), brief: briefBody(), existing: f.existing, clientSite: oldSite.trim(), skills: f.skills, wants: f.wants, logo: logo ?? undefined, images: imgs, screens, promptOnly: true } });
      setEstimate(r.estimate ?? null); setPromptText(r.prompt); setPromptBase(r.prompt); setPromptKey(promptKeyNow()); setResearchAtBuild(!!r.researchAtBuild); }
    catch (x) { setErr((x as Error).message); } finally { setPromptBusy(false); } };
  /** Asks how a background build is going until it ends; also used to pick a build up again after this page was closed. */
  const follow = async (job: string, rt: string, draftId?: string): Promise<string> => {
    setJobId(job); const limit = rt === "claude" ? 3 * 3600 : 1500;
    try {
      for (let waited = 0; ; waited += 3) {
        await new Promise((r) => setTimeout(r, 3000));
        let j: { state: string; step?: string; draftId?: string; error?: string; progress?: Progress; startedAt?: number };
        try { j = await api(`/api/v1/admin/inspiration/${slug}/${rt}?job=${job}`); }
        catch (x) {
          // the job is gone (the server restarted or it finished long ago): ask the draft instead
          // (a busy database or network for a moment is not the end of the build: it keeps asking)
          if (rt === "claude" && draftId) { const d = await api(`/api/v1/admin/inspiration/${slug}/claude?draft=${draftId}`).catch(() => null) as typeof j | null; if (!d || d.state === "building") { setStepText("Waiting for the server to answer…"); continue; } j = d; }
          else throw x;
        }
        setStepText(j.step ?? ""); if (j.progress) setProgress(j.progress); if (j.startedAt) setStartedAt(j.startedAt);
        if (j.state === "done") notify("Website build finished", "Open the draft to see it.");
        if (j.state === "error" || j.state === "failed") notify("Website build stopped", j.error ?? "Open Drafts to see what was made.");
        if (j.draftId) { setLiveDraft(j.draftId); draftId = j.draftId; saveJob({ job, route: rt, draftId }); }
        if (j.state === "error" || j.state === "failed") throw new Error(j.error || "The build failed.");
        if (j.state === "interrupted") { if (rt === "claude" && draftId) setResumeDraft(draftId); throw new Error(`${j.error ?? "The build was interrupted."} Press "Continue the build" to go on from what it saved.`); }
        if (j.state === "done" || j.state === "stopped") return j.draftId ?? draftId ?? "";
        if (waited > limit) throw new Error("This is taking much longer than expected. Check the Drafts list in a few minutes.");
      }
    } finally { setJobId(""); }
  };
  const saveJob = (s: SavedJob | null) => { try { if (s) localStorage.setItem(jobKey(slug), JSON.stringify(s)); else localStorage.removeItem(jobKey(slug)); } catch { /* storage off: the build still runs, it just cannot be picked up again */ } };
  const stop = async () => { if (!jobId) return; try { await api(`/api/v1/admin/inspiration/${slug}/${route}?job=${jobId}`, { method: "DELETE" }); setStepText("Stopping after the current step… the draft keeps what was made."); } catch (x) { toast((x as Error).message, true); } };
  // a build that was running when this page was closed or reloaded is picked up again
  useEffect(() => {
    let s: SavedJob | null = null; try { s = JSON.parse(localStorage.getItem(jobKey(slug)) ?? "null"); } catch { /* nothing saved */ }
    if (!s?.job) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    const saved = s; setBusy(true); setHow(saved.route === "claude" ? "claude" : "fresh"); if (saved.draftId) setLiveDraft(saved.draftId);
    follow(saved.job, saved.route, saved.draftId).then((id) => { saveJob(null); if (id) { toast("Draft created"); router.push(`/drafts/${id}`); } })
      .catch((x) => { saveJob(null); setErr((x as Error).message); setBusy(false); });
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps
  const create = async () => { if (step !== STEPS.length - 1 || !ok || busy) return; setErr(""); setBusy(true); setLiveDraft(""); setProgress(null); askNotify();
    try {
      // an out-of-date prompt the person did not touch is not sent: the server makes it again from the current answers
      const prompt = !promptText || (promptStale && !promptEdited) ? "" : promptText;
      const d = await api(`/api/v1/admin/inspiration/${slug}/${route}`, { method: "POST", body: { name: f.name.trim(), recolor: true, ...(how === "clone" && demoUrl.trim() ? { demoUrl: demoUrl.trim() } : {}),
        brief: briefBody(), existing: f.existing, colors: f.color2 ? [f.color2] : [], logo: logo ?? undefined, images: imgs, ...(how !== "clone" ? { screens } : {}),
        ...(how === "claude" ? { clientSite: oldSite.trim(), prompt, skills: f.skills, wants: f.wants } : {}) } });
      let id: string = d.id;
      if (d.job) { saveJob({ job: d.job, route }); id = await follow(d.job, route); saveJob(null); }   // the work runs in the background; ask how it is going until it is done
      clearSaved(slug); toast("Draft created"); router.push(`/drafts/${id}`);
    } catch (x) { saveJob(null); setErr((x as Error).message); setBusy(false); } };
  /** Continues an interrupted build: same draft, same task, starting from the pages it had already written (the form goes along for builds saved before this existed). */
  const resumeBuild = async () => { const draftId = resumeDraft; if (!draftId || busy) return; setErr(""); setBusy(true); setResumeDraft(""); setLiveDraft(draftId); setProgress(null); askNotify();
    try {
      const d = await api(`/api/v1/admin/inspiration/${slug}/claude`, { method: "POST", body: { resume: draftId, name: f.name.trim(), brief: briefBody(), existing: f.existing, clientSite: oldSite.trim(), skills: f.skills, wants: f.wants } });
      saveJob({ job: d.job, route: "claude", draftId }); const id = await follow(d.job, "claude", draftId); saveJob(null);
      clearSaved(slug); toast("Draft created"); router.push(`/drafts/${id}`);
    } catch (x) { saveJob(null); setErr((x as Error).message); setBusy(false); } };
  const go = (e: React.FormEvent) => { e.preventDefault(); if (step < STEPS.length - 1) next(); };
  const pick = async (files: FileList | null, one: boolean) => { try { const a = await Promise.all(Array.from(files ?? []).slice(0, one ? 1 : 6).map(readFile)); if (one) setLogo(a[0] ?? null); else setImgs((p) => [...p, ...a].slice(0, 6)); } catch (x) { toast((x as Error).message, true); } };
  const pickScreens = async (files: FileList | null) => { try { const a = await Promise.all(Array.from(files ?? []).slice(0, 5).map(readFile)); setScreens((p) => [...p, ...a].slice(0, 5)); } catch (x) { toast((x as Error).message, true); } };
  const startOver = () => { clearSaved(slug); setF(DEFAULT_F); setQs(null); setQa({}); setStep(0); setFurthest(0); setTouched({}); setLogo(null); setImgs([]); setScreens([]); setRestored(false); };
  const last = step === STEPS.length - 1;

  return (<div className="mk"><Link className="mk-link" href={`/inspiration/${slug}`} style={{ display: "inline-block", margin: "6px 0 18px" }}><ArrowLeft size={14} style={{ verticalAlign: -2 }} /> Back to reference</Link>
    <span className="mk-eyebrow" style={{ display: "block" }}>New website</span>
    <h1 style={{ fontSize: "clamp(1.8rem,4vw,2.8rem)", margin: "10px 0 6px" }}>Your website in the {ref?.name ?? "…"} design</h1>
    <p style={{ color: "var(--muted)", maxWidth: 680, marginBottom: 24 }}>Three short steps. Only the name and what you do are needed; the AI writes the rest in this design, and nothing goes live until you publish.</p>
    {restored && <div className="card" role="status" style={{ margin: "0 0 18px", maxWidth: 680, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <span>Picked up where you left off — your answers were saved on this device. <small className="mut">(Any logo or photos you&apos;d picked need adding again.)</small></span>
      <button type="button" className="btn sm" onClick={startOver}>Start over instead</button></div>}
    {busy && <div className="card" role="status" style={{ margin: "14px 0", maxWidth: 680 }}><b>{how === "claude" ? "The AI is studying the reference and building your website. This takes 20 to 40 minutes. You can keep working: the draft fills in as it goes." : "The AI is designing your website. This takes 1 to 3 minutes. Please keep this page open."}</b>
      {liveDraft && <p style={{ margin: "8px 0 0" }}><a className="btn sm" href={`/drafts/${liveDraft}`} target="_blank" rel="noopener noreferrer">Watch the preview</a> <small className="mut">Opens the draft in a new tab; reload it to see the latest.</small></p>}
      {how === "claude" && jobId && <p style={{ margin: "8px 0 0" }}><button type="button" className="btn sm" onClick={stop}>Stop the build</button> <small className="mut">The AI stops after its current step and the draft keeps what it made. You can close this page: coming back picks the build up again.</small></p>}
      <div className="skel" aria-busy="true" style={{ marginTop: 10 }}><div /><div /></div></div>}
    <style>{".more-box{border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin:14px 0 0}.more-box>summary{cursor:pointer;font-weight:600;font-size:14px}.more-in{margin-top:12px}"}</style>
    <div className="redesign-wrap" style={{ display: "grid", gridTemplateColumns: "minmax(0,680px) minmax(240px,300px)", gap: 24, alignItems: "start" }}>
    <form onSubmit={go} onKeyDown={(e) => { if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); if (step < STEPS.length - 1) next(); } }}>
      <Stepper step={step} furthest={furthest} onJump={goTo} />
      <div className="card">
        <p className="mut" style={{ display: "flex", alignItems: "flex-start", gap: 7, marginTop: 0, fontSize: 13 }}><CircleHelp size={15} style={{ flexShrink: 0, marginTop: 1 }} /> {STEPS[step].help}</p>

        {step === 0 && <>
          {/* STEP 1, plain words: who you are and what you do. A live website fills this in by itself. */}
          <div className="field"><label htmlFor="r-old">Your current website <span className="mut">(optional: if you have one live, the CMS reads it and fills this form from it)</span></label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><input id="r-old" type="url" inputMode="url" placeholder={examplesFor(f.purpose).site} value={oldSite} onChange={(e) => setOldSite(e.target.value)} autoComplete="off" spellCheck={false} style={{ flex: "1 1 260px" }} />
              <button type="button" className="btn dark sm" disabled={reading || oldSite.trim().length < 4} onClick={async () => {
                setReading(true); setReadSummary("");
                try {
                  const r = await api("/api/v1/admin/import-site", { method: "POST", body: { url: oldSite.trim() } });
                  if (r.existing) set("existing", r.existing.slice(0, 40000));
                  if (r.color) set("color", r.color);
                  if (r.phone && !f.phone.trim()) set("phone", r.phone);
                  if (r.email && !f.email.trim()) set("email", r.email);
                  if (r.address && !f.address.trim()) set("address", r.address);
                  if (r.logo) setLogo(r.logo);
                  if (r.images?.length) setImgs(r.images);
                  setReadSummary(`Read ${r.pages.length} page(s) of ${r.host}: ${r.existing.length} characters of text${r.color ? `, colour ${r.color}` : ""}${r.phone ? ", a phone number" : ""}${r.email ? ", an email" : ""}${r.address ? ", an address" : ""}${r.logo ? ", the logo" : ""}${r.images?.length ? `, ${r.images.length} photo(s)` : ""}. Check the fields below and change anything. ${(r.notes ?? []).join(" ")}`);
                } catch (x) { setReadSummary((x as Error).message); } finally { setReading(false); }
              }}>{reading ? "Reading your site…" : "Read my website"}</button></div>
            {readSummary && <small role="status" className="mut" style={{ display: "block", marginTop: 6 }}>{readSummary}</small>}
            <small className="mut" style={{ display: "block", marginTop: 4 }}>Only its words, contact details, logo, colour and photos are used. Its design and code are never copied.</small></div>
          <div className="field"><label htmlFor="r-n">Business name *</label><input id="r-n" value={f.name} onChange={(e) => set("name", e.target.value)} onBlur={() => touch("name")} /><FieldCheck touched={!!touched.name} state={check("name", f.name, 2, 80)} /></div>
          <div className="field"><label htmlFor="r-p">Website purpose *</label><input id="r-p" value={f.purpose} onChange={(e) => set("purpose", e.target.value)} onBlur={() => touch("purpose")} placeholder="Church website, IT company, restaurant…" /><FieldCheck touched={!!touched.purpose} state={check("purpose", f.purpose, 2, 80)} /></div>
          <div className="mk-chips" style={{ margin: "-6px 0 12px" }} aria-label="Quick picks">{KINDS.map((k) => <button type="button" key={k} className={"mk-chip" + (f.purpose === k ? " on" : "")} aria-pressed={f.purpose === k} onClick={() => set("purpose", k)}>{k}</button>)}</div>
          <div className="field"><label htmlFor="r-a">What you do, in 2 or 3 sentences *</label><textarea id="r-a" rows={3} value={f.about} onChange={(e) => set("about", e.target.value)} onBlur={() => touch("about")} /><FieldCheck touched={!!touched.about} state={check("about", f.about, 10, 1200)} /></div>
          <div className="field"><label htmlFor="r-sv">Services or offerings <span className="mut">(optional, one per line)</span></label><textarea id="r-sv" rows={3} value={f.services} onChange={(e) => set("services", e.target.value)} placeholder={examplesFor(f.purpose).services} /></div>
          <details className="more-box"><summary>More about your business (optional)</summary><div className="more-in">
          <div className="field"><label htmlFor="r-aud">Who is this website for? <span className="mut">(your typical visitor)</span></label><input id="r-aud" value={f.audience} onChange={(e) => set("audience", e.target.value)} placeholder={examplesFor(f.purpose).audience} /></div>
          <div className="field"><label htmlFor="r-w">What you want, in your own words <span className="mut">(optional: describe the website like you would to a designer)</span></label>
            <textarea id="r-w" rows={4} maxLength={6000} value={f.wants} onChange={(e) => set("wants", e.target.value)} placeholder={examplesFor(f.purpose).wants} />
            <small className="mut">This comes first: where it disagrees with any choice below or with the reference, your words win. With Build like Claude, the finished site is checked against each point and you see which were met.</small></div>
          <div className="field"><label htmlFor="r-pn">What worries someone before their first visit? <span className="mut">(one per line, with your answer if you have one)</span></label>
            <textarea id="r-pn" rows={4} value={f.pains ?? ""} onChange={(e) => set("pains", e.target.value)} maxLength={1200} placeholder={examplesFor(f.purpose).pains} />
            <small className="mut">The writing is built from real facts like these. The more you give, the less the website reads like AI.</small></div>
          <div className="field"><label htmlFor="r-df">What is true about you that is not true of {examplesFor(f.purpose).others}? <span className="mut">(optional)</span></label>
            <textarea id="r-df" rows={2} value={f.different ?? ""} onChange={(e) => set("different", e.target.value)} maxLength={600} placeholder={examplesFor(f.purpose).different} /></div>
          <div className="field"><label htmlFor="r-lm">What are you not, or what do you not do? <span className="mut">(optional)</span></label>
            <textarea id="r-lm" rows={2} value={f.limits ?? ""} onChange={(e) => set("limits", e.target.value)} maxLength={400} placeholder={examplesFor(f.purpose).limits} /></div>
          <div className="field"><label htmlFor="r-e">Your full content <span className="mut">(paste everything you have: product or service description, features, roles, plans and prices, steps, FAQs, your current website&apos;s text; up to 40,000 characters. The more real content, the more of the reference&apos;s sections can be filled.)</span></label><textarea id="r-e" rows={10} maxLength={40000} value={f.existing} onChange={(e) => set("existing", e.target.value)} />
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6, flexWrap: "wrap" }}><label className="btn sm" style={{ cursor: "pointer" }}>Load an HTML or text file<input type="file" accept=".html,.htm,.txt,.md,text/html,text/plain" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; try { const t = await textFromFile(file); if (!t) { toast("No readable text was found in that file", true); return; } set("existing", ((f.existing ? f.existing.trim() + "\n\n" : "") + t).slice(0, 40000)); toast("Content loaded. Only its words are used, never its design or code."); } catch (x) { toast((x as Error).message, true); } }} /></label>
              <small className="mut">Only the words are read (headings, paragraphs, buttons). Scripts, styles and pictures are ignored.</small></div></div>
          <div style={{ borderTop: "1px solid var(--line)", paddingTop: 14, marginTop: 4 }}>
            <button type="button" className="btn sm" disabled={!basicsReady || qBusy} onClick={askQuestions}><MessageCircleQuestion size={14} /> {qBusy ? <><Loader2 size={13} className="spin" /> Thinking of questions…</> : qs ? "Ask again" : "Ask AI for questions about this business"}</button>
            {!basicsReady && <small className="mut" style={{ display: "block", marginTop: 6 }}>Fill in the purpose, name and description above first.</small>}
            {qErr && <p className="err-text" role="alert">{qErr}</p>}
            {qs && qs.length > 0 && <div style={{ marginTop: 12 }}>
              <small className="mut" style={{ display: "block", marginBottom: 8 }}>Answer any that apply — these go straight into the brief the AI builds from.</small>
              {qs.map((q) => (<div className="field" key={q.key}><label htmlFor={"qa-" + q.key}>{q.question}</label>
                <input id={"qa-" + q.key} value={qa[q.key] ?? ""} onChange={(e) => setQa((o) => ({ ...o, [q.key]: e.target.value }))} placeholder={q.placeholder} /></div>))}
            </div>}
          </div>
          <IndexUpload form={f} onApply={(fill, text, replace) => {
            // the index fills only what is still empty (or still the default); a typed value stays and is listed as a conflict
            for (const [k, v] of Object.entries(fill)) {
              const key = k as keyof typeof f; const cur = f[key];
              const empty = Array.isArray(cur) ? cur.length === 0 : !String(cur ?? "").trim() || cur === DEFAULT_F[key];
              if (key in DEFAULT_F && empty) set(key, v);
            }
            // the whole file goes to the AI as the client's content, before anything that was already pasted
            // a researched index already holds the pasted text (under ## 14), so it replaces the content instead of being added to it
            const before = replace || f.existing.trim().startsWith("# PRODUCT INDEX") ? "" : f.existing.trim();
            set("existing", [text.trim(), before].filter(Boolean).join("\n\n").slice(0, 60000));
          }} onUse={(k, v) => set(k as keyof typeof f, k === "goals" ? v.split(", ") : v)} />
          </div></details>
        </>}

        {step === 1 && <>
          {/* STEP 2: what the visitor sees and how they reach you */}
          <div className="field"><label htmlFor="r-l">Logo <span className="mut">(PNG, JPG or WebP, up to 2.4 MB)</span></label><input id="r-l" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => pick(e.target.files, true)} />{logo && <small>Selected: {logo.name}</small>}</div>
          <div className="field"><label htmlFor="r-i">Your own images <span className="mut">(up to 6)</span></label><input id="r-i" type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={(e) => pick(e.target.files, false)} />{imgs.length > 0 && <small>{imgs.length} selected: {imgs.map((i) => i.name).join(", ")}</small>}
            <small>Only use pictures you own or have the right to use.</small></div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className="field"><label htmlFor="r-ph">Phone</label><input id="r-ph" value={f.phone} onChange={(e) => set("phone", e.target.value)} onBlur={() => touch("phone")} /><FieldCheck touched={!!touched.phone} state={check("phone", f.phone, 0, 60)} /></div>
            <div className="field"><label htmlFor="r-em">Email</label><input id="r-em" value={f.email} onChange={(e) => set("email", e.target.value)} onBlur={() => touch("email")} /><FieldCheck touched={!!touched.email} state={check("email", f.email, 0, 120)} /></div>
            <div className="field"><label htmlFor="r-wa">WhatsApp</label><input id="r-wa" value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} onBlur={() => touch("whatsapp")} /><FieldCheck touched={!!touched.whatsapp} state={check("whatsapp", f.whatsapp, 0, 40)} /></div>
            <div className="field"><label htmlFor="r-ad">Address</label><input id="r-ad" value={f.address} onChange={(e) => set("address", e.target.value)} /></div></div>
          <details className="more-box"><summary>Social links and language (optional)</summary><div className="more-in">
          <div className="field"><label htmlFor="r-so">Social links <span className="mut">(optional, one per line)</span></label><textarea id="r-so" rows={2} value={f.social} onChange={(e) => set("social", e.target.value)} /></div>
          <div className="field"><label htmlFor="r-lang">Language</label><input id="r-lang" value={f.language} onChange={(e) => set("language", e.target.value)} /></div>
          </div></details>
        </>}

        {step === 2 && <>
          {/* STEP 3: check the pages and the colour, then build. The rest has good defaults. */}
          <div className="field"><label>Required pages *</label><div className="mk-chips" style={{ marginTop: 0 }}>{[...pagesFor(f.purpose), ...f.pages.filter((x) => !pagesFor(f.purpose).includes(x))].map((p) => <button type="button" key={p} className={"mk-chip" + (f.pages.includes(p) ? " on" : "")} aria-pressed={f.pages.includes(p)} onClick={() => set("pages", f.pages.includes(p) ? f.pages.filter((x) => x !== p) : inOrder([...f.pages, p]))}>{p}</button>)}</div>
            {!f.pages.length && <small className="err-text" style={{ display: "block", marginTop: 6 }}>Pick at least one page.</small>}</div>
          <div className="field"><label>Brand colours</label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}><input id="r-c" type="color" value={f.color} onChange={(e) => set("color", e.target.value)} style={{ width: 54, height: 40, padding: 2 }} /><label htmlFor="r-c" className="mut" style={{ fontWeight: 400, fontSize: 13 }}>Main</label></div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}><input id="r-c2" type="color" value={f.color2 || "#111111"} onChange={(e) => set("color2", e.target.value)} style={{ width: 54, height: 40, padding: 2 }} /><label htmlFor="r-c2" className="mut" style={{ fontWeight: 400, fontSize: 13 }}>Second <span className="mut">(optional)</span></label></div>
            </div></div>
          <details className="more-box"><summary>More options: style, features, screenshots (optional)</summary><div className="more-in">
          <div className="field"><label>How close to the reference?</label><div className="mk-chips" style={{ marginTop: 0 }}>{[["close", "Look like it"], ["inspired", "Same layout, my colours"], ["loose", "Just the mood"]].map(([k, l]) => <button type="button" key={k} className={"mk-chip" + ((f.fidelity || "close") === k ? " on" : "")} aria-pressed={(f.fidelity || "close") === k} onClick={() => set("fidelity", k)}>{l}</button>)}</div>
            <small className="mut">Words, pictures, icons and code are always new. &ldquo;Look like it&rdquo; keeps the reference&rsquo;s layout, spacing, type feel and colour mood.</small></div>
          <div className="field"><label>Image style</label><div className="mk-chips" style={{ marginTop: 0 }}>{[["reference", "Same style as the reference"], ["photos", "Real photos"], ["illustrations", "Illustrations"]].map(([k, l]) => <button type="button" key={k} className={"mk-chip" + ((f.imageStyle || "reference") === k ? " on" : "")} aria-pressed={(f.imageStyle || "reference") === k} onClick={() => set("imageStyle", k)}>{l}</button>)}</div>
            <small className="mut">Every picture shows your own subject for its section. You can replace any image after the website is made, by clicking it.</small></div>
          <div className="field"><label>Tone *</label><div className="mk-chips" style={{ marginTop: 0 }}>{TONES.map((t) => <button type="button" key={t.key} className={"mk-chip" + (f.tone === t.key ? " on" : "")} aria-pressed={f.tone === t.key} onClick={() => set("tone", t.key)} title={t.help}>{t.key}</button>)}</div>
            <small className="mut">{TONES.find((t) => t.key === f.tone)?.help}</small></div>
          <div className="field"><label>Light or dark?</label><div className="mk-chips" style={{ marginTop: 0 }}>{["Light", "Dark", "Auto"].map((m) => <button type="button" key={m} className={"mk-chip" + (f.mode === m ? " on" : "")} aria-pressed={f.mode === m} onClick={() => set("mode", m)}>{m}</button>)}</div></div>
          <div className="field"><label>What should this website achieve? <span className="mut">(pick any that apply)</span></label><div className="mk-chips" style={{ marginTop: 0 }}>{GOALS.map((g) => <button type="button" key={g} className={"mk-chip" + (f.goals.includes(g) ? " on" : "")} aria-pressed={f.goals.includes(g)} onClick={() => tog("goals", g)}>{g}</button>)}</div></div>
          <div className="field"><label>Special functionality</label><div className="mk-chips" style={{ marginTop: 0 }}>{FUNC.map((p) => <button type="button" key={p} className={"mk-chip" + (f.features.includes(p) ? " on" : "")} aria-pressed={f.features.includes(p)} onClick={() => tog("features", p)}>{p}</button>)}</div>
            <textarea rows={2} style={{ marginTop: 8 }} value={f.extra} onChange={(e) => set("extra", e.target.value)} placeholder="Anything else (booking form, member area, donation link…)" /></div>
          <div className="field"><label htmlFor="r-s">Screenshots to look at <span className="mut">(up to 5, optional)</span></label><input id="r-s" type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={(e) => pickScreens(e.target.files)} />{screens.length > 0 && <small>{screens.length} selected: {screens.map((i) => i.name).join(", ")} <button type="button" className="btn sm" onClick={() => setScreens([])}>Clear</button></small>}
            <small>Pages of the reference, or screens of your own product such as a dashboard. The AI looks at them to understand the layout. They are never put on the website and never used as facts about your business.</small></div>
          </div></details>
        </>}

        {/* One way only: the reference build. The person asked for no "fresh" or "copy" choice, so there is nothing to decide here. */}
        {last && <p className="card" style={{ margin: "18px 0 0", padding: 14, fontSize: 14, boxShadow: "none" }}>
          <b>The AI builds your website in this design.</b> It studies the design you picked page by page, writes every page with your words, photos, colours and logo, then checks its own work and fixes it. About 20 to 40 minutes; you can leave this page while it works.</p>}
        {/* No kit picker: every build follows all design kits, always (backend/src/lib/designkits.ts defaultKitIds). */}
        {last && how === "claude" && <details className="more-box"><summary>For experts: extra design skills and the AI prompt</summary><div className="more-in">
          <p className="mut" style={{ fontSize: 13, margin: "8px 0" }}>Good web-design skills are already applied to every website, so the client never has to ask for them. Add more here only if you want them: links to a GitHub repository, a skill folder or a SKILL.md, one per line. Your own links get their own review of the finished site, which is then fixed.</p>
          <label htmlFor="r-sk" className="sr-only">Extra design skills from GitHub</label>
          <textarea id="r-sk" rows={2} value={f.skills} onChange={(e) => set("skills", e.target.value)} placeholder="https://github.com/your-name/your-skills/tree/main/skills/web-design" spellCheck={false} />
        <div className="field" style={{ marginTop: 14 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><button type="button" className="btn sm" disabled={!ok || promptBusy || busy} onClick={showPrompt}>{promptBusy ? <><Loader2 size={13} className="spin" /> Writing the prompt…</> : promptText ? "Make the prompt again from the form" : "See the prompt"}</button>
            <small className="mut">Free: no AI is used to write it. Read it and change anything before you build.</small></div>
          {promptText && <><label htmlFor="r-prompt" style={{ display: "block", marginTop: 10 }}>The prompt the AI will work from</label>
            <textarea id="r-prompt" rows={16} value={promptText} onChange={(e) => setPromptText(e.target.value)} style={{ fontFamily: "ui-monospace, monospace", fontSize: 12.5 }} />
            <small className="mut">When the build starts, the measured facts and screenshots of the reference are added below this.{researchAtBuild ? " There is no researched index yet, so the build first researches your field and adds what it finds (topics and wording, never facts) and the facts still missing." : ""}</small>
            {estimate && <p role="status" style={{ margin: "6px 0 0", fontSize: 13 }}><b>Estimate for this build:</b> about {estimate.minutes.low} to {estimate.minutes.high} minutes{estimate.cost.known ? `, roughly $${estimate.cost.low.toFixed(2)} to $${estimate.cost.high.toFixed(2)} of AI use` : ""}. <span className="mut">{estimate.basis}</span></p>}
            {promptStale && <p role="status" style={{ margin: "6px 0 0", fontSize: 13, color: "var(--warn, #b54708)" }}>Your answers changed after this prompt was made. {promptEdited ? "You edited it, so your edited prompt is used as it is (your own words are put back on top if missing). Make it again to include the new answers." : "It will be made again from your current answers when you build."} <button type="button" className="btn sm" onClick={showPrompt} disabled={promptBusy}>Make it again now</button></p>}</>}
        </div></div></details>}
        {busy && (stepText || progress) && <div style={{ margin: "12px 0 0" }}><BuildProgress progress={progress} startedAt={startedAt} step={stepText} /></div>}
        {err && <p className="err-text" role="alert">{err}</p>}
        {resumeDraft && !busy && <p style={{ margin: "8px 0 0", display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn primary" onClick={resumeBuild}>Continue the build</button>
          <button type="button" className="btn" onClick={() => router.push(`/drafts/${resumeDraft}`)}>Open what it made</button></p>}
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20, borderTop: "1px solid var(--line)", paddingTop: 16 }}>
          <button type="button" className="btn" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}><ArrowLeft size={14} /> Back</button>
          {last ? <button type="button" className="btn dark" disabled={!ok || busy || (how === "clone" && /(full_screen_preview|screenfull|preview\/iframe)/i.test(ref?.preview ?? "") && !/^https:\/\/\S+\.\S+/.test(demoUrl.trim()))} onClick={create}><Sparkles size={15} /> {busy ? (how === "clone" ? "Working…" : "Building…") : how === "clone" ? "Copy it and use my content" : how === "claude" ? "Build my website" : "Create my website"}</button>
            : <button type="button" className="btn dark" disabled={!stepReady[step]} onClick={next}>Next <ArrowRight size={14} /></button>}
        </div>
      </div>
    </form>
    <aside style={{ display: "flex", flexDirection: "column", gap: 16, position: "sticky", top: 24 }}>
      <button type="button" style={{ all: "unset", cursor: "pointer", width: "100%", boxSizing: "border-box", display: "block" }} onClick={() => toast("This CMS has no support contact set up yet — tell whoever manages Elanster CMS directly.")}>
        <div className="promo"><PromoArt /><h3>Need help?</h3><p>Click here if you get stuck on this form.</p></div></button>
    </aside>
    </div>{el}</div>);
}

/** The words of an HTML or text file (headings, paragraphs, buttons, list items), one per line. Scripts, styles and pictures are dropped; the file is never run. */
type IndexResult = { skills?: string[]; service?: boolean; understood: string[]; missing: string[]; warnings: string[]; fill: Record<string, string | string[]>; conflicts: { field: string; form: string; index: string }[]; screens: string[]; fromHtml: boolean; indexText: string; theme: { colours: Record<string, string>; headingFont: string; radius: string; motion: { use: string[]; never: string[] } } };
const FIELD_NAMES: Record<string, string> = { name: "Business name", purpose: "Website purpose", about: "What you do", audience: "Who it is for", services: "Services", pains: "Worries", different: "What is different", limits: "What you are not", phone: "Phone", email: "Email", whatsapp: "WhatsApp", address: "Address", social: "Links", goals: "Goals", color2: "Second colour" };

/** The PRODUCT INDEX upload (docs/product-index-template.md): one file with everything about the product, the way Claude learns it from a
    repository. It fills this form, goes to the AI in full as the client's content, and shows what was understood, what is missing and
    any value that disagrees with what was typed. */
type Gap = { id: string; section: string; fact: string; question: string; ifMissing: "hide" | "placeholder" | "swap"; source: string };
type Suggestion = { id: string; section: string; kind: string; text: string; why: string };
type Research = { base: string; research: { field: string; customerQuestions: string[]; competitorSections: string[]; keywords: string[]; trustSignals: string[] } & Record<string, unknown>; gaps: Gap[]; suggestions: Suggestion[]; sources: { url: string; title: string }[]; searched: boolean; notes: string[] };

/** RESEARCH THE INDEX (indexresearch.ts): the index (uploaded, or made from this form) plus a web search about the client's field. The person sees
    what was found, ticks the suggestions to use, answers the facts that are missing (or leaves them: they are then left out, never invented),
    and the final index goes to the AI. */
function ResearchPanel({ form, onDone }: { form: Record<string, string | string[]>; onDone: (fill: Record<string, string | string[]>, text: string) => void }) {
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [r, setR] = useState<Research | null>(null);
  const [pick, setPick] = useState<Record<string, boolean>>({}); const [ans, setAns] = useState<Record<string, string>>({}); const [done, setDone] = useState("");
  const ready = String(form.name ?? "").trim().length >= 2 && String(form.purpose ?? "").trim().length >= 2 && String(form.about ?? "").trim().length >= 10;
  const run = async () => { setBusy("research"); setErr(""); setDone("");
    try { const x: Research = await api("/api/v1/admin/product-index", { method: "POST", body: { action: "research", form, text: String(form.existing ?? "").trim().startsWith("# PRODUCT INDEX") ? String(form.existing) : "" } });
      setR(x); setPick(Object.fromEntries(x.suggestions.map((s) => [s.id, s.kind === "faq" || s.kind === "section"]))); setAns({}); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(""); } };
  const apply = async () => { if (!r) return; setBusy("apply"); setErr("");
    try {
      const answered = r.gaps.filter((g) => ans[g.id]?.trim());
      const x = await api("/api/v1/admin/product-index", { method: "POST", body: { action: "apply", base: r.base, research: r.research,
        accepted: r.suggestions.filter((s) => pick[s.id]).map(({ section, kind, text, why }) => ({ section, kind, text, why })),
        answers: answered.map((g) => ({ gap: { section: g.section, fact: g.fact }, answer: ans[g.id] })),
        missing: r.gaps.map(({ section, fact, ifMissing }) => ({ section, fact, ifMissing })) } });
      onDone(x.fill, x.indexText); setDone(`Your index is ready: ${answered.length} answer(s) added, ${r.suggestions.filter((s) => pick[s.id]).length} suggestion(s) used, ${r.gaps.length - answered.length} fact(s) left out rather than invented.`); setR(null);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(""); } };
  return (<div style={{ borderTop: "1px solid var(--line)", marginTop: 12, paddingTop: 12 }}>
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <button type="button" className="btn dark sm" disabled={!ready || !!busy} onClick={run}>{busy === "research" ? <><Loader2 size={13} className="spin" /> Researching your field…</> : r ? "Research again" : "Research my field and improve the index"}</button>
      <small className="mut">{ready ? "One AI call with web search: what your customers ask, the sections good sites in your field have, and the facts your site still needs. It never invents facts about you." : "Fill in the purpose, the name and what you do first."}</small></div>
    {err && <small role="alert" style={{ display: "block", marginTop: 8, color: "var(--danger, #b42318)" }}><CircleAlert size={13} style={{ verticalAlign: "-2px" }} /> {err}</small>}
    {done && <small role="status" style={{ display: "block", marginTop: 8 }}><Check size={13} style={{ verticalAlign: "-2px", color: "var(--ok, #16a34a)" }} /> {done}</small>}
    {r && <div style={{ marginTop: 12, display: "grid", gap: 12, fontSize: 13 }}>
      <div><b>Your field:</b> {r.research.field || "—"}{r.notes.map((n) => <div key={n} style={{ color: "var(--warn, #b54708)" }}>{n}</div>)}</div>
      {r.research.customerQuestions.length > 0 && <div><b>What your customers ask before choosing</b><ul style={{ margin: "4px 0 0 18px" }}>{r.research.customerQuestions.map((q) => <li key={q}>{q}</li>)}</ul></div>}
      {r.suggestions.length > 0 && <fieldset style={{ border: "1px solid var(--line)", borderRadius: 8, padding: 10 }}><legend style={{ fontWeight: 600, padding: "0 4px" }}>Suggestions to use (ideas and wording, never facts)</legend>
        {r.suggestions.map((s) => <label key={s.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "4px 0", fontWeight: 400 }}><input type="checkbox" checked={!!pick[s.id]} onChange={(e) => setPick((p) => ({ ...p, [s.id]: e.target.checked }))} style={{ marginTop: 3 }} />
          <span><span className="mk-badge">{s.kind}</span> {s.text}{s.why && <small className="mut" style={{ display: "block" }}>{s.section ? `${s.section}: ` : ""}{s.why}</small>}</span></label>)}</fieldset>}
      {r.gaps.length > 0 && <fieldset style={{ border: "1px solid var(--line)", borderRadius: 8, padding: 10 }}><legend style={{ fontWeight: 600, padding: "0 4px" }}>Facts your website still needs ({r.gaps.length})</legend>
        <small className="mut" style={{ display: "block", marginBottom: 6 }}>Answer what you can. Anything left empty is {""}<b>left out</b> or shown as a short [placeholder] — the AI never makes it up.</small>
        {r.gaps.map((g) => <div className="field" key={g.id} style={{ margin: "6px 0" }}><label htmlFor={"gap-" + g.id} style={{ fontWeight: 500 }}>{g.question} <span className="mut">({g.fact}{g.section ? `, ${g.section}` : ""}; if empty: {g.ifMissing === "placeholder" ? "a [placeholder]" : g.ifMissing === "swap" ? "the section is swapped" : "left out"})</span></label>
          <input id={"gap-" + g.id} value={ans[g.id] ?? ""} onChange={(e) => setAns((a) => ({ ...a, [g.id]: e.target.value }))} maxLength={1200} /></div>)}</fieldset>}
      {r.sources.length > 0 && <details><summary style={{ cursor: "pointer" }}>{r.sources.length} web source(s) read</summary><ul style={{ margin: "4px 0 0 18px" }}>{r.sources.slice(0, 12).map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title || s.url}</a></li>)}</ul></details>}
      <div><button type="button" className="btn dark sm" disabled={!!busy} onClick={apply}>{busy === "apply" ? <><Loader2 size={13} className="spin" /> Writing the index…</> : "Use this index"}</button></div>
    </div>}
  </div>);
}

function IndexUpload({ form, onApply, onUse }: { form: Record<string, string | string[]>; onApply: (fill: Record<string, string | string[]>, text: string, replace?: boolean) => void; onUse: (field: string, value: string) => void }) {
  const [busy, setBusy] = useState(false); const [res, setRes] = useState<IndexResult | null>(null); const [err, setErr] = useState(""); const [name, setName] = useState("");
  const read = async (file: File) => {
    setBusy(true); setErr(""); setRes(null); setName(file.name);
    try {
      const text = (await file.text()).slice(0, 400000);
      const r: IndexResult = await api("/api/v1/admin/product-index", { method: "POST", body: { text, fileName: file.name, form } });
      // an HTML page comes back as the index the CMS made from it (its theme and words): that is what the AI reads
      onApply({ ...r.fill, ...(r.skills?.length ? { skills: r.skills.join("\n") } : {}) }, r.indexText || text); setRes(r);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (<div className="field" style={{ background: "var(--soft)", border: "1px solid var(--line)", borderRadius: 12, padding: 14 }}>
    <label style={{ display: "flex", alignItems: "center", gap: 6 }}><Sparkles size={15} /> Product index <span className="mut">(optional, recommended: one file with everything about your product)</span></label>
    <small className="mut" style={{ display: "block", margin: "4px 0 10px" }}>Your own homepage saved as .html works too: its colours, fonts, corners and motion become your theme, and its words your content. No index? Nothing to do: the CMS builds one from this form by itself, fits it to the reference and builds the site. Or fill a template once (features, steps, roles or plans, screens, FAQ, sample data for the screens) and upload it. It fills this form, and the AI reads all of it, so every section of the reference can get real content.</small>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <label className="btn dark sm" style={{ cursor: busy ? "wait" : "pointer" }}>{busy ? <><Loader2 size={13} className="spin" /> Reading…</> : "Upload product index or your homepage (.md / .html)"}
        <input type="file" accept=".md,.txt,.html,.htm,text/markdown,text/plain,text/html" hidden disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) read(file); }} /></label>
      <a className="btn sm" href="/product-index-template.md" download>Template for a product or app</a><a className="btn sm" href="/service-index-template.md" download>Template for a service (church, cleaning, salon…)</a>
    </div>
    {err && <small role="alert" style={{ display: "block", marginTop: 8, color: "var(--danger, #b42318)" }}><CircleAlert size={13} style={{ verticalAlign: "-2px" }} /> {err}</small>}
    {res && <div role="status" style={{ marginTop: 10, fontSize: 13, display: "grid", gap: 6 }}>
      <div><Check size={13} style={{ verticalAlign: "-2px", color: "var(--ok, #16a34a)" }} /> Read <b>{name}</b>: {res.understood.join(", ") || "nothing yet"}. The form fields below were filled where they were empty.</div>
      {Object.keys(res.theme?.colours ?? {}).length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}><b>Your theme{res.fromHtml ? " (read from your page)" : ""}:</b>
        {Object.entries(res.theme.colours).map(([role, hex]) => <span key={role} title={role} style={{ display: "inline-flex", alignItems: "center", gap: 4, border: "1px solid var(--line)", borderRadius: 999, padding: "2px 8px 2px 3px" }}><i style={{ width: 14, height: 14, borderRadius: "50%", background: hex, border: "1px solid rgba(0,0,0,.15)" }} />{role} {hex}</span>)}
        {res.theme.headingFont && <span className="mut">· font {res.theme.headingFont.split(",")[0]}</span>}{res.theme.radius && <span className="mut">· corners {res.theme.radius}</span>}
        {res.theme.motion.use.length > 0 && <span className="mut">· motion: {res.theme.motion.use.join(", ")}</span>}</div>}
      {res.missing.length > 0 && <div className="mut">Not in the file: {res.missing.join("; ")}.</div>}
      {res.warnings.map((w) => <div key={w} style={{ color: "var(--warn, #b54708)" }}>{w}</div>)}
      {res.conflicts.length > 0 && <div style={{ display: "grid", gap: 6 }}><b>Your typed value and the index differ. Pick one:</b>
        {res.conflicts.map((c) => <div key={c.field} style={{ border: "1px solid var(--line)", borderRadius: 8, padding: 8 }}>
          <div><b>{FIELD_NAMES[c.field] ?? c.field}</b>: form says “{c.form.slice(0, 120)}”, index says “{c.index.slice(0, 120)}”.</div>
          <button type="button" className="btn sm" style={{ marginTop: 6 }} onClick={() => { onUse(c.field, c.index); setRes({ ...res, conflicts: res.conflicts.filter((x) => x !== c) }); }}>Use the index value</button>
        </div>)}</div>}
    </div>}
    <ResearchPanel form={form} onDone={(fill, text) => onApply(fill, text, true)} />
  </div>);
}

async function textFromFile(file: File): Promise<string> {
  if (file.size > 3_000_000) throw new Error("That file is too large (3 MB at most).");
  const raw = await file.text();
  if (!/\.html?$/i.test(file.name) && !/<html|<body|<p[ >]/i.test(raw)) return raw.replace(/\r/g, "").trim();
  const doc = new DOMParser().parseFromString(raw, "text/html");
  doc.querySelectorAll("script,style,noscript,template,svg,iframe,head").forEach((n) => n.remove());
  const lines: string[] = [];
  doc.body.querySelectorAll("h1,h2,h3,h4,h5,h6,p,li,a,button,summary,figcaption,blockquote,td,th,address").forEach((n) => {
    if (n.querySelector("h1,h2,h3,h4,h5,h6,p,li,blockquote,td,th")) return;   // its inner parts are read on their own
    const t = (n.textContent ?? "").replace(/\s+/g, " ").trim(); if (t.length > 1 && /\p{L}/u.test(t) && lines[lines.length - 1] !== t) lines.push(t);
  });
  return lines.join("\n");
}
