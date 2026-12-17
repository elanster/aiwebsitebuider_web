/* MEASURED REBUILD: which platform made the page, and which of its features need a server. The engine itself is the same for every platform (it reads the
   rendered page: computed styles, boxes, motion), so the platform only decides small things: which builder badges and wrappers to drop, and what to tell the
   user. Detection is by signatures in the rendered page (generator meta tags, script and asset hosts, class prefixes), with "generic" as the fallback.
   Features that a static HTML/CSS/JS export cannot keep working on its own (forms, checkout, login, search, booking, blog lists) are listed in the report
   with what they need, so no button or form is shipped silently broken. */

export type Platform = "framer" | "webflow" | "wordpress" | "wix" | "squarespace" | "shopify" | "nextjs" | "react" | "generic";
export type BackendFeature = { kind: "form" | "ecommerce" | "login" | "search" | "booking" | "blog" | "newsletter" | "comments" | "video-embed" | "map-embed" | "chat"; count: number; needs: string };
export type PlatformInfo = { platform: Platform; evidence: string[]; features: BackendFeature[] };

/** in-page (ES5, never throws): platform signatures and backend-dependent features */
export const PLATFORM_PROBE = String.raw`(function(){try{var ev={},h=document.documentElement.outerHTML.slice(0,600000),gen=(document.querySelector('meta[name="generator"]')||{}).content||'';
function hit(p,why){(ev[p]=ev[p]||[]).push(why)}
var srcs=[].slice.call(document.querySelectorAll('script[src],link[href],img[src]')).map(function(e){return e.src||e.href||''}).join(' ');
if(/framer/i.test(gen))hit('framer','generator '+gen);if(/framerusercontent\.com|framer\.com\/m\//.test(srcs))hit('framer','framer asset host');if(document.querySelector('[data-framer-name],[class*="framer-"]'))hit('framer','framer classes');
if(/webflow/i.test(gen))hit('webflow','generator');if(document.documentElement.getAttribute('data-wf-site'))hit('webflow','data-wf-site');if(/website-files\.com|webflow\.com/.test(srcs))hit('webflow','webflow asset host');
if(/wordpress/i.test(gen))hit('wordpress','generator '+gen);if(/\/wp-content\/|\/wp-includes\//.test(srcs))hit('wordpress','wp-content');
if(/wix\.com/i.test(gen))hit('wix','generator');if(/static\.wixstatic\.com|parastorage\.com/.test(srcs))hit('wix','wix asset host');
if(/squarespace/i.test(gen))hit('squarespace','generator');if(/squarespace-cdn\.com|static1\.squarespace\.com/.test(srcs))hit('squarespace','squarespace asset host');
if(window.Shopify||/cdn\.shopify\.com/.test(srcs))hit('shopify','shopify assets');
if(document.getElementById('__next')||window.__NEXT_DATA__||/\/_next\/static\//.test(srcs))hit('nextjs','_next assets');
if(!ev.nextjs&&(document.querySelector('[data-reactroot],#root')&&/react/i.test(h.slice(0,200000))))hit('react','react root');
var order=['framer','webflow','wix','squarespace','shopify','wordpress','nextjs','react'],best='generic',n=0;for(var i=0;i<order.length;i++){var c=(ev[order[i]]||[]).length;if(c>n){n=c;best=order[i]}}
var f=[];function feat(kind,count,needs){if(count)f.push({kind:kind,count:count,needs:needs})}
var forms=[].slice.call(document.querySelectorAll('form')),news=0,search=0,login=0,other=0;
forms.forEach(function(fm){var t=(fm.innerText+' '+fm.outerHTML.slice(0,2000)).toLowerCase();if(fm.querySelector('input[type=password]'))login++;else if(fm.querySelector('input[type=search]')||/search/.test(fm.getAttribute('role')||'')||/\bsearch\b/.test(t)&&fm.querySelectorAll('input').length<=2)search++;else if(fm.querySelectorAll('input,textarea').length<=2&&/subscribe|newsletter|e-?mail/.test(t))news++;else other++});
feat('form',other,'a form service or our CMS form handler (submissions need a server)');feat('newsletter',news,'a mailing-list service');feat('login',login,'an account backend; a static export cannot sign anyone in');feat('search',search,'a search index (static search script or a server)');
var shop=document.querySelectorAll('[href*="/cart"],[href*="checkout"],[class*="add-to-cart"],[name="add"],[data-add-to-cart]').length;feat('ecommerce',shop,'a shop integration (cart, checkout and payments cannot run from static files)');
feat('booking',document.querySelectorAll('iframe[src*="calendly"],iframe[src*="cal.com"],[href*="calendly.com"],[href*="cal.com/"],iframe[src*="booking"]').length,'the booking service embed or link (kept as a link)');
feat('blog',document.querySelectorAll('article,[class*="blog-post"],[class*="post-card"]').length>=3?1:0,'the posts as data (CMS collection); the export holds a fixed copy');
feat('comments',document.querySelectorAll('#comments,[class*="disqus"],[class*="comment-form"]').length,'a comments service');
feat('video-embed',document.querySelectorAll('iframe[src*="youtube"],iframe[src*="vimeo"]').length,'the video host embed (kept as an embed)');
feat('map-embed',document.querySelectorAll('iframe[src*="google.com/maps"],iframe[src*="openstreetmap"]').length,'the map embed (kept as an embed)');
feat('chat',document.querySelectorAll('[id*="intercom"],[class*="crisp"],[id*="tawk"],[class*="drift"]').length,'the chat service script and its account');
return {platform:best,evidence:ev[best]||[],features:f}}catch(x){return {platform:'generic',evidence:['probe failed'],features:[]}}})()`;

/** builder badges and links that never belong in an export, per platform (matched on the captured link address) */
export const BADGE_HREF = /framer\.(com|link)\/?(\?|$|.*utm)|webflow\.com\/?\?|made-in-webflow|wix\.com\/?\?|squarespace\.com\/?\?|wordpress\.(com|org)\/?\?/i;
