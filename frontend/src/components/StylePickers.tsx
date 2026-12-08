"use client";
/* Two no-code pickers for the editor's Edit panel:
   - GradientPicker: a gradient made by choosing, never typed: straight or round, the direction as arrows, 2 or 3 colours, ready-made
     gradients from the site's own colours, and a live preview. It writes a plain CSS gradient the server checks again (lib/elementstyle.ts).
   - ShapePicker: picture and box shapes as small drawn buttons (rounded, circle, pill, arch, blob, hexagon, diamond, slant). The server
     turns the shape's name into fixed CSS. */
import { useMemo, useState } from "react";

export type Grad = { kind: "linear" | "radial"; angle: number; stops: string[]; own?: boolean };
export const gradCss = (g: Grad) => g.kind === "radial"
  ? `radial-gradient(circle at center, ${g.stops.map((c, i) => `${c} ${Math.round((i / (g.stops.length - 1)) * 100)}%`).join(", ")})`
  : `linear-gradient(${g.angle}deg, ${g.stops.map((c, i) => `${c} ${Math.round((i / (g.stops.length - 1)) * 100)}%`).join(", ")})`;
const DIRS: [number, string, string][] = [[0, "↑", "To the top"], [45, "↗", "To the top right"], [90, "→", "To the right"], [135, "↘", "To the bottom right"], [180, "↓", "To the bottom"], [225, "↙", "To the bottom left"], [270, "←", "To the left"], [315, "↖", "To the top left"]];
const hex6 = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : /^#[0-9a-f]{3}$/i.test(c) ? "#" + c.slice(1).split("").map((x) => x + x).join("").toLowerCase() : "#000000");

/** Ready-made gradients: from the site's own colours first (so they match the brand), then a few calm general ones. */
const hsl = (h: string) => { const n = parseInt(h.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, s = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); return { s, l }; };
/** A colour mixed toward white (amt > 0) or black (amt < 0), for a one-colour brand's second stop. */
const shade = (h: string, amt: number) => "#" + [16, 8, 0].map((sh) => { const c = (parseInt(h.slice(1), 16) >> sh) & 255; return Math.round(amt > 0 ? c + (255 - c) * amt : c * (1 + amt)).toString(16).padStart(2, "0"); }).join("");
function presets(siteColours: string[]): Grad[] {
  // the brand's colourful colours first: a site's stylesheet usually lists its near-black backgrounds and near-white text before its accent
  const all = [...new Set(siteColours.map(hex6))];
  const c = all.filter((x) => { const { s, l } = hsl(x); return s > 0.3 && l > 0.2 && l < 0.85; }).sort((a, b) => hsl(b).s - hsl(a).s).slice(0, 3);
  const dark = all.find((x) => hsl(x).l < 0.15) ?? "#111111";
  const own: Grad[] = [];
  if (c.length >= 2) own.push({ kind: "linear", angle: 135, stops: [c[0], c[1]] });
  if (c.length >= 3) own.push({ kind: "linear", angle: 90, stops: [c[0], c[1], c[2]] });
  if (c.length >= 1) own.push({ kind: "linear", angle: 135, stops: [c[0], shade(c[0], 0.35)] }, { kind: "linear", angle: 180, stops: [c[0], dark] }, { kind: "radial", angle: 0, stops: [c[0], dark] });
  const general: Grad[] = [{ kind: "linear", angle: 135, stops: ["#ff7a59", "#ffb36b"] }, { kind: "linear", angle: 135, stops: ["#5b6cff", "#9b5bff"] }, { kind: "linear", angle: 180, stops: ["#0f2027", "#2c5364"] },
    { kind: "linear", angle: 135, stops: ["#11998e", "#38ef7d"] }, { kind: "radial", angle: 0, stops: ["#fdfbfb", "#e2d1c3"] }];
  return [...own.map((g) => ({ ...g, own: true })), ...general].slice(0, 8);
}

