/* One place that actually talks to an AI provider — every other file (aisite.ts, inspiration.ts, aiquestions.ts) asks
   this for plain text back and never touches a provider's wire format directly. Three providers are supported (the third is any OpenAI-style endpoint, which covers the free OpenRouter, Groq and Cerebras):
   Anthropic (ANTHROPIC_API_KEY, the stronger model for design, planning and page writing) and Gemini (GEMINI_API_KEY,
   Google AI Studio has a free tier). If both keys are set, Anthropic is used first and Gemini is the fallback when
   Anthropic is busy or out of quota; set AI_PROVIDER=gemini to force Gemini instead. Small jobs can ask for a cheaper
   model with `tier: "small"` (ANTHROPIC_SMALL_MODEL / GEMINI_SMALL_MODEL). */

import { createHash, randomUUID } from "node:crypto";
import { appendFile, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { jobCall, jobSignal, jobStage, StoppedError, untilStopped } from "./aijob";

export type AIImage = { type: "image/png" | "image/jpeg" | "image/webp"; b64: string };
/** `images` (user messages only) lets the model SEE pictures, such as a reference website's cover picture. */
export type AIMessage = { role: "user" | "assistant"; content: string; images?: AIImage[] };
/** `usage` is what the provider reported: input and output tokens, and how many input tokens were read from its prompt cache (0 when it reports none). */
export type AIUsage = { input: number; output: number; cached: number; /** input written to the prompt cache (1.25x price) */ cacheWrite?: number; /** the part of cacheWrite kept for an hour (2x price) */ cacheWrite1h?: number };
/** `sources` are the web pages the model read when web search was on (empty when it did not search or the provider cannot). */
export type AIResult = { text: string; truncated: boolean; usage?: AIUsage; sources?: { url: string; title: string }[]; searched?: boolean };
/** "strong" is for the stages that plan and design (set ANTHROPIC_STRONG_MODEL, for example claude-opus-5-5, or GEMINI_STRONG_MODEL); without it the main model is used. */
export type AITier = "main" | "small" | "strong";

export type Prov = "gemini" | "anthropic" | "compat" | "queue";
const has: Record<Prov, () => boolean> = { anthropic: () => !!process.env.ANTHROPIC_API_KEY, gemini: () => !!process.env.GEMINI_API_KEY, compat: () => !!(process.env.OPENAI_COMPAT_API_KEY && process.env.OPENAI_COMPAT_BASE_URL && process.env.OPENAI_COMPAT_MODEL), queue: () => process.env.AI_PROVIDER?.toLowerCase() === "queue" };
export const hasAiKey = () => has.anthropic() || has.gemini() || has.compat() || has.queue();
/** Providers that have a key, in the order they are tried: the forced one (AI_PROVIDER) first, then Anthropic, Gemini, and the OpenAI-compatible one (OpenRouter, Groq, Cerebras...). */
export const chain = (): Prov[] => {
  const forced = process.env.AI_PROVIDER?.toLowerCase() as Prov | undefined;
  if (forced === "queue") return ["queue"];   // a person answers the requests: no other provider is tried, so nothing is spent by accident
  const base: Prov[] = ["anthropic", "gemini", "compat"];
  return [...(forced && base.includes(forced) ? [forced] : []), ...base].filter((p, i, a) => a.indexOf(p) === i && has[p]());
};
export const anthropicModel = (tier: AITier) => tier === "small"
  ? (process.env.ANTHROPIC_SMALL_MODEL || process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5")
  : tier === "strong" ? (process.env.ANTHROPIC_STRONG_MODEL || process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5")
  : (process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5");
export const geminiModel = (tier: AITier) => tier === "small"
  ? (process.env.GEMINI_SMALL_MODEL || process.env.GEMINI_MODEL || "gemini-3.5-flash")
  : tier === "strong" ? (process.env.GEMINI_STRONG_MODEL || process.env.GEMINI_MODEL || "gemini-3.5-flash")
  : (process.env.GEMINI_MODEL || "gemini-3.5-flash");

/** Thrown for a status that usually clears up on its own (free-tier rate limits, momentary overload) — askAI retries
    these a couple of times with a short wait before giving up, so a passing spike of demand doesn't surface as a
    failure to the person waiting on it. */
class BusyError extends Error {}
/** The provider cannot be used as configured (bad key, model gone): another provider may work, retrying this one will not. */
class ProviderError extends Error {}
/** The request itself is wrong or refused: no other provider will fix it, so it is not passed on. */
class RequestError extends Error {}

/** What the provider said, short, so a refused request can be diagnosed instead of guessed at. */
const detail = (body: string) => { try { const j = JSON.parse(body) as { error?: { message?: string } | string; message?: string }; const m = typeof j.error === "string" ? j.error : j.error?.message ?? j.message; if (m) return String(m).replace(/\s+/g, " ").slice(0, 220); } catch { /* not JSON */ } return body.replace(/\s+/g, " ").slice(0, 160); };

function statusError(status: number, service: string, body = ""): Error {
  const why = detail(body); const sfx = why ? `: ${why}` : "";
  if (status === 401 || status === 403) return new ProviderError(`The ${service} key is wrong, expired, or not allowed${sfx}`);
  if (status === 404) return new ProviderError(`${service}'s model name is not valid any more (check GEMINI_MODEL/ANTHROPIC_MODEL in the backend settings)${sfx}`);
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504 || status === 529) return new BusyError("The AI service is busy right now. Try again in a minute.");
  if (status === 400) return new RequestError(`The AI service rejected the request${sfx} (if this keeps happening, check the model name in the backend settings)`);
  return new RequestError(`The AI service answered ${status}${sfx}`);
}

/* Gemini 3.x thinks before it answers, and its thinking counts against maxOutputTokens: with the answer's own size as the limit, a short
   job (a 20-token check, a 300-token alt text) came back empty or cut off after the thinking used it up (seen in the real key check,
   2026-12-04). So Gemini gets room for its thinking on top; only the tokens actually used are billed. GEMINI_THINK_ROOM changes it. */
export const GEMINI_THINK_ROOM = () => Math.max(0, Number(process.env.GEMINI_THINK_ROOM ?? 8192) || 0);
async function askGemini(system: string, messages: AIMessage[], maxTokens: number, timeoutMs: number, key: string, modelName?: string, search = false): Promise<AIResult> {
  // gemini-2.0-flash was retired. gemini-3.8-flash is Google's newest and was returning 503 (overloaded) when checked
  // live 2026-11-24; gemini-3.5-flash answered a real test call successfully at the same time, so that's the default.
  const model = modelName || process.env.GEMINI_MODEL || "gemini-3.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const contents = messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [...(m.images ?? []).map((i) => ({ inlineData: { mimeType: i.type, data: i.b64 } })), { text: m.content }] }));
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", cache: "no-store", signal: callSignal(timeoutMs),
      headers: { "x-goog-api-key": key, "content-type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { maxOutputTokens: maxTokens + GEMINI_THINK_ROOM(), temperature: 1 }, ...(search ? { tools: [{ google_search: {} }] } : {}) }) });
  } catch { throw new BusyError("Could not reach the AI service (or it took too long). Try again."); }
  if (!res.ok) {
    // A used-up quota is not "busy" for long, but the other provider (when configured) can take over now.
    const body = await res.text().catch(() => "");
    if (res.status === 429) { if (/quota|exceeded your current/i.test(body)) throw new BusyError("The Gemini free quota is used up for now (it resets daily). Wait, or put a paid GEMINI_API_KEY or an ANTHROPIC_API_KEY in the backend settings."); }
    throw statusError(res.status, "Gemini", body);
  }
  const j = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string; groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] } }[]; promptFeedback?: { blockReason?: string }; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; cachedContentTokenCount?: number } };
  if (j.promptFeedback?.blockReason) throw new RequestError("Gemini declined to answer this request. Try rephrasing it.");
  const c = j.candidates?.[0];
  const text = (c?.content?.parts ?? []).map((p) => p.text ?? "").join("");
  const sources = (c?.groundingMetadata?.groundingChunks ?? []).map((g) => ({ url: g.web?.uri ?? "", title: g.web?.title ?? "" })).filter((s) => s.url);
  return { text, truncated: c?.finishReason === "MAX_TOKENS", usage: { input: j.usageMetadata?.promptTokenCount ?? 0, output: j.usageMetadata?.candidatesTokenCount ?? 0, cached: j.usageMetadata?.cachedContentTokenCount ?? 0 }, ...(search ? { sources, searched: true } : {}) };
}

