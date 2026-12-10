/* READY ICONS. An AI drawing icons from scratch made them rough (a croissant that looked like an umbrella). This is one matching set of
   line icons, all drawn on the same 48 x 48 grid with the same stroke, that every builder copies instead of drawing its own. They take
   the text colour (currentColor), so they follow any site's palette; one accent part per icon can be filled with the site's accent. */

export const ICONS: Record<string, string> = {
  cup: '<path d="M9 18h24v10a10 10 0 0 1-10 10h-4A10 10 0 0 1 9 28z"/><path d="M33 21h3a5 5 0 0 1 0 10h-3"/><path d="M17 6c-2 3 2 5 0 8M24 6c-2 3 2 5 0 8"/>',
  croissant: '<g transform="rotate(-18 24 26)"><path d="M6 36C6 20 15 10 24 10s18 10 18 26c-4-5-10-8-18-8S10 31 6 36z"/><path d="M15 15c3 5 4 10 4 14M24 10v18M33 15c-3 5-4 10-4 14"/><path d="M6 36c-1 2 0 4 2 4M42 36c1 2 0 4-2 4"/></g>',
  bread: '<path d="M6 30c0-9 8-14 18-14s18 5 18 14v6H6z"/><path d="M16 22l3 6M24 20l3 6M32 22l3 6"/>',
  cake: '<path d="M8 38V24h32v14z"/><path d="M8 30c4 3 8 3 12 0s8-3 12 0 6 2 8 0"/><path d="M24 24v-8M24 9c-2 2-2 4 0 5 2-1 2-3 0-5z"/>',
  bag: '<path d="M10 16h28l-3 26H13z"/><path d="M18 16v-3a6 6 0 0 1 12 0v3"/><path d="M24 34s-6-3.5-6-7.5a3 3 0 0 1 6-1 3 3 0 0 1 6 1c0 4-6 7.5-6 7.5z"/>',
  dining: '<path d="M14 6v12a4 4 0 0 0 4 4v20M18 6v12M22 6v12a4 4 0 0 1-4 4"/><path d="M34 42V6c-4 3-6 9-6 15h6"/>',
  clock: '<circle cx="24" cy="24" r="17"/><path d="M24 14v10l7 5"/>',
  pin: '<path d="M24 43s-13-12-13-22a13 13 0 0 1 26 0c0 10-13 22-13 22z"/><circle cx="24" cy="21" r="4.5"/>',
  phone: '<path d="M14 6h7l3 9-5 3a24 24 0 0 0 11 11l3-5 9 3v7a4 4 0 0 1-4 4C21 38 10 27 10 10a4 4 0 0 1 4-4z"/>',
  mail: '<rect x="6" y="11" width="36" height="26" rx="4"/><path d="M7 13l17 13 17-13"/>',
  calendar: '<rect x="7" y="10" width="34" height="31" rx="4"/><path d="M7 19h34M16 6v8M32 6v8M15 27h4M23 27h4M31 27h4M15 33h4M23 33h4"/>',
  people: '<circle cx="17" cy="17" r="6"/><path d="M6 40c0-7 5-12 11-12s11 5 11 12"/><circle cx="33" cy="19" r="5"/><path d="M30 29c6 0 12 4 12 11"/>',
  music: '<path d="M18 36V10l20-4v26"/><circle cx="13" cy="36" r="5"/><circle cx="33" cy="32" r="5"/>',
  leaf: '<path d="M10 38C10 20 22 8 40 8c0 18-12 30-30 30z"/><path d="M10 38L28 20"/>',
  heart: '<path d="M24 40S6 29 6 17a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 12-18 23-18 23z"/>',
  sparkle: '<path d="M24 4l4 13 13 4-13 4-4 13-4-13-13-4 13-4z"/>',
  check: '<path d="M8 25l10 10 22-22"/>',
  arrow: '<path d="M8 24h32M28 12l12 12-12 12"/>',
  wifi: '<path d="M6 18a26 26 0 0 1 36 0M12 25a17 17 0 0 1 24 0M18 32a8 8 0 0 1 12 0"/><circle cx="24" cy="38" r="1.5"/>',
  star: '<path d="M24 6l5.5 11.5L42 19l-9 8.5 2.5 12.5L24 34l-11.5 6L15 27.5 6 19l12.5-1.5z"/>',
  home: '<path d="M6 22L24 7l18 15"/><path d="M11 19v21h26V19"/><path d="M20 40V28h8v12"/>',
  user: '<circle cx="24" cy="16" r="8"/><path d="M8 42c0-9 7-15 16-15s16 6 16 15"/>',
  lock: '<rect x="9" y="21" width="30" height="21" rx="4"/><path d="M15 21v-6a9 9 0 0 1 18 0v6"/><circle cx="24" cy="31" r="2.5"/>',
  shield: '<path d="M24 5l16 6v12c0 10-7 17-16 20C15 40 8 33 8 23V11z"/><path d="M17 24l5 5 9-10"/>',
  key: '<circle cx="15" cy="24" r="8"/><path d="M23 24h19M35 24v7M42 24v5"/>',
  chart: '<path d="M7 7v34h34"/><path d="M14 32l8-9 6 5 11-14"/>',
  bars: '<path d="M7 41h34"/><rect x="10" y="26" width="7" height="15" rx="1.5"/><rect x="21" y="16" width="7" height="25" rx="1.5"/><rect x="32" y="8" width="7" height="33" rx="1.5"/>',
  pie: '<path d="M24 7a17 17 0 1 0 17 17H24z"/><path d="M30 5a17 17 0 0 1 13 13H30z"/>',
  trend: '<path d="M6 34l12-12 8 8 16-18"/><path d="M32 12h10v10"/>',
  coin: '<circle cx="24" cy="24" r="17"/><path d="M29 17c-1-2-3-3-5-3-3 0-5 1.5-5 4s2 3.500 5 4.500 5 2 5 4.500-2 4-5 4c-2.500 0-4.500-1-5.500-3M24 10v4M24 34v4"/>',
  card: '<rect x="5" y="10" width="38" height="28" rx="4"/><path d="M5 19h38M12 30h8"/>',
  receipt: '<path d="M11 5h26v38l-5-3-4 3-4-3-4 3-4-3-5 3z"/><path d="M17 15h14M17 22h14M17 29h8"/>',
  wallet: '<path d="M7 14a4 4 0 0 1 4-4h24v8"/><rect x="7" y="14" width="34" height="26" rx="4"/><circle cx="33" cy="27" r="2.500"/>',
  cart: '<path d="M5 8h6l5 22h22l4-16H13"/><circle cx="19" cy="39" r="3"/><circle cx="35" cy="39" r="3"/>',
  tag: '<path d="M6 25V8a2 2 0 0 1 2-2h17l17 17-19 19z"/><circle cx="15" cy="15" r="3"/>',
  gift: '<rect x="7" y="19" width="34" height="8" rx="2"/><path d="M10 27v14h28V27M24 19v22"/><path d="M24 19c-5 0-9-2-9-6s5-5 9 2c4-7 9-6 9-2s-4 6-9 6z"/>',
  truck: '<path d="M4 12h26v22H4z"/><path d="M30 20h8l6 7v7H30"/><circle cx="14" cy="36" r="4"/><circle cx="36" cy="36" r="4"/>',
  box: '<path d="M7 15l17-8 17 8v18l-17 8-17-8z"/><path d="M7 15l17 8 17-8M24 23v18"/>',
  globe: '<circle cx="24" cy="24" r="17"/><path d="M7 24h34M24 7c-6 5-8 11-8 17s2 12 8 17c6-5 8-11 8-17s-2-12-8-17z"/>',
  cloud: '<path d="M14 36a9 9 0 0 1-1-18 12 12 0 0 1 23 3 7.500 7.500 0 0 1-1 15z"/>',
  server: '<rect x="7" y="8" width="34" height="13" rx="3"/><rect x="7" y="27" width="34" height="13" rx="3"/><path d="M14 14.500h2M14 33.500h2M33 14.500h4M33 33.500h4"/>',
  database: '<ellipse cx="24" cy="12" rx="15" ry="6"/><path d="M9 12v24c0 3.300 6.700 6 15 6s15-2.700 15-6V12"/><path d="M9 24c0 3.300 6.700 6 15 6s15-2.700 15-6"/>',
  code: '<path d="M16 15L6 24l10 9M32 15l10 9-10 9M27 9l-6 30"/>',
  terminal: '<rect x="5" y="9" width="38" height="30" rx="4"/><path d="M13 19l7 6-7 6M24 32h10"/>',
  laptop: '<rect x="9" y="11" width="30" height="21" rx="3"/><path d="M4 38h40l-3-6H7z"/>',
  mobile: '<rect x="14" y="5" width="20" height="38" rx="4"/><path d="M21 37h6"/>',
  camera: '<path d="M6 16a3 3 0 0 1 3-3h6l3-5h12l3 5h6a3 3 0 0 1 3 3v21a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z"/><circle cx="24" cy="26" r="8"/>',
  image: '<rect x="6" y="8" width="36" height="32" rx="4"/><circle cx="17" cy="19" r="3.500"/><path d="M6 34l10-9 8 7 7-6 11 9"/>',
  play: '<circle cx="24" cy="24" r="17"/><path d="M20 16l13 8-13 8z"/>',
  chat: '<path d="M7 10h34v22H22l-9 8v-8H7z"/><path d="M15 19h18M15 25h11"/>',
  bell: '<path d="M12 34V21a12 12 0 0 1 24 0v13l3 4H9z"/><path d="M20 42a4 4 0 0 0 8 0"/>',
  search: '<circle cx="21" cy="21" r="13"/><path d="M31 31l11 11"/>',
  settings: '<circle cx="24" cy="24" r="6"/><path d="M24 5v6M24 37v6M5 24h6M37 24h6M10.500 10.500l4 4M33.500 33.500l4 4M37.500 10.500l-4 4M14.500 33.500l-4 4"/>',
  bolt: '<path d="M27 4L10 27h12l-2 17 18-24H26z"/>',
  rocket: '<path d="M24 5c8 4 12 12 11 22l-6 5H19l-6-5C12 17 16 9 24 5z"/><circle cx="24" cy="19" r="3.500"/><path d="M13 27l-6 8 8-2M35 27l6 8-8-2M20 38l4 6 4-6"/>',
  target: '<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="10"/><circle cx="24" cy="24" r="3"/>',
  award: '<circle cx="24" cy="19" r="12"/><path d="M16 29l-4 14 12-6 12 6-4-14"/>',
  thumb: '<path d="M6 21h8v21H6z"/><path d="M14 23l8-16c4 0 6 3 5 7l-1 6h13a3 3 0 0 1 3 4l-3 15a4 4 0 0 1-4 3H14"/>',
  book: '<path d="M24 11c-4-4-12-5-18-4v31c6-1 14 0 18 4 4-4 12-5 18-4V7c-6-1-14 0-18 4z"/><path d="M24 11v31"/>',
  pen: '<path d="M7 41l3-10L33 8l7 7-23 23z"/><path d="M28 13l7 7"/>',
  briefcase: '<rect x="6" y="14" width="36" height="26" rx="4"/><path d="M17 14v-4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M6 26h36"/>',
  tools: '<path d="M30 6a9 9 0 0 0-7 12L7 34a4 4 0 0 0 7 7l16-16a9 9 0 0 0 12-8l-6 5-5-2-2-5z"/>',
  car: '<path d="M7 29l4-11a4 4 0 0 1 4-3h18a4 4 0 0 1 4 3l4 11v8H7z"/><circle cx="15" cy="30" r="2"/><circle cx="33" cy="30" r="2"/><path d="M10 37v4M38 37v4"/>',
  bed: '<path d="M5 38V10M5 29h38v9M43 29v-7a5 5 0 0 0-5-5H21v12"/><circle cx="13" cy="22" r="4"/>',
  paw: '<circle cx="14" cy="21" r="4"/><circle cx="22" cy="12" r="4"/><circle cx="32" cy="12" r="4"/><circle cx="39" cy="22" r="4"/><path d="M24 25c-6 0-12 7-10 12 2 4 7 2 10 2s8 2 10-2c2-5-4-12-10-12z"/>',
  sun: '<circle cx="24" cy="24" r="8"/><path d="M24 5v6M24 37v6M5 24h6M37 24h6M10.500 10.500l4 4M33.500 33.500l4 4M37.500 10.500l-4 4M14.500 33.500l-4 4"/>',
  moon: '<path d="M38 28A15 15 0 0 1 20 10a15 15 0 1 0 18 18z"/>',
  drop: '<path d="M24 6C17 16 12 22 12 29a12 12 0 0 0 24 0c0-7-5-13-12-23z"/>',
  flame: '<path d="M24 5c2 8 11 12 11 23a11 11 0 0 1-22 0c0-5 3-8 5-10 0 4 2 6 4 6 0-7-2-12 2-19z"/>',
  mountain: '<path d="M4 38L18 14l8 13 5-7 13 18z"/><circle cx="34" cy="11" r="3"/>',
  tree: '<path d="M24 5l-12 17h7L10 34h28L29 22h7z"/><path d="M24 34v9"/>',
  plane: '<path d="M43 8L5 22l13 5 5 13z"/><path d="M18 27L43 8"/>',
  link: '<path d="M21 27a8 8 0 0 0 11 0l7-7a8 8 0 0 0-11-11l-3 3"/><path d="M27 21a8 8 0 0 0-11 0l-7 7a8 8 0 0 0 11 11l3-3"/>',
  download: '<path d="M24 6v24M14 22l10 10 10-10M8 40h32"/>',
  upload: '<path d="M24 32V8M14 18L24 8l10 10M8 40h32"/>',
  layers: '<path d="M24 6L5 16l19 10 19-10z"/><path d="M5 24l19 10 19-10M5 32l19 10 19-10"/>',
  grid: '<rect x="7" y="7" width="14" height="14" rx="2"/><rect x="27" y="7" width="14" height="14" rx="2"/><rect x="7" y="27" width="14" height="14" rx="2"/><rect x="27" y="27" width="14" height="14" rx="2"/>',
  refresh: '<path d="M39 20A15 15 0 0 0 11 15M9 8v8h8"/><path d="M9 28a15 15 0 0 0 28 5M39 40v-8h-8"/>',
  eye: '<path d="M3 24s8-14 21-14 21 14 21 14-8 14-21 14S3 24 3 24z"/><circle cx="24" cy="24" r="6"/>',
  smile: '<circle cx="24" cy="24" r="17"/><path d="M16 28c2 4 5 6 8 6s6-2 8-6"/><circle cx="18" cy="20" r="1" fill="currentColor"/><circle cx="30" cy="20" r="1" fill="currentColor"/>',
  flag: '<path d="M10 43V6M10 8h26l-5 8 5 8H10"/>',
  compass: '<circle cx="24" cy="24" r="17"/><path d="M30 18l-4 10-10 4 4-10z"/>',
  scissors: '<circle cx="13" cy="13" r="5"/><circle cx="13" cy="35" r="5"/><path d="M17 16l24 20M17 32L41 12"/>',
  stethoscope: '<path d="M12 6v14a8 8 0 0 0 16 0V6M10 6h4M26 6h4M20 28v4a8 8 0 0 0 16 0v-3"/><circle cx="36" cy="25" r="4"/>',
  dumbbell: '<path d="M14 15v18M34 15v18M8 19v10M40 19v10M14 24h20"/>',
  wrench: '<path d="M32 7a10 10 0 0 0-9 14L7 37a4 4 0 0 0 5 5l16-16a10 10 0 0 0 14-9l-7 5-6-2-2-6z"/>',
  mic: '<rect x="17" y="5" width="14" height="23" rx="7"/><path d="M10 22a14 14 0 0 0 28 0M24 36v7M17 43h14"/>',
  handshake: '<path d="M4 20l9-8 10 4M44 20l-9-8-9 3"/><path d="M13 12l-9 8 9 9 8 6M35 12l9 8-9 9-7 5"/><path d="M23 16l-6 5a3 3 0 0 0 4 4l5-3 8 8"/>',
};

