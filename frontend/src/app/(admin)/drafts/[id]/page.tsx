"use client";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Files, History, Link2, Palette, PencilLine, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import { api, useToast } from "@/components/ui";
import { Preview, type DFile, type EditMsg, type PreviewHandle, type Selection } from "@/components/DraftPreview";
import { DraftInspector } from "@/components/DraftInspector";
import { useSections } from "@/components/useSections";
import { DraftTextEditor, type DraftFields } from "@/components/DraftTextEditor";
import { AddSection } from "@/components/AddSection";
import { EditorTopBar } from "@/components/EditorTopBar";
import { AiPanel, type AiPanelHandle } from "@/components/AiPanel";
import { FlyPanel, PagesPanel, SitePreview } from "@/components/EditorPanels";
import { useClickEdit } from "@/components/DraftClickEdit";
import { DraftHistory } from "@/components/DraftHistory";
import { DraftImages } from "@/components/DraftImages";
import { DraftStyles } from "@/components/DraftStyles";
import { DraftBrandStyles } from "@/components/DraftBrandStyles";
import { DraftPages } from "@/components/DraftPages";
import { DraftSeo } from "@/components/DraftSeo";
import { DraftConnections } from "@/components/DraftConnections";
import { AnimationPanel } from "@/components/AnimationPanel";
import { BuildReport } from "@/components/BuildReport";
import { BlankPicturesBanner, DraftCheck, RepairBanner } from "@/components/DraftCheck";
import { ask } from "@/components/Confirm";

/** One click: the AI audits the page against the anti-AI-look rules (labels over headings, icon-circle grids, stat strips, invented logos, filler words, brackets) and fixes them. */
const LESS_AI = "Review the whole website as a strict human editor and remove everything that makes it look or read as AI-made: labels or pills above headings, identical icon-in-circle feature grids, strips of big numbers or words over small labels, invented logos, emoji or typed glyphs used as icons, gradient text, nested cards, fade-in on every section, filler words (welcome to, journey, elevate, seamless, vibrant, passionate), invented facts, quotes or statistics, square brackets or placeholder text, and links to #. Keep the real content and the layout; vary the rhythm between sections; make every heading name a real thing and every button a verb plus what the visitor gets.";


/** The complete polish, in the order a careful editor would do it: every skill area, the latest rules, phones, animation, and last of all a strict check that the content is really this client's. */
const FULL_POLISH = "Run a full check and polish of the whole website, in this order, fixing everything you find while keeping the real content and the layout. (1) Apply every design skill in your instructions: typography, colour, layout and spacing, page sections, imagery and icons, accessibility, SEO and sharing details, forms and edge cases, and the anti-AI-slop and copy rules. (2) Apply the latest rules and remove anything that still looks like a template or like AI output. (3) Make it fully responsive: check 360, 390, 768, 1024 and 1440 pixels, no sideways scroll, 44px tap targets, readable type, a working mobile menu. (4) Make it ALIVE with the complete motion system: a hero load sequence, varied staggered scroll reveals (visible without JavaScript), ambient hero motion, parallax on the hero picture, counters for supplied numbers, a header that reacts to scrolling, hover and press feedback on every button and card, a sliding mobile menu, all at 60fps and with reduced motion respected; if a reference animation exists, match its kinds, timings and easing. (5) LAST, re-read the client brief and make the website really theirs: every name, place, time, number, address and claim must come from the brief (replace or remove anything invented or left over from a reference), every heading names a real thing, every button says what the visitor gets, and the pages and menu match the pages the client asked for. Do not add pictures or words that are not from the brief.";
type Q = { key: string; label: string; type: "text" | "textarea" | "color" | "list"; default: string; required: boolean; help: string };
type Draft = { id: string; name: string; kind: "template" | "ai"; source: { template?: string; answers?: Record<string, string>; brief?: Record<string, unknown>; clone?: { url?: string; pages?: number; assets?: number; at?: string } }; files: DFile[]; websiteId: string | null; textFields?: DraftFields };

