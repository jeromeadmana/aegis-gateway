import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { documents } from "@/lib/db/schema";
import { requireUser, authErrorResponse } from "@/lib/auth/rbac";
import { canAccessDocument } from "@/lib/documents/permissions";
import { getSignedUrl, verifyDownloadToken, getObject } from "@/lib/documents/storage";
import { writeAuditLog, clientIp } from "@/lib/audit/log";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/**
 * GET /api/documents/[id]/download
 *
 * Two-step, mimicking S3/Blob pre-signed URLs:
 *   1. No `token`  -> access-checked; returns a short-lived signed URL.
 *   2. `?token=..` -> the signed token authorizes streaming the actual bytes.
 * Bytes are never served from a durable public path.
 */
export async function GET(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const url = new URL(req.url);
    const token = url.searchParams.get("token");

    const [doc] = await db
      .select({
        id: documents.id,
        ownerId: documents.ownerId,
        uploadedById: documents.uploadedById,
        fileName: documents.fileName,
        mimeType: documents.mimeType,
        status: documents.status,
      })
      .from(documents)
      .where(eq(documents.id, id))
      .limit(1);
    if (!doc) return NextResponse.json({ error: "Not found." }, { status: 404 });

    // Step 2: token presented — the token itself is the capability.
    if (token) {
      if (!verifyDownloadToken(id, token)) {
        return NextResponse.json({ error: "Invalid or expired link." }, { status: 403 });
      }
      const bytes = await getObject(id);
      if (!bytes) return NextResponse.json({ error: "Object missing." }, { status: 404 });

      const body = new Uint8Array(bytes);
      return new NextResponse(body, {
        status: 200,
        headers: {
          "Content-Type": doc.mimeType,
          "Content-Disposition": `attachment; filename="${encodeURIComponent(doc.fileName)}"`,
          "Content-Length": String(body.byteLength),
          "Cache-Control": "no-store",
        },
      });
    }

    // Step 1: issue a signed link after an access check.
    const session = await requireUser();
    const allowed = await canAccessDocument(
      { userId: session.sub, role: session.role },
      { ownerId: doc.ownerId, uploadedById: doc.uploadedById },
    );
    if (!allowed) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    if (doc.status !== "CLEAN") {
      return NextResponse.json(
        { error: "Document is not available for download (scan not passed)." },
        { status: 409 },
      );
    }

    await writeAuditLog({
      userId: session.sub,
      action: "document.download.link",
      ipAddress: clientIp(req),
      metadata: { documentId: id },
    });

    return NextResponse.json({ url: getSignedUrl(id), expiresInSeconds: 60 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