type AnthropicBlock = { type: string; text?: string; content?: unknown };
type AnthropicUsage = { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number; cache_creation?: { ephemeral_1h_input_tokens?: number } };
/** input counts everything the model read: new input, cache reads and cache writes (Anthropic reports the three apart). */
function addAnthropicUsage(usage: AIUsage, u?: AnthropicUsage) {
  const cw = u?.cache_creation_input_tokens ?? 0; const hour = u?.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  usage.input += (u?.input_tokens ?? 0) + (u?.cache_read_input_tokens ?? 0) + cw; usage.output += u?.output_tokens ?? 0; usage.cached += u?.cache_read_input_tokens ?? 0;
  if (cw) usage.cacheWrite = (usage.cacheWrite ?? 0) + cw;
  if (hour) usage.cacheWrite1h = (usage.cacheWrite1h ?? 0) + hour;
}
/** cacheFirst: the first message is shared by several requests (a build's rounds, which can be minutes apart), so it is cached for an hour with the system
    prompt: written once (2x the input price), then read by every request of every round at a tenth of the price. */
const anthropicWire = (messages: AIMessage[], cacheFirst = false) => messages.map((m, mi) => {
  const mark = cacheFirst && mi === 0 && messages.length > 1 ? { cache_control: { type: "ephemeral", ttl: "1h" } } : {};
  return m.images?.length || "cache_control" in mark
    ? { role: m.role, content: [...(m.images ?? []).map((i) => ({ type: "image", source: { type: "base64", media_type: i.type, data: i.b64 } })), { type: "text", text: m.content, ...mark }] }
    : { role: m.role, content: m.content };
});

