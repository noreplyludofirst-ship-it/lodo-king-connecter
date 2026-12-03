import "server-only";
import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import type { CurrentUser } from "./auth";
import { can } from "@/lib/auth/roles";
import { detectImageType, isUuid } from "@/lib/validation";
import { deleteEvidenceFiles, saveEvidenceFile } from "./evidence";
import { payoutPreview } from "@/lib/payout";

type Tx = Prisma.TransactionClient;

const fail = (error: string) => ({ ok: false as const, error });
type Outcome = { ok: true; id?: string } | { ok: false; error: string };
const MAX_PROOF = 2 * 1024 * 1024;

function amountValue(raw: unknown) {
  const text = String(raw ?? "").trim();
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(text)) return null;
  const amount = Number(text);
  return Number.isFinite(amount) && amount >= 1 && amount <= 10000 ? amount : null;
}

export async function walletOverview(userId: string) {
  const [sum, entries, deposits, payouts] = await Promise.all([
    prisma.demoWalletEntry.aggregate({ where: { userId }, _sum: { amount: true } }),
    prisma.demoWalletEntry.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 25 }),
    prisma.demoDepositRequest.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.demoPayoutRequest.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  return { balance: Number(sum._sum.amount ?? 0), entries, deposits, payouts };
}

export async function createDemoDeposit(user: CurrentUser, rawAmount: unknown): Promise<Outcome> {
  if (user.status !== "ACTIVE") return fail("Your account cannot request demo credits right now");
  const amount = amountValue(rawAmount);
  if (amount === null) return fail("Enter an amount from 1 to 10,000 with up to two decimals");
  const reference = `DEMO-${randomBytes(5).toString("hex").toUpperCase()}`;
  const request = await prisma.demoDepositRequest.create({ data: { userId: user.id, amount, reference }, select: { id: true } });
  return { ok: true, id: request.id };
}

export async function submitDemoProof(user: CurrentUser, rawId: string, file: File): Promise<Outcome> {
  if (!isUuid(rawId)) return fail("Deposit request not found");
  if (user.status !== "ACTIVE") return fail("Your account cannot submit proof right now");
  if (!(file instanceof File) || file.size < 1 || file.size > MAX_PROOF) return fail("Choose a screenshot smaller than 2 MB");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const extension = detectImageType(bytes);
  if (!extension) return fail("Upload a PNG, JPG or WebP screenshot");
  const request = await prisma.demoDepositRequest.findFirst({ where: { id: rawId, userId: user.id }, select: { id: true, status: true, proofStoragePath: true } });
  if (!request || request.status !== "PENDING") return fail("This deposit request is no longer pending");
  if (request.proofStoragePath) return fail("A screenshot has already been submitted for this request");
  const proofStoragePath = await saveEvidenceFile(request.id, bytes, extension);
  try {
    const saved = await prisma.demoDepositRequest.updateMany({ where: { id: request.id, userId: user.id, status: "PENDING", proofStoragePath: null }, data: { proofStoragePath } });
    if (saved.count !== 1) {
      await deleteEvidenceFiles([proofStoragePath]);
      return fail("This deposit request changed. Refresh and try again.");
    }
    return { ok: true };
  } catch (error) {
    await deleteEvidenceFiles([proofStoragePath]);
    throw error;
  }
}

