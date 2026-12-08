"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Home, Monitor, Plus, Settings2, Smartphone, Tablet, X } from "lucide-react";
import { Preview, srcDoc, type DFile } from "@/components/DraftPreview";
import { Thumb } from "@/components/Thumb";
import { api } from "@/components/ui";

/* Preview's frame is sandboxed with no address of its own, and browsers may refuse any request it makes. So with Test forms on, a form there
   hands what was typed to the editor page (this shim stands in for fetch, for the CMS form address only), and the editor sends it and passes the answer back. */
const FORM_RELAY = String.raw`<script>(function(){var n=0,w={},F=window.fetch;window.fetch=function(u,o){if(typeof u==='string'&&/\/api\/v1\/forms\/[\w.-]+$/.test(u)&&o&&o.body instanceof FormData){var id=++n,e=[];o.body.forEach(function(v,k){if(typeof v==='string')e.push([k,v]);});return new Promise(function(res){w[id]=res;parent.postMessage({cmsForm:{id:id,url:u,entries:e}},'*');});}return F.apply(this,arguments);};
addEventListener('message',function(ev){var d=ev.data&&ev.data.cmsFormReply;if(d&&w[d.id]){w[d.id]({ok:d.ok,status:d.status,json:function(){return Promise.resolve(d.body);}});delete w[d.id];}});})();</script>`;
const nameOf = (f: string) => { const b = f.replace(/\.html?$/i, "").split("/").pop() ?? f; return b === "index" ? "Home" : b.replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase()); };

/** A Wix-style floating panel over the page: a title, a close button, and its content scrolling inside. */
export function FlyPanel({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target as HTMLElement)?.closest?.("input,textarea,select")) onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  // The panel stays next to the icon bar and never runs past the bottom of the window, so all of its content can be scrolled to
  // (placed below the bar it could reach past the end of the page, and its last part could not be reached).
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current; const rail = el?.parentElement?.querySelector<HTMLElement>(".ed-rail"); if (!el || !rail) return;
    const place = () => {
      if (getComputedStyle(rail).position !== "sticky") { el.style.cssText = ""; return; }   // small screens: the panel stays in the flow
      const r = rail.getBoundingClientRect(); const top = Math.max(8, r.top);
      el.style.position = "fixed"; el.style.top = `${top}px`; el.style.left = `${r.right + 12}px`; el.style.maxHeight = `${Math.max(240, window.innerHeight - top - 12)}px`;
    };
    place(); window.addEventListener("scroll", place, { passive: true }); window.addEventListener("resize", place);
    // Some browsers (seen in Edge) sometimes do not scroll the panel when the wheel turns over it. If a wheel turn has not moved the
    // panel's content shortly after, it is scrolled here by the same amount; when the browser does scroll it, nothing more happens.
    const body = el.querySelector<HTMLElement>(".ed-fly-b");
    const wheel = (e: WheelEvent) => {
      if (!body || e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      for (let n = e.target as HTMLElement | null; n && n !== body; n = n.parentElement) {   // an inner box that scrolls itself (a long text box) keeps the wheel
        const cs = getComputedStyle(n); if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) return;
      }
      const before = body.scrollTop, room = e.deltaY > 0 ? body.scrollHeight - body.clientHeight - before : before;
      if (room <= 1) return;
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * body.clientHeight : e.deltaY;
      setTimeout(() => { if (Math.abs(body.scrollTop - before) < 1) body.scrollTop = before + dy; }, 60);
    };
    el.addEventListener("wheel", wheel, { passive: true });
    return () => { window.removeEventListener("scroll", place); window.removeEventListener("resize", place); el.removeEventListener("wheel", wheel); };
  }, []);
  return (<section ref={ref} className="ed-fly" aria-label={title}>
    <div className="ed-fly-h"><b>{title}</b><button type="button" onClick={onClose} aria-label={`Close ${title}`}><X size={15} /></button></div>
    <div className="ed-fly-b">{children}</div>
    {footer && <div className="ed-fly-f">{footer}</div>}
  </section>);
}

