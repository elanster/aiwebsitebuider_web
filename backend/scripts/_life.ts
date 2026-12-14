import { measureLife, compareLife } from "../src/lib/lifecheck";
import { hydrateFiles } from "../src/lib/drafthistory";
import { withServedSite } from "../src/lib/rendercheck";
import { db, schema } from "../src/db";
import { eq } from "drizzle-orm";
(async () => {
  const [d] = await db.select().from(schema.siteDrafts).where(eq(schema.siteDrafts.id, "12d1194392309819b2f7152e"));
  const files = await hydrateFiles(d.id, d.files as never);
  const [ref, mine] = await Promise.all([measureLife("https://kora.framer.media/"), withServedSite(files as never, (base, home) => measureLife(`${base}/${home}`, { allowLocal: true }))]);
  console.log("ref ", JSON.stringify(ref)); console.log("mine", JSON.stringify(mine));
  if (ref) for (const g of compareLife(ref, mine)) console.log("-", g.owner, g.severity, g.what);
  process.exit(0);
})();
