"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Link2, Plus, Unplug } from "lucide-react";
import { api } from "@/components/ui";
import { ask } from "@/components/Confirm";

/* Connections: the accounts a website's live feeds read from, and every live feed on its pages.
   YouTube needs no connection (a channel or playlist address is enough). Instagram needs a Business or Creator account
   and an access token from the Instagram API with Instagram Login; the CMS keeps it encrypted and renews it by itself. */

type Status = { instagram: { username: string; connectedAt: string; expiresAt: string; daysLeft: number | null; lastOkAt: string | null; lastError: string | null } | null;
  feeds: { page: string; key: string; network: string }[]; cmsPublicUrl: string | null };

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "never");

export function DraftConnections({ draftId, onAddFeed }: { draftId: string; onAddFeed: () => void }) {
  const base = `/api/v1/admin/drafts/${draftId}/connections`;
  const [s, setS] = useState<Status | null>(null); const [token, setToken] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const load = useCallback(() => api(base).then(setS).catch((e) => setMsg({ ok: false, text: (e as Error).message })), [base]);
  useEffect(() => { void load(); }, [load]);
  const send = async (body: Record<string, unknown>, done: string) => {
    setBusy(true); setMsg(null);
    try { const r = await api(base, { method: "PUT", body }); setS(r); setToken(""); setMsg({ ok: true, text: done }); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  };
  if (!s) return msg ? <p className="err-text">{msg.text}</p> : <div className="skel" aria-busy="true"><div /></div>;
  const ig = s.instagram;
  return (<div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    {msg && <p role="status" className={msg.ok ? "mut" : "err-text"} style={{ margin: 0 }}>{msg.text}</p>}
    <section className="card"><h3 style={{ margin: "0 0 4px" }}>YouTube</h3>
      <p className="mut" style={{ margin: 0, fontSize: 13 }}>No account to connect. Add a <b>Live feed</b> and paste your channel (youtube.com/@name) or a playlist: new uploads then appear on the live site by themselves, within about 15 minutes.</p></section>
    <section className="card"><h3 style={{ margin: "0 0 4px" }}>Instagram</h3>
      {ig ? <>
        <p style={{ margin: "0 0 6px", display: "flex", gap: 6, alignItems: "center" }}>{ig.lastError ? <AlertTriangle size={15} color="#b45309" aria-hidden /> : <CheckCircle2 size={15} color="#15803d" aria-hidden />}<span>Connected as <b>@{ig.username}</b></span></p>
        <ul className="mut" style={{ margin: "0 0 8px 18px", fontSize: 13 }}>
          <li>Last read: {when(ig.lastOkAt)}</li>
          <li>{ig.daysLeft !== null && ig.daysLeft <= 7 ? <b style={{ color: "#b45309" }}>Access runs out in {ig.daysLeft} day(s): it renews by itself while the site gets visits, or connect again.</b> : <>Access renews by itself (next due in about {ig.daysLeft} days)</>}</li>
          {ig.lastError && <li className="err-text">{ig.lastError}</li>}</ul>
        <button type="button" className="btn sm" disabled={busy} onClick={async () => { if ((await ask("Disconnect Instagram? Instagram feeds on the site keep their last posts but stop updating."))) void send({ op: "disconnect" }, "Instagram disconnected."); }}><Unplug size={13} /> Disconnect</button></>
      : <form onSubmit={(e) => { e.preventDefault(); void send({ op: "instagram", token }, "Instagram connected. Add a Live feed and choose Instagram."); }}>
        <p className="mut" style={{ margin: "0 0 6px", fontSize: 13 }}>For the latest posts and Reels to appear by themselves. The account must be a <b>Business or Creator</b> account (personal accounts cannot be read by any website since Instagram closed that door in December 2024).</p>
        <ol className="mut" style={{ margin: "0 0 8px 18px", fontSize: 12.5 }}>
          <li>In Meta for Developers, open your app → Instagram → API setup with Instagram login.</li>
          <li>Add the account and press Generate token.</li>
          <li>Paste the token here. It is kept encrypted and never put on the website.</li></ol>
        <div className="field"><label htmlFor="ig-t">Instagram access token</label><input id="ig-t" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="IGAA…" /></div>
        <button className="btn dark sm" disabled={busy || token.trim().length < 20}><Link2 size={13} /> {busy ? "Checking with Instagram…" : "Connect Instagram"}</button></form>}
    </section>
    <section className="card"><h3 style={{ margin: "0 0 4px" }}>Live feeds on this site</h3>
      {s.feeds.length ? <ul style={{ margin: "0 0 8px 18px", fontSize: 13 }}>{s.feeds.map((f) => <li key={f.page + f.key}>{f.network} on <b>{f.page}</b></li>)}</ul> : <p className="mut" style={{ margin: "0 0 8px", fontSize: 13 }}>None yet.</p>}
      <button type="button" className="btn sm" onClick={onAddFeed}><Plus size={13} /> Add a live feed</button>
      {!s.cmsPublicUrl && <p className="mut" style={{ fontSize: 12, margin: "8px 0 0" }}>On the live site, feeds ask the CMS for new posts. Set CMS_PUBLIC_URL on the server to the CMS&apos;s public https address before publishing.</p>}
    </section>
  </div>);
}
