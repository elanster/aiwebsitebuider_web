"use client";
import { Check, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

/** What the server reports while a "Build like Claude" build runs: its parts in order, the part it is in, and inside an AI part the step and the most steps it may take. */
export type Progress = { parts: string[]; part: number; step?: number; maxSteps?: number };

/* How much of the whole build each part usually takes (the AI building the pages is most of it). Used for the bar and the time left; the AI often
   finishes a part before its step limit, so the bar can jump forward when a part ends. */
const WEIGHT: Record<string, number> = { "Reading the reference": 8, "Building the website": 62, "Checking against your skills": 10, "Last pass over every page": 14, "Final checks": 6 };

/** 0..1: the finished parts plus the share of the current part done so far. */
export function progressShare(p: Progress): number {
  const w = p.parts.map((n) => WEIGHT[n] ?? 8); const all = w.reduce((a, b) => a + b, 0) || 1;
  const done = w.slice(0, p.part).reduce((a, b) => a + b, 0);
  // maxSteps is the most the AI MAY take, not what it takes: real builds stop at about 28-42% of it (4 pages: 24 of 87 steps in the main part). Measuring against
  // the maximum made a build 10 minutes from done say "about 45 minutes left". Expected = a third of the maximum, and never less than a few steps ahead of now.
  const expected = p.maxSteps ? Math.min(p.maxSteps, Math.max((p.step ?? 0) + 3, Math.round(p.maxSteps * 0.33))) : 0;
  const inPart = p.step && expected ? Math.min(0.95, p.step / expected) : 0.1;
  return Math.min(0.99, (done + w[p.part] * inPart) / all);
}
const mins = (ms: number) => { const m = Math.round(ms / 60_000); return m < 1 ? "less than a minute" : m === 1 ? "about 1 minute" : `about ${m} minutes`; };

/** The build's progress for a person who is not a developer: part X of Y with names, step N of at most M, a bar, time so far and roughly how long is left. */
export function BuildProgress({ progress, startedAt, step }: { progress?: Progress | null; startedAt?: number; step?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, []);
  if (!progress) return step ? <p role="status" aria-live="polite" style={{ margin: 0, fontSize: 13.5 }}><Loader2 size={14} className="spin" style={{ verticalAlign: -2, marginRight: 6 }} />{step}</p> : null;
  const share = progressShare(progress); const spent = startedAt ? now - startedAt : 0;
  const left = spent > 60_000 && share > 0.05 ? (spent / share) * (1 - share) : 0;
  const name = progress.parts[progress.part];
  return (<div role="status" aria-live="polite" style={{ display: "grid", gap: 8, fontSize: 13.5 }}>
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
      <b>Part {progress.part + 1} of {progress.parts.length}: {name}{progress.step ? ` (step ${progress.step}, at most ${progress.maxSteps})` : ""}</b>
      <span className="mut">{Math.round(share * 100)}%{spent ? ` · ${mins(spent)} so far` : ""}{left ? ` · ${mins(left)} left (estimate)` : ""}</span>
    </div>
    <div aria-hidden style={{ height: 8, borderRadius: 99, background: "var(--line, #e5e7eb)", overflow: "hidden" }}>
      <div style={{ width: `${Math.round(share * 100)}%`, height: "100%", background: "var(--accent, #ea580c)", transition: "width .6s ease" }} /></div>
    <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", gap: 6, flexWrap: "wrap" }}>
      {progress.parts.map((p, i) => <li key={p} style={{ display: "flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 99, fontSize: 12.5,
        background: i === progress.part ? "var(--accent-soft, #ffedd5)" : "transparent", border: "1px solid var(--line, #e5e7eb)", color: i > progress.part ? "var(--muted, #6b7280)" : undefined }}>
        {i < progress.part ? <Check size={12} aria-label="Done" /> : i === progress.part ? <Loader2 size={12} className="spin" aria-label="Working" /> : null}{i + 1}. {p}</li>)}
    </ol>
    {step && <small className="mut">Now: {step}</small>}
    <small className="mut">The AI often finishes a part before its step limit, so the bar can jump ahead. You can leave this page: the build goes on, and you get a notification when it is done.</small>
  </div>);
}
