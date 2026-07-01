/**
 * Mock object store (Vercel-safe).
 *
 * Bytes are persisted in Postgres (aegis_document_blobs) rather than the
 * read-only serverless filesystem. Access is mediated by time-limited,
 * HMAC-signed tokens that mimic S3/Azure Blob pre-signed URLs: the store never
 * exposes a durable public path — callers must present a fresh signed token.
 *
 * To move to real object storage later, reimplement putObject/getObject against
 * the provider and keep the same signed-token interface; callers don't change.
 */

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { documentBlobs } from "@/lib/db/schema";
import { env } from "@/lib/env";

const DEFAULT_TTL_SECONDS = 60; // signed links are short-lived

/** Opaque storage key recorded on the document row. */
export function newFileKey(): string {
  return randomUUID();
}

export async function putObject(documentId: string, bytes: Buffer): Promise<void> {
  await db
    .insert(documentBlobs)
    .values({ documentId, bytes })
    .onConflictDoUpdate({ target: documentBlobs.documentId, set: { bytes } });
}

export async function getObject(documentId: string): Promise<Buffer | null> {
  const [row] = await db
    .select({ bytes: documentBlobs.bytes })
    .from(documentBlobs)
    .where(eq(documentBlobs.documentId, documentId))
    .limit(1);
  return row?.bytes ?? null;
}

// --- Signed download tokens ------------------------------------------------

function sign(payload: string): string {
  return createHmac("sha256", env.storageSigningSecret).update(payload).digest("base64url");
}

/** Issues a signed token authorizing download of `documentId` until it expires. */
export function issueDownloadToken(
  documentId: string,
  ttlSeconds: number = DEFAULT_TTL_SECONDS,
  nowMs: number = Date.now(),
): string {
  const exp = Math.floor(nowMs / 1000) + ttlSeconds;
  const payload = `${documentId}:${exp}`;
  const body = Buffer.from(payload).toString("base64url");
  return `${body}.${sign(payload)}`;
}

/** Builds the signed, time-limited download URL (S3/Blob pre-signed URL analog). */
export function getSignedUrl(
  documentId: string,
  ttlSeconds: number = DEFAULT_TTL_SECONDS,
): string {
  const token = issueDownloadToken(documentId, ttlSeconds);
  return `/api/documents/${documentId}/download?token=${encodeURIComponent(token)}`;
}

/** Verifies a token against `documentId`; returns true only if valid and unexpired. */
export function verifyDownloadToken(
  documentId: string,
  token: string,
  nowMs: number = Date.now(),
): boolean {
  const dot = token.lastIndexOf(".");
  if (dot === -1) return false;
  const body = token.slice(0, dot);
  const providedSig = token.slice(dot + 1);

  let payload: string;
  try {
    payload = Buffer.from(body, "base64url").toString("utf8");
  } catch {
    return false;
  }

  const [tokenDocId, expStr] = payload.split(":");
  if (tokenDocId !== documentId) return false;

  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp * 1000 < nowMs) return false;

  const expectedSig = sign(payload);
  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  return a.length === b.length && timingSafeEqual(a, b);
}
