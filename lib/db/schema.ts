/**
 * Drizzle schema — single source of truth for all Aegis Gateway tables.
 *
 * Shared-database rules:
 *  - Every object is prefixed `aegis_` (tables AND enum types).
 *  - This schema NEVER references or manages non-`aegis_` objects.
 *  - The physical DDL lives in drizzle/0000_init.sql (idempotent, guarded) so it
 *    is safe to run against a database that already contains other tenants' tables.
 */

import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  index,
  customType,
} from "drizzle-orm/pg-core";

// --- Enums (prefixed type names) -------------------------------------------

export const roleEnum = pgEnum("aegis_role", ["CLIENT", "PARTNER", "ADMIN"]);
export const userStatusEnum = pgEnum("aegis_user_status", ["PENDING", "ACTIVE"]);
export const docStatusEnum = pgEnum("aegis_doc_status", [
  "PENDING_SCAN",
  "CLEAN",
  "INFECTED",
]);

// Postgres bytea mapped to Node Buffer (mock object-store payload).
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

// --- Tables ----------------------------------------------------------------

export const users = pgTable(
  "aegis_users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: roleEnum("role").notNull().default("CLIENT"),
    status: userStatusEnum("status").notNull().default("PENDING"),
    mfaEnabled: boolean("mfa_enabled").notNull().default(false),
    mfaSecret: text("mfa_secret"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("aegis_users_email_key").on(t.email)],
);

export const profiles = pgTable("aegis_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  displayName: text("display_name"),
  // Flexible per-persona metadata; keeps the core schema generic.
  metadata: jsonb("metadata").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const assignedRelations = pgTable(
  "aegis_assigned_relations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Many-to-many: a partner<->client pairing is unique.
    uniqueIndex("aegis_assigned_relations_pair_key").on(t.partnerId, t.clientId),
    index("aegis_assigned_relations_partner_idx").on(t.partnerId),
    index("aegis_assigned_relations_client_idx").on(t.clientId),
  ],
);

export const documents = pgTable(
  "aegis_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // The CLIENT the document belongs to.
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Who actually performed the upload (may be a PARTNER acting for the owner).
    uploadedById: uuid("uploaded_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    fileKey: text("file_key").notNull(),
    fileName: text("file_name").notNull(),
    fileSize: integer("file_size").notNull(),
    mimeType: text("mime_type").notNull(),
    status: docStatusEnum("status").notNull().default("PENDING_SCAN"),
    encryptedAtRest: boolean("encrypted_at_rest").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("aegis_documents_owner_idx").on(t.ownerId)],
);

// Mock object store: bytes live in the DB so it works on Vercel's read-only FS.
// Separate table keeps document listings lightweight (no bytea in list queries).
export const documentBlobs = pgTable("aegis_document_blobs", {
  documentId: uuid("document_id")
    .primaryKey()
    .references(() => documents.id, { onDelete: "cascade" }),
  bytes: bytea("bytes").notNull(),
});

export const auditLogs = pgTable(
  "aegis_audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    actionString: text("action_string").notNull(),
    ipAddress: text("ip_address"),
    metadata: jsonb("metadata").notNull().default({}),
    timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("aegis_audit_logs_user_idx").on(t.userId)],
);

// --- Inferred types --------------------------------------------------------

export type Role = (typeof roleEnum.enumValues)[number];
export type UserStatus = (typeof userStatusEnum.enumValues)[number];
export type DocStatus = (typeof docStatusEnum.enumValues)[number];

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Document = typeof documents.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
