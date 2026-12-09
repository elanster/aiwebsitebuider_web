import { budgetFor } from "./pageplan";

/* What a "Build like Claude" run is likely to cost and how long it takes, worked out before it starts, and what a finished run actually used.
   Everything here is deterministic and deliberately on the cautious side: the person should be pleasantly surprised, not billed more than the screen said. */

export type BuildEstimate = { pages: number; steps: number; minutes: { low: number; high: number }; tokens: { input: number; output: number };
  cost: { low: number; high: number; currency: "USD"; known: boolean }; basis: string };
/** cacheWrite: input written to the prompt cache (1.25x the input price). batch: the part of the usage sent through the Batch API (half price). */
export type Usage = { input: number; output: number; cached: number; calls: number; cacheWrite?: number; /** the part of cacheWrite kept for an hour (2x the input price) */ cacheWrite1h?: number; batch?: Omit<Usage, "batch"> };

/** US dollars per million tokens: input, output, and input read back from the prompt cache. These are list prices as best known when this was written;
    new models and price changes are covered by AI_PRICE_INPUT / AI_PRICE_OUTPUT / AI_PRICE_CACHED_INPUT. The first matching prefix wins. */
const PRICES: { prefix: string; input: number; output: number; cached: number }[] = [
  { prefix: "claude-opus", input: 5, output: 25, cached: 0.5 },
  { prefix: "claude-sonnet", input: 3, output: 15, cached: 0.3 },
  { prefix: "claude-haiku", input: 1, output: 5, cached: 0.1 },
  { prefix: "gemini-2.5-pro", input: 1.25, output: 10, cached: 0.31 },
  { prefix: "gemini-2.5-flash", input: 0.3, output: 2.5, cached: 0.075 },
];

type Price = { input: number; output: number; cached: number };
const num = (v: string | undefined) => { const n = Number(v); return v !== undefined && v !== "" && Number.isFinite(n) && n >= 0 ? n : undefined; };

/** The price per million tokens for a model, or null when it is not known. The env overrides apply to whatever model is in use, so a new model can be priced without a code change. */
export function priceOf(model?: string): Price | null {
  const m = (model ?? "").toLowerCase(); const base = PRICES.find((p) => m.startsWith(p.prefix));
  const i = num(process.env.AI_PRICE_INPUT), o = num(process.env.AI_PRICE_OUTPUT), c = num(process.env.AI_PRICE_CACHED_INPUT);
  if (!base && i === undefined && o === undefined) return null;
  const input = i ?? base?.input ?? 0, output = o ?? base?.output ?? 0;
  // a cache read is about a tenth of the input price when no cache price is given
  return { input, output, cached: c ?? (base && i === undefined ? base.cached : input * 0.1) };
}

const cents = (n: number) => Math.round(n * 100) / 100;
const usd = (n: number) => `$${n.toFixed(2)}`;
const whole = (n: number) => Math.round(n).toLocaleString("en-US");

/** The cost in dollars: input not read from the cache at the full price, cached input at the cache price, output at the output price. */
const costOf = (p: Price, input: number, cached: number, output: number, cacheWrite = 0, cacheWrite1h = 0) => ((Math.max(0, input - cached - cacheWrite) * p.input) + ((cacheWrite - cacheWrite1h) * p.input * 1.25) + (cacheWrite1h * p.input * 2) + (cached * p.cached) + (output * p.output)) / 1_000_000;
/** What a run really cost: cache writes at 1.25x, and the part sent through the Batch API at half of everything. */
export const usageCost = (p: Price, u: Usage) => costOf(p, u.input, u.cached, u.output, u.cacheWrite ?? 0, u.cacheWrite1h ?? 0) - (u.batch ? costOf(p, u.batch.input, u.batch.cached, u.batch.output, u.batch.cacheWrite ?? 0, u.batch.cacheWrite1h ?? 0) / 2 : 0);

