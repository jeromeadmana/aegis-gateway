import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, profiles, documents, assignedRelations } from "@/lib/db/schema";
import { AssignRelationForm } from "@/components/assign-relation-form";
import { formatDate } from "@/lib/format";

function labelFor(email: string, name: string | null): string {
  return name ? `${name} (${email})` : email;
}

export default async function AdminOverview() {
  const allUsers = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      status: users.status,
      displayName: profiles.displayName,
    })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .orderBy(desc(users.createdAt));

  const allDocs = await db.select({ id: documents.id }).from(documents);

  const relations = await db
    .select({
      id: assignedRelations.id,
      partnerId: assignedRelations.partnerId,
      clientId: assignedRelations.clientId,
      createdAt: assignedRelations.createdAt,
    })
    .from(assignedRelations)
    .orderBy(desc(assignedRelations.createdAt));

  const userLabel = new Map(allUsers.map((u) => [u.id, labelFor(u.email, u.displayName)]));

  const pendingCount = allUsers.filter((u) => u.status === "PENDING").length;
  const activePartners = allUsers.filter((u) => u.role === "PARTNER" && u.status === "ACTIVE");
  const activeClients = allUsers.filter((u) => u.role === "CLIENT" && u.status === "ACTIVE");

  const stats = [
    { label: "Total users", value: allUsers.length },
    { label: "Pending approvals", value: pendingCount },
    { label: "Documents", value: allDocs.length },
    { label: "Assignments", value: relations.length },
  ];

  return (
    <div className="flex flex-col gap-8">
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-black/[.08] dark:border-white/[.12] p-4"
          >
            <p className="text-2xl font-semibold">{s.value}</p>
            <p className="text-xs text-black/50 dark:text-white/50">{s.label}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-black/[.08] dark:border-white/[.12] p-5">
        <h2 className="font-medium mb-1">Assign partner to client</h2>
        <p className="text-sm text-black/50 dark:text-white/50 mb-4">
          Grants a partner access to a client&apos;s documents (AssignedRelation).
        </p>
        <AssignRelationForm
          partners={activePartners.map((p) => ({
            id: p.id,
            label: labelFor(p.email, p.displayName),
          }))}
          clients={activeClients.map((c) => ({
            id: c.id,
            label: labelFor(c.email, c.displayName),
          }))}
        />
      </section>

      <section>
        <h2 className="font-medium mb-3">Current assignments ({relations.length})</h2>
        {relations.length === 0 ? (
          <p className="text-sm text-black/50 dark:text-white/50">No assignments yet.</p>
        ) : (
          <ul className="rounded-2xl border border-black/[.08] dark:border-white/[.12] divide-y divide-black/[.06] dark:divide-white/[.1]">
            {relations.map((r) => (
              <li key={r.id} className="px-4 py-3 text-sm flex items-center justify-between gap-4">
                <span>
                  <span className="font-medium">{userLabel.get(r.partnerId) ?? r.partnerId}</span>
                  <span className="text-black/40 dark:text-white/40"> → </span>
                  <span>{userLabel.get(r.clientId) ?? r.clientId}</span>
                </span>
                <span className="text-xs text-black/40 dark:text-white/40 whitespace-nowrap">
                  {formatDate(r.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
