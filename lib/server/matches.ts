import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type MatchStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { getSettings } from "./settings";
import type { CurrentUser } from "./auth";
import { can, isAdminRole } from "@/lib/auth/roles";
import { MATCH_CODE_PATTERN, newMatchCode, normalizeMatchCode } from "@/lib/ids";
import { accountBlocker, activeMatchLimitMessage, reachedActiveLimit, bothReady, cancelBlocker, joinBlocker, leaveBlocker, isParticipant, poolError, readinessBlocker, startBlocker, normalizeRoomCode, roomCodeBlocker, roomCodeExpired, ROOM_CODE_WINDOW_MS } from "@/lib/match-rules";
import { site } from "@/lib/site";
import { notifyUser } from "./notify";
import { refundDemoMatchPlayer, reserveDemoMatchStake, settleDemoMatch } from "./demo-wallet";

type Tx = Prisma.TransactionClient;
export type MatchResult = { ok: true; code: string } | { ok: false; error: string };
const fail = (error: string): MatchResult => ({ ok: false, error });
const FINAL: MatchStatus[] = ["COMPLETED", "CANCELLED"];

/** One player's match actions run one at a time, so two fast clicks cannot slip past the active-match limit. */
const lockPlayer = (tx: Tx, userId: string) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`player:${userId}`}))`;
/** Locks the match row until the transaction ends, so two people cannot take the last slot at the same moment. */
export async function lockMatch(tx: Tx, code: string) {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM matches WHERE code = ${code} FOR UPDATE`;
  if (rows.length === 0) return null;
  return tx.match.findUnique({ where: { id: rows[0].id }, select: { id: true, code: true, status: true, createdById: true, rules: true, entryFee: true, countdownEndsAt: true, roomCode: true, roomCodeSetAt: true, roomDeadlineAt: true, roomCodeOwnerId: true, players: { select: { slot: true, userId: true, isReady: true } } } });
}
const activeMatchCount = (tx: Tx, userId: string) => tx.matchPlayer.count({ where: { userId, match: { status: { notIn: FINAL } } } });
const audit = (tx: Tx, data: { matchId: string; actorId: string; action: string; fromStatus?: MatchStatus; toStatus?: MatchStatus; details?: Prisma.InputJsonValue }) => tx.matchAuditLog.create({ data });
const notify = (tx: Tx, userId: string, type: string, title: string, code: string, body?: string) => notifyUser(tx, userId, type, title, body ?? null, `/matches/${code}`);

/** Checks that apply before any match action: permission, account state, game name and maintenance mode. */
async function precheck(user: CurrentUser, permission: "match.create" | "match.join") {
  const settings = await getSettings();
  const blocked = accountBlocker(user, site.externalGame);
  if (blocked) return { settings, error: blocked };
  if (!can(user, permission)) return { settings, error: "You are not allowed to do this" };
  if (settings.maintenance_mode) return { settings, error: "The platform is under maintenance. Matches cannot be created or joined right now." };
  return { settings, error: null };
}

