import type { SectionVariant } from "./sections";
/* Pack C: animated, visibly different designs for products, promote, restaurant, resume, talks, ministries and next-step sections. */

const V = (name: string, fallback: string) => `var(--${name}, ${fallback})`;
const bg = V("background", "#fff"), surface = V("surface", "#f6f6f6"), text = V("text", "#101828"), muted = V("muted", "#667085"),
  border = V("border", "#e4e7ec"), primary = V("primary", "#2563eb"), accent = V("accent", "#2563eb");
const DARK = `color-mix(in srgb, ${primary} 22%, #0b0f14)`;
const TINT = `color-mix(in srgb, ${primary} 8%, ${bg})`;
const PAD = "clamp(56px,8vw,112px) 24px";
const SOFT_W = "rgba(255,255,255,.78)";

/** A full-width band with the standard wrapper. `attrs` go on the <section> (for data-mesh). */
const band = (inner: string, bgc: string = bg, fg: string = text, attrs = "", extra = "") =>
  `<section${attrs} style="padding:${PAD};background:${bgc};color:${fg};overflow:hidden;${extra}"><div style="max-width:1200px;margin:0 auto;position:relative">${inner}</div></section>`;
/** The exact placeholder pattern the CMS fills; extra attributes (data-mask, data-tilt) go AFTER the style. */
const pic = (style: string, more = "", label = "Placeholder picture") =>
  `<div role="img" aria-label="${label}" style="background:color-mix(in srgb, ${primary} 14%, ${surface});${style}"${more}></div>`;
const face = (style: string, more = "") => pic(style, more, "Placeholder portrait");
const kick = (t: string, color: string = primary) =>
  `<p style="margin:0 0 14px;font-size:13px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${color}">${t}</p>`;
const h2 = (t: string, size = "clamp(34px,5vw,62px)", extra = "", attrs = " data-words") =>
  `<h2${attrs} style="margin:0;font-size:${size};line-height:1.04;letter-spacing:-.02em;color:inherit;${extra}">${t}</h2>`;
const p = (t: string, color: string = muted, extra = "") => `<p style="margin:16px 0 0;max-width:56ch;line-height:1.65;color:${color};${extra}">${t}</p>`;
const btn = (label: string, href: string, magnetic = false, extra = "") =>
  `<a href="${href}"${magnetic ? " data-magnetic" : ""} style="display:inline-flex;align-items:center;gap:10px;padding:15px 28px;border-radius:999px;background:${primary};color:#fff;font-weight:700;text-decoration:none;${extra}">${label}</a>`;
const line = (label: string, href: string, color: string = text) =>
  `<a href="${href}" style="display:inline-flex;gap:8px;align-items:center;color:${color};font-weight:700;text-decoration:none;border-bottom:2px solid currentColor;padding-bottom:3px">${label} &rarr;</a>`;

const GOODS: [string, string, string][] = [
  ["Linen tote", "$38", "Natural linen with a lined inside pocket."],
  ["Stoneware mug", "$24", "Hand-thrown and dishwasher safe."],
  ["Beeswax candle", "$19", "Forty hours of slow, clean burn."],
  ["Wool throw", "$96", "Warm, soft and woven close to home."],
  ["Ceramic vase", "$54", "Matte glaze, each one a little different."],
  ["Notebook set", "$22", "Three notebooks in recycled paper."],
];

