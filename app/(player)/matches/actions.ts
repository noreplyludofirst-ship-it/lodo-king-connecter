"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/server/auth";
import { cancelMatch, createMatch, joinMatch, leaveMatch, setReadiness, startMatch, submitRoomCode } from "@/lib/server/matches";
import { rateLimit } from "@/lib/server/rate-limit";

export type MatchActionState = { error?: string; code?: string };
const SIGNED_OUT: MatchActionState = { error: "Your session has ended. Sign in again." };

/** Creates a match for the signed-in player at the chosen price pool and opens its lobby. */
export async function createMatchAction(pool: string): Promise<MatchActionState> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  if (!rateLimit(`match-create:${user.id}`, 10, 60 * 60 * 1000).allowed) return { error: "You have created too many matches in the last hour. Please try again later." };
  const result = await createMatch(user, pool);
  if (!result.ok) return { error: result.error };
  redirect(`/matches/${result.code}`);
}

/** Joins the match whose ID was typed into the form (or passed from an invitation link), then opens its lobby. */
export async function joinMatchAction(_previous: MatchActionState, formData: FormData): Promise<MatchActionState> {
  const user = await getCurrentUser();
  const code = String(formData.get("code") ?? "").trim().slice(0, 40);
  if (!user) return SIGNED_OUT;
  // Also slows down anyone trying to guess match IDs.
  if (!rateLimit(`match-join:${user.id}`, 20, 10 * 60 * 1000).allowed) return { error: "Too many attempts. Please wait a few minutes and try again.", code };
  const result = await joinMatch(user, code);
  if (!result.ok) return { error: result.error, code };
  redirect(`/matches/${result.code}`);
}

export async function cancelMatchAction(code: string): Promise<MatchActionState> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  const result = await cancelMatch(user, String(code));
  if (!result.ok) return { error: result.error };
  refresh();
  return {};
}

export async function leaveMatchAction(code: string): Promise<MatchActionState> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  const result = await leaveMatch(user, String(code));
  if (!result.ok) return { error: result.error };
  redirect("/matches?left=1");
}

/** Marks the signed-in player ready (or takes it back) in the lobby. */
export async function setReadinessAction(code: string, ready: boolean): Promise<MatchActionState> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  const result = await setReadiness(user, String(code), ready);
  if (!result.ok) return { error: result.error };
  refresh();
  return {};
}

/** Called when the countdown reaches zero. The server decides whether the match really starts. */
export async function startMatchAction(code: string): Promise<MatchActionState> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  const result = await startMatch(user, String(code));
  if (!result.ok) return { error: result.error };
  refresh();
  return {};
}

/** The host enters the game room code (once, within 3 minutes of the guest joining). */
export async function submitRoomCodeAction(code: string, roomCode: string): Promise<MatchActionState> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  const result = await submitRoomCode(user, String(code), String(roomCode));
  if (!result.ok) return { error: result.error };
  refresh();
  return {};
}
