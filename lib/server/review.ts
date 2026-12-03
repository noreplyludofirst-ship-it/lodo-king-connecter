import "server-only";
import { prisma } from "./prisma";
import type { CurrentUser } from "./auth";
import { can, type Permission } from "@/lib/auth/roles";
import { lockMatch } from "./matches";
import { notifyUser } from "./notify";
import { adminCancelBlocker, outcomeFor, OPEN_DISPUTE_STATUSES, RESULT_CHOICES, type ResultChoice } from "@/lib/match-rules";
import { settleDemoMatch } from "./demo-wallet";

export type ReviewOutcome = { ok: true } | { ok: false; error: string };
const REVIEW_PERMISSION: Permission = "admin.evidence.review";
const DISPUTE_PERMISSION: Permission = "admin.disputes.resolve";

const needNote = (note: string) => (note.trim().length >= 5 ? null : "Write a note of at least 5 characters explaining the decision");

async function audit(tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], admin: CurrentUser, matchId: string, action: string, fromStatus: string | null, toStatus: string | null, details: Record<string, unknown>) {
  await tx.matchAuditLog.create({ data: { matchId, actorId: admin.id, action, fromStatus: fromStatus as never, toStatus: toStatus as never, details: details as never } });
  await tx.adminAction.create({ data: { adminId: admin.id, action, targetType: "match", targetId: matchId, reason: typeof details.note === "string" ? details.note : null, details: details as never } });
}

/** Approve or reject a result that is under admin review. Approving never overrides an open dispute. */
export async function decideResult(admin: CurrentUser, rawCode: string, decision: "APPROVE" | "REJECT", note: string, chosen?: string): Promise<ReviewOutcome> {
  if (!can(admin, REVIEW_PERMISSION)) return { ok: false, error: "You are not allowed to review results" };
  const noteError = needNote(note);
  if (noteError) return { ok: false, error: noteError };
  if (decision === "APPROVE" && !(RESULT_CHOICES as readonly string[]).includes(chosen ?? "")) return { ok: false, error: "Choose who won, or a draw, before approving" };
  return prisma.$transaction(async (tx) => {
    const match = await lockMatch(tx, rawCode.toUpperCase());
    if (!match) return { ok: false, error: "Match not found" } as ReviewOutcome;
    if (match.status !== "UNDER_ADMIN_REVIEW") return { ok: false, error: "This result is not waiting for admin review" } as ReviewOutcome;
    const openDisputes = await tx.matchDispute.count({ where: { matchId: match.id, status: { in: [...OPEN_DISPUTE_STATUSES] } } });
    if (openDisputes > 0) return { ok: false, error: "Resolve the open report before deciding on this result" } as ReviewOutcome;
    const result = await tx.matchResult.findUnique({ where: { matchId: match.id }, select: { declaredOutcome: true, verificationStatus: true } });
    if (!result) return { ok: false, error: "No result has been submitted" } as ReviewOutcome;
    const now = new Date();
    if (decision === "APPROVE") {
      // The admin's choice is the final result, not the player's claim.
      const { outcome: finalOutcome, winnerId } = outcomeFor(chosen as ResultChoice, match.players);
      await settleDemoMatch(tx, match.id, match.players, Number(match.entryFee), winnerId, finalOutcome === "DRAW");
      await tx.match.update({ where: { id: match.id }, data: { status: "COMPLETED", completedAt: now } });
      await tx.matchResult.update({ where: { matchId: match.id }, data: { finalOutcome, finalWinnerId: winnerId, finalizedAt: now, finalizedById: admin.id, verificationStatus: result.verificationStatus === "PASSED" && finalOutcome === result.declaredOutcome ? "PASSED" : "OVERRIDDEN" } });
      await audit(tx, admin, match.id, "result_approved", "UNDER_ADMIN_REVIEW", "COMPLETED", { note, submittedOutcome: result.declaredOutcome, finalOutcome });
      for (const player of match.players) await notifyUser(tx, player.userId, "result_final", "Match result approved", note, `/matches/${match.code}/result`);
    } else {
      await settleDemoMatch(tx, match.id, match.players, Number(match.entryFee), null, true);
      await tx.match.update({ where: { id: match.id }, data: { status: "CANCELLED", cancelledAt: now, cancelReason: `Result rejected by admin: ${note}` } });
      await tx.matchResult.update({ where: { matchId: match.id }, data: { finalOutcome: "VOID", finalizedAt: now, finalizedById: admin.id, verificationStatus: "OVERRIDDEN" } });
      await audit(tx, admin, match.id, "result_rejected", "UNDER_ADMIN_REVIEW", "CANCELLED", { note });
      for (const player of match.players) await notifyUser(tx, player.userId, "result_rejected", "Match result rejected", note, `/matches/${match.code}`);
    }
    return { ok: true } as ReviewOutcome;
  });
}

