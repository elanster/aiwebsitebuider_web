/* INTEGRATION LOGOS. A SaaS reference shows the apps it connects to as real logos (Sola's integrations orbit: Slack, Jira, GitHub, Discord...). We fetch
   the logo of an app ONLY when the client's own brief names that app as an integration: a logo on the page says "we connect to this", so an app the client
   did not name is never shown (the orbit then holds neutral marks labelled as a sample). Source: Simple Icons (simpleicons.org), open SVG brand marks
   (CC0; each mark stays its owner's trademark and is used only to name a real integration). Each file is checked to be a plain SVG and saved with the site. */
import { parseDocument } from "htmlparser2";

export type BrandLogo = { name: string; path: string; content: string; colour: string };

/** The apps the brief names as integrations: "integrates with Slack, Jira and GitHub", "Integrations: Slack; Notion", "connects to Google Drive". */
export function integrationsIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\b(?:integrat(?:es|ions?)|connects?|syncs?|works)\s*(?:with|to|into|:)\s*([^.\n]+)/gi)) {
    for (const part of m[1].split(/,|;|\band\b|\bor\b|\//i)) { const n = part.replace(/\(.*?\)|["']/g, "").replace(/^\s*(the|your)\s+/i, "").trim(); if (/^[A-Z0-9][\w .+-]{0,24}$/.test(n) && n.split(/\s+/).length <= 3) out.push(n); }
  }
  return [...new Set(out)].slice(0, 10);
}

const SLUG: Record<string, string> = { "google drive": "googledrive", "google calendar": "googlecalendar", "microsoft teams": "microsoftteams", "ms teams": "microsoftteams", "visual studio code": "visualstudiocode", "vs code": "visualstudiocode", "x": "x", "twitter": "x", "pagerduty": "pagerduty", "hubspot": "hubspot" };
export const slugOf = (name: string) => SLUG[name.toLowerCase()] ?? name.toLowerCase().replace(/\+/g, "plus").replace(/\./g, "dot").replace(/&/g, "and").replace(/[^a-z0-9]/g, "");

/** A logo file is kept only if it is one plain SVG with shapes: no script, no event handler, no outside reference. */
export function safeSvg(svg: string): boolean {
  if (svg.length > 40_000 || !/^\s*<svg[\s>]/i.test(svg)) return false;
  if (/<script|<foreignObject|\bon[a-z]+\s*=|javascript:|xlink:href\s*=\s*["']https?:|href\s*=\s*["']https?:/i.test(svg)) return false;
  try { const top = parseDocument(svg, { xmlMode: true }).children.filter((n) => n.type === "tag"); return top.length === 1 && (top[0] as unknown as { name: string }).name === "svg" && /<path|<circle|<rect|<polygon/i.test(svg); } catch { return false; }
}

/** Fetches the named apps' logos (in their own brand colour). Names Simple Icons does not know are left out; a network failure gives an empty list. */
export async function brandLogos(names: string[], fetcher: typeof fetch = fetch): Promise<BrandLogo[]> {
  const got = await Promise.all(names.map(async (name): Promise<BrandLogo | null> => {
    const slug = slugOf(name); if (!/^[a-z0-9]{2,40}$/.test(slug)) return null;
    try {
      // Simple Icons (CC0) first; it dropped some brands (Slack), so Devicon (MIT, github.com/devicons/devicon) is the second source
      let svg = "";
      for (const url of [`https://cdn.simpleicons.org/${slug}`, `https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/${slug}/${slug}-original.svg`, `https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/${slug}/${slug}-plain.svg`]) {
        const r = await fetcher(url, { signal: AbortSignal.timeout(8000) }).catch(() => null); if (!r?.ok) continue;
        const t = (await r.text()).trim(); if (/^<svg[\s>]/i.test(t) && safeSvg(t)) { svg = t; break; }
      }
      if (!svg) return null;
      const colour = /fill="(#[0-9a-f]{6})"/i.exec(svg)?.[1] ?? "#111111";
      return { name, path: `images/logos/${slug}.svg`, content: svg, colour };
    } catch { return null; }
  }));
  return got.filter((x): x is BrandLogo => !!x);
}
