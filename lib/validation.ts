/* Input rules shared by forms and server actions. Pure module, also covered by tests. */

export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RESERVED = new Set(["admin", "administrator", "superadmin", "support", "system", "moderator", "ludoking", "ludo_king", "official"]);

export const normalizeUsername = (value: string) => value.trim().toLowerCase();
export const normalizeEmail = (value: string) => value.trim().toLowerCase();

export function usernameError(value: string) {
  const username = normalizeUsername(value);
  if (!USERNAME_PATTERN.test(username)) return "Username must be 3–20 characters: lowercase letters, numbers or underscores";
  if (RESERVED.has(username)) return "This username is not available";
  return null;
}
export function emailError(value: string) {
  const email = normalizeEmail(value);
  return email.length <= 254 && EMAIL_PATTERN.test(email) ? null : "Enter a valid email address";
}
export function passwordError(value: string) {
  if (value.length < 8) return "Password must be at least 8 characters";
  if (value.length > 72) return "Password must be 72 characters or fewer";
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return "Password must contain a letter and a number";
  return null;
}
export function displayNameError(value: string) {
  const name = normalizeName(value);
  return name.length >= 2 && name.length <= 40 ? null : "Display name must be 2–40 characters";
}
/** Collapses runs of spaces and trims, so "  Ace   King " and "Ace King" are the same name. */
export const normalizeName = (value: string) => value.replace(/\s+/g, " ").trim();

/**
 * The player's name inside the external game. Stored separately from the platform username.
 * Game names are free-form (spaces, capitals, symbols), so only length and invisible characters are checked.
 */
export function gameNameError(value: string, required = false) {
  const name = normalizeName(value);
  if (name === "") return required ? "Enter your game name" : null;
  if (name.length < 2 || name.length > 30) return "Game name must be 2–30 characters";
  if (/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060\ufeff]/.test(value)) return "Game name contains characters that cannot be used";
  return null;
}

/** When a name that changes at most once every `cooldownDays` may next be changed (null = now). */
export function nextChangeAt(lastChangedAt: Date | null | undefined, cooldownDays: number, now: Date = new Date()) {
  if (!lastChangedAt || cooldownDays <= 0) return null;
  const next = new Date(lastChangedAt.getTime() + cooldownDays * 86400000);
  return next > now ? next : null;
}

/* Profile pictures: type is decided from the file's first bytes, never from its name or the browser's claim. */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export function detectImageType(bytes: Uint8Array): "png" | "jpg" | "webp" | null {
  const starts = (signature: number[], offset = 0) => signature.every((byte, index) => bytes[offset + index] === byte);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (starts([0xff, 0xd8, 0xff])) return "jpg";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  return null;
}

export type FieldErrors = Record<string, string>;
export function registrationErrors(input: { email: string; password: string; confirmPassword?: string; username: string; displayName: string }) {
  const errors: FieldErrors = {};
  if (input.confirmPassword !== undefined && input.confirmPassword !== input.password) errors.confirmPassword = "Passwords do not match";
  const checks: Array<[string, string | null]> = [["email", emailError(input.email)], ["password", passwordError(input.password)], ["username", usernameError(input.username)], ["displayName", displayNameError(input.displayName)]];
  for (const [field, message] of checks) if (message) errors[field] = message;
  return errors;
}

/** Detects a video by its content: MP4 (ISO base media) or WebM (Matroska). Returns null for anything else. */
export function detectVideoType(bytes: Uint8Array): "mp4" | "webm" | null {
  const ascii = (offset: number, text: string) => text.split("").every((char, index) => bytes[offset + index] === char.charCodeAt(0));
  if (ascii(4, "ftyp")) return "mp4";
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "webm";
  return null;
}

/** A UUID in the standard 8-4-4-4-12 form. Used before any database lookup so bad URLs never reach the database. */
export const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** A YYYY-MM-DD date that really exists (rejects 2026-13-45 and similar). Returns the date at UTC midnight, or null. */
export function parseIsoDay(value: string | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

/**
 * Turns a typed phone number into international form. Spaces, dashes and brackets are ignored.
 * A 10-digit number with no country code is treated as an Indian mobile number (+91). Returns null when it cannot be a phone number.
 */
export function normalizePhone(value: string): string | null {
  const compact = value.trim().replace(/[\s\-().]/g, "");
  if (/^\d{10}$/.test(compact)) return `+91${compact}`;
  if (/^\+\d{8,15}$/.test(compact)) return compact;
  return null;
}
export const phoneError = (value: string) => (normalizePhone(value) ? null : "Enter a valid phone number, for example 9876543210 or +44 20 7946 0958");
