import { withAgent } from "./ai";
import { StoppedError, jobSignal } from "./aijob";

/* Running the team build's agents at the same time (MULTI-AGENT-FLOW §2, §4 implementation notes):
   - every agent runs as itself (withAgent), so each AI call it makes is counted under its name in the build's cost report;
   - an agent has a wall-clock limit (90 s by default) and one retry; a slow or failed agent never blocks the others: its part falls back to
     the plan's default and is flagged in the result;
   - the provider's rate limit is respected with a plain counter (no new dependency): `limiter(6)` wraps the AI call itself, so an agent
     that makes several calls, or agents nested in agents, can never deadlock the pool;
   - a person pressing Stop ends every agent at once (StoppedError is never retried or replaced by a fallback). */

export type AgentRun<T> = { agent: string; ok: boolean; value?: T; fallback: boolean; error?: string; ms: number; attempts: number };
export type AgentTask<T> = { agent: string; run: () => Promise<T>; fallback?: () => T; timeoutMs?: number; retries?: number };

export class AgentTimeout extends Error { constructor(agent: string, ms: number) { super(`${agent} took longer than ${Math.round(ms / 1000)} s`); this.name = "AgentTimeout"; } }

/** At most `n` of the wrapped calls run at once; the rest wait their turn in order. */
export function limiter(n: number) {
  let active = 0; const waiting: (() => void)[] = [];
  const next = () => { if (active < n && waiting.length) { active++; waiting.shift()!(); } };
  const limit = <T>(fn: () => Promise<T>): Promise<T> => new Promise<T>((resolve, reject) => {
    waiting.push(() => { fn().then(resolve, reject).finally(() => { active--; next(); }); });
    next();
  });
  return Object.assign(limit, { get active() { return active; }, get waiting() { return waiting.length; } });
}

const withTimeout = <T>(p: Promise<T>, ms: number, agent: string): Promise<T> => {
  let t: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([p, new Promise<never>((_, rej) => { t = setTimeout(() => rej(new AgentTimeout(agent, ms)), ms); })]).finally(() => clearTimeout(t));
};
const stopped = (e: unknown) => e instanceof StoppedError || !!jobSignal()?.aborted;

/** Runs one agent: its own name for the cost report, a time limit, `retries` more attempts (1 by default), then its fallback if it has one. */
export async function runAgent<T>(task: AgentTask<T>): Promise<AgentRun<T>> {
  // queue mode (AI_PROVIDER=queue): a person or an assistant answers each request by hand, so an agent waits as long as the queue does; a retry
  // after a short limit would only put the same request in the queue twice
  const queue = process.env.AI_PROVIDER?.toLowerCase() === "queue";
  const t0 = Date.now(); const ms = queue ? Math.max(task.timeoutMs ?? 0, ((Number(process.env.AI_QUEUE_TIMEOUT_MIN) || 45) + 1) * 60_000) : task.timeoutMs ?? 90_000; const tries = queue ? 1 : 1 + Math.max(0, task.retries ?? 1);
  let err: unknown;
  for (let i = 0; i < tries; i++) {
    try { const value = await withTimeout(withAgent(task.agent, task.run), ms, task.agent); return { agent: task.agent, ok: true, value, fallback: false, ms: Date.now() - t0, attempts: i + 1 }; }
    catch (e) { if (stopped(e)) throw e instanceof StoppedError ? e : new StoppedError(); err = e; }
  }
  const error = (err as Error)?.message?.slice(0, 300) ?? String(err);
  if (task.fallback) { try { return { agent: task.agent, ok: false, value: task.fallback(), fallback: true, error, ms: Date.now() - t0, attempts: tries }; } catch { /* the fallback itself failed: reported below */ } }
  return { agent: task.agent, ok: false, fallback: false, error, ms: Date.now() - t0, attempts: tries };
}

/** Runs independent agents at the same time and waits for all of them (none can sink the others). `onDone` reports each as it finishes, for
    the build's progress screen. */
export async function runAgents<T>(tasks: AgentTask<T>[], o: { onDone?: (r: AgentRun<T>) => void } = {}): Promise<AgentRun<T>[]> {
  return Promise.all(tasks.map(async (t) => { const r = await runAgent(t); o.onDone?.(r); return r; }));
}

/** A one-line summary per agent for the build notes: "banner ok 42 s; images fell back after 2 tries (timeout)". */
export const runsText = (rs: AgentRun<unknown>[]) => rs.map((r) => `${r.agent} ${r.ok ? "ok" : r.fallback ? "used its fallback" : "failed"} ${Math.round(r.ms / 100) / 10} s${r.attempts > 1 ? ` (${r.attempts} tries)` : ""}${r.error && !r.ok ? ` [${r.error.slice(0, 80)}]` : ""}`).join("; ");
