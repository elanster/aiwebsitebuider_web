/* One AI answer that must be a JSON object (16 Dec, Dentelle build): a reply cut off at its token limit, an empty reply or one stray quote made
   JSON.parse throw, and the whole step was skipped ("Pages not built: Unexpected end of JSON input", "Photo check did not run"). Here the answer
   is read leniently (code fences and text around the object ignored) and, if it still is not a JSON object, asked once more with twice the room. */
import { askAI } from "../ai";

type Ask = Parameters<typeof askAI>[0];

/** The JSON object in a model's answer, or null when there is none. */
export function readJSON<T = Record<string, unknown>>(text: string): T | null {
  const t = (text ?? "").replace(/```(?:json)?/gi, "");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { const v = JSON.parse(t.slice(a, b + 1)); return v && typeof v === "object" && !Array.isArray(v) ? (v as T) : null; } catch { return null; }
}

/** Asks for a JSON object; a second try (more room, a plain reminder) when the first answer is cut off or not JSON. Throws only after both. */
export async function askJSON<T = Record<string, unknown>>(opts: Ask): Promise<{ value: T; requests: number }> {
  const first = await askAI(opts);
  const v1 = first.truncated ? null : readJSON<T>(first.text);
  if (v1) return { value: v1, requests: 1 };
  const again = await askAI({ ...opts, maxTokens: opts.maxTokens * 2,
    system: `${opts.system}\nYour reply must be ONE valid JSON object and nothing else: double quotes around every key and string, quotes inside text escaped, no comments, no trailing commas, no text before or after it.` });
  const v2 = readJSON<T>(again.text);
  if (v2) return { value: v2, requests: 2 };
  throw new Error(again.truncated ? "the AI's answer was cut off twice" : (again.text ?? "").trim() ? "the AI's answer was not JSON twice" : "the AI gave an empty answer twice");
}
