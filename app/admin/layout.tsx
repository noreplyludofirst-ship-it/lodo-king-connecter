import { Suspense } from "react";
import { requireAdmin } from "@/lib/server/auth";
import { AppShell, ShellSkeleton } from "@/components/shell/app-shell";
import { logout } from "../(auth)/actions";

/** Everything under /admin requires an active admin or super admin. Each admin page and action checks again. */
async function AdminShell({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  return (
    <AppShell area="admin" user={{ displayName: user.displayName, username: user.username, role: user.role, avatarUrl: user.avatarUrl }} logoutAction={logout}>
      {children}
    </AppShell>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<ShellSkeleton />}><AdminShell>{children}</AdminShell></Suspense>;
}
