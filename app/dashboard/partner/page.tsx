import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { assignedRelations, documents, users, profiles } from "@/lib/db/schema";
import { getCurrentUser } from "@/lib/auth/current-user";
import { UploadForm } from "@/components/upload-form";
import { DownloadButton } from "@/components/download-button";
import { formatBytes, formatDate } from "@/lib/format";

export default async function PartnerDashboard() {
  const user = (await getCurrentUser())!; // layout guarantees an ACTIVE PARTNER

  const relations = await db
    .select({ clientId: assignedRelations.clientId })
    .from(assignedRelations)
    .where(eq(assignedRelations.partnerId, user.id));
  const clientIds = relations.map((r) => r.clientId);

  const clients = clientIds.length
    ? await db
        .select({
          id: users.id,
          email: users.email,
          displayName: profiles.displayName,
        })
        .from(users)
        .leftJoin(profiles, eq(profiles.userId, users.id))
        .where(inArray(users.id, clientIds))
    : [];

  const docs = clientIds.length
    ? await db
        .select()
        .from(documents)
        .where(inArray(documents.ownerId, clientIds))
        .orderBy(desc(documents.createdAt))
    : [];

  const docsByClient = new Map<string, typeof docs>();
  for (const d of docs) {
    const list = docsByClient.get(d.ownerId) ?? [];
    list.push(d);
    docsByClient.set(d.ownerId, list);
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex items-end justify-between">
        <div>
          <h1 className="text-xl font-semibold">Assigned clients</h1>
          <p className="text-sm text-black/60 dark:text-white/60">
            {clients.length} client{clients.length === 1 ? "" : "s"} ·{" "}
            {docs.length} document{docs.length === 1 ? "" : "s"} tracked
          </p>
        </div>
      </section>

      {clients.length === 0 ? (
        <p className="text-sm text-black/50 dark:text-white/50">
          No clients are assigned to you yet. An administrator manages assignments.
        </p>
      ) : (
        <div className="flex flex-col gap-8">
          {clients.map((c) => {
            const clientDocs = docsByClient.get(c.id) ?? [];
            return (
              <section
                key={c.id}
                className="rounded-xl border border-black/[.08] dark:border-white/[.12]"
              >
                <div className="flex items-center justify-between px-4 py-3 border-b border-black/[.06] dark:border-white/[.1]">
                  <div>
                    <p className="font-medium text-sm">{c.displayName ?? c.email}</p>
                    <p className="text-xs text-black/50 dark:text-white/50 font-mono">{c.email}</p>
                  </div>
                  <span className="text-xs text-black/50 dark:text-white/50">
                    {clientDocs.length} doc{clientDocs.length === 1 ? "" : "s"}
                  </span>
                </div>

                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-black/40 dark:text-white/40">
                    <tr className="border-b border-black/[.06] dark:border-white/[.1]">
                      <th className="px-4 py-2 font-medium">File</th>
                      <th className="px-4 py-2 font-medium">Size</th>
                      <th className="px-4 py-2 font-medium">Type</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                      <th className="px-4 py-2 font-medium">Uploaded</th>
                      <th className="px-4 py-2 font-medium"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {clientDocs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-3 text-black/40 dark:text-white/40">
                          No documents.
                        </td>
                      </tr>
                    ) : (
                      clientDocs.map((d) => (
                        <tr
                          key={d.id}
                          className="border-b border-black/[.04] dark:border-white/[.06] last:border-0"
                        >
                          <td className="px-4 py-2 truncate max-w-[16rem]">{d.fileName}</td>
                          <td className="px-4 py-2">{formatBytes(d.fileSize)}</td>
                          <td className="px-4 py-2">{d.mimeType}</td>
                          <td className="px-4 py-2">{d.status}</td>
                          <td className="px-4 py-2 whitespace-nowrap">{formatDate(d.createdAt)}</td>
                          <td className="px-4 py-2 text-right">
                            {d.status === "CLEAN" && <DownloadButton documentId={d.id} />}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                <div className="px-4 py-3 border-t border-black/[.06] dark:border-white/[.1]">
                  <UploadForm ownerId={c.id} />
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