export async function reviewDemoDeposit(admin: CurrentUser, rawId: string, decision: "APPROVE" | "REJECT", note: string): Promise<Outcome> {
  if (!can(admin, "admin.players.manage")) return fail("You are not allowed to review demo credits");
  if (!isUuid(rawId)) return fail("Deposit request not found");
  const cleaned = note.trim().slice(0, 500);
  if (decision === "REJECT" && cleaned.length < 5) return fail("Add a short reason for rejecting this request");
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM demo_deposit_requests WHERE id = ${rawId}::uuid FOR UPDATE`;
    if (!rows.length) return fail("Deposit request not found");
    const request = await tx.demoDepositRequest.findUnique({ where: { id: rawId }, select: { id: true, userId: true, amount: true, status: true, proofStoragePath: true } });
    if (!request || request.status !== "PENDING") return fail("This request has already been reviewed");
    if (decision === "APPROVE" && !request.proofStoragePath) return fail("The player must upload a demo receipt before approval");
    const now = new Date();
    await tx.demoDepositRequest.update({ where: { id: request.id }, data: { status: decision === "APPROVE" ? "APPROVED" : "REJECTED", reviewedById: admin.id, reviewedAt: now, reviewNote: cleaned || null } });
    if (decision === "APPROVE") await tx.demoWalletEntry.create({ data: { userId: request.userId, type: "DEMO_DEPOSIT", amount: request.amount, reference: `demo-deposit:${request.id}`, description: `Approved demo credit request ${request.id}` } });
    await tx.adminAction.create({ data: { adminId: admin.id, action: `demo_deposit_${decision.toLowerCase()}`, targetType: "demo_deposit", targetId: request.id, reason: cleaned || null, details: { amount: Number(request.amount), credited: decision === "APPROVE" } } });
    return { ok: true } as const;
  });
}

export async function grantDemoCredits(admin: CurrentUser, targetId: string, rawAmount: unknown, reason: string): Promise<Outcome> {
  if (!can(admin, "admin.players.manage")) return fail("You are not allowed to grant demo credits");
  if (!isUuid(targetId)) return fail("Player not found");
  const amount = amountValue(rawAmount);
  if (amount === null) return fail("Enter an amount from 1 to 10,000 with up to two decimals");
  const cleaned = reason.trim().slice(0, 500);
  if (cleaned.length < 5) return fail("Write a reason of at least 5 characters");
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT id FROM users WHERE id = ${targetId}::uuid FOR UPDATE`;
    const target = await tx.user.findUnique({ where: { id: targetId }, select: { id: true, role: true } });
    if (!target || target.role !== "PLAYER" || target.id === admin.id) return fail("Player not found");
    const id = randomBytes(12).toString("hex");
    await tx.demoWalletEntry.create({ data: { userId: target.id, type: "ADMIN_CREDIT", amount, reference: `admin-credit:${id}`, description: cleaned } });
    await tx.adminAction.create({ data: { adminId: admin.id, action: "demo_wallet_credit", targetType: "user", targetId, reason: cleaned, details: { amount } } });
    return { ok: true } as const;
  });
}

export async function listDemoDeposits() {
  return prisma.demoDepositRequest.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { user: { select: { id: true, profile: { select: { displayName: true, username: true } } } } } });
}

export async function createDemoPayout(user: CurrentUser, rawAmount: unknown): Promise<Outcome> {
  if (user.status !== "ACTIVE") return fail("Your account cannot request demo payouts right now");
  const amount = amountValue(rawAmount);
  if (amount === null) return fail("Enter an amount from 1 to 10,000 with up to two decimals");
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT id FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
    const total = await tx.demoWalletEntry.aggregate({ where: { userId: user.id }, _sum: { amount: true } });
    if (Number(total._sum.amount ?? 0) < amount) return fail("Your demo wallet does not have enough credits");
    const request = await tx.demoPayoutRequest.create({ data: { userId: user.id, amount }, select: { id: true } });
    await tx.demoWalletEntry.create({ data: { userId: user.id, type: "PAYOUT", amount: -amount, reference: `demo-payout:${request.id}`, description: `Credits reserved for simulated payout ${request.id}` } });
    return { ok: true, id: request.id } as const;
  });
}

