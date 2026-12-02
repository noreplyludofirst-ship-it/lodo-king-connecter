"use server";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/server/auth";
import { adminCancelMatch, closeDispute, decideResult, setDisputeStatus } from "@/lib/server/review";
import type { ResultChoice } from "@/lib/match-rules";

export type ReviewState = { error?: string; ok?: boolean };
const SIGNED_OUT: ReviewState = { error: "Your session has ended. Sign in again." };

export async function decideResultAction(code: string, decision: "APPROVE" | "REJECT", note: string, chosen: string): Promise<ReviewState> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  const result = await decideResult(user, code, decision, note, chosen);
  if (!result.ok) return { error: result.error };
  refresh();
  return { ok: true };
}

export async function disputeStatusAction(disputeId: string, status: "UNDER_REVIEW" | "EVIDENCE_REQUESTED", note: string): Promise<ReviewState> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  const result = await setDisputeStatus(user, disputeId, status, note);
  if (!result.ok) return { error: result.error };
  refresh();
  return { ok: true };
}

export async function closeDisputeAction(disputeId: string, action: "RESOLVE" | "REJECT", outcome: ResultChoice | "VOID", note: string): Promise<ReviewState> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  const result = await closeDispute(user, disputeId, action, outcome, note);
  if (!result.ok) return { error: result.error };
  refresh();
  return { ok: true };
}

export async function cancelMatchAction(code: string, note: string): Promise<ReviewState> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  const result = await adminCancelMatch(user, code, note);
  if (!result.ok) return { error: result.error };
  refresh();
  return { ok: true };
}
