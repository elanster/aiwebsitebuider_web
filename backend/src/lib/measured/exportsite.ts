/* MEASURED REBUILD, the export: one folder layout for every source platform. index.html, css/style.css, js/script.js, assets/images (placeholders until the
   client's pictures are chosen), site.json (the universal JSON, the source of truth for edits) and README.md (what was rebuilt, what needs a server). */
import { emitPage, PLACEHOLDER_SVG, type EmitOptions } from "./emit";
import { SiteSchema, type Site } from "./ir";

export type ExportFile = { path: string; content: string; /** content is base64 (pictures) */ b64?: true };

export function exportSite(site: Site, o: EmitOptions & { images?: Array<{ path: string; b64: string }> } = {}): { files: ExportFile[]; stats: ReturnType<typeof emitPage>["stats"]; slots: number } {
  const ok = SiteSchema.safeParse(site);
  if (!ok.success) throw new Error("site.json is not valid: " + ok.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const e = emitPage(site, o);
  const readme = `# ${site.project.name}

Exported as plain HTML, CSS and JavaScript (no framework). Source platform: **${site.project.sourcePlatform}**.

| File | What it holds |
|---|---|
| index.html | the page structure |
| css/style.css | design tokens (:root), layout, type, colours, hover effects |
| js/script.js | entrances, counters (generated from site.json) |
| assets/images/ | pictures (placeholders until real pictures are chosen) |
| site.json | the editable source: content, tokens, assets, animations |

## Rebuild report
${site.report.map((r) => `- ${r}`).join("\n")}

## Needs a server or a service
${site.compatibility.length ? site.compatibility.map((f) => `- ${f.kind} (${f.count}): ${f.needs}`).join("\n") : "- Nothing found: the page works as static files."}
`;
  return {
    files: [
      { path: "index.html", content: e.html }, { path: "css/style.css", content: e.css }, { path: "js/script.js", content: e.js },
      { path: "assets/images/placeholder.svg", content: PLACEHOLDER_SVG },
      ...(o.images ?? []).map((i) => ({ path: i.path, content: i.b64, b64: true as const })), { path: "site.json", content: JSON.stringify(site, null, 1) }, { path: "README.md", content: readme },
    ],
    stats: e.stats, slots: e.slots.length,
  };
}
