import type { SectionVariant } from "./sections";
/* Pack B: animated, visibly different contact, events, news, call-to-action, how-it-works, FAQ and pricing designs, each driven by the motion kit's data attributes. */

const V = (name: string, fallback: string) => `var(--${name}, ${fallback})`;
const bg = V("background", "#fff"), surface = V("surface", "#f6f6f6"), text = V("text", "#101828"), muted = V("muted", "#667085"),
  border = V("border", "#e4e7ec"), primary = V("primary", "#2563eb"), accent = V("accent", "#2563eb");
const DARK = `color-mix(in srgb, ${primary} 22%, #0b0f14)`;
const TINT = `color-mix(in srgb, ${primary} 8%, ${bg})`;
const PIC = `color-mix(in srgb, ${primary} 16%, ${surface})`;
const PAD = "padding:clamp(56px,8vw,112px) 24px";
const W1 = "rgba(255,255,255,.74)", WLINE = "rgba(255,255,255,.18)", WGLASS = "rgba(255,255,255,.07)";

/** One section with the standard padding and a centred wrapper. `attrs` go on the section tag (e.g. data-mesh). */
const sec = (style: string, inner: string, max = 1200, attrs = "") =>
  `<section${attrs ? " " + attrs : ""} style="${PAD};${style}">\n  <div style="max-width:${max}px;margin:0 auto">${inner}</div>\n</section>`;
/** The exact placeholder picture pattern the CMS fills; motion attributes go after the style. */
const pic = (css: string, extra = "", label = "picture") =>
  `<div role="img" aria-label="Placeholder ${label}" style="background:${PIC};${css}"${extra ? " " + extra : ""}></div>`;
const kick = (t: string, css = "") => `<p style="margin:0 0 14px;font-size:13px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${accent};${css}">${t}</p>`;
const h2w = (t: string, css = "") => `<h2 data-words style="margin:0;font-size:clamp(30px,4.6vw,56px);line-height:1.05;letter-spacing:-.02em;${css}">${t}</h2>`;
const h2p = (t: string, css = "") => `<h2 style="margin:0;font-size:clamp(28px,4vw,48px);line-height:1.08;letter-spacing:-.015em;${css}">${t}</h2>`;
const btn = (label: string, href: string, css = "", extra = "") =>
  `<a href="${href}"${extra ? " " + extra : ""} style="display:inline-flex;align-items:center;gap:8px;padding:14px 26px;border-radius:999px;background:${primary};color:#fff;text-decoration:none;font-weight:600;${css}">${label}</a>`;
const link = (label: string, href: string, color = primary) =>
  `<a href="${href}" style="color:${color};font-weight:600;text-decoration:none;border-bottom:1px solid currentColor;padding-bottom:2px">${label}</a>`;
const lede = (t: string, css = "") => `<p style="margin:16px 0 0;color:${muted};font-size:clamp(16px,1.4vw,18px);line-height:1.6;max-width:560px;${css}">${t}</p>`;
const tab = (id: string, n: number, label: string, on: boolean) =>
  `<button type="button" role="tab" id="${id}-t${n}" aria-controls="${id}-p${n}" aria-selected="${on ? "true" : "false"}">${label}</button>`;
const panel = (id: string, n: number, inner: string, css = "") => `<div role="tabpanel" id="${id}-p${n}" aria-labelledby="${id}-t${n}" style="padding-top:28px;${css}">${inner}</div>`;
/** Pill-style tabs, scoped to one design. */
const pillTabs = (cls: string) => `<style>.${cls} [role=tablist]{border:0;gap:8px}.${cls} [role=tab]{border:1px solid ${border};border-radius:999px;margin:0;padding:9px 18px;color:${text}}.${cls} [role=tab][aria-selected=true]{background:${primary};border-color:transparent;color:#fff}</style>`;
const inputCss = (dark: boolean) => dark
  ? `padding:13px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.24);background:rgba(255,255,255,.06);color:#fff;font:inherit`
  : `padding:13px 14px;border-radius:12px;border:1px solid ${border};background:${bg};color:${text};font:inherit`;
const field = (label: string, input: string, dark = false) =>
  `<label style="display:grid;gap:6px;font-size:14px;font-weight:600;${dark ? "color:rgba(255,255,255,.86)" : ""}">${label}${input}</label>`;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/* ---------------------------------------------------------------- contact */
const CONTACT: SectionVariant[] = [
  { id: "wb1", name: "Dark mesh band with glass form", description: "A dark brand band with drifting colour blobs: details on the left, a frosted form sliding in from the right.", html: sec(`background:${DARK};color:#fff`, `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:clamp(32px,5vw,72px);align-items:center">
      <div>${kick("Contact", "color:rgba(255,255,255,.7)")}${h2w("Let's start a conversation", "color:#fff")}
        ${lede("Send us a note and we reply within one working day. Prefer to talk? Call during opening hours.", `color:${W1}`)}
        <dl style="margin:32px 0 0;display:grid;gap:14px">
          ${[["Phone", "[phone number]"], ["Email", "[email address]"], ["Visit", "[street, city]"]].map(([k, v]) => `<div style="display:flex;gap:18px;align-items:baseline;padding-bottom:14px;border-bottom:1px solid ${WLINE}"><dt style="min-width:70px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.6)">${k}</dt><dd style="margin:0;font-size:18px;font-weight:600">${v}</dd></div>`).join("")}
        </dl></div>
      <form data-reveal="right" action="mailto:" method="post" enctype="text/plain" style="display:grid;gap:16px;padding:clamp(22px,3vw,36px);border-radius:24px;background:${WGLASS};border:1px solid ${WLINE};backdrop-filter:blur(12px)">
        ${field("Your name", `<input name="name" type="text" autocomplete="name" style="${inputCss(true)}">`, true)}
        ${field("Email", `<input name="email" type="email" autocomplete="email" style="${inputCss(true)}">`, true)}
        ${field("How can we help?", `<textarea name="message" rows="4" style="${inputCss(true)}"></textarea>`, true)}
        <button type="submit" data-magnetic style="justify-self:start;padding:14px 28px;border:0;border-radius:999px;background:#fff;color:${primary};font:inherit;font-weight:700;cursor:pointer">Send message</button>
      </form></div>`, 1200, "data-mesh") },

  { id: "wb2", name: "Contact tabs by channel", description: "Tabs for visiting, calling and writing; each tab shows its details beside a photo that is uncovered as it appears.", html: sec(`background:${surface};color:${text}`, `${pillTabs("wb2-tabs")}
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:20px;margin-bottom:32px">
      <div>${kick("Get in touch")}${h2w("Pick the way that suits you")}</div>
      <p style="margin:0;color:${muted};max-width:360px;line-height:1.6">We answer every message ourselves. No bots, no queues.</p></div>
    <div class="wb2-tabs" data-tabs>
      <div role="tablist" aria-label="Ways to contact us">${tab("wb2", 1, "Visit", true)}${tab("wb2", 2, "Call", false)}${tab("wb2", 3, "Write", false)}</div>
      ${[["Come and see us", "[street, city]", "Open Monday to Saturday, 9:00 to 17:30. Free parking behind the building.", "Get directions", "left"],
        ["Talk to a person", "[phone number]", "Lines are open weekdays from 8:30. Outside those hours, leave a message and we call back.", "Request a call back", "up"],
        ["Drop us a line", "[email address]", "Send questions, photos or files. We reply within one working day.", "Open the contact form", "right"]].map(([t, v, d, cta, m], i) =>
        panel("wb2", i + 1, `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:clamp(24px,4vw,56px);align-items:center">
        ${pic("aspect-ratio:4/3;border-radius:20px", `data-mask="${m}"`)}
        <div><h3 style="margin:0 0 10px;font-size:clamp(22px,2.4vw,30px)">${t}</h3>
          <p style="margin:0 0 14px;font-size:clamp(22px,3vw,34px);font-weight:700;color:${primary};overflow-wrap:anywhere">${v}</p>
          <p style="margin:0 0 24px;color:${muted};line-height:1.6">${d}</p>${link(cta + " →", "contact.html")}</div></div>`)).join("\n      ")}
    </div>`) },

  { id: "wb3", name: "Bento contact tiles", description: "Contact details in a bento grid of mixed tile sizes that pop in one by one, with a light following the mouse.", html: sec(`background:${bg};color:${text}`, `
    <style>.wb3-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:minmax(150px,auto);gap:16px}.wb3-w{grid-column:span 2}.wb3-t{grid-row:span 2}@media (max-width:860px){.wb3-g{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:560px){.wb3-g{grid-template-columns:1fr}.wb3-w,.wb3-t{grid-column:auto;grid-row:auto}}</style>
    <div style="text-align:center;margin-bottom:40px">${h2w("Every way to reach us")}</div>
    <div class="wb3-g" data-spotlight data-stagger="scale">
      <div class="wb3-w" style="background:${primary};color:#fff;border-radius:24px;padding:clamp(24px,3vw,36px);display:flex;flex-direction:column;justify-content:space-between;gap:18px">
        <p style="margin:0;font-size:13px;letter-spacing:.14em;text-transform:uppercase;opacity:.8">Call us</p>
        <p style="margin:0;font-size:clamp(26px,3.6vw,44px);font-weight:700;line-height:1.1;overflow-wrap:anywhere">[phone number]</p>
        <p style="margin:0;opacity:.85">Weekdays 8:30 – 18:00</p></div>
      <div class="wb3-t" style="border-radius:24px;padding:20px;background:${surface};border:1px solid ${border};display:flex;flex-direction:column;gap:16px;align-items:center;justify-content:center;text-align:center">
        ${pic("width:min(100%,200px);aspect-ratio:1/1;border-radius:50%", `data-mask="circle"`, "portrait")}
        <p style="margin:0;font-weight:700">[Name]</p><p style="margin:0;color:${muted};font-size:14px">Answers most messages personally</p></div>
      <div style="border-radius:24px;padding:24px;background:${surface};border:1px solid ${border}">
        <p style="margin:0 0 10px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:${muted}">Email</p>
        <p style="margin:0;font-weight:700;overflow-wrap:anywhere">[email address]</p></div>
      <div style="border-radius:24px;padding:24px;background:${surface};border:1px solid ${border}">
        <p style="margin:0 0 10px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:${muted}">Hours</p>
        <p style="margin:0;line-height:1.7;font-size:14px">Mon – Fri 9:00 – 18:00<br>Sat 10:00 – 14:00<br>Sun closed</p></div>
      <div class="wb3-w" style="border-radius:24px;padding:24px;border:1px dashed ${border};display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between">
        <div><p style="margin:0 0 6px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:${muted}">Find us</p><p style="margin:0;font-weight:700">[street, city]</p></div>
        ${btn("Directions", "contact.html", "padding:11px 20px")}</div>
    </div>`) },

  { id: "wb4", name: "Hello marquee with numbered columns", description: "A heading, a band of large moving words between two rules, then three numbered ways to reach you rising in turn.", html: sec(`background:${bg};color:${text};overflow:hidden`, `
    ${kick("Contact")}${h2w("Say hello, any way you like", "max-width:760px")}
    <div data-marquee style="margin:clamp(32px,5vw,56px) 0;padding:18px 0;border-top:1px solid ${text};border-bottom:1px solid ${text}"><div class="marquee-track">
      ${["Say hello", "Book a visit", "Ask anything", "Drop by", "Call us", "Write to us"].map((w, i) => `<span style="font-size:clamp(28px,5vw,60px);font-weight:700;letter-spacing:-.02em;white-space:nowrap;${i % 2 ? `color:transparent;-webkit-text-stroke:1.5px ${text}` : ""}">${w}</span>`).join("")}
    </div></div>
    <div data-stagger="rise" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:clamp(24px,4vw,48px)">
      ${[["01", "Write", "[email address]", "We reply within a day."], ["02", "Call", "[phone number]", "Weekdays from 8:30."], ["03", "Visit", "[street, city]", "Walk-ins welcome."]].map(([n, t, v, d]) => `<div>
        <p style="margin:0 0 18px;font-size:14px;font-weight:700;color:${accent}">${n} / ${t}</p>
        <p style="margin:0 0 8px;font-size:clamp(18px,1.8vw,22px);font-weight:700;overflow-wrap:anywhere">${v}</p>
        <p style="margin:0;color:${muted}">${d}</p></div>`).join("")}
    </div>`) },

  { id: "wb5", name: "Postcard with stamp", description: "A slightly turned postcard with a photo, a stamp and your address on ruled lines; it leans toward the mouse and its photo slides open.", html: sec(`background:${TINT};color:${text}`, `
    <div data-tilt data-tilt-max="6" style="rotate:-1.2deg;background:${bg};border-radius:6px;box-shadow:0 30px 60px -30px rgba(0,0,0,.35);padding:clamp(16px,2.4vw,28px);display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:clamp(20px,3vw,40px)">
      ${pic("aspect-ratio:4/5;border-radius:4px;min-height:260px", `data-mask="up"`)}
      <div style="position:relative;padding:8px 4px;display:flex;flex-direction:column">
        <div aria-hidden="true" style="align-self:flex-end;width:84px;height:100px;border:3px dotted ${primary};border-radius:4px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:${primary};font-weight:700;font-size:12px;letter-spacing:.1em;text-transform:uppercase;rotate:4deg">Est.<span style="font-size:20px">[year]</span></div>
        ${h2w("Wish you were here", "font-size:clamp(28px,3.6vw,44px);margin-top:8px")}
        <p style="margin:14px 0 24px;color:${muted};line-height:1.6;font-style:italic">Come and see us in person, or send a note and we will write back soon.</p>
        <div style="display:grid;gap:0;margin-bottom:28px">
          ${["[Name]", "[street, city]", "[phone number]", "[email address]"].map((v) => `<p style="margin:0;padding:10px 0;border-bottom:1px solid ${border};font-weight:600;overflow-wrap:anywhere">${v}</p>`).join("")}
        </div>
        <div>${btn("Plan your visit", "contact.html", "border-radius:6px")}</div></div>
    </div>`, 1040) },
];