/* ---------------------------------------------------------------- products */
const products: SectionVariant[] = [
  {
    id: "wc1", name: "Product shelf carousel", description: "A sliding shelf of tall product cards with a heading whose words rise in and a magnetic shop button.",
    html: band(`<div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:36px"><div>${kick("New this season")}${h2("Fresh on the shelf")}</div>${btn("Shop all products", "services.html", true)}</div>
<div class="ui-carousel" data-carousel aria-label="Products" style="--carousel-item:min(300px,80%)"><ul class="ui-carousel-track">${GOODS.map(([n, pr, l]) => `<li><a href="#" style="display:block;color:${text};text-decoration:none">${pic("aspect-ratio:4/5;border-radius:8px")}<div style="display:flex;justify-content:space-between;gap:12px;margin-top:14px;font-size:17px"><span style="font-weight:700">${n}</span><span>${pr}</span></div><p style="margin:4px 0 0;color:${muted};font-size:14px">${l}</p></a></li>`).join("")}</ul></div>`, surface),
  },
  {
    id: "wc2", name: "Bento grid of products", description: "Products in a bento grid with one large tile, a wide tile and an offer tile; tiles scale in and a light follows the mouse.",
    html: band(`<style>.wc2-g{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}.wc2-g>a{transition:transform .35s ease}.wc2-g>a:hover{transform:translateY(-5px)}@media (min-width:880px){.wc2-g{grid-template-columns:repeat(4,1fr);grid-auto-rows:210px}.wc2-big{grid-column:span 2;grid-row:span 2}.wc2-wide{grid-column:span 2}}</style>
<div data-reveal="rise" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:32px">${h2("Made by hand, made to last", "clamp(32px,4.6vw,56px)", "max-width:16ch", "")}${line("Browse the shop", "services.html")}</div>
<div class="wc2-g" data-stagger="scale" data-spotlight>
<a class="wc2-big" href="#" style="position:relative;display:block;min-height:280px;border-radius:20px;overflow:hidden;color:#fff;text-decoration:none">${pic("position:absolute;inset:0")}<span style="position:absolute;inset:auto 0 0 0;padding:24px;background:linear-gradient(transparent,rgba(0,0,0,.62))"><span style="display:block;font-size:13px;letter-spacing:.12em;text-transform:uppercase">Best seller</span><span style="display:block;font-size:clamp(24px,3vw,34px);font-weight:800;margin-top:6px">Wool throw &middot; $96</span></span></a>
${GOODS.slice(1, 3).map(([n, pr]) => `<a href="#" style="position:relative;display:block;min-height:210px;border-radius:20px;overflow:hidden;color:#fff;text-decoration:none">${pic("position:absolute;inset:0")}<span style="position:absolute;left:14px;bottom:14px;padding:8px 14px;border-radius:999px;background:rgba(0,0,0,.55);font-weight:700;font-size:14px">${n} &middot; ${pr}</span></a>`).join("")}
<a class="wc2-wide" href="contact.html" style="display:flex;flex-direction:column;justify-content:space-between;gap:18px;min-height:210px;padding:26px;border-radius:20px;background:${primary};color:#fff;text-decoration:none"><span style="font-size:13px;letter-spacing:.12em;text-transform:uppercase">Bundle offer</span><span style="font-size:clamp(26px,3.4vw,40px);font-weight:800;line-height:1.05">Any three pieces, 15% off</span><span style="font-weight:700">Ask us how &rarr;</span></a>
</div>`, TINT),
  },
  {
    id: "wc3", name: "Products in switchable tabs", description: "Tabs switch between three product categories, each a row of cards, while the heading words rise in.",
    html: band(`<div style="text-align:center;max-width:720px;margin:0 auto 36px">${kick("Shop by room")}${h2("Find what fits your home")}</div>
<div data-tabs data-reveal="fade"><div role="tablist" aria-label="Product categories" style="justify-content:center;margin-bottom:30px">${["Living", "Kitchen", "Gifts"].map((t, i) => `<button role="tab" type="button" id="wc3-t${i + 1}" aria-controls="wc3-p${i + 1}" aria-selected="${i === 0}" style="padding:12px 22px;border:0;background:none;color:inherit;font:inherit;font-weight:700;cursor:pointer">${t}</button>`).join("")}</div>
${[0, 1, 2].map((k) => `<div role="tabpanel" id="wc3-p${k + 1}" aria-labelledby="wc3-t${k + 1}"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:22px">${GOODS.slice(k * 2, k * 2 + 3).concat(k === 2 ? [GOODS[0]] : []).slice(0, 3).map(([n, pr, l]) => `<a href="#" style="display:grid;grid-template-columns:96px 1fr;gap:16px;align-items:center;padding:14px;border:1px solid ${border};border-radius:14px;color:${text};text-decoration:none">${pic("aspect-ratio:1/1;border-radius:10px")}<span><span style="display:block;font-weight:700">${n}</span><span style="display:block;color:${muted};font-size:14px;margin:4px 0">${l}</span><span style="display:block;font-weight:700;color:${primary}">${pr}</span></span></a>`).join("")}</div></div>`).join("")}
</div>`),
  },
  {
    id: "wc4", name: "Product on a dark stage", description: "One product on a dark band with drifting colour, a picture that leans toward the mouse and spec numbers that count up.",
    html: band(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:clamp(32px,6vw,80px);align-items:center">
<div style="position:relative;padding:clamp(16px,4vw,40px)"><div style="position:absolute;inset:8% 8%;border-radius:50%;background:color-mix(in srgb, ${primary} 45%, transparent)"></div>${pic("position:relative;aspect-ratio:1/1;border-radius:28px", ' data-tilt data-tilt-max="8"')}</div>
<div>${kick("Product spotlight", SOFT_W)}${h2("The everyday carry bag", "clamp(34px,5vw,64px)", "", "")}${p("Waxed cotton, brass hardware and a strap that sits right on the shoulder. Built for the walk to work and the trip after it.", SOFT_W)}
<div style="display:flex;flex-wrap:wrap;gap:28px;margin:30px 0;padding:22px 0;border-top:1px solid rgba(255,255,255,.2);border-bottom:1px solid rgba(255,255,255,.2)">
<div><div style="font-size:clamp(30px,4vw,44px);font-weight:800"><span data-count>18</span>L</div><div style="color:${SOFT_W};font-size:14px">Room inside</div></div>
<div><div style="font-size:clamp(30px,4vw,44px);font-weight:800"><span data-count>1200</span>+</div><div style="color:${SOFT_W};font-size:14px">Happy owners</div></div>
<div><div style="font-size:clamp(30px,4vw,44px);font-weight:800"><span data-count>5</span> yr</div><div style="color:${SOFT_W};font-size:14px">Repair promise</div></div></div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:22px">${btn("Order yours &middot; $148", "contact.html", true)}<span style="color:${SOFT_W}">Ships in two days</span></div></div></div>`, DARK, "#fff", " data-mesh"),
  },
  {
    id: "wc5", name: "Numbered rows, alternating photos", description: "Three products as big outlined numbers with photos switching sides; photos are uncovered sideways as you scroll.",
    html: band(`<div style="max-width:760px;margin-bottom:clamp(36px,6vw,64px)">${h2("Three things we are known for", "clamp(34px,5.4vw,68px)")}</div>
${GOODS.slice(0, 3).map(([n, pr, l], i) => `<div style="display:flex;flex-wrap:wrap;${i % 2 ? "flex-direction:row-reverse;" : ""}gap:clamp(24px,5vw,64px);align-items:center;padding:clamp(24px,4vw,40px) 0;border-top:1px solid ${border}"><div style="flex:1 1 300px">${pic("aspect-ratio:16/11;border-radius:0", ` data-mask="${i % 2 ? "right" : "left"}"`)}</div><div data-reveal="${i % 2 ? "left" : "right"}" style="flex:1 1 280px"><div aria-hidden="true" style="font-size:clamp(72px,11vw,150px);font-weight:800;line-height:.85;color:transparent;-webkit-text-stroke:1.5px ${text}">0${i + 1}</div><h3 style="margin:16px 0 0;font-size:clamp(24px,3vw,34px)">${n}</h3>${p(l)}<div style="display:flex;flex-wrap:wrap;gap:20px;align-items:center;margin-top:20px"><b style="font-size:20px">${pr}</b>${line("See details", "#")}</div></div></div>`).join("")}`),
  },
  {
    id: "wc6", name: "Ticket cards under a moving band", description: "A moving band of shop promises over ticket-shaped product cards with notched edges that enter one after another and lift on hover.",
    html: `<section style="background:${surface};color:${text};overflow:hidden;padding-bottom:clamp(56px,8vw,112px)"><style>.wc6-c{transition:transform .3s ease}.wc6-c:hover{transform:translateY(-6px)}</style>
<div data-marquee style="border-top:1px solid ${border};border-bottom:1px solid ${border};padding:16px 0;font-weight:700;font-size:15px;letter-spacing:.1em;text-transform:uppercase"><div class="marquee-track">${["Free delivery over $60", "Made in small batches", "30-day returns", "Gift wrap on request", "Local workshop since [year]"].map((t) => `<span style="padding:0 28px">${t} <span aria-hidden="true" style="color:${primary}">&#9679;</span></span>`).join("")}</div></div>
<div style="max-width:1200px;margin:0 auto;padding:clamp(48px,7vw,88px) 24px 0">${h2("This week's picks", "clamp(32px,4.4vw,54px)", "margin-bottom:34px", ' data-reveal="fade"')}
<ul data-stagger="rise" style="list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:22px">${GOODS.slice(2, 6).map(([n, pr, l]) => `<li class="wc6-c"><a href="#" style="display:block;color:${text};text-decoration:none;background:${bg};border-radius:16px;-webkit-mask:radial-gradient(circle 12px at 0 68%,transparent 98%,#000) left/51% 100% no-repeat,radial-gradient(circle 12px at 100% 68%,transparent 98%,#000) right/51% 100% no-repeat;mask:radial-gradient(circle 12px at 0 68%,transparent 98%,#000) left/51% 100% no-repeat,radial-gradient(circle 12px at 100% 68%,transparent 98%,#000) right/51% 100% no-repeat"><span style="display:block;padding:14px 14px 0">${pic("aspect-ratio:4/3;border-radius:10px")}</span><span style="display:block;padding:14px 20px 18px;font-weight:700;font-size:18px">${n}</span><span style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:18px 20px;border-top:2px dashed ${border}"><span style="color:${muted};font-size:14px">${l}</span><span style="flex:none;padding:6px 12px;border:2px solid ${primary};border-radius:6px;color:${primary};font-weight:800;transform:rotate(-4deg)">${pr}</span></span></a></li>`).join("")}</ul></div></section>`,
  },
];

/* ---------------------------------------------------------------- promote */
const promote: SectionVariant[] = [
  {
    id: "wc7", name: "Giant moving sale words", description: "Huge sale words run across the page between two rules, with a short offer line whose words rise in and a magnetic button.",
    html: `<section style="padding:clamp(56px,8vw,112px) 0;background:${DARK};color:#fff;overflow:hidden">
<div data-marquee style="border-top:1px solid rgba(255,255,255,.25);border-bottom:1px solid rgba(255,255,255,.25);padding:10px 0;font-size:clamp(48px,9vw,128px);font-weight:800;line-height:1.1;letter-spacing:-.03em"><div class="marquee-track">${["Summer sale", "Up to 30% off", "This week only", "Summer sale", "Up to 30% off"].map((t) => `<span style="padding:0 .4em">${t} <span aria-hidden="true" style="color:${accent}">/</span></span>`).join("")}</div></div>
<div style="max-width:760px;margin:0 auto;padding:clamp(36px,5vw,56px) 24px 0;text-align:center">${h2("Our biggest offer of the year ends Sunday", "clamp(26px,3.6vw,42px)")}${p("Everything in the shop is marked down, while stock lasts. No code needed.", SOFT_W, "margin-left:auto;margin-right:auto")}<div style="margin-top:28px">${btn("Shop the sale", "services.html", true)}</div></div></section>`,
  },
  {
    id: "wc8", name: "Tilted offer band with date blocks", description: "A slightly turned colour band scales in with the offer and countdown-style blocks whose numbers count up.",
    html: `<section style="padding:clamp(72px,10vw,140px) 24px;background:${TINT};color:${text};overflow:hidden"><div style="max-width:1100px;margin:0 auto;transform:rotate(-2deg)"><div data-reveal="scale" style="background:${primary};color:#fff;border-radius:8px;padding:clamp(32px,5vw,60px);display:flex;flex-wrap:wrap;gap:32px;align-items:center;justify-content:space-between">
<div style="flex:1 1 300px">${kick("Limited offer", SOFT_W)}${h2("Two classes for the price of one", "clamp(30px,4.4vw,54px)", "", "")}<p style="margin:14px 0 0;color:${SOFT_W};line-height:1.6">Bring a friend to any class this month. Booking closes soon.</p></div>
<div style="flex:0 1 auto"><div data-stagger="fade" style="display:flex;flex-wrap:wrap;gap:10px">${[["3", "Days"], ["14", "Hours"], ["26", "Minutes"]].map(([n, l]) => `<div style="min-width:84px;padding:14px 10px;border-radius:8px;background:rgba(0,0,0,.22);text-align:center"><div style="font-size:clamp(34px,4.6vw,52px);font-weight:800;line-height:1"><span data-count>${n}</span></div><div style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;margin-top:6px">${l}</div></div>`).join("")}</div><a href="contact.html" style="display:inline-block;margin-top:18px;padding:14px 26px;border-radius:8px;background:#fff;color:${text};font-weight:700;text-decoration:none">Claim the offer</a></div>
</div></div></section>`,
  },
  {
    id: "wc9", name: "Newsletter as a paper ticket", description: "An email sign-up shaped like a torn-off ticket that leans toward the mouse, with rising heading words and a magnetic button.",
    html: band(`<div data-tilt data-tilt-max="5" style="max-width:860px;margin:0 auto;display:flex;flex-wrap:wrap;background:${surface};border:1px solid ${border};border-radius:20px;overflow:hidden">
<div style="flex:0 0 auto;width:min(100%,120px);display:flex;align-items:center;justify-content:center;padding:20px;background:${primary};color:#fff;border-right:3px dashed ${bg}"><span style="font-weight:800;letter-spacing:.2em;text-transform:uppercase;writing-mode:vertical-rl;transform:rotate(180deg)">Admit one</span></div>
<div style="flex:1 1 300px;padding:clamp(28px,5vw,52px)">${kick("The monthly letter")}${h2("One good email a month", "clamp(28px,4vw,46px)")}${p("News, early offers and a short note from [Name]. No noise, and you can leave any time.")}
<form action="contact.html" method="post" style="display:flex;flex-wrap:wrap;gap:12px;margin-top:24px;align-items:flex-end"><label style="flex:1 1 220px;display:block;font-size:14px;font-weight:700">Your email<input type="email" name="email" required placeholder="you@example.com" style="display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:14px 16px;border:1px solid ${border};border-radius:999px;background:${bg};color:${text};font:inherit"></label><button type="submit" data-magnetic style="padding:14px 26px;border:0;border-radius:999px;background:${primary};color:#fff;font:inherit;font-weight:700;cursor:pointer">Sign me up</button></form></div></div>`),
  },
  {
    id: "wc10", name: "Polaroid scatter, follow us", description: "Four polaroid-style photos scattered at angles fade in one by one and lean toward the mouse, beside a follow-us line.",
    html: band(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:clamp(32px,6vw,72px);align-items:center">
<div data-reveal="left">${kick("@yourhandle")}${h2("Follow along for the everyday bits", "clamp(32px,4.6vw,58px)", "", "")}${p("New pieces, the workshop, and the people who make it all happen. Posted most days.")}<div style="margin-top:26px">${line("Follow us", "#")}</div></div>
<div data-stagger="fade" style="display:grid;grid-template-columns:repeat(2,1fr);gap:clamp(10px,2vw,22px)">${[-6, 4, 3, -5].map((r, i) => `<div><div style="transform:rotate(${r}deg)${i % 2 ? ";margin-top:28px" : ""}"><div data-tilt style="background:#fff;padding:10px 10px 0;border-radius:4px;box-shadow:0 14px 30px rgba(0,0,0,.14)">${pic("aspect-ratio:1/1;border-radius:2px")}<p style="margin:0;padding:10px 2px 14px;color:#344054;font-size:13px;text-align:center">${["Morning light", "In the workshop", "Packed with care", "Market day"][i]}</p></div></div></div>`).join("")}</div></div>`, surface),
  },
  {
    id: "wc11", name: "Photo with a pinned join card", description: "A full-bleed photo drifts slowly behind a card pinned to its lower corner with a portrait stack and a member count that counts up.",
    html: `<section style="position:relative;min-height:clamp(540px,82vh,780px);display:flex;align-items:flex-end;overflow:hidden;color:${text}">
<div data-parallax="0.18" style="position:absolute;inset:-12% 0">${pic("position:absolute;inset:0")}</div><div style="position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.5),rgba(0,0,0,.05) 60%)"></div>
<div style="position:relative;width:100%;max-width:1200px;margin:0 auto;padding:clamp(24px,5vw,56px) 24px"><div data-reveal="left" style="max-width:440px;background:${bg};padding:clamp(24px,4vw,40px);border-radius:0">
<div style="display:flex;align-items:center;gap:14px;margin-bottom:20px"><div style="display:flex">${[0, 1, 2, 3].map((i) => face(`width:44px;height:44px;border-radius:50%;border:3px solid ${bg};${i ? "margin-left:-14px" : ""}`)).join("")}</div><b style="font-size:15px">Join <span data-count>2400</span>+ members</b></div>
${h2("Be the first to hear what is next", "clamp(26px,3.4vw,40px)", "", "")}${p("Early invites, member prices and a seat at our evenings. Free to join.")}<div style="margin-top:24px">${btn("Become a member", "contact.html")}</div></div></div></section>`,
  },
];

