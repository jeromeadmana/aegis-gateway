/**
 * Session cookie helpers for Node route handlers and server components.
 *
 * The cookie is httpOnly + sameSite=lax and marked secure in production. Edge
 * middleware reads the same cookie name directly from the request.
 */

import { cookies } from "next/headers";
import { signSession, verifySession, type SessionClaims } from "@/lib/auth/jwt";

export const SESSION_COOKIE = "aegis_session";
const MAX_AGE = 8 * 60 * 60; // 8h, matches JWT expiry

export async function createSessionCookie(claims: SessionClaims): Promise<void> {
  const token = await signSession(claims);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** Reads and verifies the session from the cookie. Returns null if absent/invalid. */
export async function getSession(): Promise<SessionClaims | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
}
