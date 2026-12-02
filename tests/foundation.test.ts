import { test } from "node:test";
import assert from "node:assert/strict";
import { PERMISSIONS, can, isAdminRole, isProtectedPath, isRole, safeRedirectPath } from "../lib/auth/roles.ts";
import { MATCH_STATUSES, MATCH_STATUS_LABELS, MATCH_STATUS_TONES, MATCH_TRANSITIONS, PLAYER_CANCELLABLE, canTransition, isFinalStatus } from "../lib/matches.ts";
import { displayNameError, emailError, gameNameError, normalizeEmail, passwordError, registrationErrors, usernameError } from "../lib/validation.ts";
import { MATCH_CODE_PATTERN, PLAYER_CODE_PATTERN, newMatchCode, newPlayerCode, normalizeMatchCode } from "../lib/ids.ts";
import { ADMIN_NAV, PLAYER_NAV, isActive } from "../components/shell/nav.ts";

const player = { role: "PLAYER", status: "ACTIVE" } as const;
const admin = { role: "ADMIN", status: "ACTIVE" } as const;
const superAdmin = { role: "SUPER_ADMIN", status: "ACTIVE" } as const;

test("players can play but have no admin permissions", () => {
  for (const permission of ["match.create", "match.join", "match.submit_result", "match.dispute", "profile.manage_own"] as const) assert.equal(can(player, permission), true);
  for (const permission of PERMISSIONS.filter((p) => p.startsWith("admin.") || p.startsWith("super."))) assert.equal(can(player, permission), false, permission);
});

test("admins manage the platform but cannot manage other admins or global settings", () => {
  for (const permission of PERMISSIONS.filter((p) => p.startsWith("admin."))) assert.equal(can(admin, permission), true, permission);
  for (const permission of PERMISSIONS.filter((p) => p.startsWith("super."))) assert.equal(can(admin, permission), false, permission);
});

test("super admins have every permission", () => {
  for (const permission of PERMISSIONS) assert.equal(can(superAdmin, permission), true, permission);
});

test("suspended accounts can do nothing; restricted accounts can only manage their profile", () => {
  for (const role of ["PLAYER", "ADMIN", "SUPER_ADMIN"] as const) {
    for (const permission of PERMISSIONS) assert.equal(can({ role, status: "SUSPENDED" }, permission), false);
    assert.equal(can({ role, status: "RESTRICTED" }, "profile.manage_own"), true);
    assert.equal(can({ role, status: "RESTRICTED" }, "match.create"), false);
    assert.equal(can({ role, status: "RESTRICTED" }, "admin.access"), false);
  }
});

test("role helpers", () => {
  assert.equal(isAdminRole("PLAYER"), false);
  assert.equal(isAdminRole("ADMIN"), true);
  assert.equal(isAdminRole("SUPER_ADMIN"), true);
  assert.equal(isRole("ADMIN"), true);
  assert.equal(isRole("root"), false);
});

test("protected paths cover the player and admin areas only", () => {
  for (const path of ["/dashboard", "/matches", "/matches/ABC", "/history", "/stats", "/leaderboard", "/notifications", "/profile", "/admin", "/admin/players"]) assert.equal(isProtectedPath(path), true, path);
  for (const path of ["/", "/login", "/rules", "/suspended", "/dashboards", "/administrator"]) assert.equal(isProtectedPath(path), false, path);
});

test("post-login redirects only accept same-site paths", () => {
  assert.equal(safeRedirectPath("/matches/ABC?x=1"), "/matches/ABC?x=1");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "matches", "", null, undefined, 42, "/a://b"]) assert.equal(safeRedirectPath(bad), "/dashboard", String(bad));
});

test("every match status has a label, a tone and a transition entry", () => {
  assert.equal(MATCH_STATUSES.length, 12);
  for (const status of MATCH_STATUSES) {
    assert.ok(MATCH_STATUS_LABELS[status]);
    assert.ok(MATCH_STATUS_TONES[status]);
    assert.ok(Array.isArray(MATCH_TRANSITIONS[status]));
  }
});

