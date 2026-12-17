import { safeFetch, sniffImage } from "./netguard";

/* Free photos to fill the gap when a client did not upload their own pictures. Openverse needs no API key and its
   search can be filtered to CC0 (public domain) results, so nothing here needs attribution to be used legally —
   credit.txt still names the photographer as a courtesy. Never used for a client who gave their own photos: those
   always come first (see refbuild.ts), these only fill in what is still missing. If the search fails for any
   reason, the website is still generated without a real photo there (SVG/CSS decoration) rather than failing. */

const API = "https://api.openverse.org/v1/images/";
const UA = "ElansterCMS-StockPhotos/1.0 (fills image gaps in AI-generated websites with free, CC0 photos)";
const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

/* Which photos may be used. The photo search does not judge pictures, so every result is checked by its own title and tags.
   For EVERY kind of site, anything adult, suggestive, about gambling, weapons, violence or the occult is refused, and so is anything showing people in pain or
   distress (illness, injury, grief): a clinic or care site must look calm, never shown with someone suffering. For a church the rules are stricter: alcohol, parties,
   fashion and similar are refused as well, and the title or tags must name something a church website would show (a church or chapel, worship, prayer, a congregation,
   a choir, stained glass…). A photo that fails is skipped, never used. */
export const UNSAFE_ANY = /(sex|nude|naked|nudity|lingerie|underwear|bikini|swimsuit|topless|cleavage|erotic|porn|adult|nsfw|fetish|boudoir|escort|glamou?r|burlesque|stripper|casino|gambl|poker|weapon|\bgun\b|rifle|blood|violen|war\b|corpse|dead|skull|satan|devil|occult|witch|demon|zombie|horror|sensual|seduc)/i;
/** People in pain or distress: never shown on a site, whatever it sells. */
export const DISTRESS = /(\bpain(ful)?\b|\bhurt|injur|wound|bruis|bandage|syringe|\bsick|\bill(ness)?\b|disease|cancer|patient|bedridden|hospital bed|surgery|\bcry(ing)?\b|\btears?\b|sobbing|suffer|distress|anguish|grief|mourning|funeral|depress|anxiety|trauma|abuse|addict|overdose|starv|famine|refugee|homeless|victim|disaster)/i;
/** Extra words refused only for a church site. */
const UNSAFE_CHURCH_EXTRA = /(\bmodel(s|ing)?\b|\bbar\b|\bpub\b|beer|wine|cocktail|alcohol|vodka|whisk(e)?y|party|nightclub|cigar|smok(e|ing)|knife|tattoo|halloween|hell\b|fashion|beauty|lips|kiss|bride|wedding dress|dating)/i;
/** The full list a church site is held to (kept as a named export for older callers). */
export const UNSAFE = new RegExp(UNSAFE_ANY.source + "|" + UNSAFE_CHURCH_EXTRA.source, "i");
export const CHURCH_WORDS = /(church|cathedral|chapel|abbey|basilica|minster|worship|congregation|sanctuary|\bpews?\b|altar|choir|prayer|\bpray|bible|hymn|stained glass|\bcross\b|steeple|spire|parish|sunday|baptis|communion|christian|clergy|priest|pastor|\bnave\b|monaster|cloister|nativity|candles?|rosary|vicar|bell tower|crucifix)/i;
const FOOD_KIND = /restaurant|trattoria|pizzeria|bistro|cafe|café|coffee|bakery|bar\b|pub\b|diner|kitchen|catering|food/i;
const FOOD_WORDS = /(restaurant|trattoria|pizz|pasta|food|dish|meal|kitchen|chef|cook|table|dining|dinner|lunch|breakfast|cafe|café|coffee|bread|bak|wine|plate|menu|terrace|bistro)/i;
const FOOD_OFF = /(cinema|theatre|theater|former|demolish|ruin|abandon|derelict|sign\b|signage|neon sign|logo|car park|parking|construction)/i;
const HEALTH_KIND = /clinic|physio|dental|dentist|medical|health|therap|doctor|surgery|pharmac|osteopath|chiropract|optician|care home/i;
const HEALTH_OFF = /(military|air force|\barmy\b|\bnavy\b|marine|soldier|veteran|combat|field hospital|fraxel|cosmetic|botox|laser|tattoo|\b1[5-9]\d\d\b|engraving|painting|lithograph|etching|antique|historic|museum|spurzheim|phrenolog)/i;
const CHURCH_KIND = /church|chapel|cathedral|worship|christian|ministry|parish/i;
const OFF_TOPIC = /(sleep|asleep|\bnap\b|ukraine|russia|\bwar\b|refugee|funeral|grave|tomb|monument|memorial|cemetery|ruin|derelict|abandon|concert|\bband\b|guitar|festival|\bstage\b|nightclub|\bdj\b|athlet|sport|football|soccer|agricultur|usda|politic|protest|riot|celebrity|actor|actress|singer|rapper)/i;
type PhotoItem = { title?: string; tags?: { name?: string }[] };
/** Is this search result fit for a site of the given kind? The church rules (extra refusals, must show something churchy) apply only when `kind` (else the query) is a church. */
export function photoOkFor(query: string, item: PhotoItem, kind?: string): boolean {
  const title = item.title ?? ""; const tags = (item.tags ?? []).map((t) => t.name ?? "");
  const text = title + " " + tags.join(" ");
  if (UNSAFE_ANY.test(text) || DISTRESS.test(text)) return false;
  // a clinic is shown as a calm, present-day place: no military medicine, no cosmetic treatments, no old paintings or engravings
  if (HEALTH_KIND.test(kind ?? query) && HEALTH_OFF.test(text)) return false;
  if (FOOD_KIND.test(kind ?? query) && (FOOD_OFF.test(text) || !FOOD_WORDS.test(text))) return false;
  if (!CHURCH_KIND.test(kind ?? query)) return true;
  if (UNSAFE_CHURCH_EXTRA.test(text)) return false;
  // for a church the TITLE must name something a church shows, or at least two different tags must; and it must not be about something else
  if (OFF_TOPIC.test(text)) return false;
  return CHURCH_WORDS.test(title) || new Set(tags.filter((t) => CHURCH_WORDS.test(t)).map((t) => t.toLowerCase())).size >= 2;
}
/** Same check as photoOkFor, deciding church-or-not from the query alone (the older call). */
export function photoOk(query: string, item: PhotoItem): boolean { return photoOkFor(query, item); }

