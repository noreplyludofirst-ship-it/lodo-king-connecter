/** Navigation for the two areas of the app. `milestone` marks sections whose features arrive later. */
export type NavItem = { href: string; label: string; icon: string; primary?: boolean };

export const PLAYER_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", primary: true },
  { href: "/create", label: "Create game", icon: "create", primary: true },
  { href: "/matches", label: "Matches", icon: "matches", primary: true },
  { href: "/history", label: "History", icon: "history", primary: true },
  { href: "/stats", label: "Statistics", icon: "stats" },
  { href: "/leaderboard", label: "Leaderboard", icon: "leaderboard", primary: true },
  { href: "/notifications", label: "Notifications", icon: "notifications" },
  { href: "/wallet", label: "Demo wallet", icon: "transactions" },
  { href: "/profile", label: "Profile", icon: "profile", primary: true },
];

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: "dashboard", primary: true },
  { href: "/admin/players", label: "Players", icon: "players", primary: true },
  { href: "/admin/matches", label: "Matches", icon: "matches", primary: true },
  { href: "/admin/reviews", label: "Evidence review", icon: "reviews", primary: true },
  { href: "/admin/disputes", label: "Disputes", icon: "disputes", primary: true },
  { href: "/admin/transactions", label: "Transactions", icon: "transactions" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
  { href: "/admin/audit", label: "Audit log", icon: "audit" },
  { href: "/admin/ui-kit", label: "UI kit", icon: "kit" },
];

/** A nav item is active on its own page and on pages beneath it (but "/admin" is not active for "/admin/players"). */
export function isActive(pathname: string, href: string) {
  if (href === "/admin" || href === "/dashboard") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
