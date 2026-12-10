import type { SectionVariant } from "./sections";
/* Pack NAV: 100 headers, ten layouts in ten looks, so a site's menu bar is chosen, not always "name left, links right". Every one is a real header: a skip
   link, a labelled <nav>, a menu button that opens the links on phones (aria-expanded kept in step, Escape closes it), and a dropdown (the motion kit's
   data-menu) so pages can sit under another page. The links inside [data-cms-navlinks] are samples: when a header is added to a site, the editor puts the
   site's own pages and dropdowns there (sitenav.ts). Colours come from the site's custom properties, so every look follows the brand. */

const V = (name: string, fallback: string) => `var(--${name}, ${fallback})`;
const bg = V("background", "#fff"), surface = V("surface", "#f6f6f6"), text = V("text", "#101828"), muted = V("muted", "#667085"), border = V("border", "#e4e7ec"), primary = V("primary", "#2563eb");

type Look = { key: string; name: string; bar: string; fg: string; line: string; link: string; hover: string; cta: string; extra?: string };
type Layout = { key: string; name: string; says: string; build: (p: Parts) => string; row?: string; always?: boolean };
type Parts = { brand: string; nav: string; cta: string; btn: string; info: string };

const LOOKS: Look[] = [
  { key: "a", name: "light", bar: bg, fg: text, line: `1px solid ${border}`, link: "font-weight:500", hover: `color:${primary}`, cta: `background:${primary};color:#fff` },
  { key: "b", name: "dark", bar: text, fg: bg, line: "0", link: "font-weight:500;opacity:.86", hover: "opacity:1", cta: `background:${bg};color:${text}` },
  { key: "c", name: "in the brand colour", bar: primary, fg: "#fff", line: "0", link: "font-weight:600", hover: "text-decoration:underline;text-underline-offset:6px", cta: `background:#fff;color:${primary}` },
  { key: "d", name: "see-through with blur", bar: `color-mix(in srgb, ${bg} 72%, transparent)`, fg: text, line: `1px solid color-mix(in srgb, ${border} 60%, transparent)`, link: "font-weight:500", hover: `color:${primary}`, cta: `background:${text};color:${bg}`, extra: "-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)" },
  { key: "e", name: "soft tint", bar: surface, fg: text, line: "0", link: "font-weight:500", hover: `background:${bg}`, cta: `background:${primary};color:#fff` },
  { key: "f", name: "underline that slides in", bar: bg, fg: text, line: `1px solid ${border}`, link: "font-weight:500;background:linear-gradient(currentColor,currentColor) 0 100%/0 2px no-repeat;transition:background-size .3s", hover: "background-size:100% 2px", cta: `border:1.5px solid ${text};color:${text}` },
  { key: "g", name: "pill on hover", bar: bg, fg: text, line: `1px solid ${border}`, link: "font-weight:500;padding:8px 14px!important;border-radius:999px;transition:background .2s", hover: `background:color-mix(in srgb, ${primary} 12%, transparent)`, cta: `background:${primary};color:#fff;border-radius:999px!important` },
  { key: "h", name: "with a strong bottom line", bar: bg, fg: text, line: `3px solid ${primary}`, link: "font-weight:600", hover: `color:${primary}`, cta: `background:${primary};color:#fff;border-radius:0!important` },
  { key: "i", name: "small capitals", bar: bg, fg: text, line: `1px solid ${border}`, link: "font-size:12.5px;font-weight:600;letter-spacing:.16em;text-transform:uppercase", hover: `color:${primary}`, cta: `border:1px solid ${text};color:${text};font-size:12.5px;letter-spacing:.14em;text-transform:uppercase;border-radius:0!important` },
  { key: "j", name: "big bold words", bar: bg, fg: text, line: "0", link: "font-size:18px;font-weight:700;letter-spacing:-.01em", hover: `color:${primary}`, cta: `background:${text};color:${bg};font-size:16px` },
];

