/* TEMPORARY: run the flow's site check on a served copy: url [forbid,words] */
import { checkSite, checkReport } from "../src/lib/measured/sitecheck";
(async () => { const r = await checkSite(process.argv[2], [1440, 900, 390], { forbid: (process.argv[3] ?? "").split(",").filter(Boolean) }); console.log(r.length + " widths"); for (const l of checkReport(r)) console.log(l); process.exit(0); })().catch((e) => { console.error("Error", e); process.exit(1); });
