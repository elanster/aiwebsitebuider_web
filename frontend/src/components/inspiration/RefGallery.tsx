"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Maximize2, Shuffle } from "lucide-react";
import { api, useToast } from "@/components/ui";
import { srcName, type Ref } from "@/lib/gallery";
import { LivePreview } from "./LivePreview";
import { FullPreview } from "./FullPreview";

type Group = { key: string; label: string; count: number };
type Item = Ref & { design?: string[] };
type BizType = { key: string; label: string; hint: string; count: number; subs?: { key: string; label: string }[] };
type Res = { items: Item[]; total: number; all: number; measured?: number; groups: Group[]; types?: BizType[]; subs?: { key: string; label: string; count: number }[]; bySource?: Record<string, number> };

function RefCard({ r, onFull }: { r: Item; onFull: (r: Ref) => void }) {
  // Clicking the card shows the live website inside the CMS (the full-screen view); nothing opens in another tab.
  return (<div className="mk-card">
    <div role="button" tabIndex={0} onClick={() => onFull(r)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onFull(r); } }} style={{ display: "block", width: "100%", cursor: "pointer", color: "inherit" }} aria-label={`Show ${r.name} live website`}>
      <div style={{ position: "relative" }}><LivePreview r={r} /><span className="mk-badges"><span className="mk-badge">{r.categoryLabels[0] ?? srcName(r)}</span></span></div>
      <div className="mk-meta"><div><b>{r.name}</b><small>{r.creator ?? srcName(r)}{r.categoryLabels.length ? ` · ${r.categoryLabels.join(", ")}` : ""}</small>
        {r.design?.length ? <ul className="mk-design" aria-label="Measured design">{r.design.map((t) => <li key={t}>{t}</li>)}</ul> : <small className="mut" style={{ display: "block", marginTop: 6 }}>Design not measured yet</small>}</div></div></div>
    <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
      <button className="btn sm" onClick={() => onFull(r)}><Maximize2 size={13} /> Full screen</button>
      <Link className="btn sm dark" href={`/inspiration/${r.slug}/redesign`}>Use as Design Reference</Link>
      <Link className="btn sm" href={`/inspiration/${r.slug}`}>Details</Link></div></div>);
}

/** All Framer and Webflow designs together, divided into categories. "All" shows a section per category; a chip shows one category.
    `q` is the search text, owned by the page (shown at the top right of the hero) so the gallery itself stays controlled. */
/** The business types in a few plain groups, so 48 trades read as a short menu instead of a wall of buttons. */
const BIZ_GROUPS = [
  { icon: "🍰", label: "Food & drink", keys: ["bakery", "cafe", "restaurant", "catering", "bar"] },
  { icon: "💇", label: "Beauty & health", keys: ["salon", "fitness", "health", "nutrition", "optician"] },
  { icon: "🔧", label: "Home & local services", keys: ["gardening", "cleaning", "homeservice", "auto", "pets", "moving", "driving", "security", "energy", "printing"] },
  { icon: "🛍️", label: "Shops & makers", keys: ["shop", "tailor", "jewellery", "florist", "agriculture", "manufacturing"] },
  { icon: "🎨", label: "Creative & media", keys: ["photography", "music", "podcast", "art", "writer", "dance", "tattoo", "interior"] },
  { icon: "🎓", label: "Learning, faith & community", keys: ["school", "kids", "church", "charity", "sports"] },
  { icon: "✈️", label: "Travel, events & property", keys: ["hotel", "events", "realestate", "coworking"] },
  { icon: "💼", label: "Business & tech", keys: ["law", "finance", "agency", "portfolio", "tech"] },
  { icon: "✨", label: "More", keys: [] as string[] },
];
const groupOf = (k: string) => BIZ_GROUPS.find((g) => g.keys.includes(k)) ?? BIZ_GROUPS[BIZ_GROUPS.length - 1];

