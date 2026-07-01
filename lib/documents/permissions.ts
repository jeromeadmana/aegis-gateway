/**
 * Document access control.
 *
 * A user may access a document if any of the following hold:
 *   - they are an ADMIN;
 *   - they own it (owner_id) or uploaded it (uploaded_by_id);
 *   - they are a PARTNER with an AssignedRelation to the document's owner.
 * Otherwise access is denied.
 */

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { assignedRelations } from "@/lib/db/schema";
import type { Role } from "@/lib/db/schema";

export interface Accessor {
  userId: string;
  role: Role;
}

export interface DocumentRef {
  ownerId: string;
  uploadedById: string;
}

/** True if `partnerId` is assigned to handle `clientId`. */
export async function hasAssignedRelation(
  partnerId: string,
  clientId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: assignedRelations.id })
    .from(assignedRelations)
    .where(
      and(
        eq(assignedRelations.partnerId, partnerId),
        eq(assignedRelations.clientId, clientId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function canAccessDocument(
  user: Accessor,
  doc: DocumentRef,
): Promise<boolean> {
  if (user.role === "ADMIN") return true;
  if (doc.ownerId === user.userId || doc.uploadedById === user.userId) return true;
  if (user.role === "PARTNER") {
    return hasAssignedRelation(user.userId, doc.ownerId);
  }
  return false;
}