const row = (justify: string, gap = "12px 28px") => `display:flex;flex-wrap:wrap;align-items:center;justify-content:${justify};gap:${gap}`;
const wrap = "max-width:1180px;margin:0 auto;padding:14px 24px";
const LAYOUTS: Layout[] = [
  { key: "1", name: "Name left, links right", says: "the name on the left, the links and one button on the right", build: (p) => `<div class="hx-row" style="${wrap};${row("space-between")}">${p.brand}${p.btn}<div class="hx-end" style="${row("flex-end")}">${p.nav}${p.cta}</div></div>` },
  { key: "2", name: "Links in the middle", says: "the name on the left, the links centred and the button on the right", build: (p) => `<div class="hx-row" style="${wrap};display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:16px">${p.brand}${p.nav}<div style="${row("flex-end")}">${p.cta}${p.btn}</div></div>` },
  { key: "3", name: "Centred name, links below", says: "the name in the middle and the links on a line under it", build: (p) => `<div class="hx-row" style="${wrap};${row("center", "10px")};flex-direction:column;text-align:center">${p.brand}${p.btn}${p.nav}</div>` },
  { key: "4", name: "Name in the middle, links either side", says: "links on the left, the name in the centre, the button on the right", build: (p) => `<div class="hx-row" style="${wrap};display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:16px">${p.nav}${p.brand}<div style="${row("flex-end")}">${p.cta}${p.btn}</div></div>` },
  { key: "5", name: "Menu button only", says: "a clean bar with the name and a Menu button that opens the links as a panel, on every screen size", always: true, build: (p) => `<div class="hx-row" style="${wrap};${row("space-between")}">${p.brand}<div style="${row("flex-end")}">${p.cta}${p.btn}</div>${p.nav}</div>` },
  { key: "6", name: "Floating rounded bar", says: "a rounded bar that floats a little below the top of the screen", row: "margin:12px auto 0;max-width:1180px;border-radius:18px;box-shadow:0 10px 30px rgba(16,24,40,.08)", build: (p) => `<div class="hx-row" style="padding:10px 18px;${row("space-between")}">${p.brand}${p.btn}<div class="hx-end" style="${row("flex-end")}">${p.nav}${p.cta}</div></div>` },
  { key: "7", name: "Info line on top", says: "a thin line for opening times and a phone number above the main bar", build: (p) => `${p.info}<div class="hx-row" style="${wrap};${row("space-between")}">${p.brand}${p.btn}<div class="hx-end" style="${row("flex-end")}">${p.nav}${p.cta}</div></div>` },
  { key: "8", name: "Name and links together", says: "the name and the links side by side on the left, the button alone on the right", build: (p) => `<div class="hx-row" style="${wrap};${row("space-between")}"><div style="${row("flex-start", "12px 36px")}">${p.brand}${p.nav}</div><div style="${row("flex-end")}">${p.cta}${p.btn}</div></div>` },
  { key: "9", name: "Two rows", says: "a tall first row with the name and the button, the links on a ruled row below", build: (p) => `<div class="hx-row" style="${wrap};${row("space-between")};padding-top:20px;padding-bottom:20px">${p.brand}<div style="${row("flex-end")}">${p.cta}${p.btn}</div></div><div class="hx-sub" style="border-top:1px solid color-mix(in srgb, currentColor 14%, transparent)"><div style="${wrap};padding-top:10px;padding-bottom:10px">${p.nav}</div></div>` },
  { key: "10", name: "Links with dividers", says: "the name on the left and the links on the right, split by thin dividers", build: (p) => `<div class="hx-row hx-div" style="${wrap};${row("space-between")}">${p.brand}${p.btn}<div class="hx-end" style="${row("flex-end")}">${p.nav}${p.cta}</div></div>` },
];

const SAMPLE = (cls: string) => `<a class="${cls}" href="index.html" aria-current="page">Home</a><a class="${cls}" href="about.html">About</a><div class="nav-drop" data-menu><button type="button" class="${cls}" data-menu-button aria-expanded="false">Services</button><div class="nav-drop-panel" data-menu-panel hidden><a href="services.html">All services</a><a href="services.html">First service</a><a href="services.html">Second service</a></div></div><a class="${cls}" href="contact.html">Contact</a>`;

