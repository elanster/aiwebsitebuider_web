/* TEMPORARY: measure a served rebuild at one width and save it */
import { writeFileSync } from "fs"; import { captureReference } from "../src/lib/measured/capture";
const [url, w, h, out] = process.argv.slice(2);
captureReference(url, { width: +w, height: +h, allowLocal: true, hover: false }).then((m) => writeFileSync(out, JSON.stringify(m)));
