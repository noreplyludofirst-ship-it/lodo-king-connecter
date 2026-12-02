import "server-only";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { getSettings } from "./settings";
import type { CurrentUser } from "./auth";
import { lockMatch, readRules } from "./matches";
import { deleteEvidenceFiles, saveEvidenceFile } from "./evidence";
import { detectImageType, detectVideoType } from "@/lib/validation";
import { recognizeText } from "./ocr";
import { verifyEvidence, type PlayerNames } from "@/lib/verification";
import { notifyAdmins } from "./notify";
import { MATCH_CODE_PATTERN, normalizeMatchCode } from "@/lib/ids";
import { outcomeFor, RESULT_CHOICES, resultBlocker, resultDeadlineFor, type ResultChoice } from "@/lib/match-rules";

export type SubmitInput = { choice: string; screenshot: File | null; video: File | null };
export type SubmitOutcome = { ok: true; code: string } | { ok: false; error: string };
const MB = 1024 * 1024;

/**
 * One player submits the match result with a screenshot and optional video.
 * Every rule is checked here under the match lock: participant, status, deadline, duplicates, file type and size.
 */
export async function submitResult(user: CurrentUser, rawCode: string, input: SubmitInput, now: Date = new Date()): Promise<SubmitOutcome> {
  const fail = (error: string): SubmitOutcome => ({ ok: false, error });
  const code = normalizeMatchCode(rawCode);
  if (!MATCH_CODE_PATTERN.test(code)) return fail("Match not found");
  if (user.status !== "ACTIVE") return fail("Your account cannot submit results right now");
  if (!RESULT_CHOICES.includes(input.choice as ResultChoice)) return fail("Choose who won, or a draw");

  const settings = await getSettings();
  const shot = input.screenshot;
  if (!shot || shot.size === 0) return fail("Upload a screenshot of the final result");
  if (shot.size > settings.evidence_max_screenshot_mb * MB) return fail(`The screenshot must be ${settings.evidence_max_screenshot_mb} MB or smaller`);
  const shotBytes = new Uint8Array(await shot.arrayBuffer());
  const shotType = detectImageType(shotBytes);
  if (!shotType) return fail("The screenshot must be a PNG, JPG or WebP image");

  let video: { bytes: Uint8Array; type: "mp4" | "webm"; size: number } | null = null;
  if (input.video && input.video.size > 0) {
    if (input.video.size > settings.evidence_max_video_mb * MB) return fail(`The video must be ${settings.evidence_max_video_mb} MB or smaller`);
    const bytes = new Uint8Array(await input.video.arrayBuffer());
    const type = detectVideoType(bytes);
    if (!type) return fail("The video must be an MP4 or WebM file");
    video = { bytes, type, size: input.video.size };
  }

  // Automatic checks run before the match lock is taken, so slow OCR never holds it.
  const match = await prisma.match.findUnique({
    where: { code },
    select: { players: { select: { slot: true, gameName: true, user: { select: { profile: { select: { displayName: true } } } } } } },
  });
  if (!match) return fail("Match not found");
  const players: PlayerNames[] = match.players.map((player) => ({ slot: player.slot as 1 | 2, platformName: player.user.profile?.displayName ?? "", gameName: player.gameName }));
  const declaredWinnerSlot = input.choice === "PLAYER1_WIN" ? 1 : input.choice === "PLAYER2_WIN" ? 2 : null;
  const ocr = await recognizeText(shotBytes);
  const reusedCount = await prisma.matchEvidence.count({ where: { sha256: createHash("sha256").update(shotBytes).digest("hex"), match: { code: { not: code } } } });
  const verification = verifyEvidence({
    text: ocr?.text ?? "", ocrConfidence: ocr?.confidence ?? null, sizeBytes: shot.size, players, declaredWinnerSlot, reusedElsewhere: reusedCount > 0,
  });

  const written: string[] = [];
  try {
    return await prisma.$transaction(async (tx): Promise<SubmitOutcome> => {
      const locked = await lockMatch(tx, code);
      if (!locked) return fail("Match not found");
      const full = await tx.match.findUnique({ where: { id: locked.id }, select: { startedAt: true, resultDeadlineAt: true, rules: true } });
      const rules = readRules(full?.rules ?? {});
      const deadline = full?.startedAt ? resultDeadlineFor(full.startedAt, rules.matchDurationMinutes, rules.resultDeadlineMinutes) : null;
      const blocked = resultBlocker({ ...locked, startedAt: full?.startedAt ?? null, resultDeadlineAt: full?.resultDeadlineAt ?? null }, user.id, now, deadline);
      if (blocked) return fail(blocked);

      const choice = input.choice as ResultChoice;
      const { outcome, winnerId } = outcomeFor(choice, locked.players);
      const screenshotPath = await saveEvidenceFile(locked.id, shotBytes, shotType);
      written.push(screenshotPath);
      const evidence: Prisma.MatchEvidenceCreateWithoutResultInput[] = [{
        match: { connect: { id: locked.id } }, uploadedBy: { connect: { id: user.id } }, kind: "SCREENSHOT", storagePath: screenshotPath, ocrText: ocr?.text ?? null,
        mimeType: `image/${shotType === "jpg" ? "jpeg" : shotType}`, sizeBytes: BigInt(shot.size), sha256: createHash("sha256").update(shotBytes).digest("hex"),
      }];
      if (video) {
        const videoPath = await saveEvidenceFile(locked.id, video.bytes, video.type);
        written.push(videoPath);
        evidence.push({
          match: { connect: { id: locked.id } }, uploadedBy: { connect: { id: user.id } }, kind: "VIDEO", storagePath: videoPath,
          mimeType: `video/${video.type}`, sizeBytes: BigInt(video.size), sha256: createHash("sha256").update(video.bytes).digest("hex"),
        });
      }

      await tx.matchResult.create({
        data: {
          matchId: locked.id, submittedById: user.id, declaredOutcome: outcome, declaredWinnerId: winnerId, submittedAt: now, verificationStatus: verification.status === "PASSED" ? "PASSED" : "NEEDS_REVIEW",
          verificationDetails: { ...verification.details, flags: verification.flags, verifiedAutomatically: true } as Prisma.InputJsonValue, verifiedAt: verification.status === "PASSED" ? now : null,
          evidence: { create: evidence },
        },
      });
      // IN_PROGRESS -> AWAITING_RESULT -> AWAITING_VERIFICATION (each step is checked by the database).
      await tx.match.update({ where: { id: locked.id }, data: { status: "AWAITING_RESULT", resultDeadlineAt: deadline } });
      await tx.match.update({ where: { id: locked.id }, data: { status: "AWAITING_VERIFICATION" } });
      // Every result needs a human decision on the winner. Automatic checks only assist the reviewer.
      const nextStatus = "UNDER_ADMIN_REVIEW";
      await tx.match.update({ where: { id: locked.id }, data: { status: nextStatus } });
      await tx.matchAuditLog.create({ data: { matchId: locked.id, actorId: user.id, action: "result_submitted", fromStatus: "IN_PROGRESS", toStatus: nextStatus, details: { outcome, evidenceCount: evidence.length, verification: verification.status, flags: verification.flags } } });
      await tx.notification.create({ data: { userId: user.id, type: "result_submitted_self", title: "Result sent for confirmation", body: "An admin confirms the winner. Your opponent can report the result during review.", link: `/matches/${code}/result` } });
      await notifyAdmins(tx, `Result needs a decision: ${code}`, verification.flags.length ? `Automatic checks flagged: ${verification.flags.join(", ")}.` : "Automatic checks found no issues. An admin must still confirm the winner.", `/admin/reviews/${code}`);
      const opponent = locked.players.find((player) => player.userId !== user.id);
      if (opponent) {
        await tx.notification.create({ data: { userId: opponent.userId, type: "result_submitted", title: `${user.displayName} submitted the result`, body: "Open the match to see the submitted result and evidence.", link: `/matches/${code}/result` } });
      }
      return { ok: true, code };
    });
  } catch (caught) {
    await deleteEvidenceFiles(written);
    // The unique result per match is the last line of defence against duplicate submissions.
    if (caught instanceof Prisma.PrismaClientKnownRequestError && caught.code === "P2002") return fail("A result has already been submitted for this match");
    throw caught;
  }
}
