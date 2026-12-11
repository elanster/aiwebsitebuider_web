"use client";
/* The picture previews here are the draft's own files shown from data: addresses, which next/image cannot optimise, so plain <img> is right. */
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronsDown, ChevronsUp, Copy, Eye, EyeOff, Link2, MousePointerClick, Palette, Plus, Sparkles, Trash2, Type, Wand2 } from "lucide-react";
import { api } from "@/components/ui";
import { assetPathFor, dataUrl, type DFile, type SelAttrs, type Selection } from "@/components/DraftPreview";
import type { DraftFields } from "@/components/DraftTextEditor";
import type { PageSection } from "@/components/useSections";
import { parseHex } from "@/components/colour";
import { AddFieldForm, ChoiceStylePicker, FieldLayoutPicker, FormStylePicker, GradientPicker, ShapePicker } from "@/components/StylePickers";
import { ask as askSure } from "@/components/Confirm";

type Applied = (files: DFile[], textFields: DraftFields) => void;
const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"];
const LOGO_SIZES: [number, string][] = [[32, "Small"], [44, "Medium"], [60, "Large"], [80, "Extra large"]];
const readFile64 = (f: File) => new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = () => bad(new Error("The file could not be read.")); r.readAsDataURL(f); });

/** The website's logo: a picture in place of the text (on every page), its size, or back to the text logo. */
function LogoBox({ logo, send, setErr, done }: { done: () => void; logo: { isImage: boolean; height: number }; send: (body: Record<string, unknown>, doing: string, done: string) => Promise<boolean>; setErr: (m: string) => void }) {
  const input = useRef<HTMLInputElement>(null); const [h, setH] = useState(logo.height);
  useEffect(() => setH(logo.height), [logo.height]);
  const pick = async (f?: File) => {
    if (input.current) input.current.value = ""; if (!f) return;
    if (!LOGO_TYPES.includes(f.type)) { setErr("Use a PNG, JPG, WebP, GIF or SVG picture. A PNG or SVG with a see-through background looks best."); return; }
    if (f.size > 2_500_000) { setErr("That picture is larger than 2.5 MB. Use a smaller one."); return; }
    // the clicked text or picture is gone after the swap, so the selection is cleared (click the logo again to change it more)
    if (await send({ kind: "logo", file: { name: f.name, type: f.type, b64: await readFile64(f) }, height: h }, "Putting the logo picture on every page…", "Logo picture added on every page")) done();
  };
  return (<div style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "10px 12px", margin: "6px 0 12px", display: "grid", gap: 8 }}>
    <b style={{ fontSize: 14 }}>Logo</b>
    <span className="mut" style={{ fontSize: 12.5 }}>{logo.isImage ? "Your logo is a picture. It shows on every page." : "Your logo is text now. Put a picture in its place: it changes on every page."}</span>
    <input ref={input} type="file" accept={LOGO_TYPES.join(",")} hidden aria-hidden="true" tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />
    <button type="button" className="btn dark sm" onClick={() => input.current?.click()}>{logo.isImage ? "Change the logo picture" : "Use a picture for the logo"}</button>
    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>Size
      <select value={LOGO_SIZES.some(([n]) => n === h) ? h : ""} aria-label="Logo size" onChange={(e) => { const n = Number(e.target.value); setH(n); if (logo.isImage) send({ kind: "logosize", height: n }, "Resizing the logo…", "Logo size changed"); }}>
        {!LOGO_SIZES.some(([n]) => n === h) && <option value="">{h}px</option>}
        {LOGO_SIZES.map(([n, l]) => <option key={n} value={n}>{l} ({n}px tall)</option>)}
      </select></label>
    {logo.isImage && <button type="button" className="btn sm" onClick={async () => { if (await send({ kind: "logotext" }, "Bringing back the text logo…", "Text logo is back")) done(); }}>Use the text logo again</button>}
  </div>);
}
/** "Use a video instead": the picture becomes a video from a YouTube or Vimeo link, a link to a video file, or a video file from the computer.
    Background = plays by itself, silent, looping (a banner video); with a play button = a normal player with sound. */