/* ---------------------------------------------------------------- events */
const EVENTS: SectionVariant[] = [
  { id: "wb6", name: "Countdown date blocks", description: "The next event with its day, month, start time and seats with a live countdown to it, beside a photo that is uncovered.", html: sec(`background:${bg};color:${text}`, `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:clamp(28px,5vw,72px);align-items:center">
      ${pic("aspect-ratio:5/4;border-radius:0", `data-mask="right"`)}
      <div>${kick("Next up")}${h2w("Summer open evening")}
        ${lede("Meet the team, take a look around and ask anything. Drinks and snacks on us.")}
        <div data-countdown><p style="margin:22px 0 0;font-weight:600">Starts <time datetime="2027-06-14T18:30">14 Jun 2027, 18:30</time></p>
        <div style="display:flex;flex-wrap:wrap;gap:12px;margin:16px 0 28px">
          ${[['<b data-cd="d" style="font-weight:inherit">00</b>', "Days"], ['<b data-cd="h" style="font-weight:inherit">00</b>', "Hours"], ['<b data-cd="m" style="font-weight:inherit">00</b>', "Mins"], ['<b data-cd="s" style="font-weight:inherit">00</b>', "Secs"]].map(([v, k]) => `<div style="flex:1 1 90px;border:1px solid ${border};border-radius:8px;padding:16px 14px;text-align:center"><div style="font-size:clamp(28px,3.6vw,44px);font-weight:800;line-height:1;color:${primary}">${v}</div><div style="margin-top:8px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:${muted}">${k}</div></div>`).join("")}
        </div></div>
        <p style="margin:0 0 22px;color:${muted}">[street, city]</p>
        ${btn("Reserve a place", "events.html", "", "data-magnetic")}</div>
    </div>`) },

  { id: "wb7", name: "Timeline carousel", description: "Upcoming events as cards hanging from a horizontal line, in a row you can swipe or slide with arrows.", html: sec(`background:${surface};color:${text}`, `
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:16px;margin-bottom:36px">
      <div>${kick("Calendar")}${h2w("What is coming up")}</div>${link("See all events →", "events.html")}</div>
    <div class="ui-carousel" data-carousel aria-label="Upcoming events" style="--carousel-item:min(300px,85%)"><ul class="ui-carousel-track">
      ${[["12 Mar", "Spring workshop", "10:00 · Main hall"], ["28 Mar", "Community breakfast", "08:30 · Garden room"], ["09 Apr", "Evening talk", "19:00 · Studio"], ["23 Apr", "Family open day", "11:00 · Whole site"], ["07 May", "Members' night", "18:30 · Lounge"]].map(([d, t, m]) => `<li style="position:relative;padding-top:34px">
        <span aria-hidden="true" style="position:absolute;top:8px;left:0;right:-18px;height:2px;background:${border}"></span>
        <span aria-hidden="true" style="position:absolute;top:2px;left:18px;width:14px;height:14px;border-radius:50%;background:${primary};box-shadow:0 0 0 5px ${surface}"></span>
        <div style="background:${bg};border:1px solid ${border};border-radius:16px;padding:22px;height:100%;box-sizing:border-box">
          <p style="margin:0 0 10px;font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${accent}">${d}</p>
          <h3 style="margin:0 0 8px;font-size:20px">${t}</h3>
          <p style="margin:0 0 18px;color:${muted};font-size:14px">${m}</p>${link("Details", "events.html")}</div></li>`).join("\n      ")}
    </ul></div>`) },

  { id: "wb8", name: "Ticket stubs", description: "Events shaped like tickets with a torn stub and punched notches; they rise in one after another and lean toward the mouse.", html: sec(`background:${TINT};color:${text}`, `
    <div style="text-align:center;margin-bottom:40px">${kick("Tickets")}${h2w("Save your seat")}</div>
    <div data-stagger="rise" style="display:grid;gap:18px">
      ${[["21", "Sep", "Autumn gathering", "Fri 19:00 · Main hall", "Free"], ["04", "Oct", "Hands-on workshop", "Sat 10:00 · Studio", "$25"], ["18", "Oct", "Live music night", "Sat 20:00 · Courtyard", "$15"]].map(([d, m, t, w, p]) => `<div data-tilt data-tilt-max="5" style="position:relative;display:flex;flex-wrap:wrap;background:${bg};border-radius:14px;box-shadow:0 16px 36px -28px rgba(0,0,0,.4)">
        <span aria-hidden="true" style="position:absolute;left:108px;top:-12px;width:24px;height:24px;border-radius:50%;background:${TINT}"></span>
        <span aria-hidden="true" style="position:absolute;left:108px;bottom:-12px;width:24px;height:24px;border-radius:50%;background:${TINT}"></span>
        <div style="flex:0 0 120px;box-sizing:border-box;padding:22px 12px;border-right:2px dashed ${border};text-align:center;color:${primary}"><div style="font-size:44px;font-weight:800;line-height:1">${d}</div><div style="font-size:13px;font-weight:700;letter-spacing:.16em;text-transform:uppercase">${m}</div></div>
        <div style="flex:1 1 160px;padding:22px clamp(16px,3vw,32px)"><h3 style="margin:0 0 6px;font-size:clamp(18px,2vw,24px)">${t}</h3><p style="margin:0;color:${muted};font-size:14px">${w}</p></div>
        <div style="flex:1 0 auto;display:flex;align-items:center;justify-content:flex-end;gap:16px;padding:16px 22px"><span style="font-weight:800;font-size:18px">${p}</span>${btn("Book", "events.html", "padding:10px 20px;border-radius:8px")}</div>
      </div>`).join("\n      ")}
    </div>`, 980) },

  { id: "wb9", name: "Agenda tabs by day", description: "A sticky heading on the left and a day-by-day programme on the right that switches with tabs and fades in.", html: sec(`background:${bg};color:${text}`, `${pillTabs("wb9-tabs")}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:clamp(32px,5vw,80px);align-items:start">
      <div style="position:sticky;top:96px">${kick("Programme")}${h2w("Two days, one full programme")}
        ${lede("Talks, hands-on sessions and time to meet people. Come for one session or stay for both days.")}
        <div style="margin-top:28px">${btn("Get a pass", "events.html")}</div></div>
      <div class="wb9-tabs" data-tabs data-reveal="fade">
        <div role="tablist" aria-label="Programme days">${tab("wb9", 1, "Saturday", true)}${tab("wb9", 2, "Sunday", false)}</div>
        ${[[["09:30", "Doors open and coffee", "Foyer", "Social"], ["10:30", "Opening talk", "Main hall", "Talk"], ["13:00", "Lunch together", "Garden", "Social"], ["14:30", "Hands-on session", "Studio", "Workshop"]],
          [["10:00", "Morning walk", "Meet at reception", "Outdoor"], ["11:30", "Panel and questions", "Main hall", "Talk"], ["14:00", "Small-group sessions", "Rooms 1–3", "Workshop"], ["16:30", "Closing words", "Main hall", "Talk"]]].map((day, i) =>
          panel("wb9", i + 1, day.map(([t, n, r, k]) => `<div style="display:grid;grid-template-columns:70px 1fr auto;gap:16px;align-items:center;padding:18px 0;border-bottom:1px solid ${border}">
            <span style="font-weight:700;font-variant-numeric:tabular-nums;color:${primary}">${t}</span>
            <div><h3 style="margin:0 0 4px;font-size:18px">${n}</h3><p style="margin:0;color:${muted};font-size:14px">${r}</p></div>
            <span style="font-size:12px;font-weight:700;padding:5px 10px;border-radius:999px;background:${surface};border:1px solid ${border}">${k}</span></div>`).join(""))).join("\n        ")}
      </div></div>`) },

  { id: "wb10", name: "Zig-zag event timeline", description: "A dark band with events placed left and right of a centre line, each sliding in from its own side.", html: sec(`background:${DARK};color:#fff`, `
    <style>.wb10-l{position:relative;list-style:none;margin:0;padding:0;display:grid;gap:clamp(24px,4vw,40px)}.wb10-l::before{content:"";position:absolute;top:0;bottom:0;left:50%;width:2px;margin-left:-1px;background:${WLINE}}.wb10-i{display:grid;grid-template-columns:1fr 48px 1fr;align-items:center}@media (max-width:720px){.wb10-l::before{left:14px}.wb10-i{grid-template-columns:28px 1fr}.wb10-i .wb10-c{grid-column:2 !important;text-align:left !important;flex-direction:row !important}.wb10-i .wb10-d{grid-column:1 !important}}</style>
    <div style="text-align:center;margin-bottom:clamp(36px,5vw,64px)">${kick("This season", "color:rgba(255,255,255,.7)")}${h2w("A year of gatherings", "color:#fff")}</div>
    <ul class="wb10-l">
      ${[["January", "New year welcome", "An easy evening to meet the people behind the place."], ["March", "Spring market", "Local makers, food stalls and music in the courtyard."], ["June", "Summer festival", "A full day outdoors with something for every age."], ["October", "Harvest supper", "One long table, seasonal food and good company."]].map(([d, t, p], i) => {
        const left = i % 2 === 0;
        return `<li class="wb10-i">
        <div class="wb10-c" data-reveal="${left ? "left" : "right"}" style="grid-column:${left ? 1 : 3};grid-row:1;display:flex;gap:16px;align-items:center;${left ? "flex-direction:row-reverse;text-align:right" : ""}">
          ${pic("flex:none;width:72px;height:72px;border-radius:50%")}
          <div><p style="margin:0 0 4px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.62)">${d}</p><h3 style="margin:0 0 6px;font-size:clamp(18px,2vw,22px);color:#fff">${t}</h3><p style="margin:0;color:${W1};line-height:1.55;font-size:15px">${p}</p></div></div>
        <span class="wb10-d" aria-hidden="true" style="grid-column:2;grid-row:1;justify-self:center;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 0 0 6px ${DARK}"></span></li>`;
      }).join("\n      ")}
    </ul>
    <p style="margin:clamp(36px,5vw,56px) 0 0;text-align:center">${link("Full calendar →", "events.html", "#fff")}</p>`, 1100) },
];

