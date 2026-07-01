import { NextResponse } from "next/server";
import { getSession, clearSessionCookie } from "@/lib/auth/session";
import { writeAuditLog, clientIp } from "@/lib/audit/log";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const session = await getSession();
  await clearSessionCookie();
  await writeAuditLog({
    userId: session?.sub ?? null,
    action: "user.logout",
    ipAddress: clientIp(req),
  });
  return NextResponse.json({ ok: true });
}