/** Creates a match with the signed-in player in slot 1, a new unique match ID and the chosen price pool. */
export async function createMatch(user: CurrentUser, rawPool: unknown): Promise<MatchResult> {
  const { settings, error } = await precheck(user, "match.create");
  if (error) return fail(error);
  const pool = Number(String(rawPool).trim());
  const poolProblem = poolError(pool, { min: settings.price_pool_min, max: settings.price_pool_max, step: settings.price_pool_step, extra: settings.price_pool_extra });
  if (poolProblem) return fail(poolProblem);
  // The rules and deadlines in force now are copied onto the match, so later setting changes never alter it.
  const rules = {
    rules: settings.match_rules, matchDurationMinutes: settings.match_duration_minutes, resultDeadlineMinutes: settings.result_deadline_minutes,
    disputeDeadlineMinutes: settings.dispute_deadline_minutes, readyCountdownSeconds: settings.ready_countdown_seconds,
  };
  // The chosen price pool is stored on the match. Charging and paying out stay off until real_money_enabled is turned on.
  const entryFee = pool;

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newMatchCode();
    try {
      return await prisma.$transaction(async (tx) => {
        await lockPlayer(tx, user.id);
        if (reachedActiveLimit(await activeMatchCount(tx, user.id), settings.max_active_matches_per_player)) return fail(activeMatchLimitMessage(settings.max_active_matches_per_player));
        const id = randomUUID();
        const walletProblem = await reserveDemoMatchStake(tx, user.id, id, entryFee);
        if (walletProblem) return fail(walletProblem);
        const match = await tx.match.create({ data: { id, code, createdById: user.id, rules, entryFee, currency: settings.currency }, select: { id: true } });
        await tx.matchPlayer.create({ data: { matchId: match.id, slot: 1, userId: user.id, gameName: user.gameName! } });
        await tx.match.update({ where: { id: match.id }, data: { status: "WAITING_FOR_PLAYERS" } });
        await audit(tx, { matchId: match.id, actorId: user.id, action: "match_created", toStatus: "CREATED" });
        await audit(tx, { matchId: match.id, actorId: user.id, action: "waiting_for_opponent", fromStatus: "CREATED", toStatus: "WAITING_FOR_PLAYERS" });
        await notify(tx, user.id, "match_created", "Match created", code, `Share match ID ${code} with your opponent.`);
        return { ok: true, code } as const;
      });
    } catch (caught) {
      // The match ID is random; if it already exists (about a one-in-a-trillion chance) pick another.
      if (caught instanceof Prisma.PrismaClientKnownRequestError && caught.code === "P2002" && JSON.stringify(caught.meta?.target ?? "").includes("code")) continue;
      throw caught;
    }
  }
  return fail("Could not create a match right now. Please try again.");
}

/** Puts the signed-in player into slot 2 of an open match. Every rule is checked here, under a lock. */
export async function joinMatch(user: CurrentUser, rawCode: string): Promise<MatchResult> {
  const code = normalizeMatchCode(rawCode);
  if (!MATCH_CODE_PATTERN.test(code)) return fail("Enter a valid 8-character match ID");
  const { settings, error } = await precheck(user, "match.join");
  if (error) return fail(error);
  try {
    return await prisma.$transaction(async (tx) => {
      const match = await lockMatch(tx, code);
      if (!match) return fail("No match was found with this ID. Check the ID and try again.");
      const blocked = joinBlocker(match, user.id);
      if (blocked) return isParticipant(match, user.id) ? ({ ok: true, code } as const) : fail(blocked);
      await lockPlayer(tx, user.id);
      if (reachedActiveLimit(await activeMatchCount(tx, user.id), settings.max_active_matches_per_player)) return fail(activeMatchLimitMessage(settings.max_active_matches_per_player));
      const walletProblem = await reserveDemoMatchStake(tx, user.id, match.id, Number(match.entryFee));
      if (walletProblem) return fail(walletProblem);
      await tx.matchPlayer.create({ data: { matchId: match.id, slot: 2, userId: user.id, gameName: user.gameName! } });
      // The room-code player is picked at random, so it is not always the same player.
      const ownerId = Math.random() < 0.5 ? match.createdById : user.id;
      await tx.match.update({ where: { id: match.id }, data: { status: "READY", readyAt: new Date(), roomCode: null, roomCodeSetAt: null, roomCodeOwnerId: ownerId, roomDeadlineAt: new Date(Date.now() + ROOM_CODE_WINDOW_MS) } });
      await audit(tx, { matchId: match.id, actorId: user.id, action: "player_joined", fromStatus: "WAITING_FOR_PLAYERS", toStatus: "READY", details: { slot: 2 } });
      await notify(tx, match.createdById, "match_joined", `${user.displayName} joined your match`, code, "Both players are in. Open the lobby to continue.");
      return { ok: true, code } as const;
    });
  } catch (caught) {
    // The database's own two-slot rules are the last line of defence if anything slips past the checks above.
    if (caught instanceof Prisma.PrismaClientKnownRequestError && caught.code === "P2002") return fail("This match is full: both player slots are taken");
    throw caught;
  }
}

