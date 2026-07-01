/**
 * Session JWTs via jose (HS256). jose is Web Crypto based, so the same code
 * verifies tokens in both the Edge middleware and Node route handlers.
 */

// Import only the JWS sign/verify subpaths so the (unused) JWE/decompress code
// is never pulled into the Edge middleware bundle.
import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";
import type { JWTPayload } from "jose";
import { env } from "@/lib/env";
import type { Role, UserStatus } from "@/lib/db/schema";

const ALG = "HS256";
const EXPIRY = "8h";

export interface SessionClaims {
  /** user id */
  sub: string;
  role: Role;
  status: UserStatus;
}

function secretKey(): Uint8Array {
  return new TextEncoder().encode(env.jwtSecret);
}

export async function signSession(claims: SessionClaims): Promise<string> {
  return new SignJWT({ role: claims.role, status: claims.status })
    .setProtectedHeader({ alg: ALG })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(EXPIRY)
    .sign(secretKey());
}

/** Returns claims for a valid, unexpired token, or null otherwise. */
export async function verifySession(token: string): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: [ALG] });
    return toClaims(payload);
  } catch {
    return null;
  }
}

function toClaims(payload: JWTPayload): SessionClaims | null {
  const { sub, role, status } = payload as JWTPayload & {
    role?: Role;
    status?: UserStatus;
  };
  if (!sub || !role || !status) return null;
  return { sub, role, status };
}
