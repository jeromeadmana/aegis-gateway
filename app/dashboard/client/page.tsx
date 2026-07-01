import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { documents } from "@/lib/db/schema";
import { getCurrentUser } from "@/lib/auth/current-user";
import { UploadForm } from "@/components/upload-form";
import { DownloadButton } from "@/components/download-button";
import { formatBytes, formatDate } from "@/lib/format";

export default async function ClientDashboard() {
  const user = (await getCurrentUser())!; // layout guarantees an ACTIVE CLIENT

  const docs = await db
    .select()
    .from(documents)
    .where(eq(documents.ownerId, user.id))
    .orderBy(desc(documents.createdAt));

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h1 className="text-2xl font-semibold">
          Welcome{user.displayName ? `, ${user.displayName}` : ""}
        </h1>
        <p className="text-sm text-black/60 dark:text-white/60 mt-1">
          Upload and manage your documents securely.
        </p>
      </section>

      <section className="rounded-2xl border border-black/[.08] dark:border-white/[.12] p-5">
        <h2 className="font-medium mb-3">Upload a document</h2>
        <UploadForm />
      </section>

      <section>
        <h2 className="font-medium mb-3">Your documents ({docs.length})</h2>
        {docs.length === 0 ? (
          <p className="text-sm text-black/50 dark:text-white/50">No documents yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-black/[.06] dark:divide-white/[.1] rounded-2xl border border-black/[.08] dark:border-white/[.12]">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{d.fileName}</p>
                  <p className="text-xs text-black/50 dark:text-white/50">
                    {formatBytes(d.fileSize)} · {d.status} · {formatDate(d.createdAt)}
                  </p>
                </div>
                {d.status === "CLEAN" && <DownloadButton documentId={d.id} />}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
