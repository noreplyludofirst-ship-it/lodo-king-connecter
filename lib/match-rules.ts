/* Rules for joining, leaving and cancelling a match (Milestone 3). Pure module: used by the server and by tests. */
import { PLAYER_CANCELLABLE, type MatchStatus } from "./matches.ts";

export type MatchSeat = { slot: number; userId: string; isReady?: boolean };
export type MatchLike = { status: MatchStatus; createdById: string; players: MatchSeat[]; roomCode?: string | null };

export const isParticipant = (match: Pick<MatchLike, "players">, userId: string) => match.players.some((player) => player.userId === userId);
export const isFull = (match: Pick<MatchLike, "players">) => match.players.length >= 2;
/** A match can be joined only while it is waiting for its second player. */
export const isJoinable = (match: MatchLike) => match.status === "WAITING_FOR_PLAYERS" && !isFull(match);

/** Why `userId` cannot join this match right now (null = they can). The wording is shown to the player. */
export function joinBlocker(match: MatchLike, userId: string): string | null {
  if (isParticipant(match, userId)) return "You are already in this match";
  if (match.status === "CANCELLED") return "This match was cancelled";
  if (match.status === "COMPLETED") return "This match has already finished";
  if (isFull(match)) return "This match is full: both player slots are taken";
  if (match.status !== "WAITING_FOR_PLAYERS") return "This match is not open for joining";
  return null;
}

/** Why the player's account cannot take part in matches at all (null = it can). */
export function accountBlocker(account: { status: string; gameName: string | null }, externalGame: string): string | null {
  if (account.status === "SUSPENDED") return "Your account is suspended";
  if (account.status === "RESTRICTED") return "Your account is restricted, so you cannot create or join matches";
  if (!account.gameName) return `Add your ${externalGame} name on your profile before you create or join a match`;
  return null;
}

/** The host may cancel until play begins; whether that is still allowed once an opponent has joined is a setting. */
export function cancelBlocker(match: MatchLike, userId: string, cancelAfterJoinAllowed: boolean): string | null {
  if (match.createdById !== userId) return "Only the player who created the match can cancel it";
  if (match.status === "CANCELLED") return "This match is already cancelled";
  if (!PLAYER_CANCELLABLE.includes(match.status)) return "This match has already started and can no longer be cancelled";
  if (match.status === "READY" && !cancelAfterJoinAllowed) return "This match can no longer be cancelled because your opponent has joined";
  return null;
}

/** The second player may leave until play begins; the match then waits for a new opponent. */
export function leaveBlocker(match: MatchLike, userId: string): string | null {
  if (!isParticipant(match, userId)) return "You are not in this match";
  if (match.createdById === userId) return "You created this match. Cancel it instead of leaving.";
  if (match.status !== "READY" && match.status !== "WAITING_FOR_PLAYERS") return "This match has already started, so you can no longer leave";
  return null;
}

export const activeMatchLimitMessage = (limit: number) =>
  limit === 1 ? "You already have an unfinished match. Finish or cancel it before starting another." : `You already have ${limit} unfinished matches, which is the limit.`;

/** Why a price pool amount is not allowed (null = it is allowed). Amounts are whole numbers from `min` to `max`, in steps of `step`. */
export function poolError(amount: number, rules: { min: number; max: number; step: number; extra?: number[] }): string | null {
  if (!Number.isFinite(amount) || !Number.isInteger(amount)) return "Enter a whole amount";
  // Specific amounts that are allowed even though they are below the minimum or off the step (for example 10).
  if (rules.extra?.includes(amount)) return null;
  if (amount < rules.min) return `The minimum price pool is ${rules.min}`;
  if (amount > rules.max) return `The maximum price pool is ${rules.max}`;
  if (amount % rules.step !== 0) return `Price pool must be in steps of ${rules.step}`;
  return null;
}

/* ---------- Readiness and countdown (Milestone 4) ---------- */

/** Whether the lobby still accepts readiness changes: both slots must be filled and play must not have begun. */
const LOBBY_OPEN: MatchStatus[] = ["READY", "STARTING"];

/** Why `userId` cannot change their readiness right now (null = they can). */
export function readinessBlocker(match: MatchLike, userId: string): string | null {
  if (!isParticipant(match, userId)) return "Only the two players in this match can mark themselves ready";
  if (match.status === "CANCELLED") return "This match was cancelled";
  if (match.status === "COMPLETED") return "This match has already finished";
  if (!LOBBY_OPEN.includes(match.status)) return match.status === "WAITING_FOR_PLAYERS" ? "Wait for your opponent to join before getting ready" : "The match has already started";
  if (!isFull(match)) return "Wait for your opponent to join before getting ready";
  if (!match.roomCode) return "The host must enter the game room code first";
  return null;
}

/** Both player slots are filled and both players are ready. */
export const bothReady = (match: Pick<MatchLike, "players">) => isFull(match) && match.players.length === 2 && match.players.every((player) => player.isReady === true);

/** Why the match cannot be started by `userId` at `now` (null = it can). Used by the server before the countdown ends. */
export function startBlocker(match: MatchLike & { countdownEndsAt: Date | null }, userId: string, now: Date): string | null {
  if (!isParticipant(match, userId)) return "Only the two players in this match can start it";
  if (match.status === "IN_PROGRESS") return null; // already started: idempotent
  if (match.status !== "STARTING") return "The match is not counting down";
  if (!bothReady(match)) return "Both players must be ready before the match can start";
  if (!match.countdownEndsAt || now.getTime() < match.countdownEndsAt.getTime()) return "The countdown has not finished yet";
  return null;
}

/* ---------- Result submission (Milestone 5) ---------- */

