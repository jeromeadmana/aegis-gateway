import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, profiles } from "@/lib/db/schema";
import { requireRole, authErrorResponse } from "@/lib/auth/rbac";

export const runtime = "nodejs";

/** GET /api/admin/users?status=PENDING — list users for the admin console. */
export async function GET(req: Request) {
  try {
    await requireRole("ADMIN");
    const statusFilter = new URL(req.url).searchParams.get("status");

    const base = db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        status: users.status,
        displayName: profiles.displayName,
        createdAt: users.createdAt,
      })
      .from(users)
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .$dynamic();

    const rows = await (statusFilter === "PENDING" || statusFilter === "ACTIVE"
      ? base.where(eq(users.status, statusFilter))
      : base
    ).orderBy(desc(users.createdAt));

    return NextResponse.json({ users: rows });
  } catch (err) {
    return authErrorResponse(err);
  }
}
