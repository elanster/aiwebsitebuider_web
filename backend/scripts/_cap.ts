import { captureClean } from "../src/lib/measured/cssclone";
import { writeFileSync } from "node:fs";
(async () => { const c = await captureClean("https://accretion.framer.ai/"); const h = c.html; writeFileSync("C:/Users/hemal/AppData/Local/Temp/claude/s/382862090125/scratchpad/cap5.json", JSON.stringify(c));
  const keys: Record<string, number> = {}; for (const m of h.matchAll(/data-tabc(\d)=/g)) keys["c" + m[1]] = (keys["c" + m[1]] ?? 0) + 1; for (const m of h.matchAll(/data-tabs(\d)=/g)) keys["s" + m[1]] = (keys["s" + m[1]] ?? 0) + 1;
  const tk: Record<string, number> = {}; for (const m of h.matchAll(/data-tabk="(\d)"/g)) tk[m[1]] = (tk[m[1]] ?? 0) + 1;
  console.log("RESULT looks", JSON.stringify(keys), "tabk", JSON.stringify(tk), "grow", (h.match(/data-grow=/g) ?? []).length); })();