/** Moves a report along: under review, or evidence requested from both players. */
export async function setDisputeStatus(admin: CurrentUser, disputeId: string, status: "UNDER_REVIEW" | "EVIDENCE_REQUESTED", note: string): Promise<ReviewOutcome> {
  if (!can(admin, DISPUTE_PERMISSION)) return { ok: false, error: "You are not allowed to handle reports" };
  const noteError = needNote(note);
  if (noteError) return { ok: false, error: noteError };
  const dispute = await prisma.matchDispute.findUnique({ where: { id: disputeId }, select: { matchId: true, status: true, match: { select: { code: true } } } });
  if (!dispute) return { ok: false, error: "Report not found" };
  return prisma.$transaction(async (tx) => {
    const locked = await lockMatch(tx, dispute.match.code);
    if (!locked) return { ok: false, error: "Match not found" } as ReviewOutcome;
    const current = await tx.matchDispute.findUnique({ where: { id: disputeId }, select: { status: true, raisedById: true } });
    if (!current || !(OPEN_DISPUTE_STATUSES as readonly string[]).includes(current.status)) return { ok: false, error: "This report is already closed" } as ReviewOutcome;
    if (status === "UNDER_REVIEW" && current.status !== "SUBMITTED") return { ok: false, error: "Only a new report can be put under review" } as ReviewOutcome;
    await tx.matchDispute.update({ where: { id: disputeId }, data: { status } });
    await audit(tx, admin, locked.id, status === "UNDER_REVIEW" ? "dispute_under_review" : "dispute_evidence_requested", null, null, { disputeId, note, from: current.status, to: status });
    if (status === "EVIDENCE_REQUESTED") {
      for (const player of locked.players) await notifyUser(tx, player.userId, "dispute_evidence", "More evidence requested", note, `/matches/${locked.code}/result`);
    }
    return { ok: true } as ReviewOutcome;
  });
}

