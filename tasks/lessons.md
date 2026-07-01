# Lessons

Project-specific anti-patterns and rules captured during development.

## Shared Neon database — never assume ownership of the whole DB

- **Anti-pattern:** running `drizzle-kit push`/`migrate` that treats the database as exclusively ours.
- **Rule:** every object is prefixed `aegis_`; DDL lives in a hand-authored, guarded, idempotent
  `drizzle/0000_init.sql` (`CREATE TYPE ... EXCEPTION WHEN duplicate_object`, `CREATE TABLE IF NOT EXISTS`).
  `drizzle.config.ts` sets `tablesFilter: ["aegis_*"]`. Applied via `scripts/migrate.mjs`, never in the build.

## Vercel hobby has a read-only, ephemeral filesystem

- **Anti-pattern:** writing uploaded bytes to a local dir (`.storage/`) — breaks on serverless.
- **Rule:** the mock object store persists bytes in Postgres (`aegis_document_blobs`, bytea) behind the
  `lib/documents/storage.ts` signed-URL interface. Swap for real blob storage later without changing callers.

## jose in Edge middleware pulls in unused JWE/decompress code

- **Symptom:** `next build` warns "DecompressionStream ... not supported in the Edge Runtime" from
  `jose/.../deflate.js`, traced through the barrel `import ... from "jose"`.
- **Rule:** import only what you use — `jose/jwt/sign` and `jose/jwt/verify` — so the JWE path never
  enters the middleware bundle. We only use JWS (sign/verify), never JWE.

## Session status must be re-checked, not trusted from the token alone

- The session JWT carries `status`, but it can be stale (e.g. a PENDING user approved after login).
- **Rule:** `requireUser()` enforces `status === 'ACTIVE'`; after approval the user must re-login to
  refresh the claim. Fine-grained role/ownership checks live in handlers (defense in depth), not only
  in Edge middleware.
