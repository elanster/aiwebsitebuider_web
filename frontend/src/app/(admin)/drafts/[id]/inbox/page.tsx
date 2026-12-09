"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { ArrowLeft, Download, Mail, MailOpen, MailWarning, Trash2 } from "lucide-react";
import { api, fmt, useToast } from "@/components/ui";
import { ask } from "@/components/Confirm";

type Item = { id: string; page: string; fields: Record<string, string>; readAt: string | null; createdAt: string };
type Inbox = { name: string; endpoint: string; unread: number; items: Item[]; published: boolean; notifyEmail: string; alertTo: string; emailReady: boolean; canManageSite: boolean; autoReply?: { on: boolean; text: string }; formThanks?: string; pages?: { path: string; title: string }[] };
const REPLY_DEFAULT = "Thank you for your message. We have received it and will get back to you soon.";

/** A spreadsheet-safe CSV of the messages: every field becomes a column; cells that start like a formula are made plain text. */
function toCsv(items: Item[]): string {
  const keys = [...new Set(items.flatMap((i) => Object.keys(i.fields)))];
  const cell = (v: string) => { const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return `"${s.replace(/"/g, '""')}"`; };
  const rows = [["received", "page", "read", ...keys], ...items.map((i) => [i.createdAt, i.page || "/", i.readAt ? "yes" : "no", ...keys.map((k) => i.fields[k] ?? "")])];
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

/** Messages visitors sent through the website's forms. The forms post here once the website is published from the CMS. */
export default function InboxPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<Inbox | null>(null); const [err, setErr] = useState(""); const [open, setOpen] = useState<string | null>(null); const { toast, el } = useToast();
  const [alert, setAlert] = useState(""); const [saving, setSaving] = useState(false); const [busy, setBusy] = useState(false);
  const [replyOn, setReplyOn] = useState(false); const [replyText, setReplyText] = useState(""); const [q, setQ] = useState(""); const [thanks, setThanks] = useState("");
  const load = useCallback(() => api<Inbox>(`/api/v1/admin/drafts/${id}/inbox`).then((d) => { setData(d); setAlert(d.notifyEmail); setReplyOn(!!d.autoReply?.on); setReplyText(d.autoReply?.text ?? ""); setThanks(d.formThanks ?? ""); setErr(""); }).catch((e) => setErr((e as Error).message)), [id]);
  useEffect(() => { load(); }, [load]);
  const mark = async (ids: string[], read: boolean) => { try { await api(`/api/v1/admin/drafts/${id}/inbox`, { method: "PATCH", body: { ids, read } }); load(); } catch (e) { toast((e as Error).message, true); } };
  const remove = async (ids: string[]) => {
    if (!(await ask(ids.length > 1 ? `Delete all ${ids.length} read messages? They cannot be brought back.` : "Delete this message? It cannot be brought back."))) return;
    setBusy(true);
    try { await api(`/api/v1/admin/drafts/${id}/inbox`, { method: "DELETE", body: { ids } }); toast(ids.length > 1 ? `${ids.length} messages deleted` : "Message deleted"); load(); }
    catch (e) { toast((e as Error).message, true); } finally { setBusy(false); }
  };
  const saveAlert = async () => {
    setSaving(true);
    try { const r = await api<{ alertTo: string }>(`/api/v1/admin/drafts/${id}/inbox`, { method: "PUT", body: { notifyEmail: alert.trim(), autoReply: { on: replyOn, text: replyText.trim() }, formThanks: thanks } }); toast(r.alertTo ? `Saved. New messages will be emailed to ${r.alertTo}` : "Saved"); load(); }
    catch (e) { toast((e as Error).message, true); } finally { setSaving(false); }
  };
  const exportCsv = () => {
    if (!data?.items.length) return;
    const url = URL.createObjectURL(new Blob([toCsv(data.items)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `${data.name.replace(/[^\w-]+/g, "-").toLowerCase() || "messages"}-messages.csv`; a.click(); URL.revokeObjectURL(url);
  };
  const toggle = (it: Item) => { const next = open === it.id ? null : it.id; setOpen(next); if (next && !it.readAt) mark([it.id], true); };
  const title = (it: Item) => it.fields.name || it.fields.Name || it.fields.email || it.fields.Email || Object.values(it.fields).find((v) => v.trim()) || "Message";
  const unreadIds = data?.items.filter((i) => !i.readAt).map((i) => i.id) ?? [];
  const readIds = data?.items.filter((i) => i.readAt).map((i) => i.id) ?? [];

  return (<>
    <div className="head"><div><Link href="/enquiries" className="btn" style={{ marginBottom: 10 }}><ArrowLeft size={15} /> Enquiries</Link>
      <h1>Messages{data ? ` · ${data.name}` : ""}</h1><p>Messages people sent through this website&apos;s forms.{data && !data.published ? " This website is not published yet, so its forms do not send here yet." : ""}</p></div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {unreadIds.length > 0 && <button className="btn" onClick={() => mark(unreadIds, true)}><MailOpen size={15} /> Mark all read</button>}
        {!!data?.items.length && <button className="btn" onClick={exportCsv}><Download size={15} /> Download CSV</button>}
        {readIds.length > 1 && <button className="btn" disabled={busy} onClick={() => remove(readIds)}><Trash2 size={15} /> Delete read</button>}
      </div></div>

    {data && <div className="card" style={{ marginBottom: 14, display: "grid", gap: 8 }}>
      <label htmlFor="alert-email" style={{ fontWeight: 600 }}>Email me when a new message arrives</label>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input id="alert-email" type="email" value={alert} onChange={(e) => setAlert(e.target.value)} placeholder="you@yourbusiness.com" autoComplete="email" style={{ flex: "1 1 240px" }} aria-describedby="alert-help" />
      </div>
      <small id="alert-help" style={{ opacity: .75 }}>{data.emailReady
        ? (data.alertTo ? `Alerts go to ${data.alertTo}.` : "No address yet: add one to get an email for every message.")
        : <><MailWarning size={13} aria-hidden style={{ verticalAlign: "-2px" }} /> Email alerts are not switched on for this CMS yet, so the address is kept but nothing is sent. The person who manages the CMS can turn them on.</>}</small>
      <label htmlFor="auto-reply-on" style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600, marginTop: 6 }}><input id="auto-reply-on" type="checkbox" checked={replyOn} onChange={(e) => setReplyOn(e.target.checked)} /> Send visitors a thank-you email</label>
      {replyOn && <textarea aria-label="Thank-you email text" rows={3} maxLength={2000} value={replyText} placeholder={REPLY_DEFAULT} onChange={(e) => setReplyText(e.target.value)} />}
      <small style={{ opacity: .75 }}>Only when the form asks for an email address. At most one a day to the same person; their replies come to your alert address.</small>
      <label htmlFor="form-thanks" style={{ fontWeight: 600, marginTop: 6 }}>After a visitor sends a form</label>
      <select id="form-thanks" value={thanks} onChange={(e) => setThanks(e.target.value)} style={{ maxWidth: 420 }}>
        <option value="">Stay on the page and show a thank-you message</option>
        {(data.pages ?? []).map((pg) => <option key={pg.path} value={pg.path}>Go to the page: {pg.title} ({pg.path})</option>)}</select>
      <small style={{ opacity: .75 }}>A form that already names its own thank-you page keeps it. Takes effect when you publish.</small>
      <div><button className="btn dark" onClick={saveAlert} disabled={saving || (alert.trim() === data.notifyEmail && replyOn === !!data.autoReply?.on && replyText.trim() === (data.autoReply?.text ?? "") && thanks === (data.formThanks ?? ""))}>{saving ? "Saving…" : "Save"}</button></div>
    </div>}
    {!!data?.items.length && <input type="search" aria-label="Search messages" placeholder="Search messages" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 10, width: "100%", maxWidth: 360 }} />}

    {err ? <div className="empty" role="alert">{err} <button className="btn" onClick={load}>Try again</button></div>
      : !data ? <div className="skel" aria-busy="true"><div /><div /></div>
      : !data.items.length ? <div className="empty">No messages yet. When a visitor fills in a form on the website, it appears here.</div> :
      <div style={{ display: "grid", gap: 8 }}>{data.items.filter((it) => !q.trim() || [it.page, ...Object.values(it.fields)].join(" ").toLowerCase().includes(q.trim().toLowerCase())).map((it) => (
        <div key={it.id} className="card" style={{ padding: 0, overflow: "hidden" }}>
          <button onClick={() => toggle(it)} aria-expanded={open === it.id} style={{ all: "unset", cursor: "pointer", display: "flex", gap: 12, alignItems: "center", width: "100%", boxSizing: "border-box", padding: "12px 16px" }}>
            {it.readAt ? <MailOpen size={16} aria-label="Read" /> : <Mail size={16} aria-label="Unread" />}
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: it.readAt ? 400 : 600 }}>{title(it)}</span>
            <small style={{ opacity: .7, whiteSpace: "nowrap" }}>{it.page || "/"} · {fmt(it.createdAt)}</small>
          </button>
          {open === it.id && <div style={{ padding: "0 16px 14px" }}>
            <dl style={{ display: "grid", gridTemplateColumns: "minmax(90px,160px) 1fr", gap: "6px 14px", margin: 0 }}>
              {Object.entries(it.fields).map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt style={{ opacity: .7 }}>{k}</dt><dd style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{v}</dd></div>)}
            </dl>
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              {(it.fields.email || it.fields.Email) && <a className="btn" href={`mailto:${it.fields.email || it.fields.Email}`}><Mail size={15} /> Reply by email</a>}
              <button className="btn" onClick={() => mark([it.id], false)}><Mail size={15} /> Mark unread</button>
              <button className="btn" disabled={busy} onClick={() => remove([it.id])}><Trash2 size={15} /> Delete</button>
            </div>
          </div>}
        </div>))}</div>}
    {el}</>);
}
