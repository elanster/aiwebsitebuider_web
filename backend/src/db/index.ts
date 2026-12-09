import { readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pool?: Pool };
const url = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1|host=\//.test(url) || (!url && /^(localhost|127\.0\.0\.1)$/.test(process.env.PGHOST ?? ""));

/* The connection is always encrypted. It also checks the server's certificate when DB_SSL_CA is set: the certificate itself
   (PEM text) or the path of the file (Supabase: Project Settings, Database, SSL configuration, Download certificate).
   Without it, a fake server on the network could pose as the database. */
function sslOptions() {
  if (local) return undefined;
  const ca = (process.env.DB_SSL_CA ?? "").trim();
  if (!ca) return { rejectUnauthorized: false };
  try { return { rejectUnauthorized: true, ca: ca.includes("BEGIN CERTIFICATE") ? ca.replace(/\\n/g, "\n") : readFileSync(ca, "utf8") }; }
  catch (e) { console.error("[db] DB_SSL_CA could not be read, connecting without the certificate check:", (e as Error).message); return { rejectUnauthorized: false }; }
}
// Serverless-friendly: few connections, short idle time (Supabase closes idle ones), clear timeout instead of hanging.
// keepAlive + query_timeout: when the pooler drops a connection mid-way, the query fails after 30s and the broken connection
// is thrown away; without them a dead connection waits forever, and once all 5 are stuck every request (sign-in too) fails until restart.
const pool = globalForDb.pool ?? new Pool({
  connectionString: url, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000,
  keepAlive: true, keepAliveInitialDelayMillis: 10_000, query_timeout: Number(process.env.DB_QUERY_TIMEOUT_MS) || 30_000,   // one-time scripts that move big rows set a longer limit
  ssl: sslOptions(),
});
pool.on("error", (e) => console.error("[db] idle client error:", e.message));
globalForDb.pool = pool;

export const db = drizzle(pool, { schema });
export { schema };