/** Closes a report. Resolving sets the final outcome (or voids the match); rejecting keeps the submitted result. */
export async function closeDispute(admin: CurrentUser, disputeId: string, action: "RESOLVE" | "REJECT", outcome: ResultChoice | "VOID", note: string): Promise<ReviewOutcome> {
  if (!can(admin, DISPUTE_PERMISSION)) return { ok: false, error: "You are not allowed to resolve reports" };
  const noteError = needNote(note);
  if (noteError) return { ok: false, error: noteError };
  const dispute = await prisma.matchDispute.findUnique({ where: { id: disputeId }, select: { match: { select: { code: true } } } });
  if (!dispute) return { ok: false, error: "Report not found" };
  return prisma.$transaction(async (tx) => {
    const match = await lockMatch(tx, dispute.match.code);
    if (!match) return { ok: false, error: "Match not found" } as ReviewOutcome;
    if (match.status !== "UNDER_ADMIN_REVIEW") return { ok: false, error: "This match is not under review" } as ReviewOutcome;
    const current = await tx.matchDispute.findUnique({ where: { id: disputeId }, select: { status: true, matchId: true } });
    if (!current || !(OPEN_DISPUTE_STATUSES as readonly string[]).includes(current.status)) return { ok: false, error: "This report is already closed" } as ReviewOutcome;
    const result = await tx.matchResult.findUnique({ where: { matchId: match.id }, select: { declaredOutcome: true, submittedById: true } });
    if (!result) return { ok: false, error: "No result has been submitted" } as ReviewOutcome;
    const now = new Date();
    // Both actions need the admin's own choice of winner (or void); the player's claim is never final on its own.
    const finalChoice: ResultChoice | "VOID" = outcome;
    await tx.matchDispute.update({ where: { id: disputeId }, data: { status: action === "REJECT" ? "REJECTED" : "RESOLVED", resolution: note, resolvedById: admin.id, resolvedAt: now } });
    if (finalChoice === "VOID") {
      await settleDemoMatch(tx, match.id, match.players, Number(match.entryFee), null, true);
      await tx.match.update({ where: { id: match.id }, data: { status: "CANCELLED", cancelledAt: now, cancelReason: `Voided by admin: ${note}` } });
      await tx.matchResult.update({ where: { matchId: match.id }, data: { finalOutcome: "VOID", finalizedAt: now, finalizedById: admin.id, verificationStatus: "OVERRIDDEN" } });
    } else {
      const { outcome: stored, winnerId } = outcomeFor(finalChoice, match.players);
      await settleDemoMatch(tx, match.id, match.players, Number(match.entryFee), winnerId, stored === "DRAW");
      await tx.match.update({ where: { id: match.id }, data: { status: "COMPLETED", completedAt: now } });
      await tx.matchResult.update({ where: { matchId: match.id }, data: { finalOutcome: stored, finalWinnerId: winnerId, finalizedAt: now, finalizedById: admin.id, verificationStatus: "OVERRIDDEN" } });
    }
    await audit(tx, admin, match.id, action === "REJECT" ? "dispute_rejected" : "dispute_resolved", "UNDER_ADMIN_REVIEW", finalChoice === "VOID" ? "CANCELLED" : "COMPLETED", { disputeId, note, submittedOutcome: result.declaredOutcome, finalOutcome: finalChoice });
    for (const player of match.players) await notifyUser(tx, player.userId, "dispute_closed", action === "REJECT" ? "Report rejected" : "Report resolved", note, `/matches/${match.code}/result`);
    return { ok: true } as ReviewOutcome;
  });
}

/** An admin cancels a match. Open reports are closed, a submitted result is voided, and both players are told why. */
export async function adminCancelMatch(admin: CurrentUser, rawCode: string, note: string): Promise<ReviewOutcome> {
  if (!can(admin, "admin.matches.manage")) return { ok: false, error: "You are not allowed to cancel matches" };
  const noteError = needNote(note);
  if (noteError) return { ok: false, error: noteError };
  return prisma.$transaction(async (tx) => {
    const match = await lockMatch(tx, rawCode.toUpperCase());
    if (!match) return { ok: false, error: "Match not found" } as ReviewOutcome;
    const blocked = adminCancelBlocker(match.status);
    if (blocked) return { ok: false, error: blocked } as ReviewOutcome;
    const now = new Date();
    const from = match.status;
    await settleDemoMatch(tx, match.id, match.players, Number(match.entryFee), null, true);
    await tx.matchDispute.updateMany({ where: { matchId: match.id, status: { in: [...OPEN_DISPUTE_STATUSES] } }, data: { status: "REJECTED", resolution: `Match cancelled by admin: ${note}`, resolvedById: admin.id, resolvedAt: now } });
    await tx.match.update({ where: { id: match.id }, data: { status: "CANCELLED", cancelledAt: now, cancelledById: admin.id, cancelReason: `Cancelled by admin: ${note}` } });
    const result = await tx.matchResult.findUnique({ where: { matchId: match.id }, select: { id: true } });
    if (result) await tx.matchResult.update({ where: { matchId: match.id }, data: { finalOutcome: "VOID", finalizedAt: now, finalizedById: admin.id, verificationStatus: "OVERRIDDEN" } });
    await audit(tx, admin, match.id, "match_cancelled_by_admin", from, "CANCELLED", { note });
    for (const player of match.players) await notifyUser(tx, player.userId, "match_cancelled", "Match cancelled by an admin", note, `/matches/${match.code}`);
    return { ok: true } as ReviewOutcome;
  });
}