export const iconSvg = (name: string, cls = "ic") => ICONS[name] ? `<svg class="${cls}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>` : "";

/** What a builder is told: use these, copy them exactly, never draw icons freehand. */
export const ICON_TEXT = `READY ICONS (one matching hand-drawn-style set; use these, copied exactly, whenever a section needs an icon or a small drawing; never draw icons freehand, and never use emoji). Each is the inside of <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">...</svg>; size it with CSS (40 to 120px), colour it with the text colour, and you may give one part fill:var(--accent):
${Object.entries(ICONS).map(([k, v]) => `- ${k}: ${v}`).join("\n")}`;

/** Decorative vectors: shapes for backgrounds, underlines and dividers, and how to make any icon or drawing animate. Appended to ICON_TEXT for every builder. */
export const VECTOR_ART: Record<string, string> = {
  edgeWave: '<svg class="edge" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M0 40C180 80 360 0 560 30s380 60 560 20 260-40 320-20V90H0z"/></svg>',
  edgeHill: '<svg class="edge" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M0 90C400 6 1040 6 1440 90z"/></svg>',
  edgeTilt: '<svg class="edge" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M0 90L1440 20V90z"/></svg>',
  edgeDouble: '<svg class="edge" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M0 60C240 10 480 10 720 50S1200 90 1440 20V90H0z"/></svg>',
  edgeScallop: '<svg class="edge" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M0 50Q180 10 360 50T720 50T1080 50T1440 50V90H0z"/></svg>',
  blob: '<svg viewBox="0 0 200 200" aria-hidden="true"><path fill="currentColor" d="M44 -52C57 -40 67 -26 71 -9C75 8 72 27 61 41C50 55 31 64 11 68C-9 72 -31 70 -47 59C-62 48 -71 29 -73 10C-75 -10 -68 -31 -55 -44C-41 -57 -20 -63 -2 -61C16 -59 31 -64 44 -52Z" transform="translate(100 100)"/></svg>',
  squiggle: '<svg viewBox="0 0 200 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M3 12c10-12 20 12 30 0s20 12 30 0 20 12 30 0 20 12 30 0 20 12 30 0 14 6 14 6"/></svg>',
  underline: '<svg viewBox="0 0 220 14" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" aria-hidden="true"><path d="M4 9c40-6 80-7 110-4s70 2 102 0"/></svg>',
  circleScribble: '<svg viewBox="0 0 200 80" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M100 6C50 4 6 20 8 42s52 32 100 30 86-14 84-36S150 4 100 6z"/></svg>',
  starburst: '<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M50 2l7 25 21-15-8 25 25-3-21 15 21 15-25-3 8 25-21-15-7 25-7-25-21 15 8-25-25 3 21-15-21-15 25 3-8-25 21 15z"/></svg>',
  arrowDoodle: '<svg viewBox="0 0 120 60" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 48C30 10 70 6 112 28M92 14l20 14-24 8"/></svg>',
  dotsGrid: '<svg viewBox="0 0 80 80" aria-hidden="true"><g fill="currentColor">' + Array.from({ length: 25 }, (_, i) => `<circle cx="${8 + (i % 5) * 16}" cy="${8 + Math.floor(i / 5) * 16}" r="2.5"/>`).join("") + '</g></svg>',
  ringsConcentric: '<svg viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="100" cy="100" r="30"/><circle cx="100" cy="100" r="55"/><circle cx="100" cy="100" r="80"/><circle cx="100" cy="100" r="98"/></svg>',
};

