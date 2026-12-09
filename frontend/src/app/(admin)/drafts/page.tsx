"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Sparkles, LayoutTemplate, Trash2, Inbox, Download } from "lucide-react";
import { api, fmt, useToast } from "@/components/ui";
import { Shot, SITES_CSS } from "@/components/SitesHome";
import { ask } from "@/components/Confirm";

type Row = { id: string; name: string; kind: string; template: string; websiteId: string | null; updatedAt: string; pages: number };

/** Websites being built here, before they are connected to GitHub. Each one is shown as a live picture of its home page. */
export default function Drafts() {
  const [rows, setRows] = useState<Row[] | null>(null); const { toast, el } = useToast();
  const load = useCallback(() => api("/api/v1/admin/drafts").then(setRows).catch((e) => toast(e.message, true)), []); // eslint-disable-line
  useEffect(() => { load(); }, [load]);
  return (<>
    <style>{SITES_CSS}</style>
    <div className="head"><div><h1>Drafts</h1><p>Build and change a website here first. Connect GitHub and publish only when you are happy.</p></div>
      <div style={{ display: "flex", gap: 8 }}><Link className="btn" href="/templates"><LayoutTemplate size={15} /> From a template</Link><Link className="btn dark" href="/ai"><Sparkles size={15} /> With AI</Link></div></div>
    {!rows ? <div className="skel" aria-busy="true"><div /><div /></div> : !rows.length ? <div className="empty">No drafts yet. Start one from a template or with AI.</div> :
      <div className="sh-grid">{rows.map((r) => (
        <div key={r.id} style={{ position: "relative" }}>
          <Link className="sh-card" href={`/drafts/${r.id}`} aria-label={`Edit ${r.name}`}>
            <Shot id={r.id} v={r.updatedAt} />
            <div className="sh-meta"><div><b>{r.name}</b><small>{r.kind === "ai" ? "Made with AI" : `Template · ${r.template}`} · updated {fmt(r.updatedAt)}</small></div>
              <span className={"sh-tag " + (r.websiteId ? "live" : "draft")}>{r.websiteId ? "Published" : "In progress"}</span></div>
          </Link>
          <a className="icon-btn" href={`/api/v1/admin/drafts/${r.id}/export`} download aria-label={`Download ${r.name} as a ZIP`} title="Download ZIP (all website files)" style={{ position: "absolute", right: 94, top: 10, background: "var(--card)", zIndex: 2 }}><Download size={15} /></a>
          <Link className="icon-btn" href={`/drafts/${r.id}/inbox`} aria-label={`Form messages for ${r.name}`} title="Form inbox" style={{ position: "absolute", right: 52, top: 10, background: "var(--card)", zIndex: 2 }}><Inbox size={15} /></Link>
          <button className="icon-btn danger-ic" aria-label={`Delete ${r.name}`} title="Delete draft" style={{ position: "absolute", right: 10, top: 10, background: "var(--card)", zIndex: 2 }}
            onClick={async () => { if (!(await ask(r.websiteId ? `Delete the draft “${r.name}”? Its live website stays online, but its forms will stop taking messages and you will no longer be able to edit it here.` : `Delete the draft “${r.name}”?`))) return; try { await api(`/api/v1/admin/drafts/${r.id}`, { method: "DELETE" }); toast("Draft deleted"); load(); } catch (e) { toast((e as Error).message, true); } }}><Trash2 size={15} /></button>
        </div>))}</div>}
    {el}</>);
}
