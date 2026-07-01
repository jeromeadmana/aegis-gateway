import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { auditLogs } from "@/lib/db/schema";
import { requireRole, authErrorResponse } from "@/lib/auth/rbac";

export const runtime = "nodejs";

/** GET /api/admin/audit?limit=100 — recent audit log entries. */
export async function GET(req: Request) {
  try {
    await requireRole("ADMIN");
    const limitParam = Number(new URL(req.url).searchParams.get("limit"));
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 500) : 100;

    const rows = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.timestamp))
      .limit(limit);

    return NextResponse.json({ logs: rows });
  } catch (err) {
    return authErrorResponse(err);
  }
}