export const VECTOR_TEXT = `READY VECTORS AND ANIMATION FOR ICONS AND DRAWINGS (use them when the reference has line drawings, doodles, soft shapes or moving backgrounds; copy them exactly and set the colour with the text colour):
${Object.entries(VECTOR_ART).map(([k, v]) => `- ${k}: ${v}`).join("\n")}
- Behind a section, place one blob or ringsConcentric absolutely (z-index:0, pointer-events:none, large, color: var(--accent) at opacity .08 to .18) and keep the content above it. Put squiggle or underline under one key word of a heading (position:absolute under the word, color accent). Use arrowDoodle between a short note and a button.
- DECORATION, read from the blueprint of EVERY reference section and copied for any kind of site:
  * "small drawings (stickers)": add_stickers with the same subjects (an unnamed one: say what the screenshot shows), the look that suits the site (sticker, flat or line), placed where the blueprint says (by the heading, a picture corner, an edge), at the size it gives, with the kit's data-float. Never more than the reference has.
  * "top edge" / "bottom edge": the section joins the next with a shape. Use an edge vector above (edgeWave, edgeHill, edgeTilt, edgeDouble, edgeScallop), position:absolute at the section's top (rotate 180deg for a top edge) or bottom, width 100%, the height given, color = the ground of the section it flows into; vary the shape between sections as the reference does.
  * "SHAPED WINDOW": the picture or video is not a box or a circle. Put it in a wrapper (position:absolute, on the side the blueprint says, bleeding off that edge and the top when it says so) and cut it with a mask: -webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 100 100%27 preserveAspectRatio=%27none%27%3E%3Cpath d=%27M22 0H100V100H52C30 100 34 86 22 76 6 62 20 46 10 32 2 18 10 4 22 0Z%27/%3E%3C/svg%3E") 0 0/100% 100% no-repeat; mask: the same. Flip it (transform:scaleX(-1) on the wrapper, and back on the content) for a window on the left.
  * Drawing style: "line drawing in #hex" means a one-colour doodle: add_stickers look "line" with that colour from your palette; "filled" means look "sticker" or "flat".
  * "a coloured shape behind it" on repeated cards: put a blob or a soft rounded shape in a tint of the accent behind each card's picture or top.
  * An inner reference page that opens with a WIDE picture is a banner: give that page a banner with a photo or art behind the title (dark overlay for white text), and its drawings and edge too.
  * "moving background": copy every one. A drawing that floats: data-float="bob" (or sway, spin for one that turns, pulse for one that pulses). A large layer or shape that floats or turns: the same data-float on that layer, slow. Colours that drift: data-aurora or data-mesh. "a drawn canvas": the kit's data-waves, data-lines, data-particles or data-mesh, whichever looks closest in the screenshot. An SVG that animates itself: a data-draw drawing or a CSS keyframe loop on it. Everything that loops stops for prefers-reduced-motion (the kit does this).
  * Motion for decoration: edges stay still, banners may scale slowly in (data-scrub="scale 1.08 1").
- Make any icon or vector draw itself: add data-draw to the <svg> (data-draw="slow" for a longer draw). Make a row of icons draw one after the other with data-stagger on the row plus data-draw on each svg.
- Icon hover life: on a card, add transition:transform .3s to the icon and transform:translateY(-3px) rotate(-4deg) on the card's :hover.
- Moving backgrounds (no carousel needed): data-aurora (turning colour fields), data-floaters (drifting rings, plus signs, dots), data-gridmove (sliding grid, or data-gridmove="dots"), data-rays (turning light), data-particles (joined dots), data-mesh (colour mesh), and <div data-waves></div> as a flowing divider between sections. Use one or two per page on hero, closing and feature sections, never on every section.`;