/** `thumb` (base64, small) and `title` let an AI builder SEE what it got and drop an off-subject picture. */
export type StockPhoto = { path: string; content: string; b64: true; credit: string; title?: string; thumb?: string; thumbType?: "image/png" | "image/jpeg" | "image/webp" };

/** `kind` (the site's kind of business) decides which safety rules apply; leave it out to decide from the query. */
export const DRAWN = /\b(ai[- ]?generated|ai[- ]art|generative|midjourney|stable[- ]diffusion|dall[- ]?e|illustrat\w*|cartoon\w*|anime|manga|drawing|drawn|painting|painted|watercolou?r|digital[- ]art|render(?:ed|ing)?|3d|cgi|clip[- ]?art|vector|sketch\w*|comic\w*|artwork)\b/i;

export const NOT_PHOTO = /\b(museum|exhibit\w*|screenshot|screen ?shot|second ?life|virtual|in-?world|video ?game|gaming|minecraft|map|atlas|poster|flyer|logo|diagram|chart|infographic|statue|sculpture|monument|coin|stamp|manuscript|engraving|lithograph|etching|document|newspaper|locomotive|railway|train car|ca\. ?1\d{3}|1[0-8]\d\d)\b/i;

/** An art gallery, museum or craft shop is ABOUT paintings, statues and exhibits: the "drawn" and "museum" refusals below would throw out every useful picture for it. */
export const ART_KIND = /\b(art|gallery|museum|exhibition|paintings?|sculpture|handicrafts?|crafts?|artisans?|carvings?)\b/i;
type Cand = { url: string; thumbnail?: string; creator?: string; title?: string; foreign_landing_url?: string; tags?: { name?: string }[]; license: string };
const J = async <T>(url: string, headers: Record<string, string> = {}): Promise<T | null> => { try { const r = await fetch(url, { headers: { "User-Agent": UA, accept: "application/json", ...headers }, signal: AbortSignal.timeout(12_000) }); return r.ok ? ((await r.json()) as T) : null; } catch { return null; } };

