/* The step log: what every agent step sent and cost, so a build can be read step by step (which tool, what the conversation is made of,
   tokens and money). With the real API the tokens are the ones Anthropic reported; in the free queue mode they are ESTIMATED from the
   sizes the real API would have been sent (the queue keeps file bodies out of its own transcript, the real API keeps them in the
   assistant's tool calls), with an assumed amount of thinking per step. One JSON line per step goes to logs/build-steps.jsonl. */
import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { priceOf } from "./buildestimate";

/** Characters per token for this mix of English, HTML, CSS and JSON; tokens per screenshot (about 1440x900 scaled by the API). */
export const CHARS_PER_TOKEN = 3.5;
export const IMAGE_TOKENS = 1600;
/** Thinking per step assumed in queue mode: the old Glow build wrote about 209k output tokens in 49 steps, about 45k of them page code. */
export const THINK_TOKENS = Number(process.env.STEPLOG_THINK_TOKENS) || 3300;

export type StepParts = {
  /** characters of the system prompt and the task (sent on every step) */ system: number; task: number;
  /** pictures attached to the task (sent on every step) */ taskImages: number;
  /** characters the AI wrote earlier: its words, and the arguments of its tool calls by tool (write_file holds whole files) */ said: number; callArgs: Record<string, number>;
  /** characters of its earlier thinking (real mode; queue mode counts THINK_TOKENS per earlier step instead) */ thinking: number;
  /** characters the tools sent back, by tool, and the pictures still attached (only the newest step keeps its pictures) */ results: Record<string, number>; images: number;
};
export type StepRec = {
  run: string; step: number; tools: string[]; parts: StepParts;
  /** tokens: real when the API reported them, else estimated; `estimated` says which */
  tokens: { input: number; read: number; write: number; output: number }; estimated: boolean; cost: number;
};

export const tok = (chars: number) => Math.ceil(chars / CHARS_PER_TOKEN);
const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
/** All input tokens of one step, from its parts. */
export function partsTokens(p: StepParts, thinkSteps = 0): number {
  return tok(p.system + p.task + p.said + sum(p.callArgs) + p.thinking + sum(p.results)) + (p.taskImages + p.images) * IMAGE_TOKENS + thinkSteps * THINK_TOKENS;
}
/** Money for one step at the model's prices (cache writes at 1.25x input). */
export function stepCost(t: StepRec["tokens"], model?: string): number {
  const p = priceOf(model) ?? { input: 2, output: 10, cached: 0.1 };
  const fresh = Math.max(0, t.input - t.read - t.write);
  return (t.read * p.cached + t.write * p.input * 1.25 + fresh * p.input + t.output * p.output) / 1e6;
}

type Json = Record<string, unknown>;
/** The parts of an Anthropic request (system, messages with text, thinking, tool_use and tool_result blocks). The first user message is the task. */
export function anthropicParts(system: string, messages: Json[]): StepParts {
  const p: StepParts = { system: system.length, task: 0, taskImages: 0, said: 0, callArgs: {}, thinking: 0, results: {}, images: 0 };
  const toolOf = new Map<string, string>();
  messages.forEach((m, i) => {
    const blocks = (typeof m.content === "string" ? [{ type: "text", text: m.content }] : (m.content as Json[])) ?? [];
    for (const b of blocks) {
      if (i === 0) { if (b.type === "image") p.taskImages++; else p.task += String(b.text ?? "").length; continue; }
      if (b.type === "text") p.said += String(b.text ?? "").length;
      else if (b.type === "thinking") p.thinking += String(b.thinking ?? "").length;
      else if (b.type === "tool_use") { const n = String(b.name); toolOf.set(String(b.id), n); p.callArgs[n] = (p.callArgs[n] ?? 0) + JSON.stringify(b.input ?? {}).length; }
      else if (b.type === "tool_result") {
        const n = toolOf.get(String(b.tool_use_id)) ?? "?";
        for (const c of (Array.isArray(b.content) ? b.content : [{ type: "text", text: String(b.content ?? "") }]) as Json[]) {
          if (c.type === "image") p.images++; else p.results[n] = (p.results[n] ?? 0) + String(c.text ?? "").length;
        }
      }
    }
  });
  return p;
}

