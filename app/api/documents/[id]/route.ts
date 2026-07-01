import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { documents } from "@/lib/db/schema";
import { requireUser, authErrorResponse } from "@/lib/auth/rbac";
import { canAccessDocument } from "@/lib/documents/permissions";
import { writeAuditLog, clientIp } from "@/lib/audit/log";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

async function loadDocument(id: string) {
  const [doc] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  return doc ?? null;
}

/** GET /api/documents/[id] — metadata, ownership-checked. */
export async function GET(_req: Request, { params }: Ctx) {
  try {
    const session = await requireUser();
    const { id } = await params;
    const doc = await loadDocument(id);
    if (!doc) return NextResponse.json({ error: "Not found." }, { status: 404 });

    const allowed = await canAccessDocument(
      { userId: session.sub, role: session.role },
      { ownerId: doc.ownerId, uploadedById: doc.uploadedById },
    );
    if (!allowed) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    // Never leak the internal file_key or blob bytes in metadata.
    return NextResponse.json({
      id: doc.id,
      ownerId: doc.ownerId,
      uploadedById: doc.uploadedById,
      fileName: doc.fileName,
      fileSize: doc.fileSize,
      mimeType: doc.mimeType,
      status: doc.status,
      encryptedAtRest: doc.encryptedAtRest,
      createdAt: doc.createdAt,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** DELETE /api/documents/[id] — ADMIN, owner, or uploader only. Blob cascades. */
export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const session = await requireUser();
    const { id } = await params;
    const doc = await loadDocument(id);
    if (!doc) return NextResponse.json({ error: "Not found." }, { status: 404 });

    const canDelete =
      session.role === "ADMIN" ||
      doc.ownerId === session.sub ||
      doc.uploadedById === session.sub;
    if (!canDelete) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    await db.delete(documents).where(eq(documents.id, id));
    await writeAuditLog({
      userId: session.sub,
      action: "document.delete",
      ipAddress: clientIp(req),
      metadata: { documentId: id },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
