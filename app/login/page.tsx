"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const HOME_BY_ROLE: Record<string, string> = {
  ADMIN: "/dashboard/admin",
  PARTNER: "/dashboard/partner",
  CLIENT: "/dashboard/client",
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Login failed.");
        return;
      }
      router.push(HOME_BY_ROLE[data.role] ?? "/dashboard/client");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-2xl border border-black/[.08] dark:border-white/[.12] p-6 flex flex-col gap-4"
      >
        <div>
          <h1 className="text-xl font-semibold">Sign in</h1>
          <p className="text-sm text-black/60 dark:text-white/60">Aegis Gateway</p>
        </div>

        {error && (
          <p className="text-sm rounded-lg bg-red-500/10 text-red-600 dark:text-red-400 px-3 py-2">
            {error}
          </p>
        )}

        <label className="flex flex-col gap-1 text-sm">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-black/[.12] dark:border-white/[.2] bg-transparent px-3 h-10"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Password
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-lg border border-black/[.12] dark:border-white/[.2] bg-transparent px-3 h-10"
          />
        </label>

        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-foreground text-background h-11 font-medium text-sm disabled:opacity-60"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>

        <p className="text-sm text-center text-black/60 dark:text-white/60">
          Need access?{" "}
          <Link href="/register" className="underline">
            Request an account
          </Link>
        </p>
      </form>
    </main>
  );
}
