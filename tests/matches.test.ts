import { test } from "node:test";
import assert from "node:assert/strict";
import { accountBlocker, activeMatchLimitMessage, bothReady, cancelBlocker, isFull, isJoinable, isParticipant, joinBlocker, leaveBlocker, poolError, readinessBlocker, startBlocker, type MatchLike } from "../lib/match-rules.ts";
import { MATCH_CODE_PATTERN, normalizeMatchCode } from "../lib/ids.ts";

const HOST = "host", GUEST = "guest", OTHER = "other";
const waiting: MatchLike = { status: "WAITING_FOR_PLAYERS", createdById: HOST, players: [{ slot: 1, userId: HOST }] };
const ready: MatchLike = { status: "READY", createdById: HOST, players: [{ slot: 1, userId: HOST }, { slot: 2, userId: GUEST }], roomCode: "LK-1234" };
const at = (status: MatchLike["status"], base: MatchLike = ready): MatchLike => ({ ...base, status });

test("an open match can be joined by another player", () => {
  assert.equal(joinBlocker(waiting, GUEST), null);
  assert.equal(isJoinable(waiting), true);
  assert.equal(isFull(waiting), false);
});

test("the host cannot take the second slot of their own match", () => {
  assert.match(joinBlocker(waiting, HOST)!, /already in this match/);
});

test("a player cannot join the same match twice", () => {
  assert.match(joinBlocker(ready, GUEST)!, /already in this match/);
});

test("a full match cannot be joined by a third player", () => {
  assert.equal(isFull(ready), true);
  assert.equal(isJoinable(ready), false);
  assert.match(joinBlocker(ready, OTHER)!, /full/);
  // Even if the status were somehow still "waiting", two taken slots mean full.
  assert.match(joinBlocker(at("WAITING_FOR_PLAYERS"), OTHER)!, /full/);
});

test("cancelled, completed and already-started matches cannot be joined", () => {
  assert.match(joinBlocker(at("CANCELLED", waiting), OTHER)!, /cancelled/);
  assert.match(joinBlocker(at("COMPLETED"), OTHER)!, /finished/);
  for (const status of ["STARTING", "IN_PROGRESS", "AWAITING_RESULT", "AWAITING_VERIFICATION", "VERIFIED", "DISPUTED", "UNDER_ADMIN_REVIEW"] as const) assert.ok(joinBlocker(at(status), OTHER), status);
  assert.match(joinBlocker(at("CREATED", waiting), OTHER)!, /not open/);
});

test("accounts that cannot play are told why", () => {
  assert.equal(accountBlocker({ status: "ACTIVE", gameName: "Ace" }, "game"), null);
  assert.match(accountBlocker({ status: "ACTIVE", gameName: null }, "game")!, /Add your game name/);
  assert.match(accountBlocker({ status: "RESTRICTED", gameName: "Ace" }, "game")!, /restricted/);
  assert.match(accountBlocker({ status: "SUSPENDED", gameName: "Ace" }, "game")!, /suspended/);
});

test("only the host can cancel, and only before play begins", () => {
  assert.equal(cancelBlocker(waiting, HOST, true), null);
  assert.equal(cancelBlocker(ready, HOST, true), null);
  assert.match(cancelBlocker(ready, GUEST, true)!, /Only the player who created/);
  assert.match(cancelBlocker(waiting, OTHER, true)!, /Only the player who created/);
  for (const status of ["STARTING", "IN_PROGRESS", "AWAITING_RESULT", "COMPLETED"] as const) assert.match(cancelBlocker(at(status), HOST, true)!, /already started/, status);
  assert.match(cancelBlocker(at("CANCELLED", waiting), HOST, true)!, /already cancelled/);
});

test("the cancel-after-join setting is respected", () => {
  assert.match(cancelBlocker(ready, HOST, false)!, /opponent has joined/);
  assert.equal(cancelBlocker(waiting, HOST, false), null, "still allowed while nobody has joined");
});

test("the second player can leave before play begins; the host cannot", () => {
  assert.equal(leaveBlocker(ready, GUEST), null);
  assert.match(leaveBlocker(ready, HOST)!, /Cancel it instead/);
  assert.match(leaveBlocker(ready, OTHER)!, /not in this match/);
  assert.match(leaveBlocker(at("IN_PROGRESS"), GUEST)!, /already started/);
});

