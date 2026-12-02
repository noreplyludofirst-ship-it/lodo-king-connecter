/**
 * Player statistics and leaderboard rules (Milestone 7). Pure: computed from match records, never stored separately,
 * so an admin's later decision changes the numbers automatically and nothing is counted twice.
 */
import type { MatchStatus } from "./matches";

export type FinalOutcome = "PLAYER1_WIN" | "PLAYER2_WIN" | "DRAW" | "VOID";
export type StatMatch = {
  status: MatchStatus;
  players: { userId: string; slot: number }[];
  finalOutcome: FinalOutcome | null;
  finalizedAt: Date | null;
  hasDispute: boolean;
};

/** Matches that are still going or still being decided. They never count as wins or losses. */
export const PENDING_STATUSES: readonly MatchStatus[] = [
  "CREATED", "WAITING_FOR_PLAYERS", "READY", "STARTING", "IN_PROGRESS", "AWAITING_RESULT", "AWAITING_VERIFICATION", "VERIFIED", "DISPUTED", "UNDER_ADMIN_REVIEW",
];

/** A match counts as a played, official result only when it is COMPLETED with a final outcome other than void. */
export const isOfficial = (match: StatMatch) => match.status === "COMPLETED" && match.finalOutcome !== null && match.finalOutcome !== "VOID";

export type PlayerStats = {
  totalMatches: number; // every match the player has been in
  matchesPlayed: number; // official, finalized matches
  wins: number; losses: number; draws: number;
  winRate: number; // percentage of official matches, one decimal place
  pending: number; disputed: number;
};

const winnerSlotOf = (outcome: FinalOutcome) => (outcome === "PLAYER1_WIN" ? 1 : outcome === "PLAYER2_WIN" ? 2 : null);

/** One player's numbers. Each match is counted once for that player, whatever the number of rows or disputes. */
export function statsFor(userId: string, matches: StatMatch[]): PlayerStats {
  const mine = matches.filter((match) => match.players.some((player) => player.userId === userId));
  const mySlot = (match: StatMatch) => match.players.find((player) => player.userId === userId)?.slot;
  let wins = 0, losses = 0, draws = 0, pending = 0, disputed = 0, played = 0;
  for (const match of mine) {
    if (match.hasDispute) disputed++;
    if (PENDING_STATUSES.includes(match.status)) pending++;
    if (!isOfficial(match)) continue;
    played++;
    if (match.finalOutcome === "DRAW") { draws++; continue; }
    const winner = winnerSlotOf(match.finalOutcome as FinalOutcome);
    if (winner !== null && winner === mySlot(match)) wins++; else losses++;
  }
  const winRate = played === 0 ? 0 : Math.round((wins / played) * 1000) / 10;
  return { totalMatches: mine.length, matchesPlayed: played, wins, losses, draws, winRate, pending, disputed };
}

export type LeaderboardRow = PlayerStats & { userId: string };

/**
 * Ranking: most wins, then win rate, then matches played. Only players with at least one official match appear, so there are no placeholder rows.
 * `since` limits the ranking period to matches finalized on or after that date (null = all time).
 */
export function rankPlayers(matches: StatMatch[], since: Date | null): LeaderboardRow[] {
  const inPeriod = matches.filter((match) => isOfficial(match) && (!since || (match.finalizedAt !== null && match.finalizedAt >= since)));
  const userIds = [...new Set(inPeriod.flatMap((match) => match.players.map((player) => player.userId)))];
  return userIds
    .map((userId) => ({ userId, ...statsFor(userId, inPeriod) }))
    .filter((row) => row.matchesPlayed > 0)
    .sort((a, b) => b.wins - a.wins || b.winRate - a.winRate || b.matchesPlayed - a.matchesPlayed || a.userId.localeCompare(b.userId));
}

/** How an outcome reads to one viewer: "You won", "Opponent won", "Draw", "Void", or "Pending". */
export function outcomeLabel(outcome: string | null | undefined, viewerSlot: number | null): string {
  if (!outcome) return "Pending";
  if (outcome === "DRAW") return "Draw";
  if (outcome === "VOID") return "Void";
  const winner = outcome === "PLAYER1_WIN" ? 1 : 2;
  if (viewerSlot === null) return `Player ${winner} won`;
  return winner === viewerSlot ? "You won" : "Opponent won";
}
