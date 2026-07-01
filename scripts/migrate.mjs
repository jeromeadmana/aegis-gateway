/**
 * Applies drizzle/0000_init.sql to the Neon database.
 *
 * - Idempotent: the SQL is guarded, so re-running is safe (no drops, no errors).
 * - Runs outside Next.js, so it loads DATABASE_URL from .env.local itself.
 * - Uses the WebSocket Pool (Node 24 has a global WebSocket) which supports the
 *   simple-query protocol, letting the whole multi-statement file run in one call.
 *
 * Usage: node scripts/migrate.mjs
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Pool } from "@neondatabase/serverless";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

function loadEnvLocal() {
  if (process.env.DATABASE_URL) return;
  try {
    const raw = readFileSync(join(root, ".env.local"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = value;
    }
  } catch {
    // .env.local absent — rely on real environment (e.g. CI).
  }
}

loadEnvLocal();

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set (checked environment and .env.local).");
  process.exit(1);
}

const sqlText = readFileSync(join(root, "drizzle", "0000_init.sql"), "utf8");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

try {
  await pool.query(sqlText);

  const { rows } = await pool.query(
    `SELECT tablename FROM pg_tables
     WHERE schemaname = 'public' AND tablename LIKE 'aegis_%'
     ORDER BY tablename;`,
  );
  console.log(`Migration applied. aegis_* tables present (${rows.length}):`);
  for (const r of rows) console.log(`  - ${r.tablename}`);
} catch (err) {
  console.error("Migration failed:", err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