export const RESULT_CHOICES = ["PLAYER1_WIN", "PLAYER2_WIN", "DRAW"] as const;
export type ResultChoice = (typeof RESULT_CHOICES)[number];

/** Turns the winner the player picked into the stored outcome and winner. */
export function outcomeFor(choice: ResultChoice, players: MatchSeat[]): { outcome: ResultChoice; winnerId: string | null } {
  const p1 = players.find((player) => player.slot === 1)?.userId ?? null;
  const p2 = players.find((player) => player.slot === 2)?.userId ?? null;
  if (choice === "PLAYER1_WIN") return { outcome: choice, winnerId: p1 };
  if (choice === "PLAYER2_WIN") return { outcome: choice, winnerId: p2 };
  return { outcome: "DRAW", winnerId: null };
}

/** The last moment a result may be submitted: start + match length + result window (both from the match's own rules). */
export function resultDeadlineFor(startedAt: Date, matchDurationMinutes: number, resultDeadlineMinutes: number): Date {
  return new Date(startedAt.getTime() + (matchDurationMinutes + resultDeadlineMinutes) * 60000);
}

/** Why `userId` cannot submit a result for this match right now (null = they can). */
export function resultBlocker(match: MatchLike & { startedAt: Date | null; resultDeadlineAt: Date | null }, userId: string, now: Date, deadline: Date | null): string | null {
  if (!isParticipant(match, userId)) return "Only the two players in this match can submit the result";
  if (match.status === "AWAITING_VERIFICATION" || match.status === "AWAITING_RESULT") return "A result has already been submitted for this match";
  if (match.status !== "IN_PROGRESS") return "A result can only be submitted while the match is in progress";
  if (!match.startedAt || !deadline) return "This match has no start time, so a result cannot be submitted";
  if (now.getTime() > deadline.getTime()) return "The deadline for submitting this result has passed";
  return null;
}

/* ---------- Disputes and review (Milestone 6) ---------- */

/** The opponent may report a result until this moment: submission + the configured report window. */
export const resultWindowEnd = (submittedAt: Date, disputeDeadlineMinutes: number) => new Date(submittedAt.getTime() + disputeDeadlineMinutes * 60000);

export const DISPUTE_REASONS = ["WRONG_WINNER", "INCORRECT_SCREENSHOT", "FAKE_EVIDENCE", "INCOMPLETE_MATCH", "IDENTITY_MISMATCH", "OTHER"] as const;
export const OPEN_DISPUTE_STATUSES = ["SUBMITTED", "UNDER_REVIEW", "EVIDENCE_REQUESTED"] as const;

/** Why `userId` cannot report the result of this match right now (null = they can). Only the opponent of the submitter may report. */
export function disputeBlocker(
  match: MatchLike,
  result: { submittedById: string; submittedAt: Date } | null,
  userId: string, now: Date, windowMinutes: number, hasOpenDispute: boolean,
): string | null {
  if (!isParticipant(match, userId)) return "Only the two players in this match can report the result";
  if (!result) return "There is no submitted result to report yet";
  if (result.submittedById === userId) return "You submitted this result, so your opponent is the one who can report it";
  if (hasOpenDispute) return "A report is already open for this match";
  if (match.status !== "UNDER_ADMIN_REVIEW") return "This result can no longer be reported";
  if (now.getTime() > resultWindowEnd(result.submittedAt, windowMinutes).getTime()) return "The time to report this result has passed";
  return null;
}

/* ---------- Admin cancellation (Milestone 9) ---------- */

/** Statuses from which an admin may cancel a match. Finished matches cannot be cancelled. */
export const ADMIN_CANCELLABLE: readonly MatchStatus[] = ["WAITING_FOR_PLAYERS", "READY", "STARTING", "IN_PROGRESS", "AWAITING_RESULT", "UNDER_ADMIN_REVIEW"];

export const adminCancelBlocker = (status: MatchStatus): string | null =>
  ADMIN_CANCELLABLE.includes(status) ? null : status === "COMPLETED" ? "A completed match cannot be cancelled" : status === "CANCELLED" ? "This match is already cancelled" : "This match cannot be cancelled at this stage";

/* ---------- Game room code (3-minute window) ---------- */

/** The host has this long, after the guest joins, to create the game room and enter its code. */
export const ROOM_CODE_WINDOW_MS = 3 * 60 * 1000;

/** A room code is 4 to 20 letters or digits, with optional dashes. Returned in upper case. */
export function normalizeRoomCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{2,18}[A-Z0-9]$/.test(code) ? code : null;
}

/** Why the room code cannot be entered right now (null = it can). Only the host, once, before the window closes. */
export function roomCodeBlocker(match: MatchLike & { roomCodeSetAt?: Date | null; roomDeadlineAt?: Date | null; roomCodeOwnerId?: string | null }, userId: string, now: Date): string | null {
  if (!match.roomCodeOwnerId || match.roomCodeOwnerId !== userId) return "Only the player chosen for this match can enter the game room code";
  if (match.status !== "READY") return "The game room code can only be entered before the match starts";
  if (match.roomCode) return "The game room code has already been entered";
  if (!match.roomDeadlineAt) return "Waiting for the second player to join before the room code can be entered";
  if (now.getTime() > match.roomDeadlineAt.getTime()) return "The 3 minutes for entering the room code have passed";
  return null;
}

/** True when the host has run out of time to enter the room code, so the match must be cancelled. */
export const roomCodeExpired = (match: { status: MatchStatus; roomCode?: string | null; roomDeadlineAt?: Date | null }, now: Date) =>
  match.status === "READY" && !match.roomCode && !!match.roomDeadlineAt && now.getTime() > match.roomDeadlineAt.getTime();

/** The active-match limit is off when the setting is 0 (no limit). */
export const reachedActiveLimit = (count: number, limit: number) => limit > 0 && count >= limit;