/* THE FORMULA
   steps    : the budget claudebuild gives the run (budgetFor, same CLAUDE_MODE_STEPS / CLAUDE_MODE_MINUTES base). A typical run uses 55% to 85% of it.
   minutes  : the same 55% to 85% of the minutes budget.
   input    : every step re-sends the whole conversation, so each step reads TASK (the big prompt, ~12k tokens, +6k with skills, +1.5k per product screen)
              plus HISTORY (the conversation so far, ~40k on average over a run, + ~0.4k per image). 85% of that is a cache read (cheap), 15% is new or re-written (full price).
   output   : 1.5k tokens per step at the low end, 6k at the high end (a step that writes a whole page is the high end).
   cost     : low = low steps with low output; high = high steps with high output. The headline token numbers are the midpoint. */
const TASK_TOKENS = 12_000, SKILLS_TOKENS = 6_000, SCREEN_TOKENS = 1_500, HISTORY_TOKENS = 40_000, IMAGE_TOKENS = 400, CACHED_SHARE = 0.85;
const OUT_LOW = 1_500, OUT_HIGH = 6_000, USE_LOW = 0.55, USE_HIGH = 0.85;

export function estimateBuild(o: { pages: number; screens?: number; images?: number; hasSkills?: boolean; model?: string }): BuildEstimate {
  const pages = Math.max(1, Math.floor(o.pages) || 1);
  const b = budgetFor(pages, { steps: Number(process.env.CLAUDE_MODE_STEPS) || 60, minutes: Number(process.env.CLAUDE_MODE_MINUTES) || 40 });
  const lowSteps = Math.max(1, Math.round(b.steps * USE_LOW)), highSteps = Math.max(lowSteps + 1, Math.round(b.steps * USE_HIGH));
  const perStepIn = TASK_TOKENS + (o.hasSkills ? SKILLS_TOKENS : 0) + Math.max(0, o.screens ?? 0) * SCREEN_TOKENS + HISTORY_TOKENS + Math.min(60, Math.max(0, o.images ?? 0)) * IMAGE_TOKENS;
  const midSteps = (lowSteps + highSteps) / 2;
  const tokens = { input: Math.round(midSteps * perStepIn), output: Math.round(midSteps * ((OUT_LOW + OUT_HIGH) / 2)) };
  const p = priceOf(o.model);
  const at = (steps: number, outPerStep: number) => { const inp = steps * perStepIn; return costOf(p!, inp, inp * CACHED_SHARE, steps * outPerStep); };
  const low = p ? cents(at(lowSteps, OUT_LOW)) : 0, high = p ? cents(at(highSteps, OUT_HIGH)) : 0;
  const minutes = { low: Math.max(1, Math.round(b.minutes * USE_LOW)), high: Math.max(2, Math.round(b.minutes * USE_HIGH)) };
  const basis = `About ${lowSteps} to ${highSteps} steps for ${pages} page${pages === 1 ? "" : "s"}, taking roughly ${minutes.low} to ${minutes.high} minutes (the build is stopped at ${b.steps} steps or ${b.minutes} minutes). `
    + `Each step re-reads the whole conversation, about ${whole(perStepIn / 1000)}k tokens, most of it from the cache. `
    + (p ? `${usd(low)} to ${usd(high)} at ${usd(p.input)} / ${usd(p.output)} per million input / output tokens; this is an estimate, and the real cost can differ.`
        : `The price of ${o.model ? `the model "${o.model}"` : "this model"} is not known, so no cost is shown. Set AI_PRICE_INPUT and AI_PRICE_OUTPUT (dollars per million tokens) to see one.`);
  return { pages, steps: b.steps, minutes, tokens, cost: { low, high, currency: "USD", known: !!p }, basis };
}

/** One plain line for the build notes: what the run really used. Cost is left out when the model's price is not known. */
export function formatUsage(u: Usage | undefined, model?: string): string {
  if (!u) return "AI usage was not recorded for this run.";
  const p = priceOf(model);
  const cost = p && u.calls > 0 ? `, about ${usd(usageCost(p, u))}` : "";
  const cache = u.cached > 0 ? ` (${whole(u.cached)} read from cache)` : "";
  const batch = u.batch?.calls ? `; ${whole(u.batch.calls)} of the requests at the half Batch price` : "";
  return `AI used: ${whole(u.calls)} request${u.calls === 1 ? "" : "s"}, ${whole(u.input)} input tokens${cache}, ${whole(u.output)} output tokens${cost}${batch}`;
}