export function GradientPicker({ label, siteColours, onApply, onRemove, text = false }: { label: string; siteColours: string[]; onApply: (css: string) => void; onRemove: () => void; text?: boolean }) {
  const ready = useMemo(() => presets(siteColours), [siteColours]);
  const [g, setG] = useState<Grad>(ready[0] ?? { kind: "linear", angle: 135, stops: ["#ff7a59", "#5b6cff"] });
  const css = gradCss(g);
  const setStop = (i: number, c: string) => setG((x) => ({ ...x, stops: x.stops.map((s, k) => (k === i ? c : s)) }));
  return (<div className="gp" role="group" aria-label={label}>
    <style>{`.gp{display:grid;gap:8px}.gp-prev{height:46px;border-radius:10px;border:1px solid var(--line);display:grid;place-items:center;font:800 22px system-ui,sans-serif}
.gp-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.gp-sw{width:30px;height:30px;border-radius:8px;border:1px solid var(--line);cursor:pointer;padding:0}.gp-sw:hover,.gp-sw:focus-visible{outline:2px solid var(--orange);outline-offset:1px}
.gp-dir{width:30px;height:30px;border-radius:8px;border:1px solid var(--line);background:var(--card);cursor:pointer;font-size:15px;line-height:1;color:var(--ink)}.gp-dir[aria-pressed=true]{background:var(--dark);color:#fff;border-color:var(--dark)}
.gp-seg{display:inline-flex;border:1px solid var(--line);border-radius:9px;overflow:hidden}.gp-seg button{border:0;background:var(--card);padding:5px 10px;font:600 12px system-ui,sans-serif;cursor:pointer;color:var(--ink)}.gp-seg button[aria-pressed=true]{background:var(--dark);color:#fff}
.gp input[type=color]{width:38px;height:30px;padding:2px;border-radius:8px}`}</style>
    <div className="gp-prev" style={text ? { background: css, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" } : { background: css }} aria-hidden="true">{text ? "Aa Gradient" : ""}</div>
    <div className="gp-row" aria-label="Ready-made gradients">{ready.map((p, i) => <button key={i} type="button" className="gp-sw" style={{ background: gradCss(p) }} title="Use this gradient" aria-label={`Ready-made gradient ${i + 1}${p.own ? " (from your site's colours)" : ""}`} onClick={() => setG(p)} />)}</div>
    <div className="gp-row"><span className="gp-seg" role="group" aria-label="Gradient type"><button type="button" aria-pressed={g.kind === "linear"} onClick={() => setG((x) => ({ ...x, kind: "linear" }))}>Straight</button><button type="button" aria-pressed={g.kind === "radial"} onClick={() => setG((x) => ({ ...x, kind: "radial" }))}>Round</button></span></div>
    {g.kind === "linear" && <div className="gp-row" role="group" aria-label="Direction">{DIRS.map(([a, arrow, name]) => <button key={a} type="button" className="gp-dir" aria-pressed={g.angle === a} title={name} aria-label={name} onClick={() => setG((x) => ({ ...x, angle: a }))}>{arrow}</button>)}</div>}
    <div className="gp-row" aria-label="Colours">{g.stops.map((s, i) => <input key={i} type="color" aria-label={`Colour ${i + 1}`} value={hex6(s)} onChange={(e) => setStop(i, e.target.value)} />)}
      {g.stops.length < 3 ? <button type="button" className="btn sm" onClick={() => setG((x) => ({ ...x, stops: [...x.stops, x.stops[x.stops.length - 1]] }))}>+ Colour</button>
        : <button type="button" className="btn sm" onClick={() => setG((x) => ({ ...x, stops: x.stops.slice(0, 2) }))}>− Colour</button>}</div>
    <div className="gp-row"><button type="button" className="btn dark sm" onClick={() => onApply(css)}>Use this gradient</button><button type="button" className="btn sm" onClick={onRemove}>Remove gradient</button></div>
  </div>);
}

const SHAPE_LIST: [string, string, React.CSSProperties][] = [
  ["none", "Original", { borderRadius: 2 }], ["rounded", "Rounded", { borderRadius: 7 }], ["circle", "Circle", { borderRadius: "50%" }], ["pill", "Pill", { borderRadius: 999, height: 18, alignSelf: "center" }],
  ["arch", "Arch", { borderRadius: "999px 999px 0 0", height: 30 }], ["blob", "Blob", { borderRadius: "42% 58% 63% 37% / 41% 44% 56% 59%" }],
  ["hexagon", "Hexagon", { clipPath: "polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)" }], ["diamond", "Diamond", { clipPath: "polygon(50% 0,100% 50%,50% 100%,0 50%)" }],
  ["slant", "Slanted edge", { clipPath: "polygon(0 0,100% 0,100% 80%,0 100%)" }],
];
export function ShapePicker({ onPick }: { onPick: (shape: string) => void }) {
  return (<div role="group" aria-label="Shape" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(58px, 1fr))", gap: 6, minWidth: 0 }}>
    {SHAPE_LIST.map(([id, name, look]) => <button key={id} type="button" title={name} aria-label={name} onClick={() => onPick(id)}
      style={{ display: "grid", justifyItems: "center", alignContent: "start", gap: 3, padding: "6px 2px", minWidth: 0, textAlign: "center", lineHeight: 1.2, overflowWrap: "anywhere", border: "1px solid var(--line)", borderRadius: 10, background: "var(--card)", cursor: "pointer", color: "var(--ink)", font: "600 10.5px system-ui,sans-serif" }}>
      <span aria-hidden="true" style={{ width: 26, height: 26, display: "flex" }}><span style={{ width: 26, height: 26, background: "linear-gradient(135deg,var(--orange),#f6b48f)", ...look }} /></span>{name}</button>)}
  </div>);
}

/* FormStylePicker: ready-made looks for a whole form (every field and its button), each shown as a small drawing of a field and a button,
   plus the button colour. The server writes the rules (lib/formstyle.ts); "Website's own" takes the look away again. */
const FORM_LOOKS: [string, string, { field: React.CSSProperties; button: React.CSSProperties; box?: React.CSSProperties }][] = [
  ["site", "Website's own", { field: { border: "1px dashed #a1a1aa", borderRadius: 4 }, button: { background: "#a1a1aa", borderRadius: 4 } }],
  ["classic", "Classic", { field: { border: "1px solid #cbd5e1", borderRadius: 3, background: "#fff" }, button: { borderRadius: 3 } }],
  ["rounded", "Rounded", { field: { border: "1px solid #e2e8f0", borderRadius: 7, background: "#f8fafc" }, button: { borderRadius: 7 } }],
  ["pill", "Pill", { field: { border: "1px solid #d4d4d8", borderRadius: 99, background: "#fff" }, button: { borderRadius: 99 } }],
  ["underline", "Underline", { field: { borderBottom: "2px solid #cbd5e1" }, button: { background: "transparent", border: "2px solid var(--fs)", borderRadius: 2 } }],
  ["filled", "Filled", { field: { background: "#e5e9f0", borderRadius: 5 }, button: { borderRadius: 5 } }],
  ["card", "Card", { field: { border: "1px solid #e2e8f0", borderRadius: 5, background: "#fff" }, button: { borderRadius: 5, width: "100%" }, box: { background: "#fff", boxShadow: "0 4px 14px rgba(15,23,42,.16)", borderRadius: 8 } }],
  ["dark", "Dark", { field: { border: "1px solid #374151", borderRadius: 5, background: "#1f2937" }, button: { borderRadius: 5 }, box: { background: "#111827", borderRadius: 8 } }],
  ["minimal", "Minimal", { field: { border: "1px solid #d4d4d8", borderRadius: 2 }, button: { background: "transparent", border: "1px solid #3f3f46", borderRadius: 2 } }],
];
export function FormStylePicker({ onPick }: { onPick: (look: string, accent: string) => void }) {
  const [accent, setAccent] = useState("#2563eb"); const [picked, setPicked] = useState("");
  const pick = (look: string) => { setPicked(look); onPick(look, look === "site" ? "" : accent); };
  return (<div style={{ display: "grid", gap: 8, minWidth: 0 }}>
    <div role="group" aria-label="Form style" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(76px, 1fr))", gap: 6 }}>
      {FORM_LOOKS.map(([id, name, look]) => <button key={id} type="button" aria-pressed={picked === id} title={name} onClick={() => pick(id)}
        style={{ display: "grid", gap: 4, padding: 6, minWidth: 0, border: `1px solid ${picked === id ? "var(--orange)" : "var(--line)"}`, borderRadius: 10, background: "var(--card)", cursor: "pointer", color: "var(--ink)", font: "600 10.5px system-ui,sans-serif", lineHeight: 1.2 }}>
        <span aria-hidden="true" style={{ ["--fs" as string]: accent, display: "grid", gap: 4, padding: 6, ...look.box } as React.CSSProperties}>
          <span style={{ height: 10, ...look.field }} /><span style={{ height: 10, ...look.field }} />
          <span style={{ height: 10, width: "60%", background: "var(--fs)", ...look.button } as React.CSSProperties} /></span>{name}</button>)}
    </div>
    <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>Button colour <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} onBlur={() => { if (picked && picked !== "site") onPick(picked, accent); }} aria-label="Form button colour" style={{ width: 40, height: 28, padding: 0, border: 0, background: "none" }} /></label>
  </div>);
}

