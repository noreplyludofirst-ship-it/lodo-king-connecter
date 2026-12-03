import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import type { MatchSummary } from "@/components/ui/cards";

const playerSelect = { slot: true, gameName: true, user: { select: { profile: { select: { username: true, displayName: true, avatarUrl: true } } } } } satisfies Prisma.MatchPlayerSelect;
const matchSelect = { id: true, code: true, status: true, createdAt: true, entryFee: true, currency: true, players: { select: playerSelect, orderBy: { slot: "asc" } } } satisfies Prisma.MatchSelect;
type MatchRow = Prisma.MatchGetPayload<{ select: typeof matchSelect }>;

function toSummary(match: MatchRow): MatchSummary {
  const players: MatchSummary["players"] = [null, null];
  for (const player of match.players) {
    const profile = player.user.profile;
    if (profile && (player.slot === 1 || player.slot === 2)) players[player.slot - 1] = { displayName: profile.displayName, username: profile.username, gameName: player.gameName, avatarUrl: profile.avatarUrl };
  }
  const fee = Number(match.entryFee);
  return { code: match.code, status: match.status, createdAt: match.createdAt, entryFee: fee > 0 ? `${match.currency} ${fee.toFixed(2)}` : null, players };
}

const FINAL = ["COMPLETED", "CANCELLED"] as const;

/** A player's own matches only: the filter on userId is applied here, never taken from the browser. */
export async function listMatchesForPlayer(userId: string, scope: "active" | "finished", take = 20) {
  const rows = await prisma.match.findMany({
    where: { players: { some: { userId } }, status: scope === "active" ? { notIn: [...FINAL] } : { in: [...FINAL] } },
    select: matchSelect, orderBy: { createdAt: "desc" }, take,
  });
  return rows.map(toSummary);
}

/** Matches waiting for a second player that this viewer is not already in. Newest first. */
export async function listOpenMatches(viewerId: string, take = 20) {
  return prisma.match.findMany({
    where: { status: "WAITING_FOR_PLAYERS", players: { none: { userId: viewerId } } },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      code: true, createdAt: true, entryFee: true, currency: true,
      players: { orderBy: { slot: "asc" }, select: { slot: true, gameName: true, user: { select: { profile: { select: { displayName: true, username: true, avatarUrl: true } } } } } },
    },
  });
}
