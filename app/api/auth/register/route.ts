import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, profiles } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { writeAuditLog, clientIp } from "@/lib/audit/log";

export const runtime = "nodejs";

// Self-registration is limited to the two non-privileged personas; ADMIN is
// never self-serviceable. New accounts start PENDING until an admin approves.
const bodySchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(200),
  displayName: z.string().max(120).optional(),
  role: z.enum(["CLIENT", "PARTNER"]).default("CLIENT"),
});

export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid registration payload." }, { status: 400 });
  }
  const { email, password, displayName, role } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);
  if (existing) {
    // Do not reveal whether the email exists beyond a generic conflict.
    return NextResponse.json({ error: "Unable to register with those details." }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);
  const [created] = await db
    .insert(users)
    .values({ email: normalizedEmail, passwordHash, role, status: "PENDING" })
    .returning({ id: users.id });

  await db.insert(profiles).values({
    userId: created.id,
    displayName: displayName ?? null,
  });

  await writeAuditLog({
    userId: created.id,
    action: "user.register",
    ipAddress: clientIp(req),
    metadata: { role },
  });

  return NextResponse.json(
    { id: created.id, status: "PENDING", message: "Registration received. Awaiting admin approval." },
    { status: 201 },
  );
}
