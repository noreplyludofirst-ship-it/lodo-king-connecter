"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/server/prisma";
import { getSession } from "@/lib/server/session";
import { DUMMY_HASH, verifyPassword } from "@/lib/server/password";
import { clearRateLimit, rateLimit } from "@/lib/server/rate-limit";
import { safeRedirectPath } from "@/lib/auth/roles";
import { Prisma } from "@prisma/client";
import { hashPassword } from "@/lib/server/password";
import { getSettings } from "@/lib/server/settings";
import { emailLayout, sendMail } from "@/lib/server/mail";
import { RESET_TOKEN_MINUTES, createPasswordResetToken, findValidResetToken } from "@/lib/server/tokens";
import { newPlayerCode } from "@/lib/ids";
import { site } from "@/lib/site";
import { emailError, normalizeEmail, normalizeName, normalizePhone, normalizeUsername, passwordError, phoneError, registrationErrors, type FieldErrors } from "@/lib/validation";

const clientIp = async () => (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
const appUrl = () => (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");

export type LoginState = { error?: string; email?: string };

/** Signs a user in with email and password. */
export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  // The sign-in field takes an email address or a phone number.
  const typed = String(formData.get("email") ?? "").trim();
  const isEmail = typed.includes("@");
  const email = isEmail ? normalizeEmail(typed) : "";
  const phone = isEmail ? null : normalizePhone(typed);
  const password = String(formData.get("password") ?? "");
  const requested = String(formData.get("next") ?? "").trim();
  if (!typed || (isEmail && emailError(email)) || (!isEmail && !phone) || password.length < 1 || password.length > 200) return { error: "Enter your email or phone number and password", email: typed };

  const identifier = isEmail ? email : phone!;
  const key = `login:${await clientIp()}:${identifier}`;
  const limit = rateLimit(key, 8, 10 * 60 * 1000);
  if (!limit.allowed) return { error: `Too many attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minute(s).`, email };

  const user = await prisma.user.findUnique({ where: isEmail ? { email } : { phone: phone! }, select: { id: true, role: true, passwordHash: true, status: true, sessionVersion: true, profile: { select: { userId: true } } } });
  // Always run one hash comparison so the response time does not reveal whether the email exists.
  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !user.profile || !valid) return { error: isEmail ? "Incorrect email or password" : "Incorrect phone number or password", email: typed };
  if (user.status === "SUSPENDED") return { error: "This account has been suspended. Contact support if you think this is a mistake.", email };

  const session = await getSession();
  session.userId = user.id;
  session.sessionVersion = user.sessionVersion;
  await session.save();
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  clearRateLimit(key);
  // A link that asked for a page (for example a match invitation) goes there; otherwise players start on Create game and admins on the admin overview.
  const landing = user.role === "PLAYER" ? "/create" : "/admin";
  redirect(requested ? safeRedirectPath(requested, landing) : landing);
}

export async function logout() {
  const session = await getSession();
  session.destroy();
  redirect("/login");
}

/* ---------- Registration ---------- */

export type RegisterState = { error?: string; fieldErrors?: FieldErrors; values?: { email: string; phone: string; username: string; displayName: string } };

