import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, profiles } from "@/lib/db/schema";
import { ApproveButton } from "@/components/approve-button";
import { formatDate } from "@/lib/format";

export default async function ApprovalsPage() {
  const pending = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      displayName: profiles.displayName,
      createdAt: users.createdAt,
    })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(users.status, "PENDING"))
    .orderBy(asc(users.createdAt));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Approval queue</h1>
        <p className="text-sm text-black/60 dark:text-white/60">
          {pending.length} account{pending.length === 1 ? "" : "s"} awaiting activation.
        </p>
      </div>

      {pending.length === 0 ? (
        <p className="text-sm text-black/50 dark:text-white/50">Nothing to review.</p>
      ) : (
        <table className="w-full text-sm rounded-2xl border border-black/[.08] dark:border-white/[.12] overflow-hidden">
          <thead className="text-left text-xs uppercase tracking-wide text-black/40 dark:text-white/40 bg-black/[.02] dark:bg-white/[.03]">
            <tr>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Email</th>
              <th className="px-4 py-2 font-medium">Role</th>
              <th className="px-4 py-2 font-medium">Requested</th>
              <th className="px-4 py-2 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {pending.map((u) => (
              <tr
                key={u.id}
                className="border-t border-black/[.06] dark:border-white/[.1]"
              >
                <td className="px-4 py-2">{u.displayName ?? "—"}</td>
                <td className="px-4 py-2 font-mono text-xs">{u.email}</td>
                <td className="px-4 py-2">{u.role}</td>
                <td className="px-4 py-2 whitespace-nowrap">{formatDate(u.createdAt)}</td>
                <td className="px-4 py-2 text-right">
                  <ApproveButton userId={u.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
