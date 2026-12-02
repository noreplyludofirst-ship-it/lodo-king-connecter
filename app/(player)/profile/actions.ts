"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { authorize } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { getSession } from "@/lib/server/session";
import { getSettings } from "@/lib/server/settings";
import { hashPassword, verifyPassword } from "@/lib/server/password";
import { rateLimit } from "@/lib/server/rate-limit";
import { deleteAvatar, saveAvatar } from "@/lib/server/avatars";
import { displayNameError, gameNameError, nextChangeAt, normalizeName, normalizePhone, normalizeUsername, passwordError, phoneError, usernameError, type FieldErrors } from "@/lib/validation";

export type ProfileState = { ok?: boolean; message?: string; error?: string; fieldErrors?: FieldErrors };
const NOT_ALLOWED: ProfileState = { error: "You are not allowed to do this. Sign in again and retry." };
const when = (date: Date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/**
 * Updates the signed-in player's own profile. The account being changed always comes from the
 * session, never from the form, so one player can never edit another's profile.
 */
export async function updateProfile(_previous: ProfileState, formData: FormData): Promise<ProfileState> {
  const user = await authorize("profile.manage_own");
  if (!user) return NOT_ALLOWED;
  const displayName = normalizeName(String(formData.get("displayName") ?? ""));
  const username = normalizeUsername(String(formData.get("username") ?? ""));
  const gameName = normalizeName(String(formData.get("gameName") ?? ""));

  const fieldErrors: FieldErrors = {};
  const checks: Array<[string, string | null]> = [["displayName", displayNameError(displayName)], ["username", usernameError(username)], ["gameName", gameNameError(String(formData.get("gameName") ?? ""))]];
  for (const [field, message] of checks) if (message) fieldErrors[field] = message;
  if (Object.keys(fieldErrors).length) return { error: "Please correct the highlighted fields", fieldErrors };

  const [profile, settings] = await Promise.all([
    prisma.playerProfile.findUnique({ where: { userId: user.id }, select: { username: true, gameName: true, usernameChangedAt: true, gameNameChangedAt: true } }),
    getSettings(),
  ]);
  if (!profile) return NOT_ALLOWED;
  const data: Prisma.PlayerProfileUpdateInput = { displayName };
  const now = new Date();

  if (username !== profile.username) {
    const wait = nextChangeAt(profile.usernameChangedAt, settings.username_change_cooldown_days, now);
    if (wait) return { error: "Please correct the highlighted fields", fieldErrors: { username: `You can change your username again on ${when(wait)}` } };
    data.username = username;
    data.usernameChangedAt = now;
  }
  const newGameName = gameName === "" ? null : gameName;
  if (newGameName !== profile.gameName) {
    // Opponents and result checks rely on this name, so it is locked while a match is in play.
    const activeMatch = await prisma.matchPlayer.findFirst({ where: { userId: user.id, match: { status: { notIn: ["COMPLETED", "CANCELLED"] } } }, select: { matchId: true } });
    if (activeMatch) return { error: "Please correct the highlighted fields", fieldErrors: { gameName: "You cannot change your game name while you have an unfinished match" } };
    // The first time a name is set there is no waiting period.
    const wait = profile.gameName ? nextChangeAt(profile.gameNameChangedAt, settings.game_name_change_cooldown_days, now) : null;
    if (wait) return { error: "Please correct the highlighted fields", fieldErrors: { gameName: `You can change your game name again on ${when(wait)}` } };
    data.gameName = newGameName;
    data.gameNameChangedAt = now;
  }

  try {
    await prisma.playerProfile.update({ where: { userId: user.id }, data });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { error: "Please correct the highlighted fields", fieldErrors: { username: "This username is taken" } };
    throw error;
  }
  // Re-render the page (and the header and sidebar) with the saved values.
  refresh();
  return { ok: true, message: "Profile updated" };
}

export async function uploadAvatar(_previous: ProfileState, formData: FormData): Promise<ProfileState> {
  const user = await authorize("profile.manage_own");
  if (!user) return NOT_ALLOWED;
  if (!rateLimit(`avatar:${user.id}`, 10, 60 * 60 * 1000).allowed) return { error: "You have changed your picture too many times. Try again later." };
  const file = formData.get("avatar");
  if (!(file instanceof File)) return { error: "Choose an image to upload" };
  const saved = await saveAvatar(user.id, file);
  if ("error" in saved) return { error: saved.error };
  await prisma.playerProfile.update({ where: { userId: user.id }, data: { avatarUrl: saved.url } });
  await deleteAvatar(user.id, user.avatarUrl);
  // Re-render the page (and the header and sidebar) with the saved values.
  refresh();
  return { ok: true, message: "Profile picture updated" };
}

export async function removeAvatar(): Promise<ProfileState> {
  const user = await authorize("profile.manage_own");
  if (!user) return NOT_ALLOWED;
  await prisma.playerProfile.update({ where: { userId: user.id }, data: { avatarUrl: null } });
  await deleteAvatar(user.id, user.avatarUrl);
  // Re-render the page (and the header and sidebar) with the saved values.
  refresh();
  return { ok: true, message: "Profile picture removed" };
}

/** Changes the password after re-checking the current one. Other devices are signed out; this one stays signed in. */
export async function changePassword(_previous: ProfileState, formData: FormData): Promise<ProfileState> {
  const user = await authorize("profile.manage_own");
  if (!user) return NOT_ALLOWED;
  if (!rateLimit(`password:${user.id}`, 6, 15 * 60 * 1000).allowed) return { error: "Too many attempts. Please try again in a few minutes." };
  const current = String(formData.get("currentPassword") ?? ""), next = String(formData.get("newPassword") ?? ""), confirm = String(formData.get("confirmPassword") ?? "");
  const fieldErrors: FieldErrors = {};
  const problem = passwordError(next);
  if (problem) fieldErrors.newPassword = problem;
  else if (next === current) fieldErrors.newPassword = "Choose a password different from your current one";
  if (confirm !== next) fieldErrors.confirmPassword = "Passwords do not match";
  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!account || !(await verifyPassword(current, account.passwordHash))) fieldErrors.currentPassword = "Current password is incorrect";
  if (Object.keys(fieldErrors).length) return { error: "Please correct the highlighted fields", fieldErrors };

  const updated = await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next), sessionVersion: { increment: 1 } }, select: { sessionVersion: true } });
  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
  const session = await getSession();
  session.sessionVersion = updated.sessionVersion;
  await session.save();
  return { ok: true, message: "Password changed. Other devices have been signed out." };
}

