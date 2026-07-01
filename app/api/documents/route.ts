import { NextResponse } from "next/server";
import { desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { documents, assignedRelations, users } from "@/lib/db/schema";
import { requireUser, authErrorResponse, AuthError } from "@/lib/auth/rbac";
import { hasAssignedRelation } from "@/lib/documents/permissions";
import { validateUpload } from "@/lib/documents/validation";
import { scanBuffer } from "@/lib/documents/malware";
import { putObject, newFileKey } from "@/lib/documents/storage";
import { writeAuditLog, clientIp } from "@/lib/audit/log";

export const runtime = "nodejs";

const listColumns = {
  id: documents.id,
  ownerId: documents.ownerId,
  uploadedById: documents.uploadedById,
  fileName: documents.fileName,
  fileSize: documents.fileSize,
  mimeType: documents.mimeType,
  status: documents.status,
  encryptedAtRest: documents.encryptedAtRest,
  createdAt: documents.createdAt,
};

/** GET /api/documents — documents visible to the caller, scoped by role. */
export async function GET() {
  try {
    const session = await requireUser();

    if (session.role === "ADMIN") {
      const rows = await db
        .select(listColumns)
        .from(documents)
        .orderBy(desc(documents.createdAt));
      return NextResponse.json({ documents: rows });
    }

    if (session.role === "PARTNER") {
      const assigned = await db
        .select({ clientId: assignedRelations.clientId })
        .from(assignedRelations)
        .where(eq(assignedRelations.partnerId, session.sub));
      const clientIds = assigned.map((a) => a.clientId);

      const scope =
        clientIds.length > 0
          ? or(
              inArray(documents.ownerId, clientIds),
              eq(documents.uploadedById, session.sub),
            )
          : eq(documents.uploadedById, session.sub);

      const rows = await db
        .select(listColumns)
        .from(documents)
        .where(scope)
        .orderBy(desc(documents.createdAt));
      return NextResponse.json({ documents: rows });
    }

    // CLIENT — only their own documents.
    const rows = await db
      .select(listColumns)
      .from(documents)
      .where(eq(documents.ownerId, session.sub))
      .orderBy(desc(documents.createdAt));
    return NextResponse.json({ documents: rows });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/**
 * POST /api/documents — multipart upload.
 * Fields: `file` (required), `ownerId` (optional; defaults to the caller).
 * CLIENTs may only upload for themselves; PARTNERs only for assigned clients;
 * ADMINs for any existing user.
 */
export async function POST(req: Request) {
  try {
    const session = await requireUser();

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file." }, { status: 400 });
    }
    const requestedOwner = (form.get("ownerId") as string | null)?.trim() || session.sub;

    await assertCanUploadFor(session.sub, session.role, requestedOwner);

    const bytes = Buffer.from(await file.arrayBuffer());
    const validation = validateUpload(file.name, file.type, bytes);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.reason }, { status: 400 });
    }

    const scan = await scanBuffer(bytes);
    if (!scan.clean) {
      await writeAuditLog({
        userId: session.sub,
        action: "document.upload.rejected",
        ipAddress: clientIp(req),
        metadata: { reason: "malware", fileName: file.name },
      });
      return NextResponse.json({ error: "File failed malware scan." }, { status: 422 });
    }

    const [created] = await db
      .insert(documents)
      .values({
        ownerId: requestedOwner,
        uploadedById: session.sub,
        fileKey: newFileKey(),
        fileName: file.name,
        fileSize: bytes.length,
        mimeType: validation.mime,
        status: scan.status,
        encryptedAtRest: true,
      })
      .returning({ id: documents.id });

    await putObject(created.id, bytes);

    await writeAuditLog({
      userId: session.sub,
      action: "document.upload",
      ipAddress: clientIp(req),
      metadata: { documentId: created.id, ownerId: requestedOwner },
    });

    return NextResponse.json({ id: created.id, status: scan.status }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}

async function assertCanUploadFor(
  userId: string,
  role: string,
  ownerId: string,
): Promise<void> {
  if (role === "ADMIN") {
    const [owner] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, ownerId))
      .limit(1);
    if (!owner) throw new AuthError(403, "Target owner does not exist.");
    return;
  }
  if (role === "CLIENT") {
    if (ownerId !== userId) throw new AuthError(403, "Clients may only upload for themselves.");
    return;
  }
  // PARTNER
  if (ownerId === userId) return;
  const allowed = await hasAssignedRelation(userId, ownerId);
  if (!allowed) throw new AuthError(403, "No assigned relation to that client.");
}