export async function reviewDemoPayout(admin: CurrentUser, rawId: string, decision: "APPROVE" | "REJECT", note: string): Promise<Outcome> {
  if (!can(admin, "admin.players.manage")) return fail("You are not allowed to review demo payouts");
  if (!isUuid(rawId)) return fail("Payout request not found");
  const cleaned = note.trim().slice(0, 500);
  if (decision === "REJECT" && cleaned.length < 5) return fail("Add a short reason for rejecting this request");
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM demo_payout_requests WHERE id = ${rawId}::uuid FOR UPDATE`;
    if (!rows.length) return fail("Payout request not found");
    const request = await tx.demoPayoutRequest.findUnique({ where: { id: rawId }, select: { id: true, userId: true, amount: true, status: true } });
    if (!request || request.status !== "PENDING") return fail("This request has already been reviewed");
    const now = new Date();
    await tx.demoPayoutRequest.update({ where: { id: request.id }, data: { status: decision === "APPROVE" ? "APPROVED" : "REJECTED", reviewedById: admin.id, reviewedAt: now, reviewNote: cleaned || null } });
    if (decision === "REJECT") await tx.demoWalletEntry.create({ data: { userId: request.userId, type: "ADMIN_CREDIT", amount: request.amount, reference: `demo-payout-reversal:${request.id}`, description: `Rejected simulated payout ${request.id}; reserved credits returned` } });
    await tx.adminAction.create({ data: { adminId: admin.id, action: `demo_payout_${decision.toLowerCase()}`, targetType: "demo_payout", targetId: request.id, reason: cleaned || null, details: { amount: Number(request.amount), simulated: true } } });
    return { ok: true } as const;
  });
}

export async function listDemoPayouts() {
  return prisma.demoPayoutRequest.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { user: { select: { id: true, profile: { select: { displayName: true, username: true } } } } } });
}

export async function listDemoDepositsAndPayouts() {
  const [deposits, payouts] = await Promise.all([listDemoDeposits(), listDemoPayouts()]);
  return { deposits, payouts };
}

/** Locks the user's wallet and reserves the match stake before a player occupies a seat. */
export async function reserveDemoMatchStake(tx: Tx, userId: string, matchId: string, stake: number) {
  await tx.$executeRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
  const total = await tx.demoWalletEntry.aggregate({ where: { userId }, _sum: { amount: true } });
  if (Number(total._sum.amount ?? 0) < stake) return "Not enough demo credits. Add credits to your demo wallet before creating or joining this match.";
  await tx.demoWalletEntry.create({ data: { userId, type: "MATCH_STAKE", amount: -stake, reference: `match-entry:${matchId}:${userId}`, description: `Demo stake reserved for match ${matchId}` } });
  return null;
}

/** Credits a refund or simulated prize exactly once after an admin finalizes the match. */
export async function settleDemoMatch(tx: Tx, matchId: string, players: Array<{ userId: string }>, stake: number, winnerId: string | null, refund: boolean) {
  const playerIds = players.map((player) => player.userId);
  const entries = await tx.demoWalletEntry.findMany({ where: { userId: { in: playerIds }, reference: { startsWith: `match-entry:${matchId}:` } }, select: { userId: true, amount: true } });
  if (refund) {
    for (const entry of entries) await tx.demoWalletEntry.create({ data: { userId: entry.userId, type: "MATCH_REFUND", amount: Number(entry.amount) * -1, reference: `match-refund:${matchId}:${entry.userId}`, description: `Demo stake returned for match ${matchId}` } });
    return;
  }
  if (!winnerId || !entries.length) return;
  const prize = payoutPreview(stake).winner;
  await tx.demoWalletEntry.create({ data: { userId: winnerId, type: "MATCH_PRIZE", amount: prize, reference: `match-prize:${matchId}`, description: `Simulated demo prize for match ${matchId}` } });
}

export async function refundDemoMatchPlayer(tx: Tx, matchId: string, userId: string) {
  const entry = await tx.demoWalletEntry.findUnique({ where: { reference: `match-entry:${matchId}:${userId}` }, select: { amount: true } });
  if (!entry) return;
  await tx.demoWalletEntry.create({ data: { userId, type: "MATCH_REFUND", amount: Number(entry.amount) * -1, reference: `match-refund:${matchId}:${userId}`, description: `Demo stake returned for match ${matchId}` } });
}
