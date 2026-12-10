/* The inspector: comparing one reference section with the site's matching section, outside the long build conversation.
   Before, compare_sections put two screenshots and both blueprints into the build agent's conversation, which by then held 200k+ tokens
   (every earlier thought, file and result), so each comparison was expensive and the agent's attention was spread over the whole history
   (it stopped comparing early). Now code measures the differences it can (sizes, ground, columns, components, motion), and a small separate
   request that sees ONLY the two pictures and those measurements returns a short, ordered fix list. The build agent gets that list. */
import { askAI, type AIImage } from "./ai";
import type { BpSection } from "./refblueprint";

const ratio = (a: number, b: number) => (Math.max(a, b) / Math.max(1, Math.min(a, b)));
const kinds = (xs: string[]) => [...new Set(xs.map((x) => x.split(/[:(]/)[0].trim().toLowerCase()).filter(Boolean))];

/** What code can measure between a reference section and the site's section. The client's own words and pictures are expected to
    differ, so only form is compared: size, ground, layout, heading style, the parts (label, lead, card groups, pictures, controls,
    buttons) and the motion kinds. Exported for tests. */
export function sectionDiff(ref: BpSection, mine: BpSection): string[] {
  const out: string[] = [];
  if (ratio(ref.h, mine.h) > 1.3) out.push(`Height: reference ${ref.h}px, yours ${mine.h}px (${mine.h > ref.h ? "taller" : "shorter"}): check spacing and how much the section holds.`);
  if (ref.dark !== mine.dark) out.push(`Ground: the reference is ${ref.dark ? "DARK" : "light"} (${ref.ground}), yours is ${mine.dark ? "dark" : "light"} (${mine.ground}).`);
  if (ref.gradient !== mine.gradient) out.push(`Ground: the reference ${ref.gradient ? "has" : "has no"} gradient; yours ${mine.gradient ? "has" : "has none"}.`);
  if (ref.layout && mine.layout && ref.layout !== mine.layout) out.push(`Layout: reference "${ref.layout}", yours "${mine.layout}".`);
  const rh = ref.heading, mh = mine.heading;
  if (rh && !mh) out.push(`Heading: the reference has a ${rh.tag.toUpperCase()} heading (${rh.size}px); yours has none.`);
  if (rh && mh) {
    if (ratio(rh.size, mh.size) > 1.2) out.push(`Heading size: reference ${rh.size}px, yours ${mh.size}px.`);
    if (rh.align !== mh.align) out.push(`Heading alignment: reference ${rh.align}, yours ${mh.align}.`);
    if (rh.accents.length && !mh.accents.length) out.push("Heading: the reference sets accent words in another style (two-tone); yours has none.");
  }
  if (ref.eyebrow && !mine.eyebrow) out.push("Label above the heading: the reference has one; yours has none.");
  if (ref.lead && !mine.lead) out.push("Lead text: the reference has a short text under or beside the heading; yours has none.");
  const rg = ref.groups.filter((g) => g.n >= 2), mg = mine.groups.filter((g) => g.n >= 2);
  for (const g of rg) {
    const near = mg.find((x) => ratio(x.w, g.w) < 1.5 && ratio(x.h, g.h) < 1.6);
    if (!near) out.push(`Repeated group: the reference has ${g.n} blocks of about ${g.w}x${g.h}px (${g.has.join(", ") || "blocks"}); yours has no group like it.`);
    else if (near.n < g.n) out.push(`Repeated group: the reference has ${g.n} blocks of about ${g.w}x${g.h}px; yours has ${near.n}.`);
  }
  if (ref.media.length > mine.media.length) out.push(`Pictures and mock-ups: the reference has ${ref.media.length}, yours ${mine.media.length}.`);
  const missC = kinds(ref.controls).filter((k) => !kinds(mine.controls).includes(k));
  if (missC.length) out.push(`Controls the reference has and yours lacks: ${missC.join(", ")}.`);
  if (ref.buttons.length > mine.buttons.length) out.push(`Buttons: the reference has ${ref.buttons.length}, yours ${mine.buttons.length}.`);
  const missM = kinds(ref.motion).filter((k) => !kinds(mine.motion).includes(k));
  if (missM.length) out.push(`Motion the reference section has and yours lacks: ${missM.join(", ")}.`);
  return out;
}

export const INSPECT_SYSTEM = `You are a strict senior design inspector. You see two pictures: LEFT is one section of a reference website, RIGHT is the same section of a new website built in its style for a different client.
The words, photos, colours and brand are the client's own and SHOULD differ. Judge only the design: composition, layout and proportions, spacing, type (size, weight, case, the two-tone heading pattern), components (cards, pills, chips, mock-ups, floating cards, controls), image shapes and corners, and visible motion cues.
Answer with at most 8 numbered fixes, the biggest difference first. Each fix names the element and exactly what to change (for example "cards: corners 24px and 16px gap, title 20px semibold under the image"), so a developer can apply it without seeing the pictures. If the section already matches, answer "MATCHES" and at most 2 small polish fixes. No praise, no summary.`;

/** One inspection: the code-measured differences, plus the focused look at both pictures. Returns the text the build agent receives. */
export async function inspectSection(o: { label: string; ref: BpSection; mine: BpSection; refText: string; mineText: string; images: AIImage[] }): Promise<{ text: string; usage?: { input: number; output: number; cached: number } }> {
  const measured = sectionDiff(o.ref, o.mine);
  const prompt = `${o.label}
REFERENCE SECTION (measured):
${o.refText}
NEW SITE SECTION (measured):
${o.mineText}
DIFFERENCES THE CODE MEASURED:
${measured.length ? measured.map((m) => `- ${m}`).join("\n") : "- none"}
Look at both pictures and give the fix list.`;
  const head = `${o.label}: inspected side by side.\nMEASURED BY CODE:\n${measured.length ? measured.map((m) => `- ${m}`).join("\n") : "- no measurable difference"}`;
  try {
    const r = await askAI({ system: INSPECT_SYSTEM, messages: [{ role: "user", content: prompt, images: o.images.slice(0, 2) }], maxTokens: 1500, tier: "main", timeoutMs: 120_000 });
    return { text: `${head}\nINSPECTOR'S FIXES (it saw both pictures):\n${r.text.trim()}\nApply the fixes that fit the client's content (edit_file), then compare again if the change was large.`, usage: r.usage };
  } catch (e) {
    return { text: `${head}\n(The inspector could not look: ${(e as Error).message.slice(0, 120)}. Use look_at_reference and look_at_site to see both.)` };
  }
}