/* ---------------------------------------------------------------- restaurant */
const DISHES: [string, string, string][] = [
  ["Charred leeks", "$12", "Hazelnut, brown butter, lemon"],
  ["Burrata", "$15", "Roast tomatoes, basil oil"],
  ["Crispy squid", "$14", "Chilli, lime, garlic mayo"],
  ["Slow lamb shoulder", "$29", "White beans, salsa verde"],
  ["Wild mushroom risotto", "$24", "Aged parmesan, thyme"],
  ["Market fish", "$31", "Fennel, mussels, saffron broth"],
];
const leader = (n: string, pr: string, d: string, dotColor: string, sub: string) =>
  `<li style="padding:12px 0"><div style="display:flex;align-items:baseline;gap:10px;font-weight:700;font-size:18px"><span>${n}</span><span aria-hidden="true" style="flex:1;min-width:24px;border-bottom:2px dotted ${dotColor};transform:translateY(-5px)"></span><span>${pr}</span></div><div style="color:${sub};font-size:14px;margin-top:4px">${d}</div></li>`;

const restaurant: SectionVariant[] = [
  {
    id: "wc12", name: "Menu board with dotted leaders", description: "A dark menu board in two columns with dotted lines between each dish and its price; dishes slide in one by one.",
    html: band(`<div style="text-align:center;margin-bottom:clamp(36px,5vw,56px)">${kick("Tonight's board", SOFT_W)}${h2("Small plates and big ones")}<p style="margin:14px 0 0;color:${SOFT_W}">Served from 5pm until late</p></div>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:clamp(28px,6vw,80px)">${[["To share", DISHES.slice(0, 3)], ["Mains", DISHES.slice(3)]].map(([h, list]) => `<div><h3 style="margin:0 0 8px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,.25);font-size:14px;letter-spacing:.16em;text-transform:uppercase;color:inherit">${h}</h3><ul data-stagger="left" style="list-style:none;margin:0;padding:0">${(list as [string, string, string][]).map(([n, pr, d]) => leader(n, pr, d, "rgba(255,255,255,.35)", SOFT_W)).join("")}</ul></div>`).join("")}</div>`, DARK, "#fff"),
  },
  {
    id: "wc13", name: "Menu tabs beside a round photo", description: "A round dish photo is uncovered in a circle beside a menu that switches between breakfast, lunch and dinner with tabs.",
    html: band(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:clamp(32px,6vw,80px);align-items:center">
${pic("aspect-ratio:1/1;border-radius:50%;max-width:520px;width:100%;margin:0 auto", ' data-mask="circle"')}
<div data-reveal="rise">${kick("The menu")}${h2("Breakfast to dinner, all made here", "clamp(30px,4.2vw,52px)", "margin-bottom:26px", "")}
<div data-tabs><div role="tablist" aria-label="Menu times" style="margin-bottom:14px">${["Breakfast", "Lunch", "Dinner"].map((t, i) => `<button role="tab" type="button" id="wc13-t${i + 1}" aria-controls="wc13-p${i + 1}" aria-selected="${i === 0}" style="padding:10px 18px;border:0;background:none;color:inherit;font:inherit;font-weight:700;cursor:pointer">${t}</button>`).join("")}</div>
${[[["Sourdough toast", "$9", "Cultured butter, jam"], ["Shakshuka", "$14", "Eggs, peppers, feta"], ["Granola bowl", "$11", "Yoghurt, berries, honey"]], DISHES.slice(0, 3), DISHES.slice(3)].map((list, k) => `<div role="tabpanel" id="wc13-p${k + 1}" aria-labelledby="wc13-t${k + 1}"><ul style="list-style:none;margin:0;padding:0">${list.map(([n, pr, d]) => leader(n, pr, d, border, muted)).join("")}</ul></div>`).join("")}</div></div></div>`, TINT),
  },
  {
    id: "wc14", name: "Chef's story, magazine layout", description: "A magazine spread with an oversized headline, text in columns, a large pull quote that slides in and a tall photo uncovered upward.",
    html: band(`${h2("Cooking with what the season gives us", "clamp(40px,7.4vw,108px)", "max-width:14ch;margin-bottom:clamp(32px,5vw,60px)")}
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:clamp(28px,5vw,64px);align-items:start">
<div style="columns:2 220px;column-gap:32px;line-height:1.7;color:${muted}"><p style="margin:0 0 16px">Our kitchen opened in [year] with six tables and a wood oven. The idea was simple: cook what the farms near us bring in that morning, and change the menu when they do.</p><p style="margin:0 0 16px">Most dishes start with one ingredient at its best. Everything else is there to help it along.</p><p style="margin:0">Come in, sit at the counter and ask what is good today.</p></div>
<div><blockquote data-reveal="right" style="margin:0;padding-left:24px;border-left:4px solid ${primary};font-size:clamp(24px,3vw,34px);line-height:1.25;font-weight:700">"If it is not good enough to eat raw, it does not go on the plate."</blockquote><p style="margin:16px 0 0 28px;color:${muted}">[Name], head chef</p>
<ul data-stagger="fade" style="list-style:none;margin:28px 0 0;padding:0;border-top:1px solid ${border}">${["Bread baked twice a day", "Fish from the morning boat", "Herbs from our own garden"].map((t) => `<li style="padding:12px 0;border-bottom:1px solid ${border}">${t}</li>`).join("")}</ul></div>
<figure style="margin:0">${pic("aspect-ratio:3/4;border-radius:4px", ' data-mask="up"')}<figcaption style="margin-top:10px;color:${muted};font-size:13px">The pass, a few minutes before service.</figcaption></figure></div>`),
  },
  {
    id: "wc15", name: "Round dish photos that slide", description: "A self-advancing row of round dish photos with price badges; the heading fades in and each photo leans toward the mouse.",
    html: band(`<div data-reveal="fade" style="text-align:center;max-width:640px;margin:0 auto 40px">${kick("From the kitchen")}${h2("Plates people come back for", "clamp(32px,4.6vw,56px)", "", "")}</div>
<div class="ui-carousel" data-carousel="auto" aria-label="Dishes" style="--carousel-item:min(250px,72%)"><ul class="ui-carousel-track">${DISHES.map(([n, pr, d]) => `<li style="text-align:center"><div style="position:relative;padding:8px">${pic("aspect-ratio:1/1;border-radius:50%", " data-tilt")}<span style="position:absolute;top:10px;right:10px;padding:8px 12px;border-radius:999px;background:${primary};color:#fff;font-weight:800;font-size:14px">${pr}</span></div><h3 style="margin:14px 0 4px;font-size:19px">${n}</h3><p style="margin:0;color:${muted};font-size:14px">${d}</p></li>`).join("")}</ul></div>`, surface),
  },
  {
    id: "wc16", name: "Big phone number and map card", description: "A booking band with a giant phone number, a magnetic reserve button and a map-style card with hours that slides in, over drifting colour.",
    html: band(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:clamp(32px,6vw,72px);align-items:center">
<div>${h2("Book a table", "clamp(20px,2.4vw,26px)", "font-weight:700;letter-spacing:0", "")}<a href="contact.html" style="display:block;margin-top:18px;color:${text};text-decoration:none;font-size:clamp(34px,6.4vw,86px);font-weight:800;line-height:1;letter-spacing:-.03em;overflow-wrap:anywhere">[phone number]</a><a href="contact.html" style="display:block;margin-top:14px;color:${muted};text-decoration:none;font-size:clamp(18px,2.2vw,24px);overflow-wrap:anywhere">[email address]</a><div style="margin-top:30px">${btn("Reserve online", "contact.html", true)}</div></div>
<div data-reveal="right" style="border-radius:20px;overflow:hidden;background:${bg};border:1px solid ${border}"><div style="position:relative;height:200px;background:${surface};background-image:repeating-linear-gradient(0deg,${border} 0 1px,transparent 1px 34px),repeating-linear-gradient(90deg,${border} 0 1px,transparent 1px 34px)"><div style="position:absolute;left:12%;right:20%;top:56%;height:10px;background:color-mix(in srgb, ${primary} 25%, ${bg});transform:rotate(-8deg)"></div><span style="position:absolute;left:50%;top:44%;width:26px;height:26px;margin:-13px;border-radius:50% 50% 50% 0;background:${primary};transform:rotate(-45deg)"></span></div>
<div style="padding:24px"><b style="display:block;font-size:18px">[street, city]</b><dl style="display:grid;grid-template-columns:auto 1fr;gap:8px 20px;margin:16px 0 0;color:${muted}"><dt style="font-weight:700;color:${text}">Tue&ndash;Thu</dt><dd style="margin:0">5pm &ndash; 10pm</dd><dt style="font-weight:700;color:${text}">Fri&ndash;Sat</dt><dd style="margin:0">12pm &ndash; 11pm</dd><dt style="font-weight:700;color:${text}">Sunday</dt><dd style="margin:0">12pm &ndash; 4pm</dd></dl><div style="margin-top:18px">${line("Get directions", "contact.html")}</div></div></div></div>`, TINT, text, " data-mesh"),
  },
  {
    id: "wc17", name: "Kitchen numbers over a wide photo", description: "A wide drifting photo with a wall of four counters overlapping its lower edge; the tiles scale in and the numbers count up.",
    html: `<section style="background:${bg};color:${text};overflow:hidden;padding-bottom:clamp(56px,8vw,112px)"><div style="position:relative;height:clamp(320px,48vw,560px);overflow:hidden"><div data-parallax="0.2" style="position:absolute;inset:-14% 0">${pic("position:absolute;inset:0")}</div></div>
<div style="position:relative;max-width:1200px;margin:-90px auto 0;padding:0 24px"><div style="background:${bg};padding:clamp(24px,4vw,44px) clamp(20px,4vw,44px) 0">${h2("A small kitchen with a long memory", "clamp(30px,4.4vw,54px)", "max-width:18ch;margin-bottom:30px")}
<div data-stagger="scale" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:2px;background:${border};border:2px solid ${border}">${[["12", "", "Years at this address"], ["40", "", "Seats, no more"], ["9", "", "Local farms we buy from"], ["300", "+", "Loaves baked each week"]].map(([n, s, l]) => `<div style="background:${surface};padding:26px 22px"><div style="font-size:clamp(40px,5.4vw,66px);font-weight:800;line-height:1;color:${primary}"><span data-count>${n}</span>${s}</div><p style="margin:10px 0 0;color:${muted}">${l}</p></div>`).join("")}</div></div></div></section>`,
  },
];

