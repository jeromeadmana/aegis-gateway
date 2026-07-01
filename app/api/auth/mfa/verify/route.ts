import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { requireUser, authErrorResponse } from "@/lib/auth/rbac";
import { verifyMfaToken } from "@/lib/auth/mfa";
import { writeAuditLog, clientIp } from "@/lib/audit/log";

export const runtime = "nodejs";

const bodySchema = z.object({ token: z.string().min(1).max(12) });

/**
 * Completes MFA enrollment by verifying a token against the stored secret.
 * NOTE: verifyMfaToken is currently a stub returning false, so this endpoint
 * cannot yet enable MFA — it defines the contract for a future TOTP integration.
 */
export async function POST(req: Request) {
  try {
    const session = await requireUser();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid token payload." }, { status: 400 });
    }

    const [user] = await db
      .select({ mfaSecret: users.mfaSecret })
      .from(users)
      .where(eq(users.id, session.sub))
      .limit(1);
    if (!user?.mfaSecret) {
      return NextResponse.json({ error: "MFA setup has not been started." }, { status: 400 });
    }

    const valid = verifyMfaToken(user.mfaSecret, parsed.data.token);
    if (!valid) {
      await writeAuditLog({
        userId: session.sub,
        action: "mfa.verify.failure",
        ipAddress: clientIp(req),
      });
      return NextResponse.json(
        { error: "MFA verification failed. (Real TOTP verification is not yet enabled.)" },
        { status: 400 },
      );
    }

    await db
      .update(users)
      .set({ mfaEnabled: true, updatedAt: new Date() })
      .where(eq(users.id, session.sub));
    await writeAuditLog({
      userId: session.sub,
      action: "mfa.verify.success",
      ipAddress: clientIp(req),
    });
    return NextResponse.json({ mfaEnabled: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
