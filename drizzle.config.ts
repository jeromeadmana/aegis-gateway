import { defineConfig } from "drizzle-kit";

/**
 * Drizzle Kit config. Used only for local schema tooling (generate/introspect).
 * The actual migration applied to the shared Neon DB is the hand-authored,
 * idempotent drizzle/0000_init.sql — run via `node scripts/migrate.mjs`.
 *
 * `tablesFilter` scopes any Drizzle Kit operation to aegis_* only, so it can
 * never propose changes to other tenants' tables on this shared database.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  tablesFilter: ["aegis_*"],
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