/** Add field: the kind of field, its label, whether it must be filled in, its choices (drop-down, choice buttons, tick boxes), and
    optionally a second field beside it in the same row. The new fields copy the form's own look. */
const FIELD_KINDS: [string, string][] = [["text", "Short text"], ["textarea", "Long text"], ["email", "Email"], ["tel", "Phone"], ["number", "Number"], ["date", "Date"], ["time", "Time"],
  ["select", "Drop-down list"], ["radio", "Choice buttons (pick one)"], ["checkboxes", "Tick boxes (pick any)"], ["checkbox", "One tick box (yes / no)"]];
const ROW_KINDS = new Set(["text", "email", "tel", "number", "date", "time", "select"]);
const MANY_KINDS = new Set(["select", "radio", "checkboxes"]);
export type NewFieldSpec = { type: string; label: string; required: boolean; placeholder: string; options: string[]; second?: NewFieldSpec | null };
type Draft = { type: string; label: string; required: boolean; placeholder: string; options: string };
const EMPTY: Draft = { type: "text", label: "", required: false, placeholder: "", options: "" };
const choicesOf = (d: Draft) => d.options.split("\n").map((o) => o.trim()).filter(Boolean);
const okDraft = (d: Draft) => !!d.label.trim() && (!MANY_KINDS.has(d.type) || choicesOf(d).length >= 2);
const specOf = (d: Draft): NewFieldSpec => ({ type: d.type, label: d.label.trim(), required: d.required, placeholder: MANY_KINDS.has(d.type) || d.type === "checkbox" ? "" : d.placeholder.trim(), options: MANY_KINDS.has(d.type) ? choicesOf(d) : [] });

