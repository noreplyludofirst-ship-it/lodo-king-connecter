import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { PENDING_STATUSES, isOfficial, rankPlayers, statsFor, type FinalOutcome, type StatMatch } from "@/lib/stats";
import type { MatchStatus } from "@/lib/matches";

const PAGE_SIZE = 20;
export const HISTORY_FILTERS = ["all", "pending", "finalized", "disputed", "cancelled"] as const;
export type HistoryFilter = (typeof HISTORY_FILTERS)[number];

const playerSelect = { slot: true, userId: true, gameName: true, user: { select: { profile: { select: { displayName: true, username: true, avatarUrl: true, playerCode: true } } } } } as const;

/** Every match a player has been in, read from the database (used for statistics). */
export async function loadStatMatches(where: Prisma.MatchWhereInput = {}): Promise<StatMatch[]> {
  const rows = await prisma.match.findMany({
    where,
    select: { status: true, players: { select: { slot: true, userId: true } }, result: { select: { finalOutcome: true, finalizedAt: true } }, disputes: { select: { id: true }, take: 1 } },
  });
  return rows.map((row) => ({
    status: row.status as MatchStatus,
    players: row.players,
    finalOutcome: (row.result?.finalOutcome ?? null) as FinalOutcome | null,
    finalizedAt: row.result?.finalizedAt ?? null,
    hasDispute: row.disputes.length > 0,
  }));
}

export async function getPlayerStats(userId: string) {
  const matches = await loadStatMatches({ players: { some: { userId } } });
  return statsFor(userId, matches);
}

export type LeaderboardPeriod = "all" | "30d";
export async function getLeaderboard(period: LeaderboardPeriod, take = 50) {
  const since = period === "30d" ? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) : null;
  const matches = await loadStatMatches({ status: "COMPLETED", result: { isNot: null } });
  const ranked = rankPlayers(matches, since).slice(0, take);
  const profiles = await prisma.playerProfile.findMany({
    where: { userId: { in: ranked.map((row) => row.userId) } },
    select: { userId: true, displayName: true, username: true, avatarUrl: true, playerCode: true },
  });
  const byId = new Map(profiles.map((profile) => [profile.userId, profile]));
  return ranked.map((row, index) => ({ rank: index + 1, ...row, profile: byId.get(row.userId) ?? null }));
}

/** One page of a player's match history, with search and a status filter. */
export async function listHistory(userId: string, options: { filter: HistoryFilter; query: string; page: number }) {
  const q = options.query.trim().slice(0, 40);
  const clauses: Prisma.MatchWhereInput[] = [{ players: { some: { userId } } }];
  if (options.filter === "pending") clauses.push({ status: { in: [...PENDING_STATUSES] } });
  if (options.filter === "finalized") clauses.push({ status: "COMPLETED" });
  if (options.filter === "cancelled") clauses.push({ status: "CANCELLED" });
  if (options.filter === "disputed") clauses.push({ disputes: { some: {} } });
  if (q) clauses.push({ OR: [{ code: { contains: q.toUpperCase() } }, { players: { some: { userId: { not: userId }, user: { profile: { username: { contains: q.toLowerCase() } } } } } }] });
  const where: Prisma.MatchWhereInput = { AND: clauses };
  const [total, rows] = await Promise.all([
    prisma.match.count({ where }),
    prisma.match.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (options.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        code: true, status: true, createdAt: true, entryFee: true, currency: true,
        players: { orderBy: { slot: "asc" }, select: playerSelect },
        result: { select: { declaredOutcome: true, finalOutcome: true, submittedAt: true, verificationStatus: true } },
        disputes: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true } },
      },
    }),
  ]);
  return { total, pageSize: PAGE_SIZE, rows };
}

/** One match as one of its two players may see it. Returns null for anyone else. */
export async function getHistoryDetail(userId: string, code: string) {
  const match = await prisma.match.findUnique({
    where: { code },
    select: {
      code: true, status: true, createdAt: true, startedAt: true, completedAt: true, cancelReason: true, entryFee: true, currency: true, rules: true,
      players: { orderBy: { slot: "asc" }, select: playerSelect },
      result: {
        select: {
          declaredOutcome: true, submittedAt: true, verificationStatus: true, verificationDetails: true, finalOutcome: true, finalizedAt: true,
          evidence: { where: { disputeId: null }, select: { id: true, kind: true }, orderBy: { createdAt: "asc" } },
        },
      },
      disputes: {
        orderBy: { createdAt: "desc" },
        select: { id: true, status: true, reason: true, explanation: true, resolution: true, createdAt: true, resolvedAt: true, evidence: { select: { id: true, kind: true } } },
      },
      auditLogs: { orderBy: { id: "asc" }, select: { id: true, action: true, toStatus: true, createdAt: true } },
    },
  });
  if (!match || !match.players.some((player) => player.userId === userId)) return null;
  return match;
}

export { isOfficial, PAGE_SIZE };