/** One request of a batch. cacheFirst: the first message is shared by every request of the batch, so it is cached with the system prompt. */
export type BatchRequest = { id: string; system: string; messages: AIMessage[]; maxTokens: number; think?: boolean; tier?: AITier; cacheFirst?: boolean };
export type BatchResult = { id: string; result?: AIResult; error?: string };

/* THE BATCH API: Anthropic answers a batch of requests at HALF the price of every token (input, cache and output), with the same model and the same answers,
   usually within minutes (Anthropic allows up to 24 hours). askBatch sends the requests as one batch and waits up to maxWaitMs; when it is not done by then
   (or batches are off, or another AI is connected) every request that has no answer yet is sent the normal way, so a build is never stuck waiting.
   AI_BATCH=0 turns batches off. */
export const batchOn = () => process.env.AI_BATCH !== "0" && chain()[0] === "anthropic";
export async function askBatch(reqs: BatchRequest[], o: { maxWaitMs?: number; onWait?: (s: string) => void; signal?: AbortSignal } = {}): Promise<{ results: BatchResult[]; batched: Set<string> }> {
  const done = new Map<string, BatchResult>(); const batched = new Set<string>();
  const normal = async (r: BatchRequest): Promise<BatchResult> => {
    try { return { id: r.id, result: await askAI({ system: r.system, messages: r.messages, maxTokens: r.maxTokens, think: r.think, tier: r.tier, cacheFirst: r.cacheFirst, timeoutMs: 10 * 60_000 }) }; }
    catch (e) { return { id: r.id, error: (e as Error).message }; }
  };
  if (!reqs.length) return { results: [], batched };
  if (batchOn() && reqs.length > 0) {
    const key = process.env.ANTHROPIC_API_KEY!; const H = { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" };
    try {
      // Anthropic allows only letters, digits, - and _ in a request name (a name with ":" or "." refused the whole batch): r0, r1... and back
      const wire = new Map(reqs.map((r, i) => [`r${i}`, r.id]));
      const body = { requests: reqs.map((r, i) => ({ custom_id: `r${i}`, params: { model: anthropicModel(r.tier ?? "strong") || "claude-sonnet-5-5", max_tokens: r.think ? r.maxTokens + 8000 : r.maxTokens, ...(r.think && process.env.AI_THINKING !== "0" ? { thinking: { type: "adaptive" } } : {}),
        system: [{ type: "text", text: r.system, cache_control: { type: "ephemeral", ...(r.cacheFirst ? { ttl: "1h" } : {}) } }], messages: anthropicWire(r.messages, !!r.cacheFirst) } })) };
      const made = await fetch("https://api.anthropic.com/v1/messages/batches", { method: "POST", headers: H, body: JSON.stringify(body), cache: "no-store" });
      if (!made.ok) { const why = (await made.text().catch(() => "")).slice(0, 300); void logCall({ provider: "anthropic", stage: "batch refused", ok: false, status: made.status, error: why }); o.onWait?.(`The half-price batch was refused (${made.status}): sending the requests the normal way.`); throw new Error(`batch not accepted (${made.status})`); }
      const { id } = (await made.json()) as { id: string };
      const until = Date.now() + (o.maxWaitMs ?? (Number(process.env.AI_BATCH_WAIT_MIN) || 30) * 60_000); let ended = false; let resultsUrl = "";
      while (Date.now() < until && !o.signal?.aborted) {
        await new Promise((r) => setTimeout(r, 15_000));
        const s = await fetch(`https://api.anthropic.com/v1/messages/batches/${id}`, { headers: H, cache: "no-store" }).then((x) => x.json() as Promise<{ processing_status?: string; results_url?: string; request_counts?: { processing?: number; succeeded?: number } }>).catch(() => null);
        if (s?.request_counts) o.onWait?.(`${s.request_counts.succeeded ?? 0} of ${reqs.length} answered (half-price batch)…`);
        if (s?.processing_status === "ended") { ended = true; resultsUrl = s.results_url ?? ""; break; }
      }
      if (!ended) await fetch(`https://api.anthropic.com/v1/messages/batches/${id}/cancel`, { method: "POST", headers: H }).catch(() => null);
      // a cancelled batch still returns what it had finished
      if (!resultsUrl) { for (let i = 0; i < 8 && !resultsUrl; i++) { const s = await fetch(`https://api.anthropic.com/v1/messages/batches/${id}`, { headers: H, cache: "no-store" }).then((x) => x.json() as Promise<{ processing_status?: string; results_url?: string }>).catch(() => null); if (s?.processing_status === "ended" && s.results_url) resultsUrl = s.results_url; else await new Promise((r) => setTimeout(r, 5000)); } }
      if (resultsUrl) {
        const lines = (await fetch(resultsUrl, { headers: H, cache: "no-store" }).then((x) => x.text()).catch(() => "")).split("\n").filter(Boolean);
        for (const l of lines) {
          try {
            const row0 = JSON.parse(l) as { custom_id: string; result?: { type: string; message?: { content?: AnthropicBlock[]; stop_reason?: string; usage?: AnthropicUsage } } };
            const row = { ...row0, custom_id: wire.get(row0.custom_id) ?? row0.custom_id };
            if (row.result?.type !== "succeeded" || !row.result.message) continue;
            const usage: AIUsage = { input: 0, output: 0, cached: 0 }; addAnthropicUsage(usage, row.result.message.usage);
            done.set(row.custom_id, { id: row.custom_id, result: { text: (row.result.message.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join(""), truncated: row.result.message.stop_reason === "max_tokens", usage } });
            batched.add(row.custom_id);
          } catch { /* a bad line: that request is sent again the normal way */ }
        }
      }
    } catch { /* the batch could not be used: every request goes the normal way */ }
  }
  const missing = reqs.filter((r) => !done.has(r.id));
  if (missing.length && batched.size) o.onWait?.(`${missing.length} request(s) were not answered in the batch in time: sending them the normal way…`);
  for (const r of await Promise.all(missing.map(normal))) done.set(r.id, r);
  return { results: reqs.map((r) => done.get(r.id)!), batched };
}
async function askAnthropic(system: string, messages: AIMessage[], maxTokens: number, timeoutMs: number, key: string, modelName?: string, think = false, search = false, cacheFirst = false): Promise<AIResult> {
  // With web search on, Anthropic runs the searches on its side; a long search turn can pause (stop_reason "pause_turn") and is continued by sending its content back.
  const wire: { role: string; content: unknown }[] = anthropicWire(messages, cacheFirst);
  const blocks: AnthropicBlock[] = []; const usage: AIUsage = { input: 0, output: 0, cached: 0 }; let stop = "";
  for (let turn = 0; turn < (search ? 4 : 1); turn++) {
    let res: Response;
    try {
      res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", cache: "no-store", signal: callSignal(timeoutMs),
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        // The system prompt is the same on every request (skills.ts), so it is cached: later requests read it at a fraction of the price.
        body: JSON.stringify({ model: modelName || process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5", max_tokens: think ? maxTokens + 8000 : maxTokens, ...(think ? { thinking: { type: "adaptive" } } : {}), system: [{ type: "text", text: system, cache_control: { type: "ephemeral", ...(cacheFirst ? { ttl: "1h" } : {}) } }], messages: wire,
          ...(search ? { tools: [{ type: "web_search_20250305", name: "web_search", max_uses: Number(process.env.AI_SEARCH_MAX_USES) || 6 }] } : {}) }) });
    } catch { throw new BusyError("Could not reach the AI service (or it took too long). Try again."); }
    if (!res.ok) throw statusError(res.status, "Anthropic", await res.text().catch(() => ""));
    const j = (await res.json()) as { content?: AnthropicBlock[]; stop_reason?: string; usage?: AnthropicUsage };
    blocks.push(...(j.content ?? [])); stop = j.stop_reason ?? "";
    addAnthropicUsage(usage, j.usage);
    if (stop !== "pause_turn") break;
    wire.push({ role: "assistant", content: j.content ?? [] });
  }
  const text = blocks.filter((c) => c.type === "text").map((c) => c.text).join("");
  const sources = blocks.filter((c) => c.type === "web_search_tool_result" && Array.isArray(c.content))
    .flatMap((c) => (c.content as { url?: string; title?: string }[]).map((r) => ({ url: r.url ?? "", title: r.title ?? "" }))).filter((s) => s.url);
  return { text, truncated: stop === "max_tokens", usage, ...(search ? { sources: [...new Map(sources.map((s) => [s.url, s])).values()], searched: true } : {}) };
}

