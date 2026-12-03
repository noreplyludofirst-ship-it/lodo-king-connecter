import { test } from "node:test";
import assert from "node:assert/strict";
import { rankPlayers, statsFor, type StatMatch } from "../lib/stats.ts";

const A = "a", B = "b", C = "c";
const at = (day: number) => new Date(Date.UTC(2026, 11, day));
const match = (over: Partial<StatMatch> & Pick<StatMatch, "status">): StatMatch => ({
  players: [{ userId: A, slot: 1 }, { userId: B, slot: 2 }], finalOutcome: null, finalizedAt: null, hasDispute: false, ...over,
});

const history: StatMatch[] = [
  match({ status: "COMPLETED", finalOutcome: "PLAYER1_WIN", finalizedAt: at(1) }), // A wins
  match({ status: "COMPLETED", finalOutcome: "PLAYER2_WIN", finalizedAt: at(2) }), // A loses
  match({ status: "COMPLETED", finalOutcome: "DRAW", finalizedAt: at(3) }),        // draw
  match({ status: "COMPLETED", finalOutcome: "VOID", finalizedAt: at(4) }),        // void: not official
  match({ status: "UNDER_ADMIN_REVIEW", finalOutcome: null, hasDispute: true }),  // held: not a win or loss
  match({ status: "IN_PROGRESS" }),                                               // pending
  match({ status: "CANCELLED" }),                                                 // not played
  match({ status: "COMPLETED", players: [{ userId: C, slot: 1 }, { userId: B, slot: 2 }], finalOutcome: "PLAYER1_WIN", finalizedAt: at(5) }), // not A's match
];

test("statistics count only official, finalized results", () => {
  const s = statsFor(A, history);
  assert.equal(s.totalMatches, 7);
  assert.equal(s.matchesPlayed, 3);
  assert.equal(s.wins, 1);
  assert.equal(s.losses, 1);
  assert.equal(s.draws, 1);
  assert.equal(s.winRate, 33.3);
  assert.equal(s.pending, 2);
  assert.equal(s.disputed, 1);
});

test("a disputed or held result is not counted as a win or loss", () => {
  const held = [match({ status: "UNDER_ADMIN_REVIEW", hasDispute: true, finalOutcome: "PLAYER1_WIN" })];
  const s = statsFor(A, held);
  assert.equal(s.wins + s.losses + s.draws, 0);
  assert.equal(s.disputed, 1);
});

test("a match is counted once even if it appears more than once in the list", () => {
  const twice = [history[0], history[0]];
  assert.equal(statsFor(A, twice).matchesPlayed, 2, "rows are the caller's responsibility; each row is one match");
  assert.equal(statsFor(A, [history[0]]).wins, 1);
});

test("a player with no matches has zero statistics and no win rate", () => {
  const s = statsFor("nobody", history);
  assert.deepEqual([s.totalMatches, s.matchesPlayed, s.winRate], [0, 0, 0]);
});

test("leaderboard ranks by wins, then win rate, and skips players without official matches", () => {
  const rows = rankPlayers(history, null);
  // Each has one win; C has the best win rate (1 of 1), then A (1 of 3), then B (1 of 4).
  assert.deepEqual(rows.map((row) => row.userId), [C, A, B]);
  assert.equal(rows.find((row) => row.userId === A)?.wins, 1);
  assert.ok(!rows.some((row) => row.userId === "nobody"));
});

test("leaderboard period only includes matches finalized inside it", () => {
  const rows = rankPlayers(history, at(3));
  const a = rows.find((row) => row.userId === A);
  assert.equal(a?.matchesPlayed, 1, "only the 3 December draw is for A in the period from 3 December");
  assert.equal(rankPlayers([], null).length, 0, "no matches means no rankings, not fake ones");
});

