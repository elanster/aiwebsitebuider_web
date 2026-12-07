"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Inbox, Mail, MailWarning } from "lucide-react";
import { api, fmt } from "@/components/ui";

type Row = { id: string; name: string; websiteId: string | null; domain: string | null; total: number; unread: number; last: string | null };
type Data = { items: Row[]; emailReady: boolean };

/** All the inboxes this person can read: one per website, newest activity first. */
export default function Enquiries() {
  const [data, setData] = useState<Data | null>(null); const [err, setErr] = useState("");
  useEffect(() => { api<Data>("/api/v1/admin/inboxes").then(setData).catch((e) => setErr((e as Error).message)); }, []);
  return (<>
    <div className="head"><div><h1>Enquiries</h1>
      <p>Messages visitors send through your websites&apos; contact, booking and newsletter forms. Forms start sending here once a website is published.</p></div></div>
    {data && !data.emailReady && <div className="card" role="status" style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 14 }}>
      <MailWarning size={18} aria-hidden style={{ flex: "none", marginTop: 2 }} />
      <div><b>Email alerts are not switched on yet.</b> New messages are kept here, but nobody is emailed. The person who manages the CMS can turn alerts on (RESEND_API_KEY and EMAIL_FROM).</div></div>}
    {err ? <div className="empty" role="alert">Could not load your inboxes: {err} <button className="btn" onClick={() => location.reload()}>Try again</button></div>
      : !data ? <div className="skel" aria-busy="true"><div /><div /></div>
      : !data.items.length ? <div className="empty">No inboxes yet. A website gets one when it is published from the CMS.</div>
      : <div style={{ display: "grid", gap: 8 }}>{data.items.map((r) => (
        <Link key={r.id} href={`/drafts/${r.id}/inbox`} className="card" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", textDecoration: "none", color: "inherit" }}>
          {r.unread ? <Mail size={18} aria-hidden /> : <Inbox size={18} aria-hidden />}
          <span style={{ flex: 1, minWidth: 0 }}>
            <b style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}</b>
            <small style={{ opacity: .7 }}>{r.domain || (r.websiteId ? "Published" : "Not published yet")}{r.last ? ` · last message ${fmt(r.last)}` : ""}</small>
          </span>
          <span className={"badge " + (r.unread ? "PUBLISHED" : "DRAFT")} aria-label={`${r.unread} unread of ${r.total}`}>{r.unread ? `${r.unread} new` : `${r.total} message${r.total === 1 ? "" : "s"}`}</span>
        </Link>))}</div>}
  </>);
}
