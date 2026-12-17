"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, Radio, Sparkles, Headphones, Image as ImageIcon, LayoutTemplate, Minus, MousePointerClick, Music, Plus, Podcast, Search, Share2, SquarePlay, Video, MoveVertical, Clapperboard, Film, Smile, MapPin, FormInput, GalleryHorizontal, type LucideIcon } from "lucide-react";
import { api, useToast } from "@/components/ui";
import { dataUrl, type DFile } from "@/components/DraftPreview";
import type { DraftFields } from "@/components/DraftTextEditor";
import type { PageSection } from "@/components/useSections";
import { Thumb } from "@/components/Thumb";

type Variant = { id: string; name: string; description: string; html?: string };
type SectionType = { key: string; label: string; cat?: string; variants: Variant[] };
type Field = { key: string; label: string; type: "text" | "url" | "urls" | "select" | "icon"; placeholder?: string; options?: string[]; default?: string };
type ElementType = SectionType & { category: string; hint: string; fields: Field[] };
type Meta = { types: SectionType[]; elements: ElementType[]; icons?: Record<string, string>; photos?: string[]; kit?: { css: string; js: string }; fonts?: string };
type Sel = { kind: "cat"; key: string } | { kind: "sec"; key: string } | { kind: "grp"; key: string };

const CATS = ["Media", "Social", "Buttons", "Icons", "Maps", "Forms", "Utility"];
const ICON: Record<string, LucideIcon> = { livefeed: Radio, image: ImageIcon, youtube: SquarePlay, vimeo: Video, spotify: Music, soundcloud: Headphones, applemusic: Music, podcasts: Podcast, instagram: Clapperboard, tiktok: Film, social: Share2, icon: Smile, map: MapPin, form: FormInput, videos: GalleryHorizontal, feed: GalleryHorizontal, reels: Clapperboard, ytgallery: SquarePlay, button: MousePointerClick, divider: Minus, spacer: MoveVertical };

