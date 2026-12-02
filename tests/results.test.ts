import { test } from "node:test";
import assert from "node:assert/strict";
import { outcomeFor, resultBlocker, resultDeadlineFor } from "../lib/match-rules.ts";
import { detectImageType, detectVideoType } from "../lib/validation.ts";

const HOST = "host", GUEST = "guest", OTHER = "other";
const started = new Date("2026-12-01T10:00:00Z");
const deadline = resultDeadlineFor(started, 45, 30);
const inProgress = { status: "IN_PROGRESS" as const, createdById: HOST, players: [{ slot: 1, userId: HOST }, { slot: 2, userId: GUEST }], startedAt: started, resultDeadlineAt: null };

test("the result deadline is start + match length + result window", () => {
  assert.equal(deadline.toISOString(), "2026-12-01T11:15:00.000Z");
});

test("the winner picked by the player becomes the stored outcome and winner", () => {
  const seats = inProgress.players;
  assert.deepEqual(outcomeFor("PLAYER1_WIN", seats), { outcome: "PLAYER1_WIN", winnerId: HOST });
  assert.deepEqual(outcomeFor("PLAYER2_WIN", seats), { outcome: "PLAYER2_WIN", winnerId: GUEST });
  assert.deepEqual(outcomeFor("DRAW", seats), { outcome: "DRAW", winnerId: null });
});

test("only the two players can submit, and only while the match is in progress and before the deadline", () => {
  const at = new Date("2026-12-01T10:30:00Z");
  assert.equal(resultBlocker(inProgress, HOST, at, deadline), null);
  assert.equal(resultBlocker(inProgress, GUEST, at, deadline), null);
  assert.match(resultBlocker(inProgress, OTHER, at, deadline)!, /only the two players/i);
  assert.match(resultBlocker(inProgress, HOST, new Date("2026-12-01T11:20:00Z"), deadline)!, /has passed/);
  assert.match(resultBlocker({ ...inProgress, status: "STARTING" }, HOST, at, deadline)!, /in progress/);
  assert.match(resultBlocker({ ...inProgress, startedAt: null }, HOST, at, null)!, /no start time/);
});

test("a duplicate submission is refused: once a result exists the match is no longer in progress", () => {
  const at = new Date("2026-12-01T10:30:00Z");
  assert.match(resultBlocker({ ...inProgress, status: "AWAITING_VERIFICATION" }, GUEST, at, deadline)!, /already been submitted/);
  assert.match(resultBlocker({ ...inProgress, status: "AWAITING_RESULT" }, HOST, at, deadline)!, /already been submitted/);
});

test("screenshot and video files are recognised by their content, not their name", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  const exe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]);
  assert.equal(detectImageType(png), "png");
  assert.equal(detectImageType(jpg), "jpg");
  assert.equal(detectImageType(exe), null, "an executable renamed to .png is refused");
  const mp4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]);
  const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x00]);
  assert.equal(detectVideoType(mp4), "mp4");
  assert.equal(detectVideoType(webm), "webm");
  assert.equal(detectVideoType(png), null, "an image is not accepted as a video");
});

import { verifyEvidence, detectWinnerSlot } from "../lib/verification.ts";
const PLAYERS = [{ slot: 1 as const, platformName: "M5 Host", gameName: "M5Host" }, { slot: 2 as const, platformName: "M5 Guest", gameName: "M5Guest" }];
const GOOD_TEXT = "RESULT\nPlayer 1: M5Host\nPlayer 2: M5Guest\nM5Host WIN\n";
const base = { text: GOOD_TEXT, ocrConfidence: 93, sizeBytes: 200000, players: PLAYERS, declaredWinnerSlot: 1 as const, reusedElsewhere: false };

test("verification passes only when both names, the declared winner and clear text all agree", () => {
  const r = verifyEvidence(base);
  assert.equal(r.status, "PASSED");
  assert.deepEqual(r.flags, []);
  assert.equal(r.details.detectedWinnerSlot, 1);
  assert.match(r.details.note, /do not prove/);
});

test("a winner that disagrees with the screenshot goes to review", () => {
  const r = verifyEvidence({ ...base, declaredWinnerSlot: 2 });
  assert.equal(r.status, "NEEDS_REVIEW");
  assert.ok(r.flags.includes("winner_mismatch"));
});

