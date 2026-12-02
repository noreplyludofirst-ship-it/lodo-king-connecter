import { Suspense } from "react";
import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { AppShell, ShellSkeleton } from "@/components/shell/app-shell";
import { LiveRefresh } from "@/components/shell/live-refresh";
import { logout } from "../(auth)/actions";
import { markAllNotificationsRead } from "./notifications/actions";

/** Everything under this layout requires a signed-in, non-suspended account. */
async function PlayerShell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [unreadCount, latest] = await Promise.all([
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, title: true, body: true, link: true, readAt: true, createdAt: true } }),
  ]);
  const notifications = latest.map((item) => ({ ...item, readAt: item.readAt?.toISOString() ?? null, createdAt: item.createdAt.toISOString() }));
  return (
    <>
    <LiveRefresh url="/api/notifications/stream" />
    <AppShell area="player" user={{ displayName: user.displayName, username: user.username, role: user.role, avatarUrl: user.avatarUrl }} unreadCount={unreadCount} notifications={notifications} markAllRead={markAllNotificationsRead} logoutAction={logout}>
      {children}
    </AppShell>
    </>
  );
}

export default function PlayerLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<ShellSkeleton />}><PlayerShell>{children}</PlayerShell></Suspense>;
}
