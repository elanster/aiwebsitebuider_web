"use client";
import { Check, CircleAlert, ClipboardList, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/components/ui";
import { BuildProgress, type Progress } from "@/components/BuildProgress";

type RequestCheck = { request: string; met: boolean; where: string };
/** One page of a multi-page build: its own checks (title, description, one h1, content, links, pictures) and the requests that name it. */
type PageReport = { file: string; title: string; ok: boolean; words: number; issues: { id: string; severity: "fail" | "warn"; message: string }[]; refPath?: string; requests?: RequestCheck[] };
type Claude = { state?: string; error?: string; notes?: string[]; requests?: RequestCheck[]; pages?: PageReport[]; steps?: number; at?: string };
type Source = { claude?: Claude; reference?: { slug?: string }; fresh?: { notes?: string[] }; completion?: { notes?: string[] }; wants?: string; index?: string } & Record<string, unknown>;

/** What happened during a "Build like Claude" build, shown on the draft instead of being kept only in the database: each of the client's own
    requests (met or not, and where), the field research, what is still missing, and the build's own notes ("Still to check", the final browser check). */
export function BuildReport({ source, draftId }: { source: Source | null | undefined; draftId?: string }) {
  const resume = useResume(source, draftId);
  // a Build-like-Claude draft has its own report; an AI Create draft only has the notes the completion step wrote (what it added and could not do)
  const comp = source?.completion?.notes ?? [];
  const fr = source?.fresh?.notes ?? [];   // a fresh build (new design from a reference) keeps its notes here
  const c = source?.claude ?? (fr.length ? ({ state: "done", notes: fr } as Claude) : undefined) ?? (comp.length ? ({ state: "done" } as Claude) : undefined); if (!c) return null;
  const requests = c.requests ?? []; const notes = c.notes ?? comp; const pages = c.pages ?? [];
  const missing = (source?.index ?? "").split(/\n## 18\. Still missing[^\n]*\n/)[1]?.split(/\n## /)[0]?.split("\n").map((l) => l.replace(/^- /, "").trim()).filter(Boolean) ?? [];
  const state = resume.state ?? c.state; const bad = state === "failed" || state === "interrupted";
  const unmet = requests.filter((r) => !r.met).length;
  return (<details className="card" open={bad || resume.running || unmet > 0 || pages.some((p) => !p.ok)} style={{ margin: "0 0 16px" }}>
    <summary style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
      <ClipboardList size={16} /> Build report
      <span className="mut" style={{ fontWeight: 400, fontSize: 13 }}>
        {bad ? (state === "interrupted" ? "interrupted" : "failed") : state === "stopped" ? "stopped by you" : state === "building" ? "still building" : "finished"}
        {requests.length > 0 && ` · your requests: ${requests.length - unmet} of ${requests.length} met`}{missing.length > 0 && ` · ${missing.length} fact(s) still missing`}</span>
    </summary>
    <div style={{ display: "grid", gap: 12, marginTop: 12, fontSize: 13.5 }}>
      {resume.ui}
      {c.error && !resume.running && <p role="alert" style={{ margin: 0, color: "var(--danger, #b42318)" }}><CircleAlert size={14} style={{ verticalAlign: -2 }} /> {c.error}</p>}
      {pages.length > 1 && <div><b>Pages</b> <span className="mut">({pages.filter((p) => p.ok).length} of {pages.length} without problems)</span>
        <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0, display: "grid", gap: 6 }}>
          {pages.map((p) => { const fails = p.issues.filter((i) => i.severity === "fail"); const warns = p.issues.filter((i) => i.severity === "warn");
            return <li key={p.file} style={{ border: "1px solid var(--line)", borderRadius: 8, padding: "8px 10px" }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                {p.ok ? <Check size={15} style={{ color: "var(--ok, #16a34a)" }} aria-label="No problems" /> : <CircleAlert size={15} style={{ color: "var(--warn, #b54708)" }} aria-label="Problems" />}
                <b>{p.title}</b> <code style={{ fontSize: 12 }}>{p.file}</code> <span className="mut" style={{ fontSize: 12 }}>{p.words} words{p.refPath ? ` · follows the reference's ${p.refPath}` : ""}{fails.length ? ` · ${fails.length} to fix` : ""}{warns.length ? ` · ${warns.length} to look at` : ""}</span></div>
              {p.issues.length > 0 && <ul style={{ margin: "4px 0 0 20px", fontSize: 13 }}>{p.issues.slice(0, 8).map((i) => <li key={i.id + i.message} style={{ color: i.severity === "fail" ? "var(--danger, #b42318)" : "var(--muted)" }}>{i.message}</li>)}</ul>}
              {!!p.requests?.length && <small className="mut" style={{ display: "block", marginTop: 4 }}>Your requests for this page: {p.requests.filter((r) => r.met).length} of {p.requests.length} met</small>}</li>; })}
        </ul></div>}
      {requests.length > 0 && <div><b>Your requests</b>
        <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0, display: "grid", gap: 4 }}>
          {requests.map((r) => <li key={r.request} style={{ display: "flex", gap: 8 }}>
            {r.met ? <Check size={15} style={{ color: "var(--ok, #16a34a)", flexShrink: 0, marginTop: 2 }} aria-label="Met" /> : <CircleAlert size={15} style={{ color: "var(--warn, #b54708)", flexShrink: 0, marginTop: 2 }} aria-label="Not met" />}
            <span>{r.request}{r.where && <small className="mut" style={{ display: "block" }}>{r.met ? "Where: " : "Why: "}{r.where}</small>}</span></li>)}
        </ul>
        {unmet > 0 && <small className="mut">Ask for each one that is not met under &ldquo;Change something&rdquo;, or edit it by hand.</small>}</div>}
      {source?.wants && !requests.length && <p className="mut" style={{ margin: 0 }}>The AI did not report on your requests one by one: check them in the preview.</p>}
      {missing.length > 0 && <div><b>Facts still missing</b> <span className="mut">(left out or written around; never invented)</span>
        <ul style={{ margin: "6px 0 0 18px" }}>{missing.slice(0, 20).map((m) => <li key={m}>{m}</li>)}</ul></div>}
      {notes.length > 0 && <div><b>Notes from the build</b>
        <ul style={{ margin: "6px 0 0 18px", display: "grid", gap: 4 }}>{notes.slice(0, 30).map((n, i) => <li key={i} style={{ whiteSpace: "pre-wrap" }}>{n.length > 900 ? `${n.slice(0, 900)}…` : n}</li>)}</ul></div>}
    </div>
  </details>);
}

