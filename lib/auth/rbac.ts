/**
 * Role-Based Access Control helpers for route handlers.
 *
 * These provide defense-in-depth on top of the coarse Edge middleware gate:
 * every protected handler re-derives the session and asserts role/status here,
 * so a request that slips past middleware still cannot act without authorization.
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import type { SessionClaims } from "@/lib/auth/jwt";
import type { Role } from "@/lib/db/schema";

export class AuthError extends Error {
  constructor(
    readonly status: 401 | 403,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

/** Requires a valid session belonging to an ACTIVE user. Throws AuthError otherwise. */
export async function requireUser(): Promise<SessionClaims> {
  const session = await getSession();
  if (!session) throw new AuthError(401, "Authentication required.");
  if (session.status !== "ACTIVE") {
    throw new AuthError(403, "Account is not active. Awaiting approval.");
  }
  return session;
}

/** Requires an ACTIVE user whose role is one of `roles`. */
export async function requireRole(...roles: Role[]): Promise<SessionClaims> {
  const session = await requireUser();
  if (!roles.includes(session.role)) {
    throw new AuthError(403, "Insufficient role for this resource.");
  }
  return session;
}

/** Maps a thrown AuthError to a JSON response; rethrows anything else. */
export function authErrorResponse(err: unknown): NextResponse {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  throw err;
}
