import type { SectionVariant } from "./sections";
/* Pack I: designs built on the motion kit's newer modules, after premium Framer references such as consilio.framer.website: a hero with flowing lines,
   a hero over a background video with a pause button, a values block whose picture grows while it scrolls in, service cards that zoom and lift under the
   pointer, questions that open smoothly, and logo and word strips that fade out at their ends. The motion lives in the kit (js/kit.js, css/kit.css), so the
   HTML stays plain and editable; everything is shown complete without JavaScript and stands still for reduced motion. Picture boxes are placeholder frames
   the editor fills with the site's photos. Customer names are marked as sample. */

const V = (name: string, fallback: string) => `var(--${name}, ${fallback})`;
const bg = V("background", "#fff"), surface = V("surface", "#f6f6f6"), text = V("text", "#101828"), muted = V("muted", "#667085"), border = V("border", "#e4e7ec"), primary = V("primary", "#2563eb");
const NIGHT = `color-mix(in srgb, ${primary} 22%, #061214)`;
const GLOW = `color-mix(in srgb, ${primary} 55%, #5eead4)`;
const PAD = "clamp(64px,9vw,112px) 24px";
const frame = (label: string, style: string) => `<div role="img" aria-label="Placeholder ${label}" style="background:${surface};border:1px solid ${border};${style}"></div>`;
const arrowBtn = (label: string, href = "#contact") => `<a href="${href}" data-hover="arrow" style="display:inline-flex;align-items:stretch;border-radius:4px;overflow:hidden;background:${GLOW};color:#061214;font-weight:600;text-decoration:none"><span style="padding:14px 26px">${label}</span><span style="display:grid;place-items:center;width:46px;margin:4px;background:#061214;color:${GLOW}"><span class="arrow" aria-hidden="true">&#8599;</span></span></a>`;
const dark = "--text:#fff;--muted:rgba(255,255,255,.74);--border:rgba(255,255,255,.16);--surface:rgba(255,255,255,.06)";
const DARK_CSS = "<style>.sx-dark :is(h1,h2,h3,h4,p,li,b,strong,summary){color:inherit}</style>";

const hero: SectionVariant[] = [
  { id: "ix1", name: "Flowing lines behind a big headline", description: "A dark hero with thin lines that wave slowly behind a large headline, a button whose arrow slides, a small picture and a strip of names that fades at both ends.",
    html: `<section class="sx-dark" data-lines style="padding:clamp(72px,10vw,128px) 24px clamp(40px,6vw,64px);background:${NIGHT};color:#fff;overflow:hidden;--lines:${GLOW}">${DARK_CSS}
      <div style="${dark};max-width:1200px;margin:0 auto">
        <h1 data-words style="margin:0 0 clamp(48px,10vw,140px);font-size:clamp(42px,7.4vw,104px);line-height:1;letter-spacing:-.035em;max-width:13ch">A big promise about what you <span style="color:${GLOW}">do best</span></h1>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:32px;align-items:end">
          <div data-reveal="rise"><p style="margin:0 0 26px;padding-bottom:26px;border-bottom:1px solid rgba(255,255,255,.14);font-size:clamp(18px,1.6vw,22px);line-height:1.45;max-width:30ch">One or two lines on who you help and the result they get. Replace this text with your own.</p>${arrowBtn("Book a call")}</div>
          <div data-reveal="fade" style="justify-self:end;width:min(100%,360px)">${frame("hero picture", "aspect-ratio:16/9;border-radius:6px;width:100%;border:0")}</div>
        </div>
        <div data-sample style="margin-top:clamp(40px,6vw,64px);padding-top:28px;border-top:1px solid rgba(255,255,255,.12)"><div data-marquee data-edges><div class="marquee-track" style="gap:64px;font-size:22px;font-weight:700;opacity:.55">${["Client one", "Client two", "Client three", "Client four", "Client five", "Client six"].map((c) => `<span style="white-space:nowrap">${c}</span>`).join("")}</div></div></div>
      </div></section>` },
  { id: "ix2", name: "Headline over a background video", description: "Your own video plays quietly behind the headline, with a pause button in the corner. A still picture shows first, on phones that save data and for people who ask for less motion.",
    html: `<section class="sx-dark" data-video-bg style="min-height:min(86vh,760px);display:grid;align-items:end;padding:${PAD};background:#0b1114;color:#fff">${DARK_CSS}
      ${frame("background video still", "position:absolute;inset:0;z-index:-3;border:0;width:100%;height:100%")}
      <video muted loop playsinline autoplay preload="metadata" aria-hidden="true"></video>
      <div aria-hidden="true" style="position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(6,10,12,.15),rgba(6,10,12,.78))"></div>
      <div style="${dark};max-width:1200px;width:100%;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:28px;align-items:end">
        <div><h1 data-words style="margin:0 0 18px;font-size:clamp(40px,6.4vw,88px);line-height:1;letter-spacing:-.03em;max-width:14ch">Show what you do, in motion</h1><p data-reveal="rise" style="margin:0 0 28px;font-size:19px;max-width:44ch">A short line under the video. Pick the video in the editor: click it and paste the address of an .mp4 file.</p>${arrowBtn("Get in touch")}</div>
        <div style="justify-self:end"><button type="button" data-video-toggle aria-label="Pause the video" aria-pressed="false"></button></div>
      </div></section>` },
];

