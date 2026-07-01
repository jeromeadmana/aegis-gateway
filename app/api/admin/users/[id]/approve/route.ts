import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { requireRole, authErrorResponse } from "@/lib/auth/rbac";
import { writeAuditLog, clientIp } from "@/lib/audit/log";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/admin/users/[id]/approve — move a PENDING user to ACTIVE. */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;

    const [updated] = await db
      .update(users)
      .set({ status: "ACTIVE", updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning({ id: users.id, status: users.status });

    if (!updated) return NextResponse.json({ error: "User not found." }, { status: 404 });

    await writeAuditLog({
      userId: admin.sub,
      action: "admin.user.approve",
      ipAddress: clientIp(req),
      metadata: { targetUserId: id },
    });

    return NextResponse.json(updated);
  } catch (err) {
    return authErrorResponse(err);
  }
}