test("a missing or mismatched player name is flagged", () => {
  const missing = verifyEvidence({ ...base, text: "RESULT\nM5Host WIN" });
  assert.ok(missing.flags.includes("missing_player_name"));
  assert.equal(missing.status, "NEEDS_REVIEW");
  const other = verifyEvidence({ ...base, text: "RESULT\nSomeoneElse WIN and AnotherOne" });
  assert.ok(other.flags.includes("identity_mismatch"));
});

test("unclear, unreadable or too-small evidence is flagged; no text fails outright", () => {
  assert.ok(verifyEvidence({ ...base, ocrConfidence: 30 }).flags.includes("low_ocr_confidence"));
  assert.equal(verifyEvidence({ ...base, text: "  " }).status, "FAILED");
  assert.equal(verifyEvidence({ ...base, sizeBytes: 900 }).status, "FAILED");
  assert.ok(verifyEvidence({ ...base, ocrConfidence: null }).flags.includes("ocr_unavailable"));
});

test("a screenshot reused from another match is flagged as suspicious", () => {
  const r = verifyEvidence({ ...base, reusedElsewhere: true });
  assert.ok(r.flags.includes("reused_screenshot"));
  assert.equal(r.status, "NEEDS_REVIEW");
});

test("the winner is only detected when exactly one player's name sits on a win line", () => {
  assert.equal(detectWinnerSlot("M5Host\nM5Guest WIN", PLAYERS), 2);
  assert.equal(detectWinnerSlot("M5Host WIN\nM5Guest WIN", PLAYERS), null);
  assert.equal(detectWinnerSlot("M5Host and M5Guest", PLAYERS), null);
});

import { disputeBlocker, resultWindowEnd, OPEN_DISPUTE_STATUSES } from "../lib/match-rules.ts";
test("only the opponent can report a verified result, once, within the window", () => {
  const submitted = new Date("2026-12-01T10:00:00Z");
  const verified = { status: "VERIFIED" as const, createdById: HOST, players: [{ slot: 1, userId: HOST }, { slot: 2, userId: GUEST }] };
  const result = { submittedById: HOST, submittedAt: submitted };
  const inside = new Date("2026-12-01T10:30:00Z");
  assert.equal(resultWindowEnd(submitted, 60).toISOString(), "2026-12-01T11:00:00.000Z");
  const review = { ...verified, status: "UNDER_ADMIN_REVIEW" as const };
  assert.equal(disputeBlocker(review, result, GUEST, inside, 60, false), null);
  assert.match(disputeBlocker(review, result, HOST, inside, 60, false)!, /you submitted/i);
  assert.match(disputeBlocker(review, result, OTHER, inside, 60, false)!, /only the two players/i);
  assert.match(disputeBlocker(review, result, GUEST, inside, 60, true)!, /already open/);
  assert.match(disputeBlocker(review, result, GUEST, new Date("2026-12-01T11:05:00Z"), 60, false)!, /has passed/);
  assert.match(disputeBlocker(verified, result, GUEST, inside, 60, false)!, /can no longer be reported/);
  assert.match(disputeBlocker(verified, null, GUEST, inside, 60, false)!, /no submitted result/);
  assert.deepEqual([...OPEN_DISPUTE_STATUSES], ["SUBMITTED", "UNDER_REVIEW", "EVIDENCE_REQUESTED"]);
});

import { isUuid, parseIsoDay } from "../lib/validation.ts";
test("ids and dates from the URL are checked before they reach the database", () => {
  assert.equal(isUuid("a4f1c2d3-1234-4abc-8def-0123456789ab"), true);
  assert.equal(isUuid("not-a-uuid"), false);
  assert.equal(isUuid("' OR 1=1 --"), false);
  assert.equal(parseIsoDay("2026-12-01")?.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(parseIsoDay("2026-13-45"), null);
  assert.equal(parseIsoDay("2026-02-30"), null, "a day that does not exist in February");
  assert.equal(parseIsoDay("yesterday"), null);
  assert.equal(parseIsoDay(undefined), null);
});

import { normalizePhone, phoneError } from "../lib/validation.ts";
test("phone numbers are stored in one international form", () => {
  assert.equal(normalizePhone("9876543210"), "+919876543210");
  assert.equal(normalizePhone(" 98765 43210 "), "+919876543210");
  assert.equal(normalizePhone("+44 20 7946 0958"), "+442079460958");
  assert.equal(normalizePhone("+919876543210"), "+919876543210");
  assert.equal(normalizePhone("12345"), null, "too short");
  assert.equal(normalizePhone("abc1234567"), null, "letters are not allowed");
  assert.equal(normalizePhone("+1234567890123456"), null, "too long");
  assert.match(phoneError("nope")!, /valid phone/);
});
