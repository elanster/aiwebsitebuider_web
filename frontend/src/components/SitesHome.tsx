"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, FileText, Globe2, LayoutTemplate, Pencil, PenLine, Plus, Sparkles } from "lucide-react";
import { api, fmt } from "@/components/ui";
import { srcDoc, type DFile } from "@/components/DraftPreview";

/* The home screen of the CMS, built like a site studio (the way Wix opens on "My sites"): the websites are the main thing, each one
   shown as a live picture of its home page with an Edit button. Starting a new website is one clear button. No charts or counters. */

type Draft = { id: string; name: string; kind: string; updatedAt: string; websiteId: string | null };
type Site = { id: string; name?: string | null; domain?: string | null; active: boolean; gitRepo?: string | null };
type Item = { id: string; kind: string; href: string; title: string; status: string; website?: { name: string } | null; author?: { name: string } | null; updatedAt?: string | null; publishedAt?: string | null };
export type HomeContent = { review: Item[]; updated: Item[]; published: Item[]; counts: { published: number; drafts: number; review: number; pages: number } };
type Activity = { id: string; summary: string | null; createdAt: string; user?: { name: string } | null };

export const SITES_CSS = `
.sh{display:grid;gap:28px;padding-bottom:40px}
.sh-top{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap}
.sh-top h1{margin:0;font-size:clamp(30px,4vw,46px);line-height:1.05;letter-spacing:-.02em}
.sh-top p{margin:6px 0 0;color:var(--muted);font-size:15px}
.sh-new{position:relative}
.sh-menu{position:absolute;right:0;top:calc(100% + 8px);z-index:20;min-width:270px;padding:8px;background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:0 18px 44px rgba(0,0,0,.16);display:grid;gap:2px}
.sh-menu a{display:grid;grid-template-columns:36px 1fr;gap:2px 12px;align-items:center;padding:10px;border-radius:12px;color:var(--ink);text-decoration:none}
.sh-menu a:hover,.sh-menu a:focus-visible{background:var(--panel)}
.sh-menu a>span{grid-row:span 2;display:grid;place-items:center;width:36px;height:36px;border-radius:10px;background:var(--panel)}
.sh-menu small{color:var(--muted)}
.sh-chips{display:flex;gap:8px;flex-wrap:wrap}
.sh-chip{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:999px;padding:7px 14px;font:600 13.5px inherit;cursor:pointer}
.sh-chip[aria-pressed=true]{background:var(--ink);color:var(--bg,#fff);border-color:var(--ink)}
.sh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:22px}
.sh-card{display:grid;gap:12px;color:var(--ink);text-decoration:none}
.sh-shot{position:relative;border-radius:16px;overflow:hidden;border:1px solid var(--line);background:var(--panel);box-shadow:0 1px 2px rgba(0,0,0,.04);transition:box-shadow .2s,transform .2s}
.sh-card:hover .sh-shot,.sh-card:focus-visible .sh-shot{box-shadow:0 16px 36px -14px rgba(0,0,0,.28);transform:translateY(-2px)}
.sh-edit{position:absolute;inset:0;display:grid;place-items:center;background:rgba(10,12,20,.34);opacity:0;transition:opacity .2s}
.sh-card:hover .sh-edit,.sh-card:focus-visible .sh-edit{opacity:1}
.sh-edit b{display:inline-flex;align-items:center;gap:8px;background:#fff;color:#111;border-radius:999px;padding:10px 18px;font-size:14px}
.sh-meta{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:0 4px}
.sh-meta b{display:block;font-size:16px;line-height:1.25}
.sh-meta small{color:var(--muted)}
.sh-tag{flex:none;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700}
.sh-tag.live{background:#e3f6ea;color:#17703f}.sh-tag.draft{background:var(--panel);color:var(--muted)}
.sh-add{display:grid;place-content:center;justify-items:center;gap:12px;min-height:240px;border:2px dashed var(--line);border-radius:16px;padding:20px;text-align:center}
.sh-add .plus{display:grid;place-items:center;width:52px;height:52px;border-radius:50%;background:var(--orange,#f26f2c);color:#fff}
.sh-add div{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.sh-sec h2{margin:0 0 12px;font-size:18px}
.sh-live{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}
.sh-site{display:flex;align-items:center;gap:12px;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--card)}
.sh-site>span{display:grid;place-items:center;width:42px;height:42px;border-radius:12px;background:var(--panel);flex:none}
.sh-site div{min-width:0;flex:1}.sh-site b,.sh-site small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sh-site small{color:var(--muted)}
.sh-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.sh-bar h2{margin:0;font-size:22px}.sh-bar a.more,.sh-bar button.more{color:var(--orange,#f26f2c);font-weight:600;font-size:14px;background:none;border:0;cursor:pointer;text-decoration:none}
.sh-facts{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}
.sh-fact{display:inline-flex;gap:6px;align-items:center;padding:6px 12px;border-radius:999px;background:var(--panel);font-size:13.5px;color:var(--ink);text-decoration:none}
.sh-fact b{font-size:15px}
.sh-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px;align-items:start}
.sh-box{border:1px solid var(--line);border-radius:18px;background:var(--card);padding:18px}
.sh-box h3{margin:0 0 6px;font-size:16px;display:flex;align-items:center;gap:8px}
.sh-pill{background:var(--orange,#f26f2c);color:#fff;border-radius:999px;font-size:12px;padding:1px 8px}
.sh-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 0;border-top:1px solid var(--line)}
.sh-row:first-of-type{border-top:0}
.sh-row>div{min-width:0}.sh-row a:not(.btn){color:var(--ink);text-decoration:none;font-weight:600;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sh-row small{color:var(--muted);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sh-row .acts{display:flex;gap:6px;flex:none}
.sh-empty{margin:8px 0 2px;color:var(--muted);font-size:14px}
.sh-act{display:grid;gap:0}
.sh-act li{display:flex;justify-content:space-between;gap:14px;padding:10px 2px;border-bottom:1px solid var(--line);font-size:14px;list-style:none}
.sh-act small{color:var(--muted);white-space:nowrap}
@media (prefers-reduced-motion:reduce){.sh-shot,.sh-edit{transition:none}.sh-card:hover .sh-shot{transform:none}}
`;

