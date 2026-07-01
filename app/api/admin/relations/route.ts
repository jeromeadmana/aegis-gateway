import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { assignedRelations, users } from "@/lib/db/schema";
import { requireRole, authErrorResponse } from "@/lib/auth/rbac";
import { writeAuditLog, clientIp } from "@/lib/audit/log";

export const runtime = "nodejs";

/** GET /api/admin/relations — all PARTNER↔CLIENT assignments. */
export async function GET() {
  try {
    await requireRole("ADMIN");
    const rows = await db
      .select({
        id: assignedRelations.id,
        partnerId: assignedRelations.partnerId,
        clientId: assignedRelations.clientId,
        createdAt: assignedRelations.createdAt,
      })
      .from(assignedRelations)
      .orderBy(desc(assignedRelations.createdAt));
    return NextResponse.json({ relations: rows });
  } catch (err) {
    return authErrorResponse(err);
  }
}

const createSchema = z.object({
  partnerId: z.string().uuid(),
  clientId: z.string().uuid(),
});

/** POST /api/admin/relations — assign a PARTNER to a CLIENT (idempotent). */
export async function POST(req: Request) {
  try {
    const admin = await requireRole("ADMIN");
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid relation payload." }, { status: 400 });
    }
    const { partnerId, clientId } = parsed.data;

    const roleRows = await db
      .select({ id: users.id, role: users.role })
      .from(users);
    const byId = new Map(roleRows.map((r) => [r.id, r.role]));
    if (byId.get(partnerId) !== "PARTNER") {
      return NextResponse.json({ error: "partnerId must reference a PARTNER." }, { status: 400 });
    }
    if (byId.get(clientId) !== "CLIENT") {
      return NextResponse.json({ error: "clientId must reference a CLIENT." }, { status: 400 });
    }

    const [created] = await db
      .insert(assignedRelations)
      .values({ partnerId, clientId })
      .onConflictDoNothing({
        target: [assignedRelations.partnerId, assignedRelations.clientId],
      })
      .returning({ id: assignedRelations.id });

    await writeAuditLog({
      userId: admin.sub,
      action: "admin.relation.assign",
      ipAddress: clientIp(req),
      metadata: { partnerId, clientId },
    });

    return NextResponse.json({ ok: true, created: Boolean(created) }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}

const deleteSchema = z.object({
  partnerId: z.string().uuid(),
  clientId: z.string().uuid(),
});

/** DELETE /api/admin/relations — remove an assignment. */
export async function DELETE(req: Request) {
  try {
    const admin = await requireRole("ADMIN");
    const parsed = deleteSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid relation payload." }, { status: 400 });
    }
    const { partnerId, clientId } = parsed.data;

    await db
      .delete(assignedRelations)
      .where(
        and(
          eq(assignedRelations.partnerId, partnerId),
          eq(assignedRelations.clientId, clientId),
        ),
      );

    await writeAuditLog({
      userId: admin.sub,
      action: "admin.relation.unassign",
      ipAddress: clientIp(req),
      metadata: { partnerId, clientId },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
