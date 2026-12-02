import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import type { CurrentUser } from "./auth";
import { can } from "@/lib/auth/roles";
import { canManageAccount, nextAccountStatus, reasonError, suspiciousSignals, type AccountAction, type PlayerActivity } from "@/lib/admin-rules";
import { loadStatMatches, listHistory } from "./stats";
import { statsFor } from "@/lib/stats";
import { notifyUser } from "./notify";
import { isUuid } from "@/lib/validation";
import type { AccountStatus } from "@/lib/auth/roles";

export const PLAYER_PAGE_SIZE = 20;
export const PLAYER_SORTS = ["joined", "name", "last_login", "matches"] as const;
export type PlayerSort = (typeof PLAYER_SORTS)[number];
export const PLAYER_STATUS_FILTERS = ["all", "ACTIVE", "RESTRICTED", "SUSPENDED"] as const;

/** Players only: admin accounts are managed elsewhere. */
export async function listPlayers(options: { query: string; status: string; sort: PlayerSort; direction: "asc" | "desc"; page: number }) {
  const q = options.query.trim().slice(0, 60);
  const clauses: Prisma.UserWhereInput[] = [{ role: "PLAYER" }];
  if (options.status !== "all") clauses.push({ status: options.status as AccountStatus });
  if (q) clauses.push({ OR: [
    { email: { contains: q.toLowerCase() } },
    { profile: { username: { contains: q.toLowerCase() } } },
    { profile: { displayName: { contains: q, mode: "insensitive" } } },
    { profile: { playerCode: { equals: q.toUpperCase() } } },
  ] });
  const where: Prisma.UserWhereInput = { AND: clauses };
  const dir = options.direction;
  const orderBy: Prisma.UserOrderByWithRelationInput[] =
    options.sort === "name" ? [{ profile: { username: dir } }] :
    options.sort === "last_login" ? [{ lastLoginAt: { sort: dir, nulls: "last" } }] :
    options.sort === "matches" ? [{ matchSlots: { _count: dir } }, { createdAt: "desc" }] :
    [{ createdAt: dir }];
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where, orderBy, skip: (options.page - 1) * PLAYER_PAGE_SIZE, take: PLAYER_PAGE_SIZE,
      select: { id: true, email: true, status: true, statusReason: true, createdAt: true, lastLoginAt: true, profile: { select: { username: true, displayName: true, playerCode: true, gameName: true, avatarUrl: true } } },
    }),
  ]);
  // Statistics for just these players, from the match records.
  const ids = rows.map((row) => row.id);
  const matches = ids.length ? await loadStatMatches({ players: { some: { userId: { in: ids } } } }) : [];
  return { total, pageSize: PLAYER_PAGE_SIZE, rows: rows.map((row) => ({ ...row, stats: statsFor(row.id, matches) })) };
}

export async function getPlayerForAdmin(playerId: string, historyPage: number) {
  if (!isUuid(playerId)) return null;
  const user = await prisma.user.findUnique({
    where: { id: playerId },
    select: {
      id: true, email: true, role: true, status: true, statusReason: true, statusChangedAt: true, createdAt: true, lastLoginAt: true,
      profile: { select: { username: true, displayName: true, playerCode: true, gameName: true, avatarUrl: true } },
    },
  });
  if (!user || !user.profile) return null;
  const [matches, history, activity, actions] = await Promise.all([
    loadStatMatches({ players: { some: { userId: playerId } } }),
    listHistory(playerId, { filter: "all", query: "", page: historyPage }),
    playerActivity(playerId),
    prisma.adminAction.findMany({
      where: { targetType: "user", targetId: playerId }, orderBy: { createdAt: "desc" }, take: 20,
      select: { id: true, action: true, reason: true, createdAt: true, admin: { select: { profile: { select: { displayName: true } } } } },
    }),
  ]);
  return { user, stats: statsFor(playerId, matches), history, signals: suspiciousSignals(activity), activity, actions };
}

/** Counts that show how this player's matches and reports have gone. Used to prompt a review, not to decide anything. */
export async function playerActivity(userId: string): Promise<PlayerActivity> {
  const [flaggedResults, voidedResults, reportsRaised, reportsReceived, cancelledMatches] = await Promise.all([
    prisma.matchResult.count({ where: { submittedById: userId, verificationStatus: { in: ["NEEDS_REVIEW", "FAILED"] } } }),
    prisma.matchResult.count({ where: { submittedById: userId, finalOutcome: "VOID" } }),
    prisma.matchDispute.count({ where: { raisedById: userId } }),
    prisma.matchDispute.count({ where: { match: { result: { submittedById: userId } }, raisedById: { not: userId } } }),
    prisma.match.count({ where: { createdById: userId, status: "CANCELLED" } }),
  ]);
  return { flaggedResults, voidedResults, reportsRaised, reportsReceived, cancelledMatches };
}

export type AccountOutcome = { ok: true } | { ok: false; error: string };

/** Suspend, restrict or reactivate a player. Locks the account, re-checks every rule, records the action, and tells the player. */
export async function changeAccount(actor: CurrentUser, targetId: string, action: AccountAction, reason: string): Promise<AccountOutcome> {
  if (!can(actor, "admin.players.manage")) return { ok: false, error: "You are not allowed to manage player accounts" };
  if (!isUuid(targetId)) return { ok: false, error: "Player not found" };
  if (action !== "REACTIVATE") {
    const error = reasonError(reason);
    if (error) return { ok: false, error };
  }
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT id FROM users WHERE id = ${targetId}::uuid FOR UPDATE`;
    const target = await tx.user.findUnique({ where: { id: targetId }, select: { id: true, role: true, status: true, sessionVersion: true, profile: { select: { displayName: true } } } });
    if (!target) return { ok: false, error: "Player not found" } as AccountOutcome;
    const blocked = canManageAccount(actor, { id: target.id, role: target.role });
    if (blocked) return { ok: false, error: blocked } as AccountOutcome;
    const change = nextAccountStatus(target.status, action);
    if ("error" in change) return { ok: false, error: change.error } as AccountOutcome;
    const now = new Date();
    const note = action === "REACTIVATE" ? null : reason.trim();
    await tx.user.update({
      where: { id: target.id },
      data: {
        status: change.status, statusReason: note, statusChangedAt: now, statusChangedById: actor.id,
        // Suspension signs the player out everywhere, because the session check compares this version.
        sessionVersion: action === "SUSPEND" ? target.sessionVersion + 1 : target.sessionVersion,
      },
    });
    await tx.adminAction.create({ data: { adminId: actor.id, action: `account_${action.toLowerCase()}`, targetType: "user", targetId: target.id, reason: note, details: { from: target.status, to: change.status } } });
    const title = action === "SUSPEND" ? "Your account has been suspended" : action === "RESTRICT" ? "Your account has been restricted" : "Your account has been reactivated";
    await notifyUser(tx, target.id, "account_status", title, note ?? "You can use the platform again.", "/profile");
    return { ok: true } as AccountOutcome;
  });
}
