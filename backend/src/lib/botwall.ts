/* BOT WALLS. Some reference addresses do not show the design to a browser run by the CMS: a marketplace launcher (ThemeForest's full-screen preview) or a
   security check (Cloudflare "Performing security verification", "Just a moment…") answers instead. That page must never be read as the reference: before, its
   one heading ("themeforest.net"), the system font and its single section were passed on as the reference's design, and the fix step then asked to cut the
   new home page down to one section. Nothing here tries to pass the check; the page is reported as not viewable and the build uses the cover picture. */

/** Listing addresses that open a launcher page instead of the design itself (the real demo address is needed: data/demo-links.json). */
export const LAUNCHER_HOST = /(^|\.)(themeforest\.net|codecanyon\.net|graphicriver\.net|elements\.envato\.com)$/i;

/** True when a reference's live address is a marketplace launcher, so a browser run by the CMS will not see the design. */
export function isLauncher(url: string | undefined | null): boolean {
  if (!url) return false;
  try { return LAUNCHER_HOST.test(new URL(url).hostname); } catch { return false; }
}

const WALL_TEXT = /performing security verification|verifying you are (not a bot|human)|just a moment\.\.\.|checking (if the site connection is secure|your browser)|attention required! \| cloudflare|enable javascript and cookies to continue|please complete the security check|ddos protection by|are you a robot|access denied|request blocked/i;

/** Reads a page's title and opening text: true when it is a security check or block page rather than a website. */
export function isBotWall(title: string, text: string, challengeElement = false): boolean {
  if (challengeElement) return true;
  const t = `${title}\n${text.slice(0, 1500)}`;
  return WALL_TEXT.test(t) && text.trim().length < 2000;
}

/** The same test, run inside the page (ES5, never throws): returns true or false. */
export const BOT_WALL_PROBE = `(function(){try{var t=document.title||'',x=(document.body&&document.body.innerText||'').slice(0,2500);var el=!!document.querySelector('#challenge-form,#challenge-running,[name="cf-turnstile-response"],iframe[src*="challenges.cloudflare.com"],#cf-wrapper');var re=${WALL_TEXT.toString()};return el||(re.test(t+'\\n'+x.slice(0,1500))&&x.replace(/^\\s+|\\s+$/g,'').length<2000)}catch(e){return false}})()`;

export const WALL_NOTE = "The reference's live page could not be seen: it answered with a security check or a marketplace launcher, not the design. Nothing was measured from it; the plan works from its cover picture only, and no section count, font or motion is compared with it.";

/* TEMPLATE SALES PAGES (14 Dec: Architecture X's demo address opens the template's sales page, "Buy template" / "Explore pages" with small previews of
   its pages; the real home page is /home). Studying the sales page copies a shop window, so the builder studies the page its Home link points to. */
const SALES = /(buy (this )?template|explore (all )?pages|get (this )?template|purchase (this )?template|hire our (webflow|framer) (team|experts)|browse (all )?pages|all pages\b)/i;

/** The reference's real home page when its address opens a template sales page, else the address itself. Reads the HTML only (no browser, no AI). */
export async function realHomeUrl(url: string, fetcher: typeof fetch = fetch): Promise<string> {
  let base: URL; try { base = new URL(url); } catch { return url; }
  try {
    const r = await fetcher(base.href, { signal: AbortSignal.timeout(10_000), redirect: "follow" }); if (!r.ok) return url;
    const html = (await r.text()).slice(0, 600_000);
    const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ");
    if (!SALES.test(text)) return url;
    // the Home link (by its words), else the logo link: a different page on the same site
    const links = [...html.matchAll(/<a\b[^>]*href="([^"#?]+)"[^>]*>([\s\S]{0,400}?)<\/a>/gi)].map((m) => ({ href: m[1], words: m[2].replace(/<[^>]+>/g, " ").trim().toLowerCase(), img: /<img|<svg/i.test(m[2]) }));
    const pick = links.find((l) => /^home( page)?$/.test(l.words)) ?? links.find((l) => l.img && /home/i.test(l.href));
    if (!pick) return url;
    const to = new URL(pick.href, base);
    if (to.origin !== base.origin || to.pathname.replace(/\/$/, "") === base.pathname.replace(/\/$/, "")) return url;
    return to.href;
  } catch { return url; }
}