test("participant check and limit message", () => {
  assert.equal(isParticipant(ready, GUEST), true);
  assert.equal(isParticipant(ready, OTHER), false);
  assert.match(activeMatchLimitMessage(1), /already have an unfinished match/);
  assert.match(activeMatchLimitMessage(3), /3 unfinished matches/);
});

test("match IDs survive how people type and paste them", () => {
  assert.equal(normalizeMatchCode(" k7m2 qx9a "), "K7M2QX9A");
  assert.equal(normalizeMatchCode("K7M2-QX9A"), "K7M2QX9A");
  assert.equal(MATCH_CODE_PATTERN.test("K7M2QX9A"), true);
  assert.equal(MATCH_CODE_PATTERN.test("K7M2QX9"), false);
  assert.equal(MATCH_CODE_PATTERN.test("K7M2QX9A1"), false);
  assert.equal(MATCH_CODE_PATTERN.test("../../etc"), false);
  assert.equal(MATCH_CODE_PATTERN.test(normalizeMatchCode("'; drop table matches;--")), false);
});

test("custom price pools: whole amounts from the minimum, in steps of 50, up to the maximum", () => {
  const rules = { min: 50, max: 100000, step: 50 };
  for (const amount of [50, 100, 150, 200, 250, 5000]) assert.equal(poolError(amount, rules), null, String(amount));
  assert.match(poolError(10, rules)!, /minimum/);
  assert.equal(poolError(10, { ...rules, extra: [10] }), null);
  assert.match(poolError(60, { ...rules, extra: [10] })!, /steps of 50/);
  assert.match(poolError(120, rules)!, /steps of 50/);
  assert.match(poolError(200000, rules)!, /maximum/);
  assert.match(poolError(10.5, rules)!, /whole/);
  assert.match(poolError(Number.NaN, rules)!, /whole/);
});

test("readiness: only the two players, only once both seats are filled, only before play starts", () => {
  const lobby = { status: "READY" as const, createdById: HOST, players: [{ slot: 1, userId: HOST, isReady: false }, { slot: 2, userId: GUEST, isReady: false }], roomCode: "LK-1234" };
  assert.equal(readinessBlocker(lobby, HOST), null);
  assert.equal(readinessBlocker(lobby, GUEST), null);
  assert.match(readinessBlocker(lobby, OTHER)!, /only the two players/i);
  assert.match(readinessBlocker(waiting, HOST)!, /wait for your opponent/i);
  const running = { ...lobby, status: "IN_PROGRESS" as const };
  assert.match(readinessBlocker(running, HOST)!, /already started/);
  assert.match(readinessBlocker({ ...lobby, status: "CANCELLED" }, HOST)!, /cancelled/);
  assert.equal(readinessBlocker({ ...lobby, status: "STARTING" }, GUEST), null, "a player may take readiness back during the countdown");
});

test("both players ready is needed before the countdown ends", () => {
  const both = [{ slot: 1, userId: HOST, isReady: true }, { slot: 2, userId: GUEST, isReady: true }];
  const one = [{ slot: 1, userId: HOST, isReady: true }, { slot: 2, userId: GUEST, isReady: false }];
  assert.equal(bothReady({ players: both }), true);
  assert.equal(bothReady({ players: one }), false);
  assert.equal(bothReady({ players: [both[0]] }), false, "one seat is not enough");
});

test("the match starts only after the countdown has finished, and only for a player in it", () => {
  const ends = new Date("2026-12-01T10:00:10Z");
  const starting = { status: "STARTING" as const, createdById: HOST, countdownEndsAt: ends, players: [{ slot: 1, userId: HOST, isReady: true }, { slot: 2, userId: GUEST, isReady: true }] };
  assert.match(startBlocker(starting, HOST, new Date("2026-12-01T10:00:05Z"))!, /countdown has not finished/);
  assert.equal(startBlocker(starting, HOST, new Date("2026-12-01T10:00:10Z")), null);
  assert.match(startBlocker(starting, OTHER, new Date("2026-12-01T10:00:10Z"))!, /only the two players/i);
  assert.match(startBlocker({ ...starting, players: [starting.players[0], { slot: 2, userId: GUEST, isReady: false }] }, HOST, new Date("2026-12-01T10:00:10Z"))!, /both players must be ready/i);
  assert.match(startBlocker({ ...starting, status: "READY", countdownEndsAt: null }, HOST, new Date())!, /not counting down/);
  assert.equal(startBlocker({ ...starting, status: "IN_PROGRESS", countdownEndsAt: null }, HOST, new Date()), null, "starting twice is harmless");
});
