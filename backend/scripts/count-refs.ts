// Run: npx tsx scripts/count-refs.ts   (how many references of each platform the catalog holds)
import { allRefs } from "../src/lib/framerrefs";
(async () => {
  const refs = await Promise.resolve(allRefs());
  const by: Record<string, number> = {};
  for (const r of refs as { url?: string; preview?: string }[]) { const u = r.preview || r.url || ""; const k = /framer\./.test(u) ? "framer" : /webflow\./.test(u) ? "webflow" : "other"; by[k] = (by[k] ?? 0) + 1; }
  console.log(refs.length, JSON.stringify(by));
  process.exit(0);
})();
