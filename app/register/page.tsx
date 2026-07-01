"use client";

import { useState } from "react";
import Link from "next/link";

export default function RegisterPage() {
  const [form, setForm] = useState({
    email: "",
    password: "",
    displayName: "",
    role: "CLIENT",
  });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Registration failed.");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-2xl border border-black/[.08] dark:border-white/[.12] p-6 text-center">
          <h1 className="text-xl font-semibold">Request received</h1>
          <p className="mt-2 text-sm text-black/60 dark:text-white/60">
            Your account is pending administrator approval. You&apos;ll be able to sign in
            once it&apos;s activated.
          </p>
          <Link href="/login" className="mt-4 inline-block underline text-sm">
            Back to sign in
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-2xl border border-black/[.08] dark:border-white/[.12] p-6 flex flex-col gap-4"
      >
        <div>
          <h1 className="text-xl font-semibold">Request access</h1>
          <p className="text-sm text-black/60 dark:text-white/60">Aegis Gateway</p>
        </div>

        {error && (
          <p className="text-sm rounded-lg bg-red-500/10 text-red-600 dark:text-red-400 px-3 py-2">
            {error}
          </p>
        )}

        <label className="flex flex-col gap-1 text-sm">
          Display name
          <input
            type="text"
            value={form.displayName}
            onChange={(e) => update("displayName", e.target.value)}
            className="rounded-lg border border-black/[.12] dark:border-white/[.2] bg-transparent px-3 h-10"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Email
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
            className="rounded-lg border border-black/[.12] dark:border-white/[.2] bg-transparent px-3 h-10"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Password
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={(e) => update("password", e.target.value)}
            className="rounded-lg border border-black/[.12] dark:border-white/[.2] bg-transparent px-3 h-10"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Account type
          <select
            value={form.role}
            onChange={(e) => update("role", e.target.value)}
            className="rounded-lg border border-black/[.12] dark:border-white/[.2] bg-transparent px-3 h-10"
          >
            <option value="CLIENT">Client</option>
            <option value="PARTNER">Partner</option>
          </select>
        </label>

        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-foreground text-background h-11 font-medium text-sm disabled:opacity-60"
        >
          {busy ? "Submitting…" : "Request access"}
        </button>

        <p className="text-sm text-center text-black/60 dark:text-white/60">
          Already have an account?{" "}
          <Link href="/login" className="underline">
            Sign in
          </Link>
        </p>
      </form>
    </main>
  );
}
