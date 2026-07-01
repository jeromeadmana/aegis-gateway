/**
 * Server-component helper: resolve the full current user (session + DB row).
 * Kept separate from session.ts so Edge middleware never imports the DB driver.
 */

import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, profiles } from "@/lib/db/schema";
import { getSession } from "@/lib/auth/session";
import type { Role, UserStatus } from "@/lib/db/schema";

export interface CurrentUser {
  id: string;
  email: string;
  role: Role;
  status: UserStatus;
  mfaEnabled: boolean;
  displayName: string | null;
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await getSession();
  if (!session) return null;

  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      status: users.status,
      mfaEnabled: users.mfaEnabled,
      displayName: profiles.displayName,
    })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(users.id, session.sub))
    .limit(1);

  return row ?? null;
}

/** Maps a role to its dashboard home path. */
export function dashboardPathForRole(role: Role): string {
  switch (role) {
    case "ADMIN":
      return "/dashboard/admin";
    case "PARTNER":
      return "/dashboard/partner";
    default:
      return "/dashboard/client";
  }
}
