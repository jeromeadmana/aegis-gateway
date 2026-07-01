"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface Option {
  id: string;
  label: string;
}

/** Admin control to assign a PARTNER to a CLIENT (creates an AssignedRelation). */
export function AssignRelationForm({
  partners,
  clients,
}: {
  partners: Option[];
  clients: Option[];
}) {
  const router = useRouter();
  const [partnerId, setPartnerId] = useState("");
  const [clientId, setClientId] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!partnerId || !clientId) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/relations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partnerId, clientId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ ok: false, text: data.error ?? "Failed." });
        return;
      }
      setMessage({ ok: true, text: data.created ? "Assigned." : "Already assigned." });
      router.refresh();
    } catch {
      setMessage({ ok: false, text: "Network error." });
    } finally {
      setBusy(false);
    }
  }

  if (partners.length === 0 || clients.length === 0) {
    return (
      <p className="text-sm text-black/50 dark:text-white/50">
        Need at least one active PARTNER and one active CLIENT to create an assignment.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-xs">
        Partner
        <select
          value={partnerId}
          onChange={(e) => setPartnerId(e.target.value)}
          className="rounded-lg border border-black/[.12] dark:border-white/[.2] bg-transparent px-2 h-9 text-sm"
        >
          <option value="">Select…</option>
          {partners.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs">
        Client
        <select
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          className="rounded-lg border border-black/[.12] dark:border-white/[.2] bg-transparent px-2 h-9 text-sm"
        >
          <option value="">Select…</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={busy}
        className="text-sm rounded-full bg-foreground text-background px-4 h-9 disabled:opacity-60"
      >
        {busy ? "…" : "Assign"}
      </button>
      {message && (
        <span
          className={`text-sm ${message.ok ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}
        >
          {message.text}
        </span>
      )}
    </form>
  );
}