function FieldInputs({ d, set, kinds, title, onEnter }: { d: Draft; set: (d: Draft) => void; kinds: [string, string][]; title?: string; onEnter: () => void }) {
  const box: React.CSSProperties = { width: "100%", minWidth: 0, padding: "7px 9px", border: "1px solid var(--line)", borderRadius: 8, background: "var(--card)", color: "var(--ink)", font: "inherit", fontSize: 13 };
  return (<div style={{ display: "grid", gap: 8, minWidth: 0 }}>
    {title && <b style={{ fontSize: 12 }}>{title}</b>}
    <label style={{ display: "grid", gap: 4 }}>Kind of field
      <select value={d.type} onChange={(e) => set({ ...d, type: e.target.value })} style={box}>{kinds.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
    <label style={{ display: "grid", gap: 4 }}>{MANY_KINDS.has(d.type) ? "Question" : "Label"}
      <input value={d.label} onChange={(e) => set({ ...d, label: e.target.value })} maxLength={80} style={box}
        placeholder={d.type === "checkbox" ? "e.g. Send me offers" : d.type === "radio" ? "e.g. Visit type" : d.type === "checkboxes" ? "e.g. Best days to call" : "e.g. Date of birth"}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onEnter(); } }} /></label>
    {!MANY_KINDS.has(d.type) && d.type !== "checkbox" && <label style={{ display: "grid", gap: 4 }}>Hint inside the field (optional)
      <input value={d.placeholder} onChange={(e) => set({ ...d, placeholder: e.target.value })} maxLength={120} placeholder="e.g. DD/MM/YYYY" style={box} /></label>}
    {MANY_KINDS.has(d.type) && <label style={{ display: "grid", gap: 4 }}>Choices, one per line
      <textarea value={d.options} onChange={(e) => set({ ...d, options: e.target.value })} rows={4} placeholder={d.type === "checkboxes" ? "Monday\nTuesday\nWednesday" : "First visit\nFollow-up"} style={{ ...box, resize: "vertical" }} /></label>}
    {d.type !== "checkboxes" && <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={d.required} onChange={(e) => set({ ...d, required: e.target.checked })} /> Visitors must {d.type === "radio" ? "pick one" : d.type === "checkbox" ? "tick it" : "fill this in"}</label>}
  </div>);
}

