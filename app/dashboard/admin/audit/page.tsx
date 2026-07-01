import { desc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { auditLogs } from "@/lib/db/schema";
import { formatDate } from "@/lib/format";

export default async function AuditPage() {
  const logs = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.timestamp))
    .limit(200);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Audit log</h1>
        <p className="text-sm text-black/60 dark:text-white/60">
          Most recent {logs.length} events.
        </p>
      </div>

      {logs.length === 0 ? (
        <p className="text-sm text-black/50 dark:text-white/50">No events recorded.</p>
      ) : (
        <table className="w-full text-sm rounded-2xl border border-black/[.08] dark:border-white/[.12] overflow-hidden">
          <thead className="text-left text-xs uppercase tracking-wide text-black/40 dark:text-white/40 bg-black/[.02] dark:bg-white/[.03]">
            <tr>
              <th className="px-4 py-2 font-medium">Time</th>
              <th className="px-4 py-2 font-medium">Action</th>
              <th className="px-4 py-2 font-medium">User</th>
              <th className="px-4 py-2 font-medium">IP</th>
              <th className="px-4 py-2 font-medium">Detail</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-t border-black/[.06] dark:border-white/[.1]">
                <td className="px-4 py-2 whitespace-nowrap">{formatDate(l.timestamp)}</td>
                <td className="px-4 py-2 font-mono text-xs">{l.actionString}</td>
                <td className="px-4 py-2 font-mono text-xs">{l.userId ?? "—"}</td>
                <td className="px-4 py-2 font-mono text-xs">{l.ipAddress ?? "—"}</td>
                <td className="px-4 py-2 text-xs text-black/50 dark:text-white/50">
                  {Object.keys(l.metadata as Record<string, unknown>).length > 0
                    ? JSON.stringify(l.metadata)
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
