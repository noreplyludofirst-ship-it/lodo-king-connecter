"use server";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/server/auth";
import { createDemoDeposit, createDemoPayout, submitDemoProof } from "@/lib/server/demo-wallet";

export async function createDemoDepositAction(amount: string) {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session has ended. Sign in again." };
  const result = await createDemoDeposit(user, amount);
  return result.ok ? { id: result.id } : { error: result.error };
}

export async function createDemoPayoutAction(amount: string) {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session has ended. Sign in again." };
  const result = await createDemoPayout(user, amount);
  if (!result.ok) return { error: result.error };
  refresh();
  return { ok: true };
}

export async function submitDemoProofAction(id: string, formData: FormData) {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session has ended. Sign in again." };
  const file = formData.get("proof");
  if (!(file instanceof File)) return { error: "Choose a demo receipt screenshot" };
  const result = await submitDemoProof(user, id, file);
  if (!result.ok) return { error: result.error };
  refresh();
  return { ok: true };
}
