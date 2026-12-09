"use client";
import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { api } from "@/components/ui";
import type { DFile } from "@/components/DraftPreview";
import type { DraftFields } from "@/components/DraftTextEditor";
import { ask } from "@/components/Confirm";

const TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"];
const readB64 = (f: File) => new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = () => bad(new Error("Could not read that file")); r.readAsDataURL(f); });
const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml" };
const attrOf = (tag: string, a: string) => tag.match(new RegExp("\s" + a + "\s*=\s*(?:\"([^\"]*)\"|'([^']*)')", "i"))?.slice(1).find((x) => x !== undefined);
const resolvePath = (page: string, src: string) => { const base = src.startsWith("/") || !page.includes("/") ? "" : page.slice(0, page.lastIndexOf("/") + 1); const out: string[] = []; for (const seg of (base + src.replace(/^\//, "").split(/[?#]/)[0]).split("/")) { if (seg === "." || seg === "") continue; if (seg === "..") out.pop(); else out.push(seg); } return out.join("/"); };
/** The temporary pictures of a draft: marked data-cms-placeholder="true", or drawn placeholders (images/placeholder-*), or stock photos (images/stock-*). One row per picture file. */
function demoPictures(files: DFile[]) {
  const have = new Map(files.map((f) => [f.path, f])); const out = new Map<string, { path: string; alt: string; file: DFile }>();
  for (const f of files) {
    if (f.b64 || !/\.html?$/i.test(f.path)) continue;
    for (const m of f.content.matchAll(/<img\b[^>]*>/gi)) {
      const src = attrOf(m[0], "src"); if (!src || /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) continue;
      const path = resolvePath(f.path, src); const file = have.get(path);
      if (!file || out.has(path) || /(^|\/)images\/(photo-[^/]*|logo(\.[^/]*)?)$/i.test(path)) continue;
      if (/\sdata-cms-placeholder\s*=\s*["']true["']/i.test(m[0]) || /(^|\/)images\/placeholder-[^/]*\.svg$/i.test(path) || /(^|\/)images\/stock-[^/]*$/i.test(path)) out.set(path, { path, alt: (attrOf(m[0], "alt") ?? "").trim(), file });
    }
  }
  return [...out.values()];
}
const thumb = (f: DFile) => { const ext = f.path.split(".").pop()?.toLowerCase() ?? ""; const mime = MIME[ext]; if (!mime) return ""; return f.b64 ? "data:" + mime + ";base64," + f.content : "data:" + mime + ";charset=utf-8," + encodeURIComponent(f.content); };

type Info = { available: boolean; provider: string | null; max: number; slots: { path: string; alt: string }[] };

/** "Make all pictures": replaces every photo in the draft (up to 6, never the logo) with a new AI picture that follows the
    site's style and shows what the picture's own description says. One undo in History puts the old pictures back. */
export function DraftImages({ draftId, files, onDone }: { draftId: string; files: DFile[]; onDone: (files: DFile[], textFields: DraftFields) => void }) {
  const [info, setInfo] = useState<Info | null>(null); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  useEffect(() => { api(`/api/v1/admin/drafts/${draftId}/image-ai`).then(setInfo).catch(() => setInfo(null)); }, [draftId, files]);
  const demo = demoPictures(files); const pick = useRef<HTMLInputElement>(null); const [target, setTarget] = useState(""); const [swapping, setSwapping] = useState("");
  if (!info && !demo.length) return null;
  /** Puts the client's own photo in place of a demo picture: the same PUT drafts/[id]/asset the click-to-replace dialog uses, so it is replaced everywhere it appears. */
  const swap = async (list: FileList | null) => {
    const f = list?.[0]; const from = target; if (pick.current) pick.current.value = ""; if (!f || !from) return;
    if (!TYPES.includes(f.type)) { setErr("Use a PNG, JPG, WebP, GIF or SVG picture."); return; }
    if (f.size > 2_500_000) { setErr("That picture is larger than 2.5 MB. Use a smaller one."); return; }
    setErr(""); setMsg(""); setSwapping(from);
    try { const r = await api(`/api/v1/admin/drafts/${draftId}/asset`, { method: "PUT", body: { kind: "image", from, file: { name: f.name, type: f.type, b64: await readB64(f) } } }); onDone(r.files, r.textFields); setMsg("Picture replaced everywhere it was used."); }
    catch (e) { setErr((e as Error).message); } finally { setSwapping(""); setTarget(""); }
  };
  const n = info ? Math.min(info.slots.length, info.max) : 0;
  const run = async () => {
    if (!info) return;
    if (!(await ask(`Make ${n} new picture${n === 1 ? "" : "s"} with AI? Each one uses your ${info.provider === "openai" ? "OpenAI" : "Gemini"} picture credit, and it can take a few minutes. You can undo it from History.`))) return;
    setBusy(true); setErr(""); setMsg("");
    try { const r = await api(`/api/v1/admin/drafts/${draftId}/image-ai`, { method: "POST", body: { all: true } }); onDone(r.files, r.textFields);
      setMsg(`${r.done.length} picture${r.done.length === 1 ? "" : "s"} made.${r.failed.length ? ` ${r.failed.length} failed: ${r.failed[0].error}` : ""}`); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (<div className="card">
    <h2 style={{ marginTop: 0, display: "flex", alignItems: "center", gap: 8 }}><ImagePlus size={16} /> Pictures</h2>
    {demo.length > 0 && <section aria-labelledby="demo-pics" style={{ marginBottom: 14 }}>
      <h3 id="demo-pics" style={{ margin: "0 0 4px", fontSize: 14 }}>Demo pictures</h3>
      <p className="mut" style={{ marginTop: 0, fontSize: 13 }}>These are temporary pictures so the site looks finished. Click one to put your own photo in its place.</p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {demo.map((d) => (<li key={d.path} style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button type="button" disabled={!!swapping} onClick={() => { setTarget(d.path); pick.current?.click(); }} aria-label={`Replace with your photo: ${d.alt || d.path}`} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", flex: "none" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumb(d.file)} alt="" width={64} height={44} style={{ objectFit: "cover", borderRadius: 6, border: "1px solid var(--line)", display: "block" }} /></button>
          <span style={{ flex: 1, minWidth: 0, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.alt || d.path}</span>
          <button type="button" className="btn sm" disabled={!!swapping} onClick={() => { setTarget(d.path); pick.current?.click(); }}>{swapping === d.path ? "Saving…" : "Replace with your photo"}</button>
        </li>))}
      </ul>
      <input ref={pick} type="file" hidden accept={TYPES.join(",")} onChange={(e) => swap(e.target.files)} aria-hidden="true" tabIndex={-1} />
    </section>}
    {!info ? null : !info.available ? <p className="mut" style={{ margin: 0, fontSize: 13 }}>Picture AI is not connected. Add <code>OPENAI_API_KEY</code> or <code>GEMINI_API_KEY</code> to the backend settings to make pictures. You can still click any picture in the preview to upload your own.</p>
      : !info.slots.length ? <p className="mut" style={{ margin: 0, fontSize: 13 }}>This site has no photos to replace. Its artwork is drawn as vectors; click a vector in the preview to replace it.</p>
      : <><p className="mut" style={{ marginTop: -4, fontSize: 13 }}>{info.slots.length} picture{info.slots.length === 1 ? "" : "s"} on this site. AI can make new ones in the site&rsquo;s style, matching each picture&rsquo;s description{info.slots.length > info.max ? ` (the first ${info.max})` : ""}.</p>
        <button type="button" className="btn" disabled={busy} onClick={run}>{busy ? "Making pictures…" : `Make ${n} picture${n === 1 ? "" : "s"} with AI`}</button></>}
    {msg && <p role="status" style={{ marginBottom: 0, fontSize: 13 }}>{msg}</p>}
    {err && <p className="err-text" role="alert" style={{ marginBottom: 0 }}>{err}</p>}
  </div>);
}
