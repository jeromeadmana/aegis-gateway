# Aegis Gateway — Setup Task Log

White-label Multi-Persona Portal Framework. Roles: CLIENT (self-service), PARTNER (multi-client
tracking), ADMIN (config / approvals / audit). Next.js 15 App Router, Drizzle + Neon, JWT (jose),
bcryptjs, Vercel-hobby-safe DB-backed document store. All DB objects prefixed `aegis_`.

## Plan checklist

- [x] Install deps: drizzle-orm, @neondatabase/serverless, jose, bcryptjs, zod, drizzle-kit, @types/bcryptjs
- [ ] Env + DB layer: `lib/env.ts`, `lib/db/schema.ts`, `lib/db/client.ts`, `drizzle.config.ts`
- [ ] Migration: `drizzle/0000_init.sql` (idempotent) + `scripts/migrate.mjs`; run + prove re-runnable
- [ ] Auth: `password.ts`, `jwt.ts`, `session.ts`, `rbac.ts`, `mfa.ts` (stub) + `middleware.ts`
- [ ] Document pipeline: `validation.ts`, `malware.ts` (stub), `storage.ts` (bytea), `permissions.ts`
- [ ] Audit: `lib/audit/log.ts`
- [ ] API routes: auth (register/login/logout/me/mfa), documents (list/upload/get/delete/download), admin
- [ ] UI: dashboards (client/partner/admin), login/register, root layout/page
- [ ] Seed admin script (optional)
- [ ] Verify: `tsc --noEmit`, `lint`, `build`, migration idempotency

## Verification plan (how each change is proven)

1. **Type safety** — `npx tsc --noEmit` returns zero errors.
2. **Build** — `npm run build` compiles all routes + Edge middleware.
3. **Lint** — `npm run lint` clean.
4. **Migration idempotency** — `node scripts/migrate.mjs` twice; second run errors nothing, drops nothing.
   Confirm `aegis_*` table count via a SELECT.
5. **RBAC / ownership** — manual smoke: register CLIENT (PENDING) -> admin approve -> login -> upload PDF
   (accepted) -> upload bad-magic file (rejected) -> download via signed URL -> PARTNER 403 without
   AssignedRelation, 200 with it.

## Results / validation log

- **Dependencies**: drizzle-orm, @neondatabase/serverless, jose, bcryptjs, zod (+ drizzle-kit,
  @types/bcryptjs dev). Installed clean.
- **Migration idempotency**: `node scripts/migrate.mjs` run twice — both runs report the same 6
  `aegis_*` tables, no errors, no drops. PASS.
- **Type-check**: `npx tsc --noEmit` → 0 errors. PASS.
- **Lint**: `npx eslint .` → 0 errors, 0 warnings. PASS.
- **Build**: `npx next build` → compiled successfully; 23 routes + Edge middleware (40.4 kB).
  Silenced a jose Edge-runtime warning by importing only the `jose/jwt/sign` + `jose/jwt/verify`
  subpaths (avoids pulling the unused JWE/decompress code into the middleware bundle).
- **End-to-end smoke (dev server + scripted flow)**: 18/18 checks PASS —
  admin login; client/partner register as PENDING; PENDING user blocked (403); admin approval;
  valid PDF upload → CLEAN; disguised .pdf (exe magic) rejected (400); scoped listing; signed-URL
  download streams bytes; PARTNER without AssignedRelation blocked (403) and sees 0 docs; after admin
  assigns relation, PARTNER reads metadata + gets signed URL (200); unauthenticated API → 401; audit
  log captured login/upload/approve. Test users removed afterward (cascade).

## How to run locally

1. `npm run db:migrate` — create/verify the `aegis_*` schema (idempotent).
2. `ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='strong-pass' npm run seed:admin` — create an admin.
3. `npm run dev` — then sign in at `/login`.

Deploy (Vercel hobby): set `DATABASE_URL`, `JWT_SECRET`, `STORAGE_SIGNING_SECRET` in Project → Env Vars
(Production + Preview). Run the migration from local/CI, not the build.
