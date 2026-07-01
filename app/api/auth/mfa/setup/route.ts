import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { requireUser, authErrorResponse } from "@/lib/auth/rbac";
import { generateMfaSecret } from "@/lib/auth/mfa";
import { writeAuditLog, clientIp } from "@/lib/audit/log";

export const runtime = "nodejs";

/**
 * Begins MFA enrollment: generates a secret + otpauth URI and stores the secret
 * (still disabled until verified). Enrollment is completed via /api/auth/mfa/verify.
 */
export async function POST(req: Request) {
  try {
    const session = await requireUser();

    const [user] = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, session.sub))
      .limit(1);
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const enrollment = generateMfaSecret(user.email);
    await db
      .update(users)
      .set({ mfaSecret: enrollment.secret, mfaEnabled: false, updatedAt: new Date() })
      .where(eq(users.id, session.sub));

    await writeAuditLog({
      userId: session.sub,
      action: "mfa.setup.begin",
      ipAddress: clientIp(req),
    });

    // Return only the provisioning URI; the raw secret is never echoed back.
    return NextResponse.json({ otpauthUri: enrollment.otpauthUri });
  } catch (err) {
    return authErrorResponse(err);
  }
}
