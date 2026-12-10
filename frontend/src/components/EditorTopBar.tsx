"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Bold, Copy, Eye, EyeOff, Files, ImageIcon, Italic, History, Inbox, LayoutTemplate, Link2, Palette, Plus, Radio, Redo2, Search, Shapes,
  SlidersHorizontal, Sparkles, Strikethrough, Trash2, Type, Underline, Undo2, Upload } from "lucide-react";
import { api } from "@/components/ui";
import type { DFile, Selection } from "@/components/DraftPreview";
import type { DraftFields } from "@/components/DraftTextEditor";
import type { PageSection } from "@/components/useSections";
import { SectionBackground } from "@/components/SectionBackground";

const SIZES = ["12px", "14px", "16px", "18px", "20px", "24px", "28px", "32px", "40px", "48px", "56px", "64px", "72px", "88px", "104px", "120px"];
const SAFE_FONTS = ["Georgia, serif", "Arial, sans-serif", "Trebuchet MS, sans-serif", "Times New Roman, serif", "Courier New, monospace"];
const hex6 = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : /^#[0-9a-f]{3}$/i.test(c) ? "#" + c.slice(1).split("").map((x) => x + x).join("") : "#000000");
const first = (f: string) => f.split(",")[0].replace(/["']/g, "").trim();

/** The fonts the site's own stylesheets use (so the font menu offers the site's fonts first, as Wix offers the theme's fonts). */
function siteFonts(files: DFile[]): string[] {
  const seen = new Map<string, string>();
  for (const f of files) {
    if (f.b64 || !/\.css$/i.test(f.path)) continue;
    for (const m of f.content.matchAll(/font-family\s*:\s*([^;}{]+)/gi)) {
      const v = m[1].trim(); if (/var\(|inherit|initial|unset/i.test(v) || v.length > 120) continue;
      const k = first(v).toLowerCase(); if (k && !seen.has(k)) seen.set(k, v);
    }
  }
  return [...seen.values()].slice(0, 10);
}

type SecAct = "up" | "down" | "duplicate" | "hide" | "show" | "delete" | "copy" | "cut" | "paste";
export type TopBarProps = {
  draftId: string; files: DFile[]; page: string; sel: Selection | null; secs: PageSection[] | null; published: boolean;
  onApplied: (files: DFile[], textFields: DraftFields) => void; toast: (m: string, err?: boolean) => void;
  onAdd: (what: "sections" | "elements") => void; onPages: () => void; onMore: () => void; onSeo?: () => void; onConnect?: () => void; onDesign?: () => void; onHistory?: () => void; onInbox?: () => void; onAskAi: () => void; onPublish: () => void; onPreview: () => void;
  onEditText: () => void; onSelectSection: () => void; onClear: () => void; secAct: (index: number, action: SecAct) => void;
  chooseImage: (src: string) => void; editVector: (index: number) => void;
};

/** The editor's top bar, laid out like Wix Harmony's: "+ Add" (Elements, Sections, Pages) on the left, then the tools for whatever is
    selected (text: Edit Text, font, size, colour, bold / italic / underline / strike, alignment, link; picture: Replace Image, link,
    description; section: background, move, duplicate, hide, delete), "Ask AI" and "More settings"; Undo, Redo and Publish on the right. */
export function EditorTopBar(p: TopBarProps) {
  const { draftId, files, page, sel, secs } = p;
  const [menu, setMenu] = useState(false); const [pop, setPop] = useState<"" | "link" | "alt">("");
  const [hist, setHist] = useState<{ canUndo: boolean; canRedo: boolean } | null>(null);
  const fonts = useMemo(() => siteFonts(files), [files]);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => { api(`/api/v1/admin/drafts/${draftId}/history`).then((h) => setHist(h)).catch(() => setHist(null)); }, [draftId, files]);
  // how many files differ from what is live (PUB-06): checked a moment after each change, without asking GitHub
  const [pending, setPending] = useState(0);
  useEffect(() => {
    if (!p.published) { setPending(0); return; }
    const t = setTimeout(() => { api(`/api/v1/admin/drafts/${draftId}/republish`).then((r) => setPending(r.pending ?? 0)).catch(() => setPending(0)); }, 700);
    const done = () => setPending(0);   // Pages says the changes went live
    window.addEventListener("cms:published", done);
    return () => { clearTimeout(t); window.removeEventListener("cms:published", done); };
  }, [draftId, files, p.published]);
  useEffect(() => { if (!menu) return; const h = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); }; document.addEventListener("mousedown", h); return () => document.removeEventListener("mousedown", h); }, [menu]);
  const selKey = sel ? sel.path.join(".") : "";
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setPop(""); }, [selKey]);

  const put = (body: Record<string, unknown>, done: string) => api(`/api/v1/admin/drafts/${draftId}/element`, { method: "PUT", body: { page, ...body } })
    .then((r) => { p.onApplied(r.files, r.textFields); p.toast(done); }).catch((e) => p.toast((e as Error).message, true));
  const style = (props: Record<string, string>) => sel && put({ op: "style", path: sel.path, tags: sel.tags, props }, "Saved");
  // a colour picker fires on every step of a drag: save once the hand stops, not dozens of times (each save reloaded the preview)
  const soon = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (soon.current) clearTimeout(soon.current); }, []);
  const later = (fn: () => void) => { if (soon.current) clearTimeout(soon.current); soon.current = setTimeout(fn, 500); };
  const move = async (action: "undo" | "redo") => {
    try { const r = await api(`/api/v1/admin/drafts/${draftId}/history`, { method: "POST", body: { action } }); p.onApplied(r.files, r.textFields); setHist(r.history); p.onClear(); }
    catch (e) { p.toast((e as Error).message, true); }
  };

  const st = sel?.style;
  const cur = sel?.sec ? secs?.find((s) => s.index === sel.sec!.index) : undefined;
  const wholeSection = !!sel && sel.kind === "block" && !!cur && /^(section|header|footer|div|article|aside|nav)$/.test(sel.tag) && sel.path.length <= 3;
  const edge = cur?.kind === "header" || cur?.kind === "footer";
  const sep = <span className="etb-sep" aria-hidden="true" />;
  const tog = (on: boolean, title: string, onClick: () => void, I: typeof Bold) => <button type="button" className={"etb-ic" + (on ? " on" : "")} title={title} aria-label={title} aria-pressed={on} onClick={onClick}><I size={16} /></button>;
  const fontList = st?.fontFamily ? [...new Set([st.fontFamily, ...fonts, ...SAFE_FONTS].map((f) => f))] : [...fonts, ...SAFE_FONTS];

  return (<div className="etb" role="toolbar" aria-label="Editor">
    <style>{`.etb{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:6px;padding:8px 10px;margin-bottom:12px;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:0 4px 18px rgba(0,0,0,.06);flex-wrap:wrap}
.etb-sep{width:1px;align-self:stretch;background:var(--line);margin:2px 4px}.etb-ic{width:32px;height:32px;display:grid;place-items:center;border:0;border-radius:8px;background:none;color:var(--ink);cursor:pointer}.etb-ic:hover{background:var(--panel,#f3f3f3)}.etb-ic.on{background:var(--peach);color:var(--orange)}.etb-ic:disabled{opacity:.35;cursor:default;background:none}
.etb-t{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 10px;border:0;border-radius:8px;background:none;color:var(--ink);font:600 13px system-ui,sans-serif;cursor:pointer;white-space:nowrap}.etb-t:hover{background:var(--panel,#f3f3f3)}.etb-t.ai{color:var(--orange)}.etb-t.danger{color:var(--red,#c0392b)}
.etb select{height:32px;border-radius:8px;border:1px solid var(--line);padding:0 6px;background:var(--card);color:var(--ink);font-size:13px}.etb-add{position:relative}.etb-menu{position:absolute;top:40px;left:0;z-index:30;display:grid;gap:6px;padding:8px;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.16);width:220px}
.etb-menu button{display:flex;align-items:center;gap:12px;padding:10px 12px;border:0;border-radius:10px;background:var(--panel,#f6f6f6);color:var(--ink);font:600 14px system-ui,sans-serif;cursor:pointer;text-align:left}.etb-menu button:hover{background:var(--peach);color:var(--orange)}
.etb-pop{position:absolute;top:40px;z-index:30;display:flex;gap:6px;padding:8px;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 28px rgba(0,0,0,.15)}.etb-pop input{height:32px;width:260px;border-radius:8px;border:1px solid var(--line);padding:0 10px}
.etb-chip{padding:5px 11px;border-radius:999px;background:var(--peach);color:var(--orange);font:650 12.5px system-ui,sans-serif;max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.etb-hint{font-size:13px;color:var(--muted);padding-left:4px}`}</style>

    <div className="etb-add" ref={menuRef}>
      <button type="button" className="btn orange sm" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}><Plus size={15} /> Add</button>
      {menu && <div className="etb-menu" role="menu">
        <button type="button" role="menuitem" onClick={() => { setMenu(false); p.onAdd("elements"); }}><Shapes size={20} /> Elements</button>
        <button type="button" role="menuitem" onClick={() => { setMenu(false); p.onAdd("sections"); }}><LayoutTemplate size={20} /> Sections</button>
        <button type="button" role="menuitem" onClick={() => { setMenu(false); p.onPages(); }}><Files size={20} /> Pages</button>
        {p.onConnect && <button type="button" role="menuitem" onClick={() => { setMenu(false); p.onConnect?.(); }}><Radio size={20} /> Live feed (YouTube, Instagram)</button>}
        {p.onSeo && <button type="button" role="menuitem" onClick={() => { setMenu(false); p.onSeo?.(); }}><Search size={20} /> SEO and Google</button>}
        {p.onDesign && <button type="button" role="menuitem" onClick={() => { setMenu(false); p.onDesign?.(); }}><Palette size={20} /> Design and colours</button>}
        {p.onInbox && <button type="button" role="menuitem" onClick={() => { setMenu(false); p.onInbox?.(); }}><Inbox size={20} /> Enquiries inbox</button>}
        {p.onHistory && <button type="button" role="menuitem" onClick={() => { setMenu(false); p.onHistory?.(); }}><History size={20} /> History (undo)</button>}
      </div>}
    </div>
    {sep}
    <button type="button" className="etb-t ai" onClick={p.onAskAi}><Sparkles size={15} /> Ask AI</button>
    {p.onSeo && <button type="button" className="etb-t" onClick={p.onSeo} title="Google, AI search and sharing settings"><Search size={15} /> SEO</button>}

    {sel && !wholeSection && sel.kind === "text" && st && <>
      {sep}
      <button type="button" className="etb-t" onClick={p.onEditText}><Type size={15} /> Edit Text</button>
      <select aria-label="Font" value={st.fontFamily ?? ""} onChange={(e) => style({ fontFamily: e.target.value })} style={{ width: 130 }}>
        {fontList.map((f) => <option key={f} value={f}>{first(f)}</option>)}</select>
      <select aria-label="Text size" value={SIZES.includes(st.fontSize) ? st.fontSize : ""} onChange={(e) => e.target.value && style({ fontSize: e.target.value })} style={{ width: 82 }}>
        {!SIZES.includes(st.fontSize) && <option value="">{Math.round(parseFloat(st.fontSize)) || st.fontSize}px</option>}{SIZES.map((s) => <option key={s} value={s}>{parseInt(s)}px</option>)}</select>
      <label title="Text colour" className="etb-ic" style={{ position: "relative", overflow: "hidden" }}><span style={{ width: 18, height: 18, borderRadius: "50%", background: hex6(st.color), boxShadow: "inset 0 0 0 1px rgba(0,0,0,.2)" }} />
        <input type="color" aria-label="Text colour" value={hex6(st.color)} onChange={(e) => { const v = e.target.value; later(() => style({ color: v })); }} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} /></label>
      {tog(+st.fontWeight >= 600, "Bold", () => style({ fontWeight: +st.fontWeight >= 600 ? "400" : "700" }), Bold)}
      {tog(st.fontStyle === "italic", "Italic", () => style({ fontStyle: st.fontStyle === "italic" ? "normal" : "italic" }), Italic)}
      {tog(st.textDecoration === "underline", "Underline", () => style({ textDecoration: st.textDecoration === "underline" ? "none" : "underline" }), Underline)}
      {tog(st.textDecoration === "line-through", "Strikethrough", () => style({ textDecoration: st.textDecoration === "line-through" ? "none" : "line-through" }), Strikethrough)}
      {sep}
      {tog(st.textAlign === "left", "Align left", () => style({ textAlign: "left" }), AlignLeft)}
      {tog(st.textAlign === "center", "Align centre", () => style({ textAlign: "center" }), AlignCenter)}
      {tog(st.textAlign === "right", "Align right", () => style({ textAlign: "right" }), AlignRight)}
    </>}

    {sel && !wholeSection && sel.logo && <>
      {sep}
      <button type="button" className="etb-t" onClick={p.onMore} title="Put a picture in place of the logo, on every page"><ImageIcon size={15} /> {sel.logo.isImage ? "Logo picture" : "Use logo picture"}</button>
    </>}

    {sel && !wholeSection && sel.kind === "image" && !sel.logo && <>
      {sep}
      <button type="button" className="etb-t" onClick={() => p.chooseImage(sel.src ?? "")}><Upload size={15} /> Replace Image</button>
      <span style={{ position: "relative" }}><button type="button" className="etb-t" aria-expanded={pop === "alt"} onClick={() => setPop(pop === "alt" ? "" : "alt")}><ImageIcon size={15} /> Description</button>
        {pop === "alt" && <AltPop initial={sel.attrs?.alt ?? ""} onSave={(alt) => { setPop(""); if (alt !== (sel.attrs?.alt ?? "")) void put({ op: "attrs", path: sel.path, tags: sel.tags, attrs: { alt } }, "Description saved"); }} />}</span>
    </>}

    {sel && !wholeSection && sel.kind === "svg" && <>
      {sep}
      <button type="button" className="etb-t" onClick={() => sel.index !== undefined && p.editVector(sel.index)}><Shapes size={15} /> Change icon</button>
      <label title="Icon colour" className="etb-ic" style={{ position: "relative", overflow: "hidden" }}><span style={{ width: 18, height: 18, borderRadius: "50%", background: hex6(sel.iconColor ?? "#000"), boxShadow: "inset 0 0 0 1px rgba(0,0,0,.2)" }} />
        <input type="color" aria-label="Icon colour" value={hex6(sel.iconColor ?? "#000000")} onChange={(e) => { const v = e.target.value, at = sel.index; if (at !== undefined) later(() => put({ op: "svgcolor", page, index: at, color: v }, "Icon colour changed")); }} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} /></label>
    </>}

    {sel && !wholeSection && sel.kind === "block" && st && <>
      {sep}
      <label title="Background colour" className="etb-ic" style={{ position: "relative", overflow: "hidden" }}><span style={{ width: 18, height: 18, borderRadius: 5, background: hex6(st.background), boxShadow: "inset 0 0 0 1px rgba(0,0,0,.2)" }} />
        <input type="color" aria-label="Background colour" value={hex6(st.background)} onChange={(e) => { const v = e.target.value; later(() => style({ background: v })); }} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} /></label>
    </>}

    {sel && !wholeSection && sel.link && <span style={{ position: "relative" }}>
      <button type="button" className="etb-t" aria-expanded={pop === "link"} onClick={() => setPop(pop === "link" ? "" : "link")}><Link2 size={15} /> Link</button>
      {pop === "link" && <LinkPop initial={sel.link.href} onSave={(href) => { setPop(""); if (href !== sel.link!.href) void put({ op: "link", path: sel.link!.path, tags: sel.link!.tags, href }, "Link changed"); }} />}</span>}

    {sel && !wholeSection && sel.sec && <button type="button" className="etb-t" onClick={p.onSelectSection} title="Select the whole section">Section</button>}

    {wholeSection && cur && sel && <>
      {sep}
      <span className="etb-chip" title="The selected section">{cur.kind === "header" ? "Header" : cur.kind === "footer" ? "Footer" : cur.label}</span>
      <span onMouseDownCapture={(e) => e.stopPropagation()}><SectionBackground files={files} page={page} onPick={(props) => style(props)} /></span>
      {!edge && tog(false, "Move up", () => p.secAct(cur.index, "up"), ArrowUp)}
      {!edge && tog(false, "Move down", () => p.secAct(cur.index, "down"), ArrowDown)}
      {!edge && tog(false, "Duplicate", () => p.secAct(cur.index, "duplicate"), Copy)}
      {tog(!!sel.sec?.hidden, sel.sec?.hidden ? "Show" : "Hide", () => p.secAct(cur.index, sel.sec?.hidden ? "show" : "hide"), sel.sec?.hidden ? Eye : EyeOff)}
      {!edge && <button type="button" className="etb-ic" title="Delete section" aria-label="Delete section" onClick={() => p.secAct(cur.index, "delete")} style={{ color: "var(--red,#c0392b)" }}><Trash2 size={16} /></button>}
    </>}

    {sel ? <>{sep}<button type="button" className="etb-t" onClick={p.onMore}><SlidersHorizontal size={15} /> More settings</button></>
      : <span className="etb-hint">Click anything on the page to edit it. Double-click text to type.</span>}

    <span style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 2 }}>
      <button type="button" className="etb-ic" title="Undo" aria-label="Undo" disabled={!hist?.canUndo} onClick={() => move("undo")}><Undo2 size={16} /></button>
      <button type="button" className="etb-ic" title="Redo" aria-label="Redo" disabled={!hist?.canRedo} onClick={() => move("redo")}><Redo2 size={16} /></button>
      {sel && <button type="button" className="btn sm" onClick={p.onClear} style={{ marginLeft: 4 }}>Done</button>}
      <button type="button" className="etb-t" onClick={p.onPreview} title="See the site as visitors do" style={{ marginLeft: 6 }}><Eye size={15} /> Preview</button>
      {p.published && pending > 0
        ? <button type="button" className="btn sm dark" onClick={p.onPages} style={{ marginLeft: 6 }} title={`${pending} file${pending > 1 ? "s" : ""} changed since the last publish. The live website does not show ${pending > 1 ? "them" : "it"} yet. Open Pages to publish.`}>
            <span aria-hidden="true" style={{ display: "inline-block", width: 7, height: 7, borderRadius: "50%", background: "#f59e0b", marginRight: 6 }} />Not live yet · {pending}</button>
        : <button type="button" className="btn sm dark" onClick={p.onPublish} style={{ marginLeft: 6 }}>{p.published ? "Published" : "Publish"}</button>}
    </span>
  </div>);
}

function LinkPop({ initial, onSave }: { initial: string; onSave: (href: string) => void }) {
  const [v, setV] = useState(initial);
  return (<div className="etb-pop" style={{ left: 0 }} onKeyDown={(e) => { if (e.key === "Escape") onSave(initial); }}>
    <input autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder="https://…, about.html or #contact" aria-label="Link address" onKeyDown={(e) => { if (e.key === "Enter") onSave(v.trim()); }} />
    <button type="button" className="btn sm dark" onClick={() => onSave(v.trim())}>Save</button></div>);
}
function AltPop({ initial, onSave }: { initial: string; onSave: (alt: string) => void }) {
  const [v, setV] = useState(initial);
  return (<div className="etb-pop" style={{ left: 0 }} onKeyDown={(e) => { if (e.key === "Escape") onSave(initial); }}>
    <input autoFocus value={v} maxLength={200} onChange={(e) => setV(e.target.value)} placeholder="Describe the picture for people who cannot see it" aria-label="Picture description" onKeyDown={(e) => { if (e.key === "Enter") onSave(v.trim()); }} />
    <button type="button" className="btn sm dark" onClick={() => onSave(v.trim())}>Save</button></div>);
}
