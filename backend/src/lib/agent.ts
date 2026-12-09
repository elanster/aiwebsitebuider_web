import { anthropicModel, askAI, callerOf, chain, geminiModel, GEMINI_THINK_ROOM, logCall, type AIImage, type AIMessage, type AITier } from "./ai";

/* Claude's prompt cache for a tool-using agent: every step sends the whole conversation again, and before only the system prompt was cached,
   so a long build paid full price for its growing history on every step. The newest message is now marked as a cache point on each step
   (older marks removed: at most 4 are allowed), so the next step reads everything before it from the cache (about a tenth of the price). */
function markCache(messages: Json[]) {
  for (const m of messages) if (Array.isArray(m.content)) for (const b of m.content as Json[]) delete b.cache_control;
  const last = messages[messages.length - 1]; if (!last) return;
  if (typeof last.content === "string") last.content = [{ type: "text", text: last.content }];
  const blocks = last.content as Json[]; const tail = blocks[blocks.length - 1];
  if (tail && tail.type !== "thinking" && tail.type !== "redacted_thinking") tail.cache_control = { type: "ephemeral" };
}

/* A small tool-using agent loop. The model is given tools, asks for one or more, sees what each returned (text and pictures), and keeps going until it answers
   without asking for a tool or the step limit is reached. This is what lets the CMS work the way a person does: build, look at the result, find what is wrong,
   fix it, look again. Anthropic and Gemini are supported (both have native tool calls); a free OpenAI-style model is skipped because tool support varies. */

export type ToolResult = { text: string; images?: AIImage[] };
export type Tool = { name: string; description: string; parameters: { type: "object"; properties: Record<string, unknown>; required?: string[] }; run: (args: Record<string, unknown>) => Promise<ToolResult> };
/** `tier: "strong"` uses ANTHROPIC_STRONG_MODEL (e.g. claude-opus-5-5); `think` turns on Claude's adaptive thinking (off with AI_THINKING=0); `requestTimeoutMs` is the limit for ONE model call
    (a call that writes a whole page needs minutes). */
export type AgentOptions = { system: string; task: string; images?: AIImage[]; tools: Tool[]; maxSteps?: number; maxTokens?: number; deadlineMs?: number; onStep?: (s: string) => void; tier?: AITier; think?: boolean; requestTimeoutMs?: number;
  /** asked when the model wants to stop: a message sends it back to work (at most maxNudges times), null lets it finish. Used to stop a build that skipped checking sections. */
  beforeFinish?: (finalText?: string) => Promise<string | null>; maxNudges?: number;
  /** aborted when the person presses Stop: the agent stops at the next step with stopped "error" and "Stopped by you." */
  signal?: AbortSignal };
export type AgentResult = { text: string; steps: number; calls: { name: string; args: Record<string, unknown> }[]; stopped: "done" | "steps" | "time" | "error"; error?: string;
  /** what the model requests added up (tokens as the provider reported them; the free queue mode reports no tokens, only the request count) */
  usage?: AgentUsage };
export type AgentUsage = { input: number; output: number; cached: number; calls: number };

/** Adds one model reply to the running total. The providers name the fields differently, so each loop passes the numbers it found; missing or odd values count as 0. */
export function addUsage(u: AgentUsage, r: { input?: unknown; output?: unknown; cached?: unknown } = {}): void {
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
  u.calls += 1; u.input += n(r.input); u.output += n(r.output); u.cached += n(r.cached);
}

export const agentProvider = (): "anthropic" | "gemini" | "compat" | "queue" | null => {
  const c = chain();
  if (c.includes("queue")) return "queue";   // test mode: a person (or Claude Code) answers each step from the files in .ai-queue
  // an OpenAI-style provider joins only when it is the one the person chose (AI_PROVIDER=compat) or the only one: tool support varies between free models
  const chosen = process.env.AI_PROVIDER?.toLowerCase() === "compat" || process.env.AGENT_PROVIDER === "compat";
  if (chosen && c.includes("compat")) return "compat";
  return c.find((p): p is "anthropic" | "gemini" => p === "anthropic" || p === "gemini") ?? (c.includes("compat") ? "compat" : null);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post(url: string, headers: Record<string, string>, body: unknown, service: string, timeoutMs = 180_000): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try { res = await fetch(url, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(timeoutMs), headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body) }); }
    catch { throw new Error("Could not reach the AI service (or it took too long)."); }
    if (res.ok) return res.json();
    if ((res.status === 429 || res.status === 503 || res.status === 529) && attempt < 3) { await sleep(5000 * (attempt + 1)); continue; }
    const t = await res.text().catch(() => "");
    if (res.status === 429) throw new Error(`${service} is out of quota or busy right now.`);
    throw new Error(`${service} answered ${res.status}${t ? `: ${t.slice(0, 160)}` : ""}`);
  }
}

