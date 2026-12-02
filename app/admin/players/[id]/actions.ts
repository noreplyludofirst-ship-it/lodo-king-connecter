"use server";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/server/auth";
import { changeAccount } from "@/lib/server/players";
import { ACCOUNT_ACTIONS, type AccountAction } from "@/lib/admin-rules";

export type AccountState = { error?: string; ok?: boolean };

export async function accountAction(playerId: string, action: string, reason: string): Promise<AccountState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session has ended. Sign in again." };
  if (!(ACCOUNT_ACTIONS as readonly string[]).includes(action)) return { error: "Unknown action" };
  const result = await changeAccount(user, playerId, action as AccountAction, reason);
  if (!result.ok) return { error: result.error };
  refresh();
  return { ok: true };
}
