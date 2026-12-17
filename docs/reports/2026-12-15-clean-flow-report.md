# Daily report: 15 Dec 2026 (clean build flow)

## What was done
1. **One build flow:** the template page and Create with AI both use the new clean flow. The old way and the 3 form options are gone, and every template is treated as bought.
2. **Faster (parallel work):** research and page words start alongside the capture, all photo searches run together, and the click test runs 6 checks at once. A build went from **20+ minutes to about 3 minutes**.
3. **Fixed:**
   - Stop button
   - The template's sales page is skipped (the real home page is found automatically)
   - Webflow CSS, logo and footer icons
   - Hidden text in the CMS editor
   - Fonts (Playfair and Jost were showing as Arial)
   - Template pictures keep their own colours
   - People photos in the hero are swapped for stock photos
   - Webflow menus, tabs and sliders
4. **Coded and passing type checks, being checked in a build now:** Webflow animations (scroll entrances, hover looks, click looks, the logo marquee), converted from the template's own data. Dropdown menus replaced by plain links (Home, About, Services, Contact).

## AI cost and time per site
| Item | Per site |
|---|---|
| AI requests | 6: research, other pages, words and SEO (2), photo searches, plus 1 web search |
| Cost today | $0 (answered through the test queue, no paid API used) |
| Build time | about 3 minutes |
| Test builds today | 5 (Spabes, Webflow beauty template) |

## Still pending
- Check the animations and menu in a finished build (in progress)
- Services page is built as "features" (SaaS-shaped), not the client's chosen pages
- Most buttons are still `#` links with no address
- 26 photos have no alt text
- Counter numbers still show the template's numbers
- ThemeForest: only 2 of 1,000 templates have a demo address saved; ThemeForest's own preview blocks the CMS (403)
- Nothing committed yet (branch dev_hensalin)
