/* MEASURED REBUILD, the client step: the reference's layout and motion stay, everything that is the reference's own is replaced.
   - Colours: the client's colours go into the design tokens (primary, secondary, accent); every place that used a token follows.
   - Words: every text slot is written for the client by the AI, in batches of about 90 slots, from the client's facts (their brief plus the research of
     competitors and the market, researchIndex in indexresearch.ts). The writer sees each slot's job (heading, label, button, number), its length and its
     section, and the reference's own text ONLY to understand that job: it must never reuse its words, names, prices or claims.
   - Pictures: each image slot gets a photo query from the same writer; photos come from the stock library and are made WebP at the measured size.
   The JSON is updated (content[].text, assets[].src, tokens.colors), so the editor keeps working on the client's version. */
import sharp from "sharp";
import { askAI } from "../ai";
import { findStockPhotos } from "../stockphotos";
import type { Site } from "./ir";

export type Client = { name: string; facts: string; language?: string; colors?: Partial<Record<"primary" | "secondary" | "accent" | "text" | "bg" | "dark" | "light", string>>; kind?: string };
export type ClientResult = { site: Site; images: Array<{ path: string; b64: string }>; requests: number; missing: string[]; notes: string[] };

const SYSTEM = `You write the words of ONE web page for a real business, slot by slot. The page's layout was measured from a reference site; each slot is a place for text with a job.
Rules:
- Use only the business facts given. Never invent prices, numbers, awards, reviews, names of people, addresses or claims that are not in the facts. A slot that needs a fact the business does not have (a price, a statistic, a review) gets a fitting non-numeric line instead (for a number slot: a short word such as "Daily" or "Local").
- The reference text is shown ONLY so you understand the slot's job and length. Never reuse its words, product names, brand name or facts.
- Keep each text close to the given length (chars); headings short and strong; buttons 1-3 words; labels 1-4 words.
- Same language as the facts unless a language is given. No emojis. Plain text, no markup.
- For each picture slot (ids starting with img), give a 2-5 word stock-photo search query that fits the business and the section, no brand names.
Reply with ONE JSON object only: {"<slot id>": "<text or photo query>", ...} covering every id you were given.`;

const jsonOf = (t: string): Record<string, string> => { const a = t.indexOf("{"), b = t.lastIndexOf("}"); if (a < 0 || b <= a) throw new Error("no JSON object"); return JSON.parse(t.slice(a, b + 1)); };

/** Photos a business page can use: modern stock (Pixabay, Pexels, Unsplash) first, and no black-and-white pictures (the open archives return old
   documents and historic rooms for words like "schedule" or "phone"; 15 Dec, Spotless test). */
export async function fitPhotos<T extends { content: string; credit: string }>(list: T[]): Promise<T[]> {
  const keep: Array<{ p: T; modern: boolean }> = [];
  for (const p of list) {
    try {
      const st = await sharp(Buffer.from(p.content, "base64")).resize(64, 64, { fit: "inside" }).stats();
      const [r, g, b] = st.channels; const spread = r && g && b ? Math.max(Math.abs(r.mean - g.mean), Math.abs(g.mean - b.mean), Math.abs(r.mean - b.mean)) : 0;
      if (spread < 6) continue;   // grey: an old or archive photo
      keep.push({ p, modern: /(pixabay|pexels|unsplash)\.com/i.test(p.credit) });
    } catch { /* unreadable: skip */ }
  }
  return keep.filter((x) => x.modern).map((x) => x.p);   // open-archive results (old documents, museum rooms) are left out: a wider search or a reused photo fills the place
}