const card = (t: string, i: number) => `<article data-hover="lift" style="background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:24px;display:grid;gap:12px;align-content:start"><span aria-hidden="true" style="display:grid;place-items:center;width:44px;height:44px;border-radius:6px;background:rgba(255,255,255,.08);font-weight:700">0${i}</span><h3 style="margin:20px 0 0;font-size:22px">${t}</h3><p style="margin:0;color:var(--muted)">One or two sentences about this value, in plain words.</p></article>`;
const features: SectionVariant[] = [
  { id: "ix3", name: "Values around a picture that grows", description: "Four value cards around a picture in the middle that opens from a small window to its full size while the section scrolls into view.",
    html: `<section class="sx-dark" style="padding:${PAD};background:${NIGHT};color:#fff">${DARK_CSS}<div style="${dark};max-width:1200px;margin:0 auto">
      <div style="text-align:center;max-width:720px;margin:0 auto clamp(40px,6vw,64px)"><p style="margin:0 0 12px;font-size:14px;letter-spacing:.06em;text-transform:uppercase;color:${GLOW}">Our values</p><h2 data-words style="margin:0 0 14px;font-size:clamp(32px,5vw,60px);line-height:1.05;letter-spacing:-.025em">What we stand for, every day</h2><p style="margin:0;color:var(--muted);font-size:18px">One sentence about how you work with the people you serve.</p></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:16px;align-items:stretch">
        <div data-stagger="left" style="display:grid;gap:16px">${card("First value", 1)}${card("Second value", 2)}</div>
        <div data-grow style="border-radius:8px;min-height:420px;position:relative">${frame("values picture", "position:absolute;inset:0;border:0;width:100%;height:100%")}</div>
        <div data-stagger="right" style="display:grid;gap:16px">${card("Third value", 3)}${card("Fourth value", 4)}</div>
      </div></div></section>` },
  { id: "ix4", name: "Service cards that zoom and lift", description: "Three picture cards; under the pointer the picture zooms a little, the card rises and the arrow slides, so each service invites a click.",
    html: `<section style="padding:${PAD};background:${bg};color:${text}"><div style="max-width:1200px;margin:0 auto">
      <div style="display:flex;flex-wrap:wrap;gap:16px 40px;justify-content:space-between;align-items:end;margin-bottom:40px"><h2 data-words style="margin:0;font-size:clamp(32px,4.6vw,56px);line-height:1.05;letter-spacing:-.025em;max-width:16ch">Help for every stage of your plans</h2><p style="margin:0;color:${muted};max-width:38ch">One line about what links your services together.</p></div>
      <div data-stagger="rise" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:20px">${["First service", "Second service", "Third service"].map((s) => `<a href="#contact" data-hover="zoom lift arrow" style="display:grid;color:inherit;text-decoration:none;border:1px solid ${border};border-radius:10px;overflow:hidden;background:${bg}"><div style="overflow:hidden;aspect-ratio:4/3">${frame(`${s.toLowerCase()} picture`, "width:100%;height:100%;border:0")}</div><div style="padding:22px 24px 26px;display:grid;gap:8px"><h3 style="margin:0;font-size:22px;display:flex;justify-content:space-between;gap:12px">${s} <span class="arrow" aria-hidden="true" style="color:${primary}">&#8599;</span></h3><p style="margin:0;color:${muted}">Say what this service does for the client in one sentence.</p></div></a>`).join("")}</div>
    </div></section>` },
];

const qa = [["How do we get started?", "Send us a message or book a call. We reply within one working day and agree the next step with you."], ["How much does it cost?", "Every job gets a clear price in writing before we start. Replace this answer with your own."], ["How long does it take?", "Most work is finished within a few weeks. We tell you the dates at the start."], ["Can we change the plan later?", "Yes. Tell us what has changed and we adjust the plan with you."]];
const faq: SectionVariant[] = [
  { id: "ix5", name: "Questions that slide open", description: "A heading on the left and questions on the right that slide open and closed smoothly, with a plus that turns into a cross.",
    html: `<section style="padding:${PAD};background:${bg};color:${text}"><div style="max-width:1200px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:40px;align-items:start">
      <div><h2 data-words style="margin:0 0 14px;font-size:clamp(32px,4.6vw,56px);line-height:1.05;letter-spacing:-.025em">Questions people ask us</h2><p style="margin:0;color:${muted};max-width:36ch">Not here? <a href="#contact" style="color:${primary}">Ask us directly</a>.</p></div>
      <div data-faq data-stagger="rise">${qa.map(([q, a], i) => `<details${i === 0 ? " open" : ""} style="border-top:1px solid ${border}${i === qa.length - 1 ? `;border-bottom:1px solid ${border}` : ""}"><summary style="display:flex;gap:16px;align-items:center;padding:22px 0;font-size:19px;font-weight:600">${q}<span class="faq-i" aria-hidden="true"></span></summary><p style="margin:0;padding:0 40px 22px 0;color:${muted};line-height:1.6">${a}</p></details>`).join("")}</div>
    </div></section>` },
];

const promote: SectionVariant[] = [
  { id: "ix6", name: "Big word ticker that fades at the ends", description: "Your key words in very large type glide across the page, fading softly into the edges, with a dot between each.",
    html: `<section style="padding:clamp(40px,6vw,72px) 0;background:${surface};color:${text};overflow:hidden"><div data-marquee data-edges style="--edge:14%"><div class="marquee-track" style="gap:0;padding-right:0">${["Strategy", "Leadership", "Partnership", "Craft", "Care"].map((w) => `<span style="display:inline-flex;align-items:center;gap:clamp(24px,4vw,48px);padding-right:clamp(24px,4vw,48px);font-size:clamp(48px,8vw,112px);font-weight:600;letter-spacing:-.03em;white-space:nowrap">${w}<span aria-hidden="true" style="width:.22em;height:.22em;border-radius:50%;background:currentColor"></span></span>`).join("")}</div></div></section>` },
  { id: "ix7", name: "Logo strip that fades at the ends", description: "A calm line of customer names or logos that slides sideways and fades into both edges; it pauses under the pointer.",
    html: `<section data-sample style="padding:clamp(36px,5vw,56px) 24px;background:${bg};color:${text}"><div style="max-width:1200px;margin:0 auto"><p style="margin:0 0 22px;text-align:center;color:${muted};font-size:15px">Trusted by teams like these (sample names, replace them with clients who agreed to be shown)</p>
      <div data-marquee data-edges style="overflow:hidden"><div class="marquee-track" style="gap:72px;font-size:24px;font-weight:700;color:${muted}">${["Client one", "Client two", "Client three", "Client four", "Client five", "Client six", "Client seven"].map((c) => `<span style="white-space:nowrap">${c}</span>`).join("")}</div></div></div></section>` },
];

export const PACK_I: Record<string, SectionVariant[]> = { hero, features, faq, promote };