/* ---------------------------------------------------------------- resume */
const resume: SectionVariant[] = [
  {
    id: "wc18", name: "Round portrait with skill bars", description: "A round portrait that leans toward the mouse beside skill bars that fill up in turn as they come into view.",
    html: band(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:clamp(32px,6vw,80px);align-items:center">
<div style="text-align:center">${face("aspect-ratio:1/1;border-radius:50%;max-width:320px;width:100%;margin:0 auto", ' data-tilt data-tilt-max="10"')}${h2("[Name]", "clamp(34px,4.6vw,56px)", "margin-top:26px")}<p style="margin:8px 0 0;color:${muted};font-size:18px">Product designer &middot; [street, city]</p></div>
<div><h3 style="margin:0 0 24px;font-size:22px">What I am good at</h3><div data-stagger="rise">${[["Interface design", 92], ["User research", 80], ["Prototyping", 86], ["Design systems", 74], ["Workshops and teaching", 68]].map(([s, v]) => `<div style="margin-bottom:22px"><div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:8px"><span>${s}</span><span style="color:${muted}">${v}%</span></div><div class="ui-bar"><span class="ui-bar-fill" style="--w:${v}%" data-bar="${v}"></span></div></div>`).join("")}</div></div></div>`),
  },
  {
    id: "wc19", name: "Zig-zag career timeline", description: "Jobs on a centre line that zig-zags left and right on wide screens; each entry slides in from its side and the years count up.",
    html: band(`<style>.wc19-tl{position:relative;list-style:none;margin:0;padding:0}.wc19-tl::before{content:"";position:absolute;left:11px;top:6px;bottom:0;width:2px;background:var(--border,#e4e7ec)}.wc19-tl>li{position:relative;padding:0 0 40px 48px}.wc19-tl>li::after{content:"";position:absolute;left:4px;top:6px;width:16px;height:16px;border-radius:50%;background:var(--primary,#2563eb);box-shadow:0 0 0 5px var(--surface,#f6f6f6)}@media (min-width:820px){.wc19-tl::before{left:calc(50% - 1px)}.wc19-tl>li{width:50%;box-sizing:border-box;padding:0 56px 48px 0;text-align:right}.wc19-tl>li::after{left:auto;right:-8px}.wc19-tl>li:nth-child(even){margin-left:50%;padding:0 0 48px 56px;text-align:left}.wc19-tl>li:nth-child(even)::after{right:auto;left:-8px}}</style>
<div style="text-align:center;margin-bottom:clamp(40px,6vw,72px)">${kick("Experience")}${h2(`<span data-count>12</span> years, four teams`, "clamp(34px,5vw,62px)", "", "")}</div>
<ol class="wc19-tl">${[["[year] &ndash; now", "Lead designer", "Northwind Studio", "Leading a team of five on the company's main product."], ["[year] &ndash; [year]", "Senior designer", "Bright Harbour", "Rebuilt the booking flow; complaints fell by half."], ["[year] &ndash; [year]", "Designer", "Parkside Agency", "Websites and brands for local businesses."], ["[year] &ndash; [year]", "Junior designer", "Field &amp; Co.", "Where I learned to listen before I draw."]].map(([y, r, c, l], i) => `<li data-reveal="${i % 2 ? "right" : "left"}" data-delay="${i * 80}"><span style="display:inline-block;padding:5px 12px;border-radius:999px;background:${bg};border:1px solid ${border};font-size:13px;font-weight:700">${y}</span><h3 style="margin:12px 0 4px;font-size:22px">${r}</h3><p style="margin:0;color:${primary};font-weight:700">${c}</p><p style="margin:8px 0 0;color:${muted};line-height:1.6">${l}</p></li>`).join("")}</ol>`, surface),
  },
  {
    id: "wc20", name: "Oversized name with skills band", description: "Your name in huge type with words rising in, a small portrait uncovered from the side, counters and a moving band of skills.",
    html: `<section style="padding:clamp(56px,8vw,112px) 0;background:${bg};color:${text};overflow:hidden"><div style="max-width:1200px;margin:0 auto;padding:0 24px">${h2("[Name]", "clamp(64px,14vw,210px)", "line-height:.9;letter-spacing:-.05em")}
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:clamp(24px,4vw,48px);align-items:end;margin-top:clamp(24px,4vw,40px)">${face("aspect-ratio:3/4;border-radius:999px 999px 12px 12px;max-width:240px", ' data-mask="right"')}
<div><p style="margin:0;font-size:clamp(20px,2.4vw,28px);line-height:1.4;max-width:30ch">Writer and editor helping small brands say what they mean, in fewer words.</p><div style="margin-top:20px">${line("Get in touch", "contact.html")}</div></div>
<div style="display:flex;flex-wrap:wrap;gap:28px">${[["10", "+", "Years writing"], ["140", "", "Projects"], ["60", "", "Happy clients"]].map(([n, s, l]) => `<div><div style="font-size:clamp(34px,4.4vw,52px);font-weight:800;line-height:1"><span data-count>${n}</span>${s}</div><div style="color:${muted};font-size:14px;margin-top:4px">${l}</div></div>`).join("")}</div></div></div>
<div data-marquee style="margin-top:clamp(40px,6vw,72px);border-top:1px solid ${border};border-bottom:1px solid ${border};padding:18px 0;font-size:clamp(20px,2.6vw,30px);font-weight:700"><div class="marquee-track">${["Copywriting", "Editing", "Brand voice", "Web content", "Interviews", "Newsletters", "Workshops"].map((t) => `<span style="padding:0 24px">${t} <span aria-hidden="true" style="color:${primary}">&#10022;</span></span>`).join("")}</div></div></section>`,
  },
  {
    id: "wc21", name: "Sticky heading, jobs that open", description: "On a dark band a heading stays in place while past jobs open and close like an accordion; rows fade in one by one.",
    html: band(`<style>.wc21-d summary{list-style:none;cursor:pointer}.wc21-d summary::-webkit-details-marker{display:none}.wc21-d summary::after{content:"+";font-size:26px;line-height:1;transition:transform .25s}.wc21-d[open] summary::after{transform:rotate(45deg)}</style>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:clamp(32px,6vw,80px);align-items:start">
<div data-reveal="rise" style="position:sticky;top:96px">${kick("Career", SOFT_W)}${h2("Where I have worked", "clamp(34px,4.8vw,60px)", "", "")}${p("A short version of the last ten years. The full story, with references, is in my CV.", SOFT_W)}<div style="margin-top:28px">${btn("Download CV", "#", true)}</div></div>
<div data-stagger="fade">${[["Head of operations", "Riverside Group", "[year] &ndash; now"], ["Operations manager", "Hillcrest Ltd", "[year] &ndash; [year]"], ["Project coordinator", "Oakline", "[year] &ndash; [year]"], ["Assistant manager", "Lakeview Hotel", "[year] &ndash; [year]"]].map(([r, c, y], i) => `<details class="wc21-d"${i === 0 ? " open" : ""} style="border-top:1px solid rgba(255,255,255,.22);padding:22px 0"><summary style="display:flex;justify-content:space-between;align-items:center;gap:16px"><span><span style="display:block;color:${SOFT_W};font-size:14px">${y}</span><span style="display:block;font-size:clamp(20px,2.4vw,26px);font-weight:700;margin-top:4px">${r}, ${c}</span></span></summary><p style="margin:14px 0 0;color:${SOFT_W};line-height:1.65;max-width:56ch">Two sentences on what you were responsible for and one result you are proud of, in plain words.</p></details>`).join("")}</div></div>`, DARK, "#fff"),
  },
];

/* ---------------------------------------------------------------- talks */
const talks: SectionVariant[] = [
  {
    id: "wc22", name: "Featured talk with episode list", description: "One talk large with a play mark that leans toward the mouse, beside a numbered list of recent talks that slides in.",
    html: band(`<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:clamp(28px,4vw,44px)">${h2("Recent talks", "clamp(34px,5vw,60px)")}${line("All talks", "events.html")}</div>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:clamp(32px,5vw,64px);align-items:start">
<a href="events.html" style="display:block;color:${text};text-decoration:none"><div data-tilt data-tilt-max="5" style="position:relative">${pic("aspect-ratio:16/10;border-radius:14px")}<span aria-hidden="true" style="position:absolute;left:50%;top:50%;width:76px;height:76px;margin:-38px;border-radius:50%;background:${bg};display:flex;align-items:center;justify-content:center"><span style="width:0;height:0;margin-left:6px;border-left:20px solid ${primary};border-top:13px solid transparent;border-bottom:13px solid transparent"></span></span></div><p style="margin:18px 0 0;color:${primary};font-weight:700;font-size:14px">Latest &middot; 38 min</p><h3 style="margin:6px 0 0;font-size:clamp(24px,3vw,34px)">Finding rest in a busy week</h3><p style="margin:8px 0 0;color:${muted}">[Name] &middot; [year]</p></a>
<div><p style="margin:0 0 10px;color:${muted};font-size:14px;font-weight:700;letter-spacing:.12em;text-transform:uppercase">Earlier in the series</p><ol data-stagger="right" style="list-style:none;margin:0;padding:0">${["Hope that holds", "Good neighbours", "Starting again", "Small faithful steps"].map((t, i) => `<li style="border-top:1px solid ${border}"><a href="events.html" style="display:grid;grid-template-columns:64px 1fr auto;gap:14px;align-items:center;padding:16px 0;color:${text};text-decoration:none"><span aria-hidden="true" style="font-size:40px;font-weight:800;line-height:1;color:transparent;-webkit-text-stroke:1.2px ${muted}">0${i + 2}</span><span><span style="display:block;font-weight:700">${t}</span><span style="display:block;color:${muted};font-size:14px;margin-top:2px">[Name]</span></span><span style="color:${primary};font-weight:700">Play</span></a></li>`).join("")}</ol></div></div>`),
  },
  {
    id: "wc23", name: "Speaker circles and topic band", description: "Round speaker portraits pop in one by one under a heading that rises in, followed by a moving band of talk topics.",
    html: `<section style="padding:clamp(56px,8vw,112px) 0;background:${TINT};color:${text};overflow:hidden"><div style="max-width:1200px;margin:0 auto;padding:0 24px"><div data-reveal="rise" style="text-align:center;max-width:640px;margin:0 auto 44px">${kick("Who you will hear")}${h2("Our speakers", "clamp(34px,5vw,60px)", "", "")}</div>
<div data-stagger="scale" style="display:flex;flex-wrap:wrap;justify-content:center;gap:clamp(20px,4vw,44px)">${["Lead pastor", "Youth leader", "Guest speaker", "Worship leader"].map((r) => `<div style="width:min(180px,40vw);text-align:center">${face(`aspect-ratio:1/1;border-radius:50%;border:4px solid ${bg}`)}<h3 style="margin:14px 0 2px;font-size:19px">[Name]</h3><p style="margin:0;color:${muted};font-size:14px">${r}</p></div>`).join("")}</div></div>
<div data-marquee style="margin-top:clamp(44px,6vw,72px);border-top:2px solid ${text};border-bottom:2px solid ${text};padding:14px 0;font-size:clamp(22px,3vw,34px);font-weight:800;text-transform:uppercase;letter-spacing:.02em"><div class="marquee-track">${["Hope", "Family", "Faith at work", "Rest", "Community", "Prayer", "Generosity"].map((t) => `<span style="padding:0 26px">${t} <span aria-hidden="true" style="color:${primary}">&#9679;</span></span>`).join("")}</div></div></section>`,
  },
  {
    id: "wc24", name: "Talk archive on a timeline", description: "A dark band with drifting colour and a sliding timeline of past talks, each with a big date block, under rising heading words.",
    html: band(`<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:36px"><div>${kick("Archive", SOFT_W)}${h2("Every talk, in order")}</div>${line("Subscribe to the podcast", "#", "#fff")}</div>
<div class="ui-carousel" data-carousel aria-label="Past talks" style="--carousel-item:min(280px,82%)"><ul class="ui-carousel-track">${[["14", "Sep", "The long way round"], ["07", "Sep", "Bread for the journey"], ["31", "Aug", "Open doors"], ["24", "Aug", "When it is hard to pray"], ["17", "Aug", "Making room"]].map(([d, m, t]) => `<li style="position:relative;padding-top:28px;border-top:2px solid rgba(255,255,255,.28)"><span aria-hidden="true" style="position:absolute;top:-8px;left:0;width:14px;height:14px;border-radius:50%;background:${accent}"></span><div style="display:flex;gap:16px;align-items:center"><div style="flex:none;width:72px;padding:10px 0;border-radius:8px;background:rgba(255,255,255,.1);text-align:center"><div style="font-size:32px;font-weight:800;line-height:1">${d}</div><div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;margin-top:4px">${m}</div></div><div><h3 style="margin:0;font-size:19px;color:inherit">${t}</h3><p style="margin:4px 0 0;color:${SOFT_W};font-size:14px">[Name]</p></div></div><a href="events.html" style="display:inline-block;margin-top:18px;color:#fff;font-weight:700">Watch &rarr;</a></li>`).join("")}</ul></div>`, DARK, "#fff", " data-mesh"),
  },
];

/* ---------------------------------------------------------------- ministries */
const ministries: SectionVariant[] = [
  {
    id: "wc25", name: "Photo stack with group badges", description: "Overlapping photos uncovered from different sides beside a cloud of group badges that pop in one by one.",
    html: band(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:clamp(36px,6vw,80px);align-items:center">
<div style="position:relative;height:clamp(340px,44vw,500px)">${pic("position:absolute;left:0;top:0;width:68%;height:72%;border-radius:20px", ' data-mask="left"')}${pic(`position:absolute;right:0;bottom:0;width:56%;height:58%;border-radius:20px;border:6px solid ${bg}`, ' data-mask="up"')}${pic(`position:absolute;left:8%;bottom:4%;width:22%;aspect-ratio:1/1;border-radius:50%;border:5px solid ${bg}`, ' data-mask="circle"')}</div>
<div>${kick("Get involved")}${h2("There is a place for you here", "clamp(32px,4.6vw,58px)")}${p("Whatever your age or season of life, there is a group that meets you where you are. Try one this month.")}
<ul data-stagger="scale" style="list-style:none;margin:28px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:10px">${["Kids", "Youth", "Young adults", "Women", "Men", "Seniors", "Worship and music", "Care team", "Food bank", "Prayer", "Small groups", "Outreach"].map((t, i) => `<li><a href="services.html" style="display:inline-block;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:700;font-size:15px;${i % 3 === 0 ? `background:${primary};color:#fff` : `border:1px solid ${border};color:${text}`}">${t}</a></li>`).join("")}</ul></div></div>`),
  },
  {
    id: "wc26", name: "Dark band of group cards", description: "Group cards on a dark band with drifting colour; a light follows the mouse across the cards, which rise in turn and lift on hover.",
    html: band(`<style>.wc26-g>a{transition:transform .3s ease,background .3s ease}.wc26-g>a:hover{transform:translateY(-6px);background:rgba(255,255,255,.1)}</style>
<div data-reveal="fade" style="max-width:700px;margin-bottom:40px">${kick("Ministries", SOFT_W)}${h2("Ways to belong and to serve", "clamp(32px,4.6vw,58px)", "", "")}</div>
<div class="wc26-g" data-spotlight data-stagger="rise" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:16px">${[["Children", "Sundays, 10am", "50%"], ["Students", "Fridays, 7pm", "4px"], ["Small groups", "Across the week", "50% 0"], ["Care and prayer", "Whenever you need", "0 50%"], ["Music", "Thursdays, 7:30pm", "14px 0"], ["Community meals", "First Saturday", "50% 50% 4px 50%"]].map(([t, w, r]) => `<a href="services.html" style="display:block;padding:28px;border-radius:16px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.05);color:#fff;text-decoration:none"><span aria-hidden="true" style="display:block;width:40px;height:40px;border-radius:${r};background:${accent};margin-bottom:22px"></span><h3 style="margin:0;font-size:21px;color:inherit">${t}</h3><p style="margin:8px 0 18px;color:${SOFT_W}">${w}</p><span style="font-weight:700">Find out more &rarr;</span></a>`).join("")}</div>`, DARK, "#fff", " data-mesh"),
  },
  {
    id: "wc27", name: "Masonry of groups with captions", description: "Groups as photos of different heights in a masonry layout; they rise in turn and lean toward the mouse, under rising heading words.",
    html: band(`<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:36px">${h2("Find your people", "clamp(34px,5vw,62px)")}${line("See every group", "services.html")}</div>
<div data-stagger="rise" style="columns:3 240px;column-gap:18px">${[["Parents and toddlers", "Wednesdays, 10am", "4/5"], ["Walking group", "Saturdays, 8am", "1/1"], ["Youth night", "Fridays, 7pm", "3/4"], ["Choir", "Thursdays, 7:30pm", "4/3"], ["Seniors lunch", "Tuesdays, 12pm", "4/5"], ["Book club", "Monthly", "1/1"]].map(([t, w, a]) => `<figure data-tilt data-tilt-max="6" style="break-inside:avoid;margin:0 0 18px;background:${bg};border-radius:8px;overflow:hidden">${pic(`aspect-ratio:${a}`)}<figcaption style="padding:14px 16px"><b style="display:block">${t}</b><span style="color:${muted};font-size:14px">${w}</span></figcaption></figure>`).join("")}</div>`, surface),
  },
];

/* ---------------------------------------------------------------- next */
const next: SectionVariant[] = [
  {
    id: "wc28", name: "Step cards joined by a line", description: "Three numbered step cards joined by a line, entering from the left in turn, with rising heading words and a magnetic button.",
    html: band(`<div style="text-align:center;max-width:680px;margin:0 auto clamp(40px,6vw,64px)">${kick("New here?")}${h2("Your first visit in three easy steps")}</div>
<div style="position:relative"><div aria-hidden="true" style="position:absolute;left:8%;right:8%;top:34px;border-top:2px dashed ${border}"></div>
<ol data-stagger="right" style="position:relative;list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:22px">${[["Say hello", "Tell us you are coming and we will save you a seat."], ["Come as you are", "Park out front, grab a coffee and find a friendly face."], ["Stay for lunch", "Meet a few people over food after the morning."]].map(([t, l], i) => `<li style="text-align:center;padding:0 8px"><span style="display:inline-flex;width:68px;height:68px;border-radius:50%;align-items:center;justify-content:center;background:${i === 0 ? primary : bg};color:${i === 0 ? "#fff" : primary};border:2px solid ${primary};font-size:24px;font-weight:800">${i + 1}</span><h3 style="margin:18px 0 6px;font-size:22px">${t}</h3><p style="margin:0;color:${muted};line-height:1.6">${l}</p></li>`).join("")}</ol></div>
<div style="text-align:center;margin-top:clamp(36px,5vw,56px)">${btn("Plan your visit", "contact.html", true)}</div>`),
  },
  {
    id: "wc29", name: "Service times as clock blocks", description: "Big clock-style time blocks fade in one by one beside a short invitation, with a building photo uncovered from the top.",
    html: band(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:clamp(32px,6vw,72px);align-items:center">
<div data-reveal="rise">${kick("Join us this Sunday")}${h2("Pick a time that suits you", "clamp(32px,4.6vw,58px)", "", "")}${p("Both gatherings are the same, with kids' groups at each. Doors open thirty minutes before.")}
<div data-stagger="fade" style="display:flex;flex-wrap:wrap;gap:14px;margin-top:28px">${[["09:00", "Early"], ["11:00", "Late morning"], ["18:30", "Evening"]].map(([t, l]) => `<div style="padding:18px 20px;border-radius:12px;background:${text};color:${bg};min-width:120px"><div style="font-size:clamp(32px,4vw,46px);font-weight:800;line-height:1;font-variant-numeric:tabular-nums;letter-spacing:-.02em">${t}</div><div style="font-size:13px;letter-spacing:.12em;text-transform:uppercase;margin-top:8px;opacity:.75">${l}</div></div>`).join("")}</div>
<p style="margin:26px 0 0;font-weight:700">[street, city]</p><div style="margin-top:12px">${line("Directions and parking", "contact.html")}</div></div>
${pic("aspect-ratio:4/5;border-radius:200px 200px 16px 16px", ' data-mask="down"')}</div>`, TINT),
  },
  {
    id: "wc30", name: "Two paths on full photos", description: "Two full-height photo halves uncovered from opposite sides, each a different next step whose text rises in, under rising heading words.",
    html: `<section style="background:${bg};color:${text};overflow:hidden"><div style="max-width:1200px;margin:0 auto;padding:clamp(56px,8vw,96px) 24px clamp(28px,4vw,44px)">${h2("Where would you like to start?", "clamp(34px,5vw,64px)", "max-width:18ch")}</div>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))">${[["right", "First time", "Visit on a Sunday", "Everything you need to know before you come: times, parking, kids.", "about.html"], ["left", "Been coming a while", "Join a small group", "Get to know a few people well and grow together through the week.", "services.html"]].map(([m, k, t, l, h], i) => `<div style="position:relative;min-height:clamp(400px,62vh,620px);display:flex;align-items:flex-end;color:#fff;overflow:hidden">${pic("position:absolute;inset:0", ` data-mask="${m}"`)}<div style="position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.66),rgba(0,0,0,.08) 65%)"></div><div data-reveal="rise" data-delay="${i * 150}" style="position:relative;padding:clamp(24px,4vw,48px);max-width:460px"><p style="margin:0;font-size:13px;letter-spacing:.14em;text-transform:uppercase">${k}</p><h3 style="margin:10px 0 0;font-size:clamp(28px,3.6vw,44px);line-height:1.05;color:#fff">${t}</h3><p style="margin:12px 0 22px;color:rgba(255,255,255,.86);line-height:1.6">${l}</p><a href="${h}" style="display:inline-block;padding:13px 24px;border-radius:999px;background:#fff;color:#101828;font-weight:700;text-decoration:none">${t}</a></div></div>`).join("")}</div></section>`,
  },
];

export const PACK_C: Record<string, SectionVariant[]> = { products, promote, restaurant, resume, talks, ministries, next };