const VIDEO_TYPES = ["video/mp4", "video/webm"];
function VideoBox({ send, setErr, done, background }: { done: () => void; background: boolean; send: (body: Record<string, unknown>, doing: string, done: string) => Promise<boolean>; setErr: (m: string) => void }) {
  const input = useRef<HTMLInputElement>(null); const [link, setLink] = useState(""); const [mode, setMode] = useState<"background" | "player">("background");
  const how = background ? "background" : mode;
  const go = async (body: Record<string, unknown>) => { if (await send({ kind: "tovideo", mode: how, ...body }, "Putting the video in…", how === "background" ? "The picture is now a video that plays by itself" : "The picture is now a video")) { setLink(""); done(); } };
  const pick = async (f?: File) => {
    if (input.current) input.current.value = ""; if (!f) return;
    if (!VIDEO_TYPES.includes(f.type)) { setErr("Use an MP4 or WebM video file."); return; }
    if (f.size > 6_000_000) { setErr("That video is larger than 6 MB. Use a shorter or smaller clip; 10 to 20 seconds is usually enough for a banner."); return; }
    await go({ video: { name: f.name, type: f.type, b64: await readFile64(f) } });
  };
  const opt = (v: "background" | "player", title: string, hint: string) => (<label style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 10px", border: `1px solid ${how === v ? "var(--orange)" : "var(--line)"}`, borderRadius: 10, cursor: "pointer" }}>
    <input type="radio" name="video-mode" checked={how === v} onChange={() => setMode(v)} style={{ marginTop: 2 }} /><span><b style={{ fontSize: 13 }}>{title}</b><br /><span className="mut" style={{ fontSize: 12 }}>{hint}</span></span></label>);
  return (<details style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "6px 10px", margin: "12px 0 4px" }}>
    <summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 13 }}>Use a video instead</summary>
    <div style={{ display: "grid", gap: 8, marginTop: 8, fontSize: 13 }}>
      {background ? <span className="mut" style={{ fontSize: 12 }}>This is a background picture, so the video plays behind the words: by itself, silent and looping.</span>
        : <div role="radiogroup" aria-label="How the video plays" style={{ display: "grid", gap: 6 }}>
          {opt("background", "Background video", "Plays by itself, silent, over and over. No buttons. Best for a banner.")}
          {opt("player", "Video with a play button", "Visitors press play and hear the sound.")}</div>}
      <label style={{ display: "grid", gap: 4 }}>Paste a YouTube or Vimeo address, or a link to an .mp4 file
        <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" autoComplete="off" spellCheck={false} style={{ width: "100%" }}
          onKeyDown={(e) => { if (e.key === "Enter" && link.trim()) { e.preventDefault(); void go({ link: link.trim() }); } }} /></label>
      <button type="button" className="btn dark sm" disabled={!link.trim()} onClick={() => void go({ link: link.trim() })}>Use this video</button>
      <input ref={input} type="file" accept={VIDEO_TYPES.join(",")} hidden aria-hidden="true" tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />
      <button type="button" className="btn sm" onClick={() => input.current?.click()}>Or upload a video file (MP4, up to 6 MB)</button>
      <span className="mut" style={{ fontSize: 12 }}>The picture is kept: it shows while the video loads, and you can go back to it any time from the video&apos;s settings.</span>
    </div></details>);
}
export type InspectorActions = { saveText: (before: string, after: string) => void; chooseImage: (src: string) => void; editVector: (index: number) => void };
const IMG = /\.(png|jpe?g|webp|gif|svg|avif)$/i;
const SIZES = ["14px", "16px", "18px", "20px", "24px", "28px", "32px", "40px", "48px", "56px", "64px", "72px"];
const WEIGHTS: [string, string][] = [["400", "Regular"], ["500", "Medium"], ["600", "Semibold"], ["700", "Bold"], ["800", "Extra bold"]];
const RADII = ["0px", "8px", "16px", "24px", "999px"];
const FONTS = ["System UI", "Georgia, serif", "Arial, sans-serif", "Times New Roman, serif", "Trebuchet MS, sans-serif", "Courier New, monospace"];
const LINES = ["normal", "1.2", "1.4", "1.6", "1.8", "24px", "32px"];
const SPACING = ["0px", "4px", "8px", "12px", "16px", "24px", "32px", "48px", "64px", "12px 20px", "24px 20px", "48px 24px", "80px 24px"];
const SHADOWS = ["none", "0 2px 8px rgba(0,0,0,.10)", "0 6px 18px rgba(0,0,0,.14)", "0 12px 32px rgba(0,0,0,.18)", "0 2px 4px rgba(0,0,0,.08), 0 12px 24px rgba(0,0,0,.10)"];
const EMPTY_ATTRS: SelAttrs = { alt: "", target: "", rel: "", ariaLabel: "", title: "" };
const KIND: Record<string, string> = { text: "Text", image: "Picture", svg: "Icon or drawing", video: "Video or player", block: "Block" };
const hex6 = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : /^#[0-9a-f]{3}$/i.test(c) ? "#" + c.slice(1).split("").map((x) => x + x).join("") : "#000000");

