-- Aegis Gateway — idempotent initial schema.
--
-- SAFE TO RE-RUN. Runs against a SHARED database:
--   * Only creates objects prefixed `aegis_`.
--   * Never drops or alters anything it does not own.
--   * Enum creation is guarded (duplicate_object swallowed); tables use IF NOT EXISTS.
--
-- Apply with: node scripts/migrate.mjs

-- Enums --------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE aegis_role AS ENUM ('CLIENT', 'PARTNER', 'ADMIN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE aegis_user_status AS ENUM ('PENDING', 'ACTIVE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE aegis_doc_status AS ENUM ('PENDING_SCAN', 'CLEAN', 'INFECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Users --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS aegis_users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL,
  password_hash text NOT NULL,
  role          aegis_role NOT NULL DEFAULT 'CLIENT',
  status        aegis_user_status NOT NULL DEFAULT 'PENDING',
  mfa_enabled   boolean NOT NULL DEFAULT false,
  mfa_secret    text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS aegis_users_email_key ON aegis_users (email);

-- Profiles -----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS aegis_profiles (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL UNIQUE REFERENCES aegis_users (id) ON DELETE CASCADE,
  display_name text,
  metadata     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- Assigned relations (PARTNER <-> CLIENT, many-to-many) --------------------
CREATE TABLE IF NOT EXISTS aegis_assigned_relations (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES aegis_users (id) ON DELETE CASCADE,
  client_id  uuid NOT NULL REFERENCES aegis_users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS aegis_assigned_relations_pair_key
  ON aegis_assigned_relations (partner_id, client_id);
CREATE INDEX IF NOT EXISTS aegis_assigned_relations_partner_idx
  ON aegis_assigned_relations (partner_id);
CREATE INDEX IF NOT EXISTS aegis_assigned_relations_client_idx
  ON aegis_assigned_relations (client_id);

-- Documents ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS aegis_documents (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id          uuid NOT NULL REFERENCES aegis_users (id) ON DELETE CASCADE,
  uploaded_by_id    uuid NOT NULL REFERENCES aegis_users (id) ON DELETE RESTRICT,
  file_key          text NOT NULL,
  file_name         text NOT NULL,
  file_size         integer NOT NULL,
  mime_type         text NOT NULL,
  status            aegis_doc_status NOT NULL DEFAULT 'PENDING_SCAN',
  encrypted_at_rest boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS aegis_documents_owner_idx ON aegis_documents (owner_id);

-- Document blobs (mock object store; Vercel-safe DB-backed bytes) -----------
CREATE TABLE IF NOT EXISTS aegis_document_blobs (
  document_id uuid PRIMARY KEY REFERENCES aegis_documents (id) ON DELETE CASCADE,
  bytes       bytea NOT NULL
);

-- Audit logs ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS aegis_audit_logs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid REFERENCES aegis_users (id) ON DELETE SET NULL,
  action_string text NOT NULL,
  ip_address    text,
  metadata      jsonb NOT NULL DEFAULT '{}'::jsonb,
  timestamp     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS aegis_audit_logs_user_idx ON aegis_audit_logs (user_id);
