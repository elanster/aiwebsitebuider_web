import { readFileSync } from "node:fs";
import { maskWordmarks } from "../src/lib/measured/cleanflow";
const c = JSON.parse(readFileSync("C:/Users/hemal/AppData/Local/Temp/claude/s/382862090125/scratchpad/cap4.json", "utf8"));
const files: any[] = [{ path: "css/style.css", content: c.css }, { path: "index.html", content: c.html }];
const n = maskWordmarks(files, "Ledgerly"); console.log("masks replaced", n);
const css: string = files[0].content; for (const m of css.matchAll(/([^{}]+)\{([^{}]*container-type:inline-size[^{}]*)\}/g)) console.log(m[1].trim().slice(0, 36), "|", (m[2].match(/(?:^|;)color:[^;]*/g) || []).join(" "));
console.log("html len", c.html.length, "s9 pos", (c.html.indexOf("s9-") / c.html.length).toFixed(2));
