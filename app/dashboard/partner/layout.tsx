import { redirect } from "next/navigation";
import { getCurrentUser, dashboardPathForRole } from "@/lib/auth/current-user";
import { LogoutButton } from "@/components/logout-button";

/** PARTNER persona shell — wide, data-dense, professional chrome. */
export default async function PartnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "PARTNER") redirect(dashboardPathForRole(user.role));

  return (
    <div className="min-h-screen">
      <header className="border-b border-black/[.08] dark:border-white/[.12] bg-black/[.02] dark:bg-white/[.03]">
        <div className="mx-auto max-w-6xl px-6 h-14 flex items-center justify-between">
          <div className="flex items-baseline gap-3">
            <span className="font-semibold">Aegis Gateway</span>
            <span className="text-xs uppercase tracking-wide text-black/50 dark:text-white/50">
              Partner console
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-black/60 dark:text-white/60">{user.email}</span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-6">{children}</div>
    </div>
  );
}
