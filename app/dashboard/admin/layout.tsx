import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, dashboardPathForRole } from "@/lib/auth/current-user";
import { LogoutButton } from "@/components/logout-button";

const NAV = [
  { href: "/dashboard/admin", label: "Overview" },
  { href: "/dashboard/admin/approvals", label: "Approvals" },
  { href: "/dashboard/admin/audit", label: "Audit log" },
];

/** ADMIN persona shell — central configuration console with section nav. */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect(dashboardPathForRole(user.role));

  return (
    <div className="min-h-screen">
      <header className="border-b border-black/[.08] dark:border-white/[.12]">
        <div className="mx-auto max-w-6xl px-6 h-14 flex items-center justify-between">
          <div className="flex items-baseline gap-3">
            <span className="font-semibold">Aegis Gateway</span>
            <span className="text-xs uppercase tracking-wide text-black/50 dark:text-white/50">
              Admin
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-black/60 dark:text-white/60">{user.email}</span>
            <LogoutButton />
          </div>
        </div>
        <nav className="mx-auto max-w-6xl px-6 flex gap-4 text-sm">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="py-2 border-b-2 border-transparent hover:border-black/30 dark:hover:border-white/30"
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-6">{children}</div>
    </div>
  );
}
