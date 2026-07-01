"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ApproveButton({ userId }: { userId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onClick() {
    setBusy(true);
    const res = await fetch(`/api/admin/users/${userId}/approve`, { method: "POST" });
    setBusy(false);
    if (res.ok) router.refresh();
  }

  return (
    <button
      onClick={onClick}
      disabled={busy}
      className="text-xs rounded-full bg-foreground text-background px-3 h-7 disabled:opacity-60"
    >
      {busy ? "…" : "Approve"}
    </button>
  );
}
