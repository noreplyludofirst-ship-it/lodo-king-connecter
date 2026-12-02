import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./prisma";

export const RESET_TOKEN_MINUTES = 30;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Creates a single-use reset token for the user and cancels any earlier unused ones. Returns the raw token (never stored). */
export async function createPasswordResetToken(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId, usedAt: null } }),
    prisma.passwordResetToken.create({ data: { userId, tokenHash: hash(token), expiresAt: new Date(Date.now() + RESET_TOKEN_MINUTES * 60000) } }),
  ]);
  return token;
}

/** The user a token belongs to, if it exists, is unused and has not expired. */
export async function findValidResetToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hash(token) }, select: { id: true, userId: true, expiresAt: true, usedAt: true } });
  return row && !row.usedAt && row.expiresAt > new Date() ? row : null;
}
