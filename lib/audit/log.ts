/**
 * Append-only audit logging. Best-effort: a logging failure must never break the
 * primary request, so errors are swallowed after being surfaced to the server log.
 */

import { db } from "@/lib/db/client";
import { auditLogs } from "@/lib/db/schema";

export interface AuditEntry {
  userId?: string | null;
  action: string;
  ipAddress?: string | null;
  metadata?: Record<string, unknown>;
}

export async function writeAuditLog(entry: AuditEntry): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      userId: entry.userId ?? null,
      actionString: entry.action,
      ipAddress: entry.ipAddress ?? null,
      metadata: entry.metadata ?? {},
    });
  } catch (err) {
    console.error("[audit] failed to write log entry", entry.action, err);
  }
}

/** Extracts the best-effort client IP from a request's forwarding headers. */
export function clientIp(req: Request): string | null {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() ?? null;
  return req.headers.get("x-real-ip");
}
