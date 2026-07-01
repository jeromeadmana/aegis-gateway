/**
 * Seeds (or promotes) a single ADMIN account. Idempotent and safe to re-run.
 *
 * Credentials come from env vars (preferred) or positional args, so no secret is
 * hard-coded or printed:
 *   bash:        ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='strong-pass' node scripts/seed-admin.mjs
 *   PowerShell:  $env:ADMIN_EMAIL='you@example.com'; $env:ADMIN_PASSWORD='strong-pass'; npm run seed:admin
 *   args:        node scripts/seed-admin.mjs you@example.com strong-pass "Display Name"
 *
 * On conflict the existing user is promoted to ADMIN/ACTIVE and its password reset
 * to the supplied value.
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Pool } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

function loadEnvLocal() {
  try {
    const raw = readFileSync(join(root, ".env.local"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq === -1) continue;
      const key = t.slice(0, eq).trim();
      let value = t.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = value;
    }
  } catch {
    /* rely on real environment */
  }
}

loadEnvLocal();

// Credentials come from env vars, or positional args as a fallback
// (PowerShell has no inline `VAR=value cmd` syntax):
//   node scripts/seed-admin.mjs <email> <password> [displayName]
const [argEmail, argPassword, argName] = process.argv.slice(2);
const email = (process.env.ADMIN_EMAIL ?? argEmail ?? "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? argPassword ?? "";
const displayName = process.env.ADMIN_NAME ?? argName ?? "Administrator";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
if (!email || !password) {
  console.error(
    "Provide credentials via env (ADMIN_EMAIL, ADMIN_PASSWORD) or args:\n" +
      "  node scripts/seed-admin.mjs <email> <password> [displayName]\n" +
      "PowerShell env example:\n" +
      "  $env:ADMIN_EMAIL='you@example.com'; $env:ADMIN_PASSWORD='StrongPass123!'; npm run seed:admin",
  );
  process.exit(1);
}
if (password.length < 8) {
  console.error("ADMIN_PASSWORD must be at least 8 characters.");
  process.exit(1);
}

const passwordHash = await bcrypt.hash(password, 12);
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

try {
  const { rows } = await pool.query(
    `INSERT INTO aegis_users (email, password_hash, role, status)
     VALUES ($1, $2, 'ADMIN', 'ACTIVE')
     ON CONFLICT (email) DO UPDATE
       SET role = 'ADMIN', status = 'ACTIVE',
           password_hash = EXCLUDED.password_hash, updated_at = now()
     RETURNING id;`,
    [email, passwordHash],
  );
  const userId = rows[0].id;

  await pool.query(
    `INSERT INTO aegis_profiles (user_id, display_name)
     VALUES ($1, $2)
     ON CONFLICT (user_id) DO NOTHING;`,
    [userId, displayName],
  );

  console.log(`Admin ready: ${email} (id ${userId})`);
} catch (err) {
  console.error("Seed failed:", err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
