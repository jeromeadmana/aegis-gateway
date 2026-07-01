/**
 * Edge middleware — coarse authentication gate (defense layer 1).
 *
 * Runs on the Edge runtime, so it uses only jose (Web Crypto) to verify the
 * session cookie. It does NOT do fine-grained role/ownership checks — those live
 * in the route handlers and server components (defense layer 2).
 *
 *   /dashboard/*  -> unauthenticated users are redirected to /login
 *   /api/*        -> unauthenticated requests get 401 JSON
 *                    (except /api/auth/* which must be reachable to log in)
 */

import { NextResponse, type NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/jwt";
import { SESSION_COOKIE } from "@/lib/auth/session";

const PUBLIC_API_PREFIX = "/api/auth/";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");

  // Auth endpoints must stay open (login/register/logout).
  if (pathname.startsWith(PUBLIC_API_PREFIX)) {
    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;

  if (!session) {
    if (isApi) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/:path*"],
};