/** The host cancels a match that has not started. */
export async function cancelMatch(user: CurrentUser, rawCode: string): Promise<MatchResult> {
  const code = normalizeMatchCode(rawCode);
  if (!MATCH_CODE_PATTERN.test(code)) return fail("Match not found");
  if (user.status === "SUSPENDED") return fail("Your account is suspended");
  const settings = await getSettings();
  return prisma.$transaction(async (tx) => {
    const match = await lockMatch(tx, code);
    if (!match || !isParticipant(match, user.id)) return fail("Match not found");
    const blocked = cancelBlocker(match, user.id, settings.cancel_after_join_allowed);
    if (blocked) return fail(blocked);
    await settleDemoMatch(tx, match.id, match.players, Number(match.entryFee), null, true);
    await tx.match.update({ where: { id: match.id }, data: { status: "CANCELLED", cancelledAt: new Date(), cancelledById: user.id, cancelReason: "Cancelled by the host before the match started" } });
    await audit(tx, { matchId: match.id, actorId: user.id, action: "match_cancelled", fromStatus: match.status, toStatus: "CANCELLED", details: { by: "host" } });
    for (const player of match.players) if (player.userId !== user.id) await notify(tx, player.userId, "match_cancelled", `${user.displayName} cancelled the match`, code);
    return { ok: true, code } as const;
  });
}

/** The second player leaves before play begins; the match goes back to waiting for an opponent. */
export async function leaveMatch(user: CurrentUser, rawCode: string): Promise<MatchResult> {
  const code = normalizeMatchCode(rawCode);
  if (!MATCH_CODE_PATTERN.test(code)) return fail("Match not found");
  if (user.status === "SUSPENDED") return fail("Your account is suspended");
  return prisma.$transaction(async (tx) => {
    const match = await lockMatch(tx, code);
    if (!match || !isParticipant(match, user.id)) return fail("Match not found");
    const blocked = leaveBlocker(match, user.id);
    if (blocked) return fail(blocked);
    await refundDemoMatchPlayer(tx, match.id, user.id);
    await tx.matchPlayer.deleteMany({ where: { matchId: match.id, userId: user.id } });
    // The roster changed, so nobody left in the match stays ready for the next opponent.
    await tx.matchPlayer.updateMany({ where: { matchId: match.id }, data: { isReady: false, readyAt: null } });
    await tx.match.update({ where: { id: match.id }, data: { status: "WAITING_FOR_PLAYERS", readyAt: null, roomCode: null, roomCodeSetAt: null, roomCodeOwnerId: null, roomDeadlineAt: null } });
    await audit(tx, { matchId: match.id, actorId: user.id, action: "player_left", fromStatus: match.status, toStatus: "WAITING_FOR_PLAYERS" });
    await notify(tx, match.createdById, "match_left", `${user.displayName} left your match`, code, "Your match is open again. Share the match ID to invite another player.");
    return { ok: true, code } as const;
  });
}

/** A player marks themselves ready (or takes it back). When both are ready the countdown starts; taking it back stops it. */
export async function setReadiness(user: CurrentUser, rawCode: string, ready: boolean): Promise<MatchResult> {
  const code = normalizeMatchCode(rawCode);
  if (!MATCH_CODE_PATTERN.test(code)) return fail("Match not found");
  if (user.status === "SUSPENDED") return fail("Your account is suspended");
  return prisma.$transaction(async (tx) => {
    const match = await lockMatch(tx, code);
    if (!match) return fail("Match not found");
    const blocked = readinessBlocker(match, user.id);
    if (blocked) return fail(blocked);
    const now = new Date();
    await tx.matchPlayer.updateMany({ where: { matchId: match.id, userId: user.id }, data: { isReady: ready, readyAt: ready ? now : null } });
    await audit(tx, { matchId: match.id, actorId: user.id, action: ready ? "player_ready" : "player_unready", details: { status: match.status } });
    // Re-read the seats after the change, so the countdown decision uses what is now stored.
    const seats = await tx.matchPlayer.findMany({ where: { matchId: match.id }, select: { userId: true, slot: true, isReady: true } });
    const nowBothReady = bothReady({ players: seats });
    if (match.status === "READY" && nowBothReady) {
      const countdownSeconds = readRules(match.rules).readyCountdownSeconds;
      const countdownEndsAt = new Date(now.getTime() + countdownSeconds * 1000);
      await tx.match.update({ where: { id: match.id }, data: { status: "STARTING", countdownEndsAt } });
      await audit(tx, { matchId: match.id, actorId: user.id, action: "countdown_started", fromStatus: "READY", toStatus: "STARTING", details: { seconds: countdownSeconds } });
      for (const seat of seats) await notify(tx, seat.userId, "match_starting", "Match is starting", match.code, `Both players are ready. The match starts in ${countdownSeconds} seconds.`);
    } else if (match.status === "STARTING" && !nowBothReady) {
      await tx.match.update({ where: { id: match.id }, data: { status: "READY", countdownEndsAt: null } });
      await audit(tx, { matchId: match.id, actorId: user.id, action: "countdown_cancelled", fromStatus: "STARTING", toStatus: "READY" });
    }
    return { ok: true, code } as const;
  });
}

