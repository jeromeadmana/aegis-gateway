import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { verifyPassword } from "@/lib/auth/password";
import { createSessionCookie } from "@/lib/auth/session";
import { writeAuditLog, clientIp } from "@/lib/audit/log";

export const runtime = "nodejs";

const bodySchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid login payload." }, { status: 400 });
  }
  const normalizedEmail = parsed.data.email.trim().toLowerCase();

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  // Uniform failure for unknown email or bad password (no user enumeration).
  const ok = user ? await verifyPassword(parsed.data.password, user.passwordHash) : false;
  if (!user || !ok) {
    await writeAuditLog({
      action: "user.login.failure",
      ipAddress: clientIp(req),
      metadata: { email: normalizedEmail },
    });
    return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
  }

  // A session is issued regardless of status so PENDING users can see their
  // "awaiting approval" state; ACTIVE status is still required to act (RBAC).
  await createSessionCookie({ sub: user.id, role: user.role, status: user.status });

  await writeAuditLog({
    userId: user.id,
    action: "user.login.success",
    ipAddress: clientIp(req),
  });

  return NextResponse.json({
    id: user.id,
    email: user.email,
    role: user.role,
    status: user.status,
  });
}
