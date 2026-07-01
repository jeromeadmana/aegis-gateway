import { redirect } from "next/navigation";
import { getCurrentUser, dashboardPathForRole } from "@/lib/auth/current-user";
import { LogoutButton } from "@/components/logout-button";

/** CLIENT persona shell — clean, minimal, single-column self-service chrome. */
export default async function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "CLIENT") redirect(dashboardPathForRole(user.role));

  return (
    <div className="min-h-screen">
      <header className="border-b border-black/[.08] dark:border-white/[.12]">
        <div className="mx-auto max-w-3xl px-6 h-16 flex items-center justify-between">
          <div>
            <p className="font-semibold">Aegis Gateway</p>
            <p className="text-xs text-black/50 dark:text-white/50">Client workspace</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-black/60 dark:text-white/60">{user.email}</span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-6 py-8">{children}</div>
    </div>
  );
}