function Row({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (<div style={{ display: "grid", gridTemplateColumns: "88px minmax(0,1fr)", gap: 8, alignItems: "center", margin: "8px 0" }}>
    <span style={{ fontSize: 13, color: "var(--muted)" }}>{label}</span><div style={{ minWidth: 0 }}>{children}{hint && <small className="mut" style={{ display: "block", marginTop: 3 }}>{hint}</small>}</div></div>);
}
/** A colour: the swatch picker plus a box to type the hex code (#e8692a, e8692a or #e62). Typing applies on Enter or when you click away; the swatch applies after a short pause. */
function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (hex: string, typed: boolean) => void }) {
  const [draft, setDraft] = useState<string | null>(null); const [bad, setBad] = useState(false);
  const shown = draft ?? hex6(value);
  const commit = () => {
    if (draft === null) return; const h = parseHex(draft);
    if (!h) { setBad(true); return; }
    setBad(false); setDraft(null); if (h !== hex6(value)) onChange(h, true);
  };
  return (<span style={{ display: "flex", alignItems: "center", gap: 8 }}>
    <input type="color" aria-label={`${label}, colour picker`} value={hex6(value)} onChange={(e) => { setDraft(null); setBad(false); onChange(e.target.value, false); }} style={{ width: 44, height: 34, padding: 2, flex: "none" }} />
    <input type="text" aria-label={`${label}, hex code`} aria-invalid={bad} value={shown} onChange={(e) => { setDraft(e.target.value); setBad(false); }} onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } else if (e.key === "Escape") { setDraft(null); setBad(false); } }}
      maxLength={7} spellCheck={false} autoComplete="off" placeholder="#e8692a" style={{ width: 92, fontFamily: "ui-monospace, Consolas, monospace", fontSize: 13, borderColor: bad ? "#c0392b" : undefined }} />
    {bad && <small role="alert" style={{ color: "#c0392b" }}>Use a hex code like #e8692a</small>}
  </span>);
}
const Head = ({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) => <h3 style={{ margin: "16px 0 4px", fontSize: 14, display: "flex", alignItems: "center", gap: 6 }}>{icon}{children}</h3>;

/** The right-hand "Edit" panel. Click anything in the preview and only the options that fit it appear here: text (edit it, change its link, colour, size, weight,
    alignment), a picture (replace it, pick any picture already on the site), an icon (replace, recolour), a video (change its address), a block or section (background,
    corners, ask the AI to change just this part, 4 styles, move, delete, add one after it). Every change is one step in History. Give this component a `key` that changes
    with the selection, so its fields start from what was clicked. */
export function DraftInspector({ draftId, files, page, pages, sel, secs, reference, onApplied, onNear, actions, onStyles, onAdd, onClear }: {
  draftId: string; files: DFile[]; page: string; pages: string[]; sel: Selection | null; secs: PageSection[] | null;
  reference?: { name: string; creator?: string | null; url: string } | null; onApplied: Applied; onNear: (mode: "parent" | "section") => void;
  actions: InspectorActions; onStyles: (index: number) => void; onAdd: (index: number) => void; onClear: () => void;
}) {
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const [text, setText] = useState(sel?.text ?? ""); const [href, setHref] = useState(sel?.link?.href ?? ""); const [video, setVideo] = useState("");
  const [ask, setAsk] = useState(""); const [st, setSt] = useState(sel?.style); const [icon, setIcon] = useState<string | null>(null);
  const [attrs, setAttrs] = useState<SelAttrs>(sel?.attrs ?? EMPTY_ATTRS);
  const [linkAttrs, setLinkAttrs] = useState<Partial<SelAttrs>>(sel?.link ?? {});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const call = async (body: Record<string, unknown>, doing = "Saving…", done = "Saved") => {
    setErr(""); setOk(""); setBusy(doing);
    try { const r = await api(`/api/v1/admin/drafts/${draftId}/element`, { method: "PUT", body }); onApplied(r.files, r.textFields); setOk(done); setTimeout(() => setOk(""), 1800); return true; }
    catch (e) { setErr((e as Error).message); return false; } finally { setBusy(""); }
  };
  // the site's own colours (its stylesheet's :root), offered first as ready-made gradients
  const siteColours = useMemo(() => { const css = files.find((f) => /(^|\/)style\.css$/.test(f.path) && !f.b64)?.content ?? ""; const root = /:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? ""; return [...new Set(root.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) ?? [])].slice(0, 40); }, [files]);
  const style = (props: Record<string, string>, wait = 0) => {
    if (!sel) return; setSt((s) => (s ? { ...s, ...props } as typeof s : s));
    if (timer.current) clearTimeout(timer.current);
    const go = () => call({ op: "style", page, path: sel.path, tags: sel.tags, props });
    if (wait) timer.current = setTimeout(go, wait); else go();
  };

  // the logo's changes go to the asset route (they store a picture), on every page
  const asset = async (body: Record<string, unknown>, doing: string, done: string) => {
    if (!sel) return false; setErr(""); setOk(""); setBusy(doing);
    try { const r = await api(`/api/v1/admin/drafts/${draftId}/asset`, { method: "PUT", body: { ...body, page, path: sel.path, tags: sel.tags } }); onApplied(r.files, r.textFields); setOk(done); setTimeout(() => setOk(""), 1800); return true; }
    catch (e) { setErr((e as Error).message); return false; } finally { setBusy(""); }
  };
  const saveAttrs = (path: number[], tags: string[], patch: Record<string, string>, done = "Details saved") =>
    call({ op: "attrs", page, path, tags, attrs: patch }, "Saving details…", done);
  const sectionAction = async (action: "up" | "down" | "first" | "last" | "duplicate" | "hide" | "show" | "delete", doing: string, done: string) => {
    if (!sel?.sec) return false;
    const ok = await call({ op: "section", page, index: sel.sec.index, action }, doing, done);
    if (ok) onClear(); return ok;
  };

  const curPath = useMemo(() => (sel?.kind === "image" && sel.src ? assetPathFor(files, sel.src) : null), [files, sel]);
  const library = useMemo(() => files.filter((f) => IMG.test(f.path) && f.path !== curPath), [files, curPath]);
  const secInfo = sel?.sec ? secs?.find((s) => s.index === sel.sec!.index) : undefined;

  if (!sel) return (<div className="card">
    <h2 style={{ marginTop: 0, display: "flex", alignItems: "center", gap: 8 }}><MousePointerClick size={16} /> Edit</h2>
    <p style={{ margin: "0 0 10px" }}><b>Click anything on the page</b> to change it here.</p>
    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7 }} className="mut">
      <li>Text: words, font, size, spacing, colour, case, link and SEO details</li><li>Picture: replace it, choose another, or write its alt text</li>
      <li>Video or icon: change its address or colour</li><li>Blocks: padding, margins, borders, shadows and opacity</li>
      <li>A section: ask the AI, try 4 styles, move, duplicate, hide or delete it</li><li>Double-click text to type in the page itself</li></ul>
    <button type="button" className="btn sm" style={{ marginTop: 12 }} onClick={() => onAdd(-1)}><Plus size={13} /> Add something to the page</button>
    {reference && <p className="mut" style={{ fontSize: 12.5, margin: "14px 0 0" }}>Reference: <a href={reference.url} target="_blank" rel="noopener noreferrer">{reference.name}</a>{reference.creator ? ` by ${reference.creator}` : ""}</p>}
  </div>);

  const showColor = sel.kind === "text" || sel.kind === "block";
  const withCurrent = (list: string[], cur?: string) => cur && !list.includes(cur) ? [cur, ...list] : list;
  const sizes = st && !SIZES.includes(st.fontSize) && st.fontSize ? [...SIZES, st.fontSize].sort((a, b) => parseFloat(a) - parseFloat(b)) : SIZES;
  const isHeading = /^h[1-6]$/.test(sel.tag), isLinkish = sel.tag === "a" || sel.tag === "button" || !!sel.link;
  const label = sel.kind === "text" ? (isHeading ? "Heading" : isLinkish ? "Button or link" : "Text") : KIND[sel.kind];
  const nowrap = { whiteSpace: "nowrap" } as const;
  const noun = sel.kind === "text" ? (isHeading ? "heading" : isLinkish ? "button" : "text") : sel.kind === "image" ? "picture" : sel.kind === "svg" ? "icon" : sel.kind === "video" ? "video" : sel.tag === "li" || sel.tag === "details" ? "item" : sel.tag === "a" || sel.tag === "button" ? "button" : "block";
  return (<div className="card">
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 3, background: "#f26f2c", flex: "none" }} />
      <h2 style={{ margin: 0, fontSize: 17 }}>{label}</h2><small className="mut">&lt;{sel.tag}&gt;</small>
      <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
        <button type="button" className="btn sm" onClick={() => onNear("parent")} title="Select the part that contains this">Select parent</button>
        <button type="button" className="btn sm" onClick={onClear} aria-label="Stop editing this">Done</button></span>
    </div>
    <div role="status" aria-live="polite" style={{ minHeight: 18, fontSize: 12.5, marginTop: 6 }}>{busy ? <span className="mut">{busy}</span> : ok ? <span style={{ color: "var(--ok, #16a34a)" }}>{ok}</span> : null}</div>
    {err && <p className="err-text" role="alert" style={{ margin: "4px 0" }}>{err}</p>}
    {sel.logo && <LogoBox logo={sel.logo} send={asset} setErr={setErr} done={onClear} />}

    {sel.kind === "text" && <>
      <label htmlFor="in-text" style={{ fontSize: 13, color: "var(--muted)" }}>Words</label>
      <textarea id="in-text" rows={sel.text && sel.text.length > 80 ? 5 : 2} value={text} onChange={(e) => setText(e.target.value)} style={{ width: "100%", marginTop: 4 }}
        onBlur={() => { if (text.trim() && text.trim() !== (sel.text ?? "").trim()) actions.saveText(sel.text ?? "", text.trim()); }} />
      <small className="mut">Click outside the box to save. Or double-click the words in the page.</small>
    </>}

    {sel.link && <>
      <Head icon={<Link2 size={14} />}>Link</Head>
      <select aria-label="Link to one of this site's pages" value={pages.includes(href.split(/[?#]/)[0]) ? href.split(/[?#]/)[0] : ""} disabled={!!busy} style={{ width: "100%", marginBottom: 6 }}
        onChange={(e) => { const v = e.target.value; if (!v) return; setHref(v); setLinkAttrs((a) => ({ ...a, target: "" })); void (async () => { if (await call({ op: "link", page, path: sel.link!.path, tags: sel.link!.tags, href: v }, "Saving link…", "Link changed")) { if ((sel.link!.target ?? "") === "_blank") await saveAttrs(sel.link!.path, sel.link!.tags, { target: "" }, "Link changed"); } })(); }}>
        <option value="">Choose a page of this site…</option>{pages.map((p) => <option key={p} value={p}>{p === "index.html" ? "Home (index.html)" : p}</option>)}</select>
      <input type="text" list="in-pages" value={href} onChange={(e) => setHref(e.target.value)} placeholder="https://…  or  about.html  or  #contact" aria-label="Where this goes" autoComplete="off" spellCheck={false} style={{ width: "100%" }}
        onBlur={() => { if (href.trim() !== sel.link!.href) call({ op: "link", page, path: sel.link!.path, tags: sel.link!.tags, href: href.trim() }, "Saving link…", "Link changed"); }}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
      <datalist id="in-pages">{pages.map((p) => <option key={p} value={p} />)}</datalist>
      <small className="mut">A page of this site, a web address, an email (mailto:) or a part of this page (#name).</small>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 8, marginTop: 8 }}>
        <label style={{ fontSize: 12, color: "var(--muted)" }}>Opens in
          <select aria-label="Link opens in" value={linkAttrs.target ?? ""} onChange={(e) => setLinkAttrs((a) => ({ ...a, target: e.target.value }))}
            onBlur={(e) => { if (e.target.value !== (sel.link!.target ?? "")) saveAttrs(sel.link!.path, sel.link!.tags, { target: e.target.value }); }}
            style={{ width: "100%", marginTop: 3 }}><option value="">Same window</option><option value="_blank">New tab</option><option value="_self">Same window (_self)</option></select></label>
        <label style={{ fontSize: 12, color: "var(--muted)" }}>Relationship (rel)
          <input type="text" aria-label="Link relationship" value={linkAttrs.rel ?? ""} maxLength={80} placeholder="noopener noreferrer" onChange={(e) => setLinkAttrs((a) => ({ ...a, rel: e.target.value }))}
            onBlur={(e) => { if (e.target.value.trim() !== (sel.link!.rel ?? "")) saveAttrs(sel.link!.path, sel.link!.tags, { rel: e.target.value.trim() }); }} style={{ width: "100%", marginTop: 3 }} /></label>
        <label style={{ fontSize: 12, color: "var(--muted)" }}>Accessible name
          <input type="text" aria-label="Link accessible name" value={linkAttrs.ariaLabel ?? ""} maxLength={180} placeholder="Where this link takes you" onChange={(e) => setLinkAttrs((a) => ({ ...a, ariaLabel: e.target.value }))}
            onBlur={(e) => { if (e.target.value.trim() !== (sel.link!.ariaLabel ?? "")) saveAttrs(sel.link!.path, sel.link!.tags, { "aria-label": e.target.value.trim() }); }} style={{ width: "100%", marginTop: 3 }} /></label>
        <label style={{ fontSize: 12, color: "var(--muted)" }}>Title (hover text)
          <input type="text" aria-label="Link title" value={linkAttrs.title ?? ""} maxLength={180} placeholder="More about this page" onChange={(e) => setLinkAttrs((a) => ({ ...a, title: e.target.value }))}
            onBlur={(e) => { if (e.target.value.trim() !== (sel.link!.title ?? "")) saveAttrs(sel.link!.path, sel.link!.tags, { title: e.target.value.trim() }); }} style={{ width: "100%", marginTop: 3 }} /></label>
      </div>
    </>}

    {sel.kind === "image" && <>
      {curPath && files.find((f) => f.path === curPath) && <img src={dataUrl(files.find((f) => f.path === curPath)!)} alt="" style={{ maxWidth: "100%", maxHeight: 130, borderRadius: 8, border: "1px solid var(--line)", display: "block", margin: "6px 0" }} />}
      <button type="button" className="btn dark sm" onClick={() => sel.src && actions.chooseImage(sel.src)}>Upload a new picture or make one with AI</button>
      {curPath && library.length > 0 && <>
        <p style={{ margin: "14px 0 6px", fontSize: 13, color: "var(--muted)" }}>Or use a picture already on this site ({library.length})</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(64px, 1fr))", gap: 8 }}>
          {library.map((f) => (<button key={f.path} type="button" disabled={!!busy} title={f.path} aria-label={`Use ${f.path}`} onClick={() => call({ op: "reuse", from: curPath, to: f.path }, "Changing picture…", "Picture changed")}
            style={{ padding: 0, border: "1px solid var(--line)", borderRadius: 8, overflow: "hidden", background: "var(--soft, #f3f4f6)", cursor: "pointer", aspectRatio: "1" }}>
            <img src={dataUrl(f)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /></button>))}
        </div></>}
      {!curPath && <p className="mut" style={{ fontSize: 12.5 }}>This picture is drawn by the page&apos;s code, so it can only be changed by asking the AI.</p>}
      {!sel.logo && <VideoBox send={asset} setErr={setErr} done={onClear} background={sel.tag !== "img"} />}
      <Head icon={<Type size={14} />}>Picture details</Head>
      <div style={{ display: "grid", gap: 8 }}>
        <label style={{ fontSize: 12, color: "var(--muted)" }}>Alternative text (for search and screen readers)
          <input type="text" aria-label="Picture alternative text" value={attrs.alt} maxLength={180} placeholder="Describe what is in the picture" onChange={(e) => setAttrs((a) => ({ ...a, alt: e.target.value }))}
            onBlur={(e) => { if (e.target.value.trim() !== (sel.attrs.alt ?? "")) saveAttrs(sel.path, sel.tags, { alt: e.target.value.trim() }, "Picture details saved"); }} style={{ width: "100%", marginTop: 3 }} /></label>
        <label style={{ fontSize: 12, color: "var(--muted)" }}>Accessible name (optional)
          <input type="text" aria-label="Picture accessible name" value={attrs.ariaLabel} maxLength={180} placeholder="Short name for this picture" onChange={(e) => setAttrs((a) => ({ ...a, ariaLabel: e.target.value }))}
            onBlur={(e) => { if (e.target.value.trim() !== (sel.attrs.ariaLabel ?? "")) saveAttrs(sel.path, sel.tags, { "aria-label": e.target.value.trim() }, "Picture details saved"); }} style={{ width: "100%", marginTop: 3 }} /></label>
        <label style={{ fontSize: 12, color: "var(--muted)" }}>Title / hover text (optional)
          <input type="text" aria-label="Picture title" value={attrs.title} maxLength={180} placeholder="Extra context on hover" onChange={(e) => setAttrs((a) => ({ ...a, title: e.target.value }))}
            onBlur={(e) => { if (e.target.value.trim() !== (sel.attrs.title ?? "")) saveAttrs(sel.path, sel.tags, { title: e.target.value.trim() }, "Picture details saved"); }} style={{ width: "100%", marginTop: 3 }} /></label>
      </div>
    </>}

    {sel.kind === "svg" && <>
      <button type="button" className="btn dark sm" onClick={() => sel.index !== undefined && actions.editVector(sel.index)}>Replace it with another drawing</button>
      <Row label="Colour" hint="Changes every colour inside this drawing."><ColorField label="Icon colour" value={icon ?? sel.iconColor ?? st?.color ?? ""} onChange={(color, typed) => {
        if (sel.index === undefined) return; setIcon(color); if (timer.current) clearTimeout(timer.current);
        const go = () => call({ op: "svgcolor", page, index: sel.index, color }, "Recolouring…", "Colour changed"); if (typed) go(); else timer.current = setTimeout(go, 500); }} /></Row>
      <Row label="Size" hint="Drag to make it smaller or bigger; it keeps its shape."><span style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input type="range" aria-label="Drawing size" min={12} max={600} step={2} value={Math.round(parseFloat(st?.width ?? "") || 96)} onChange={(e) => style({ width: `${e.target.value}px`, height: "auto" }, 350)} style={{ flex: 1 }} />
        <span className="mut" style={{ fontSize: 12, minWidth: 44 }}>{Math.round(parseFloat(st?.width ?? "") || 0) || ""}px</span>
        <button type="button" className="btn sm" onClick={() => style({ width: "", height: "" })}>Reset</button></span></Row>
    </>}

    {sel.kind === "video" && <>
      <input type="url" value={video} onChange={(e) => setVideo(e.target.value)} placeholder={sel.tags?.[sel.tags.length - 1]?.toLowerCase() === "video" ? "Paste a video file address (…/hero.mp4 or .webm)" : "Paste a new YouTube, Vimeo, Spotify… address"} aria-label="New video address" autoComplete="off" spellCheck={false} style={{ width: "100%" }} />
      <button type="button" className="btn dark sm" style={{ marginTop: 8 }} disabled={!video.trim() || !!busy} onClick={() => call({ op: "video", page, path: sel.path, tags: sel.tags, url: video.trim() }, "Changing video…", "Video changed")}>Change video</button>
      <button type="button" className="btn sm" style={{ marginTop: 8, marginLeft: 6 }} disabled={!!busy} onClick={async () => { if (await asset({ kind: "videoback" }, "Changing it to a picture…", "It is a picture now: click it to change the picture")) onClear(); }}>Use a picture instead</button>
    </>}

    {(showColor || sel.kind === "image") && <>
      <Head icon={<Palette size={14} />}>Colour &amp; shape</Head>
      {showColor && <Row label="Colour"><ColorField label="Text colour" value={st?.color ?? ""} onChange={(c, typed) => style({ color: c }, typed ? 0 : 500)} /></Row>}
      {sel.kind === "text" && !isLinkish && <details style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "6px 10px" }}><summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 13 }}>Gradient text</summary><GradientPicker label="Gradient text" text siteColours={siteColours} onApply={(g) => style({ textGradient: g })} onRemove={() => style({ textGradient: "" })} /></details>}
      {sel.kind === "text" && isLinkish && <>
        <Row label="Button colour"><span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><ColorField label="Button colour" value={st?.background ?? ""} onChange={(c, typed) => style({ background: c, gradient: "" }, typed ? 0 : 500)} /><button type="button" className="btn sm" onClick={() => style({ background: "transparent", gradient: "" })}>None</button></span></Row>
        <details style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "6px 10px" }}><summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 13 }}>Gradient button</summary><GradientPicker label="Button gradient" siteColours={siteColours} onApply={(g) => style({ gradient: g })} onRemove={() => style({ gradient: "" })} /></details>
        <Row label="Corners"><span style={{ display: "flex", gap: 6, flexWrap: "wrap" }} role="group" aria-label="Button corners">{[["0px", "Square"], ["8px", "Soft"], ["16px", "Round"], ["999px", "Pill"]].map(([v, n]) => <button key={v} type="button" className={"btn sm" + (st?.borderRadius === v ? " dark" : "")} aria-pressed={st?.borderRadius === v} onClick={() => style({ borderRadius: v })}>{n}</button>)}</span></Row>
      </>}
      {sel.kind === "block" && <Row label="Background"><span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <ColorField label="Background colour" value={st?.background ?? ""} onChange={(c, typed) => style({ background: c }, typed ? 0 : 500)} />
        <button type="button" className="btn sm" onClick={() => style({ background: "transparent" })}>None</button></span></Row>}
      {sel.kind === "block" && <details style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "6px 10px" }}><summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 13 }}>Gradient background</summary><GradientPicker label="Gradient background" siteColours={siteColours} onApply={(g) => style({ gradient: g })} onRemove={() => style({ gradient: "" })} /></details>}
      {sel.tags.includes("form") && <details open style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "6px 10px" }}><summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 13 }}>Form style</summary>
        <FormStylePicker onPick={(look, accent) => call({ op: "formstyle", page, path: sel.path, tags: sel.tags, look, accent }, "Changing the form…", look === "site" ? "The form has the website’s own look again" : "Form style changed")} />
        <div style={{ fontWeight: 600, fontSize: 13, margin: "12px 0 6px" }}>Field layout</div>
        <FieldLayoutPicker onPick={(layout) => call({ op: "formlayout", page, path: sel.path, tags: sel.tags, layout }, "Arranging the fields…", layout === "site" ? "The fields sit as the website made them again" : "Field layout changed")} />
        <div style={{ fontWeight: 600, fontSize: 13, margin: "12px 0 6px" }}>Choice buttons &amp; tick boxes</div>
        <ChoiceStylePicker onPick={(style, accent) => call({ op: "formchoices", page, path: sel.path, tags: sel.tags, style, accent }, "Styling the choices…", style === "site" ? "The choices look as the website made them again" : "Choice style changed")} /></details>}
      {sel.tags.includes("form") && <details style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "6px 10px" }}><summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 13 }}>Add a field</summary>
        <div style={{ paddingTop: 8 }}><AddFieldForm busy={!!busy} onAdd={(field) => call({ op: "formfield", page, path: sel.path, tags: sel.tags, field }, "Adding the field…", field.second ? `Fields added: ${field.label} and ${field.second.label}` : `Field added: ${field.label}`)} /></div></details>}
      {sel.kind === "image" && <Row label="Size" hint="Drag to make it smaller or bigger; it keeps its shape."><span style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input type="range" aria-label="Picture size" min={16} max={900} step={2} value={Math.round(parseFloat(st?.width ?? "") || 120)} onChange={(e) => style({ width: `${e.target.value}px`, height: "auto" }, 350)} style={{ flex: 1 }} />
        <span className="mut" style={{ fontSize: 12, minWidth: 44 }}>{Math.round(parseFloat(st?.width ?? "") || 0) || ""}px</span>
        <button type="button" className="btn sm" onClick={() => style({ width: "", height: "" })}>Reset</button></span></Row>}
      {(sel.kind === "image" || sel.kind === "block") && <Row label="Shape"><ShapePicker onPick={(s) => style({ shape: s })} /></Row>}
      {sel.kind === "text" && <>
        <Row label="Size"><select aria-label="Text size" value={st?.fontSize ?? ""} onChange={(e) => style({ fontSize: e.target.value })} style={{ width: "100%" }}>{sizes.map((s) => <option key={s} value={s}>{s}</option>)}</select></Row>
        <Row label="Weight"><select aria-label="Text weight" value={WEIGHTS.some(([v]) => v === st?.fontWeight) ? st?.fontWeight : ""} onChange={(e) => style({ fontWeight: e.target.value })} style={{ width: "100%" }}>{!WEIGHTS.some(([v]) => v === st?.fontWeight) && <option value="">{st?.fontWeight}</option>}{WEIGHTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Row>
        <Row label="Align"><span style={{ display: "flex", gap: 6 }} role="group" aria-label="Text alignment">{["left", "center", "right"].map((a) => <button key={a} type="button" className={"btn sm" + (st?.textAlign === a ? " dark" : "")} aria-pressed={st?.textAlign === a} onClick={() => style({ textAlign: a })} style={nowrap}>{a[0].toUpperCase() + a.slice(1)}</button>)}</span></Row></>}
      {(sel.kind === "block" || sel.kind === "image") && <Row label="Corners"><select aria-label="Corner roundness" value={RADII.includes(st?.borderRadius ?? "") ? st?.borderRadius : ""} onChange={(e) => style({ borderRadius: e.target.value })} style={{ width: "100%" }}>{!RADII.includes(st?.borderRadius ?? "") && <option value="">{st?.borderRadius || "0px"}</option>}{RADII.map((r) => <option key={r} value={r}>{r === "0px" ? "Square" : r === "999px" ? "Fully round" : r}</option>)}</select></Row>}

      {showColor && <>
        <Head icon={<Type size={14} />}>Typography</Head>
        <Row label="Font"><select aria-label="Font family" value={st?.fontFamily ?? ""} onChange={(e) => style({ fontFamily: e.target.value })} style={{ width: "100%" }}>{withCurrent(FONTS, st?.fontFamily).map((f) => <option key={f} value={f}>{f}</option>)}</select></Row>
        <Row label="Line height"><select aria-label="Line height" value={st?.lineHeight ?? ""} onChange={(e) => style({ lineHeight: e.target.value })} style={{ width: "100%" }}>{withCurrent(LINES, st?.lineHeight).map((l) => <option key={l} value={l}>{l}</option>)}</select></Row>
        <Row label="Spacing"><select aria-label="Letter spacing" value={st?.letterSpacing ?? ""} onChange={(e) => style({ letterSpacing: e.target.value })} style={{ width: "100%" }}>{withCurrent(["normal", "0", "0.02em", "0.05em", "0.1em", "-0.02em"], st?.letterSpacing).map((l) => <option key={l} value={l}>{l}</option>)}</select></Row>
        <Row label="Case"><span style={{ display: "flex", gap: 6, flexWrap: "wrap" }} role="group" aria-label="Text case">{["none", "uppercase", "lowercase", "capitalize"].map((v) => <button key={v} type="button" className={"btn sm" + (st?.textTransform === v ? " dark" : "")} aria-pressed={st?.textTransform === v} onClick={() => style({ textTransform: v })}>{v === "none" ? "As typed" : v[0].toUpperCase() + v.slice(1)}</button>)}</span></Row>
        <Row label="Style"><span style={{ display: "flex", gap: 6 }} role="group" aria-label="Font style">{["normal", "italic"].map((v) => <button key={v} type="button" className={"btn sm" + ((st?.fontStyle ?? "normal") === v ? " dark" : "")} aria-pressed={(st?.fontStyle ?? "normal") === v} onClick={() => style({ fontStyle: v })}>{v[0].toUpperCase() + v.slice(1)}</button>)}</span></Row>
        <Row label="Underline"><span style={{ display: "flex", gap: 6 }} role="group" aria-label="Text decoration">{["none", "underline", "line-through"].map((v) => <button key={v} type="button" className={"btn sm" + (st?.textDecoration === v ? " dark" : "")} aria-pressed={st?.textDecoration === v} onClick={() => style({ textDecoration: v })}>{v === "none" ? "None" : v === "line-through" ? "Strike" : "Underline"}</button>)}</span></Row>
      </>}

      <Head icon={<Palette size={14} />}>Spacing</Head>
      <Row label="Padding"><input type="text" list="in-space" aria-label="Inner spacing" value={st?.padding ?? ""} placeholder="e.g. 24px 20px" maxLength={120} onChange={(e) => setSt((s) => (s ? { ...s, padding: e.target.value } as typeof s : s))}
        onBlur={(e) => { if (e.target.value.trim() && e.target.value.trim() !== (sel.style.padding ?? "")) style({ padding: e.target.value.trim() }); }} style={{ width: "100%" }} /></Row>
      <Row label="Margin"><input type="text" list="in-space" aria-label="Outer spacing" value={st?.margin ?? ""} placeholder="e.g. 0 auto" maxLength={120} onChange={(e) => setSt((s) => (s ? { ...s, margin: e.target.value } as typeof s : s))}
        onBlur={(e) => { if (e.target.value.trim() && e.target.value.trim() !== (sel.style.margin ?? "")) style({ margin: e.target.value.trim() }); }} style={{ width: "100%" }} /></Row>
      <datalist id="in-space">{SPACING.map((s) => <option key={s} value={s} />)}</datalist>

      <Head icon={<Sparkles size={14} />}>Borders &amp; effects</Head>
      <Row label="Border"><span style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        <select aria-label="Border width" value={st?.borderWidth ?? "0px"} onChange={(e) => style({ borderWidth: e.target.value })} style={{ width: 84 }}>{withCurrent(["0px", "1px", "2px", "4px", "8px"], st?.borderWidth).map((w) => <option key={w} value={w}>{w}</option>)}</select>
        <select aria-label="Border style" value={st?.borderStyle ?? "none"} onChange={(e) => style({ borderStyle: e.target.value })} style={{ width: 100 }}>{["none", "solid", "dashed", "dotted", "double"].map((b) => <option key={b} value={b}>{b}</option>)}</select>
        <ColorField label="Border colour" value={st?.borderColor ?? ""} onChange={(c, typed) => style({ borderColor: c }, typed ? 0 : 500)} /></span></Row>
      <Row label="Shadow"><select aria-label="Shadow" value={st?.boxShadow ?? "none"} onChange={(e) => style({ boxShadow: e.target.value })} style={{ width: "100%" }}>{withCurrent(SHADOWS, st?.boxShadow).map((s) => <option key={s} value={s}>{s === "none" ? "None" : s.length > 34 ? s.slice(0, 32) + "…" : s}</option>)}</select></Row>
      <Row label="Fade"><input type="range" aria-label="Opacity" min="0.2" max="1" step="0.05" value={Number(st?.opacity ?? 1)} onChange={(e) => style({ opacity: e.target.value }, 150)} style={{ width: "100%" }} /></Row>
      <Row label="Display"><select aria-label="Display" value={st?.display ?? ""} onChange={(e) => style({ display: e.target.value })} style={{ width: "100%" }}>{withCurrent(["block", "inline", "inline-block", "flex", "inline-flex", "grid", "none"], st?.display).map((v) => <option key={v} value={v}>{v}</option>)}</select></Row>
      <button type="button" className="btn sm" style={{ marginTop: 6 }} onClick={() => style({ color: "", background: "", fontSize: "", fontWeight: "", textAlign: "", borderRadius: "", fontFamily: "", lineHeight: "", letterSpacing: "", padding: "", margin: "", borderWidth: "", borderStyle: "", borderColor: "", boxShadow: "", opacity: "", textTransform: "", fontStyle: "", textDecoration: "", display: "" })}>Reset how this looks</button>
    </>}

    <hr style={{ border: 0, borderTop: "1px solid var(--line)", margin: "18px 0 4px" }} />
    <Head icon={<Trash2 size={14} />}>Copy or remove</Head>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
      <button type="button" className="btn sm" disabled={!!busy} title="Put a copy right after it (a button next to a button, another card, another question)"
        onClick={async () => { if (await call({ op: "duplicate", page, path: sel.path, tags: sel.tags }, "Copying…", `${noun[0].toUpperCase() + noun.slice(1)} copied`)) onClear(); }}><Copy size={13} /> Duplicate this {noun}</button>
      <button type="button" className="btn danger sm" disabled={!!busy}
        onClick={async () => { if (!(await askSure(`Remove this ${noun} from the page?${sel.kind === "image" ? " The picture file stays on the site, in case another page uses it." : ""} You can bring it back from History.`))) return; if (await call({ op: "remove", page, path: sel.path, tags: sel.tags }, "Removing…", `${noun[0].toUpperCase() + noun.slice(1)} removed`)) onClear(); }}><Trash2 size={13} /> Remove this {noun}</button>
      {sel.link && (sel.link.path.join(".") !== sel.path.join(".")) && <button type="button" className="btn danger sm" disabled={!!busy} title="The link or button around this"
        onClick={async () => { if (!(await askSure("Remove the whole link or button that contains this? You can bring it back from History."))) return; if (await call({ op: "remove", page, path: sel.link!.path, tags: sel.link!.tags }, "Removing…", "Link removed")) onClear(); }}><Trash2 size={13} /> Remove the whole link or button</button>}
    </div>
    <small className="mut" style={{ display: "block", marginTop: 6 }}>To remove a card, FAQ entry or menu item, click it, press “Select parent” until the whole thing is outlined, then remove it.</small>

    {sel.sec && <>
      <hr style={{ border: 0, borderTop: "1px solid var(--line)", margin: "18px 0 4px" }} />
      <Head icon={<Sparkles size={14} />}>This section{secInfo ? `: ${secInfo.label}` : ""}</Head>
      <button type="button" className="btn sm" onClick={() => onNear("section")} style={{ marginBottom: 8 }}>Select the whole section</button>
      <label htmlFor="in-ask" style={{ fontSize: 13, color: "var(--muted)", display: "block" }}>Ask the AI to change just this section</label>
      <textarea id="in-ask" rows={2} value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Make the heading bigger, put the picture on the right…" maxLength={500} style={{ width: "100%", marginTop: 4 }} />
      <button type="button" className="btn dark sm" style={{ marginTop: 6 }} disabled={ask.trim().length < 3 || !!busy} onClick={async () => { if (await call({ op: "instruct", page, index: sel.sec!.index, instruction: ask.trim() }, "The AI is changing this section (up to a minute)…", "Section changed")) { setAsk(""); onClear(); } }}><Wand2 size={13} /> Change with AI</button>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
        <button type="button" className="btn sm" onClick={() => onStyles(sel.sec!.index)}>Show 4 styles</button>
        <button type="button" className="btn sm" disabled={!!busy} onClick={() => void sectionAction("first", "Moving…", "Moved to the top")} title="Move this section to the top"><ChevronsUp size={13} /> First</button>
        <button type="button" className="btn sm" disabled={!!busy} onClick={() => void sectionAction("up", "Moving…", "Moved up")}><ArrowUp size={13} /> Up</button>
        <button type="button" className="btn sm" disabled={!!busy} onClick={() => void sectionAction("down", "Moving…", "Moved down")}><ArrowDown size={13} /> Down</button>
        <button type="button" className="btn sm" disabled={!!busy} onClick={() => void sectionAction("last", "Moving…", "Moved to the bottom")} title="Move this section to the bottom"><ChevronsDown size={13} /> Last</button>
        <button type="button" className="btn sm" disabled={!!busy} onClick={() => void sectionAction("duplicate", "Copying…", "Section duplicated")}><Copy size={13} /> Duplicate</button>
        <button type="button" className="btn sm" disabled={!!busy} onClick={() => void sectionAction(sel.sec!.hidden ? "show" : "hide", "Saving…", sel.sec!.hidden ? "Section shown" : "Section hidden")}>{sel.sec!.hidden ? <Eye size={13} /> : <EyeOff size={13} />}{sel.sec!.hidden ? " Show" : " Hide"}</button>
        <button type="button" className="btn sm" onClick={() => onAdd(sel.sec!.index)}><Plus size={13} /> Add after</button>
        <button type="button" className="btn danger sm" disabled={!!busy} onClick={async () => { if (!(await askSure("Delete this section from the page? You can bring it back from History."))) return; await sectionAction("delete", "Deleting…", "Section deleted"); }}><Trash2 size={13} /> Delete</button>
      </div>
    </>}
  </div>);
}