type Json = Record<string, unknown>;

/** Only the newest tool result keeps its pictures; older ones would only grow the cost of every later step. */
function dropOldImagesAnthropic(messages: Json[]) {
  let seenLatest = false;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]; if (m.role !== "user" || !Array.isArray(m.content)) continue;
    const blocks = m.content as Json[]; if (!blocks.some((b) => b.type === "tool_result")) continue;
    if (!seenLatest) { seenLatest = true; continue; }
    for (const b of blocks) if (b.type === "tool_result" && Array.isArray(b.content)) b.content = (b.content as Json[]).map((c) => (c.type === "image" ? { type: "text", text: "(an earlier picture was removed)" } : c));
  }
}
/* KEEPING THE HISTORY SHORT. Every step sends the whole conversation again, and a build's history is mostly page HTML the agent already
   saved to files (each write_file call keeps the whole page in the history) and long tool reports it has acted on. A 4-page build re-sent
   ~40k tokens of that on every one of 50+ steps. Once the history passes AGENT_COMPACT_CHARS (default 100,000 characters, about 25k tokens),
   everything before the newest step is shortened ONCE: saved file contents become a one-line note (read_file gives the file back) and long
   tool reports keep their first lines. Then nothing changes until the history grows past the limit again, so the prompt cache stays valid
   between these moments (shortening on every step would rewrite the cache every step). The task message and the newest step are never touched;
   the newest assistant message keeps its thinking blocks unchanged, as the API requires. */
const textSize = (messages: Json[]) => {
  let n = 0;
  const walk = (v: unknown): void => { if (typeof v === "string") n += v.length; else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (k !== "data" && k !== "signature") walk(x); };
  walk(messages); return n;
};
export function compactHistory(messages: Json[], limit = Number(process.env.AGENT_COMPACT_CHARS) || 100_000): boolean {
  if (messages.length < 4 || textSize(messages.slice(1)) < limit) return false;   // the task message is never shortened, so it does not count
  let changed = false;
  for (let i = 1; i < messages.length - 2; i++) {
    const m = messages[i]; if (!Array.isArray(m.content)) continue;
    for (const b of m.content as Json[]) {
      if (b.type === "tool_use" && b.input && typeof b.input === "object") {
        const input = b.input as Json;
        for (const [k, v] of Object.entries(input)) if (typeof v === "string" && v.length > 600) { input[k] = `(${v.length} characters, saved; use read_file to see the file as it is now)`; changed = true; }
      }
      if (b.type === "tool_result" && Array.isArray(b.content)) for (const c of b.content as Json[]) {
        if (c.type === "text" && typeof c.text === "string" && c.text.length > 1500) { c.text = `${c.text.slice(0, 1000)}\n…(an older result, shortened; run the tool again for all of it)`; changed = true; }
      }
    }
  }
  return changed;
}

function dropOldImagesGemini(contents: Json[]) {
  let seenLatest = false;
  for (let i = contents.length - 1; i >= 0; i--) {
    const m = contents[i]; if (m.role !== "user" || !Array.isArray(m.parts)) continue;
    const parts = m.parts as Json[]; if (!parts.some((p) => p.functionResponse)) continue;
    if (!seenLatest) { seenLatest = true; continue; }
    m.parts = parts.map((p) => (p.inlineData ? { text: "(an earlier picture was removed)" } : p));
  }
}

/* Queue test mode (AI_PROVIDER=queue): the same loop, but each step is one queue request that a person or Claude Code answers. The tools are described in the system
   prompt; an answer asks for tools with one JSON line {"calls":[{"name":"…","args":{…}}]} and may write whole files as "=== FILE: path ===" blocks (each becomes a
   write_file call, so no HTML has to be escaped inside JSON). An answer with no call and no file ends the run; its text is the summary. */
