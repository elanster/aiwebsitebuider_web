"use client";
import { useEffect, useRef, useState } from "react";

/* The CMS's own "Are you sure?" box. The browser's confirm() showed "localhost:3000 says…" at the top of the window, in the browser's
   style, with OK/Cancel buttons that do not say what happens. ask() shows the same question inside the CMS instead and resolves to
   true or false: `if (!(await ask("Delete this draft?"))) return;`. <ConfirmHost /> is mounted once in the admin layout. */

type Req = { message: string; resolve: (ok: boolean) => void };
let show: ((r: Req) => void) | null = null;

/** Asks a yes/no question in the CMS. Falls back to the browser's box only when no host is mounted (a page outside the admin layout). */
export function ask(message: string): Promise<boolean> {
  if (!show) return Promise.resolve(typeof window !== "undefined" && window.confirm(message));
  return new Promise((resolve) => show!({ message, resolve }));
}

/** The button says what will happen: "Delete", "Remove", "Revoke"… taken from the question; anything else is "Yes, continue". */
function actionOf(message: string): { label: string; danger: boolean } {
  const m = /^\s*(delete|remove|revoke|turn off|discard|hide|archive|reset|restore|replace|undo|leave|stop|cancel|publish|unpublish|take over|let the cms)\b/i.exec(message)
    ?? /\b(delete|remove|revoke|discard|erase)\b/i.exec(message);
  const word = m?.[1]?.toLowerCase() ?? "";
  const danger = /delete|remove|revoke|discard|erase|turn off/.test(word);
  const label = !word || word === "let the cms" || word === "cancel" ? "Yes, continue" : word === "leave" ? "Leave" : word[0].toUpperCase() + word.slice(1);
  return { label, danger };
}

export function ConfirmHost() {
  const [req, setReq] = useState<Req | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null), okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { show = setReq; return () => { show = null; }; }, []);
  const a = req ? actionOf(req.message) : null;
  // a risky action starts on Cancel, so a quick Enter does not delete anything
  useEffect(() => { if (req) (a?.danger ? cancelRef : okRef).current?.focus(); }, [req]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!req || !a) return null;
  const done = (ok: boolean) => { req.resolve(ok); setReq(null); };
  return (
    <div className="modal" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) done(false); }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="cms-confirm-q" style={{ width: "min(460px, 100%)" }}
        onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); done(false); } }}>
        <p id="cms-confirm-q" style={{ margin: "0 0 20px", lineHeight: 1.55, whiteSpace: "pre-line" }}>{req.message}</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button ref={cancelRef} className="btn" onClick={() => done(false)}>Cancel</button>
          <button ref={okRef} className="btn dark" style={a.danger ? { background: "var(--red)" } : undefined} onClick={() => done(true)}>{a.label}</button>
        </div>
      </div>
    </div>
  );
}