/** The workspace for one draft: look at it, change it, and only at the end connect GitHub and publish. */
export default function DraftPage() {
  const { id } = useParams<{ id: string }>(); const router = useRouter(); const { toast, el } = useToast();
  const [d, setD] = useState<Draft | null>(null); const [qs, setQs] = useState<Q[]>([]); const [ans, setAns] = useState<Record<string, string>>({}); const [name, setName] = useState("");
  const [page, setPage] = useState("index.html"); const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [saved, setSaved] = useState("");
  const [feedback, setFeedback] = useState(""); const [repo, setRepo] = useState(""); const [branch, setBranch] = useState("main"); const [domain, setDomain] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onClickSaved = useCallback((files: DFile[], textFields: DraftFields) => setD((x) => (x ? { ...x, files, textFields: textFields ?? x.textFields } : x)), []);
  const click = useClickEdit({ draftId: id, files: d?.files ?? [], textFields: d?.textFields, page, onSaved: onClickSaved, toast });
  const secs = useSections(id, page, d?.files);
  const [addAfter, setAddAfter] = useState<number | null>(null); const [addGen, setAddGen] = useState(false); const [addStart, setAddStart] = useState<"sections" | "elements" | "livefeed">("sections");
  const [pubOpen, setPubOpen] = useState(false); const [previewOpen, setPreviewOpen] = useState(false); const aiRef = useRef<AiPanelHandle>(null);
  const clickEdit = click.onEdit;
  const [sel, setSel] = useState<Selection | null>(null);
  const [tab, setTab] = useState<"" | "edit" | "pages" | "page" | "seo" | "connect" | "history">("");
  const [stylesRun, setStylesRun] = useState<{ index: number; nonce: number } | null>(null);
  const prev = useRef<PreviewHandle>(null);
  // The Ask AI panel can be closed like Wix's Aria (the page gets the room); "Ask AI" anywhere opens it again. Remembered in this browser.
  const [aiOpen, setAiOpen] = useState(true);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { try { if (localStorage.getItem("ed-ai-open") === "0") setAiOpen(false); } catch { /* storage may be blocked */ } }, []);
  const setAiPanel = useCallback((open: boolean) => { setAiOpen(open); try { localStorage.setItem("ed-ai-open", open ? "1" : "0"); } catch { /* storage may be blocked */ } }, []);
  const openAi = useCallback((text?: string) => { setAiPanel(true); setTimeout(() => { if (text) aiRef.current?.prefill(text); else aiRef.current?.focus(); }, 60); }, [setAiPanel]);
  // What the preview reports: a click selects (the right-hand panel then shows only what fits it), a double-click edit saves text, the + bar opens the add picker.
  type SecAct = "up" | "down" | "duplicate" | "hide" | "show" | "delete" | "copy" | "cut" | "paste";
  const secAct = useCallback(async (index: number, action: SecAct) => {
    // Copy and cut keep the section's place (page, position and fingerprint) on a clipboard that survives switching pages; paste puts
    // it below the chosen section, on this page or another. The server refuses when the original changed since it was copied.
    if (action === "copy" || action === "cut") {
      const s = secs?.[index]; const clip = { page, index, hash: s?.hash, label: s?.label ?? "section", cut: action === "cut" };
      try { sessionStorage.setItem(`ed-clip-${id}`, JSON.stringify(clip)); } catch { /* storage may be blocked */ }
      toast(action === "cut" ? `Cut “${clip.label}”. Press Paste on the section it should go below.` : `Copied “${clip.label}”. Press Paste on the section it should go below.`); return;
    }
    if (action === "paste") {
      let clip: { page: string; index: number; hash?: string; label: string; cut: boolean } | null = null;
      try { clip = JSON.parse(sessionStorage.getItem(`ed-clip-${id}`) ?? "null"); } catch { clip = null; }
      if (!clip) { toast("Copy or cut a section first, then press Paste on the section it should go below."); return; }
      api(`/api/v1/admin/drafts/${id}/element`, { method: "PUT", body: { op: "paste", from: { page: clip.page, index: clip.index, hash: clip.hash }, page, after: index, cut: clip.cut } })
        .then((r) => { onClickSaved(r.files, r.textFields); setSel(null); toast(clip!.cut ? "Section moved here" : "Section pasted"); if (clip!.cut) try { sessionStorage.removeItem(`ed-clip-${id}`); } catch { /* ignore */ } })
        .catch((e) => toast((e as Error).message));
      return;
    }
    if (action === "delete" && !(await ask("Delete this section from the page? You can bring it back from History."))) return;
    const done: Record<string, string> = { up: "Moved up", down: "Moved down", duplicate: "Section duplicated", hide: "Section hidden", show: "Section shown", delete: "Section deleted" };
    api(`/api/v1/admin/drafts/${id}/element`, { method: "PUT", body: { op: "section", page, index, action } })
      .then((r) => { onClickSaved(r.files, r.textFields); setSel(null); toast(done[action] ?? "Saved"); })
      .catch((e) => toast((e as Error).message));
  }, [id, page, secs, onClickSaved, toast]);
  const onPreviewEdit = useCallback((m: EditMsg) => {
    if (m.type === "addAfter") setAddAfter(m.index);
    else if (m.type === "float") { if (m.action === "ai") openAi(); else setTab("edit"); }
    else if (m.type === "move") {
      // an element dragged to another place among its neighbours (the paths after it change, so the selection is let go)
      api(`/api/v1/admin/drafts/${id}/element`, { method: "PUT", body: { op: "move", page, path: m.path, tags: m.tags, to: m.to } })
        .then((r) => { onClickSaved(r.files, r.textFields); setSel(null); toast("Moved"); }).catch((e) => toast((e as Error).message));
    }
    else if (m.type === "moveInto") {
      // an element dropped into a box elsewhere on the page (a picture moved into a card of another section)
      api(`/api/v1/admin/drafts/${id}/element`, { method: "PUT", body: { op: "moveInto", page, path: m.path, tags: m.tags, toPath: m.toPath, toTags: m.toTags, at: m.at } })
        .then((r) => { onClickSaved(r.files, r.textFields); setSel(null); toast("Moved"); }).catch((e) => toast((e as Error).message));
    }
    else if (m.type === "imgpos") {
      // a picture moved inside its frame by pressing and dragging it on the page
      api(`/api/v1/admin/drafts/${id}/element`, { method: "PUT", body: { op: "style", page, path: m.path, tags: m.tags, props: { [m.prop]: m.value, ...(m.fit ? { objectFit: m.fit } : {}) } } })
        .then((r) => { onClickSaved(r.files, r.textFields); toast("Picture adjusted"); }).catch((e) => toast((e as Error).message));
    }
    else if (m.type === "geom") {
      // an icon or vector resized or moved with its handles (or the arrow keys): saved as inline width/height/left/top, one History step
      api(`/api/v1/admin/drafts/${id}/geometry`, { method: "PUT", body: { page, path: m.path, tags: m.tags, props: m.props } })
        .then((r) => { onClickSaved(r.files, r.textFields); toast("Vector adjusted"); }).catch((e) => toast((e as Error).message));
    }
    else if (m.type === "secAction") secAct(m.index, m.action);
    else if (m.type === "select") setSel(m);
    else if (m.type === "deselect") setSel(null);
    else clickEdit(m);
  }, [clickEdit, secAct, id, page, onClickSaved, toast, openAi]);
  const closeTab = useCallback(() => setTab(""), []);
  const clearSel = useCallback(() => { setSel(null); prev.current?.post({ elClear: true }); }, []);
  const goPage = (p: string) => { setSel(null); setPage(p); };
  // A page that no longer exists (deleted, renamed, or removed by Undo) must not stay open in the preview.
  const missing = !!d && !d.files.some((f) => f.path === page);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (missing && d) { const next = d.files.find((f) => f.path === "index.html") ?? d.files.find((f) => /\.html?$/i.test(f.path)); if (next) { setSel(null); setPage(next.path); } } }, [missing, d]);
  // A change that moves or removes parts of the page makes the old selection point at the wrong thing, so the panel lets go of it.
  const onApplied = useCallback((files: DFile[], textFields: DraftFields) => onClickSaved(files, textFields), [onClickSaved]);

  const reload = async () => { const x: Draft = await api(`/api/v1/admin/drafts/${id}`); setD(x); return x; };
  useEffect(() => { (async () => { try {
    const x = await reload(); setName(x.name); setAns(x.source.answers ?? {});
    if (x.kind === "template") { const all = await api("/api/v1/admin/templates"); setQs(all.find((t: { slug?: string; questions?: Q[] }) => t.slug === x.source.template)?.questions ?? []); }
  } catch (e) { setErr((e as Error).message); } })(); }, [id]); // eslint-disable-line

  /** A template draft is built again after every change, so the preview follows what the person types. */
  const change = (patch: { answers?: Record<string, string>; name?: string }) => {
    if (patch.answers) setAns(patch.answers); if (patch.name !== undefined) setName(patch.name);
    if (timer.current) clearTimeout(timer.current); setSaved("Saving…");
    timer.current = setTimeout(async () => { try { const r = await api(`/api/v1/admin/drafts/${id}`, { method: "PUT", body: { answers: patch.answers ?? ans, name: (patch.name ?? name).trim().length >= 2 ? (patch.name ?? name) : undefined } });
      setD((x) => (x ? { ...x, files: r.files ?? x.files, name: patch.name ?? x.name } : x)); setSaved("Saved"); setErr(""); } catch (e) { setSaved(""); setErr((e as Error).message); } }, 700);
  };
  // true when it worked, otherwise the reason in plain words (the Ask AI panel shows it in its own conversation)
  const applyChange = async (text: string = feedback, rid?: string): Promise<true | string> => { if (!d) return "The draft is not loaded yet."; setErr(""); setBusy("The AI is changing your website. This takes 1 to 3 minutes…");
    try { const r = await api("/api/v1/admin/ai/generate", { method: "POST", body: { brief: d.source.brief ?? { name: d.name.slice(0, 80), kind: "Website", about: `The existing website "${d.name.slice(0, 60)}". Keep its real content, its pages and its design; change only what is asked.` }, previous: { files: d.files.filter((f) => !f.b64), feedback: text }, ...(rid ? { rid } : {}) } });
      await api(`/api/v1/admin/drafts/${id}`, { method: "PUT", body: { files: r.files, label: `AI: ${text.trim().slice(0, 70)}` } }); await reload(); setFeedback(""); toast("Changed"); return true; } catch (e) { const m = (e as Error).message || "The AI did not answer."; if (!/^Stopped/.test(m)) setErr(m); return m; } finally { setBusy(""); } };
  // the publish check's problems (placeholders, contact fallback, broken links, a page still being built): shown as a list, with "Publish anyway"
  const [pubProblems, setPubProblems] = useState<{ id: string; page?: string; message: string }[]>([]);
  const publish = async (force = false) => { setErr(""); setBusy("Publishing…");
    try { await api(`/api/v1/admin/drafts/${id}/publish`, { method: "POST", body: { gitRepo: repo, gitBranch: branch || "main", domain, force } }); setPubProblems([]); toast(`${name} is now a website`); router.push("/websites"); }
    catch (e) { const p = (e as { data?: { problems?: { id: string; page?: string; message: string }[] } }).data?.problems; setPubProblems(p ?? []); setErr((e as Error).message); setBusy(""); } };

  if (!d) return err ? <p className="err-text">{err}</p> : <div className="skel" aria-busy="true"><div /><div /><div /></div>;
  return (<>
    <div className="head"><div><h1>{d.name}</h1><p>{d.source.clone ? "Cloned from reference" : d.kind === "ai" ? "Made with AI" : "From a template"} · change anything, nothing is published until the last step.</p></div><Link className="btn" href="/drafts"><ArrowLeft size={15} /> All drafts</Link></div>
    <BuildReport draftId={id} source={d.source as Parameters<typeof BuildReport>[0]["source"]} />
    {d.kind === "ai" && <BlankPicturesBanner draftId={id} files={d.files} onApplied={(f, t) => { onApplied(f, t); clearSel(); }} />}
    <RepairBanner draftId={id} files={d.files} isClone={!!d.source.clone} onApplied={(f, t) => { onApplied(f, t); clearSel(); }} />
    {busy && <div className="card" role="status" style={{ marginBottom: 14 }}><b>{busy}</b><div className="skel" aria-busy="true" style={{ marginTop: 10 }}><div /></div></div>}
    <style>{`.ed3{display:grid;grid-template-columns:340px minmax(0,1fr) 330px;gap:16px;align-items:start}.ed3>.ed-page{order:1}.ed3>.ed-tools{order:0;display:grid!important;grid-template-columns:64px minmax(0,1fr);align-items:start}.ed3>.ed-tools>*:not(.ed-rail){grid-column:2}.ed3>.ed-pub{order:2}.ed-rail{grid-column:1;grid-row:1/span 20;position:sticky;top:8px;display:flex;flex-direction:column;gap:4px;padding:6px;border:1px solid var(--line);border-radius:16px;background:var(--card)}.ed-rail-btn{position:relative;display:grid;justify-items:center;gap:3px;padding:9px 2px;border:0;border-radius:12px;background:none;color:var(--muted);font:600 10.5px system-ui,sans-serif;cursor:pointer}.ed-rail-btn:hover{background:var(--panel);color:var(--ink)}.ed-rail-btn.on{background:var(--peach);color:var(--orange)}.ed-rail-btn i{position:absolute;top:6px;right:10px;width:7px;height:7px;border-radius:50%;background:var(--orange)}.ed3.rail-only{grid-template-columns:72px minmax(0,1fr) 330px}.ed3.rail-only>.ed-tools{grid-template-columns:64px!important}.ed3.rail-only>.ed-tools>*:not(.ed-rail):not(.ed-sticky){display:none}.ed3.rail-only>.ed-tools{display:block!important}.ed3.rail-only.no-ai{grid-template-columns:72px minmax(0,1fr)}.ed-sticky{position:sticky;top:8px;z-index:15}
.ed-fly{position:absolute;left:76px;top:0;width:min(360px,78vw);max-height:calc(100vh - 24px);display:flex;flex-direction:column;background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:0 18px 48px rgba(0,0,0,.18);overflow:hidden}
.ed-fly-h{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--line)}.ed-fly-h b{font-size:15px}.ed-fly-h button{margin-left:auto;width:28px;height:28px;display:grid;place-items:center;border:0;border-radius:50%;background:var(--panel,#f2f2f2);cursor:pointer;color:var(--ink)}
.ed-fly-b{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;padding:12px;display:flex;flex-direction:column;gap:12px}.ed-fly-b>*{flex-shrink:0}.ed-fly-b>.card{box-shadow:none;border:1px solid var(--line);margin:0}.ed-fly-f{padding:12px;border-top:1px solid var(--line)}@media(max-width:1280px){.ed3{grid-template-columns:340px minmax(0,1fr)}.ed3.rail-only{grid-template-columns:72px minmax(0,1fr)}.ed3>.ed-pub{order:3;grid-column:1/-1;position:static!important}}@media(max-width:900px){.ed3{grid-template-columns:minmax(0,1fr)}.ed3>.ed-tools{order:2}}.ed2{display:grid;grid-template-columns:minmax(0,1fr) 350px;gap:18px;align-items:start}`}</style>
    {d.kind === "ai" && <EditorTopBar draftId={id} files={d.files} page={page} sel={sel} secs={secs} published={!!d.websiteId} onApplied={onClickSaved} toast={toast}
      onAdd={(what) => { setAddGen(false); setAddStart(what); setAddAfter(sel?.sec ? sel.sec.index : -1); }} onPages={() => setTab("pages")} onMore={() => setTab("edit")} onSeo={() => setTab("seo")} onConnect={() => { setTab(""); setAddGen(false); setAddStart("livefeed"); setAddAfter(sel?.sec ? sel.sec.index : -1); }} onDesign={() => setTab("page")} onHistory={() => setTab("history")} onInbox={() => router.push(`/drafts/${id}/inbox`)}
      onAskAi={() => openAi()} onPublish={() => (d.websiteId ? router.push("/websites") : setPubOpen(true))}
      onEditText={() => prev.current?.post({ elStartEdit: true })} onSelectSection={() => prev.current?.post({ elSelect: "section" })} onClear={clearSel}
      secAct={secAct} chooseImage={click.chooseImage} editVector={click.editVector} onPreview={() => setPreviewOpen(true)} />}
    {previewOpen && <SitePreview files={d.files} start={page} draftId={id} onClose={() => setPreviewOpen(false)} />}
    {/* With the Ask AI panel closed, a round AI button floats in the corner (our own take on Wix's Aria bubble): it shows what is selected and opens the panel. */}
    {d.kind === "ai" && !aiOpen && <button type="button" className="ai-fab" onClick={() => openAi()} aria-label={sel ? "Ask AI about the selected part" : "Ask AI"}>
      <style>{`.ai-fab{position:fixed;right:28px;bottom:28px;z-index:40;display:flex;align-items:center;gap:0;height:58px;min-width:58px;padding:0 17px;border:0;border-radius:999px;cursor:pointer;color:#fff;
background:conic-gradient(from 210deg,#f26f2c,#ff9a5a,#e8501a,#f26f2c);box-shadow:0 10px 30px -6px rgba(242,111,44,.55),inset 0 0 0 1px rgba(255,255,255,.25);transition:gap .2s,padding .2s,transform .15s}
.ai-fab::before{content:"";position:absolute;inset:-6px;border-radius:inherit;border:2px solid rgba(242,111,44,.35);animation:aifab 2.4s ease-out infinite}
.ai-fab span{max-width:0;overflow:hidden;white-space:nowrap;font:650 14px system-ui,sans-serif;transition:max-width .25s}
.ai-fab:hover,.ai-fab:focus-visible{gap:8px;transform:translateY(-2px)}.ai-fab:hover span,.ai-fab:focus-visible span{max-width:220px}
.ai-fab i{position:absolute;top:-4px;right:-4px;padding:2px 7px;border-radius:999px;background:var(--dark);color:#fff;font:700 10.5px system-ui,sans-serif;font-style:normal}
@keyframes aifab{0%{transform:scale(.92);opacity:.9}100%{transform:scale(1.25);opacity:0}}@media(prefers-reduced-motion:reduce){.ai-fab::before{animation:none}}`}</style>
      <Sparkles size={24} aria-hidden="true" /><span>{sel ? "Ask AI about this" : "Ask AI"}</span>{sel && <i aria-hidden="true">{{ text: "Text", image: "Picture", svg: "Icon", video: "Video", block: "Block" }[sel.kind]}</i>}
    </button>}
    <div className={d.kind === "ai" ? "ed3 rail-only" + (aiOpen ? "" : " no-ai") : "ed2"}>
      <div className="ed-page">
        <Preview ref={prev} files={d.files} page={page} setPage={goPage} editable={d.kind === "ai"} onEdit={onPreviewEdit} sections={secs} highlight={sel ? { path: sel.path, tags: sel.tags, kind: sel.kind } : null} />
      </div>
      <div className="ed-tools" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {d.kind === "template" ? <div className="card"><h2 style={{ marginTop: 0 }}>Customise <small className="mut" style={{ fontWeight: 400 }}>{saved}</small></h2>
          <div className="field"><label htmlFor="dn">Website name</label><input id="dn" type="text" value={name} onChange={(e) => change({ name: e.target.value })} /></div>
          {qs.map((q) => (<div className="field" key={q.key}><label htmlFor={"q-" + q.key}>{q.label}{q.required && " *"}</label>
            {q.type === "textarea" || q.type === "list" ? <textarea id={"q-" + q.key} rows={q.type === "list" ? 4 : 3} value={ans[q.key] ?? q.default} onChange={(e) => change({ answers: { ...ans, [q.key]: e.target.value } })} />
              : q.type === "color" ? <input id={"q-" + q.key} type="color" value={/^#[0-9a-f]{6}$/i.test(ans[q.key] ?? q.default) ? (ans[q.key] ?? q.default) : "#2563eb"} onChange={(e) => change({ answers: { ...ans, [q.key]: e.target.value } })} style={{ width: 70, height: 40, padding: 2 }} />
              : <input id={"q-" + q.key} type="text" value={ans[q.key] ?? q.default} onChange={(e) => change({ answers: { ...ans, [q.key]: e.target.value } })} />}
            {q.type === "list" && <small>One item per line.</small>}</div>))}
          {!qs.length && <p className="mut">This design has no questions. Change the text after publishing, in the page editor.</p>}</div>
        : <>
          <div className="ed-sticky">
          <div role="tablist" aria-label="Editor tools" aria-orientation="vertical" className="ed-rail">
            {([["edit", "Settings", PencilLine], ["pages", "Pages", Files], ["page", "Design", Palette], ["seo", "SEO", Search], ["connect", "Connect", Link2], ["history", "History", History]] as const).map(([k, l, I]) => <button key={k} type="button" role="tab" aria-selected={tab === k} title={l} onClick={() => setTab((t) => (t === k ? "" : k))} className={"ed-rail-btn" + (tab === k ? " on" : "")}><I size={18} aria-hidden="true" /><span>{l}</span>{k === "edit" && sel ? <i aria-hidden="true" /> : null}</button>)}
            <button type="button" title="Add a section" onClick={() => { setAddGen(false); setAddAfter(sel?.sec ? sel.sec.index : -1); }} className="ed-rail-btn"><Plus size={18} aria-hidden="true" /><span>Add</span></button>
          </div>
          {/* The panels float over the page like Wix's (the page keeps its full width); Escape or ✕ closes them. */}
          {tab === "edit" && <FlyPanel title={sel ? { text: "Text", image: "Picture", svg: "Icon", video: "Video", block: "Block" }[sel.kind] + " settings" : "Settings"} onClose={closeTab}>
            <DraftInspector key={sel ? `${page}:${sel.kind}:${sel.path.join(".")}` : "none"} draftId={id} files={d.files} page={page} pages={d.files.filter((f) => /\.html?$/i.test(f.path)).map((f) => f.path)} sel={sel} secs={secs}
              reference={(d.source as { reference?: { name: string; creator?: string | null; url: string } }).reference ?? null} onApplied={(f, t) => { onApplied(f, t); }}
              onNear={(mode) => prev.current?.post({ elSelect: mode })} actions={{ saveText: click.saveText, chooseImage: click.chooseImage, editVector: click.editVector }}
              onStyles={(index) => setStylesRun({ index, nonce: Date.now() })} onAdd={(index) => setAddAfter(index)} onClear={clearSel} />
            <AnimationPanel draftId={id} files={d.files} page={page} sel={sel} onApplied={onApplied} onPreview={(m) => prev.current?.post(m)} /></FlyPanel>}
          {tab === "pages" && <PagesPanel files={d.files} page={page} onOpen={(p) => goPage(p)} onClose={closeTab}
            manage={<DraftPages draftId={id} page={page} files={d.files} published={!!d.websiteId} onApplied={(f, t) => { onApplied(f, t); clearSel(); }} onOpen={(p) => { goPage(p); }} onRenamed={(from, to) => { if (page === from) goPage(to); }} />} />}
          {tab === "page" && <FlyPanel title="Design" onClose={closeTab} footer={<div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><a className="btn sm" href={`/api/v1/admin/drafts/${id}/export`} download title="All the website's files: pages, styles, scripts, pictures, fonts"><Download size={14} /> Download ZIP</a>
            <button className="btn danger sm" onClick={async () => { if (!(await ask(`Delete the draft “${d.name}”?`))) return; try { await api(`/api/v1/admin/drafts/${id}`, { method: "DELETE" }); router.push("/drafts"); } catch (e) { setErr((e as Error).message); } }}><Trash2 size={14} /> Delete draft</button></div>}>
            <DraftCheck draftId={id} files={d.files} canRebuild={!d.source.clone} onApplied={(f, t) => { onApplied(f, t); clearSel(); }} onPolishPrompt={() => openAi(FULL_POLISH)} />
            <DraftStyles draftId={id} files={d.files} page={page} secs={secs} onApplied={onClickSaved} />
            <DraftBrandStyles draftId={id} files={d.files} onApplied={onClickSaved} />
            <DraftImages draftId={id} files={d.files} onDone={onClickSaved} />
            {d.textFields && <DraftTextEditor draftId={id} textFields={d.textFields} activePath={page} onSaved={(files, textFields) => setD((x) => (x ? { ...x, files, textFields } : x))} />}</FlyPanel>}
          {tab === "seo" && <FlyPanel title="SEO and AI search" onClose={closeTab}><DraftSeo draftId={id} onApplied={onClickSaved} /></FlyPanel>}
          {tab === "connect" && <FlyPanel title="Connections and live feeds" onClose={closeTab}><DraftConnections draftId={id} onAddFeed={() => { setTab(""); setAddGen(false); setAddStart("livefeed"); setAddAfter(sel?.sec ? sel.sec.index : -1); }} /></FlyPanel>}
          {tab === "history" && <FlyPanel title="History" onClose={closeTab}><DraftHistory draftId={id} files={d.files} onMoved={(f, t) => { onClickSaved(f, t); clearSel(); }} /></FlyPanel>}
          </div>
          {stylesRun && <DraftStyles key={stylesRun.nonce} draftId={id} files={d.files} page={page} secs={secs} onApplied={(f, t) => { onApplied(f, t); clearSel(); }} autoRun={stylesRun.index} />}</>}
      </div>
      {d.kind === "ai" ? (aiOpen ? <div className="ed-pub" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {err && !pubProblems.length && !pubOpen && <p className="err-text" role="alert" style={{ margin: 0 }}>{err}</p>}
        <AiPanel ref={aiRef} draftId={id} page={page} sel={sel} secs={secs} busy={!!busy} onApplied={onClickSaved} onClearSel={clearSel} wholeSite={(t, rid) => applyChange(t, rid)}
          presets={[{ label: "Make it look less AI-made", text: LESS_AI }, { label: "Full check and polish", text: FULL_POLISH }, { label: "Bigger, bolder hero", text: "Make the first section bigger and bolder, with a stronger headline and one clear button." }]}
          onClose={() => setAiPanel(false)} onSectionAction={(index, action) => secAct(index, action)} />
      </div> : err && !pubProblems.length && !pubOpen ? <p className="err-text" role="alert" style={{ gridColumn: "1 / -1", margin: 0 }}>{err}</p> : null) : <div style={{ display: "contents" }}>
        {d.websiteId ? <div className="card"><h2 style={{ marginTop: 0 }}>Published</h2><p className="mut">This draft is already a website.</p><Link className="btn dark" href="/websites">Open Websites</Link></div>
        : <form className="card" onSubmit={(e) => { e.preventDefault(); publish(); }}><h2 style={{ marginTop: 0 }}>Last step: publish</h2>
          <p className="mut" style={{ marginTop: -4 }}>Connect an empty GitHub repository. The files are saved there and the website joins your CMS.</p>
          <div className="field"><label htmlFor="p-r">GitHub repository (new, empty)</label><input id="p-r" type="text" required value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="Hensalin/my-website" autoComplete="off" spellCheck={false} /></div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 8 }}><div className="field"><label htmlFor="p-b">Branch</label><input id="p-b" type="text" value={branch} onChange={(e) => setBranch(e.target.value)} /></div>
            <div className="field"><label htmlFor="p-d">Live address</label><input id="p-d" type="text" value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="optional" /></div></div>
          <button className="btn dark" disabled={!!busy}>Connect GitHub and publish</button>
          {pubProblems.length > 0 && <div className="err-text" role="alert" style={{ marginTop: 10, fontSize: 13 }}><b>Not ready to publish yet:</b>
            <ul style={{ margin: "4px 0 8px 18px" }}>{pubProblems.slice(0, 15).map((p) => <li key={p.id + (p.page ?? "") + p.message}>{p.page ? `${p.page}: ` : ""}{p.message}</li>)}</ul>
            <button type="button" className="btn sm" disabled={!!busy} onClick={async () => { if ((await ask(`Publish anyway, with ${pubProblems.length} problem(s) still open? Visitors will see them.`))) void publish(true); }}>Publish anyway</button></div>}</form>}
        {err && !pubProblems.length && <p className="err-text" role="alert">{err}</p>}
      </div>}
    </div>{click.ui}
    {addAfter !== null && <AddSection key={addStart} draftId={id} activePath={page} files={d.files} sections={secs} presetAfter={addAfter < 0 ? null : addAfter} startGen={addGen} startOn={addStart} onAdded={onClickSaved} onClose={() => { setAddAfter(null); setAddGen(false); setAddStart("sections"); }} />}
    {pubOpen && d.kind === "ai" && !d.websiteId && <div role="dialog" aria-modal="true" aria-labelledby="pub-h" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", zIndex: 50, display: "grid", placeItems: "center", padding: 16 }} onClick={(e) => { if (e.target === e.currentTarget) setPubOpen(false); }} onKeyDown={(e) => { if (e.key === "Escape") setPubOpen(false); }}>
      <form className="card" style={{ width: "min(480px, 100%)" }} onSubmit={(e) => { e.preventDefault(); publish(); }}>
        <div style={{ display: "flex", alignItems: "center" }}><h2 id="pub-h" style={{ margin: 0 }}>Publish your website</h2><button type="button" onClick={() => setPubOpen(false)} aria-label="Close" style={{ marginLeft: "auto", width: 32, height: 32, borderRadius: "50%", border: 0, background: "var(--soft, #f3f4f6)", cursor: "pointer" }}>✕</button></div>
        <p className="mut">Connect an empty GitHub repository. The files are saved there and the website joins your CMS.</p>
        <div className="field"><label htmlFor="p-r">GitHub repository (new, empty)</label><input id="p-r" type="text" required autoFocus value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="Hensalin/my-website" autoComplete="off" spellCheck={false} /></div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 8 }}><div className="field"><label htmlFor="p-b">Branch</label><input id="p-b" type="text" value={branch} onChange={(e) => setBranch(e.target.value)} /></div>
          <div className="field"><label htmlFor="p-d">Live address</label><input id="p-d" type="text" value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="optional" /></div></div>
        <button className="btn dark" disabled={!!busy}>{busy === "Publishing…" ? "Publishing…" : "Connect GitHub and publish"}</button>
        {pubProblems.length > 0 && <div className="err-text" role="alert" style={{ marginTop: 10, fontSize: 13 }}><b>Not ready to publish yet:</b>
          <ul style={{ margin: "4px 0 8px 18px" }}>{pubProblems.slice(0, 15).map((p) => <li key={p.id + (p.page ?? "") + p.message}>{p.page ? `${p.page}: ` : ""}{p.message}</li>)}</ul>
          <button type="button" className="btn sm" disabled={!!busy} onClick={async () => { if ((await ask(`Publish anyway, with ${pubProblems.length} problem(s) still open? Visitors will see them.`))) void publish(true); }}>Publish anyway</button></div>}
        {err && !pubProblems.length && <p className="err-text" role="alert">{err}</p>}
      </form></div>}{el}</>);
}