/** Completeness: the client deletes what they do not want, so the site must show every section, picture and background the reference has. */
export const SAMPLE_TEXT = `SAMPLE CONTENT AND COMPLETENESS. The reference is the target: build EVERY section it has, in its order, with its layout, its pictures and its background treatment. The client deletes a section they do not want; they must never have to ask for one that is missing.
- Real client facts first. Where the brief gives nothing for a section, fill it with generic, plausible sample content (a sample plan, an example quote, an example step) and mark every such block with the attribute data-sample plus one small visible tag <span class="sample-tag">Sample</span>. Never put a made-up number, a named person or a named company in a block that is not marked.
- Third-party names (a logo strip or "works with" row of other companies' products, payment or messaging apps, customer logos, press names) are claims about the client's real integrations or customers. Unless the brief names them, the whole strip is sample content: mark the strip with data-sample and one "Sample" tag, and prefer generic labels ("Payments", "Messaging") over real brand names.
- Pictures: each picture the reference shows gets a picture. Use a listed photo if one fits; otherwise a product mockup built from the ui- classes, a ready icon at large size, a ready vector (blob, rings, dotsGrid) or a soft gradient panel. Never leave an empty box or a grey rectangle.
- Backgrounds: copy every background the reference shows (section tones, dark bands, gradients, grids, glows, colour fields) using the section background colours and the kit's data-aurora, data-mesh, data-gridmove, data-rays, data-floaters, data-particles and data-waves; do not leave the page flat white.
- Grain: where the reference has a grainy or noisy colour field, build it as real texture: an inline SVG feTurbulence noise layer over two or three strong colour fields (radial gradients), opacity about .25 to .4, never a flat fill.
- Giant wordmark (a huge brand name under the footer): give it line-height 1 or more, padding-bottom of at least .15em and no overflow:hidden on its box, so the bottom of the letters is never cut.
- Motion density: every section heading, card, row, picture and list gets a data-reveal or sits in a data-stagger container; the reference's motion count is the target, so a page with only a few moving elements is unfinished.
- Photos: where the reference shows a photograph, use a listed photo; if none fits, say so in the notes rather than leaving it out silently.`;
