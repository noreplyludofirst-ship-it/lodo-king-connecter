import { NextResponse, type NextRequest } from "next/server";
import { isProtectedPath } from "@/lib/auth/roles";

const SESSION_COOKIE = "arena_session";

/**
 * Runs before page requests. Visitors without a session cookie never reach a protected page.
 * This is a fast first gate only: every layout and server action verifies the session, the account
 * status and the role against the database.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isProtectedPath(pathname) && !request.cookies.has(SESSION_COOKIE)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/matches/:path*", "/history/:path*", "/stats/:path*", "/leaderboard/:path*", "/notifications/:path*", "/profile/:path*", "/admin/:path*"],
};