/** Ends every session for this account, including the current one. */
export async function signOutEverywhere() {
  const user = await authorize("profile.manage_own");
  if (user) await prisma.user.update({ where: { id: user.id }, data: { sessionVersion: { increment: 1 } } });
  const session = await getSession();
  session.destroy();
  redirect("/login?signedout=1");
}

/** Adds or changes the phone number used for sign-in. The number must be unique across accounts. */
export async function updatePhone(_previous: ProfileState, formData: FormData): Promise<ProfileState> {
  const user = await authorize("profile.manage_own");
  if (!user) return NOT_ALLOWED;
  const raw = String(formData.get("phone") ?? "").trim();
  const phone = normalizePhone(raw);
  if (!phone) return { error: "Please correct the highlighted fields", fieldErrors: { phone: phoneError(raw) ?? "Enter a valid phone number" } };
  if (!rateLimit(`phone:${user.id}`, 5, 60 * 60 * 1000).allowed) return { error: "Too many changes. Try again later." };
  const taken = await prisma.user.findFirst({ where: { phone, NOT: { id: user.id } }, select: { id: true } });
  if (taken) return { error: "Please correct the highlighted fields", fieldErrors: { phone: "This phone number is already used by another account" } };
  await prisma.user.update({ where: { id: user.id }, data: { phone } });
  refresh();
  return { ok: true, message: "Phone number saved. You can now sign in with it." };
}
