"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle, RefreshCw, Save, Trash2 } from "lucide-react";
import { api } from "@/components/ui";
import type { DFile } from "@/components/DraftPreview";
import type { DraftFields } from "@/components/DraftTextEditor";
import { ask } from "@/components/Confirm";

/* The editor's SEO panel: everything search engines and AI assistants read, set without code.
   Site address, Google/Bing verification, analytics, extra <head> code, business details (JSON-LD),
   and the three files robots.txt, sitemap.xml and llms.txt. Saving writes it into every page (one step in History). */

type Business = { type: string; name: string; description: string; phone: string; email: string; street: string; city: string; region: string; postcode: string; country: string; hours: string; priceRange: string; sameAs: string };
type Script = { id: string; name: string; code: string; place: "head" | "body"; on: boolean };
type Redirect = { from: string; to: string };
type Seo = { siteUrl: string; google: string; bing: string; ga4: string; plausible: string; headCode: string; scripts: Script[]; business: Business;
  shareImage: string; faq: boolean; indexNow: boolean; redirects: Redirect[] };
type PageOpt = { path: string; title: string };
const SCRIPT_IDEAS = ["Chat widget", "Meta Pixel", "Google Tag Manager", "Cookie banner", "Hotjar"];
type Check = { level: "ok" | "warn"; text: string };
type FileName = "robots.txt" | "sitemap.xml" | "llms.txt";
const FILES: { path: FileName; what: string }[] = [
  { path: "robots.txt", what: "Tells search engines and AI crawlers what they may read." },
  { path: "sitemap.xml", what: "The list of every page, for Google and Bing. Needs the website address." },
  { path: "llms.txt", what: "A plain summary of the site for AI assistants (ChatGPT, Claude, Perplexity): AEO." },
];
const TYPE_NAMES: Record<string, string> = { LocalBusiness: "Local business", Organization: "Organisation / company", CafeOrCoffeeShop: "Café", HealthClub: "Gym / fitness", BeautySalon: "Beauty salon", HairSalon: "Hair salon",
  MedicalClinic: "Clinic", ProfessionalService: "Professional service", HomeAndConstructionBusiness: "Home services", CleaningService: "Cleaning service", LegalService: "Lawyer", AccountingService: "Accountant", RealEstateAgent: "Estate agent", AutoRepair: "Car repair" };