/** "Site Pages" like Wix: each page as a small picture of itself; the open page is outlined; Add Page and Manage Pages at the bottom. */
export function PagesPanel({ files, page, onOpen, onClose, manage }: { files: DFile[]; page: string; onOpen: (p: string) => void; onClose: () => void; manage: React.ReactNode }) {
  const [mode, setMode] = useState<"list" | "manage">("list");
  const pages = useMemo(() => { const p = files.filter((f) => /\.html?$/i.test(f.path) && !f.b64).map((f) => f.path); return [...p.filter((x) => x === "index.html"), ...p.filter((x) => x !== "index.html")]; }, [files]);
  return (<FlyPanel title={mode === "list" ? `Site Pages (${pages.length})` : "Manage Pages"} onClose={onClose}
    footer={mode === "list" ? <div style={{ display: "grid", gap: 8 }}><button type="button" className="btn orange" style={{ justifyContent: "center" }} onClick={() => setMode("manage")}><Plus size={15} /> Add Page</button>
      <button type="button" className="btn" style={{ justifyContent: "center" }} onClick={() => setMode("manage")}><Settings2 size={15} /> Manage Pages</button></div>
      : <button type="button" className="btn" style={{ justifyContent: "center", width: "100%" }} onClick={() => setMode("list")}>Back to the pages</button>}>
    {mode === "manage" ? manage : <div style={{ display: "grid", gap: 14 }}>
      {pages.map((p) => <PageCard key={p} files={files} path={p} on={p === page} onOpen={() => onOpen(p)} />)}
    </div>}
  </FlyPanel>);
}

function PageCard({ files, path, on, onOpen }: { files: DFile[]; path: string; on: boolean; onOpen: () => void }) {
  // the page's fade-in and slide-in effects would leave a small copy blank, so the thumbnail shows everything at once
  const doc = useMemo(() => srcDoc(files, path).replace(/<\/head>/i, "<style>*,*::before,*::after{animation:none!important;transition:none!important}[class*=reveal],[data-reveal],[data-animate],[class*=fade],.r,.in{opacity:1!important;transform:none!important;visibility:visible!important}</style></head>"), [files, path]);
  return (<button type="button" onClick={onOpen} aria-current={on ? "page" : undefined} title={`Open ${nameOf(path)}`}
    style={{ display: "block", width: "100%", padding: 0, border: on ? "2px solid var(--orange)" : "1px solid var(--line)", borderRadius: 14, background: "var(--card)", overflow: "hidden", cursor: "pointer", textAlign: "left", boxShadow: on ? "0 0 0 3px var(--peach)" : "none" }}>
    <div style={{ pointerEvents: "none", padding: 8, background: "var(--panel, #f6f6f6)" }}><Thumb doc={doc} title={`${nameOf(path)} page`} height={150} /></div>
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", fontWeight: 600, fontSize: 14, color: "var(--ink)" }}>{nameOf(path)}{path === "index.html" && <Home size={14} style={{ marginLeft: "auto", color: "var(--muted)" }} aria-label="Home page" />}</div>
  </button>);
}