/** Every stylesheet the page links to, so each section style is previewed in the site's own colours, fonts and spacing. */
function siteCss(files: DFile[], page: string): string {
  const html = files.find((f) => f.path === page)?.content ?? "";
  const dir = page.includes("/") ? page.slice(0, page.lastIndexOf("/") + 1) : ""; let all = "";
  for (const m of html.matchAll(/<link[^>]+rel=["']?stylesheet[^>]*>/gi)) {
    const href = m[0].match(/href=["']([^"']+)["']/i)?.[1]; if (!href || /^([a-z]+:|\/\/)/i.test(href)) continue;
    const out: string[] = [];
    for (const x of (dir + href.split(/[?#]/)[0]).split("/")) { if (x === "." || x === "") continue; if (x === "..") out.pop(); else out.push(x); }
    all += (files.find((f) => f.path === out.join("/") && !f.b64)?.content ?? "").slice(0, 80_000) + "\n";
  }
  return all;
}

/** Small copies (480px wide JPEG) of the draft's own photos, so a preview frame can show them: the frame cannot open the draft's files by path,
    and the full files are far too big to repeat in every preview. Keyed by the path as a page at `page` would write it. */
function usePreviewPhotos(files: DFile[], page: string, wanted?: string[]): Record<string, string> {
  const [map, setMap] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true; const up = "../".repeat(page.split("/").length - 1);
    // photographs before PNGs (a PNG is often a graphic or a picture with words in it)
    const all = files.filter((f) => f.b64 && /\.(jpe?g|png|webp|avif)$/i.test(f.path) && !/logo|icon|favicon/i.test(f.path));
    const fresh = wanted?.length ? all.filter((f) => wanted.includes(up + f.path)) : [];   // exactly the pictures the previews use, so none is left blank
    const pics = fresh.length ? fresh : [...all.filter((f) => !/\.png$/i.test(f.path)), ...all.filter((f) => /\.png$/i.test(f.path))].slice(0, 6);
    (async () => {
      const out: Record<string, string> = {};
      for (const f of pics) {
        try {
          const img = new Image(); img.src = dataUrl(f); await img.decode();
          const w = Math.min(480, img.naturalWidth), h = Math.round((img.naturalHeight / img.naturalWidth) * w);
          const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d")?.drawImage(img, 0, 0, w, h);
          out[up + f.path] = c.toDataURL("image/jpeg", 0.72);
        } catch { /* a picture that cannot be read keeps its empty frame */ }
      }
      if (live) setMap(out);
    })();
    return () => { live = false; };
  }, [files, page, wanted]);
  return map;
}

/** The insert picker, laid out like Framer's Elements panel: groups on the left (with search), a grid of tiles on the right. Pick a tile,
    fill in its details if it has any, pick a style, and it is added right after the section you choose. Opened from the card on the
    draft screen, or from "+ Add section" between two sections in the preview. Every addition is one step in History. */
export function AddSection({ draftId, activePath, files, sections, onAdded, presetAfter = null, onClose, startGen = false, startOn = "sections" }: {
  draftId: string; activePath: string; files: DFile[]; sections: PageSection[] | null; onAdded: (files: DFile[], textFields: DraftFields) => void;
  presetAfter?: number | null; onClose?: () => void; startGen?: boolean; startOn?: "sections" | "elements" | "livefeed";
}) {
  const [open, setOpen] = useState(false);
  if (onClose) return <Panel {...{ draftId, activePath, files, sections, onAdded, presetAfter, onClose, startGen, startOn }} />;
  return (<div className="card">
    <h2 style={{ marginTop: 0, display: "flex", alignItems: "center", gap: 8 }}><LayoutTemplate size={16} /> Add to the page</h2>
    <p className="mut" style={{ marginTop: -6, fontSize: 13 }}>Sections, pictures, videos, music, social links, buttons and more. In the preview you can also hover the line between two sections and press <b>+ Add section</b>.</p>
    <button type="button" className="btn dark" onClick={() => setOpen(true)}><Plus size={14} /> Add to {activePath}</button>
    {open && <Panel {...{ draftId, activePath, files, sections, onAdded }} presetAfter={null} onClose={() => setOpen(false)} />}
  </div>);
}

function Panel({ draftId, activePath, files, sections, onAdded, presetAfter, onClose, startGen = false, startOn = "sections" }: {
  draftId: string; activePath: string; files: DFile[]; sections: PageSection[] | null; onAdded: (files: DFile[], textFields: DraftFields) => void; presetAfter: number | null; onClose: () => void; startGen?: boolean; startOn?: "sections" | "elements" | "livefeed";
}) {
  const { toast, el } = useToast();
  const [meta, setMeta] = useState<Meta | null>(null);
  // while this window is open the page behind it must not scroll
  useEffect(() => { const h = document.documentElement, b = document.body, ph = h.style.overflow, pb = b.style.overflow; h.style.overflow = "hidden"; b.style.overflow = "hidden"; return () => { h.style.overflow = ph; b.style.overflow = pb; }; }, []);
  const [sel, setSel] = useState<Sel>(startOn === "livefeed" ? { kind: "cat", key: "Social" } : startOn === "elements" ? { kind: "cat", key: "Media" } : { kind: "grp", key: "Welcome" }); const [elm, setElm] = useState<string | null>(startOn === "livefeed" ? "livefeed" : null);
  const [q, setQ] = useState(""); const [after, setAfter] = useState<string>(presetAfter === null ? "end" : String(presetAfter));
  const [vals, setVals] = useState<Record<string, Record<string, string>>>({});
  const [gen, setGen] = useState(startGen); const [want, setWant] = useState(""); const [peek, setPeek] = useState<{ name: string; doc: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null); const [err, setErr] = useState("");
  const hoverT = useRef<ReturnType<typeof setTimeout>>(undefined);   // pointing at a category shows it after a moment, as in Wix
  useEffect(() => () => clearTimeout(hoverT.current), []);
  useEffect(() => { api(`/api/v1/admin/drafts/${draftId}/sections?page=${encodeURIComponent(activePath)}`).then((r: Meta) => setMeta(r)).catch((e) => setErr(e.message)); }, [draftId, activePath]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const css = useMemo(() => siteCss(files, activePath), [files, activePath]);
  const photos = usePreviewPhotos(files, activePath, meta?.photos);

  const add = async (kind: "section" | "element", type: string, variant: string, params: Record<string, string>) => {
    setErr(""); setBusy(variant);
    try {
      const r = await api(`/api/v1/admin/drafts/${draftId}/sections`, { method: "PUT", body: { file: activePath, kind, type, variant, params, after: after === "end" ? undefined : Number(after) } });
      onAdded(r.files, r.textFields); toast(kind === "element" ? "Added. Click it in the preview to change it." : "Added. Click its text in the preview to personalise it."); onClose();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };

  const fillArt = async () => {
    setErr(""); setBusy("art");
    try {
      const r = await api(`/api/v1/admin/drafts/${draftId}/sections`, { method: "POST" });
      if (!r.count) { toast("There are no empty pictures on the site."); setBusy(null); return; }
      onAdded(r.files, r.textFields); toast(`Filled ${r.count} empty picture${r.count === 1 ? "" : "s"}. Click one in the preview to replace it.`); onClose();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const generate = async () => {
    setErr(""); setBusy("gen");
    try {
      const r = await api(`/api/v1/admin/drafts/${draftId}/sections/generate`, { method: "POST", body: { file: activePath, want, after: after === "end" ? undefined : Number(after) } });
      onAdded(r.files, r.textFields); toast("Added. Click its text in the preview to personalise it."); onClose();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const pageDoc = (html: string, scroll = false) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${meta?.fonts ?? ""}${meta?.kit?.css ?? ""}${css}</style></head><body style="margin:0${scroll ? "" : ";overflow:hidden"}">${html.replace(/url\('([^']+)'\)/g, (m, u: string) => (photos[u] ? `url('${photos[u]}')` : m))}${meta?.kit?.js ? `<script>${meta.kit.js.replace(/<\//g, "<\\/")}</script>` : ""}</body></html>`;   // the motion kit runs inside the preview, so each style shows how it moves
  const query = q.trim().toLowerCase();
  const places = (sections ?? []).filter((s) => s.kind !== "footer");
  const el0 = meta?.elements.find((t) => t.key === elm) ?? null;
  const tiles = meta ? (query
    ? [...meta.elements.filter((t) => t.label.toLowerCase().includes(query) || t.category.toLowerCase().includes(query)).map((t) => ({ k: "el" as const, key: t.key, label: t.label, sub: t.category })),
       ...meta.types.filter((t) => t.label.toLowerCase().includes(query)).map((t) => ({ k: "sec" as const, key: t.key, label: t.label, sub: "Section" }))]
    : sel.kind === "cat" ? meta.elements.filter((t) => t.category === sel.key).map((t) => ({ k: "el" as const, key: t.key, label: t.label, sub: "" })) : []) : [];
  const groups = meta ? [...new Set(meta.types.map((t) => t.cat ?? "More"))] : [];
  const grpTypes = sel.kind === "grp" && !query ? (meta?.types.filter((t) => (t.cat ?? "More") === sel.key) ?? []) : [];
  const curSec = sel.kind === "sec" && !query ? meta?.types.find((t) => t.key === sel.key) : undefined;
  const showSecs = curSec ? [curSec] : grpTypes;
  const pickTile = (t: { k: "el" | "sec"; key: string }) => { setErr(""); if (t.k === "el") { setElm(t.key); if (query) { const c = meta?.elements.find((x) => x.key === t.key)?.category ?? "Media"; setSel({ kind: "cat", key: c }); setQ(""); } } else { setSel({ kind: "sec", key: t.key }); setElm(null); setQ(""); } };
  const setVal = (type: string, k: string, v: string) => setVals((o) => ({ ...o, [type]: { ...o[type], [k]: v } }));
  const paramsFor = (t: ElementType) => Object.fromEntries(t.fields.map((f) => [f.key, vals[t.key]?.[f.key] ?? f.default ?? ""]));

  const side = (active: boolean): React.CSSProperties => ({ display: "block", width: "100%", textAlign: "left", padding: "8px 10px", border: 0, borderRadius: 8, background: active ? "var(--soft, #f3f4f6)" : "none", color: "var(--ink)", fontWeight: active ? 650 : 400, fontSize: 14, cursor: "pointer" });
  const head: React.CSSProperties = { fontSize: 11, letterSpacing: ".06em", color: "var(--muted)", padding: "12px 10px 4px", textTransform: "uppercase" };
  /* Laid out like Wix's "Add Section" window: "+ Blank Section" and the categories on the left (pointing at one shows it), two columns
     of large designs in the site's own colours and photos on the right; pointing at a design dims it and shows "Add Section" and a
     preview eye. A design goes in below the chosen section (the small line under the title says where, and can change it). */
  return (<div role="dialog" aria-modal="true" aria-labelledby="ins-h" className="ins-root" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", zIndex: 50, display: "grid", placeItems: "center", padding: 16 }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <style>{`.ins{display:grid;grid-template-columns:200px minmax(0,1fr);gap:0;min-height:0}@media(max-width:720px){.ins{grid-template-columns:minmax(0,1fr)}.ins-side{border-right:0!important;border-bottom:1px solid var(--line);max-height:170px}}.ins-wall{columns:2 260px;column-gap:18px}.ins-wall .ins-card{break-inside:avoid;margin-bottom:18px}.ins-card{cursor:pointer}.ins-frame{position:relative;border-radius:12px;overflow:hidden;padding:6px;background:var(--soft,#f3f4f6);transition:box-shadow .15s}.ins-card:hover .ins-frame,.ins-card:focus-within .ins-frame{box-shadow:0 0 0 2px var(--line)}.ins-hover{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:8px;background:rgba(40,40,40,.38);opacity:0;transition:opacity .15s}.ins-card:hover .ins-hover,.ins-hover:focus-within{opacity:1}.ins-pill{border:0;border-radius:999px;background:#fff;color:#1a1a1a;font:600 13px system-ui,sans-serif;padding:8px 16px;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.15)}.ins-pill.eye{padding:8px 10px;display:grid;place-items:center}.ins-pill:disabled{opacity:.6;cursor:default}@media(hover:none){.ins-hover{opacity:1;background:none;align-items:flex-end;justify-content:flex-end;padding:10px}}.ins-tile:hover{background:var(--soft,#f3f4f6)}.ins-root,.ins-root *{overscroll-behavior:contain}`}</style>
    <div className="card" style={{ width: "min(1040px, 100%)", height: "min(780px, 94vh)", display: "flex", flexDirection: "column", padding: 0, overflow: "hidden", borderRadius: 18 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "16px 20px 6px", flexWrap: "wrap" }}>
        <h2 id="ins-h" style={{ margin: 0, fontSize: 18 }}>{sel.kind === "cat" ? "Add Elements" : "Add Section"}</h2>
        <button type="button" className="btn sm" disabled={!!busy} onClick={fillArt} title="Puts a drawn picture in every empty grey picture frame so you can click it and replace it" style={{ marginLeft: "auto" }}>{busy === "art" ? "Filling…" : "Fill empty pictures"}</button>
        <button type="button" className="btn sm" onClick={() => { setGen((g) => !g); setErr(""); }} aria-expanded={gen} style={{ color: "var(--orange)", border: 0, background: "none" }}><Sparkles size={14} aria-hidden="true" /> Generate with AI</button>
        <button type="button" onClick={onClose} autoFocus aria-label="Close" style={{ width: 32, height: 32, borderRadius: "50%", border: 0, background: "var(--soft, #f3f4f6)", color: "var(--ink)", cursor: "pointer", fontSize: 15 }}>✕</button>
      </div>
      <label className="mut" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, padding: "0 20px 10px", borderBottom: "1px solid var(--line)" }}>Adds to {activePath},
        <select value={after} onChange={(e) => setAfter(e.target.value)} aria-label="Where to add it" style={{ maxWidth: 300, fontSize: 12.5, padding: "2px 6px" }}>
          <option value="end">at the end of the page</option>{places.map((s) => <option key={s.index} value={s.index}>below “{s.label}”</option>)}</select></label>
      {gen && <div style={{ display: "flex", gap: 8, padding: "10px 16px", borderBottom: "1px solid var(--line)", flexWrap: "wrap" }}>
        <input value={want} onChange={(e) => setWant(e.target.value)} maxLength={600} placeholder="Describe the section, for example: three upcoming events with date, place and a sign-up link" aria-label="Describe the section to generate" style={{ flex: 1, minWidth: 220 }} onKeyDown={(e) => { if (e.key === "Enter" && want.trim().length >= 5 && !busy) generate(); }} />
        <button type="button" className="btn dark sm" disabled={!!busy || want.trim().length < 5} onClick={generate}><Sparkles size={13} /> {busy === "gen" ? "Writing…" : "Generate"}</button>
        {err && <span className="err-text" role="alert" style={{ flexBasis: "100%" }}>{err}</span>}</div>}
      <div className="ins" style={{ flex: 1, overflow: "hidden" }}>
        <nav className="ins-side" aria-label="Groups" style={{ borderRight: "1px solid var(--line)", overflow: "auto", padding: 8 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 6, border: "1px solid var(--line)", borderRadius: 8, padding: "6px 8px", margin: "2px 2px 6px" }}><Search size={14} aria-hidden="true" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search elements and sections" style={{ border: 0, outline: 0, background: "none", font: "inherit", fontSize: 14, width: "100%", color: "inherit" }} /></label>
          {meta?.types.some((t) => t.key === "blank") && <button type="button" style={{ ...side(sel.kind === "grp" && sel.key === "Blank" && !query), color: "var(--orange)", fontWeight: 650 }} onClick={() => { setSel({ kind: "grp", key: "Blank" }); setElm(null); setQ(""); }}><Plus size={13} aria-hidden="true" /> Blank section</button>}
          <div style={head}>Sections</div>
          {groups.filter((g) => g !== "Blank").map((g) => { const go = () => { setSel({ kind: "grp", key: g }); setElm(null); setQ(""); };
            return <button key={g} type="button" style={side(sel.kind === "grp" && sel.key === g && !query)} aria-current={sel.kind === "grp" && sel.key === g && !query} onClick={go}
              onMouseEnter={() => { clearTimeout(hoverT.current); hoverT.current = setTimeout(go, 160); }} onMouseLeave={() => clearTimeout(hoverT.current)}>{g}</button>; })}
          <div style={head}>Elements</div>
          {CATS.map((c) => <button key={c} type="button" style={side(sel.kind === "cat" && sel.key === c && !query)} aria-current={sel.kind === "cat" && sel.key === c && !query} onClick={() => { setSel({ kind: "cat", key: c }); setElm(null); setQ(""); }}>{c}</button>)}
        </nav>
        <div style={{ overflow: "auto", padding: 16 }}>
          {!meta ? <p className="mut" style={{ margin: 0 }}>{err || "Loading…"}</p> : <>
            {tiles.length > 0 && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))", gap: 10, marginBottom: 18 }}>
              {tiles.map((t) => { const I = t.k === "el" ? ICON[t.key] ?? Plus : LayoutTemplate; const on = t.k === "el" && elm === t.key;
                return (<button key={t.k + t.key} type="button" className="ins-tile" aria-pressed={on} onClick={() => pickTile(t)} style={{ display: "grid", justifyItems: "center", gap: 8, padding: "18px 8px 12px", border: on ? "2px solid var(--ink)" : "1px solid var(--line)", borderRadius: 14, background: "none", color: "var(--ink)", cursor: "pointer", fontSize: 13 }}>
                  <I size={26} strokeWidth={1.6} aria-hidden="true" /><span>{t.label}</span>{t.sub && <small className="mut">{t.sub}</small>}</button>); })}</div>}
            {query && !tiles.length && <p className="mut" style={{ margin: 0 }}>Nothing matches “{q}”.</p>}
            {el0 && <section aria-label={`${el0.label} details`}>
              <h3 style={{ margin: "0 0 4px" }}>{el0.label}</h3>{el0.hint && <p className="mut" style={{ margin: "0 0 12px", fontSize: 13 }}>{el0.hint}</p>}
              {el0.fields.length > 0 && <div style={{ display: "grid", gap: 8, marginBottom: 14, maxWidth: 520 }}>{el0.fields.map((f) => (<div className="field" key={el0.key + f.key} style={{ margin: 0 }}>
                <label htmlFor={`f-${el0.key}-${f.key}`}>{f.label}</label>
                {f.type === "icon"
                  ? <IconPicker icons={meta.icons ?? {}} value={vals[el0.key]?.[f.key] ?? f.default ?? ""} onPick={(name) => setVal(el0.key, f.key, name)} />
                : f.type === "urls"
                  ? <textarea id={`f-${el0.key}-${f.key}`} rows={4} maxLength={1200} spellCheck={false} autoComplete="off" value={vals[el0.key]?.[f.key] ?? f.default ?? ""} placeholder={f.placeholder} onChange={(e) => setVal(el0.key, f.key, e.target.value)} />
                : f.type === "select"
                  ?<select id={`f-${el0.key}-${f.key}`} value={vals[el0.key]?.[f.key] ?? f.default ?? f.options?.[0]} onChange={(e) => setVal(el0.key, f.key, e.target.value)}>{f.options?.map((o) => <option key={o} value={o}>{o[0].toUpperCase() + o.slice(1)}</option>)}</select>
                  : <input id={`f-${el0.key}-${f.key}`} type={f.type === "url" ? "url" : "text"} inputMode={f.type === "url" ? "url" : undefined} autoComplete="off" spellCheck={false} maxLength={300}
                      value={vals[el0.key]?.[f.key] ?? f.default ?? ""} placeholder={f.placeholder} onChange={(e) => setVal(el0.key, f.key, e.target.value)} />}</div>))}
                {el0.key === "social" && <small className="mut">Fill in only the networks you use. Empty ones are left out.</small>}</div>}
              <div style={{ display: "grid", gap: 10, maxWidth: 760 }}>{el0.variants.map((v) => <VariantRow key={v.id} v={v} doc={v.html ? pageDoc(v.html) : undefined} busy={busy} onAdd={() => add("element", el0.key, v.id, paramsFor(el0))} />)}</div>
            </section>}
            {showSecs.length > 0 && <div className="ins-wall">{showSecs.flatMap((st) => st.variants.map((v) => (<div key={st.key + v.id} className="ins-card" title={`${st.label}: ${v.name}. ${v.description}`} onClick={(e) => { if (!busy && !(e.target as HTMLElement).closest("button")) add("section", st.key, v.id, {}); }}>
                <div className="ins-frame">
                  {v.html && <Thumb fit title={`${st.label}: ${v.name} preview`} height={180} doc={pageDoc(v.html)} />}
                  <div className="ins-hover"><button type="button" className="ins-pill" aria-label={`Add ${st.label}: ${v.name}`} disabled={!!busy} onClick={() => add("section", st.key, v.id, {})}>{busy === v.id ? "Adding…" : "Add Section"}</button><button type="button" className="ins-pill eye" aria-label={`Preview ${st.label}: ${v.name}`} onClick={() => setPeek({ name: `${st.label}: ${v.name}`, doc: pageDoc(v.html ?? "", true) })}><Eye size={15} /></button></div></div>
                <div className="mut" style={{ fontSize: 12, marginTop: 6 }}>{st.label} · {v.name}</div></div>)))}</div>}
            {!query && sel.kind === "cat" && !el0 && tiles.length > 0 && <p className="mut" style={{ margin: 0, fontSize: 13 }}>Pick one to see its styles.</p>}
            {err && <p className="err-text" role="alert">{err}</p>}
          </>}
        </div>
      </div>
      {peek && <div role="dialog" aria-modal="true" aria-label={`Preview of ${peek.name}`} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.55)", display: "grid", placeItems: "center", padding: 20, zIndex: 2 }} onClick={() => setPeek(null)}>
        <div style={{ width: "100%", height: "100%", background: "#fff", borderRadius: 12, overflow: "hidden", display: "flex", flexDirection: "column" }} onClick={(e) => e.stopPropagation()}>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", borderBottom: "1px solid var(--line)" }}><b>{peek.name}</b><button type="button" className="btn sm" onClick={() => setPeek(null)} autoFocus>Close preview</button></div>
          <iframe title={`${peek.name} full preview`} sandbox="allow-scripts" srcDoc={peek.doc} style={{ flex: 1, border: 0, width: "100%" }} /></div></div>}
      {el}
    </div></div>);
}

/** Icon chooser: the ready icons first, then three free libraries (Lucide, Heroicons, Tabler). A search box and a library filter keep the list quick; at most 150 are drawn at a time. */
const ICON_LIBS: [string, string][] = [["", "All"], ["own", "Ready"], ["lucide-", "Lucide"], ["hero-", "Heroicons"], ["tabler-", "Tabler"]];
function IconPicker({ icons, value, onPick }: { icons: Record<string, string>; value: string; onPick: (name: string) => void }) {
  const [q, setQ] = useState(""); const [lib, setLib] = useState("");
  const names = useMemo(() => Object.keys(icons).filter((n) => { const own = !/^(lucide|hero|tabler)-/.test(n); if (lib === "own" ? !own : lib && !n.startsWith(lib)) return false; return !q.trim() || n.toLowerCase().includes(q.trim().toLowerCase()); }), [icons, q, lib]);
  const shown = names.slice(0, 150);
  return (<div>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
      <input type="search" aria-label="Search icons" placeholder={"Search " + Object.keys(icons).length + " icons"} value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: "1 1 160px", minWidth: 0 }} />
      {ICON_LIBS.map(([k, label]) => <button key={k || "all"} type="button" className="btn sm" aria-pressed={lib === k} onClick={() => setLib(k)} style={lib === k ? { background: "var(--ink)", color: "var(--bg, #fff)" } : undefined}>{label}</button>)}
    </div>
    <div role="radiogroup" aria-label="Icon" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(52px, 1fr))", gap: 6, maxHeight: 240, overflow: "auto", padding: 2 }}>
      {shown.map((name) => { const on = value === name;
        return <button key={name} type="button" role="radio" aria-checked={on} title={name} aria-label={name} onClick={() => onPick(name)} style={{ display: "grid", placeItems: "center", height: 52, border: on ? "2px solid var(--ink)" : "1px solid var(--line)", borderRadius: 10, background: on ? "var(--panel)" : "none", color: "var(--ink)", cursor: "pointer" }}>
          <svg viewBox="0 0 48 48" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icons[name] }} /></button>; })}
      {!shown.length && <p className="mut" style={{ gridColumn: "1 / -1", margin: 6 }}>No icon matches that.</p>}
    </div>
    {names.length > shown.length && <small className="mut">Showing {shown.length} of {names.length}. Type to narrow the list.</small>}
  </div>);
}

function VariantRow({ v, doc, busy, onAdd }: { v: Variant; doc?: string; busy: string | null; onAdd: () => void }) {
  return (<div style={{ display: "grid", gap: 10, border: "1px solid var(--line)", borderRadius: 10, padding: "10px 12px" }}>
    {doc && <Thumb fit title={`${v.name} preview`} height={150} doc={doc} />}
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
    <div style={{ minWidth: 0 }}><b style={{ fontSize: 14 }}>{v.name}</b><div className="mut" style={{ fontSize: 12.5 }}>{v.description}</div></div>
    <button type="button" className="btn sm" disabled={!!busy} onClick={onAdd}><Plus size={13} /> {busy === v.id ? "Adding…" : "Add"}</button>
  </div></div>);
}