/** Creates a player account (never an admin), signs the new player in and opens their dashboard. */
export async function register(_previous: RegisterState, formData: FormData): Promise<RegisterState> {
  const values = {
    email: normalizeEmail(String(formData.get("email") ?? "")),
    phone: String(formData.get("phone") ?? "").trim(),
    username: normalizeUsername(String(formData.get("username") ?? "")),
    displayName: normalizeName(String(formData.get("displayName") ?? "")),
  };
  const password = String(formData.get("password") ?? ""), confirmPassword = String(formData.get("confirmPassword") ?? "");
  const fieldErrors: FieldErrors = registrationErrors({ ...values, password, confirmPassword });
  const phoneValue = normalizePhone(values.phone);
  const phoneProblem = phoneError(values.phone);
  if (phoneProblem) fieldErrors.phone = phoneProblem;
  if (Object.keys(fieldErrors).length) return { error: "Please correct the highlighted fields", fieldErrors, values };

  const settings = await getSettings();
  if (!settings.registration_enabled || settings.maintenance_mode) return { error: "New registrations are closed at the moment. Please try again later.", values };
  const limit = rateLimit(`register:${await clientIp()}`, 5, 60 * 60 * 1000);
  if (!limit.allowed) return { error: "Too many accounts created from this connection. Please try again later.", values };

  const taken = await prisma.user.findFirst({ where: { OR: [{ email: values.email }, { phone: phoneValue! }, { profile: { username: values.username } }] }, select: { email: true, phone: true } });
  if (taken && taken.phone === phoneValue) return { error: "Please correct the highlighted fields", values, fieldErrors: { phone: "An account with this phone number already exists. Sign in instead." } };
  if (taken) return { error: "Please correct the highlighted fields", values, fieldErrors: taken.email === values.email ? { email: "An account with this email already exists. Sign in instead." } : { username: "This username is taken" } };

  const passwordHash = await hashPassword(password);
  let created: { id: string; sessionVersion: number } | null = null;
  // The player ID is random; on the rare chance it already exists, try again with a new one.
  for (let attempt = 0; attempt < 5 && !created; attempt++) {
    try {
      created = await prisma.user.create({
        data: { email: values.email, phone: phoneValue, passwordHash, lastLoginAt: new Date(), profile: { create: { username: values.username, displayName: values.displayName, playerCode: newPlayerCode() } }, statistics: { create: {} } },
        select: { id: true, sessionVersion: true },
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      const target = JSON.stringify(error.meta?.target ?? "");
      // Someone registered the same email or username at the same moment.
      if (target.includes("email")) return { error: "Please correct the highlighted fields", values, fieldErrors: { email: "An account with this email already exists. Sign in instead." } };
      if (target.includes("username")) return { error: "Please correct the highlighted fields", values, fieldErrors: { username: "This username is taken" } };
    }
  }
  if (!created) return { error: "Could not create your account. Please try again.", values };

  const session = await getSession();
  session.userId = created.id;
  session.sessionVersion = created.sessionVersion;
  await session.save();
  // A new player who arrived from a match invitation goes back to it; everyone else gets the welcome dashboard.
  redirect(safeRedirectPath(formData.get("next"), "/create?welcome=1"));
}

/* ---------- Password reset ---------- */

export type ForgotState = { sent?: boolean; error?: string; email?: string };

/** Emails a reset link. The response is the same whether or not the email belongs to an account. */
export async function requestPasswordReset(_previous: ForgotState, formData: FormData): Promise<ForgotState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  if (emailError(email)) return { error: "Enter a valid email address", email };
  const ip = await clientIp();
  if (!rateLimit(`forgot:ip:${ip}`, 6, 15 * 60 * 1000).allowed) return { error: "Too many requests. Please try again in a few minutes.", email };

  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, status: true } });
  // At most three links per account per hour, and none for suspended accounts.
  if (user && user.status !== "SUSPENDED" && rateLimit(`forgot:user:${user.id}`, 3, 60 * 60 * 1000).allowed) {
    const token = await createPasswordResetToken(user.id);
    const link = `${appUrl()}/reset-password?token=${token}`;
    const intro = `Someone asked to reset the password for your ${site.name} account. Use the button below to choose a new password.`;
    const footer = `This link works once and expires in ${RESET_TOKEN_MINUTES} minutes. If this was not you, ignore this email and your password stays the same.`;
    await sendMail({
      to: email,
      subject: `Reset your ${site.name} password`,
      text: `${intro}\n\n${link}\n\n${footer}`,
      html: emailLayout({ brand: site.name, heading: "Reset your password", intro, buttonLabel: "Choose a new password", buttonUrl: link, footer }),
    });
  }
  return { sent: true };
}

export type ResetState = { error?: string; fieldErrors?: FieldErrors };

/** Sets a new password from a valid reset link, and signs the account out everywhere. */
export async function resetPassword(_previous: ResetState, formData: FormData): Promise<ResetState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? ""), confirmPassword = String(formData.get("confirmPassword") ?? "");
  const fieldErrors: FieldErrors = {};
  const problem = passwordError(password);
  if (problem) fieldErrors.password = problem;
  if (confirmPassword !== password) fieldErrors.confirmPassword = "Passwords do not match";
  if (Object.keys(fieldErrors).length) return { error: "Please correct the highlighted fields", fieldErrors };
  if (!rateLimit(`reset:${await clientIp()}`, 10, 15 * 60 * 1000).allowed) return { error: "Too many attempts. Please try again in a few minutes." };

  const found = await findValidResetToken(token);
  if (!found) return { error: "This reset link is invalid or has expired. Request a new one." };
  const passwordHash = await hashPassword(password);
  // Mark the token used only if it is still unused, so the same link cannot be used twice at the same moment.
  const done = await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({ where: { id: found.id, usedAt: null }, data: { usedAt: new Date() } });
    if (claimed.count !== 1) return false;
    await tx.user.update({ where: { id: found.userId }, data: { passwordHash, sessionVersion: { increment: 1 } } });
    await tx.passwordResetToken.deleteMany({ where: { userId: found.userId, usedAt: null } });
    return true;
  });
  if (!done) return { error: "This reset link has already been used. Request a new one." };
  const session = await getSession();
  session.destroy();
  redirect("/login?reset=1");
}