export function AddFieldForm({ onAdd, busy }: { onAdd: (f: NewFieldSpec) => Promise<boolean>; busy?: boolean }) {
  const [a, setA] = useState<Draft>(EMPTY); const [b, setB] = useState<Draft>(EMPTY); const [two, setTwo] = useState(false);
  const canRow = ROW_KINDS.has(a.type);
  const pairing = two && canRow;
  const ready = okDraft(a) && (!pairing || okDraft(b));
  const add = async () => { if (!ready || busy) return; if (await onAdd({ ...specOf(a), second: pairing ? specOf(b) : null })) { setA(EMPTY); setB(EMPTY); setTwo(false); } };
  const rowKinds = FIELD_KINDS.filter(([k]) => ROW_KINDS.has(k));
  return (<div style={{ display: "grid", gap: 10, minWidth: 0, fontSize: 13 }}>
    <FieldInputs d={a} set={setA} kinds={pairing ? rowKinds : FIELD_KINDS} title={pairing ? "Left field" : undefined} onEnter={() => void add()} />
    <label style={{ display: "flex", gap: 8, alignItems: "center", opacity: canRow ? 1 : 0.55 }} title={canRow ? "" : "Long text, choice buttons and tick boxes take the whole width"}>
      <input type="checkbox" checked={pairing} disabled={!canRow} onChange={(e) => setTwo(e.target.checked)} /> Two fields side by side in one row</label>
    {pairing && <div style={{ borderTop: "1px dashed var(--line)", paddingTop: 10 }}><FieldInputs d={b} set={setB} kinds={rowKinds} title="Right field" onEnter={() => void add()} /></div>}
    <button type="button" className="btn sm orange" disabled={!ready || busy} onClick={() => void add()} style={{ justifyContent: "center" }}>{pairing ? "Add both fields" : "Add field"}</button>
    <span className="mut" style={{ fontSize: 12 }}>It goes after the form&apos;s last field and takes the form&apos;s look, its choice buttons and its rows. Each field arrives as its own line in Enquiries; ticked boxes arrive together on one line.</span>
  </div>);
}

