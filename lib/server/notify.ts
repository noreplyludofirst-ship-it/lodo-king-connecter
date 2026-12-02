import "server-only";
import type { Prisma } from "@prisma/client";
import { DUPLICATE_WINDOW_MS } from "@/lib/notification-categories";

type Tx = Prisma.TransactionClient;

/** Tells every active admin about something that needs their decision. Runs inside the caller's transaction. */
export async function notifyAdmins(tx: Tx, title: string, body: string, link: string) {
  const admins = await tx.user.findMany({ where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, status: "ACTIVE" }, select: { id: true } });
  for (const admin of admins) await notifyUser(tx, admin.id, "admin_review", title, body, link);
}

/**
 * Tells one user something. Runs inside the caller's transaction.
 * An identical notification to the same person within the duplicate window is not sent again.
 */
export async function notifyUser(tx: Tx, userId: string, type: string, title: string, body: string | null, link: string) {
  const since = new Date(Date.now() - DUPLICATE_WINDOW_MS);
  const existing = await tx.notification.findFirst({ where: { userId, type, title, link, createdAt: { gte: since } }, select: { id: true } });
  if (existing) return;
  await tx.notification.create({ data: { userId, type, title, body, link } });
}