/** A live picture of a draft's home page: the page is built in a small frame and scaled down, and is only fetched when the card scrolls into view. */
/* Pictures already built stay in memory (keyed by the draft and its last change), so coming back to this page shows them at once; only three are fetched at a time. */
const SHOTS = new Map<string, string>(); const WAITING: (() => void)[] = []; let ACTIVE = 0;
const pump = () => { while (ACTIVE < 3 && WAITING.length) { ACTIVE++; WAITING.shift()!(); } };
const queue = (job: () => Promise<void>) => { WAITING.push(() => { job().finally(() => { ACTIVE--; pump(); }); }); pump(); };
export function Shot({ id, v }: { id: string; v?: string }) {
  const key = id + ":" + (v ?? "");
  const box = useRef<HTMLDivElement>(null); const [w, setW] = useState(0); const [doc, setDoc] = useState(SHOTS.get(key) ?? ""); const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth);
    let io: IntersectionObserver | null = null;
    if (!SHOTS.has(key)) {
      io = new IntersectionObserver((es) => {
        if (!es[0].isIntersecting) return; io?.disconnect();
        queue(() => api<{ files: DFile[] }>(`/api/v1/admin/drafts/${id}/thumb`).then((r) => {   // small pictures: a card, not the editor
          const page = r.files.find((f) => f.path === "index.html") ?? r.files.find((f) => /\.html?$/i.test(f.path)); if (!page) { setFailed(true); return; }
          const d = srcDoc(r.files, page.path); SHOTS.set(key, d); setDoc(d);
        }).catch(() => setFailed(true)));
      }, { rootMargin: "240px" });
      io.observe(el);
    }
    return () => { ro.disconnect(); io?.disconnect(); };
  }, [id, key]);
  const k = w / 1280;
  return (<div ref={box} className="sh-shot" style={{ aspectRatio: "16 / 10" }}>
    {doc && w > 0 ? <iframe title="" aria-hidden="true" tabIndex={-1} sandbox="allow-scripts" srcDoc={doc} loading="lazy" style={{ position: "absolute", left: 0, top: 0, width: 1280, height: 800, border: 0, transform: `scale(${k})`, transformOrigin: "0 0", pointerEvents: "none", background: "#fff" }} />
      : <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "var(--muted)", fontSize: 13 }}>{failed ? "No preview" : "Loading preview…"}</div>}
    <div className="sh-edit"><b><Pencil size={15} aria-hidden="true" /> Edit website</b></div>
  </div>);
}

