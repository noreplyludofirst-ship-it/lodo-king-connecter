import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import type { CurrentUser } from "./auth";
import { lockMatch, readRules } from "./matches";
import { getSettings } from "./settings";
import { deleteEvidenceFiles, saveEvidenceFile } from "./evidence";
import { notifyAdmins, notifyUser } from "./notify";
import { detectImageType } from "@/lib/validation";
import { MATCH_CODE_PATTERN, normalizeMatchCode } from "@/lib/ids";
import { DISPUTE_REASONS, disputeBlocker, OPEN_DISPUTE_STATUSES } from "@/lib/match-rules";
import { createHash } from "node:crypto";

export type DisputeOutcome = { ok: true; code: string } | { ok: false; error: string };
const MB = 1024 * 1024;

/** The opponent reports the submitted result. The match is held for an admin; nothing is paid or completed meanwhile. */
export async function reportResult(
  user: CurrentUser, rawCode: string, input: { reason: string; explanation: string; screenshot: File | null }, now: Date = new Date(),
): Promise<DisputeOutcome> {
  const fail = (error: string): DisputeOutcome => ({ ok: false, error });
  const code = normalizeMatchCode(rawCode);
  if (!MATCH_CODE_PATTERN.test(code)) return fail("Match not found");
  if (user.status !== "ACTIVE") return fail("Your account cannot report results right now");
  if (!(DISPUTE_REASONS as readonly string[]).includes(input.reason)) return fail("Choose a reason for the report");
  const explanation = input.explanation.trim();
  if (explanation.length < 10) return fail("Explain the problem in at least 10 characters");
  if (explanation.length > 1000) return fail("Keep the explanation under 1000 characters");

  const settings = await getSettings();
  let bytes: Uint8Array | null = null;
  let type: "png" | "jpg" | "webp" | null = null;
  if (input.screenshot && input.screenshot.size > 0) {
    if (input.screenshot.size > settings.evidence_max_screenshot_mb * MB) return fail(`The screenshot must be ${settings.evidence_max_screenshot_mb} MB or smaller`);
    bytes = new Uint8Array(await input.screenshot.arrayBuffer());
    type = detectImageType(bytes);
    if (!type) return fail("The screenshot must be a PNG, JPG or WebP image");
  }

  const written: string[] = [];
  try {
    return await prisma.$transaction(async (tx): Promise<DisputeOutcome> => {
      const locked = await lockMatch(tx, code);
      if (!locked) return fail("Match not found");
      const result = await tx.matchResult.findUnique({ where: { matchId: locked.id }, select: { submittedById: true, submittedAt: true } });
      const open = await tx.matchDispute.count({ where: { matchId: locked.id, status: { in: [...OPEN_DISPUTE_STATUSES] } } });
      const full = await tx.match.findUnique({ where: { id: locked.id }, select: { rules: true } });
      const windowMinutes = readRules(full?.rules ?? {}).disputeDeadlineMinutes;
      const blocked = disputeBlocker(locked, result, user.id, now, windowMinutes, open > 0);
      if (blocked) return fail(blocked);

      const dispute = await tx.matchDispute.create({
        data: { matchId: locked.id, raisedById: user.id, reason: input.reason as (typeof DISPUTE_REASONS)[number], explanation, status: "SUBMITTED" },
      });
      if (bytes && type) {
        const path = await saveEvidenceFile(locked.id, bytes, type);
        written.push(path);
        await tx.matchEvidence.create({
          data: {
            matchId: locked.id, disputeId: dispute.id, uploadedById: user.id, kind: "SCREENSHOT", storagePath: path,
            mimeType: `image/${type === "jpg" ? "jpeg" : type}`, sizeBytes: BigInt(input.screenshot!.size), sha256: createHash("sha256").update(bytes).digest("hex"),
          },
        });
      }
      // The result is already with an admin; the report is added to that review.
      await tx.matchAuditLog.create({ data: { matchId: locked.id, actorId: user.id, action: "result_reported", fromStatus: "UNDER_ADMIN_REVIEW", toStatus: "UNDER_ADMIN_REVIEW", details: { disputeId: dispute.id, reason: input.reason } } });
      await notifyAdmins(tx, `Result reported: ${code}`, `Reason: ${input.reason.replace(/_/g, " ").toLowerCase()}.`, `/admin/reviews/${code}`);
      await notifyUser(tx, user.id, "dispute_filed", "Report filed", "An admin will review the result and your report.", `/matches/${code}/result`);
      if (result) await notifyUser(tx, result.submittedById, "result_reported", "Your result was reported", "Your opponent reported the result. An admin will review it.", `/matches/${code}/result`);
      return { ok: true, code };
    });
  } catch (caught) {
    await deleteEvidenceFiles(written);
    if (caught instanceof Prisma.PrismaClientKnownRequestError && caught.code === "P2002") return fail("A report is already open for this match");
    throw caught;
  }
}

/** A player adds evidence to a report that an admin has asked for more evidence on. */
export async function addDisputeEvidence(user: CurrentUser, disputeId: string, screenshot: File): Promise<DisputeOutcome> {
  const fail = (error: string): DisputeOutcome => ({ ok: false, error });
  if (user.status !== "ACTIVE") return fail("Your account cannot add evidence right now");
  const settings = await getSettings();
  if (screenshot.size === 0) return fail("Choose a screenshot to upload");
  if (screenshot.size > settings.evidence_max_screenshot_mb * MB) return fail(`The screenshot must be ${settings.evidence_max_screenshot_mb} MB or smaller`);
  const bytes = new Uint8Array(await screenshot.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) return fail("The screenshot must be a PNG, JPG or WebP image");
  const dispute = await prisma.matchDispute.findUnique({ where: { id: disputeId }, select: { id: true, status: true, matchId: true, match: { select: { code: true, players: { select: { userId: true } } } } } });
  if (!dispute) return fail("Report not found");
  if (!dispute.match.players.some((player) => player.userId === user.id)) return fail("Only the two players in this match can add evidence");
  if (dispute.status !== "EVIDENCE_REQUESTED") return fail("No additional evidence has been requested for this report");
  const path = await saveEvidenceFile(dispute.matchId, bytes, type);
  try {
    await prisma.$transaction(async (tx) => {
      await tx.matchEvidence.create({
        data: {
          matchId: dispute.matchId, disputeId: dispute.id, uploadedById: user.id, kind: "SCREENSHOT", storagePath: path,
          mimeType: `image/${type === "jpg" ? "jpeg" : type}`, sizeBytes: BigInt(screenshot.size), sha256: createHash("sha256").update(bytes).digest("hex"),
        },
      });
      await tx.matchDispute.update({ where: { id: dispute.id }, data: { status: "UNDER_REVIEW" } });
      await tx.matchAuditLog.create({ data: { matchId: dispute.matchId, actorId: user.id, action: "dispute_evidence_added", details: { disputeId: dispute.id } } });
      await notifyAdmins(tx, `Additional evidence added: ${dispute.match.code}`, "A player added the evidence that was requested.", `/admin/reviews/${dispute.match.code}`);
    });
  } catch (caught) {
    await deleteEvidenceFiles([path]);
    throw caught;
  }
  return { ok: true, code: dispute.match.code };
}
