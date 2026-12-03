/* Roles and permissions (PRD section 2). Pure module: shared by server, browser and tests. */

export const ROLES = ["PLAYER", "ADMIN", "SUPER_ADMIN"] as const;
export type Role = (typeof ROLES)[number];
export const ACCOUNT_STATUSES = ["ACTIVE", "RESTRICTED", "SUSPENDED"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const PERMISSIONS = [
  "profile.manage_own",
  "match.create", "match.join", "match.submit_result", "match.dispute",
  "admin.access",
  "admin.players.manage", "admin.matches.manage", "admin.evidence.review", "admin.disputes.resolve",
  "admin.settings.manage", "admin.pricing.manage", "admin.reports.view",
  "super.admins.manage", "super.permissions.manage", "super.global_settings.manage", "super.audit.view",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const PLAYER: Permission[] = ["profile.manage_own", "match.create", "match.join", "match.submit_result", "match.dispute"];
const ADMIN: Permission[] = [...PLAYER, "admin.access", "admin.players.manage", "admin.matches.manage", "admin.evidence.review", "admin.disputes.resolve", "admin.settings.manage", "admin.pricing.manage", "admin.reports.view"];
const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  PLAYER: new Set(PLAYER),
  ADMIN: new Set(ADMIN),
  SUPER_ADMIN: new Set(PERMISSIONS),
};

export const isRole = (value: unknown): value is Role => typeof value === "string" && (ROLES as readonly string[]).includes(value);
export const isAdminRole = (role: Role) => role === "ADMIN" || role === "SUPER_ADMIN";
export const ROLE_LABELS: Record<Role, string> = { PLAYER: "Player", ADMIN: "Admin", SUPER_ADMIN: "Super admin" };

/**
 * Whether an account may perform an action.
 * Suspended accounts can do nothing. Restricted accounts keep read access and their profile, but cannot
 * take part in matches. Admin permissions always require an active account.
 */
export function can(account: { role: Role; status: AccountStatus }, permission: Permission) {
  if (account.status === "SUSPENDED") return false;
  if (!ROLE_PERMISSIONS[account.role].has(permission)) return false;
  if (account.status === "RESTRICTED") return permission === "profile.manage_own";
  return true;
}

/** Path prefixes that require a signed-in user; the proxy and the layouts both enforce this. */
export const PROTECTED_PREFIXES = ["/dashboard", "/create", "/matches", "/history", "/stats", "/leaderboard", "/notifications", "/profile", "/wallet", "/admin"];
/** Pages for signed-out visitors; signed-in users are sent to their dashboard instead. */
export const GUEST_ONLY_PATHS = ["/login", "/register", "/forgot-password", "/reset-password"];
export const isProtectedPath = (pathname: string) => PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

/** Only same-site relative paths are accepted as a post-login destination (prevents open redirects). */
export function safeRedirectPath(value: unknown, fallback = "/dashboard") {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.includes("://")) return fallback;
  return value;
}