export async function applyClient(site0: Site, client: Client, o: { batch?: number; photos?: boolean } = {}): Promise<ClientResult> {
  const site: Site = JSON.parse(JSON.stringify(site0)); const notes: string[] = []; const missing: string[] = []; let requests = 0;
  // 1. colours
  site.tokens.client = { ...(site.tokens.client ?? {}) }; for (const [k, v] of Object.entries(client.colors ?? {})) if (v) site.tokens.client[k] = v;
  if (client.colors?.primary) site.tokens.client.action = client.colors.primary;   // buttons take the client's main colour
  // 2. the slot list, section by section (text slots and picture slots)
  const secOf = (id: string) => id.split(".")[0];
  const typeOf = new Map(site.sections.map((s) => [s.id, s.type]));
  const lines: Array<{ id: string; line: string }> = [];
  const imgSection = new Map<string, string>(); const near = new Map<string, string[]>();
  // the words beside a picture: the text slots of the closest box around it that has a heading (a card's title and line), else the section's first heading
  const slotsIn = (n: Site["sections"][number]["root"], out: string[] = []) => { if (n.slot && site.content[n.slot]) out.push(n.slot); for (const k of n.c ?? []) slotsIn(k, out); return out; };
  const walk = (n: Site["sections"][number]["root"], sec: string, up: Site["sections"][number]["root"][]) => {
    if (n.asset && site.assets[n.asset]?.kind === "image") {
      imgSection.set(n.asset, sec);
      for (let i = up.length - 1; i >= 0; i--) { const ids = slotsIn(up[i]); const h = ids.findIndex((x) => /^h\d$/.test(site.content[x].role)); if (h >= 0) { near.set(n.asset, ids.slice(h, h + 2)); break; } }
    }
    for (const k of n.c ?? []) walk(k, sec, [...up, n]);
  };
  for (const s of site.sections) walk(s.root, s.id, []);
  for (const [id, c] of Object.entries(site.content)) { const ref = c.runs.map((r) => r.t).join("").trim(); if (!ref) continue; lines.push({ id, line: `${id} | ${typeOf.get(secOf(id)) ?? "content"} | ${c.counter ? "number" : c.role} | ${Math.max(1, ref.length)} chars | ref: ${ref.slice(0, 140).replace(/\s+/g, " ")}` }); }
  const size = o.batch ?? 90; const batches: Array<typeof lines> = []; for (let i = 0; i < lines.length; i += size) batches.push(lines.slice(i, i + size));
  const facts = `<business name="${client.name}"${client.kind ? ` kind="${client.kind}"` : ""}${client.language ? ` language="${client.language}"` : ""}>\n${client.facts.slice(0, 24_000)}\n</business>`;
  const answers: Record<string, string> = {};
  // batches run 3 at a time; the system prompt and the facts are the same for every batch (cached by the provider)
  for (let i = 0; i < batches.length; i += 3) {
    await Promise.all(batches.slice(i, i + 3).map(async (b, j) => {
      const user = `${facts}\n<slots part="${i + j + 1} of ${batches.length}">\nid | section | job | length | reference (job only)\n${b.map((x) => x.line).join("\n")}\n</slots>`;
      for (let attempt = 0; attempt < 2; attempt++) {
        requests++;
        try { const r = await askAI({ system: SYSTEM, messages: [{ role: "user", content: user }], maxTokens: 9000, tier: "main" }); Object.assign(answers, jsonOf(r.text)); return; }
        catch (e) { if (attempt === 1) notes.push(`Words part ${i + j + 1} failed: ${(e as Error).message.slice(0, 120)}`); }
      }
    }));
  }
  for (const { id } of lines) {
    const v = answers[id]; if (typeof v !== "string" || !v.trim()) { missing.push(id); continue; }
    if (site.content[id]) site.content[id].text = v.trim();
  }
  // a slot the writer missed keeps no reference words: it is emptied (the generator writes an empty element of the same size)
  for (const id of missing) if (site.content[id]) site.content[id].text = "";
  // picture queries come after the words, so each photo is searched for what the client's own text beside it says
  if (imgSection.size) {
    const besideOf = (id: string) => (near.get(id) ?? []).map((x) => site.content[x]?.text ?? "").filter(Boolean).join(" — ").slice(0, 160);
    const pl = [...imgSection].map(([id, sec]) => { const a = site.assets[id]; const b = besideOf(id); return `${id} | ${typeOf.get(sec) ?? "content"} | picture ${a.w}x${a.h}${Math.max(a.w, a.h) <= 48 ? " (small: a face or an object, not a scene)" : ""}${b ? ` | beside: ${b.replace(/\s+/g, " ")}` : ""}`; });
    const user = `${facts}\n<slots part="pictures">\nid | section | picture size | the page's words beside it\n${pl.join("\n")}\n</slots>\nFor each picture id: a 2-5 word stock-photo search query showing what the words beside it say, for this business (real people, places and work; no screens, no brand names).`;
    for (let attempt = 0; attempt < 2; attempt++) { requests++; try { const r = await askAI({ system: SYSTEM, messages: [{ role: "user", content: user }], maxTokens: 3000, tier: "main" }); Object.assign(answers, jsonOf(r.text)); break; } catch (e) { if (attempt === 1) notes.push(`Picture queries failed: ${(e as Error).message.slice(0, 120)}`); } }
  }
  // 3. pictures: one stock search per query, WebP at up to twice the measured size
  const images: ClientResult["images"] = [];
  if (o.photos !== false) {
    const byQuery = new Map<string, string[]>(); for (const id of imgSection.keys()) { const q = answers[id]?.trim(); if (q) byQuery.set(q, [...(byQuery.get(q) ?? []), id]); }
    // every photo found is kept in a pool: a picture place whose own searches find nothing still gets a photo of the same business
    const pool: { content: string; q: string }[] = [];
    const put = async (id: string, content: string, alt: string) => {
      const a = site.assets[id]; if (!a || a.src) return false;
      try {
        const w = Math.min(1600, Math.max(48, Math.round(a.w * 2))), h = Math.min(1600, Math.max(48, Math.round(a.h * 2)));
        const buf = await sharp(Buffer.from(content, "base64")).resize(w, h, { fit: "cover" }).webp({ quality: 74 }).toBuffer();
        const path = `assets/images/${id}.webp`; images.push({ path, b64: buf.toString("base64") }); a.src = path; a.alt = alt; return true;
      } catch { return false; }
    };
    // the writer's query first, then wider ones: the query without its first word, its last two words, then the client's trade
    const wider = (q: string) => { const w = q.split(/\s+/).filter(Boolean); return [...new Set([q, w.slice(1).join(" "), w.slice(-2).join(" "), client.kind ?? ""].filter((x) => x.trim().length > 2))]; };
    for (const [q, ids] of byQuery) {
      let photos: Awaited<ReturnType<typeof findStockPhotos>> = [];
      for (const tryQ of wider(q)) { try { photos = await fitPhotos(await findStockPhotos(tryQ, ids.length + 3, client.kind)); } catch { photos = []; } if (photos.length) break; }
      for (const p of photos) pool.push({ content: p.content, q });
      for (let k = 0; k < ids.length; k++) { const p = photos[k % Math.max(1, photos.length)]; if (p) await put(ids[k], p.content, answers[ids[k]] ?? q); }
    }
    let reused = 0; const leftIds = [...imgSection.keys()].filter((id) => !site.assets[id].src);
    for (let k = 0; k < leftIds.length && pool.length; k++) { const p = pool[(k * 3 + 1) % pool.length]; if (await put(leftIds[k], p.content, answers[leftIds[k]] ?? p.q)) reused++; }
    if (reused) notes.push(`${reused} picture places reuse a photo found for another place (their own search found nothing).`);
    const left = [...imgSection.keys()].filter((id) => !site.assets[id].src).length; if (left) notes.push(`${left} pictures kept a placeholder (no stock photo found at all).`);
  }
  site.project.name = client.name;
  site.report = site.report.filter((r) => !/placeholders of the same shape/.test(r)).concat(`Words written for ${client.name} in ${requests} AI requests; ${images.length} stock pictures as WebP.`);
  return { site, images, requests, missing, notes };
}
