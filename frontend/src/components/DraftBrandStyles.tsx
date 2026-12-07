"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Palette } from "lucide-react";
import { api } from "@/components/ui";
import type { DFile } from "@/components/DraftPreview";
import type { DraftFields } from "@/components/DraftTextEditor";
import { parseHex } from "@/components/colour";

type Kind = "color" | "text";
type BrandVar = { name: string; label: string; kind: Kind; fallback: string };
const KNOWN: BrandVar[] = [
  { name: "--primary", label: "Brand colour", kind: "color", fallback: "#2563eb" },
  { name: "--accent", label: "Accent colour", kind: "color", fallback: "#f26f2c" },
  { name: "--text", label: "Body text", kind: "color", fallback: "#344054" },
  { name: "--ink", label: "Headings", kind: "color", fallback: "#101828" },
  { name: "--background", label: "Page background", kind: "color", fallback: "#ffffff" },
  { name: "--bg", label: "Background (short)", kind: "color", fallback: "#ffffff" },
  { name: "--surface", label: "Card surface", kind: "color", fallback: "#f6f6f6" },
  { name: "--border", label: "Lines & borders", kind: "color", fallback: "#e4e7ec" },
  { name: "--font", label: "Body font", kind: "text", fallback: "" },
  { name: "--heading-font", label: "Heading font", kind: "text", fallback: "" },
  { name: "--radius", label: "Corner radius", kind: "text", fallback: "12px" },
  { name: "--gutter", label: "Section spacing", kind: "text", fallback: "24px" },
];

/* The colours the site really paints with (the same reading as backend/src/lib/recolor.ts). A site copied from Framer names its colours
   --token-3f2a... or writes rgb() values, so the named fields below change nothing there; these swatches always work. */
function paintedColours(files: DFile[], max = 10): { hex: string; count: number }[] {
  const n = new Map<string, number>(); const hex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.min(255, v).toString(16).padStart(2, "0")).join("");
  for (const f of files) {
    if (f.b64 || !/\.(css|html?|svg)$/i.test(f.path) || /(^|\/)(vendor|js\/kit|css\/kit)/i.test(f.path)) continue;
    const z = /\.css$/i.test(f.path) ? f.content : [...f.content.matchAll(/<style[^>]*>([\s\S]*?)<\/style>|\s(?:style|fill|stroke|color|stop-color)\s*=\s*"([^"]*)"/gi)].map((m) => m[1] ?? m[2] ?? "").join("\n");
    for (const m of z.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-f])/gi)) { const x = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1]; const h = "#" + x.toLowerCase(); n.set(h, (n.get(h) ?? 0) + 1); }
    for (const m of z.matchAll(/rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*([\d.]+%?)\s*)?\)/gi)) { if (m[4] !== undefined && parseFloat(m[4]) === 0) continue; const h = hex(+m[1], +m[2], +m[3]); n.set(h, (n.get(h) ?? 0) + 1); }
  }
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, max).map(([h, count]) => ({ hex: h, count }));
}

function currentVars(files: DFile[]): Record<string, string> {
  const all = files.filter((f) => !f.b64).map((f) => f.content).join("\n");
  const out: Record<string, string> = {};
  for (const m of all.matchAll(/:root\s*\{([^}]*)\}/gi)) {
    for (const part of m[1].split(";")) {
      const c = part.indexOf(":"); if (c <= 0) continue;
      const name = part.slice(0, c).trim(), value = part.slice(c + 1).trim();
      if (/^--[a-z0-9-]+$/i.test(name) && value) out[name] = value;
    }
  }
  return out;
}