/** Moves a match from its countdown into In Progress. The server checks the countdown has really finished. */
export async function startMatch(user: CurrentUser, rawCode: string): Promise<MatchResult> {
  const code = normalizeMatchCode(rawCode);
  if (!MATCH_CODE_PATTERN.test(code)) return fail("Match not found");
  if (user.status === "SUSPENDED") return fail("Your account is suspended");
  return prisma.$transaction(async (tx) => {
    const match = await lockMatch(tx, code);
    if (!match) return fail("Match not found");
    if (match.status === "IN_PROGRESS") return { ok: true, code } as const;
    const blocked = startBlocker(match, user.id, new Date());
    if (blocked) return fail(blocked);
    const now = new Date();
    await tx.match.update({ where: { id: match.id }, data: { status: "IN_PROGRESS", startedAt: now, countdownEndsAt: null } });
    await audit(tx, { matchId: match.id, actorId: user.id, action: "match_started", fromStatus: "STARTING", toStatus: "IN_PROGRESS" });
    for (const player of match.players) await notify(tx, player.userId, "match_in_progress", "Match in progress", match.code, "Play the match in the game app, then submit the result here.");
    return { ok: true, code } as const;
  });
}

/* ---------- Reading a match ---------- */

const profileSelect = { username: true, displayName: true, avatarUrl: true, playerCode: true } satisfies Prisma.PlayerProfileSelect;
export type MatchRulesSnapshot = { rules: string[]; matchDurationMinutes: number; resultDeadlineMinutes: number; disputeDeadlineMinutes: number; readyCountdownSeconds: number };

