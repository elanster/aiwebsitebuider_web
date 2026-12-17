/* One place that actually talks to an AI provider — every other file (aisite.ts, inspiration.ts, aiquestions.ts) asks
   this for plain text back and never touches a provider's wire format directly. Three providers are supported (the third is any OpenAI-style endpoint, which covers the free OpenRouter, Groq and Cerebras):
   Anthropic (ANTHROPIC_API_KEY, the stronger model for design, planning and page writing) and Gemini (GEMINI_API_KEY,
   Google AI Studio has a free tier). If both keys are set, Anthropic is used first and Gemini is the fallback when
   Anthropic is busy or out of quota; set AI_PROVIDER=gemini to force Gemini instead. Small jobs can ask for a cheaper
   model with `tier: "small"` (ANTHROPIC_SMALL_MODEL / GEMINI_SMALL_MODEL). */

import { createHash, randomUUID } from "node:crypto";
import { appendFile, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { AsyncLocalStorage } from "node:async_hooks";
import { jobCall, jobSignal, jobStage, StoppedError, untilStopped } from "./aijob";

export type AIImage = { type: "image/png" | "image/jpeg" | "image/webp"; b64: string };
/** `images` (user messages only) lets the model SEE pictures, such as a reference website's cover picture. */
export type AIMessage = { role: "user" | "assistant"; content: string; images?: AIImage[]; /** a long block several requests share word for word (the team build's brief, plan, tokens and kit): Anthropic caches it, so the second and later agents read it at a tenth of the price; other providers get it joined into content */ prefix?: string };
/** content with its shared prefix joined in, the first "AGENT: …" line kept first (the queue answers by agent) */
export const joinPrefix = (m: AIMessage): AIMessage => {
  if (!m.prefix) return m;
  const agentLine = /^AGENT: [^\n]*\n/.exec(m.content)?.[0] ?? "";
  return { role: m.role, content: `${agentLine}${m.prefix}\n\n${m.content.slice(agentLine.length)}`, ...(m.images ? { images: m.images } : {}) };
};
/** `usage` is what the provider reported: input and output tokens, and how many input tokens were read from its prompt cache (0 when it reports none). */
export type AIUsage = { input: number; output: number; cached: number };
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
  ? (process.env.ANTHROPIC_SMALL_MODEL || "claude-haiku-5-5")   // small jobs (colour tokens, short checks) on the cheapest model by default (14 Dec, the $1 build)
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
async function askAnthropic(system: string, messages: AIMessage[], maxTokens: number, timeoutMs: number, key: string, modelName?: string, think = false, search = false): Promise<AIResult> {
  // With web search on, Anthropic runs the searches on its side; a long search turn can pause (stop_reason "pause_turn") and is continued by sending its content back.
  const wire: { role: string; content: unknown }[] = messages.map((m) => (m.prefix ? { role: m.role, content: [{ type: "text", text: m.prefix, cache_control: { type: "ephemeral" } }, ...(m.images ?? []).map((i) => ({ type: "image", source: { type: "base64", media_type: i.type, data: i.b64 } })), { type: "text", text: m.content }] } : m.images?.length ? { role: m.role, content: [...m.images.map((i) => ({ type: "image", source: { type: "base64", media_type: i.type, data: i.b64 } })), { type: "text", text: m.content }] } : { role: m.role, content: m.content }));
  const blocks: AnthropicBlock[] = []; const usage: AIUsage = { input: 0, output: 0, cached: 0 }; let stop = "";
  for (let turn = 0; turn < (search ? 4 : 1); turn++) {
    let res: Response;
    try {
      res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", cache: "no-store", signal: callSignal(timeoutMs),
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        // The system prompt is the same on every request (skills.ts), so it is cached: later requests read it at a fraction of the price.
        body: JSON.stringify({ model: modelName || process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5", max_tokens: think ? maxTokens + 8000 : maxTokens, ...(think ? { thinking: { type: "adaptive" } } : {}), system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }], messages: wire,
          ...(search ? { tools: [{ type: "web_search_20250305", name: "web_search", max_uses: Number(process.env.AI_SEARCH_MAX_USES) || 6 }] } : {}) }) });
    } catch { throw new BusyError("Could not reach the AI service (or it took too long). Try again."); }
    if (!res.ok) throw statusError(res.status, "Anthropic", await res.text().catch(() => ""));
    const j = (await res.json()) as { content?: AnthropicBlock[]; stop_reason?: string; usage?: { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number } };
    blocks.push(...(j.content ?? [])); stop = j.stop_reason ?? "";
    usage.input += (j.usage?.input_tokens ?? 0) + (j.usage?.cache_read_input_tokens ?? 0); usage.output += j.usage?.output_tokens ?? 0; usage.cached += j.usage?.cache_read_input_tokens ?? 0;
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
async function askQueue(system: string, messages: AIMessage[], maxTokens: number, tier: AITier, think: boolean, webSearch = false): Promise<AIResult> {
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
  const req = { id, createdAt: new Date().toISOString(), stage: stageOf(system, last), tier, think, maxTokens, systemFile: sysFile, ...(webSearch ? { webSearch: true, sourcesHelp: "This request may search the web. End the answer with a line \"=== SOURCES ===\" and then one \"url | title\" line for every page really read; only those count as sources." } : {}), messages: out };
  await writeFile(join(dir, `${id}.request.tmp`), JSON.stringify(req, null, 1)); await rename(join(dir, `${id}.request.tmp`), join(dir, `${id}.request.json`));   // appears all at once
  const answer = join(dir, `${id}.response.txt`); const until = Date.now() + (Number(process.env.AI_QUEUE_TIMEOUT_MIN) || 45) * 60_000;
  while (Date.now() < until) {
    if (jobSignal()?.aborted) { for (const name of [`${id}.request.json`, ...out.flatMap((m) => m.images)]) await rm(join(dir, name), { force: true }); throw new StoppedError(); }   // the person stopped the request: it is withdrawn from the queue
    if (await stat(answer).then(() => true, () => false)) {
      await new Promise((r) => setTimeout(r, 150));   // let the writer finish
      const got = await readFile(answer, "utf8");
      for (const name of [`${id}.request.json`, `${id}.response.txt`, ...out.flatMap((m) => m.images)]) await rm(join(dir, name), { force: true });
      // a search request may end with the pages the answerer really read (12 Dec: research in queue mode had no sources, so every competitor was dropped)
      const cut = got.indexOf("=== SOURCES ===");
      if (!webSearch || cut < 0) return { text: got, truncated: false, usage: { input: 0, output: 0, cached: 0 } };
      const sources = got.slice(cut + 15).split(/\r?\n/).map((l) => l.split("|").map((x) => x.trim())).filter(([u]) => /^https?:\/\/[^\s]+$/.test(u ?? "")).slice(0, 40).map(([url, title]) => ({ url, title: title || url }));
      return { text: got.slice(0, cut).trimEnd(), truncated: false, usage: { input: 0, output: 0, cached: 0 }, sources, searched: sources.length > 0 };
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
// queue mode counts: whoever answers the queue can search, and only the pages they list as sources count
export const canSearch = () => chain().some((p) => p === "anthropic" || p === "gemini" || p === "queue");
/* Every AI call a build makes is counted, so the build's report gives its real price, not only the planning calls.
   startUsageTally() starts a count for the async work that follows it (one build), and every askAI inside it adds to that count, whatever file makes the call. */
export type AgentUsage = { calls: number; input: number; output: number; cached: number; dollars: number };
/** `agents` splits the same count by the team-build agent that made each call (withAgent); calls outside any agent are not listed there. */
export type UsageTally = { calls: number; input: number; output: number; cached: number; dollars: number; priced: boolean; models: Record<string, number>; agents?: Record<string, AgentUsage> };
const tallies = new AsyncLocalStorage<UsageTally>();
const seenPrefix = new WeakMap<UsageTally, Set<string>>();
/** An estimate of what a call would use on a paid model: 4 characters a token, about 700 tokens a picture (section shots are about 720 by 550 pixels), and the system prompt and the shared prefix each counted as a cache read after the first call of the build that sent them. */
export function estimateUsage(system: string, messages: AIMessage[], answer: string): AIUsage {
  const chars = system.length + messages.reduce((n, m) => n + m.content.length + (m.prefix?.length ?? 0), 0);
  const pics = messages.reduce((n, m) => n + (m.images?.length ?? 0), 0);
  const t = tallies.getStore(); let cached = 0;
  if (t) { const seen = seenPrefix.get(t) ?? new Set<string>(); seenPrefix.set(t, seen);
    // the paid call caches the system prompt and, after it, the shared prefix (askAnthropic sets a cache mark on each): a repeat of either is a cache read
    const ks = createHash("sha1").update(system).digest("hex"); if (seen.has(ks)) cached += Math.round(system.length / 4); else seen.add(ks);
    for (const m of messages) if (m.prefix) { const k = createHash("sha1").update(system + m.prefix).digest("hex"); if (seen.has(k)) cached += Math.round(m.prefix.length / 4); else seen.add(k); } }
  return { input: Math.round(chars / 4) + pics * 700, output: Math.round(answer.length / 4), cached };
}
const agentLabel = new AsyncLocalStorage<string>();
/** Runs `fn` as the named agent: every AI call inside it, at any depth, is also counted under that agent, so the report gives the cost per agent. */
export const withAgent = <T>(agent: string, fn: () => Promise<T>): Promise<T> => agentLabel.run(agent, fn);
export const currentAgent = () => agentLabel.getStore();
/** Price per million tokens: [input, output, cache read]. Cache reads are already inside "input", so they are taken out and charged at their own rate. */
const PRICES: [RegExp, [number, number, number]][] = [[/opus-5-5/, [8, 40, 0.4]], [/sonnet-5-5/, [2, 10, 0.1]], [/haiku-5-5/, [1, 5, 0.05]]];
export function priceOf(model: string, u: AIUsage): number | undefined {
  const p = PRICES.find(([re]) => re.test(model))?.[1]; if (!p) return undefined;
  return ((u.input - u.cached) * p[0] + u.output * p[1] + u.cached * p[2]) / 1e6;
}
export function startUsageTally(): UsageTally { const had = tallies.getStore(); if (had) return had;   // the research step before the build already started it
  const t: UsageTally = { calls: 0, input: 0, output: 0, cached: 0, dollars: 0, priced: true, models: {} }; tallies.enterWith(t); return t; }
function addUsage(model: string, u: AIUsage | undefined) {
  const t = tallies.getStore(); if (!t || !u) return;
  t.calls++; t.input += u.input; t.output += u.output; t.cached += u.cached; t.models[model] = (t.models[model] ?? 0) + 1;
  const d = priceOf(model, u); if (d === undefined) t.priced = false; else t.dollars += d;
  const who = agentLabel.getStore();
  if (who) { const a = ((t.agents ??= {})[who] ??= { calls: 0, input: 0, output: 0, cached: 0, dollars: 0 }); a.calls++; a.input += u.input; a.output += u.output; a.cached += u.cached; a.dollars += d ?? 0; }
}
/** One line per agent, most expensive first ("banner: 2 calls, 41k in (30k cached), 6k out, about 0.14"). */
export const agentUsageText = (t: UsageTally): string => Object.entries(t.agents ?? {}).sort((a, b) => b[1].dollars - a[1].dollars || b[1].input - a[1].input)
  .map(([n, a]) => `${n}: ${a.calls} call${a.calls === 1 ? "" : "s"}, ${Math.round(a.input / 1000)}k in (${Math.round(a.cached / 1000)}k cached), ${Math.round(a.output / 1000)}k out${t.priced ? `, about ${a.dollars.toFixed(2)}` : ""}`).join("; ");
export const usageText = (t: UsageTally) => `${t.calls} AI calls, ${t.input} input tokens (${t.cached} read from the cache), ${t.output} output tokens${t.priced ? `, about ${t.dollars.toFixed(2)}` : " (no price known for one of the models)"}. Models: ${Object.entries(t.models).map(([m, n]) => `${m} ${n}`).join(", ")}.`;

export async function askAI(opts: { system: string; messages: AIMessage[]; maxTokens: number; timeoutMs?: number; tier?: AITier; think?: boolean; webSearch?: boolean }): Promise<AIResult> {
  const order = chain();
  const timeoutMs = opts.timeoutMs ?? 120_000;
  const tier: AITier = opts.tier ?? "main";
  if (!order.length) throw new Error("The AI is not connected yet. Add GEMINI_API_KEY (free), OPENAI_COMPAT_* (OpenRouter, Groq, Cerebras: free) or ANTHROPIC_API_KEY to the backend settings.");
  const search = !!opts.webSearch;
  const joined = opts.messages.map(joinPrefix);   // only Anthropic gets the prefix as its own cached block
  const call = (which: Prov) => which === "gemini"
    ? askGemini(opts.system, joined, opts.maxTokens, timeoutMs, process.env.GEMINI_API_KEY!, geminiModel(tier), search)
    : which === "queue" ? askQueue(opts.system, joined, opts.maxTokens, tier, !!opts.think, search).then((r) => (search ? { ...r, sources: r.sources ?? [], searched: !!r.searched } : r))
    : which === "compat" ? askCompat(opts.system, joined, opts.maxTokens, timeoutMs, tier).then((r) => (search ? { ...r, sources: [], searched: false } : r))
    : askAnthropic(opts.system, opts.messages, opts.maxTokens, timeoutMs, process.env.ANTHROPIC_API_KEY!, anthropicModel(tier), !!opts.think && process.env.AI_THINKING !== "0", search);
  // A reply must hold text before it goes to the next stage; an empty one is treated like a temporary failure.
  const caller = LOG() ? callerOf() : "";
  const valid = async (p: Prov): Promise<AIResult> => {
    jobCall(); const t0 = Date.now(); const base = { provider: p, model: modelOf(p, tier), tier, caller, stage: jobStage(), think: !!opts.think, search, maxTokens: opts.maxTokens, promptChars: opts.system.length + opts.messages.reduce((n, m) => n + (typeof m.content === "string" ? m.content.length : 0), 0) };
    try {
      const r = await untilStopped(call(p));
      void logCall({ ...base, ms: Date.now() - t0, ok: !!r.text.trim(), truncated: r.truncated, usage: r.usage, answerChars: r.text.length });
      // queue mode is free, but a build tested there should still say what it WOULD cost: tokens are estimated (4 characters a token, about 1,100 a picture,
      // the shared prefix read from cache after its first use) and priced as the Anthropic model of the same tier (14 Dec: the $1-a-build goal is tested free)
      if (p === "queue") addUsage(`queue~${anthropicModel(tier)}`, estimateUsage(opts.system, opts.messages, r.text));
      else addUsage(base.model, r.usage);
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
