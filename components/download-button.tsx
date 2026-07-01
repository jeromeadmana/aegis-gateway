"use client";

import { useState } from "react";

/**
 * Two-step signed download: request a short-lived signed URL, then navigate to
 * it. Mirrors how a client would consume an S3/Blob pre-signed URL.
 */
export function DownloadButton({ documentId }: { documentId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${documentId}/download`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to get link.");
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        onClick={onClick}
        disabled={busy}
        className="text-xs rounded-full border border-black/[.15] dark:border-white/[.25] px-3 h-7 disabled:opacity-60"
      >
        {busy ? "…" : "Download"}
      </button>
      {error && <span className="text-xs text-red-600 dark:text-red-400">{error}</span>}
    </span>
  );
}
