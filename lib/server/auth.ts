import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import { getSession } from "./session";
import { can, isAdminRole, type AccountStatus, type Permission, type Role } from "@/lib/auth/roles";

/** What the app knows about the signed-in user. Safe to pass to the browser: no password hash, no session data. */
export type CurrentUser = {
  id: string; email: string; role: Role; status: AccountStatus;
  username: string; displayName: string; gameName: string | null; playerCode: string; avatarUrl: string | null;
};

/**
 * The signed-in user, or null. Loaded once per request.
 * The cookie only says who the user claims to be; role, status and whether the session is still valid
 * (sessionVersion) come from the database on every request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSession();
  if (!session.userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, role: true, status: true, sessionVersion: true, profile: { select: { username: true, displayName: true, gameName: true, playerCode: true, avatarUrl: true } } },
  });
  if (!user || !user.profile || user.sessionVersion !== session.sessionVersion) return null;
  return { id: user.id, email: user.email, role: user.role, status: user.status, ...user.profile };
});

/** For pages that need a signed-in, non-suspended user. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.status === "SUSPENDED") redirect("/suspended");
  return user;
}

/** For the admin area: active admins only. Everyone else is sent to their own dashboard. */
export async function requireAdmin() {
  const user = await requireUser();
  if (!isAdminRole(user.role) || user.status !== "ACTIVE") redirect("/dashboard");
  return user;
}

/** For Server Actions and Route Handlers: returns null instead of redirecting, so a forged request fails closed. */
export async function authorize(permission: Permission) {
  const user = await getCurrentUser();
  return user && can(user, permission) ? user : null;
}