/* ---------------------------------------------------------------- news */
const NEWS: SectionVariant[] = [
  { id: "wb11", name: "Magazine spread with pull quote", description: "A newspaper-style masthead, a lead story whose photo slides open, a large pull quote that fades in, and short items beside it.", html: sec(`background:${bg};color:${text}`, `
    <style>.wb11-g{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:clamp(24px,3vw,40px)}@media (max-width:900px){.wb11-g{grid-template-columns:1fr}}</style>
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:12px;padding-bottom:16px;margin-bottom:32px;border-bottom:3px solid ${text}">
      ${h2w("The Journal", "font-size:clamp(40px,7vw,96px);font-family:Georgia,'Times New Roman',serif;font-weight:700")}
      <p style="margin:0;color:${muted};font-size:14px;letter-spacing:.1em;text-transform:uppercase">Issue 12 · [year]</p></div>
    <div class="wb11-g">
      <article>${pic("aspect-ratio:4/3;border-radius:0", `data-mask="up"`)}
        <p style="margin:18px 0 8px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${accent}">Feature</p>
        <h3 style="margin:0 0 10px;font-size:clamp(24px,2.8vw,34px);line-height:1.15;font-family:Georgia,'Times New Roman',serif">How a small idea grew into a busy community space</h3>
        <p style="margin:0 0 16px;color:${muted};line-height:1.65">The story of the first year: what worked, what we changed, and the people who made it happen.</p>${link("Read the story", "blog.html")}</article>
      <div style="border-left:1px solid ${border};padding-left:clamp(0px,2vw,28px)">
        <blockquote data-reveal="fade" data-delay="150" style="margin:0 0 28px;padding:0 0 28px;border-bottom:1px solid ${border}">
          <p style="margin:0;font-size:clamp(22px,2.4vw,30px);line-height:1.3;font-family:Georgia,'Times New Roman',serif;font-style:italic"><span aria-hidden="true" style="display:block;font-size:72px;line-height:.6;color:${primary}">&ldquo;</span>We wanted a place where anyone could walk in and feel they belonged.</p>
          <footer style="margin-top:14px;color:${muted};font-size:14px">[Name], founder</footer></blockquote>
        <h3 style="margin:0 0 8px;font-size:19px">New opening hours from next month</h3><p style="margin:0;color:${muted};line-height:1.6;font-size:15px">Longer evenings on Thursdays and a quieter Sunday morning.</p></div>
      <div style="display:grid;gap:22px;align-content:start">
        ${["Meet the new team members", "Photos from the spring market", "Volunteers needed for the autumn"].map((t, i) => `<article style="display:grid;grid-template-columns:84px 1fr;gap:14px;align-items:start;${i ? `padding-top:22px;border-top:1px solid ${border}` : ""}">
          ${pic("aspect-ratio:1/1;border-radius:4px")}<div><p style="margin:0 0 4px;font-size:12px;color:${muted}">${["2 days ago", "Last week", "This month"][i]}</p><h3 style="margin:0;font-size:16px;line-height:1.35">${t}</h3></div></article>`).join("")}
      </div></div>`) },

  { id: "wb12", name: "Oversized headline rows", description: "A slow moving band of words, then news as large headline rows that slide in from the left and shift on hover.", html: sec(`background:${surface};color:${text};overflow:hidden`, `
    <style>.wb12-r a{transition:padding .35s ease,color .35s ease}.wb12-r a:hover{padding-left:14px;color:${primary}}</style>
    <div data-marquee style="margin-bottom:40px"><div class="marquee-track">
      ${["Latest news", "Stories", "Updates", "Announcements", "Behind the scenes"].map((w) => `<span style="font-size:13px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:${muted};white-space:nowrap">${w} &nbsp;/</span>`).join("")}
    </div></div>
    ${h2p("From the newsroom", "margin-bottom:24px")}
    <ul class="wb12-r" data-stagger="left" style="list-style:none;margin:0;padding:0;border-top:1px solid ${text}">
      ${[["12.05", "We are opening a second location this autumn", "News"], ["28.04", "What our first hundred members taught us", "Story"], ["15.04", "New workshops for complete beginners", "Update"], ["02.04", "A look behind the scenes of the spring refit", "Photos"]].map(([d, t, c]) => `<li style="border-bottom:1px solid ${border}"><a href="blog.html" style="display:flex;flex-wrap:wrap;align-items:baseline;gap:12px 28px;padding:clamp(18px,2.4vw,28px) 0;color:${text};text-decoration:none">
        <span style="flex:0 0 56px;font-size:14px;color:${muted};font-variant-numeric:tabular-nums">${d}</span>
        <h3 style="flex:1 1 260px;margin:0;font-size:clamp(22px,3.2vw,40px);line-height:1.12;letter-spacing:-.015em;font-weight:600">${t}</h3>
        <span style="font-size:12px;font-weight:700;padding:5px 12px;border-radius:999px;border:1px solid ${border}">${c}</span>
        <span aria-hidden="true" style="font-size:24px">→</span></a></li>`).join("\n      ")}
    </ul>`) },

  { id: "wb13", name: "Masonry wall with captions", description: "Posts as a masonry wall of photos in mixed shapes with captions, fading in one by one under a rising heading.", html: sec(`background:${bg};color:${text}`, `
    <div style="text-align:center;margin-bottom:44px">${kick("Blog")}${h2w("Stories from around here")}</div>
    <div data-stagger="fade" style="columns:3 260px;column-gap:22px">
      ${[["3/4", "Inside the workshop on a busy Saturday", "Photo story"], ["1/1", "Five things to try this month", "Guide"], ["4/3", "Meet the people who keep it running", "People"], ["4/5", "A quiet morning before opening", "Photo story"], ["16/10", "Notes from our autumn talk", "Event recap"], ["1/1", "What is new on the shelves", "Update"]].map(([r, t, c]) => `<figure style="break-inside:avoid;margin:0 0 22px;display:block">
        <a href="blog.html" style="display:block;color:${text};text-decoration:none">${pic(`aspect-ratio:${r};border-radius:14px`)}
        <figcaption style="padding:12px 2px 0"><span style="font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${accent}">${c}</span><h3 style="margin:6px 0 0;font-size:18px;line-height:1.3">${t}</h3></figcaption></a></figure>`).join("\n      ")}
    </div>
    <p style="margin:24px 0 0;text-align:center">${link("Browse all posts →", "blog.html")}</p>`) },

  { id: "wb14", name: "Dark news carousel", description: "A dark band with drifting colour behind it and an auto-advancing row of news cards you can also swipe.", html: sec(`background:${DARK};color:#fff`, `
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:16px;margin-bottom:36px">
      <div>${kick("Newsroom", "color:rgba(255,255,255,.7)")}${h2w("Fresh from the team", "color:#fff")}</div>${link("View all news →", "blog.html", "#fff")}</div>
    <div class="ui-carousel" data-carousel="auto" aria-label="Latest news" style="--carousel-item:min(340px,85%)"><ul class="ui-carousel-track">
      ${[["Announcement", "Longer opening hours start next week"], ["Community", "Thank you to everyone who came in June"], ["Guide", "A first-timer's guide to visiting"], ["Update", "Our new booking system is live"], ["Story", "Ten years in ten photos"]].map(([c, t]) => `<li><article style="height:100%;box-sizing:border-box;padding:14px;border-radius:22px;background:${WGLASS};border:1px solid ${WLINE}">
        ${pic("aspect-ratio:16/10;border-radius:14px")}
        <div style="padding:16px 8px 8px"><span style="display:inline-block;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.12)">${c}</span>
          <h3 style="margin:12px 0 8px;font-size:20px;line-height:1.3;color:#fff">${t}</h3>
          <p style="margin:0 0 14px;color:${W1};font-size:14px;line-height:1.55">A short summary of the story in one or two plain sentences.</p>${link("Read more", "blog.html", "#fff")}</div></article></li>`).join("\n      ")}
    </ul></div>`, 1200, "data-mesh") },

  { id: "wb15", name: "Bento news with spotlight", description: "A bento grid with one big photo story, a coloured announcement and smaller tiles that rise in, lift on hover and catch a mouse spotlight.", html: sec(`background:${TINT};color:${text}`, `
    <style>.wb15-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:minmax(190px,auto);gap:16px}.wb15-b{grid-column:span 2;grid-row:span 2}.wb15-w{grid-column:span 2}.wb15-g>a{transition:translate .35s ease,box-shadow .35s ease}.wb15-g>a:hover{translate:0 -6px;box-shadow:0 22px 40px -26px rgba(0,0,0,.4)}@media (max-width:900px){.wb15-g{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:560px){.wb15-g{grid-template-columns:1fr}.wb15-b,.wb15-w{grid-column:auto;grid-row:auto}}</style>
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:16px;margin-bottom:32px"><div>${kick("Highlights")}${h2p("This month at a glance")}</div>${link("All updates →", "blog.html")}</div>
    <div class="wb15-g" data-spotlight data-stagger="rise">
      <a href="blog.html" class="wb15-b" style="position:relative;display:flex;align-items:flex-end;min-height:380px;border-radius:24px;overflow:hidden;color:#fff;text-decoration:none">
        ${pic("position:absolute;inset:0")}
        <span aria-hidden="true" style="position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.72),rgba(0,0,0,0) 60%)"></span>
        <div style="position:relative;padding:clamp(20px,3vw,32px)"><p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;opacity:.85">Lead story</p><h3 style="margin:0;font-size:clamp(22px,2.8vw,34px);line-height:1.15;color:#fff">A new space opens its doors this spring</h3></div></a>
      <a href="blog.html" class="wb15-w" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;padding:26px;border-radius:24px;background:${primary};color:#fff;text-decoration:none">
        <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;opacity:.85">Announcement</p><h3 style="margin:0;font-size:clamp(20px,2.2vw,26px);color:#fff">Bookings for the summer programme are now open</h3><span style="font-weight:600">Book now →</span></a>
      <a href="blog.html" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;padding:22px;border-radius:24px;background:${bg};border:1px solid ${border};color:${text};text-decoration:none">
        <p style="margin:0;font-size:clamp(36px,4vw,52px);font-weight:800;line-height:1;color:${primary}"><span data-count>4</span> min</p><h3 style="margin:0;font-size:17px">Five small changes we made after your feedback</h3></a>
      <a href="blog.html" style="display:flex;flex-direction:column;gap:12px;padding:12px;border-radius:24px;background:${bg};border:1px solid ${border};color:${text};text-decoration:none">
        ${pic("aspect-ratio:16/10;border-radius:16px")}<h3 style="margin:0 6px 6px;font-size:16px">Photos from the open day</h3></a>
    </div>`) },
];

