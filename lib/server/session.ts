import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getIronSession, type SessionOptions } from "iron-session";

export const SESSION_COOKIE = "arena_session";
/** Only identifiers are kept in the cookie. Role and status are always read from the database. */
export type SessionData = { userId?: string; sessionVersion?: number };

const password = process.env.SESSION_PASSWORD ?? "";
if (process.env.NODE_ENV === "production" && password.length < 32) {
  throw new Error("SESSION_PASSWORD must be set to a random string of at least 32 characters");
}

export const sessionOptions: SessionOptions = {
  cookieName: SESSION_COOKIE,
  password: password.length >= 32 ? password : "development-only-session-password-change-me-please",
  ttl: 60 * 60 * 24 * 7,
  cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" },
};

/** The encrypted, tamper-proof session cookie. Writable only in Server Actions and Route Handlers. */
export async function getSession() {
  // Marks the request as dynamic first. Unsealing the cookie reads the clock, which Next.js only allows at request time.
  await connection();
  return getIronSession<SessionData>(await cookies(), sessionOptions);
}
