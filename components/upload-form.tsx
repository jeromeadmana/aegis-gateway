"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

/**
 * Document upload. When `ownerId` is provided (partner/admin acting for a
 * client) it is sent along; otherwise the server defaults the owner to the caller.
 */
export function UploadForm({ ownerId }: { ownerId?: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const file = inputRef.current?.files?.[0];
    if (!file) return;

    setBusy(true);
    setMessage(null);
    try {
      const body = new FormData();
      body.append("file", file);
      if (ownerId) body.append("ownerId", ownerId);

      const res = await fetch("/api/documents", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ ok: false, text: data.error ?? "Upload failed." });
        return;
      }
      setMessage({ ok: true, text: "Uploaded." });
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    } catch {
      setMessage({ ok: false, text: "Network error." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-3">
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
        required
        className="text-sm"
      />
      <button
        type="submit"
        disabled={busy}
        className="text-sm rounded-full bg-foreground text-background px-4 h-9 disabled:opacity-60"
      >
        {busy ? "Uploading…" : "Upload"}
      </button>
      {message && (
        <span
          className={`text-sm ${message.ok ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}
        >
          {message.text}
        </span>
      )}
      <span className="text-xs text-black/50 dark:text-white/50">PDF, PNG, JPEG · max 4MB</span>
    </form>
  );
}