function header(l: Layout, k: Look, id: string): string {
  const s = `.hx-${id}`;
  const css = `<style>${s}{position:sticky;top:0;z-index:60;font-family:inherit}${s} a{color:inherit;text-decoration:none}
${s} .hx-a{display:inline-flex;align-items:center;gap:6px;padding:8px 2px;border:0;background:none;font:inherit;color:inherit;cursor:pointer;${k.link}}${s} .hx-a:hover,${s} .hx-a[aria-current="page"],${s} .hx-a[data-current],${s} .hx-a[aria-expanded="true"]{${k.hover}}
${s} .hx-a:focus-visible,${s} .hx-btn:focus-visible,${s} .hx-cta:focus-visible{outline:2px solid currentColor;outline-offset:3px}
${s} .hx-links{display:flex;flex-wrap:wrap;align-items:center;gap:6px 22px}${l.key === "10" ? `${s} .hx-links>*+*{border-left:1px solid color-mix(in srgb, currentColor 22%, transparent);padding-left:22px}` : ""}
${s} [data-menu-panel]{background:${bg};color:${text};border-color:${border}}${s} [data-menu-panel] a{color:inherit}${s} [data-menu-panel] a:hover,${s} [data-menu-panel] a[aria-current="page"]{background:${surface}}
${s} .hx-cta{display:inline-block;padding:10px 18px;border-radius:10px;font-weight:600;white-space:nowrap;${k.cta}}
${s} .hx-btn{display:${l.always ? "inline-flex" : "none"};align-items:center;gap:8px;min-height:44px;padding:10px 14px;border:1px solid color-mix(in srgb, currentColor 30%, transparent);border-radius:10px;background:transparent;color:inherit;font:600 14px/1 inherit;cursor:pointer}
${s} .hx-skip{position:absolute;left:-9999px;top:0;z-index:1000;padding:10px 14px;background:#111;color:#fff;font:600 14px/1.2 system-ui,sans-serif}${s} .hx-skip:focus{left:8px;top:8px}
${l.always ? `${s} .hx-nav{flex-basis:100%;display:none}${s} .hx-nav.is-open{display:block}${s} .hx-links{flex-direction:column;align-items:flex-start;gap:4px;padding:12px 0}${s} .hx-links .hx-a{font-size:22px}${s} [data-menu-panel]{position:static;min-width:0;border:0;background:none;color:inherit;padding:0 0 0 14px}${s} [data-menu-panel] a:hover,${s} [data-menu-panel] a[aria-current="page"]{background:none;text-decoration:underline}` : `@media(max-width:860px){${s} .hx-btn{display:inline-flex}${s} .hx-row{display:flex!important;flex-wrap:wrap;justify-content:space-between}${s} .hx-end{flex-basis:100%;justify-content:flex-start!important}${s} .hx-nav{flex-basis:100%;display:none;order:9}${s} .hx-nav.is-open{display:block}${s} .hx-links{flex-direction:column;align-items:flex-start;gap:2px;padding:8px 0}${s} .hx-links>*+*{border-left:0!important;padding-left:0!important}${s} .hx-links .hx-a{padding:10px 0;min-height:44px}${s} .hx-cta{display:none}${s} .hx-sub{border-top:0!important}${s} [data-menu-panel]{position:static;min-width:0;border:0;background:none;color:inherit;padding:0 0 0 14px}${s} [data-menu-panel] a:hover,${s} [data-menu-panel] a[aria-current="page"]{background:none;text-decoration:underline}}`}</style>`;
  const brand = `<a class="hx-brand" href="index.html" style="font-weight:800;font-size:${l.key === "9" ? "26px" : "20px"};letter-spacing:-.01em;white-space:nowrap">[Name]</a>`;
  const btn = `<button class="hx-btn" type="button" aria-expanded="false" aria-controls="hx-nav-${id}">Menu</button>`;
  const nav = `<nav id="hx-nav-${id}" class="hx-nav" aria-label="Main"><div class="hx-links" data-cms-navlinks>${SAMPLE("hx-a")}</div></nav>`;
  const cta = `<a class="hx-cta" href="contact.html">Get in touch</a>`;
  const info = `<div style="background:${primary};color:#fff;font-size:13px;padding:7px 24px;text-align:center">[Opening times] · [phone number]</div>`;
  const js = `<script>(function(){var h=document.querySelector('.hx-${id}');if(!h)return;var b=h.querySelector('.hx-btn'),n=h.querySelector('.hx-nav');if(!b||!n)return;function set(o){n.classList.toggle('is-open',o);b.setAttribute('aria-expanded',o?'true':'false')}b.addEventListener('click',function(){set(!n.classList.contains('is-open'))});document.addEventListener('keydown',function(e){if(e.key==='Escape'&&n.classList.contains('is-open')){set(false);b.focus()}});n.addEventListener('click',function(e){if(e.target.closest('a'))set(false)})})()</script>`;
  const shell = l.key === "6" ? `background:transparent;color:${k.fg};padding:0 12px` : `background:${k.bar};color:${k.fg};border-bottom:${k.line};${k.extra ?? ""}`;
  const inner = l.build({ brand, nav, cta, btn, info });
  const body = l.key === "6" ? `<div style="background:${k.bar};border:${k.line === "0" ? "0" : k.line};${k.extra ?? ""};${l.row}">${inner}</div>` : inner;
  return `<header class="hx-${id}" style="${shell}">${css}<a class="hx-skip" href="#main">Skip to content</a>${body}${js}</header>`;
}

/** The 100 headers: every layout in every look. Ids hx1a … hx10j. */
export const NAV_STYLES: SectionVariant[] = LAYOUTS.flatMap((l) => LOOKS.map((k) => {
  const id = `hx${l.key}${k.key}`;
  return { id, name: `${l.name}, ${k.name}`, description: `A header with ${l.says}, ${k.name}. The links fold into a Menu button on phones, and pages can sit in a dropdown.`, html: header(l, k, id) };
}));

export const PACK_NAV: Record<string, SectionVariant[]> = { navbar: NAV_STYLES };
