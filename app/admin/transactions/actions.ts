"use server";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/server/auth";
import { grantDemoCredits, reviewDemoDeposit, reviewDemoPayout } from "@/lib/server/demo-wallet";

export async function reviewDemoDepositAction(id: string, decision: "APPROVE" | "REJECT", note: string) {
  const admin = await getCurrentUser();
  if (!admin) return { error: "Your session has ended. Sign in again." };
  const result = await reviewDemoDeposit(admin, id, decision, note);
  if (!result.ok) return { error: result.error };
  refresh();
  return { ok: true };
}

export async function reviewDemoPayoutAction(id: string, decision: "APPROVE" | "REJECT", note: string) {
  const admin = await getCurrentUser();
  if (!admin) return { error: "Your session has ended. Sign in again." };
  const result = await reviewDemoPayout(admin, id, decision, note);
  if (!result.ok) return { error: result.error };
  refresh();
  return { ok: true };
}

export async function grantDemoCreditsAction(playerId: string, amount: string, reason: string) {
  const admin = await getCurrentUser();
  if (!admin) return { error: "Your session has ended. Sign in again." };
  const result = await grantDemoCredits(admin, playerId, amount, reason);
  if (!result.ok) return { error: result.error };
  refresh();
  return { ok: true };
}