/** CONTINUE an interrupted "Build like Claude" build (a server restart cut it off): the same task again, starting from the pages it had saved.
    A draft still marked "building" is asked about first: if no server runs it any more it shows as interrupted. While it runs the current step is shown,
    and a browser notification says when it is done (when the person allowed notifications). */
function useResume(source: Source | null | undefined, draftId?: string) {
  const slug = source?.reference?.slug; const saved = source?.claude?.state;
  const [state, setState] = useState<string | undefined>(); const [step, setStep] = useState(""); const [running, setRunning] = useState(false); const [err, setErr] = useState("");
  const [prog, setProg] = useState<Progress | null>(null); const [startedAt, setStartedAt] = useState(0);
  const follow = async (job: string) => {
    setRunning(true); setState("building");
    for (;;) {
      await new Promise((r) => setTimeout(r, 3000));
      let j: { state: string; step?: string; error?: string; progress?: Progress; startedAt?: number };
      try { j = await api(`/api/v1/admin/inspiration/${slug}/claude?job=${job}`); }
      // a failed question (the database or the network busy for a moment) is not the end of the build: only the server saying so is
      catch { const d = await api(`/api/v1/admin/inspiration/${slug}/claude?draft=${draftId}`).catch(() => null) as { state: string; error?: string } | null; if (!d || d.state === "building") { setStep("waiting for the server to answer…"); continue; } j = d; }
      setStep(j.step ?? ""); if (j.progress) setProg(j.progress); if (j.startedAt) setStartedAt(j.startedAt);
      if (j.state === "building" || j.state === "running") continue;
      setRunning(false); setState(j.state === "error" ? "failed" : j.state);
      const ok = j.state === "done";
      try { if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(ok ? "Website build finished" : "Website build stopped", { body: ok ? "Open the draft to see it." : (j.error ?? "Open the draft to see what was made.") }); } catch { /* no notifications here */ }
      if (ok || j.state === "stopped") window.location.reload(); else setErr(j.error ?? "The build stopped.");
      return;
    }
  };
  useEffect(() => {
    if (!slug || !draftId || saved !== "building") return;
    // a live build answers "running" (the job), a saved one "building": both mean it is still going, so follow it
    api(`/api/v1/admin/inspiration/${slug}/claude?draft=${draftId}`).then((j: { state: string; job?: string }) => { const live = j.state === "running" || j.state === "building"; setState(live ? "building" : j.state); if (live && j.job) void follow(j.job); }).catch(() => {});
  }, [slug, draftId, saved]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = async () => {
    setErr("");
    try { if (typeof Notification !== "undefined" && Notification.permission === "default") await Notification.requestPermission(); } catch { /* fine without */ }
    try { const d = await api(`/api/v1/admin/inspiration/${slug}/claude`, { method: "POST", body: { resume: draftId } }); void follow(d.job); }
    catch (x) { setErr((x as Error).message); }
  };
  const st = state ?? saved;
  const can = !!slug && !!draftId && !running && (st === "interrupted" || st === "failed");
  const ui = <>
    {running && <BuildProgress progress={prog} startedAt={startedAt} step={step || "Starting…"} />}
    {can && <p style={{ margin: 0, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}><button type="button" className="btn primary sm" onClick={start}>Continue the build</button>
      <span className="mut">Goes on from the pages it had already made; it does not start over.</span></p>}
    {err && <p role="alert" style={{ margin: 0, color: "var(--danger, #b42318)" }}><CircleAlert size={14} style={{ verticalAlign: -2 }} /> {err}</p>}
  </>;
  return { state, running, ui };
}