export function readRules(value: Prisma.JsonValue): MatchRulesSnapshot {
  const raw = (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<string, unknown>;
  const number = (key: string, fallback: number) => (typeof raw[key] === "number" ? (raw[key] as number) : fallback);
  return {
    rules: Array.isArray(raw.rules) ? raw.rules.filter((rule): rule is string => typeof rule === "string") : [],
    matchDurationMinutes: number("matchDurationMinutes", 45), resultDeadlineMinutes: number("resultDeadlineMinutes", 30),
    disputeDeadlineMinutes: number("disputeDeadlineMinutes", 60), readyCountdownSeconds: number("readyCountdownSeconds", 10),
  };
}

/**
 * A match as one particular viewer is allowed to see it.
 *   "lobby"   — the two players (and admins): everything.
 *   "preview" — any other signed-in player, only while the match is open: enough to decide whether to join.
 *   "closed"  — any other player once the match is full or over: just the reason it cannot be joined.
 * Returns null when no match has this ID.
 */
export async function getMatchForViewer(rawCode: string, viewer: CurrentUser) {
  const code = normalizeMatchCode(rawCode);
  if (!MATCH_CODE_PATTERN.test(code)) return null;
  const match = await prisma.match.findUnique({
    where: { code },
    select: {
      id: true, code: true, status: true, createdById: true, rules: true, entryFee: true, currency: true, createdAt: true, readyAt: true, startedAt: true, countdownEndsAt: true, roomCode: true, roomCodeSetAt: true, roomDeadlineAt: true, roomCodeOwnerId: true, cancelledAt: true, cancelReason: true,
      players: { orderBy: { slot: "asc" }, select: { slot: true, userId: true, gameName: true, joinedAt: true, isReady: true, readyAt: true, user: { select: { profile: { select: profileSelect } } } } },
    },
  });
  if (!match) return null;
  const seats = match.players.map((player) => ({ slot: player.slot, userId: player.userId }));
  const participant = isParticipant({ players: seats }, viewer.id);
  const fee = Number(match.entryFee);
  const base = { code: match.code, status: match.status, createdAt: match.createdAt, price: fee > 0 ? `${match.currency} ${fee.toFixed(2)}` : null, stake: fee, currency: match.currency, rules: readRules(match.rules) };
  const player = (slot: number) => {
    const found = match.players.find((entry) => entry.slot === slot);
    return found?.user.profile ? { userId: found.userId, slot, gameName: found.gameName, joinedAt: found.joinedAt, isReady: found.isReady, readyAt: found.readyAt, isHost: found.userId === match.createdById, ...found.user.profile } : null;
  };

  if (participant || isAdminRole(viewer.role)) {
    return { view: "lobby" as const, ...base, isParticipant: participant, isHost: match.createdById === viewer.id, players: [player(1), player(2)], readyAt: match.readyAt, startedAt: match.startedAt, countdownEndsAt: match.countdownEndsAt, roomCode: match.roomCode, roomCodeSetAt: match.roomCodeSetAt, roomDeadlineAt: match.roomDeadlineAt, roomCodeOwnerId: match.roomCodeOwnerId, cancelledAt: match.cancelledAt, cancelReason: match.cancelReason };
  }
  const blocked = joinBlocker({ status: match.status, createdById: match.createdById, players: seats }, viewer.id);
  if (blocked) return { view: "closed" as const, code: match.code, status: match.status, reason: blocked };
  // Before joining, a player sees who they would be playing, but not the lobby itself.
  return { view: "preview" as const, ...base, host: player(1) };
}
export type MatchView = NonNullable<Awaited<ReturnType<typeof getMatchForViewer>>>;

/** The host enters the code of the game room they created in the external game. Set once, within the 3 minutes. */
export async function submitRoomCode(user: CurrentUser, rawCode: string, rawRoom: string): Promise<MatchResult> {
  const code = normalizeMatchCode(rawCode);
  if (!MATCH_CODE_PATTERN.test(code)) return fail("Match not found");
  if (user.status !== "ACTIVE") return fail("Your account cannot change this match right now");
  const room = normalizeRoomCode(rawRoom);
  if (!room) return fail("Enter the room code from the game, 4 to 20 letters or numbers (dashes allowed)");
  return prisma.$transaction(async (tx) => {
    const match = await lockMatch(tx, code);
    if (!match) return fail("Match not found");
    const full = await tx.match.findUnique({ where: { id: match.id }, select: { roomCodeSetAt: true, roomDeadlineAt: true, roomCodeOwnerId: true } });
    const blocked = roomCodeBlocker({ ...match, roomCodeSetAt: full?.roomCodeSetAt ?? null, roomDeadlineAt: full?.roomDeadlineAt ?? null, roomCodeOwnerId: full?.roomCodeOwnerId ?? null }, user.id, new Date());
    if (blocked) return fail(blocked);
    const now = new Date();
    await tx.match.update({ where: { id: match.id }, data: { roomCode: room, roomCodeSetAt: now } });
    await audit(tx, { matchId: match.id, actorId: user.id, action: "room_code_entered", fromStatus: "READY", toStatus: "READY" });
    const guest = match.players.find((player) => player.userId !== user.id);
    if (guest) await notify(tx, guest.userId, "room_code", "Game room is ready", code, `The host entered the room code ${room}. Join the room in the game app, then press I'm ready.`);
    return { ok: true, code } as const;
  });
}

/** When the host has not entered the room code within 3 minutes, the match is cancelled and both players are told. Runs on each lobby view. */
export async function expireRoomCodeIfDue(rawCode: string): Promise<boolean> {
  const code = normalizeMatchCode(rawCode);
  if (!MATCH_CODE_PATTERN.test(code)) return false;
  return prisma.$transaction(async (tx) => {
    const match = await lockMatch(tx, code);
    if (!match) return false;
    const full = await tx.match.findUnique({ where: { id: match.id }, select: { roomCode: true, roomDeadlineAt: true } });
    if (!roomCodeExpired({ status: match.status, roomCode: full?.roomCode ?? null, roomDeadlineAt: full?.roomDeadlineAt ?? null }, new Date())) return false;
    const reason = "The player chosen for the room code did not enter it within 3 minutes";
    await settleDemoMatch(tx, match.id, match.players, Number(match.entryFee), null, true);
    await tx.match.update({ where: { id: match.id }, data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason } });
    await audit(tx, { matchId: match.id, actorId: match.createdById, action: "room_code_expired", fromStatus: "READY", toStatus: "CANCELLED" });
    for (const player of match.players) await notify(tx, player.userId, "match_cancelled", "Match cancelled: room code time ran out", code, reason);
    return true;
  });
}