export const QUEUE_PROTOCOL = (tools: Tool[]) => `HOW TO USE THE TOOLS IN THIS TEST MODE
Answer each step with any of:
1) one line of JSON asking for tools: {"calls":[{"name":"<tool>","args":{...}}]}
2) whole files, each as:
=== FILE: <path> ===
<the complete file>
(each block is a write_file call; files are written first, then the JSON calls run, so you can write and then look in one answer)
An answer with neither ends the work; then write your final summary as plain text.
TOOLS:
${tools.map((t) => `- ${t.name}: ${t.description} Arguments: ${JSON.stringify(t.parameters.properties)}`).join("\n")}`;

/** Reads one queue answer into tool calls (JSON line and FILE blocks). Exported for tests. */
export function parseQueueAnswer(text: string): { calls: { name: string; args: Record<string, unknown> }[]; rest: string } {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  let rest = text;
  // A call line may come before or after the files: a line that is only {"calls":...} after a file belongs to the answer, not to the file.
  // An "=== END FILE ===" line (the format every other step uses) closes a file and is never written into it.
  const isCall = (l: string) => { const t = l.trim(); return t.startsWith("{") && t.includes('"calls"') && t.endsWith("}"); };
  const parts = text.split(/^=== FILE: (.+?) ===[ \t]*\r?\n/m);
  if (parts.length > 1) {
    rest = parts[0];
    for (let i = 1; i < parts.length; i += 2) {
      const body = (parts[i + 1] ?? "").split(/\r?\n/); const tail: string[] = [];
      while (body.length && (isCall(body[body.length - 1]) || !body[body.length - 1].trim() || /^=== END FILE ===\s*$/.test(body[body.length - 1]))) { const l = body.pop()!; if (isCall(l)) tail.unshift(l); }
      calls.push({ name: "write_file", args: { path: parts[i].trim(), content: body.join("\n") } });
      if (tail.length) rest += "\n" + tail.join("\n");
    }
  }
  const lines = rest.split(/\r?\n/); const keep: string[] = []; const asked: typeof calls = [];
  for (const l of lines) {
    const t = l.trim().replace(/^```(json)?|```$/g, "").trim();
    if (t.startsWith("{") && t.includes('"calls"')) { try { const j = JSON.parse(t) as { calls?: { name?: unknown; args?: unknown }[] }; for (const c of j.calls ?? []) if (typeof c.name === "string") asked.push({ name: c.name, args: (c.args && typeof c.args === "object" ? c.args : {}) as Record<string, unknown> }); continue; } catch { /* not a call line */ } }
    keep.push(l);
  }
  // the files are written first, then the tool calls run in the order they were asked (so a look after a write sees the new file)
  return { calls: [...calls, ...asked], rest: keep.join("\n").trim() };
}

async function runQueueAgent(o: AgentOptions, maxSteps: number, maxTokens: number, until: number, run: (name: string, args: Record<string, unknown>) => Promise<ToolResult>, stop: (s: AgentResult["stopped"], text: string, steps: number, error?: string) => AgentResult, notYet: () => Promise<string | null>, tally: () => void): Promise<AgentResult> {
  const system = `${o.system}\n\n${QUEUE_PROTOCOL(o.tools)}`;
  const messages: AIMessage[] = [{ role: "user", content: o.task, images: o.images }];
  for (let step = 1; step <= maxSteps; step++) {
    if (o.signal?.aborted) return stop("error", "", step - 1, "Stopped by you."); if (Date.now() > until) return stop("time", "", step - 1);
    let text: string; tally();
    try { text = (await askAI({ system, messages, maxTokens, tier: o.tier, think: o.think, timeoutMs: o.requestTimeoutMs })).text; }
    catch (e) { return stop("error", "", step - 1, (e as Error).message); }
    const { calls, rest } = parseQueueAnswer(text);
    if (!calls.length) { const more = await notYet(); if (more) { messages.push({ role: "assistant", content: rest || "(finished)" }); messages.push({ role: "user", content: more }); continue; } return stop("done", rest, step); }
    // the transcript keeps the answer short: file bodies are already in the site, so only their names stay
    messages.push({ role: "assistant", content: `${rest}\n${calls.map((c) => c.name === "write_file" ? `(wrote ${String(c.args.path)})` : JSON.stringify({ calls: [c] })).join("\n")}`.trim() });
    const out: string[] = []; const pics: AIImage[] = [];
    for (const c of calls) { o.onStep?.(`Agent step ${step}: ${c.name}`); const r = await run(c.name, c.args); out.push(`[${c.name}] ${r.text || "(done)"}`); pics.push(...(r.images ?? [])); }
    for (const m of messages) if (m.role === "user" && m.images?.length && m !== messages[0]) m.images = undefined;   // only the newest pictures are kept
    messages.push({ role: "user", content: out.join("\n\n"), images: pics.length ? pics.slice(0, 6) : undefined });
  }
  return stop("steps", "", maxSteps);
}