/** Preview, like Wix's eye button: the site as a visitor sees it (nothing can be clicked to edit), at desktop, tablet or phone width. */
export function SitePreview({ files, start, onClose, draftId }: { files: DFile[]; start: string; onClose: () => void; draftId?: string }) {
  const [page, setPage] = useState(start); const [dev, setDev] = useState<"desktop" | "tablet" | "phone">("desktop");
  /* Test forms (FRM-06): the pages with forms are swapped for their published wiring, so a message sent here really reaches Enquiries,
     marked as a test and with no email sent. Off, forms do nothing in Preview. */
  const [test, setTest] = useState(false); const [wired, setWired] = useState<{ path: string; content: string }[] | null>(null); const [note, setNote] = useState("");
  useEffect(() => {
    if (!test || !draftId) { setWired(null); setNote(""); return; }
    let live = true; setNote("Connecting the forms…");
    api<{ pages: { path: string; content: string }[]; wired: number; accountForms: string[] }>(`/api/v1/admin/drafts/${draftId}/formtest`)
      .then((r) => { if (!live) return; setWired(r.pages); setNote(r.wired ? `${r.wired} form${r.wired === 1 ? "" : "s"} connected. Messages sent here go to Enquiries, marked as a test; no emails are sent.` : "This website has no message forms to test."); })
      .catch((e) => { if (live) { setNote(e instanceof Error ? e.message : "The forms could not be connected."); setTest(false); } });
    return () => { live = false; };
  }, [test, draftId, files]);
  const shown = useMemo(() => wired?.length ? files.map((f) => { const w = wired.find((x) => x.path === f.path); return w ? { ...f, content: w.content.replace("<script data-cms-forms", FORM_RELAY + "<script data-cms-forms") } : f; }) : files, [files, wired]);
  useEffect(() => {
    if (!wired?.length) return;
    const on = (e: MessageEvent) => {
      const d = e.data?.cmsForm as { id: number; url: string; entries: [string, string][] } | undefined; if (!d || e.origin !== "null") return;
      const m = /\/api\/v1\/forms\/([\w.-]+)$/.exec(String(d.url)); if (!m || !Array.isArray(d.entries)) return;
      const fd = new FormData(); for (const [k, v] of d.entries.slice(0, 60)) fd.append(String(k), String(v));
      fetch(`/api/v1/forms/${m[1]}`, { method: "POST", body: fd, headers: { Accept: "application/json" } })
        .then(async (r) => ({ ok: r.ok, status: r.status, body: await r.json().catch(() => ({ ok: r.ok, message: "" })) }))
        .catch(() => ({ ok: false, status: 0, body: { ok: false, message: "The message could not be sent. Please check your connection and try again." } }))
        .then((reply) => (e.source as Window | null)?.postMessage({ cmsFormReply: { id: d.id, ...reply } }, "*"));
    };
    window.addEventListener("message", on); return () => window.removeEventListener("message", on);
  }, [wired]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const width = dev === "phone" ? 390 : dev === "tablet" ? 820 : "100%";
  const D = ([["desktop", "Desktop", Monitor], ["tablet", "Tablet", Tablet], ["phone", "Phone", Smartphone]] as const);
  return (<div role="dialog" aria-modal="true" aria-label="Preview" style={{ position: "fixed", inset: 0, zIndex: 60, background: "var(--panel, #f2f2f2)", display: "flex", flexDirection: "column" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", background: "var(--card)", borderBottom: "1px solid var(--line)" }}>
      <b>Preview</b><span className="mut" style={{ fontSize: 13 }}>{note || `This is how visitors see ${nameOf(page)}. Links to other pages work.`}</span>
      <div role="group" aria-label="Screen size" style={{ marginLeft: "auto", display: "inline-flex", gap: 2, padding: 3, borderRadius: 10, background: "var(--panel, #f2f2f2)" }}>
        {D.map(([k, l, I]) => <button key={k} type="button" aria-pressed={dev === k} title={l} aria-label={l} onClick={() => setDev(k)} style={{ width: 34, height: 30, display: "grid", placeItems: "center", border: 0, borderRadius: 8, cursor: "pointer", background: dev === k ? "var(--card)" : "none", color: dev === k ? "var(--orange)" : "var(--muted)", boxShadow: dev === k ? "0 1px 4px rgba(0,0,0,.12)" : "none" }}><I size={16} /></button>)}
      </div>
      {draftId && <label title="Forms send real messages to this website's Enquiries, marked as a test. No emails are sent." style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>
        <input type="checkbox" checked={test} onChange={(e) => setTest(e.target.checked)} /> Test forms</label>}
      <button type="button" className="btn sm dark" onClick={onClose} autoFocus>Back to editor</button>
    </div>
    <div style={{ flex: 1, overflow: "auto", padding: dev === "desktop" ? 0 : "18px 0", display: "flex", justifyContent: "center" }}>
      <div style={{ width, maxWidth: "100%", transition: "width .2s" }}><Preview files={shown} page={page} setPage={setPage} forms={!!wired?.length} height={dev === "desktop" ? "calc(100vh - 140px)" : "calc(100vh - 176px)"} /></div>
    </div>
  </div>);
}