/** Field layout: how a form's fields sit (label above, label beside, two columns, compact), each shown as a tiny drawing. One click applies it. */
const LAYOUTS: [string, string, string][] = [["site", "Website’s own", "As the website made it"], ["stacked", "One per line", "Each label above its box"],
  ["inline", "Label beside box", "Label and box on one line"], ["columns", "Two columns", "Short fields side by side"], ["compact", "Compact", "Smaller, closer together"]];
function LayoutDrawing({ id }: { id: string }) {
  const bar = (w: string, h = 4, o = 0.35): React.CSSProperties => ({ display: "block", width: w, height: h, borderRadius: 2, background: `rgba(100,116,139,${o})` });
  const field = (h = 9): React.CSSProperties => ({ display: "block", height: h, borderRadius: 3, border: "1px solid rgba(100,116,139,.55)", background: "var(--card)" });
  const wrap: React.CSSProperties = { display: "grid", gap: 4, padding: 6, height: 52, alignContent: "center", borderRadius: 6, background: "var(--panel, #f4f4f5)" };
  if (id === "inline") return <span aria-hidden="true" style={wrap}>{[0, 1].map((i) => <span key={i} style={{ display: "grid", gridTemplateColumns: "30% 1fr", gap: 4, alignItems: "center" }}><span style={bar("100%")} /><span style={field()} /></span>)}</span>;
  if (id === "columns") return <span aria-hidden="true" style={wrap}><span style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>{[0, 1, 2, 3].map((i) => <span key={i} style={{ display: "grid", gap: 2 }}><span style={bar("60%", 3)} /><span style={field(7)} /></span>)}</span></span>;
  if (id === "compact") return <span aria-hidden="true" style={{ ...wrap, gap: 2 }}>{[0, 1, 2].map((i) => <span key={i} style={{ display: "grid", gap: 1 }}><span style={bar("40%", 3)} /><span style={field(6)} /></span>)}</span>;
  if (id === "stacked") return <span aria-hidden="true" style={wrap}>{[0, 1].map((i) => <span key={i} style={{ display: "grid", gap: 2 }}><span style={bar("45%")} /><span style={field()} /></span>)}</span>;
  return <span aria-hidden="true" style={{ ...wrap, placeItems: "center", fontSize: 18, color: "var(--muted)" }}>⟲</span>;
}
export function FieldLayoutPicker({ onPick }: { onPick: (layout: string) => void }) {
  const [picked, setPicked] = useState("");
  return (<div role="group" aria-label="Field layout" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))", gap: 6, minWidth: 0 }}>
    {LAYOUTS.map(([id, name, hint]) => <button key={id} type="button" aria-pressed={picked === id} title={hint} onClick={() => { setPicked(id); onPick(id); }}
      style={{ display: "grid", gap: 4, padding: 6, minWidth: 0, border: `1px solid ${picked === id ? "var(--orange)" : "var(--line)"}`, borderRadius: 10, background: "var(--card)", cursor: "pointer", color: "var(--ink)", font: "600 10.5px system-ui,sans-serif", lineHeight: 1.2, textAlign: "center" }}>
      <LayoutDrawing id={id} />{name}</button>)}
  </div>);
}

/** Choice style: how choice buttons and tick-box lists look (dots, chips, cards, buttons), each shown as a tiny drawing, plus the colour of the chosen ones. */
const CHOICE_LOOKS: [string, string, string][] = [["site", "Website’s own", "As the website made them"], ["plain", "Dots & ticks", "Neat dots and ticks, one per line"],
  ["chips", "Chips", "Round chips; the chosen one fills with colour"], ["cards", "Cards", "A box for each choice"], ["buttons", "Buttons", "A row of buttons, like a switch"]];
