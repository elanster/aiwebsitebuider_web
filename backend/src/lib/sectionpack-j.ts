import type { SectionVariant } from "./sections";
/* Pack J: designs built on what the motion survey of 90 Framer and Webflow templates found most (scripts/survey-motion.ts): a hero whose layers drift with the
   mouse and whose headline comes into focus letter by letter, cards that pile up while you scroll, a big picture that grows and straightens with the scroll,
   steps that flip up into place, and buttons whose words roll under the pointer. The motion lives in the kit (js/kit.js, css/kit.css); the HTML is plain,
   complete without JavaScript and still for reduced motion. Picture boxes are placeholder frames the editor fills with the site's photos. */

const V = (name: string, fallback: string) => `var(--${name}, ${fallback})`;
const bg = V("background", "#fff"), surface = V("surface", "#f6f6f6"), text = V("text", "#101828"), muted = V("muted", "#667085"), border = V("border", "#e4e7ec"), primary = V("primary", "#2563eb"), accent = V("accent", "#f97316");
const PAD = "clamp(64px,9vw,112px) 24px";
const frame = (label: string, style: string) => `<div role="img" aria-label="Placeholder ${label}" style="background:${surface};border:1px solid ${border};${style}"></div>`;
const btn = (label: string, href: string, solid: boolean) => `<a href="${href}" data-roll style="display:inline-block;padding:14px 26px;border-radius:999px;font-weight:600;text-decoration:none;${solid ? `background:${primary};color:#fff` : `border:1px solid ${border};color:${text}`}">${label}</a>`;
const eyebrow = (t: string) => `<p style="margin:0 0 14px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:${primary};font-weight:600">${t}</p>`;

const hero: SectionVariant[] = [
  { id: "jx1", name: "Headline in focus with pictures that follow the mouse", description: "A centred headline that comes into focus letter by letter, two buttons whose words roll under the pointer, and pictures around it that drift with the mouse at different depths; a small badge floats.",
    html: `<section data-pointer style="position:relative;overflow:hidden;padding:clamp(88px,12vw,150px) 24px;background:${bg};color:${text};text-align:center">
      <div aria-hidden="true" data-depth="-24" style="position:absolute;left:4%;top:14%;width:clamp(90px,14vw,190px)">${frame("picture", "aspect-ratio:4/5;border-radius:18px;rotate:-6deg")}</div>
      <div aria-hidden="true" data-depth="40" style="position:absolute;right:5%;top:10%;width:clamp(80px,12vw,170px)">${frame("picture", "aspect-ratio:1;border-radius:50%")}</div>
      <div aria-hidden="true" data-depth="30" style="position:absolute;left:9%;bottom:8%;width:clamp(80px,11vw,150px)">${frame("picture", "aspect-ratio:1;border-radius:18px;rotate:5deg")}</div>
      <div aria-hidden="true" data-depth="-36" style="position:absolute;right:8%;bottom:12%;width:clamp(100px,15vw,210px)">${frame("picture", "aspect-ratio:16/10;border-radius:18px;rotate:-3deg")}</div>
      <div style="position:relative;max-width:820px;margin:0 auto">
        <p data-float="bob" style="display:inline-block;margin:0 0 22px;padding:8px 16px;border-radius:999px;background:color-mix(in srgb, ${accent} 14%, transparent);color:${text};font-size:14px;font-weight:600">New: say what is new here</p>
        <h1 data-letters="blur" style="margin:0 0 22px;font-size:clamp(40px,7vw,92px);line-height:1;letter-spacing:-.035em">Work that people remember</h1>
        <p data-reveal="blur-rise" style="margin:0 auto 34px;max-width:46ch;font-size:clamp(17px,1.5vw,20px);line-height:1.55;color:${muted}">One or two lines on who you help and the result they get. Replace this text with your own.</p>
        <div data-reveal="blur-rise" data-delay="150" style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">${btn("Start a project", "#contact", true)}${btn("See our work", "#work", false)}</div>
      </div></section>` },
];