export default function SitesHome({ name, activity, content, canPublish, onPublish, onUnpublish, onSendBack, calendar }: { calendar?: React.ReactNode; name?: string; activity: Activity[]; content: HomeContent; canPublish: boolean; onPublish: (id: string) => void; onUnpublish: (id: string) => void; onSendBack: (b: { id: string; title: string; by?: string }) => void }) {
  const [drafts, setDrafts] = useState<Draft[] | null>(null); const [sites, setSites] = useState<Site[]>([]);
  const [filter, setFilter] = useState<"all" | "draft" | "live">("all"); const [menu, setMenu] = useState(false); const [more, setMore] = useState(false);
  useEffect(() => { api<Draft[]>("/api/v1/admin/drafts").then(setDrafts).catch(() => setDrafts([])); api<Site[]>("/api/v1/admin/websites").then(setSites).catch(() => {}); }, []);
  useEffect(() => { if (!menu) return; const h = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); }; document.addEventListener("keydown", h); return () => document.removeEventListener("keydown", h); }, [menu]);
  const shown = useMemo(() => (drafts ?? []).filter((d) => filter === "all" || (filter === "live" ? !!d.websiteId : !d.websiteId)), [drafts, filter]);
  const visible = more ? shown : shown.slice(0, 5);
  const live = (drafts ?? []).filter((d) => d.websiteId).length;
  const first = name?.split(" ")[0];
  return (<div className="sh">
    <style>{SITES_CSS}</style>
    <header className="sh-top">
      <div><h1>{first ? `Hi ${first}` : "Welcome"}</h1><p>Build websites and manage everything written on them, in one place.</p></div>
      <div className="sh-new" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Link className="btn" href="/content?new=1" style={{ padding: "12px 20px", fontSize: 15 }}><PenLine size={17} aria-hidden="true" /> Write article</Link>
        <button type="button" className="btn dark" aria-expanded={menu} aria-haspopup="menu" onClick={() => setMenu(!menu)} style={{ padding: "12px 20px", fontSize: 15 }}><Plus size={17} aria-hidden="true" /> Create new website</button>
        {menu && <div className="sh-menu" role="menu" onClick={() => setMenu(false)}>
          <Link role="menuitem" href="/ai"><span><Sparkles size={18} aria-hidden="true" /></span><b>Build with AI</b><small>Answer a few questions</small></Link>
          <Link role="menuitem" href="/templates"><span><LayoutTemplate size={18} aria-hidden="true" /></span><b>Start from a design</b><small>Browse thousands of templates</small></Link>
        </div>}
      </div>
    </header>

    <section aria-label="Websites"><div className="sh-bar"><h2>Websites</h2>{(drafts?.length ?? 0) > 5 && <button type="button" className="more" onClick={() => setMore(!more)}>{more ? "Show fewer" : `Show all ${shown.length}`}</button>}</div>
    <div className="sh-chips" role="group" aria-label="Show" style={{ marginBottom: 16 }}>
      {([["all", `All (${drafts?.length ?? 0})`], ["draft", `In progress (${(drafts?.length ?? 0) - live})`], ["live", `Published (${live})`]] as const).map(([k, l]) =>
        <button key={k} type="button" className="sh-chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}
    </div>

    {drafts === null ? <div className="sh-grid" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="sh-shot" style={{ aspectRatio: "16 / 10" }} />)}</div>
      : <div className="sh-grid">
        <div className="sh-add"><span className="plus"><Plus size={24} aria-hidden="true" /></span><b>Start a new website</b>
          <div><Link className="btn dark sm" href="/ai">Build with AI</Link><Link className="btn sm" href="/templates">Pick a design</Link></div></div>
        {visible.map((d) => (<Link key={d.id} className="sh-card" href={`/drafts/${d.id}`} aria-label={`Edit ${d.name}`}>
          <Shot id={d.id} v={d.updatedAt} />
          <div className="sh-meta"><div><b>{d.name}</b><small>{d.kind === "ai" ? "Made with AI" : "From a design"} · edited {fmt(d.updatedAt)}</small></div>
            <span className={"sh-tag " + (d.websiteId ? "live" : "draft")}>{d.websiteId ? "Published" : "In progress"}</span></div>
        </Link>))}
      </div>}
    {drafts !== null && !shown.length && drafts.length > 0 && <p className="mut">No websites in this view.</p>}</section>

    <section aria-label="Content">
      <div className="sh-bar"><h2>Content</h2><Link className="more" href="/content">Open all content</Link></div>
      <div className="sh-facts">
        <Link className="sh-fact" href="/content"><FileText size={15} aria-hidden="true" /><b>{content.counts.published}</b> live articles</Link>
        <Link className="sh-fact" href="/content"><b>{content.counts.drafts}</b> drafts</Link>
        <Link className="sh-fact" href="/content"><b>{content.counts.review}</b> waiting for review</Link>
        <Link className="sh-fact" href="/content"><b>{content.counts.pages}</b> website pages to edit</Link>
      </div>
      <div className="sh-cols">
        <div className="sh-box"><h3>Needs review {content.counts.review > 0 && <span className="sh-pill">{content.counts.review}</span>}</h3>
          {content.review.slice(0, 4).map((b) => <div className="sh-row" key={b.kind + b.id}><div><Link href={b.href}>{b.title}</Link><small>{b.website?.name}{b.author?.name ? ` · ${b.author.name}` : ""} · {fmt(b.updatedAt)}</small></div>
            {b.kind === "page" ? <Link className="btn sm orange" href={b.href}>Review</Link> : <span className="acts"><button type="button" className="btn sm" disabled={!canPublish} onClick={() => onSendBack({ id: b.id, title: b.title, by: b.author?.name })}>Send back</button><button type="button" className="btn sm orange" disabled={!canPublish} onClick={() => onPublish(b.id)}>Publish</button></span>}</div>)}
          {!content.review.length && <p className="sh-empty">All caught up. Nothing is waiting for review.</p>}</div>
        <div className="sh-box"><h3>Recently edited</h3>
          {content.updated.slice(0, 4).map((b) => <div className="sh-row" key={b.kind + b.id}><div><Link href={b.href}>{b.title}</Link><small>{b.website?.name}{b.author?.name ? ` · ${b.author.name}` : ""} · {fmt(b.updatedAt)}</small></div><Link className="btn sm" href={b.href}>Open</Link></div>)}
          {!content.updated.length && <p className="sh-empty">Nothing edited yet. <Link href="/content?new=1" style={{ color: "var(--orange,#f26f2c)" }}>Write an article</Link>.</p>}</div>
        <div className="sh-box"><h3>Recently published</h3>
          {content.published.slice(0, 4).map((b) => <div className="sh-row" key={b.kind + b.id}><div><Link href={b.href}>{b.title}</Link><small>{b.website?.name} · {fmt(b.publishedAt)}</small></div><button type="button" className="btn sm" disabled={!canPublish} onClick={() => onUnpublish(b.id)}>Unpublish</button></div>)}
          {!content.published.length && <p className="sh-empty">Nothing published yet.</p>}</div>
      </div>
    </section>

    {sites.length > 0 && <section className="sh-sec" aria-label="Live websites"><h2>Live websites</h2>
      <div className="sh-live">{sites.map((w) => (<div key={w.id} className="sh-site"><span><Globe2 size={20} aria-hidden="true" /></span>
        <div><b>{w.name || w.domain || "Website"}</b><small>{w.domain ? w.domain.replace(/^https?:\/\//, "").replace(/\/$/, "") : "No address yet"}</small></div>
        {w.domain && <a className="btn sm" href={w.domain.startsWith("http") ? w.domain : `https://${w.domain}`} target="_blank" rel="noreferrer" aria-label={`Open ${w.name || w.domain}`}><ArrowUpRight size={15} aria-hidden="true" /></a>}
        <Link className="btn sm" href="/websites">Manage</Link></div>))}</div></section>}

    {(calendar || activity.length > 0) && <section aria-label="Calendar and recent changes"><div className="sh-bar"><h2>This week</h2><Link className="more" href="/activity">Open activity log</Link></div>
      <div className="sh-cols">
        {calendar}
        <div className="sh-box"><h3>Recent changes</h3>
          {activity.slice(0, 5).map((x) => <div className="sh-row" key={x.id}><div><span style={{ fontWeight: 600, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.summary ? x.summary[0].toUpperCase() + x.summary.slice(1) : ""}</span><small>{x.user?.name ?? "System"} · {fmt(x.createdAt)}</small></div></div>)}
          {!activity.length && <p className="sh-empty">No activity yet.</p>}</div>
      </div></section>}
  </div>);
}

/* The "recent designs" row of the old dashboard, drawn like the canvas of a design tool: frames on a dotted board, each a live picture of a website
   with its name written above it like a file label. The first frame starts a new design. */
const RD_CSS = `
.rd{border:1px solid var(--line);border-radius:22px;padding:20px 22px 24px;margin-bottom:18px;background-color:var(--panel);background-image:radial-gradient(circle,rgba(120,120,140,.16) 1px,transparent 1.2px);background-size:20px 20px}
.rd-h{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px}
.rd-h h2{margin:0;font-size:18px}.rd-h>div{display:flex;gap:8px;flex-wrap:wrap}
.rd-row{display:flex;gap:20px;overflow-x:auto;padding:4px 2px 10px}
.rd-f{flex:0 0 min(320px,78%);display:grid;gap:8px;color:var(--ink);text-decoration:none}
.rd-f>small{display:flex;justify-content:space-between;gap:8px;font-weight:600;color:var(--ink)}
.rd-f>small b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.rd-f>small span{flex:none;color:var(--muted);font-weight:500;white-space:nowrap}
.rd-f .sh-shot{border-radius:6px;box-shadow:0 6px 20px -8px rgba(0,0,0,.28)}
.rd-new{flex:0 0 min(220px,60%);aspect-ratio:16/10;align-self:start;margin-top:26px;display:grid;place-content:center;justify-items:center;gap:8px;border:2px dashed var(--line);border-radius:6px;background:var(--card);text-align:center}
.rd-new .plus{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:var(--orange,#f26f2c);color:#fff}
`;
export function RecentDesigns() {
  const [rows, setRows] = useState<Draft[] | null>(null);
  useEffect(() => { api<Draft[]>("/api/v1/admin/drafts").then(setRows).catch(() => setRows([])); }, []);
  return (<section className="rd" aria-label="Recent designs"><style>{SITES_CSS}{RD_CSS}</style>
    <div className="rd-h"><h2>Recent designs</h2><div><Link className="btn sm" href="/templates"><LayoutTemplate size={14} aria-hidden="true" /> From a template</Link><Link className="btn sm dark" href="/ai"><Sparkles size={14} aria-hidden="true" /> With AI</Link><Link className="btn sm" href="/drafts">Open all</Link></div></div>
    <div className="rd-row">
      <Link className="rd-new" href="/ai" aria-label="Start a new design"><span className="plus"><Plus size={20} aria-hidden="true" /></span><b>New design</b></Link>
      {rows === null ? [0, 1, 2].map((i) => <div key={i} className="rd-f"><small>&nbsp;</small><div className="sh-shot" style={{ aspectRatio: "16 / 10" }} /></div>)
        : rows.slice(0, 8).map((d) => <Link key={d.id} className="rd-f" href={`/drafts/${d.id}`} aria-label={`Edit ${d.name}`}><small><b>{d.name}</b><span>{d.websiteId ? "Published" : "In progress"}</span></small><Shot id={d.id} v={d.updatedAt} /></Link>)}
    </div>
    {rows !== null && !rows.length && <p className="mut" style={{ margin: 0 }}>No designs yet. Start one with AI or from a template.</p>}
  </section>);
}