export async function runAgent(o: AgentOptions): Promise<AgentResult> {
  const prov = agentProvider();
  if (!prov) throw new Error("The agent needs ANTHROPIC_API_KEY or GEMINI_API_KEY (a free OpenAI-style key cannot be used for tool calls).");
  const maxSteps = o.maxSteps ?? 14, maxTokens = o.maxTokens ?? 16000, until = Date.now() + (o.deadlineMs ?? 8 * 60_000);
  const byName = new Map(o.tools.map((t) => [t.name, t])); const calls: AgentResult["calls"] = [];
  const run = async (name: string, args: Record<string, unknown>): Promise<ToolResult> => {
    calls.push({ name, args }); const t = byName.get(name);
    if (!t) return { text: `There is no tool called ${name}. Tools: ${[...byName.keys()].join(", ")}.` };
    // one tool may not freeze the whole build: after its time limit the agent is told, and works on
    const limit = Number(process.env.AGENT_TOOL_TIMEOUT_SEC) || 240; let timer: ReturnType<typeof setTimeout> | undefined;
    try { return await Promise.race([t.run(args ?? {}), new Promise<ToolResult>((r) => { timer = setTimeout(() => r({ text: `The tool ${name} took longer than ${limit} seconds and was stopped. Try it again once; if it fails again, work without it.` }), limit * 1000); })]); }
    catch (e) { return { text: `The tool failed: ${e instanceof Error ? e.message : "error"}` }; }
    finally { if (timer) clearTimeout(timer); }
  };
  const usage: AgentUsage = { input: 0, output: 0, cached: 0, calls: 0 };
  const caller = callerOf();   // which build step runs this agent, for the AI call log
  const stop = (stopped: AgentResult["stopped"], text: string, steps: number, error?: string): AgentResult => ({ text, steps, calls, stopped, error, usage });

  let nudges = 0; let cutoffs = 0;
  const notYet = async (finalText?: string): Promise<string | null> => { if (!o.beforeFinish || nudges >= (o.maxNudges ?? 3)) return null; const m = await o.beforeFinish(finalText).catch(() => null); if (m) nudges++; return m || null; };
  if (prov === "queue") return runQueueAgent(o, maxSteps, maxTokens, until, run, stop, notYet, () => addUsage(usage));

  if (prov === "anthropic") {
    const key = process.env.ANTHROPIC_API_KEY!; const model = anthropicModel(o.tier ?? "main");
    const think = !!o.think && process.env.AI_THINKING !== "0";
    const messages: Json[] = [{ role: "user", content: [...(o.images ?? []).map((i) => ({ type: "image", source: { type: "base64", media_type: i.type, data: i.b64 } })), { type: "text", text: o.task }] }];
    const tools = o.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters }));
    for (let step = 1; step <= maxSteps; step++) {
      if (o.signal?.aborted) return stop("error", "", step - 1, "Stopped by you."); if (Date.now() > until) return stop("time", "", step - 1);
      let j: { content?: Json[]; stop_reason?: string; usage?: { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number } };
      markCache(messages); const t0 = Date.now();
      // with thinking on, the assistant's content (thinking blocks included) is sent back unchanged below, as the API requires
      try { j = (await post("https://api.anthropic.com/v1/messages", { "x-api-key": key, "anthropic-version": "2023-06-01" }, { model, max_tokens: maxTokens, ...(think ? { thinking: { type: "adaptive" } } : {}), system: [{ type: "text", text: o.system, cache_control: { type: "ephemeral" } }], tools, messages }, "Anthropic", o.requestTimeoutMs)) as typeof j; }
      catch (e) { void logCall({ provider: "anthropic", model, caller, stage: `agent step ${step}`, ms: Date.now() - t0, ok: false, error: String((e as Error).message).slice(0, 300) }); return stop("error", "", step - 1, (e as Error).message); }
      // Anthropic reports cache reads (and cache writes) separately from input_tokens, so the full input is all three
      const cw = j.usage?.cache_creation_input_tokens ?? 0;
      addUsage(usage, { input: (j.usage?.input_tokens ?? 0) + (j.usage?.cache_read_input_tokens ?? 0) + cw, output: j.usage?.output_tokens, cached: j.usage?.cache_read_input_tokens });
      void logCall({ provider: "anthropic", model, caller, stage: `agent step ${step}`, think, maxTokens, ms: Date.now() - t0, ok: true, truncated: j.stop_reason === "max_tokens", usage: { input: (j.usage?.input_tokens ?? 0) + (j.usage?.cache_read_input_tokens ?? 0) + cw, output: j.usage?.output_tokens ?? 0, cached: j.usage?.cache_read_input_tokens ?? 0, cacheWrite: cw } });
      const content = j.content ?? [];
      const uses = content.filter((c) => c.type === "tool_use") as { id: string; name: string; input: Record<string, unknown> }[];
      // a reply cut off by the length limit is not a finished job: its unfinished tool calls are dropped and the agent is asked to go on in smaller pieces
      if (j.stop_reason === "max_tokens") { cutoffs++; if (cutoffs <= 3) { const said = content.filter((c) => c.type === "text"); messages.push({ role: "assistant", content: said.length ? said : [{ type: "text", text: "(my reply was cut off)" }] }); messages.push({ role: "user", content: "Your last reply was cut off at the length limit, so its tool calls were lost. Continue where you were: write smaller files or one file per call." }); continue; } }
      if (!uses.length || j.stop_reason !== "tool_use") { const more = await notYet(content.filter((c) => c.type === "text").map((c) => String(c.text)).join("")); if (more) { messages.push({ role: "assistant", content }); messages.push({ role: "user", content: more }); continue; } return stop("done", content.filter((c) => c.type === "text").map((c) => String(c.text)).join(""), step); }
      messages.push({ role: "assistant", content });
      const results: Json[] = [];
      for (const u of uses) {
        o.onStep?.(`Agent step ${step}: ${u.name}`);
        const r = await run(u.name, u.input);
        results.push({ type: "tool_result", tool_use_id: u.id, content: [{ type: "text", text: r.text || "(done)" }, ...(r.images ?? []).map((i) => ({ type: "image", source: { type: "base64", media_type: i.type, data: i.b64 } }))] });
      }
      messages.push({ role: "user", content: results }); dropOldImagesAnthropic(messages); compactHistory(messages);
    }
    return stop("steps", "", maxSteps);
  }

  if (prov === "compat") {
    const base = process.env.OPENAI_COMPAT_BASE_URL!.replace(/\/+$/, ""); const model = process.env.OPENAI_COMPAT_MODEL!;
    const messages: Json[] = [{ role: "system", content: o.system }, { role: "user", content: [...(o.images ?? []).map((i) => ({ type: "image_url", image_url: { url: `data:${i.type};base64,${i.b64}` } })), { type: "text", text: o.task }] }];
    const tools = o.tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.parameters } }));
    for (let step = 1; step <= maxSteps; step++) {
      if (o.signal?.aborted) return stop("error", "", step - 1, "Stopped by you."); if (Date.now() > until) return stop("time", "", step - 1);
      let j: { choices?: { message?: { content?: string | null; tool_calls?: { id: string; function: { name: string; arguments: string } }[] }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } } };
      try { j = (await post(`${base}/chat/completions`, { authorization: `Bearer ${process.env.OPENAI_COMPAT_API_KEY}` }, { model, max_tokens: maxTokens, messages, tools }, "The AI provider")) as typeof j; }
      catch (e) { return stop("error", "", step - 1, (e as Error).message); }
      addUsage(usage, { input: j.usage?.prompt_tokens, output: j.usage?.completion_tokens, cached: j.usage?.prompt_tokens_details?.cached_tokens });
      const msg = j.choices?.[0]?.message; const tcs = msg?.tool_calls ?? [];
      if (!tcs.length) { const more = await notYet(); if (more) { messages.push({ role: "assistant", content: msg?.content ?? "" }); messages.push({ role: "user", content: more }); continue; } return stop("done", msg?.content ?? "", step); }
      messages.push({ role: "assistant", content: msg?.content ?? null, tool_calls: tcs });
      const pics: Json[] = [];
      for (const tc of tcs) {
        let args: Record<string, unknown> = {}; try { args = JSON.parse(tc.function.arguments || "{}"); } catch { /* the tool will say what is missing */ }
        o.onStep?.(`Agent step ${step}: ${tc.function.name}`);
        const r = await run(tc.function.name, args);
        messages.push({ role: "tool", tool_call_id: tc.id, content: r.text || "(done)" });
        for (const i of r.images ?? []) pics.push({ type: "image_url", image_url: { url: `data:${i.type};base64,${i.b64}` } });
      }
      // OpenAI-style tool messages carry text only, so pictures follow as a user message; older ones are dropped
      for (const m of messages) if (m.role === "user" && m.pictures) m.content = "(an earlier picture was removed)";
      if (pics.length) messages.push({ role: "user", pictures: true, content: [{ type: "text", text: "The picture(s) from the tool result:" }, ...pics] });
    }
    return stop("steps", "", maxSteps);
  }

  const key = process.env.GEMINI_API_KEY!; const model = geminiModel(o.tier ?? "main");
  const contents: Json[] = [{ role: "user", parts: [...(o.images ?? []).map((i) => ({ inlineData: { mimeType: i.type, data: i.b64 } })), { text: o.task }] }];
  const functionDeclarations = o.tools.map((t) => ({ name: t.name, description: t.description, parameters: t.parameters }));
  for (let step = 1; step <= maxSteps; step++) {
    if (o.signal?.aborted) return stop("error", "", step - 1, "Stopped by you."); if (Date.now() > until) return stop("time", "", step - 1);
    let j: { candidates?: { content?: { parts?: Json[] }; finishReason?: string }[]; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number; cachedContentTokenCount?: number } };
    const t0 = Date.now();
    try { j = (await post(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { "x-goog-api-key": key }, { systemInstruction: { parts: [{ text: o.system }] }, contents, tools: [{ functionDeclarations }], generationConfig: { maxOutputTokens: maxTokens + GEMINI_THINK_ROOM(), temperature: 1 } }, "Gemini")) as typeof j; }
    catch (e) { void logCall({ provider: "gemini", model, caller, stage: `agent step ${step}`, ms: Date.now() - t0, ok: false, error: String((e as Error).message).slice(0, 300) }); return stop("error", "", step - 1, (e as Error).message); }
    void logCall({ provider: "gemini", model, caller, stage: `agent step ${step}`, maxTokens, ms: Date.now() - t0, ok: true, truncated: j.candidates?.[0]?.finishReason === "MAX_TOKENS", usage: { input: j.usageMetadata?.promptTokenCount ?? 0, output: (j.usageMetadata?.candidatesTokenCount ?? 0) + (j.usageMetadata?.thoughtsTokenCount ?? 0), cached: j.usageMetadata?.cachedContentTokenCount ?? 0 } });
    addUsage(usage, { input: j.usageMetadata?.promptTokenCount, output: (j.usageMetadata?.candidatesTokenCount ?? 0) + (j.usageMetadata?.thoughtsTokenCount ?? 0), cached: j.usageMetadata?.cachedContentTokenCount });
    const parts = j.candidates?.[0]?.content?.parts ?? [];
    const fcs = parts.filter((p) => p.functionCall) as { functionCall: { name: string; args?: Record<string, unknown> } }[];
    if (!fcs.length) { const more = await notYet(); if (more) { contents.push({ role: "model", parts }); contents.push({ role: "user", parts: [{ text: more }] }); continue; } return stop("done", parts.map((p) => String(p.text ?? "")).join(""), step); }
    contents.push({ role: "model", parts });   // sent back unchanged: Gemini needs its own thought signatures returned with the calls
    const back: Json[] = []; const pics: Json[] = [];
    for (const fc of fcs) {
      o.onStep?.(`Agent step ${step}: ${fc.functionCall.name}`);
      const r = await run(fc.functionCall.name, fc.functionCall.args ?? {});
      back.push({ functionResponse: { name: fc.functionCall.name, response: { result: r.text || "(done)" } } });
      for (const i of r.images ?? []) pics.push({ inlineData: { mimeType: i.type, data: i.b64 } });
    }
    contents.push({ role: "user", parts: [...back, ...pics] }); dropOldImagesGemini(contents);
  }
  return stop("steps", "", maxSteps);
}