export function RefGallery({ q }: { q: string }) {
  const { toast, el } = useToast(); const [dq, setDq] = useState(q); const [cat, setCat] = useState("");
  const router = useRouter(); const [type, setTypeRaw] = useState(""); const [sub, setSub] = useState("");
  /** a new business type starts with all its designs, not the smaller group picked for the last one */
  const setType = (k: string) => { setTypeRaw(k); setSub(""); }; const [picking, setPicking] = useState(false); const [types, setTypes] = useState<BizType[]>([]);
  /** "Pick one for me": the CMS chooses a good design of this business type and opens the form to build with it */
  const pick = async () => { setPicking(true);
    try { const r = await api(`/api/v1/admin/inspiration?${new URLSearchParams({ type, sub, q: dq, pick: "1" })}`); if (r.pick) router.push(`/inspiration/${r.pick.slug}/redesign`); else { toast("No design of this type yet: pick a close type.", true); setPicking(false); } }
    catch (e) { toast((e as Error).message, true); setPicking(false); } };
  const [res, setRes] = useState<Res | null>(null); const [full, setFull] = useState<Ref | null>(null); const [limit, setLimit] = useState(48);
  useEffect(() => { const t = setTimeout(() => setDq(q), 250); return () => clearTimeout(t); }, [q]);
  useEffect(() => { api(`/api/v1/admin/inspiration?${new URLSearchParams({ q: dq, category: cat, type, sub })}`).then((x: Res) => { setRes(x); if (x.types?.length) setTypes(x.types); setSubs(x.subs ?? []); }).catch((e) => toast(e.message, true)); }, [dq, cat, type, sub]); // eslint-disable-line
  useEffect(() => setLimit(48), [dq, cat, type, sub]); // eslint-disable-line react-hooks/set-state-in-effect
  // each design appears once, in its first category; designs Framer did not categorise go to "More designs"
  const sections = useMemo(() => {
    if (!res || cat || type) return [];
    const by = new Map<string, Ref[]>(); for (const g of res.groups) by.set(g.key, []); by.set("", []);
    for (const r of res.items) { const k = r.categories.find((c) => by.has(c)) ?? ""; by.get(k)!.push(r); }
    return [...res.groups.map((g) => ({ key: g.key, label: g.label, items: by.get(g.key)! })), { key: "", label: "More designs", items: by.get("")! }].filter((s) => s.items.length);
  }, [res, cat]);
  const top = (k: string) => { setCat(k); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const tname = types.find((t) => t.key === type)?.label;
  // the build form starts with this business type filled in (every "Use as Design Reference" button, the full-screen view and "Pick one for me")
  useEffect(() => { try { if (tname) sessionStorage.setItem("cms.kind", tname); else if (!type) sessionStorage.removeItem("cms.kind"); } catch { /* storage off: the form just starts empty */ } }, [tname, type]);
  const [bizQ, setBizQ] = useState(""); const [subs, setSubs] = useState<NonNullable<Res["subs"]>>([]);
  const sname = subs.find((x) => x.key === sub)?.label;
  const subHits = !bizQ.trim() ? [] : types.filter((t) => t.count).flatMap((t) => (t.subs ?? []).filter((x) => x.label.toLowerCase().includes(bizQ.trim().toLowerCase()) && !t.label.toLowerCase().includes(bizQ.trim().toLowerCase())).map((x) => ({ t, x }))).slice(0, 12);
  const fitTypes = types.filter((t) => t.count && (!bizQ.trim() || `${t.label} ${t.hint}`.toLowerCase().includes(bizQ.trim().toLowerCase())));
  return (<>
    {/* A friendly path for a person who is not a designer: 1) what is your business, 2) what kind, 3) pick a design (or let the CMS pick) */}
    <section aria-labelledby="biz-h" className="bz">
      <div className="bz-top">
        <div><h2 id="biz-h"><span className="bz-n">1</span> What is your business?</h2>
          <p className="mut">{type ? "Good choice. Change it any time." : "Type what you do (cake, tailor, solar, podcast…) and tap your match. Not sure? Let us pick a design for you."}</p></div>
        <button type="button" className="btn dark" onClick={pick} disabled={picking}><Shuffle size={15} /> {picking ? "Picking…" : type ? `Pick a ${sname ?? tname} design for me` : "Pick one for me"}</button></div>
      {type ? <div className="bz-chosen"><span aria-hidden="true">{groupOf(type).icon}</span><b>{tname}</b><span className="mut">{types.find((t) => t.key === type)?.count} designs</span>
          <button type="button" className="btn sm" onClick={() => setType("")}>Change</button></div>
        : <>
          <input className="bz-search" value={bizQ} onChange={(e) => setBizQ(e.target.value)} placeholder="🔍  Type your business: cake, tailor, solar, podcast…" aria-label="Find your business type" />
          {bizQ && !fitTypes.length && !subHits.length && <p className="mut" style={{ margin: "0 0 10px", fontSize: 14 }}>Nothing with that word. Try a close one, or press &ldquo;Pick one for me&rdquo;.</p>}
          {/* the business types stay out of sight until the person searches: then the matches show as chips, like the style row below */}
          {bizQ.trim() && fitTypes.length > 0 && <div className="mk-chips" role="group" aria-label="Business type">
            {fitTypes.map((t) => <button key={t.key} type="button" title={t.hint} className="mk-chip" onClick={() => { setType(t.key); setCat(""); setBizQ(""); }}>{groupOf(t.key).icon} {t.label} ({t.count})</button>)}
          </div>}
          {/* a smaller group matches too: "pizza" offers Restaurant › Pizza, "barber" offers Salon › Barber */}
          {subHits.length > 0 && <div className="mk-chips" role="group" aria-label="Kinds of business" style={{ marginTop: 8 }}>
            {subHits.map(({ t, x }) => <button key={t.key + x.key} type="button" className="mk-chip" onClick={() => { setTypeRaw(t.key); setSub(x.key); setCat(""); setBizQ(""); }}>{groupOf(t.key).icon} {x.label} <small className="mut">in {t.label}</small></button>)}
          </div>}
        </>}
    </section>
    {/* STEP 2: the kind inside the chosen trade ("Pizza" inside Restaurant), then the designs below */}
    {type && <section className="bz" aria-labelledby="kind-h">
      {subs.length > 0 && <><h2 id="kind-h"><span className="bz-n">2</span> What kind of {tname?.toLowerCase()}?</h2>
        <div className="mk-chips" role="group" aria-label={`Kind of ${tname}`} style={{ margin: "8px 0 0" }}>
          <button type="button" className={"mk-chip" + (!sub ? " on" : "")} aria-pressed={!sub} onClick={() => setSub("")}>All kinds</button>
          {subs.map((x) => <button key={x.key} type="button" className={"mk-chip" + (sub === x.key ? " on" : "")} aria-pressed={sub === x.key} onClick={() => setSub(sub === x.key ? "" : x.key)}>{x.label} ({x.count})</button>)}
        </div></>}
      <p className="bz-next" role="status"><span className="bz-n">{subs.length ? 3 : 2}</span> <span><b>{res?.total ?? "…"} {sname ?? tname} designs</b> below. Tap one to see it full screen, then press &ldquo;Use as Design Reference&rdquo;.</span></p>
    </section>}
    <style>{".bz{border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin:0 0 16px;background:var(--card,#fff)}.bz h2{margin:0;font-size:19px;display:flex;align-items:center;gap:8px}.bz-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px}.bz-top p{margin:4px 0 0 34px;font-size:14px}.bz-n{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--orange,#ea580c);color:#fff;font-size:13px;font-weight:700;flex:none}.bz-search{width:100%;max-width:420px;margin:0 0 14px;padding:10px 16px;border:1px solid var(--line);border-radius:999px;background:var(--bg,#fff);color:inherit;font:inherit;font-size:15px}.bz-chosen{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;background:var(--peach,#fff3ea);font-size:15px}.bz-chosen .btn{margin-left:auto}.bz-next{display:flex;gap:8px;align-items:center;margin:14px 0 0;font-size:14px}"}</style>
    {!type && <p className="mut" style={{ margin: "0 0 8px", fontSize: 14 }}>Or browse every design{res?.bySource ? <>: <b style={{ color: "var(--text, inherit)" }}>{res.all.toLocaleString()} templates</b> ({["Webflow", "Framer", "ThemeForest", "Other sites"].filter((k) => res.bySource![k]).map((k) => `${k} ${res.bySource![k].toLocaleString()}`).join(" · ")})</> : ":"}</p>}
    {!type && <div className="mk-chips" style={{ margin: "0 0 18px" }} role="group" aria-label="Category">
      <button className={"mk-chip" + (!cat ? " on" : "")} aria-pressed={!cat} onClick={() => setCat("")}>All ({res?.all ?? "…"})</button>
      {res?.groups.filter((g) => g.count).map((g) => <button key={g.key} className={"mk-chip" + (cat === g.key ? " on" : "")} aria-pressed={cat === g.key} onClick={() => setCat(g.key)}>{g.label} ({g.count})</button>)}
    </div>}
    {res && !type && <p className="mk-count" style={{ margin: "-6px 0 14px" }}>{res.measured ?? 0} of {res.all} designs measured in a real browser. Search the labels too, for example &quot;dark serif&quot; or &quot;earthy photos&quot;.</p>}
    <style>{".mk-design{list-style:none;display:flex;flex-wrap:wrap;gap:4px;margin:8px 0 0;padding:0}.mk-design li{font-size:11px;line-height:1;padding:4px 7px;border:1px solid #e5e7eb;border-radius:999px;color:#374151;background:#f9fafb}"}</style>
    {res && !res.items.length && <div className="mk-empty">No match.</div>}
    {cat || type ? <><p className="mk-count" role="status">{res ? `${res.total} designs` : ""}</p>
        <div className="mk-grid three">{res?.items.slice(0, limit).map((r) => <RefCard key={r.slug} r={r} onFull={setFull} />)}</div>
        {res && res.items.length > limit && <div className="mk-pager"><button className="btn" onClick={() => setLimit((n) => n + 48)}>Show more ({res.items.length - limit} more)</button></div>}</>
      : sections.map((s) => (<section key={s.label} className="mk-sec">
        <div className="mk-sec-head"><div><h2>{s.label}</h2><p>{s.items.length} {s.items.length === 1 ? "design" : "designs"}</p></div>
          {s.key && s.items.length > 6 && <button className="mk-link" onClick={() => top(s.key)}>See all {s.label}</button>}</div>
        <div className="mk-grid three">{s.items.slice(0, s.key ? 6 : 9).map((r) => <RefCard key={r.slug} r={r} onFull={setFull} />)}</div>
      </section>))}
    {full && <FullPreview r={full} onClose={() => setFull(null)} />}{el}</>);
}
