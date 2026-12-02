import { test } from "node:test";
import assert from "node:assert/strict";
import { AVATAR_MAX_BYTES, detectImageType, displayNameError, gameNameError, nextChangeAt, normalizeName, registrationErrors } from "../lib/validation.ts";
import { GUEST_ONLY_PATHS, can, isProtectedPath } from "../lib/auth/roles.ts";

test("game names are free-form but bounded, and separate from usernames", () => {
  assert.equal(gameNameError("Ace King 99"), null);
  assert.equal(gameNameError("राजा_Ludo"), null);
  assert.equal(gameNameError("UPPER lower"), null);
  assert.equal(gameNameError(""), null);
  assert.ok(gameNameError("", true));
  assert.ok(gameNameError("x"));
  assert.ok(gameNameError("x".repeat(31)));
  assert.ok(gameNameError("bad​name"), "zero-width characters are rejected");
  assert.ok(gameNameError("line\nbreak"));
});

test("names are tidied before saving", () => {
  assert.equal(normalizeName("  Ace    King  "), "Ace King");
  assert.equal(displayNameError("  A  "), "Display name must be 2–40 characters");
  assert.equal(displayNameError("  Al  "), null);
});

test("name-change waiting period", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  assert.equal(nextChangeAt(null, 30, now), null, "never changed: allowed now");
  assert.equal(nextChangeAt(new Date("2026-11-30T12:00:00Z"), 0, now), null, "no waiting period configured");
  assert.equal(nextChangeAt(new Date("2026-10-01T12:00:00Z"), 30, now), null, "waiting period over");
  assert.equal(nextChangeAt(new Date("2026-11-20T12:00:00Z"), 30, now)?.toISOString(), "2026-12-20T12:00:00.000Z");
  assert.equal(nextChangeAt(new Date("2026-12-01T00:00:00Z"), 1, now)?.toISOString(), "2026-12-02T00:00:00.000Z");
});

test("profile pictures are recognised by their content, not their name", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
  assert.equal(detectImageType(png), "png");
  assert.equal(detectImageType(jpg), "jpg");
  assert.equal(detectImageType(webp), "webp");
  assert.equal(detectImageType(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>")), null, "SVG (can carry scripts) is refused");
  assert.equal(detectImageType(new TextEncoder().encode("<html><body>")), null);
  assert.equal(detectImageType(new TextEncoder().encode("GIF89a")), null);
  assert.equal(detectImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x41, 0x56, 0x49, 0x20])), null, "other RIFF files are refused");
  assert.equal(detectImageType(new Uint8Array()), null);
  assert.equal(AVATAR_MAX_BYTES, 2 * 1024 * 1024);
});

test("registration requires matching passwords", () => {
  const base = { email: "a@b.co", username: "player_1", displayName: "Player One", password: "abc12345" };
  assert.deepEqual(registrationErrors({ ...base, confirmPassword: "abc12345" }), {});
  assert.deepEqual(Object.keys(registrationErrors({ ...base, confirmPassword: "different1" })), ["confirmPassword"]);
});

test("sign-in pages are public; a restricted account keeps profile access only", () => {
  for (const path of GUEST_ONLY_PATHS) assert.equal(isProtectedPath(path), false, path);
  assert.equal(can({ role: "PLAYER", status: "RESTRICTED" }, "profile.manage_own"), true);
  assert.equal(can({ role: "PLAYER", status: "RESTRICTED" }, "match.join"), false);
  assert.equal(can({ role: "PLAYER", status: "SUSPENDED" }, "profile.manage_own"), false);
});
