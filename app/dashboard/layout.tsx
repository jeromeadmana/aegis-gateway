import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { LogoutButton } from "@/components/logout-button";

/**
 * Dashboard auth gate (defense layer 2). Requires a session; users who are not
 * yet ACTIVE see a pending-approval screen instead of any persona workspace.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (user.status !== "ACTIVE") {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md text-center rounded-2xl border border-black/[.08] dark:border-white/[.12] p-8">
          <h1 className="text-xl font-semibold">Awaiting approval</h1>
          <p className="mt-2 text-sm text-black/60 dark:text-white/60">
            Your <span className="font-medium">{user.role}</span> account
            (<span className="font-mono">{user.email}</span>) is pending administrator
            approval. You&apos;ll gain access once it&apos;s activated.
          </p>
          <div className="mt-6">
            <LogoutButton />
          </div>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
