// usage: npx tsx scripts/_clicktest.ts <url> [width,width]
import { clickTest, clickReport } from "../src/lib/measured/clicktest";
const [url, w] = process.argv.slice(2);
clickTest(url, w ? w.split(",").map(Number) : [1440, 390]).then((r) => console.log(clickReport(r).join("\n"))).catch((e) => { console.error(e.message); process.exit(1); });