export function DraftSeo({ draftId, onApplied }: { draftId: string; onApplied: (files: DFile[], textFields: DraftFields) => void }) {
  const base = `/api/v1/admin/drafts/${draftId}/seo`;
  const [seo, setSeo] = useState<Seo | null>(null); const [types, setTypes] = useState<string[]>([]); const [checks, setChecks] = useState<Check[]>([]);
  const [files, setFiles] = useState<Record<FileName, string | null>>({ "robots.txt": null, "sitemap.xml": null, "llms.txt": null });
  const [open, setOpen] = useState<FileName | null>(null); const [text, setText] = useState(""); const [blockAi, setBlockAi] = useState(false);
  const [busy, setBusy] = useState(""); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pages, setPages] = useState<PageOpt[]>([]); const [images, setImages] = useState<string[]>([]);

  useEffect(() => { api(base).then((r) => { setSeo(r.seo); setTypes(r.types); setChecks(r.checks); setFiles(r.files); setPages(r.pages ?? []); setImages(r.images ?? []); }).catch((e) => setMsg({ ok: false, text: (e as Error).message })); }, [base]);

  const send = async (body: Record<string, unknown>, doing: string, done: string) => {
    setBusy(doing); setMsg(null);
    try { const r = await api(base, { method: "PUT", body }); setSeo(r.seo); setChecks(r.checks); setFiles(r.fileText); if (r.pages) setPages(r.pages); if (r.images) setImages(r.images); onApplied(r.files, r.textFields); setMsg({ ok: true, text: done }); return r; }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); return null; } finally { setBusy(""); }
  };
  if (!seo) return msg ? <p className="err-text">{msg.text}</p> : <div className="skel" aria-busy="true"><div /><div /></div>;
  const set = (k: keyof Seo, v: string) => setSeo({ ...seo, [k]: v });
  const setB = (k: keyof Business, v: string) => setSeo({ ...seo, business: { ...seo.business, [k]: v } });
  const scripts = seo.scripts ?? [];
  const setS = (i: number, patch: Partial<Script>) => setSeo({ ...seo, scripts: scripts.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const addS = () => { if (scripts.length >= 20) return; const n = scripts.length; setSeo({ ...seo, scripts: [...scripts, { id: `s${Date.now().toString(36)}`, name: SCRIPT_IDEAS[n] ?? `Script ${n + 1}`, code: "", place: "head", on: true }] }); };
  const dropS = (i: number) => setSeo({ ...seo, scripts: scripts.filter((_, j) => j !== i) });
  const moves = seo.redirects ?? []; const home = pages.find((p) => /^index\.html?$/i.test(p.path))?.path ?? pages[0]?.path ?? "index.html";
  const setR = (i: number, patch: Partial<Redirect>) => setSeo({ ...seo, redirects: moves.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const pageName = (p: PageOpt) => `${p.title} (${p.path})`;
  const tick = (id: string, label: string, on: boolean, set: (v: boolean) => void, help?: string) => (
    <div className="field"><label htmlFor={id} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontWeight: 500 }}><input id={id} type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} style={{ marginTop: 3 }} /> <span>{label}</span></label>
      {help && <small className="mut">{help}</small>}</div>);
  const field = (id: string, label: string, value: string, on: (v: string) => void, opts: { ph?: string; help?: string; rows?: number; max?: number } = {}) => (
    <div className="field"><label htmlFor={id}>{label}</label>
      {opts.rows ? <textarea id={id} rows={opts.rows} value={value} maxLength={opts.max} placeholder={opts.ph} onChange={(e) => on(e.target.value)} spellCheck={false} />
        : <input id={id} type="text" value={value} maxLength={opts.max} placeholder={opts.ph} onChange={(e) => on(e.target.value)} spellCheck={false} />}
      {opts.help && <small className="mut">{opts.help}</small>}</div>);

  return (<div className="seo-p">
    <style>{`.seo-p{display:flex;flex-direction:column;gap:12px}.seo-p details{border:1px solid var(--line);border-radius:12px;padding:10px 12px}.seo-p summary{cursor:pointer;font-weight:650}.seo-p details.adv{border:0;padding:0;margin-top:6px}.seo-p .adv summary{font-weight:500;font-size:13px}.seo-p .field{margin:8px 0}
.seo-chk{list-style:none;margin:0;padding:0;display:grid;gap:5px;font-size:13px}.seo-chk li{display:flex;gap:6px;align-items:flex-start}.seo-file{border-top:1px solid var(--line);padding:8px 0}.seo-file:first-of-type{border-top:0}
.seo-file pre{max-height:140px;overflow:auto;background:var(--panel);border-radius:8px;padding:8px;font-size:11.5px;white-space:pre-wrap;margin:6px 0}.seo-row{display:flex;gap:6px;flex-wrap:wrap}.seo-scr{border-top:1px solid var(--line);padding:10px 0 4px;margin-top:8px}`}</style>
    {msg && <p role="status" className={msg.ok ? "mut" : "err-text"} style={{ margin: 0 }}>{msg.text}</p>}
    <ul className="seo-chk" aria-label="Search checklist">{checks.map((c) => <li key={c.text}>{c.level === "ok" ? <CheckCircle2 size={15} color="#15803d" aria-hidden /> : <AlertTriangle size={15} color="#b45309" aria-hidden />}<span>{c.text}</span></li>)}</ul>
    <form onSubmit={(e) => { e.preventDefault(); void send({ op: "settings", seo }, "Saving…", "Saved. Every page now carries these settings (undo in History)."); }} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <details open><summary>1. Your website address</summary>
        {field("seo-url", "The address visitors type", seo.siteUrl, (v) => set("siteUrl", v), { ph: "https://www.yoursite.com", help: "Used for canonical links, the sitemap and llms.txt." })}</details>
      <details open><summary>2. Show up on Google and Bing</summary>
        {field("seo-g", "Google verification code", seo.google, (v) => set("google", v), { ph: "Paste the code or the whole <meta> tag", help: "Search Console → Add property → HTML tag." })}
        {field("seo-b", "Bing verification code", seo.bing, (v) => set("bing", v), { ph: "Paste the code or the whole <meta> tag", help: "Bing Webmaster Tools → Add site → HTML meta tag." })}
        {tick("seo-in", "Tell Bing and other search engines each time I publish (IndexNow)", seo.indexNow !== false, (v) => setSeo({ ...seo, indexNow: v }),
          "New and changed pages are found in hours, not weeks. Needs the website address. Google does not take part: it finds changes through your sitemap in Search Console.")}</details>
      <details open><summary>3. Visitor statistics</summary>
        {field("seo-ga", "Google Analytics ID", seo.ga4, (v) => set("ga4", v), { ph: "G-XXXXXXXXXX" })}
        {field("seo-pl", "Or Plausible: your domain as set up there", seo.plausible, (v) => set("plausible", v), { ph: "yoursite.com" })}
        {seo.headCode && <details className="adv"><summary>Older extra code for &lt;head&gt;</summary>{field("seo-head", "Extra code for every page's <head>", seo.headCode, (v) => set("headCode", v), { rows: 4, max: 8000, help: "Kept from before. You can move it into a script in step 4 and clear this box." })}</details>}</details>
      <details open><summary>4. Scripts (chat widget, pixel, tag manager)</summary>
        <small className="mut">Paste code from a service you trust: it runs on every page. Switch a script off to remove it from the site without losing it.</small>
        {scripts.length === 0 && <p className="mut" style={{ margin: "8px 0", fontSize: 13 }}>No scripts yet.</p>}
        {scripts.map((s, i) => (<div key={s.id} className="seo-scr">
          <div className="seo-row" style={{ alignItems: "center" }}>
            <input aria-label={`Script ${i + 1} name`} type="text" value={s.name} maxLength={60} onChange={(e) => setS(i, { name: e.target.value })} style={{ flex: "1 1 140px" }} />
            <label style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 13 }}><input type="checkbox" checked={s.on} onChange={(e) => setS(i, { on: e.target.checked })} /> On</label>
            <button type="button" className="btn sm" onClick={() => dropS(i)} aria-label={`Remove ${s.name || "script"}`}>Remove</button></div>
          <textarea aria-label={`${s.name || "Script"} code`} rows={4} value={s.code} maxLength={20000} spellCheck={false} placeholder={"<script src=\"https://…\"></script>"} onChange={(e) => setS(i, { code: e.target.value })} style={{ width: "100%", marginTop: 6, fontFamily: "monospace", fontSize: 12 }} />
          <div className="field" style={{ margin: "6px 0 0" }}><label htmlFor={`scr-p-${s.id}`}>Where it goes</label>
            <select id={`scr-p-${s.id}`} value={s.place} onChange={(e) => setS(i, { place: e.target.value as Script["place"] })}><option value="head">In the &lt;head&gt; (most tracking codes)</option><option value="body">End of the page (chat widgets)</option></select></div>
        </div>))}
        <button type="button" className="btn sm" onClick={addS} disabled={scripts.length >= 20} style={{ marginTop: 8 }}>+ Add a script</button></details>
      <details open><summary>5. Your business (Google and AI assistants read this)</summary>
        <div className="field"><label htmlFor="seo-t">Kind of business</label><select id="seo-t" value={seo.business.type} onChange={(e) => setB("type", e.target.value)}>{types.map((t) => <option key={t} value={t}>{TYPE_NAMES[t] ?? t.replace(/([a-z])([A-Z])/g, "$1 $2")}</option>)}</select></div>
        {field("seo-n", "Business name", seo.business.name, (v) => setB("name", v), { max: 200 })}
        {field("seo-d", "What you do, in one or two sentences", seo.business.description, (v) => setB("description", v), { rows: 2, max: 1200 })}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>{field("seo-ph", "Phone", seo.business.phone, (v) => setB("phone", v))}{field("seo-em", "Email", seo.business.email, (v) => setB("email", v))}</div>
        {field("seo-st", "Street address", seo.business.street, (v) => setB("street", v))}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>{field("seo-c", "Town or city", seo.business.city, (v) => setB("city", v))}{field("seo-r", "County / state", seo.business.region, (v) => setB("region", v))}
          {field("seo-pc", "Postcode", seo.business.postcode, (v) => setB("postcode", v))}{field("seo-co", "Country", seo.business.country, (v) => setB("country", v))}</div>
        {field("seo-h", "Opening hours, one line each", seo.business.hours, (v) => setB("hours", v), { rows: 3, ph: "Mon-Fri 9:00-17:30\nSat 10:00-14:00" })}
        {field("seo-pr", "Price range (optional)", seo.business.priceRange, (v) => setB("priceRange", v), { ph: "££", max: 20 })}
        {field("seo-sa", "Social profiles (one address per line)", seo.business.sameAs, (v) => setB("sameAs", v), { rows: 2, ph: "https://www.instagram.com/yourname" })}
        {tick("seo-faq", "Give the questions and answers from FAQ sections to Google and AI assistants", seo.faq !== false, (v) => setSeo({ ...seo, faq: v }),
          "Made from each page's FAQ (questions ending in ?). Answers still showing [Add your answer] are left out.")}</details>
      <details open><summary>6. Sharing on social media</summary>
        <div className="field"><label htmlFor="seo-img">Picture shown when a page is shared</label>
          <input id="seo-img" type="text" list="seo-imgs" value={seo.shareImage ?? ""} maxLength={500} placeholder="images/cover.jpg or https://…" onChange={(e) => setSeo({ ...seo, shareImage: e.target.value })} spellCheck={false} />
          <datalist id="seo-imgs">{images.map((p) => <option key={p} value={p} />)}</datalist>
          <small className="mut">Facebook, WhatsApp, LinkedIn and X show it with the link. Best 1200 × 630. A page's own share picture (Pages → Details) wins. Needs the website address to work.</small></div></details>
      <details open><summary>7. Moved pages (redirects)</summary>
        <small className="mut">When a published page is renamed or deleted, its old address is added here by itself. Visitors and Google who use the old address are sent to the new page, so you keep your place in search results.</small>
        {moves.length === 0 && <p className="mut" style={{ margin: "8px 0", fontSize: 13 }}>No moved pages.</p>}
        {moves.map((r, i) => (<div key={i} className="seo-scr">
          <div className="field" style={{ margin: 0 }}><label htmlFor={`mv-f-${i}`}>Old address</label>
            <input id={`mv-f-${i}`} type="text" value={r.from} maxLength={300} placeholder="/old-page" onChange={(e) => setR(i, { from: e.target.value })} spellCheck={false} /></div>
          <div className="seo-row" style={{ alignItems: "flex-end", marginTop: 6 }}>
            <div className="field" style={{ margin: 0, flex: "1 1 160px" }}><label htmlFor={`mv-t-${i}`}>Goes to</label>
              <select id={`mv-t-${i}`} value={pages.some((p) => p.path === r.to) ? r.to : /^https:/i.test(r.to) ? r.to : ""} onChange={(e) => setR(i, { to: e.target.value })}>
                {!pages.some((p) => p.path === r.to) && !/^https:/i.test(r.to) && <option value="">Choose a page…</option>}
                {/^https:/i.test(r.to) && <option value={r.to}>{r.to}</option>}
                {pages.map((p) => <option key={p.path} value={p.path}>{pageName(p)}</option>)}</select></div>
            <button type="button" className="btn sm" onClick={() => setSeo({ ...seo, redirects: moves.filter((_, j) => j !== i) })} aria-label={`Remove the move from ${r.from || "this address"}`}>Remove</button></div>
        </div>))}
        <button type="button" className="btn sm" onClick={() => setSeo({ ...seo, redirects: [...moves, { from: "", to: home }] })} disabled={moves.length >= 200} style={{ marginTop: 8 }}>+ Add a moved page</button>
        <small className="mut" style={{ display: "block", marginTop: 6 }}>Takes effect when you publish.</small></details>
      <button className="btn dark" disabled={!!busy}><Save size={14} /> {busy === "Saving…" ? "Saving…" : "Save SEO settings"}</button>
    </form>
    <details open><summary>8. Files for Google and AI search</summary>
      {FILES.map(({ path, what }) => <div key={path} className="seo-file">
        <b>{path}</b> {files[path] === null ? <span className="badge DRAFT">missing</span> : <span className="badge PUBLISHED">ready</span>}
        <p className="mut" style={{ margin: "2px 0 6px", fontSize: 12.5 }}>{what}</p>
        {open === path ? <>
          <textarea aria-label={`Edit ${path}`} rows={10} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} style={{ width: "100%", fontFamily: "ui-monospace,monospace", fontSize: 12 }} />
          <div className="seo-row"><button type="button" className="btn dark sm" disabled={!!busy} onClick={async () => { if (await send({ op: "file", path, content: text }, "Saving…", `${path} saved.`)) setOpen(null); }}><Save size={13} /> Save</button>
            <button type="button" className="btn sm" onClick={() => setOpen(null)}>Cancel</button></div></>
        : <>{files[path] !== null && <pre>{files[path]}</pre>}
          {path === "robots.txt" && <label style={{ display: "flex", gap: 6, fontSize: 12.5, margin: "4px 0" }}><input type="checkbox" checked={blockAi} onChange={(e) => setBlockAi(e.target.checked)} /> Ask AI training crawlers (GPTBot, Google-Extended, CCBot) to stay away</label>}
          <div className="seo-row">
            <button type="button" className="btn sm" disabled={!!busy} onClick={() => void send({ op: "generate", path, blockAi }, "Making…", `${path} made from your pages.`)}><RefreshCw size={13} /> {files[path] === null ? "Make it" : "Make it again"}</button>
            {files[path] !== null && <button type="button" className="btn sm" onClick={() => { setText(files[path] ?? ""); setOpen(path); }}>Edit by hand</button>}
            {files[path] !== null && <button type="button" className="btn sm" aria-label={`Remove ${path}`} disabled={!!busy} onClick={async () => { if ((await ask(`Remove ${path}? You can bring it back from History.`))) void send({ op: "remove", path }, "Removing…", `${path} removed.`); }}><Trash2 size={13} /></button>}
          </div></>}
      </div>)}
      <p className="mut" style={{ fontSize: 12, margin: "6px 0 0" }}>The files and settings go live with the next Publish or Republish. Page titles, descriptions and share pictures are set per page in Pages → Details.</p></details>
  </div>);
}