function ChoiceDrawing({ id, accent }: { id: string; accent: string }) {
  const wrap: React.CSSProperties = { display: "grid", gap: 4, padding: 6, height: 52, alignContent: "center", borderRadius: 6, background: "var(--panel, #f4f4f5)" };
  const edge = "1px solid rgba(100,116,139,.55)";
  const words = (w: string, on = false): React.CSSProperties => ({ display: "block", width: w, height: 3, borderRadius: 2, background: on ? "#fff" : "rgba(100,116,139,.45)" });
  const dot = (on: boolean): React.CSSProperties => ({ width: 8, height: 8, borderRadius: 99, flex: "none", border: on ? `3px solid ${accent}` : edge, boxSizing: "border-box", background: "var(--card)" });
  if (id === "plain") return <span aria-hidden="true" style={wrap}>{[true, false, false].map((on, i) => <span key={i} style={{ display: "flex", gap: 4, alignItems: "center" }}><span style={dot(on)} /><span style={words("55%")} /></span>)}</span>;
  if (id === "chips") return <span aria-hidden="true" style={{ ...wrap, display: "flex", flexWrap: "wrap", gap: 3 }}>{[true, false, false].map((on, i) => <span key={i} style={{ display: "inline-flex", alignItems: "center", padding: "4px 7px", borderRadius: 99, border: on ? `1px solid ${accent}` : edge, background: on ? accent : "var(--card)" }}><span style={words("14px", on)} /></span>)}</span>;
  if (id === "cards") return <span aria-hidden="true" style={{ ...wrap, gridTemplateColumns: "1fr 1fr" }}>{[true, false].map((on, i) => <span key={i} style={{ display: "flex", gap: 3, alignItems: "center", padding: "8px 4px", borderRadius: 5, border: on ? `1px solid ${accent}` : edge, background: "var(--card)", boxShadow: on ? `0 0 0 1px ${accent}` : undefined }}><span style={dot(on)} /><span style={words("60%")} /></span>)}</span>;
  if (id === "buttons") return <span aria-hidden="true" style={{ ...wrap, gridTemplateColumns: "1fr 1fr 1fr", gap: 2 }}>{[true, false, false].map((on, i) => <span key={i} style={{ display: "grid", placeItems: "center", padding: "6px 0", borderRadius: 4, border: on ? `1px solid ${accent}` : edge, background: on ? accent : "var(--card)" }}><span style={words("60%", on)} /></span>)}</span>;
  return <span aria-hidden="true" style={{ ...wrap, placeItems: "center", fontSize: 18, color: "var(--muted)" }}>⟲</span>;
}
export function ChoiceStylePicker({ onPick }: { onPick: (style: string, accent: string) => void }) {
  const [accent, setAccent] = useState("#2563eb"); const [picked, setPicked] = useState("");
  return (<div style={{ display: "grid", gap: 8, minWidth: 0 }}>
    <div role="group" aria-label="Choice style" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))", gap: 6, minWidth: 0 }}>
      {CHOICE_LOOKS.map(([id, name, hint]) => <button key={id} type="button" aria-pressed={picked === id} title={hint} onClick={() => { setPicked(id); onPick(id, id === "site" ? "" : accent); }}
        style={{ display: "grid", gap: 4, padding: 6, minWidth: 0, border: `1px solid ${picked === id ? "var(--orange)" : "var(--line)"}`, borderRadius: 10, background: "var(--card)", cursor: "pointer", color: "var(--ink)", font: "600 10.5px system-ui,sans-serif", lineHeight: 1.2, textAlign: "center" }}>
        <ChoiceDrawing id={id} accent={accent} />{name}</button>)}
    </div>
    <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>Chosen colour <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} onBlur={() => { if (picked && picked !== "site") onPick(picked, accent); }} aria-label="Colour of the chosen choice" style={{ width: 40, height: 28, padding: 0, border: 0, background: "none" }} /></label>
    <span className="mut" style={{ fontSize: 12 }}>For choice buttons and lists of tick boxes. A single &ldquo;I agree&rdquo; tick box keeps its own look. The colour is shared with the form&apos;s button colour.</span>
  </div>);
}