test("a match follows the normal path from created to completed", () => {
  const path = ["CREATED", "WAITING_FOR_PLAYERS", "READY", "STARTING", "IN_PROGRESS", "AWAITING_RESULT", "AWAITING_VERIFICATION", "VERIFIED", "COMPLETED"] as const;
  for (let i = 0; i < path.length - 1; i++) assert.equal(canTransition(path[i], path[i + 1]), true, `${path[i]} -> ${path[i + 1]}`);
});

test("statuses cannot be skipped and finished matches cannot be reopened", () => {
  assert.equal(canTransition("WAITING_FOR_PLAYERS", "COMPLETED"), false);
  assert.equal(canTransition("IN_PROGRESS", "VERIFIED"), false);
  assert.equal(canTransition("AWAITING_RESULT", "COMPLETED"), false);
  for (const final of ["COMPLETED", "CANCELLED"] as const) {
    assert.equal(isFinalStatus(final), true);
    assert.deepEqual(MATCH_TRANSITIONS[final], []);
  }
});

test("a disputed result always goes to an admin, and a verified result can still be disputed", () => {
  assert.deepEqual(MATCH_TRANSITIONS.DISPUTED, ["UNDER_ADMIN_REVIEW"]);
  assert.equal(canTransition("VERIFIED", "DISPUTED"), true);
  assert.equal(canTransition("AWAITING_VERIFICATION", "DISPUTED"), true);
  assert.equal(canTransition("UNDER_ADMIN_REVIEW", "COMPLETED"), true);
});

test("players can cancel only before play begins", () => {
  for (const status of PLAYER_CANCELLABLE) assert.equal(canTransition(status, "CANCELLED"), true);
  assert.equal(PLAYER_CANCELLABLE.includes("IN_PROGRESS"), false);
  assert.equal(canTransition("VERIFIED", "CANCELLED"), false);
});

test("input validation", () => {
  assert.equal(usernameError("good_name1"), null);
  assert.ok(usernameError("ab"));
  assert.ok(usernameError("has space"));
  assert.ok(usernameError("admin"));
  assert.equal(usernameError("  MixedCase  "), null);
  assert.equal(emailError("player@example.com"), null);
  assert.ok(emailError("not-an-email"));
  assert.equal(normalizeEmail("  Player@Example.COM "), "player@example.com");
  assert.equal(passwordError("abc12345"), null);
  assert.ok(passwordError("short1"));
  assert.ok(passwordError("lettersonly"));
  assert.ok(passwordError("12345678"));
  assert.equal(displayNameError("Al"), null);
  assert.ok(displayNameError("A"));
  assert.equal(gameNameError(""), null);
  assert.ok(gameNameError("x"));
  assert.deepEqual(Object.keys(registrationErrors({ email: "bad", password: "x", username: "!", displayName: "" })).sort(), ["displayName", "email", "password", "username"]);
  assert.deepEqual(registrationErrors({ email: "a@b.co", password: "abc12345", username: "player_1", displayName: "Player One" }), {});
});

test("generated IDs are well-formed, readable and not repeated", () => {
  const players = new Set<string>(), matches = new Set<string>();
  for (let i = 0; i < 2000; i++) {
    const p = newPlayerCode(), m = newMatchCode();
    assert.match(p, PLAYER_CODE_PATTERN);
    assert.match(m, MATCH_CODE_PATTERN);
    players.add(p); matches.add(m);
  }
  assert.equal(players.size, 2000);
  assert.equal(matches.size, 2000);
  assert.equal(normalizeMatchCode(" k7m2-qx9a "), "K7M2QX9A");
});

test("navigation highlights the right section", () => {
  assert.equal(isActive("/dashboard", "/dashboard"), true);
  assert.equal(isActive("/matches/K7M2QX9A", "/matches"), true);
  assert.equal(isActive("/admin/players", "/admin"), false);
  assert.equal(isActive("/admin/players/123", "/admin/players"), true);
  assert.equal(isActive("/matchesx", "/matches"), false);
  for (const item of PLAYER_NAV) assert.equal(isProtectedPath(item.href), true, item.href);
  for (const item of ADMIN_NAV) assert.ok(item.href === "/admin" || item.href.startsWith("/admin/"), item.href);
});
