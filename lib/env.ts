/**
 * Centralized, validated environment access.
 *
 * Values are read lazily so that importing this module never throws at build
 * time; a missing secret only errors when the value is actually needed. This
 * keeps Edge middleware and route handlers importing the same helper.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.length === 0) {
    throw new Error(
      `Missing required environment variable "${name}". ` +
        `Set it in .env.local (local) and in Vercel → Project → Settings → Environment Variables.`,
    );
  }
  return value;
}

export const env = {
  /** Neon Postgres connection string (shared DB; app only touches aegis_* objects). */
  get databaseUrl(): string {
    return required("DATABASE_URL");
  },
  /** HMAC secret for signing session JWTs (jose, HS256). */
  get jwtSecret(): string {
    return required("JWT_SECRET");
  },
  /** HMAC secret for signing time-limited document download tokens. */
  get storageSigningSecret(): string {
    return required("STORAGE_SIGNING_SECRET");
  },
};
