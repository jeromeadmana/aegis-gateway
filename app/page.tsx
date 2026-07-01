import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, dashboardPathForRole } from "@/lib/auth/current-user";

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect(dashboardPathForRole(user.role));

  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-8 p-8">
      <div className="text-center max-w-xl">
        <h1 className="text-3xl font-semibold tracking-tight">Aegis Gateway</h1>
        <p className="mt-3 text-sm text-black/60 dark:text-white/60">
          A secure, white-label multi-persona portal framework. Sign in to reach your
          client, partner, or admin workspace.
        </p>
      </div>
      <div className="flex gap-3">
        <Link
          href="/login"
          className="rounded-full bg-foreground text-background px-5 h-11 flex items-center font-medium text-sm"
        >
          Sign in
        </Link>
        <Link
          href="/register"
          className="rounded-full border border-black/[.12] dark:border-white/[.2] px-5 h-11 flex items-center font-medium text-sm"
        >
          Request access
        </Link>
      </div>
    </main>
  );
}