/** Keeps the shape of the conversation the real API would see, for the queue mode, and estimates each step's tokens and cost. */
export class StepLog {
  recs: StepRec[] = [];
  private prevInput = 0; private prevResults = 0;
  // the shadow conversation (queue mode): what the real API would hold after each step
  private shadow: StepParts;
  constructor(readonly run: string, system: string, task: string, taskImages: number, private model?: string) {
    this.shadow = { system: system.length, task: task.length, taskImages, said: 0, callArgs: {}, thinking: 0, results: {}, images: 0 };
  }
  /** A real step: the parts sent and the usage the API reported. */
  real(step: number, tools: string[], parts: StepParts, u: { input: number; read: number; write: number; output: number }) {
    const tokens = u; this.recs.push({ run: this.run, step, tools, parts, tokens, estimated: false, cost: stepCost(tokens, this.model) });
  }
  /** A queue step, BEFORE it is answered: estimates what the real API would have been sent. `answer` is the answer's characters
      (words and every tool call's arguments, whole files included); call `after` with the results once the tools ran. */
  queued(step: number) {
    const priorSteps = step - 1;
    const input = partsTokens(this.shadow, priorSteps);
    // the prompt cache holds everything up to the previous step's tool results, which change on this step (their pictures are removed)
    const read = step === 1 ? 0 : Math.max(0, this.prevInput - this.prevResults);
    const write = Math.max(0, input - read);
    this.prevInput = input;
    return { input, read, write };
  }
  /** Adds the queue step's answer and results to the shadow conversation, and records the step. */
  after(step: number, est: { input: number; read: number; write: number }, answer: { said: number; calls: { name: string; chars: number }[] }, results: { name: string; chars: number; images: number }[]) {
    const s = this.shadow;
    s.said += answer.said;
    for (const c of answer.calls) s.callArgs[c.name] = (s.callArgs[c.name] ?? 0) + c.chars;
    // only the newest step keeps its pictures: the earlier ones were replaced by a short line
    s.images = results.reduce((a, r) => a + r.images, 0);
    for (const r of results) s.results[r.name] = (s.results[r.name] ?? 0) + r.chars;
    this.prevResults = tok(results.reduce((a, r) => a + r.chars, 0)) + s.images * IMAGE_TOKENS;
    const output = tok(answer.said + answer.calls.reduce((a, c) => a + c.chars, 0)) + THINK_TOKENS;
    const tokens = { ...est, output };
    this.recs.push({ run: this.run, step, tools: answer.calls.map((c) => c.name), parts: { ...s, callArgs: { ...s.callArgs }, results: { ...s.results } }, tokens, estimated: true, cost: stepCost(tokens, this.model) });
  }
  async save(label: string) {
    try { const dir = join(process.cwd(), "logs"); await mkdir(dir, { recursive: true }); await appendFile(join(dir, "build-steps.jsonl"), this.recs.map((r) => JSON.stringify({ label, ...r })).join("\n") + "\n"); } catch { /* a log that cannot be written never stops a build */ }
  }
}

/** A short table of all steps of one build: per step the tools, input, cache read/write, output and cost, then the totals and where the input came from. */
export function stepTable(recs: StepRec[]): string {
  if (!recs.length) return "";
  const k = (n: number) => `${Math.round(n / 1000)}k`;
  const rows = recs.map((r) => `${r.run} ${String(r.step).padStart(2)} | ${r.tools.join(", ").slice(0, 60) || "(report)"} | in ${k(r.tokens.input)} (read ${k(r.tokens.read)}, write ${k(r.tokens.write)}) | out ${k(r.tokens.output)} | $${r.cost.toFixed(3)}`);
  const t = recs.reduce((a, r) => ({ input: a.input + r.tokens.input, read: a.read + r.tokens.read, write: a.write + r.tokens.write, output: a.output + r.tokens.output, cost: a.cost + r.cost }), { input: 0, read: 0, write: 0, output: 0, cost: 0 });
  // where the last step's input came from: the biggest parts first
  const last = recs[recs.length - 1].parts;
  const parts: [string, number][] = [["system prompt", tok(last.system)], ["task", tok(last.task) + last.taskImages * IMAGE_TOKENS], ["AI words", tok(last.said)], ["thinking", tok(last.thinking)],
    ...Object.entries(last.callArgs).map(([n, c]) => [`calls: ${n}`, tok(c)] as [string, number]), ...Object.entries(last.results).map(([n, c]) => [`results: ${n}`, tok(c)] as [string, number]), ["pictures", last.images * IMAGE_TOKENS]];
  const est = recs.some((r) => r.estimated) ? " (ESTIMATED: queue mode, thinking assumed)" : "";
  return [`STEP LOG${est}: ${recs.length} request(s), input ${k(t.input)} (cache read ${k(t.read)}, cache write ${k(t.write)}), output ${k(t.output)}, about $${t.cost.toFixed(2)}`,
    ...rows, `Last step's input by part: ${parts.filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([n, v]) => `${n} ${k(v)}`).join(", ")}`].join("\n");
}
