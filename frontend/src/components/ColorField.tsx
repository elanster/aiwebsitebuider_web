"use client";
import { useState } from "react";
import { parseHex } from "./colour";

export const hex6 = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : /^#[0-9a-f]{3}$/i.test(c) ? "#" + c.slice(1).split("").map((x) => x + x).join("") : "#000000");

/** A colour: the swatch picker plus a box to type the hex code (#e8692a, e8692a or #e62). Typing applies on Enter or when you click away; the swatch applies after a short pause. */
export function ColorField({ label, value, onChange, id }: { label: string; value: string; onChange: (hex: string, typed: boolean) => void; id?: string }) {
  const [draft, setDraft] = useState<string | null>(null); const [bad, setBad] = useState(false);
  const shown = draft ?? hex6(value);
  const commit = () => {
    if (draft === null) return; const h = parseHex(draft);
    if (!h) { setBad(true); return; }
    setBad(false); setDraft(null); if (h !== hex6(value)) onChange(h, true);
  };
  return (<span style={{ display: "flex", alignItems: "center", gap: 8 }}>
    <input id={id} type="color" aria-label={`${label}, colour picker`} value={hex6(value)} onChange={(e) => { setDraft(null); setBad(false); onChange(e.target.value, false); }} style={{ width: 44, height: 34, padding: 2, flex: "none" }} />
    <input type="text" aria-label={`${label}, hex code`} aria-invalid={bad} value={shown} onChange={(e) => { setDraft(e.target.value); setBad(false); }} onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } else if (e.key === "Escape") { setDraft(null); setBad(false); } }}
      maxLength={7} spellCheck={false} autoComplete="off" placeholder="#e8692a" style={{ width: 92, fontFamily: "ui-monospace, Consolas, monospace", fontSize: 13, borderColor: bad ? "#c0392b" : undefined }} />
    {bad && <small role="alert" style={{ color: "#c0392b" }}>Use a hex code like #e8692a</small>}
  </span>);
}