/** Any OpenAI-style chat endpoint: OpenRouter, Groq, Cerebras, Mistral, GitHub Models... (OPENAI_COMPAT_BASE_URL e.g. https://openrouter.ai/api/v1). Pictures are sent only when the model takes them. */
async function askCompat(system: string, messages: AIMessage[], maxTokens: number, timeoutMs: number, tier: AITier): Promise<AIResult> {
  const base = process.env.OPENAI_COMPAT_BASE_URL!.replace(/\/+$/, "");
  const model = tier === "small" ? (process.env.OPENAI_COMPAT_SMALL_MODEL || process.env.OPENAI_COMPAT_MODEL!) : tier === "strong" ? (process.env.OPENAI_COMPAT_STRONG_MODEL || process.env.OPENAI_COMPAT_MODEL!) : process.env.OPENAI_COMPAT_MODEL!;
  const msgs = [{ role: "system", content: system }, ...messages.map((m) => (m.images?.length ? { role: m.role, content: [...m.images.map((i) => ({ type: "image_url", image_url: { url: `data:${i.type};base64,${i.b64}` } })), { type: "text", text: m.content }] } : { role: m.role, content: m.content }))];
  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, { method: "POST", cache: "no-store", signal: callSignal(timeoutMs),
      headers: { authorization: `Bearer ${process.env.OPENAI_COMPAT_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: maxTokens, messages: msgs }) });
  } catch { throw new BusyError("Could not reach the AI service (or it took too long). Try again."); }
  if (!res.ok) throw statusError(res.status, "The free AI provider", await res.text().catch(() => ""));
  const j = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } } };
  const c = j.choices?.[0];
  return { text: c?.message?.content ?? "", truncated: c?.finish_reason === "length", usage: { input: j.usage?.prompt_tokens ?? 0, output: j.usage?.completion_tokens ?? 0, cached: j.usage?.prompt_tokens_details?.cached_tokens ?? 0 } };
}

/** The "queue" provider: instead of calling a model, each request is written as files into a folder (AI_QUEUE_DIR, default backend/.ai-queue) and the CMS waits until an answer file appears. A person, or an assistant
    working in the project, reads the request and writes the answer: the CMS then behaves exactly as it does with a real API. Use it when there is no API key yet. Pictures are saved as files so they can be looked at. */
/** The time limit for one model call, joined with the Stop signal of the Ask AI request it runs for (if any). */
const callSignal = (ms: number): AbortSignal => { const s = jobSignal(); return s ? AbortSignal.any([AbortSignal.timeout(ms), s]) : AbortSignal.timeout(ms); };
export const queueDir = () => process.env.AI_QUEUE_DIR || join(process.cwd(), ".ai-queue");
const stageOf = (system: string, text: string) => text.includes("Write the SHARED foundation") ? "foundation" : text.includes("Write ONE page of the website") ? `page ${/THIS PAGE: ([\w.-]+\.html)/.exec(text)?.[1] ?? "?"}` : text.includes("The site below was checked") ? "fix pass" : system.includes("design director of a small studio") ? "plan" : "other";
async function askQueue(system: string, messages: AIMessage[], maxTokens: number, tier: AITier, think: boolean): Promise<AIResult> {
  const dir = queueDir(); await mkdir(dir, { recursive: true });
  const id = `${Date.now()}-${randomUUID().slice(0, 6)}`;
  const sysHash = createHash("sha1").update(system).digest("hex").slice(0, 10); const sysFile = `system-${sysHash}.txt`;
  await stat(join(dir, sysFile)).catch(() => writeFile(join(dir, sysFile), system));
  const out: { role: string; content: string; images: string[] }[] = []; let n = 0;
  for (const m of messages) {
    const images: string[] = [];
    for (const im of m.images ?? []) { const name = `${id}.img${n++}.${im.type === "image/png" ? "png" : im.type === "image/webp" ? "webp" : "jpg"}`; await writeFile(join(dir, name), Buffer.from(im.b64, "base64")); images.push(name); }
    out.push({ role: m.role, content: m.content, images });
  }
  const last = out[out.length - 1]?.content ?? "";
  const req = { id, createdAt: new Date().toISOString(), stage: stageOf(system, last), tier, think, maxTokens, systemFile: sysFile, messages: out };
  await writeFile(join(dir, `${id}.request.tmp`), JSON.stringify(req, null, 1)); await rename(join(dir, `${id}.request.tmp`), join(dir, `${id}.request.json`));   // appears all at once
  const answer = join(dir, `${id}.response.txt`); const until = Date.now() + (Number(process.env.AI_QUEUE_TIMEOUT_MIN) || 45) * 60_000;
  while (Date.now() < until) {
    if (jobSignal()?.aborted) { for (const name of [`${id}.request.json`, ...out.flatMap((m) => m.images)]) await rm(join(dir, name), { force: true }); throw new StoppedError(); }   // the person stopped the request: it is withdrawn from the queue
    if (await stat(answer).then(() => true, () => false)) {
      await new Promise((r) => setTimeout(r, 150));   // let the writer finish
      const text = await readFile(answer, "utf8");
      for (const name of [`${id}.request.json`, `${id}.response.txt`, ...out.flatMap((m) => m.images)]) await rm(join(dir, name), { force: true });
      return { text, truncated: false, usage: { input: 0, output: 0, cached: 0 } };
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  await rm(join(dir, `${id}.request.json`), { force: true });
  throw new RequestError(`Queue mode is on (AI_PROVIDER=queue in the backend settings), so the AI does not answer by itself: each step waits for a person or an assistant to write the answer, and nobody did within ${Number(process.env.AI_QUEUE_TIMEOUT_MIN) || 45} minutes (request ${id}). To build on your own, remove AI_PROVIDER=queue and add a working ANTHROPIC_API_KEY or GEMINI_API_KEY, then restart the backend.`);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* The AI call log (AI_LOG=1): one JSON line per call in logs/ai-calls.jsonl with the provider, model, which part of the CMS asked
   (the first caller outside this file), the stage, how long it took, the tokens, whether the answer was cut off, and the error.
   It never holds a key, a prompt or an answer. `npm run ai:report` sums it up. */
const LOG = () => process.env.AI_LOG === "1";
const modelOf = (p: Prov, tier: AITier) => p === "anthropic" ? anthropicModel(tier) : p === "gemini" ? geminiModel(tier) : p === "compat" ? (tier === "small" ? process.env.OPENAI_COMPAT_SMALL_MODEL : tier === "strong" ? process.env.OPENAI_COMPAT_STRONG_MODEL : undefined) || process.env.OPENAI_COMPAT_MODEL || "" : "queue";
export const callerOf = () => (new Error().stack ?? "").split("\n").slice(2).map((l) => /(?:src[\\/](?:lib|app)|scripts)[\\/]([^\s:()[\]]+?\.ts)\b(?:[^:]*?:(\d+))?/.exec(l)).find((m) => m && !["ai.ts", "aijob.ts", "agent.ts"].includes(m[1]))?.slice(1, 3).filter(Boolean).join(":") ?? "?";
export async function logCall(row: Record<string, unknown>) {
  if (!LOG()) return;
  try { const dir = join(process.cwd(), "logs"); await mkdir(dir, { recursive: true }); await appendFile(join(dir, "ai-calls.jsonl"), JSON.stringify({ at: new Date().toISOString(), ...row }) + "\n"); } catch { /* the log never breaks a request */ }
}
const BACKOFF_MS = [4000, 10000]; // two retries: wait 4s, then 10s, before giving up

/** Sends one conversation to whichever AI is configured and returns its reply as plain text. Every caller stays
    provider-agnostic: parsing the reply (as files, as JSON, …) is the caller's own job, unchanged either way.
    A "busy" response (free-tier rate limit, momentary overload — the dominant failure mode on Gemini's free tier
    in practice) is retried a couple of times with a short wait, so a passing spike of demand doesn't surface as a
    failure to whoever is waiting on it. */
/** `think` asks the model to reason before it answers (Claude adaptive thinking). Use it for the stages that plan and design; it is off for small jobs, and AI_THINKING=0 turns it off everywhere. Gemini models reason on their own. */
/** `webSearch` lets the model search the web while it answers (Anthropic web search, Gemini Google Search). The OpenAI-compatible and queue providers cannot:
    their result has `searched: false`, so a caller can say the research was done from the model's own knowledge only. */
export const canSearch = () => chain().some((p) => p === "anthropic" || p === "gemini");
export async function askAI(opts: { system: string; messages: AIMessage[]; maxTokens: number; timeoutMs?: number; tier?: AITier; think?: boolean; webSearch?: boolean; /** Anthropic: the first message (shared by several requests) is cached with the system prompt */ cacheFirst?: boolean }): Promise<AIResult> {
  const order = chain();
  const timeoutMs = opts.timeoutMs ?? 120_000;
  const tier: AITier = opts.tier ?? "main";
  if (!order.length) throw new Error("The AI is not connected yet. Add GEMINI_API_KEY (free), OPENAI_COMPAT_* (OpenRouter, Groq, Cerebras: free) or ANTHROPIC_API_KEY to the backend settings.");
  const search = !!opts.webSearch;
  const call = (which: Prov) => which === "gemini"
    ? askGemini(opts.system, opts.messages, opts.maxTokens, timeoutMs, process.env.GEMINI_API_KEY!, geminiModel(tier), search)
    : which === "queue" ? askQueue(opts.system, opts.messages, opts.maxTokens, tier, !!opts.think).then((r) => (search ? { ...r, sources: [], searched: false } : r))
    : which === "compat" ? askCompat(opts.system, opts.messages, opts.maxTokens, timeoutMs, tier).then((r) => (search ? { ...r, sources: [], searched: false } : r))
    : askAnthropic(opts.system, opts.messages, opts.maxTokens, timeoutMs, process.env.ANTHROPIC_API_KEY!, anthropicModel(tier), !!opts.think && process.env.AI_THINKING !== "0", search, !!opts.cacheFirst);
  // A reply must hold text before it goes to the next stage; an empty one is treated like a temporary failure.
  const caller = LOG() ? callerOf() : "";
  const valid = async (p: Prov): Promise<AIResult> => {
    jobCall(); const t0 = Date.now(); const base = { provider: p, model: modelOf(p, tier), tier, caller, stage: jobStage(), think: !!opts.think, search, maxTokens: opts.maxTokens, promptChars: opts.system.length + opts.messages.reduce((n, m) => n + (typeof m.content === "string" ? m.content.length : 0), 0) };
    try {
      const r = await untilStopped(call(p));
      void logCall({ ...base, ms: Date.now() - t0, ok: !!r.text.trim(), truncated: r.truncated, usage: r.usage, answerChars: r.text.length });
      if (!r.text.trim()) throw new BusyError("The AI service returned an empty answer. Try again."); return r;
    } catch (e) { if (!(e instanceof BusyError && /empty answer/.test((e as Error).message))) void logCall({ ...base, ms: Date.now() - t0, ok: false, error: (e as Error).name + ": " + String((e as Error).message).slice(0, 300) }); throw e; }
  };
  let first: unknown;
  for (let attempt = 0; ; attempt++) {
    try { return await valid(order[0]); }
    catch (e) {
      if (e instanceof StoppedError || jobSignal()?.aborted) throw new StoppedError();
      first = e;
      if (e instanceof BusyError && attempt < BACKOFF_MS.length) { await sleep(BACKOFF_MS[attempt]); continue; }
      break;
    }
  }
  // A wrong or refused request fails the same way everywhere, so no other provider is tried for it.
  if (first instanceof RequestError) throw first;
  // Busy, out of quota, unreachable or unusable as configured: the next providers with a key take over, so one outage does not stop the job.
  for (const p of order.slice(1)) {
    try { const r = await valid(p); console.warn(`[ai] ${order[0]} failed (${(first as Error).message}); ${p} answered instead`); return r; }
    catch (e) { if (e instanceof StoppedError || jobSignal()?.aborted) throw new StoppedError(); if (e instanceof RequestError) throw e; }
  }
  if (first instanceof BusyError && order[0] === "gemini") {
    try { return await askGemini(opts.system, opts.messages, opts.maxTokens, timeoutMs, process.env.GEMINI_API_KEY!, process.env.GEMINI_FALLBACK_MODEL || "gemini-3.8-flash"); } catch { /* the first error is the one to report */ }
  }
  throw first;
}