/** Whole-site brand variables: changing one value updates every page at once, and History can undo it. */
export function DraftBrandStyles({ draftId, files, onApplied }: { draftId: string; files: DFile[]; onApplied: (files: DFile[], textFields: DraftFields) => void }) {
  const vars = useMemo(() => currentVars(files), [files]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const values = useMemo(() => ({ ...vars, ...edits }), [vars, edits]);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState("");
  const painted = useMemo(() => paintedColours(files), [files]);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const swap = async (from: string, to: string) => {
    setErr(""); setBusy(from);
    try { const r = await api(`/api/v1/admin/drafts/${draftId}/element`, { method: "PUT", body: { op: "recolor", from, to } }); setPicks((p) => { const n = { ...p }; delete n[from]; return n; }); onApplied(r.files, r.textFields); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };

  const fields = useMemo(() => {
    const names = new Set(KNOWN.map((k) => k.name));
    const extra: BrandVar[] = Object.keys(vars).filter((n) => !names.has(n) && /color|bg|background|ink|text|surface|border|line|accent|primary|brand|font|radius|space|gap|gutter/i.test(n))
      .slice(0, 12).map((n) => ({ name: n, label: n, kind: /font/i.test(n) ? "text" : "color" as Kind, fallback: "" }));
    return [...KNOWN, ...extra];
  }, [vars]);

  // One save per change, and only the newest answer is used: a colour picker fires on every step of a drag, and saving each step sent dozens
  // of slow requests whose answers each reloaded the preview, some arriving out of order (so the colour that stuck was not the last one picked).
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const latest = useRef<Record<string, number>>({});
  useEffect(() => () => { for (const t of Object.values(timers.current)) clearTimeout(t); }, []);
  const save = async (name: string, value: string) => {
    clearTimeout(timers.current[name]);
    const n = (latest.current[name] ?? 0) + 1; latest.current[name] = n;
    setErr(""); setBusy(name); setEdits((v) => ({ ...v, [name]: value }));
    try {
      const r = await api(`/api/v1/admin/drafts/${draftId}/element`, { method: "PUT", body: { op: "theme", vars: { [name]: value } } });
      if (latest.current[name] === n) onApplied(r.files, r.textFields);
    } catch (e) { if (latest.current[name] === n) setErr((e as Error).message); } finally { if (latest.current[name] === n) setBusy(""); }
  };
  /** While the picker is being dragged the colour only changes on screen; it is saved once the hand has stopped for a moment. */
  const saveSoon = (name: string, value: string) => {
    setEdits((v) => ({ ...v, [name]: value }));
    clearTimeout(timers.current[name]);
    timers.current[name] = setTimeout(() => void save(name, value), 700);
  };
  const saved = (name: string) => vars[name] ?? "";

  return (<div className="card">
    <h2 style={{ marginTop: 0, display: "flex", alignItems: "center", gap: 8 }}><Palette size={16} /> Brand styles</h2>
    <p className="mut" style={{ fontSize: 13, marginTop: -4, lineHeight: 1.6 }}>Change the site&apos;s colours, font and roundness everywhere at once. Values already used by this design are shown; an empty field means the design keeps its own setting.</p>
    {painted.length > 0 && <div style={{ marginBottom: 16 }}>
      <h3 style={{ fontSize: 13, margin: "0 0 4px" }}>Colours this site uses</h3>
      <p className="mut" style={{ fontSize: 12.5, margin: "0 0 10px" }}>Pick a new colour for any of them and press Apply: it changes everywhere that colour is used, on every page.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {painted.map((c) => {
          const pick = picks[c.hex];
          return (<div key={c.hex} style={{ display: "grid", justifyItems: "center", gap: 4, padding: 6, border: "1px solid var(--line)", borderRadius: 10, minWidth: 74 }}>
            <input type="color" aria-label={`New colour for ${c.hex}, used ${c.count} times`} value={pick ?? c.hex} onChange={(e) => setPicks((p) => ({ ...p, [c.hex]: e.target.value }))} style={{ width: 44, height: 34, padding: 2 }} />
            <code style={{ fontSize: 11 }}>{pick ?? c.hex}</code>
            {pick && pick !== c.hex ? <button type="button" className="btn sm dark" disabled={!!busy} onClick={() => void swap(c.hex, pick)}>{busy === c.hex ? "…" : "Apply"}</button>
              : <span className="mut" style={{ fontSize: 11 }}>{c.count}×</span>}
          </div>);
        })}
      </div>
    </div>}
    <h3 style={{ fontSize: 13, margin: "0 0 8px" }}>Named styles</h3>
    <div style={{ display: "grid", gap: 10 }}>
      {fields.map((f) => {
        const value = values[f.name] ?? "";
        return (<div key={f.name} style={{ display: "grid", gridTemplateColumns: "130px minmax(0,1fr) auto", gap: 8, alignItems: "center" }}>
          <label htmlFor={"brand-" + f.name} style={{ fontSize: 13, color: "var(--muted)" }}>{f.label}</label>
          {f.kind === "color" ? <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="color" aria-label={`${f.label} colour picker`} value={parseHex(value || f.fallback) ?? "#2563eb"} onChange={(e) => saveSoon(f.name, e.target.value)} style={{ width: 44, height: 34, padding: 2 }} />
            <input id={"brand-" + f.name} type="text" value={value} maxLength={120} placeholder={f.fallback || "not set"} onChange={(e) => setEdits((v) => ({ ...v, [f.name]: e.target.value }))}
              onBlur={(e) => { const v = e.target.value.trim(); if (v !== saved(f.name) && (!v || !!parseHex(v))) void save(f.name, v); }} style={{ width: "100%", fontFamily: "ui-monospace, Consolas, monospace", fontSize: 12 }} />
          </span>
            : <input id={"brand-" + f.name} type="text" value={value} maxLength={120} placeholder={f.fallback || "not set"} onChange={(e) => setEdits((v) => ({ ...v, [f.name]: e.target.value }))}
              onBlur={(e) => { const v = e.target.value.trim(); if (v !== saved(f.name)) void save(f.name, v); }} style={{ width: "100%" }} />}
          {value && <button type="button" className="btn sm" disabled={!!busy} title="Use the design's original value" onClick={() => void save(f.name, "")}>Reset</button>}
        </div>);
      })}
    </div>
    <div role="status" aria-live="polite" style={{ minHeight: 16, fontSize: 12.5, marginTop: 8 }}>{busy ? <span className="mut">Saving {busy}…</span> : null}</div>
    {err && <p className="err-text" role="alert" style={{ margin: "4px 0 0" }}>{err}</p>}
  </div>);
}