/** Free-photo sources, tried together and interleaved so one platform never fills the page alone. Openverse and Wikimedia Commons need no key;
    Pexels, Pixabay and Unsplash switch on when PEXELS_API_KEY, PIXABAY_API_KEY or UNSPLASH_ACCESS_KEY is set (each is a free key). Only pictures that
    may be used on a business site without asking (CC0 / public domain / the platform's own free licence) are taken. */
export async function photoCandidates(query: string): Promise<Cand[]> {
  const q = query.slice(0, 100);
  const sources: Promise<Cand[]>[] = [
    (async () => { const j = await J<{ results?: Cand[] }>(`${API}?${new URLSearchParams({ q, license: "cc0", mature: "false", page_size: "20", category: "photograph" })}`); return (j?.results ?? []).map((x) => ({ ...x, license: "CC0 (public domain)" })); })(),
    (async () => {
      const j = await J<{ query?: { pages?: Record<string, { title?: string; imageinfo?: { thumburl?: string; url?: string; extmetadata?: Record<string, { value?: string }> }[] }> } }>(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", generator: "search", gsrnamespace: "6", gsrsearch: `${q} filetype:bitmap`, gsrlimit: "20", prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "1600", origin: "*" })}`);
      return Object.values(j?.query?.pages ?? {}).flatMap((p) => { const i = p.imageinfo?.[0]; const lic = i?.extmetadata?.LicenseShortName?.value ?? ""; if (!i?.thumburl || !/^(cc0|public domain|pd\b|cc[- ]?zero)/i.test(lic)) return []; return [{ url: i.thumburl, title: (p.title ?? "").replace(/^File:/, "").replace(/\.\w+$/, ""), creator: (i.extmetadata?.Artist?.value ?? "").replace(/<[^>]*>/g, "").slice(0, 60) || "Wikimedia Commons", foreign_landing_url: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title ?? "")}`, tags: [], license: lic }]; });
    })(),
  ];
  const pexels = process.env.PEXELS_API_KEY, pixabay = process.env.PIXABAY_API_KEY, unsplash = process.env.UNSPLASH_ACCESS_KEY;
  if (pexels) sources.push((async () => { const j = await J<{ photos?: { src?: { large2x?: string; large?: string }; photographer?: string; alt?: string; url?: string }[] }>(`https://api.pexels.com/v1/search?${new URLSearchParams({ query: q, per_page: "60", orientation: "landscape" })}`, { Authorization: pexels }); return (j?.photos ?? []).map((p) => ({ url: p.src?.large2x ?? p.src?.large ?? "", title: p.alt, creator: p.photographer, foreign_landing_url: p.url, tags: [], license: "Pexels licence (free to use)" })); })());
  if (pixabay) sources.push((async () => { const j = await J<{ hits?: { largeImageURL?: string; user?: string; tags?: string; pageURL?: string }[] }>(`https://pixabay.com/api/?${new URLSearchParams({ key: pixabay, q, image_type: "photo", per_page: "60", safesearch: "true", orientation: "horizontal" })}`); return (j?.hits ?? []).map((p) => ({ url: p.largeImageURL ?? "", title: p.tags, creator: p.user, foreign_landing_url: p.pageURL, tags: (p.tags ?? "").split(",").map((n) => ({ name: n.trim() })), license: "Pixabay licence (free to use)" })); })());
  if (unsplash) sources.push((async () => { const j = await J<{ results?: { urls?: { regular?: string }; user?: { name?: string }; alt_description?: string; links?: { html?: string } }[] }>(`https://api.unsplash.com/search/photos?${new URLSearchParams({ query: q, per_page: "60", orientation: "landscape", content_filter: "high" })}`, { Authorization: `Client-ID ${unsplash}` }); return (j?.results ?? []).map((p) => ({ url: p.urls?.regular ?? "", title: p.alt_description ?? "", creator: p.user?.name, foreign_landing_url: p.links?.html, tags: [], license: "Unsplash licence (free to use)" })); })());
  const lists = (await Promise.all(sources)).map((l) => l.filter((c) => c.url));
  const mixed: Cand[] = []; for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) mixed.push(l[i]);
  return mixed;
}

/* OLD PHOTOS (14 Dec): "modern house exterior" returned a 1930s car factory, an opera house in Cairo and a cathedral, from photo archives. A business site shows
   today, so archive photos (Wikimedia, Flickr) come after modern stock photos, and historic subjects are skipped unless the site is about heritage itself. */
const HISTORIC = /\b(1[5-9]\d\d|old|former|historic|heritage|cathedral|palace|castle|abbey|ruins?|museum|antique|vintage|medieval|victorian|colonial|opera house|monument|memorial|temple plan|floor plan of|painting|oil on canvas|fresco|saint|st\.? (paul|peter|mary|john)|the conversion of|madonna|veronese|workshop of|temple|church|parish|chapel|mosque|mrs|britannic|nypl|\(loc\)|library of congress|carr[eè]re|hopi|\d{4}-\d{2}-\d{2}[_ ]\d|img_\d|dsc_?\d|vitruvius|elevations|high street)\b/i;
const HERITAGE_KIND = /church|chapel|heritage|history|museum|tour|travel|wedding venue|castle/i;
const ARCHIVE = /(wikimedia\.org|flickr\.com)/i;
const MODERN = /(pixabay\.com|pexels\.com|unsplash\.com)/i;
// concept graphics with words, arrows or symbols on them read as clip art in a photo frame (14 Dec Kora build 4: SKILLS, PLAN DO CHECK ACT, road arrows)
const CONCEPT = /\b(concepts?|conceptual|symbols?|signs?|words?|text|letters?|arrows?|graphics?|illustrations?|chalk(board)?|3d|render(ing)?|icons?|puzzles?|maze|clip ?art|vectors?|infographics?|diagrams?)\b/i;
// logos and screenshots from the open archives (14 Dec Kora build 5: "L.E.K. Consulting", "Google Workspace Marketplace"): a photo frame shows a photo, never
// another company's mark. Archive PNGs are almost always logos, diagrams or screenshots, and a title with no lower-case word is a name, not a subject.
const BRANDED = (c: { title?: string; url: string; foreign_landing_url?: string }) => { const t = (c.title ?? "").replace(/\.(png|jpe?g|svg|webp)$/i, "").replace(/^file:/i, ""); return /\b(logo|logos|wordmark|screenshot|screen shot|marketplace|trademark|brand ?mark|banner ad)\b/i.test(t) || (ARCHIVE.test(`${c.foreign_landing_url ?? ""} ${c.url}`) && (/\.png(\?|$)/i.test(c.url) || (t.length > 0 && !/\b[a-z]{3,}\b/.test(t)))); };
/* photos from public archives that are never right for a business site unless the search asks for them (15 Dec: the gym got soldiers for "personal trainer coaching"): uniforms, war, weapons, police, protests */
// an animal is never a spa's, a gym's or a firm's own photo unless the search names one (15 Dec: a cat tagged "slippers" for "spa robe and slippers")
// a picture with no subject (a blurred backdrop, a blank mock-up to put your own text on) is never a business's own photo (15 Dec: green bokeh, a blank calendar)
const EMPTY = /\b(bokeh|mock-?up|blank|copy ?space|wallpaper|lettering|typography|handwrit\w*)\b/i;   // only words that always mean "no subject" or "words in it": stock tags add "background" or "text" to ordinary photos; the photo check (an AI that sees the photo) catches the rest
// with "no people", the work that is always shown on a person's hands or body is refused too (a manicure in gloves, a hand holding flowers)
const HANDS_AT_WORK = /\b(manicur\w*|pedicur\w*|nail art|gloves?|bouquet|holding|waxing|tattoo\w*)\b/i;
const ANIMAL = /\b(cats?|kittens?|kitty|dogs?|pupp(y|ies)|pets?|birds?|horses?|cows?|animals?|wildlife|insects?|frogs?|guinea pigs?|rabbits?|hamsters?|fish|monkeys?|squirrels?)\b/i;
export const OFF_TRADE = /\b(military|army|soldiers?|troops?|marines?|navy|naval|air force|airmen|sailors?|veterans? day|cadets?|national guard|war|combat|weapons?|guns?|rifles?|police|protests?|riot|funeral|prison|inmates?|camouflage|uniformed|sergeant|deployed|deployment|base camp|usaf|usmc|dvids)\b/i;
const CLICHE = /\b(headsets?|call cent(er|re)|telemarket\w*|customer support agents?|helpdesk|operators? smiling|market stalls?|bazaar|handshake over)\b/i;

/* people in a photo, by its own title and tags (15 Dec: "spa" photos for a template whose people must be replaced came back as a woman on a massage table) */
const PEOPLE = /\b(wom[ae]n|m[ae]n|girls?|boys?|lad(y|ies)|guys?|person|people|human|portrait|face|faces|model|bride|groom|couple|child(ren)?|kids?|baby|hands?|feet|foot|legs?|body|skin|beauty salon client|client|customer|massage therapist|therapist|selfie)\b/i;
// photo hosts that still said "too many requests" after waiting: skipped for a minute, so the other sources are tried at once
const busy = new Set<string>(); setInterval(() => busy.clear(), 60_000).unref?.();
export async function findStockPhotos(query: string, count: number, kind?: string, o: { noPeople?: boolean } = {}): Promise<StockPhoto[]> {
  const out: StockPhoto[] = [];
  try {
    const art = ART_KIND.test(kind ?? query);
    // the search engines rank loosely: try the results whose title and tags name the most query words first
    // mood words (dark, night, moody, soft light) say how a photo should feel, not what it shows: stock tags almost never carry them, so they are
    // neither searched for nor needed as a match (15 Dec: a dark page put "dark" in every search, nothing matched and one cactus photo filled 110 places)
    const MOOD = /^(dark|darker|night|nighttime|moody|low|key|lowkey|light|lights|lit|soft|calm|minimal|simple|warm|cool|black|evening|dim|subtle|clean|quiet|background)$/;
    query = query.replace(/\bcolour/gi, "color").replace(/\bgrey\b/gi, "gray").split(/\s+/).filter((w) => !MOOD.test(w.toLowerCase().replace(/[^a-z]/g, ""))).join(" ").trim() || query;
    const words = query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !/^(the|and|for|with|small|new|our|your|on|in|at)$/.test(w));   // the backslashes were lost once and no tag ever matched (a frog for "workplaces", 14 Dec)
    const hits = (c: Cand) => { const t = `${c.title ?? ""} ${(c.tags ?? []).map((x) => x.name ?? "").join(" ")}`.toLowerCase(); return words.filter((w) => t.includes(w)).length; };
    const oldOk = HERITAGE_KIND.test(`${kind ?? ""} ${query}`);
    const ranked = (await photoCandidates(query)).filter((c) => oldOk || !HISTORIC.test(`${c.title ?? ""} ${(c.tags ?? []).map((x) => x.name ?? "").join(" ")}`))
      // 14 Dec (Kora build): a consulting firm got headset call-centre shots and a market stall from the open archives. Modern stock (Pixabay, Pexels, Unsplash)
      // now ranks before the open archives at an equal match, and stock clichés that read as the wrong trade are dropped unless the query asks for them
      .filter((c) => { const t = `${c.title ?? ""} ${(c.tags ?? []).map((x) => x.name ?? "").join(" ")}`; if (o.noPeople && (!t.trim() || PEOPLE.test(t))) return false; if (ANIMAL.test(t) && !ANIMAL.test(query + " " + (kind ?? ""))) return false; if (EMPTY.test(t) && !EMPTY.test(query)) return false; if (o.noPeople && HANDS_AT_WORK.test(t)) return false; return !(OFF_TRADE.test(t + " " + (c.creator ?? "") + " " + (c.foreign_landing_url ?? "")) && !OFF_TRADE.test(query)) && !(CLICHE.test(t) && !CLICHE.test(query)) && !(CONCEPT.test(t) && !CONCEPT.test(query)) && !BRANDED(c); })
      .map((c, i) => ({ c, i, h: hits(c) - (ARCHIVE.test(`${c.foreign_landing_url ?? ""} ${c.url}`) ? 2 : 0) - (MODERN.test(`${c.foreign_landing_url ?? ""} ${c.url}`) ? 0 : 0.5) })).sort((a, b) => b.h - a.h || a.i - b.i).map((x) => x.c);
    for (const item of ranked) {
      if (out.length >= count) break;
      try { if (busy.has(new URL(item.url ?? "").host)) continue; } catch { /* checked below */ }
      if (!item.url || !photoOkFor(query, item, kind)) continue;
      // a photo whose title and tags share no word with the search is off-subject (a guinea pig for "studios architecture", 14 Dec)
      if (words.length && hits(item) < (words.length >= 3 ? 2 : 1) && (item.title || item.tags?.length)) continue;   // one shared word is not enough ("slippers" on a cat)
      // "photograph" results still include AI pictures and drawings (a cartoon café slipped into a build): a site needs real photos
      if (!art && (DRAWN.test(item.title ?? "") || (item.tags ?? []).some((t) => DRAWN.test(t.name ?? "")))) continue;
      // nor things that are never a business's own photo: a museum exhibit, a screenshot of a virtual world, a map, a poster (a "Private events"
      // search returned a train museum and a Second Life screenshot). A map, screenshot or logo is still refused for an art site.
      const label = `${item.title ?? ""} ${(item.tags ?? []).map((t) => t.name ?? "").join(" ")}`;
      if (art ? /\b(screenshot|screen ?shot|second ?life|virtual|video ?game|minecraft|map|atlas|flyer|logo|diagram|chart|infographic|coin|stamp|manuscript|document|newspaper)\b/i.test(label) : NOT_PHOTO.test(label)) continue;
      try {
        // a photo site that says "too many requests" (429) is waited for and asked again, twice, instead of every photo being skipped (15 Dec:
        // Pixabay refused all downloads after a day of test builds and every swap came back empty)
        let img = await safeFetch(item.url, { maxBytes: 6_000_000, timeoutMs: 10_000, httpsOnly: true });
        for (let w = 0; w < 2 && !img.ok && (img as unknown as { status?: number }).status === 429; w++) { await new Promise((r) => setTimeout(r, 2500 * (w + 1))); img = await safeFetch(item.url, { maxBytes: 6_000_000, timeoutMs: 10_000, httpsOnly: true }); }
        if (!img.ok) { if ((img as unknown as { status?: number }).status === 429) busy.add(new URL(item.url).host); continue; }
        const type = sniffImage(img.buf); if (!type || !(type in EXT)) continue;
        // a small preview for the AI to look at: the source's own thumbnail, else the photo itself when it is already small
        let thumb: string | undefined, thumbType: StockPhoto["thumbType"];
        if (item.thumbnail) { try { const t = await safeFetch(item.thumbnail, { maxBytes: 400_000, timeoutMs: 8_000, httpsOnly: true }); const tt = t.ok ? sniffImage(t.buf) : null; if (tt && tt in EXT) { thumb = t.buf.toString("base64"); thumbType = tt as StockPhoto["thumbType"]; } } catch { /* no preview; the photo is still usable */ } }
        if (!thumb && img.buf.length <= 400_000) { thumb = img.buf.toString("base64"); thumbType = type as StockPhoto["thumbType"]; }
        out.push({
          path: `images/stock-${out.length + 1}.${EXT[type]}`, content: img.buf.toString("base64"), b64: true, title: (item.title ?? "").slice(0, 120) || undefined, thumb, thumbType,
          credit: `"${(item.title ?? "Untitled").slice(0, 120)}" by ${(item.creator ?? "unknown").slice(0, 60)}, ${item.license}${item.foreign_landing_url ? ` — ${item.foreign_landing_url}` : ""}`,
        });
      } catch { /* this one didn't download cleanly; try the next result instead of failing the whole search */ }
    }
  } catch { /* stock photos are a nice-to-have: a search failure must never fail the whole generation */ }
  return out;
}

/* CUT-OUT PICTURES: a subject with no background (a croissant, a coffee cup, a flower pot), as a transparent PNG, for designs that float objects
   over the page (a bakery hero with pastries around the heading). Only free pictures that may be used without asking (CC0 / public domain) from
   Openverse and Wikimedia Commons; never from "free PNG" sites, whose pictures are often copied. Each one is checked, not trusted: it must really be
   transparent around the edges and show one solid subject, then it is trimmed to the subject and made at most 900 px. */
export async function findCutouts(query: string, count: number): Promise<StockPhoto[]> {
  const out: StockPhoto[] = [];
  try {
    const sharp = (await import("sharp")).default;
    const q = query.slice(0, 80);
    const words = q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !/^(png|the|and|with|transparent|isolated|background|cutout|cut|out)$/.test(w));
    const lists = await Promise.all([
      (async () => { const j = await J<{ results?: Cand[] }>(`${API}?${new URLSearchParams({ q, license: "cc0", mature: "false", page_size: "30", extension: "png" })}`); return (j?.results ?? []).map((x) => ({ ...x, license: "CC0 (public domain)" })); })(),
      (async () => {
        const j = await J<{ query?: { pages?: Record<string, { title?: string; imageinfo?: { thumburl?: string; extmetadata?: Record<string, { value?: string }> }[] }> } }>(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", generator: "search", gsrnamespace: "6", gsrsearch: `${q} filemime:image/png`, gsrlimit: "30", prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "1000", origin: "*" })}`);
        return Object.values(j?.query?.pages ?? {}).flatMap((p) => { const i = p.imageinfo?.[0]; const lic = i?.extmetadata?.LicenseShortName?.value ?? ""; if (!i?.thumburl || !/^(cc0|public domain|pd\b|cc[- ]?zero)/i.test(lic)) return []; return [{ url: i.thumburl, title: (p.title ?? "").replace(/^File:/, "").replace(/\.\w+$/, ""), creator: (i.extmetadata?.Artist?.value ?? "").replace(/<[^>]*>/g, "").slice(0, 60) || "Wikimedia Commons", foreign_landing_url: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title ?? "")}`, tags: [], license: lic }]; });
      })(),
      // Pixabay (free key, free for business use) has the most high-quality cut-outs; its PNG files keep their transparency. Cartoons, mascots and
      // vector drawings are left out, and pictures labelled as AI-made come after real ones.
      (async () => {
        const key = process.env.PIXABAY_API_KEY; if (!key) return [] as Cand[];
        const seen = new Set<string>(); const all: (Cand & { ai: boolean })[] = [];
        for (const term of [`${q} transparent background`, `${q} isolated png`, q]) {
          const j = await J<{ hits?: { largeImageURL?: string; previewURL?: string; tags?: string; user?: string; pageURL?: string; type?: string }[] }>(`https://pixabay.com/api/?${new URLSearchParams({ key, q: term.slice(0, 100), image_type: "all", per_page: "60", safesearch: "true" })}`);
          for (const h of j?.hits ?? []) {
            const url = h.largeImageURL ?? ""; if (!/\.png$/i.test(url) || seen.has(url) || /vector/i.test(h.type ?? "")) continue;
            if (/\b(cartoon|mascot|clip ?art|vector|drawing|anime|chibi|kawaii|emoji|icon|pattern|wallpaper|scrapbook\w*|frame|border)\b/i.test(h.tags ?? "")) continue;
            seen.add(url); all.push({ url, thumbnail: h.previewURL, title: (h.tags ?? "").split(",").slice(0, 4).join(",").trim(), creator: h.user, foreign_landing_url: h.pageURL, tags: (h.tags ?? "").split(",").map((n) => ({ name: n.trim() })), license: "Pixabay licence (free to use)", ai: /ai generated/i.test(h.tags ?? "") });
          }
        }
        return [...all.filter((x) => !x.ai), ...all.filter((x) => x.ai)] as Cand[];
      })(),
    ]);
    // Pixabay first (best cut-outs), then the CC0 sources
    lists.unshift(lists.pop()!);
    const mixed: Cand[] = []; for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length && l[i].url) mixed.push(l[i]);
    let tried = 0;
    for (const item of mixed) {
      if (out.length >= count || tried >= 24) break;
      if (!photoOkFor(query, item)) continue;
      const label = `${item.title ?? ""} ${(item.tags ?? []).map((t) => t.name ?? "").join(" ")}`;
      if (/\b(logo|icon|map|flag|diagram|chart|coat of arms|emblem|symbol|text|font|screenshot|cartoon|clip[- ]?art|vector|animation|branded|ornament\w*|smiling|happy|face|character|cute)\b/i.test(label) || DRAWN.test(label)) continue;
      // the search engines rank loosely ("croissant" returned a space station): the picture's own title or tags must name every word of the subject
      const low = label.toLowerCase();
      if (!words.every((w) => low.includes(w.slice(0, Math.max(4, w.length - 1))))) continue;
      tried++;
      try {
        const img = await safeFetch(item.url, { maxBytes: 5_000_000, timeoutMs: 10_000, httpsOnly: true });
        if (!img.ok || sniffImage(img.buf) !== "image/png") continue;
        const meta = await sharp(img.buf).metadata(); if (!meta.hasAlpha || (meta.width ?? 0) < 200 || (meta.height ?? 0) < 200) continue;
        // look at it small: the border must be see-through (a real cut-out, not a photo saved as PNG) and the subject must fill a fair part
        const { data, info } = await sharp(img.buf).ensureAlpha().resize(48, 48, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
        const a = (x: number, y: number) => data[(y * info.width + x) * info.channels + 3];
        let edge = 0, clear = 0, solid = 0;
        for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const v = a(x, y); if (x === 0 || y === 0 || x === 47 || y === 47) { edge++; if (v < 24) clear++; } if (v > 200) solid++; }
        const fill = solid / (48 * 48);
        if (clear / edge < 0.85 || fill < 0.12 || fill > 0.8) continue;
        const png = await sharp(img.buf).trim({ threshold: 1 }).resize(900, 900, { fit: "inside", withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer();
        const thumb = await sharp(png).resize(240, 240, { fit: "inside" }).flatten({ background: "#e8e2da" }).png().toBuffer();
        out.push({ path: `images/cutout-${out.length + 1}.png`, content: png.toString("base64"), b64: true, title: (item.title ?? "").slice(0, 120) || undefined, thumb: thumb.toString("base64"), thumbType: "image/png",
          credit: `"${(item.title ?? "Untitled").slice(0, 120)}" by ${(item.creator ?? "unknown").slice(0, 60)}, ${item.license}${item.foreign_landing_url ? ` — ${item.foreign_landing_url}` : ""}` });
      } catch { /* not a usable cut-out; try the next */ }
    }
  } catch { /* cut-outs are a nice-to-have: never fail the build */ }
  return out;
}
