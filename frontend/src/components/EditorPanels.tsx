"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Home, Monitor, Plus, Settings2, Smartphone, Tablet, X } from "lucide-react";
import { Preview, srcDoc, type DFile } from "@/components/DraftPreview";
import { Thumb } from "@/components/Thumb";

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
    return () => { window.removeEventListener("scroll", place); window.removeEventListener("resize", place); };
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
export function SitePreview({ files, start, onClose }: { files: DFile[]; start: string; onClose: () => void }) {
  const [page, setPage] = useState(start); const [dev, setDev] = useState<"desktop" | "tablet" | "phone">("desktop");
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const width = dev === "phone" ? 390 : dev === "tablet" ? 820 : "100%";
  const D = ([["desktop", "Desktop", Monitor], ["tablet", "Tablet", Tablet], ["phone", "Phone", Smartphone]] as const);
  return (<div role="dialog" aria-modal="true" aria-label="Preview" style={{ position: "fixed", inset: 0, zIndex: 60, background: "var(--panel, #f2f2f2)", display: "flex", flexDirection: "column" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", background: "var(--card)", borderBottom: "1px solid var(--line)" }}>
      <b>Preview</b><span className="mut" style={{ fontSize: 13 }}>This is how visitors see {nameOf(page)}. Links to other pages work.</span>
      <div role="group" aria-label="Screen size" style={{ marginLeft: "auto", display: "inline-flex", gap: 2, padding: 3, borderRadius: 10, background: "var(--panel, #f2f2f2)" }}>
        {D.map(([k, l, I]) => <button key={k} type="button" aria-pressed={dev === k} title={l} aria-label={l} onClick={() => setDev(k)} style={{ width: 34, height: 30, display: "grid", placeItems: "center", border: 0, borderRadius: 8, cursor: "pointer", background: dev === k ? "var(--card)" : "none", color: dev === k ? "var(--orange)" : "var(--muted)", boxShadow: dev === k ? "0 1px 4px rgba(0,0,0,.12)" : "none" }}><I size={16} /></button>)}
      </div>
      <button type="button" className="btn sm dark" onClick={onClose} autoFocus>Back to editor</button>
    </div>
    <div style={{ flex: 1, overflow: "auto", padding: dev === "desktop" ? 0 : "18px 0", display: "flex", justifyContent: "center" }}>
      <div style={{ width, maxWidth: "100%", transition: "width .2s" }}><Preview files={files} page={page} setPage={setPage} height={dev === "desktop" ? "calc(100vh - 140px)" : "calc(100vh - 176px)"} /></div>
    </div>
  </div>);
}
