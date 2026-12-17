import { db } from "../src/db"; import { siteDrafts } from "../src/db/schema"; import { eq } from "drizzle-orm";
(async () => { const [d] = await db.select().from(siteDrafts).where(eq(siteDrafts.id, process.argv[2])); const s = d.source as Record<string, any>;
  console.log(JSON.stringify(s?.flow?.cost ?? {})); for (const n of (s?.flow?.notes ?? s?.notes ?? [])) console.log("-", String(n).slice(0, 400)); process.exit(0); })();