const features: SectionVariant[] = [
  { id: "jx2", name: "Service cards that pile up as you scroll", description: "A heading on the left stays put while the service cards on the right stick one under the other as you scroll; the cards underneath shrink and dim a little.",
    html: `<section style="padding:${PAD};background:${surface};color:${text}"><div style="max-width:1200px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:clamp(32px,5vw,72px);align-items:start">
      <div style="position:sticky;top:96px">${eyebrow("What we do")}<h2 data-reveal="blur-rise" style="margin:0 0 16px;font-size:clamp(32px,4.4vw,56px);line-height:1.05;letter-spacing:-.03em">Services that move your work forward</h2><p style="margin:0;color:${muted};font-size:18px;line-height:1.55;max-width:38ch">One sentence on how you work with the people you serve.</p></div>
      <div data-stack style="--stack-top:112px">${["First service", "Second service", "Third service", "Fourth service"].map((t, i) => `<article style="padding:clamp(26px,3vw,40px);border-radius:20px;background:${bg};border:1px solid ${border};box-shadow:0 18px 40px -30px rgba(0,0,0,.35)"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:16px;margin-bottom:18px"><h3 style="margin:0;font-size:clamp(22px,2.2vw,30px)">${t}</h3><span style="font-size:15px;color:${muted}">0${i + 1}</span></div><p style="margin:0 0 22px;color:${muted};line-height:1.55">Say what this service does for the client in one or two sentences.</p>${frame(t.toLowerCase() + " picture", "aspect-ratio:16/7;border-radius:12px")}</article>`).join("")}</div>
    </div></section>` },
  { id: "jx4", name: "Steps that flip up into place", description: "Three or four numbered steps whose cards tip up from their bottom edge one after another, with a heading that comes into focus.",
    html: `<section style="padding:${PAD};background:${bg};color:${text}"><div style="max-width:1200px;margin:0 auto">
      <div style="max-width:680px;margin:0 0 clamp(36px,5vw,56px)">${eyebrow("How it works")}<h2 data-reveal="blur" style="margin:0;font-size:clamp(32px,4.4vw,56px);line-height:1.05;letter-spacing:-.03em">From first call to finished work</h2></div>
      <ol style="list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:18px;perspective:900px">${["Talk", "Plan", "Make", "Launch"].map((t, i) => `<li data-reveal="flip" data-delay="${i * 120}" style="padding:28px;border-radius:18px;background:${surface};border:1px solid ${border}"><span style="display:inline-grid;place-items:center;width:40px;height:40px;border-radius:50%;background:${primary};color:#fff;font-weight:700;margin-bottom:22px">${i + 1}</span><h3 style="margin:0 0 10px;font-size:22px">${t}</h3><p style="margin:0;color:${muted};line-height:1.55">One sentence about this step and what the client gets from it.</p></li>`).join("")}</ol>
    </div></section>` },
  { id: "jx5", name: "Work list with pictures that follow the mouse", description: "A ruled list of projects or services; the row under the mouse shows its picture floating beside the pointer, and the cursor dot says View. On phones each row shows a small picture.",
    html: `<section style="padding:${PAD};background:${bg};color:${text}"><div style="max-width:1200px;margin:0 auto">
      <div style="display:flex;justify-content:space-between;align-items:end;gap:24px;flex-wrap:wrap;margin-bottom:clamp(28px,4vw,48px)"><div>${eyebrow("Selected work")}<h2 data-reveal="blur-rise" style="margin:0;font-size:clamp(32px,4.4vw,56px);line-height:1.05;letter-spacing:-.03em">Projects we are proud of</h2></div>${btn("All projects", "#work", false)}</div>
      <ul data-hoverimg data-cursor style="list-style:none;margin:0;padding:0;border-top:1px solid ${border}">${["First project", "Second project", "Third project", "Fourth project"].map((t, i) => `<li data-cursor-label="View" style="display:grid;grid-template-columns:auto 1fr auto;gap:clamp(14px,3vw,40px);align-items:center;padding:clamp(18px,2.6vw,30px) 4px;border-bottom:1px solid ${border}"><div class="hi" role="img" aria-label="Placeholder ${t.toLowerCase()} picture" style="aspect-ratio:4/3;background:${surface};border:1px solid ${border}"></div><a href="#work" style="color:inherit;text-decoration:none;font-size:clamp(22px,3vw,40px);font-weight:600;letter-spacing:-.02em">${t}</a><span style="color:${muted};font-size:15px">Service · Year</span></li>`).join("")}</ul>
    </div></section>` },
];

const promote: SectionVariant[] = [
  { id: "jx3", name: "Big picture that grows and straightens as you scroll", description: "A short statement above one wide picture that starts smaller and slightly turned and grows to full size, level, as it scrolls into view.",
    html: `<section style="padding:${PAD};background:${bg};color:${text};overflow:hidden"><div style="max-width:1200px;margin:0 auto;text-align:center">
      <h2 data-reveal="blur-rise" style="margin:0 auto 18px;max-width:18ch;font-size:clamp(32px,5vw,68px);line-height:1.02;letter-spacing:-.035em">See the work up close</h2>
      <p data-reveal="blur-rise" data-delay="120" style="margin:0 auto clamp(36px,5vw,60px);max-width:46ch;color:${muted};font-size:18px;line-height:1.55">One sentence about the project or the place in the picture.</p>
      <div data-scrub="scale .8 1; rotate -4 0" style="transform-origin:50% 0">${frame("wide picture", "aspect-ratio:16/9;border-radius:clamp(14px,2vw,28px);width:100%")}</div>
    </div></section>` },
];

export const PACK_J: Record<string, SectionVariant[]> = { hero, features, promote };