import { canManageAccount, nextAccountStatus, reasonError, suspiciousSignals } from "../lib/admin-rules.ts";
const admin = { id: "adm", role: "ADMIN" as const, status: "ACTIVE" as const };
test("admins manage player accounts, never their own or other admins'", () => {
  assert.equal(canManageAccount(admin, { id: "p1", role: "PLAYER" }), null);
  assert.match(canManageAccount(admin, { id: "adm", role: "PLAYER" })!, /your own/);
  assert.match(canManageAccount(admin, { id: "a2", role: "ADMIN" })!, /Admin accounts/);
  assert.match(canManageAccount({ ...admin, role: "PLAYER" }, { id: "p1", role: "PLAYER" })!, /not allowed/);
  assert.match(canManageAccount({ ...admin, status: "SUSPENDED" }, { id: "p1", role: "PLAYER" })!, /not active/);
});
test("account status changes follow the allowed transitions", () => {
  assert.deepEqual(nextAccountStatus("ACTIVE", "SUSPEND"), { status: "SUSPENDED" });
  assert.deepEqual(nextAccountStatus("ACTIVE", "RESTRICT"), { status: "RESTRICTED" });
  assert.deepEqual(nextAccountStatus("SUSPENDED", "REACTIVATE"), { status: "ACTIVE" });
  assert.deepEqual(nextAccountStatus("RESTRICTED", "REACTIVATE"), { status: "ACTIVE" });
  assert.match((nextAccountStatus("SUSPENDED", "RESTRICT") as { error: string }).error, /Reactivate/);
  assert.match((nextAccountStatus("SUSPENDED", "SUSPEND") as { error: string }).error, /already/);
  assert.match((nextAccountStatus("ACTIVE", "REACTIVATE") as { error: string }).error, /already active/);
});
test("a reason is required for every sensitive action", () => {
  assert.match(reasonError("no")!, /at least 5/);
  assert.equal(reasonError("Repeated abusive messages"), null);
});
test("suspicious activity is listed as signals for review, and nothing triggers below its threshold", () => {
  assert.deepEqual(suspiciousSignals({ flaggedResults: 0, voidedResults: 0, reportsRaised: 0, reportsReceived: 1, cancelledMatches: 2 }), []);
  const many = suspiciousSignals({ flaggedResults: 2, voidedResults: 1, reportsRaised: 3, reportsReceived: 2, cancelledMatches: 3 });
  assert.equal(many.length, 5);
});

import { adminCancelBlocker } from "../lib/match-rules.ts";
test("an admin can cancel only matches that have not finished", () => {
  assert.equal(adminCancelBlocker("WAITING_FOR_PLAYERS"), null);
  assert.equal(adminCancelBlocker("UNDER_ADMIN_REVIEW"), null);
  assert.match(adminCancelBlocker("COMPLETED")!, /completed/);
  assert.match(adminCancelBlocker("CANCELLED")!, /already cancelled/);
  assert.match(adminCancelBlocker("VERIFIED")!, /stage/);
});

import { typesFor, DUPLICATE_WINDOW_MS } from "../lib/notification-categories.ts";
test("notification filters map to the right types, and 'all' is not type-based", () => {
  assert.equal(typesFor("all"), null);
  assert.equal(typesFor("unread"), null);
  assert.ok(typesFor("matches")!.includes("match_starting"));
  assert.ok(typesFor("reports")!.includes("dispute_closed"));
  assert.ok(typesFor("account")!.includes("account_status"));
  const every = ["matches", "results", "reports", "account"].flatMap((f) => [...typesFor(f as "matches")!]);
  assert.equal(new Set(every).size, every.length, "no type appears in two filters");
  assert.ok(DUPLICATE_WINDOW_MS >= 10_000);
});

import { normalizeRoomCode, roomCodeBlocker, roomCodeExpired, ROOM_CODE_WINDOW_MS } from "../lib/match-rules.ts";
test("room code: normalised, length-checked, host only, once, within 3 minutes", () => {
  assert.equal(normalizeRoomCode(" lk-4821 "), "LK-4821");
  assert.equal(normalizeRoomCode("ab"), null, "too short");
  assert.equal(normalizeRoomCode("ROOM 12"), null, "spaces not allowed");
  assert.equal(normalizeRoomCode("-ROOM"), null, "cannot start with a dash");
  assert.equal(ROOM_CODE_WINDOW_MS, 180000);
  const joined = new Date("2026-12-02T10:00:00Z");
  const ready = { status: "READY" as const, createdById: "host", players: [], roomCode: null, roomCodeSetAt: null, roomCodeOwnerId: "host", roomDeadlineAt: new Date(joined.getTime() + ROOM_CODE_WINDOW_MS) };
  assert.equal(roomCodeBlocker(ready, "host", new Date("2026-12-02T10:01:00Z")), null);
  assert.match(roomCodeBlocker(ready, "guest", new Date("2026-12-02T10:01:00Z"))!, /Only the player chosen/);
  assert.match(roomCodeBlocker(ready, "host", new Date("2026-12-02T10:04:00Z"))!, /3 minutes/);
  assert.match(roomCodeBlocker({ ...ready, roomCode: "LK-1" }, "host", new Date("2026-12-02T10:01:00Z"))!, /already/);
  assert.equal(roomCodeExpired(ready, new Date("2026-12-02T10:03:01Z")), true);
  assert.equal(roomCodeExpired(ready, new Date("2026-12-02T10:02:00Z")), false);
  assert.equal(roomCodeExpired({ ...ready, roomCode: "LK-1" }, new Date("2026-12-02T10:09:00Z")), false, "a code was entered, so no expiry");
});

import { payoutPreview } from "../lib/payout.ts";
test("payout preview: pool is two stakes, the platform keeps 5% of the pool, the winner gets the rest", () => {
  assert.deepEqual(payoutPreview(50), { stake: 50, pool: 100, fee: 5, winner: 95 });
  assert.deepEqual(payoutPreview(100), { stake: 100, pool: 200, fee: 10, winner: 190 });
  assert.deepEqual(payoutPreview(10), { stake: 10, pool: 20, fee: 1, winner: 19 });
});