/* ---------------------------------------------------------------- call to action */
const CTA: SectionVariant[] = [
  { id: "wb16", name: "Rotated marquee band", description: "A tilted colour band of moving words cuts across the page above a big rising headline and a button that follows the mouse.", html: `<section style="padding:clamp(56px,8vw,112px) 0;background:${surface};color:${text};overflow:hidden">
    <div style="max-width:100%;margin:0 auto">
    <div data-marquee style="rotate:-2deg;margin:0 -40px;padding:18px 0;background:${primary};color:#fff"><div class="marquee-track">
      ${["Book today", "Limited places", "Friendly team", "Open six days", "Book today", "No commitment"].map((w) => `<span style="font-size:clamp(22px,3.4vw,40px);font-weight:800;letter-spacing:-.01em;text-transform:uppercase;white-space:nowrap">${w} <span aria-hidden="true" style="opacity:.5">/</span></span>`).join("")}
    </div></div>
    <div style="max-width:820px;margin:clamp(48px,7vw,88px) auto 0;padding:0 24px;text-align:center">
      ${h2w("Ready when you are", "font-size:clamp(40px,7vw,88px)")}
      ${lede("Pick a time that suits you. It takes two minutes and you can change it later.", "margin:20px auto 32px")}
      ${btn("Book your visit", "contact.html", "padding:16px 32px;font-size:17px", "data-magnetic")}</div>
    </div>
</section>` },

  { id: "wb17", name: "Avatar stack on dark mesh", description: "A dark band with drifting colour: a row of overlapping portraits, a counting review total, a rising headline and two buttons.", html: sec(`background:${DARK};color:#fff;text-align:center`, `
    <div data-stagger="left" style="display:flex;justify-content:center;margin-bottom:18px">
      ${range(5).map((i) => pic(`width:52px;height:52px;border-radius:50%;border:3px solid ${DARK};${i ? "margin-left:-14px" : ""}`, "", "portrait")).join("")}
    </div>
    <p style="margin:0 0 28px;color:${W1};font-size:15px"><span aria-hidden="true" style="color:#fff;letter-spacing:2px">★★★★★</span> &nbsp;Rated 4.9 by <span data-count>320+</span> happy customers</p>
    ${h2w("Join the people who already made the switch", "color:#fff;max-width:820px;margin:0 auto")}
    ${lede("Start with a free first session. If it is not right for you, you owe us nothing.", `color:${W1};margin:20px auto 34px`)}
    <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:center">
      ${btn("Start for free", "contact.html", `background:#fff;color:${primary}`, "data-magnetic")}
      ${btn("See how it works", "services.html", `background:transparent;color:#fff;border:1px solid rgba(255,255,255,.4)`)}</div>`, 1000, "data-mesh") },

  { id: "wb18", name: "Polaroid stack with offer", description: "Three turned polaroid photos pile up and lean toward the mouse beside an offer that slides in from the right.", html: sec(`background:${bg};color:${text}`, `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:clamp(36px,6vw,88px);align-items:center">
      <div data-stagger="scale" style="position:relative;height:clamp(340px,44vw,480px)">
        ${[["left:0;top:8%", "-8deg", "Our first day"], ["left:22%;top:0", "5deg", "The workshop"], ["left:10%;top:28%", "-2deg", "Summer evenings"]].map(([pos, r, c]) => `<figure data-tilt data-tilt-max="8" style="position:absolute;${pos};rotate:${r};width:min(62%,300px);margin:0;padding:12px 12px 16px;background:#fff;box-shadow:0 22px 44px -24px rgba(0,0,0,.45)">
          ${pic("aspect-ratio:1/1")}<figcaption style="margin-top:12px;text-align:center;font-family:Georgia,'Times New Roman',serif;font-style:italic;color:#333">${c}</figcaption></figure>`).join("\n        ")}
      </div>
      <div data-reveal="right">${kick("This month only")}${h2p("Your first visit is on us")}
        ${lede("Come in, look around and try a session with no charge and no strings. We think you will want to come back.")}
        <div style="display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin-top:30px">${btn("Claim your free visit", "contact.html", "border-radius:10px")}<span style="color:${muted};font-size:14px">Offer ends 30 June</span></div></div>
    </div>`) },

  { id: "wb19", name: "Stat wall with closing line", description: "A wall of large counting numbers that rise in turn, then a closing line with a button that follows the mouse.", html: sec(`background:${TINT};color:${text}`, `
    <div data-stagger="rise" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));border-top:1px solid ${text}">
      ${[["2400+", "people helped since we opened"], ["98%", "would recommend us to a friend"], ["15", "years of doing this well"], ["6", "days a week, open for you"]].map(([n, l]) => `<div style="padding:28px 20px 28px 0;border-bottom:1px solid ${border}">
        <p style="margin:0;font-size:clamp(48px,7vw,96px);font-weight:300;line-height:1;letter-spacing:-.04em;color:${primary}"><span data-count>${n}</span></p>
        <p style="margin:12px 0 0;color:${muted};max-width:200px">${l}</p></div>`).join("")}
    </div>
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:24px;margin-top:clamp(36px,5vw,64px)">
      ${h2p("Be the next one we help", "max-width:620px")}
      ${btn("Talk to us today", "contact.html", "padding:16px 30px", "data-magnetic")}</div>`) },

  { id: "wb20", name: "Corner card on a parallax photo", description: "A full-width photo that drifts as you scroll, with a crisp text card pinned to its lower right corner rising into view.", html: `<section style="position:relative;overflow:hidden;min-height:clamp(480px,72vh,760px);display:flex;align-items:flex-end;justify-content:flex-end;padding:24px;color:${text}">
    <div data-parallax="0.18" style="position:absolute;inset:-14% 0">${pic("width:100%;height:100%")}</div>
    <span aria-hidden="true" style="position:absolute;inset:0;background:linear-gradient(120deg,rgba(0,0,0,0) 40%,rgba(0,0,0,.45))"></span>
    <div data-reveal="rise" style="position:relative;max-width:440px;background:${bg};border-top:4px solid ${primary};padding:clamp(24px,3vw,40px);margin:clamp(0px,4vw,56px)">
      ${kick("Start here")}${h2p("Come and see it for yourself", "font-size:clamp(26px,3.2vw,38px)")}
      <p style="margin:14px 0 24px;color:${muted};line-height:1.6">A short visit tells you more than any page can. Pick a time and we will show you around.</p>
      <div style="display:flex;flex-wrap:wrap;gap:16px;align-items:center">${btn("Book a tour", "contact.html", "border-radius:0")}${link("Call [phone number]", "contact.html", text)}</div></div>
</section>` },

  { id: "wb21", name: "Outline word with circle photo", description: "A round photo opens like an iris beside a giant outlined word and a headline whose words rise in.", html: sec(`background:${bg};color:${text}`, `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:clamp(32px,6vw,96px);align-items:center">
      ${pic("width:min(100%,440px);aspect-ratio:1/1;border-radius:50%;justify-self:center", `data-mask="circle"`)}
      <div>
        <div aria-hidden="true" style="font-size:clamp(56px,11vw,150px);font-weight:900;line-height:.9;letter-spacing:-.04em;color:transparent;-webkit-text-stroke:1.5px ${primary};margin-bottom:14px;overflow-wrap:anywhere">Together</div>
        ${h2w("Let's make something worth sharing", "font-size:clamp(28px,3.6vw,44px)")}
        ${lede("Tell us what you have in mind. We will come back with ideas, a plan and a clear price.")}
        <div style="display:flex;flex-wrap:wrap;gap:18px;align-items:center;margin-top:30px">${btn("Start a project", "contact.html", "border-radius:8px")}${link("See our work", "about.html")}</div></div>
    </div>`) },
];

/* ---------------------------------------------------------------- how it works */
const HOW: SectionVariant[] = [
  { id: "wb22", name: "Step cards on a connecting line", description: "Numbered circles joined by a line, each with a card below; the steps rise in one after another.", html: sec(`background:${bg};color:${text}`, `
    <style>.wb22-o>li:last-child .wb22-line{visibility:hidden}</style>
    <div style="text-align:center;margin-bottom:clamp(40px,5vw,64px)">${kick("How it works")}${h2w("Four steps, no surprises")}</div>
    <ol class="wb22-o" data-stagger="rise" style="list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:24px 0">
      ${[["Tell us what you need", "A short form or a quick call is enough to start.", "5 min"], ["Get a clear plan", "We send options, dates and a fixed price.", "1 day"], ["We do the work", "You get updates as we go, never silence.", "1–2 weeks"], ["Enjoy the result", "We check in afterwards to make sure all is well.", "Ongoing"]].map(([t, d, c], i) => `<li style="padding-right:20px">
        <div style="display:flex;align-items:center;margin-bottom:22px"><span style="flex:none;width:56px;height:56px;border-radius:50%;border:2px solid ${primary};background:${bg};color:${primary};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px">${i + 1}</span><span class="wb22-line" aria-hidden="true" style="flex:1;height:2px;margin-right:-20px;background:linear-gradient(90deg,${primary},${border})"></span></div>
        <h3 style="margin:0 0 8px;font-size:20px">${t}</h3><p style="margin:0 0 14px;color:${muted};line-height:1.6">${d}</p>
        <span style="font-size:12px;font-weight:700;padding:5px 10px;border-radius:999px;background:${surface};border:1px solid ${border}">${c}</span></li>`).join("\n      ")}
    </ol>`) },

  { id: "wb23", name: "Sticky heading with outline numbers", description: "A heading and a filling progress bar stay in place while big outlined step numbers slide in from the right.", html: sec(`background:${surface};color:${text}`, `
    <style>.wb23-g{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:clamp(32px,6vw,96px);align-items:start}@media (max-width:820px){.wb23-g{grid-template-columns:1fr}.wb23-s{position:static !important}}</style>
    <div class="wb23-g">
      <div class="wb23-s" style="position:sticky;top:96px">${kick("The process")}${h2w("Simple from the first hello")}
        ${lede("Most people are fully set up within a week. Here is exactly what happens.")}
        <p style="margin:28px 0 8px;font-size:14px;font-weight:600">Average time to finish</p>
        <div class="ui-bar"><span class="ui-bar-fill" style="--w:75%" data-bar="75">5 days</span></div></div>
      <ol data-stagger="right" style="list-style:none;margin:0;padding:0">
        ${[["Book a first chat", "Choose a time online. It is free and takes about twenty minutes."], ["Meet the team", "We listen first, then suggest what would help most."], ["Agree a plan", "You get it in writing, with dates and a clear price."], ["Get started", "We take care of the rest and keep you posted."]].map(([t, d], i) => `<li style="display:grid;grid-template-columns:minmax(80px,auto) 1fr;gap:clamp(16px,3vw,32px);align-items:start;padding:clamp(20px,3vw,32px) 0;border-top:1px solid ${border}">
          <span aria-hidden="true" style="font-size:clamp(56px,8vw,104px);font-weight:800;line-height:.85;color:transparent;-webkit-text-stroke:1.5px ${primary}">0${i + 1}</span>
          <div><h3 style="margin:0 0 8px;font-size:clamp(20px,2.2vw,26px)">${t}</h3><p style="margin:0;color:${muted};line-height:1.6">${d}</p></div></li>`).join("\n        ")}
      </ol></div>`) },

  { id: "wb24", name: "Zig-zag steps with photos", description: "Each step is a row with a photo that slides open from alternating sides and text that rises in beside it.", html: sec(`background:${bg};color:${text}`, `
    <div style="max-width:640px;margin-bottom:clamp(40px,5vw,72px)">${kick("Step by step")}${h2p("From first visit to finished")}</div>
    <ol style="list-style:none;margin:0;padding:0;display:grid;gap:clamp(48px,7vw,96px)">
      ${[["Visit and talk", "Come in or call, tell us what you are after and we show you around.", ["No appointment needed", "Free advice"]], ["Choose your option", "We help you compare and pick what suits your time and budget.", ["Clear prices", "No hard sell"]], ["We take it from here", "Sit back while we do the work, with an update at every stage.", ["One contact person", "Aftercare included"]]].map(([t, d, list], i) => `<li style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:clamp(24px,5vw,72px);align-items:center">
        ${pic(`aspect-ratio:4/3;border-radius:${i % 2 ? "120px 20px 20px 20px" : "20px 120px 20px 20px"};${i % 2 ? "order:2" : ""}`, `data-mask="${i % 2 ? "right" : "left"}"`)}
        <div data-reveal="rise"><span style="display:inline-block;margin-bottom:16px;font-size:13px;font-weight:700;padding:6px 14px;border-radius:999px;background:${TINT};color:${primary}">Step 0${i + 1}</span>
          <h3 style="margin:0 0 12px;font-size:clamp(24px,3vw,36px);line-height:1.15">${t}</h3><p style="margin:0 0 18px;color:${muted};line-height:1.65">${d}</p>
          <ul style="list-style:none;margin:0;padding:0;display:grid;gap:8px">${(list as string[]).map((x) => `<li style="display:flex;gap:10px;align-items:center"><span aria-hidden="true" style="width:8px;height:8px;border-radius:50%;background:${accent}"></span>${x}</li>`).join("")}</ul></div></li>`).join("\n      ")}
    </ol>`) },

  { id: "wb25", name: "Bento steps with progress bars", description: "A dark band where steps sit in bento tiles of mixed sizes, each with a bar that fills, under a light that follows the mouse.", html: sec(`background:${DARK};color:#fff`, `
    <style>.wb25-o{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.wb25-t{grid-row:span 2}.wb25-w{grid-column:span 2}@media (max-width:820px){.wb25-o{grid-template-columns:1fr}.wb25-t,.wb25-w{grid-row:auto;grid-column:auto}}</style>
    <div style="margin-bottom:clamp(36px,5vw,56px)">${kick("Your journey", "color:rgba(255,255,255,.7)")}${h2w("Four steps to get you there", "color:#fff;max-width:720px")}</div>
    <ol class="wb25-o" data-spotlight style="list-style:none;margin:0;padding:0">
      ${[["wb25-t", "Discover", "We learn what matters to you, what you have tried and what you hope to change. This is the step that shapes everything else.", 25], ["", "Plan", "A clear, written plan with dates.", 50], ["", "Do", "Steady progress, shared each week.", 75], ["wb25-w", "Review", "We look back together, adjust what needs adjusting and agree the next goal.", 100]].map(([cls, t, d, w], i) => `<li${cls ? ` class="${cls}"` : ""} style="display:flex;flex-direction:column;justify-content:space-between;gap:24px;padding:clamp(22px,3vw,32px);border-radius:22px;background:${WGLASS};border:1px solid ${WLINE}">
        <div><p style="margin:0 0 14px;font-size:13px;font-weight:700;letter-spacing:.14em;color:rgba(255,255,255,.6)">STEP 0${i + 1}</p><h3 style="margin:0 0 10px;font-size:clamp(22px,2.6vw,32px);color:#fff">${t}</h3><p style="margin:0;color:${W1};line-height:1.6">${d}</p></div>
        <div class="ui-bar" style="height:8px;background:rgba(255,255,255,.12);border-radius:999px"><span class="ui-bar-fill" style="--w:${w}%;padding:0" data-bar="${w}"></span></div></li>`).join("\n      ")}
    </ol>`) },

  { id: "wb26", name: "Tabbed paths with timelines", description: "Tabs for different kinds of visitor; each shows its own vertical timeline fading in step by step beside a photo that is uncovered.", html: sec(`background:${TINT};color:${text}`, `${pillTabs("wb26-tabs")}
    <div style="text-align:center;margin-bottom:32px">${h2p("How it works for you")}${lede("Choose what fits and see the steps.", "margin:12px auto 0")}</div>
    <div class="wb26-tabs" data-tabs>
      <div role="tablist" aria-label="Who is visiting" style="justify-content:center">${tab("wb26", 1, "First visit", true)}${tab("wb26", 2, "Members", false)}${tab("wb26", 3, "Groups", false)}</div>
      ${[[["Book online", "Pick a day and time that suits you."], ["Arrive a little early", "We meet you at the door and show you around."], ["Try it out", "Join a session with no commitment."]],
        [["Sign in", "Use your member details at reception."], ["Reserve a spot", "Members book up to two weeks ahead."], ["Bring a friend", "Each month a guest comes free."]],
        [["Send an enquiry", "Tell us the date and how many people."], ["Get a quote", "A fixed price within one working day."], ["Enjoy the day", "A host stays with your group throughout."]]].map((steps, i) =>
        panel("wb26", i + 1, `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:clamp(28px,5vw,64px);align-items:center">
        <ol data-stagger="fade" style="list-style:none;margin:0;padding:0 0 0 28px;border-left:2px solid ${border}">
          ${steps.map(([t, d], k) => `<li style="position:relative;padding:0 0 ${k < steps.length - 1 ? "30px" : "0"} 18px"><span aria-hidden="true" style="position:absolute;left:-40px;top:0;width:22px;height:22px;border-radius:50%;background:${primary};color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center">${k + 1}</span><h3 style="margin:0 0 6px;font-size:19px">${t}</h3><p style="margin:0;color:${muted};line-height:1.6">${d}</p></li>`).join("")}
        </ol>${pic("aspect-ratio:3/2;border-radius:20px", `data-mask="down"`)}</div>`)).join("\n      ")}
    </div>`, 1100) },
];

/* ---------------------------------------------------------------- faq */
const FAQ: SectionVariant[] = [
  { id: "wb27", name: "Accordion beside a help card", description: "A sticky heading and a help card with a portrait on the left; open-and-close questions rise in on the right.", html: sec(`background:${bg};color:${text}`, `
    <style>.wb27-q summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;gap:20px;align-items:center;padding:22px 0;font-weight:600;font-size:clamp(17px,1.6vw,20px)}.wb27-q summary::-webkit-details-marker{display:none}.wb27-q summary::after{content:"+";flex:none;width:34px;height:34px;border-radius:50%;border:1px solid ${border};display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:400;transition:rotate .3s ease}.wb27-q details[open] summary::after{rotate:45deg;background:${primary};color:#fff;border-color:transparent}.wb27-g{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:clamp(32px,6vw,96px);align-items:start}@media (max-width:820px){.wb27-g{grid-template-columns:1fr}.wb27-s{position:static !important}}</style>
    <div class="wb27-g">
      <div class="wb27-s" style="position:sticky;top:96px">${kick("FAQ")}${h2w("Questions, answered")}
        <div style="margin-top:32px;padding:24px;border-radius:20px;background:${surface};border:1px solid ${border}">
          <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">${pic("flex:none;width:56px;height:56px;border-radius:50%", "", "portrait")}<div><p style="margin:0;font-weight:700">Still unsure?</p><p style="margin:0;color:${muted};font-size:14px">[Name] is happy to help.</p></div></div>
          <p style="margin:0 0 18px;color:${muted};font-size:15px">Call [phone number] or send a message.</p>
          ${btn("Ask us directly", "contact.html", "", "data-magnetic")}</div></div>
      <div class="wb27-q" data-stagger="rise" style="border-top:1px solid ${text}">
        ${[["Do I need to book in advance?", "Booking helps us plan, but you are always welcome to drop in during opening hours."], ["How much does it cost?", "Prices start low and are listed on our pricing page. There are no hidden fees."], ["Can I bring children?", "Yes. Children are welcome, and we have activities for younger visitors most weekends."], ["Is there parking nearby?", "There is free parking behind the building and a bus stop two minutes away."], ["What if I need to cancel?", "Let us know a day ahead and we will move or refund your booking."]].map(([q, a]) => `<details style="border-bottom:1px solid ${border}"><summary>${q}</summary><p style="margin:0 0 22px;color:${muted};line-height:1.65;max-width:620px">${a}</p></details>`).join("\n        ")}
      </div></div>`) },

  { id: "wb28", name: "FAQ tabs by topic", description: "Questions grouped into topic tabs; the header fades in and each tab opens a short set of answer cards.", html: sec(`background:${surface};color:${text}`, `${pillTabs("wb28-tabs")}
    <div data-reveal="fade" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:16px;margin-bottom:28px">
      <div>${kick("Help centre")}${h2p("Find your answer fast")}</div><p style="margin:0;color:${muted}">Can't find it? ${link("Contact us", "contact.html")}</p></div>
    <div class="wb28-tabs" data-tabs>
      <div role="tablist" aria-label="Question topics">${tab("wb28", 1, "Visiting", true)}${tab("wb28", 2, "Booking", false)}${tab("wb28", 3, "Payments", false)}</div>
      ${[[["When are you open?", "Monday to Saturday, 9:00 to 17:30."], ["Where do I park?", "Free parking is right behind the building."], ["Is it accessible?", "Yes, with step-free access throughout."]],
        [["How do I book?", "Online in two minutes, or by phone."], ["Can I change my booking?", "Yes, up to 24 hours before."], ["Do you take groups?", "Yes. Get in touch for group rates."]],
        [["Which cards do you accept?", "All major cards and contactless."], ["Can I pay later?", "Invoices are available for businesses."], ["Do you offer refunds?", "Full refunds with 24 hours' notice."]]].map((qs, i) =>
        panel("wb28", i + 1, `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:14px">
        ${qs.map(([q, a]) => `<details style="background:${bg};border:1px solid ${border};border-radius:12px;padding:18px 20px"><summary style="cursor:pointer;font-weight:600">${q}</summary><p style="margin:12px 0 0;color:${muted};line-height:1.6">${a}</p></details>`).join("")}</div>`)).join("\n      ")}
    </div>`) },

  { id: "wb29", name: "Spotlight Q&A bento", description: "A dark band where questions and short answers sit in tiles of different sizes that scale in, with a light following the mouse.", html: sec(`background:${DARK};color:#fff`, `
    <style>.wb29-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.wb29-w{grid-column:span 2}@media (max-width:820px){.wb29-g{grid-template-columns:1fr}.wb29-w{grid-column:auto}}</style>
    <div style="text-align:center;margin-bottom:clamp(36px,5vw,56px)">${kick("Good to know", "color:rgba(255,255,255,.7)")}${h2w("The things people ask most", "color:#fff")}</div>
    <div class="wb29-g" data-spotlight data-stagger="scale">
      ${[["wb29-w", "What is included in a first visit?", "A tour, a short chat about what you need, and a free taster session. Plan for about an hour."], ["", "Do I need experience?", "Not at all. Most people start as complete beginners."], ["", "How long are sessions?", "Usually 45 to 60 minutes."], ["wb29-w", "Can I try before I commit?", "Yes. Your first session is free, and after that you can pay as you go or choose a plan that saves you money."], ["", "Is there a minimum term?", "No. Plans run monthly and you can stop any time."], ["", "Who will I meet?", "A small, friendly team. You will usually see the same faces."]].map(([c, q, a]) => `<div${c ? ` class="${c}"` : ""} style="padding:clamp(22px,3vw,30px);border-radius:20px;background:${WGLASS};border:1px solid ${WLINE}"><h3 style="margin:0 0 10px;font-size:clamp(18px,1.8vw,21px);color:#fff">${q}</h3><p style="margin:0;color:${W1};line-height:1.6">${a}</p></div>`).join("\n      ")}
    </div>`) },

  { id: "wb30", name: "Chat bubble FAQ", description: "Questions and answers shown as a chat, each bubble sliding in from its own side, ending in a reply box that links to contact.", html: sec(`background:${TINT};color:${text}`, `
    <div style="text-align:center;margin-bottom:40px">${kick("Ask away")}${h2w("You asked, we answered")}</div>
    <div style="display:grid;gap:14px">
      ${[["Do you have anything for beginners?", "Yes, most of our sessions are made for people starting out. Just tell us when you book."], ["How quickly can I start?", "Usually within the same week. Some sessions have spaces tomorrow."], ["What should I bring?", "Just yourself and comfortable clothes. We provide everything else."]].map(([q, a]) => `<div data-reveal="right" style="justify-self:end;max-width:min(78%,520px);padding:14px 18px;border-radius:20px 20px 4px 20px;background:${primary};color:#fff;line-height:1.5"><h3 style="margin:0;font-size:16px;font-weight:600;color:#fff">${q}</h3></div>
      <div data-reveal="left" data-delay="120" style="display:flex;gap:10px;align-items:flex-end;max-width:min(86%,600px)">${pic("flex:none;width:36px;height:36px;border-radius:50%", "", "portrait")}<p style="margin:0;padding:14px 18px;border-radius:20px 20px 20px 4px;background:${bg};border:1px solid ${border};line-height:1.6">${a}</p></div>`).join("\n      ")}
    </div>
    <div style="margin-top:32px;display:flex;gap:10px;align-items:center;padding:8px 8px 8px 20px;border-radius:999px;background:${bg};border:1px solid ${border}">
      <span style="flex:1;color:${muted};min-width:0">Something else on your mind?</span>${btn("Ask us", "contact.html", "padding:11px 22px", "data-magnetic")}</div>`, 820) },

  { id: "wb31", name: "Two-column FAQ with topic band", description: "A moving band of topic chips under the heading, then numbered open-and-close questions in two columns fading in.", html: sec(`background:${bg};color:${text};overflow:hidden`, `
    <style>.wb31-q summary{list-style:none;cursor:pointer;display:grid;grid-template-columns:44px 1fr;gap:12px;padding:20px 0;font-weight:600;font-size:17px}.wb31-q summary::-webkit-details-marker{display:none}</style>
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:16px">${h2p("Frequently asked")}<p style="margin:0;color:${muted};max-width:380px;line-height:1.6">Short answers to the questions we hear every week.</p></div>
    <div data-marquee style="margin:32px 0 36px;padding:14px 0;border-top:1px solid ${border};border-bottom:1px solid ${border}"><div class="marquee-track">
      ${["Opening hours", "Booking", "Prices", "Parking", "Accessibility", "Gift cards", "Groups", "Cancellations"].map((w) => `<span style="white-space:nowrap;padding:8px 16px;border-radius:999px;border:1px solid ${border};font-size:14px;font-weight:600">${w}</span>`).join("")}
    </div></div>
    <div class="wb31-q" data-stagger="fade" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:0 clamp(24px,4vw,56px)">
      ${[["What are your opening hours?", "Monday to Saturday, 9:00 to 17:30, and late on Thursdays."], ["How do I book?", "Online in a few clicks, by phone, or at the front desk."], ["How much does it cost?", "See our pricing page. First visits are free."], ["Where can I park?", "There is free parking behind the building."], ["Is the building accessible?", "Yes, with step-free access and an accessible toilet."], ["Do you sell gift cards?", "Yes, in any amount, by email or printed."]].map(([q, a], i) => `<details style="border-top:1px solid ${border}"><summary><span style="color:${accent};font-weight:800">0${i + 1}</span><span>${q}</span></summary><p style="margin:0 0 20px 56px;color:${muted};line-height:1.6">${a}</p></details>`).join("\n      ")}
    </div>`) },
];

/* ---------------------------------------------------------------- pricing */
const plan = (name: string, price: string, note: string, feats: string[], featured: boolean) => `<div style="position:relative;display:flex;flex-direction:column;gap:18px;padding:clamp(24px,3vw,32px);border-radius:20px;background:${bg};border:${featured ? `2px solid ${primary}` : `1px solid ${border}`}">
  ${featured ? `<span style="position:absolute;top:-13px;left:24px;padding:4px 12px;border-radius:999px;background:${primary};color:#fff;font-size:12px;font-weight:700">Most chosen</span>` : ""}
  <h3 style="margin:0;font-size:18px">${name}</h3>
  <p style="margin:0;font-size:clamp(36px,4vw,48px);font-weight:800;line-height:1;letter-spacing:-.02em">${price}<span style="font-size:15px;font-weight:500;color:${muted}"> ${note}</span></p>
  <ul style="list-style:none;margin:0;padding:0;display:grid;gap:10px;font-size:15px">${feats.map((f) => `<li style="display:flex;gap:10px"><span aria-hidden="true" style="color:${accent};font-weight:700">✓</span>${f}</li>`).join("")}</ul>
  <a href="contact.html" style="margin-top:auto;display:block;text-align:center;padding:13px;border-radius:12px;font-weight:600;text-decoration:none;${featured ? `background:${primary};color:#fff` : `border:1px solid ${border};color:${text}`}">Choose ${name}</a></div>`;

const PRICING: SectionVariant[] = [
  { id: "wb32", name: "Billing switch with spotlight cards", description: "A pill switch between monthly and yearly prices, with plan cards that catch a light following the mouse.", html: sec(`background:${bg};color:${text}`, `
    <style>.wb32-tabs [role=tablist]{border:0;justify-content:center;gap:0;width:max-content;max-width:100%;margin:0 auto;padding:4px;border-radius:999px;background:${surface};border:1px solid ${border}}.wb32-tabs [role=tab]{margin:0;border:0;border-radius:999px;padding:10px 20px;color:${muted}}.wb32-tabs [role=tab][aria-selected=true]{background:${primary};color:#fff}</style>
    <div style="text-align:center;margin-bottom:28px">${kick("Pricing")}${h2w("Simple plans, honest prices")}</div>
    <div class="wb32-tabs" data-tabs>
      <div role="tablist" aria-label="Billing period">${tab("wb32", 1, "Monthly", true)}${tab("wb32", 2, "Yearly – save 20%", false)}</div>
      ${[["$19", "$39", "$79", "/ month"], ["$15", "$31", "$63", "/ month, billed yearly"]].map(([a, b, c, note], i) =>
        panel("wb32", i + 1, `<div data-spotlight style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:20px;padding-top:12px;align-items:stretch">
        ${plan("Starter", a, note, ["One person", "Core features", "Email support"], false)}
        ${plan("Plus", b, note, ["Up to five people", "Everything in Starter", "Priority support"], true)}
        ${plan("Studio", c, note, ["Unlimited people", "Everything in Plus", "A named contact"], false)}</div>`)).join("\n      ")}
    </div>`) },

  { id: "wb33", name: "Bento plans with featured tile", description: "Plans in a bento grid: a tall dark featured plan with drifting colour that leans toward the mouse, counting prices, tiles rising in.", html: sec(`background:${TINT};color:${text}`, `
    <style>.wb33-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.wb33-f{grid-row:span 2}.wb33-w{grid-column:span 2}@media (max-width:860px){.wb33-g{grid-template-columns:1fr}.wb33-f,.wb33-w{grid-row:auto;grid-column:auto}}</style>
    <div style="margin-bottom:36px">${kick("Plans")}${h2p("Pick what fits, change any time")}</div>
    <div class="wb33-g" data-stagger="rise">
      <div class="wb33-f" data-tilt data-tilt-max="6" style="position:relative;overflow:hidden;isolation:isolate;display:flex;flex-direction:column;justify-content:space-between;gap:28px;padding:clamp(26px,3vw,36px);border-radius:24px;background:${DARK};color:#fff">
        <div data-mesh aria-hidden="true" style="position:absolute;inset:0;border-radius:24px;z-index:0"></div>
        <div style="position:relative"><span style="display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(255,255,255,.14);font-size:12px;font-weight:700">Most popular</span>
          <h3 style="margin:18px 0 8px;font-size:26px;color:#fff">Complete</h3><p style="margin:0;font-size:clamp(48px,6vw,72px);font-weight:800;line-height:1"><span data-count>$89</span><span style="font-size:16px;font-weight:500;color:${W1}"> / month</span></p>
          <ul style="list-style:none;margin:24px 0 0;padding:0;display:grid;gap:10px;color:${W1}">${["Everything we offer", "Unlimited sessions", "Personal check-ins", "Priority booking"].map((f) => `<li>✓ &nbsp;${f}</li>`).join("")}</ul></div>
        <a href="contact.html" style="position:relative;display:block;text-align:center;padding:14px;border-radius:12px;background:#fff;color:${primary};font-weight:700;text-decoration:none">Choose Complete</a></div>
      ${[["Essentials", "$29", "The basics, done well."], ["Regular", "$49", "For people who come every week."]].map(([n, p, d]) => `<div style="padding:26px;border-radius:24px;background:${bg};border:1px solid ${border}">
        <h3 style="margin:0 0 6px;font-size:19px">${n}</h3><p style="margin:0 0 10px;color:${muted}">${d}</p><p style="margin:0 0 18px;font-size:36px;font-weight:800"><span data-count>${p}</span><span style="font-size:14px;font-weight:500;color:${muted}"> / month</span></p>${link(`Choose ${n}`, "contact.html")}</div>`).join("")}
      <div class="wb33-w" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:18px;padding:26px;border-radius:24px;border:1px dashed ${primary};background:${bg}">
        <div><h3 style="margin:0 0 6px;font-size:19px">Need something bigger?</h3><p style="margin:0;color:${muted}">Teams, schools and groups get a custom quote within a day.</p></div>${btn("Ask for a quote", "contact.html", "padding:12px 22px")}</div>
    </div>`) },

  { id: "wb34", name: "Price board with dotted leaders", description: "A menu-style price list with dotted lines between each item and its price, sliding in row by row beside a photo that rises open.", html: sec(`background:${surface};color:${text}`, `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:clamp(32px,6vw,88px);align-items:start">
      <figure style="margin:0">${pic("aspect-ratio:3/4;border-radius:200px 200px 16px 16px", `data-mask="up"`)}<figcaption style="margin-top:12px;color:${muted};font-size:14px;text-align:center">All prices include materials and tax.</figcaption></figure>
      <div>${kick("Price list")}${h2w("What it costs", "margin-bottom:32px")}
        ${[["Sessions", [["Single session", "45 min", "$35"], ["Double session", "90 min", "$60"], ["Taster for newcomers", "30 min", "Free"]]], ["Packages", [["Five sessions", "Valid 3 months", "$160"], ["Ten sessions", "Valid 6 months", "$300"], ["Gift card", "Any amount", "From $25"]]]].map(([g, rows]) => `<h3 style="margin:0 0 6px;font-size:14px;letter-spacing:.16em;text-transform:uppercase;color:${accent}">${g}</h3>
        <ul data-stagger="left" style="list-style:none;margin:0 0 32px;padding:0">${(rows as string[][]).map(([n, d, p]) => `<li style="padding:14px 0"><div style="display:flex;align-items:baseline;gap:10px"><span style="font-weight:700;font-size:clamp(17px,1.6vw,19px)">${n}</span><span aria-hidden="true" style="flex:1;min-width:20px;border-bottom:2px dotted ${border};translate:0 -4px"></span><span style="font-weight:800;font-size:clamp(17px,1.6vw,19px);color:${primary}">${p}</span></div><p style="margin:4px 0 0;color:${muted};font-size:14px">${d}</p></li>`).join("")}</ul>`).join("\n        ")}
        ${btn("Book a session", "contact.html", "border-radius:8px")}</div>
    </div>`) },

  { id: "wb35", name: "Plans with capacity bars", description: "Each plan on a wide row with counting prices and bars that fill to show how much it includes, rows rising in one after another.", html: sec(`background:${bg};color:${text}`, `
    <div style="max-width:640px;margin-bottom:clamp(32px,5vw,56px)">${kick("Compare")}${h2p("See how much each plan gives you")}</div>
    <div style="border-top:2px solid ${text}">
      ${[["Light", "$12", 25, 20, "For trying things out"], ["Standard", "$29", 60, 50, "For regular use"], ["Unlimited", "$59", 100, 100, "For people who are here every day"]].map(([n, p, a, b, d], i) => `<div data-reveal="rise" data-delay="${i * 120}" style="display:flex;flex-wrap:wrap;align-items:center;gap:20px clamp(24px,4vw,56px);padding:clamp(22px,3vw,32px) 0;border-bottom:1px solid ${border}">
        <div style="flex:1 1 200px"><h3 style="margin:0 0 4px;font-size:22px">${n}</h3><p style="margin:0 0 10px;color:${muted};font-size:14px">${d}</p><p style="margin:0;font-size:36px;font-weight:800;line-height:1"><span data-count>${p}</span><span style="font-size:14px;font-weight:500;color:${muted}"> / month</span></p></div>
        <div style="flex:2 1 280px;display:grid;gap:12px">
          <div><p style="margin:0 0 6px;font-size:13px;color:${muted}">Bookings each month</p><div class="ui-bar" style="height:10px;border-radius:999px"><span class="ui-bar-fill" style="--w:${a}%;padding:0" data-bar="${a}"></span></div></div>
          <div><p style="margin:0 0 6px;font-size:13px;color:${muted}">Extras included</p><div class="ui-bar" style="height:10px;border-radius:999px"><span class="ui-bar-fill" style="--w:${b}%;padding:0" data-bar="${b}"></span></div></div></div>
        <div style="flex:0 0 auto">${btn(`Choose ${n}`, "contact.html", i === 1 ? "" : `background:transparent;color:${text};border:1px solid ${border}`)}</div></div>`).join("\n      ")}
    </div>`) },

  { id: "wb36", name: "Plan carousel with lift cards", description: "Four plans in a sliding row of cards with a coloured top edge that lift on hover, under a rising headline.", html: sec(`background:${surface};color:${text}`, `
    <style>.wb36-c{transition:translate .35s ease,box-shadow .35s ease}.wb36-c:hover{translate:0 -8px;box-shadow:0 26px 44px -28px rgba(0,0,0,.4)}</style>
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:16px;margin-bottom:36px">
      <div>${kick("Memberships")}${h2w("Find your membership")}</div><p style="margin:0;color:${muted};max-width:360px;line-height:1.6">Every plan includes a free first visit. Swipe to see them all.</p></div>
    <div class="ui-carousel" data-carousel aria-label="Membership plans" style="--carousel-item:min(300px,85%)"><ul class="ui-carousel-track">
      ${[["Day pass", "$15", "one visit", ["Any single day", "All open sessions"], 30], ["Monthly", "$45", "per month", ["Unlimited visits", "Book a week ahead"], 55], ["Annual", "$420", "per year", ["Two months free", "Bring a guest monthly"], 80], ["Family", "$95", "per month", ["Up to four people", "Kids' sessions included"], 100]].map(([n, p, u, f, mix], i) => `<li style="padding:10px 0"><div class="wb36-c" style="height:100%;box-sizing:border-box;display:flex;flex-direction:column;gap:16px;padding:28px;border-radius:18px;background:${bg};border:1px solid ${border};border-top:6px solid color-mix(in srgb, ${primary} ${mix}%, ${surface})">
        <h3 style="margin:0;font-size:20px">${n}</h3><p style="margin:0;font-size:40px;font-weight:800;line-height:1">${p}<span style="font-size:14px;font-weight:500;color:${muted}"> ${u}</span></p>
        <ul style="list-style:none;margin:0;padding:0;display:grid;gap:8px;color:${muted}">${(f as string[]).map((x) => `<li>– ${x}</li>`).join("")}</ul>
        <a href="contact.html"${i === 1 ? " data-magnetic" : ""} style="margin-top:auto;display:block;text-align:center;padding:12px;border-radius:999px;font-weight:600;text-decoration:none;${i === 1 ? `background:${primary};color:#fff` : `border:1px solid ${border};color:${text}`}">Choose ${n}</a></div></li>`).join("\n      ")}
    </ul></div>`) },
];

export const PACK_B: Record<string, SectionVariant[]> = {
  contact: CONTACT,
  events: EVENTS,
  news: NEWS,
  cta: CTA,
  how: HOW,
  faq: FAQ,
  pricing: PRICING,
};
