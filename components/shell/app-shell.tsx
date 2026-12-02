"use client";
import { NotificationMenu, type MenuNotification } from "./notification-menu";
import { ThemeToggle } from "@/components/ui/theme";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Bell, ChartNoAxesColumn, ClipboardList, Flag, History, LayoutDashboard, LogOut, Menu, Palette, ScrollText, Settings, ShieldCheck, Swords, Trophy, UserRound, Users, Wallet, X, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { ROLE_LABELS, isAdminRole, type Role } from "@/lib/auth/roles";
import { Avatar } from "@/components/ui/cards";
import { Logo } from "./logo";
import { ADMIN_NAV, PLAYER_NAV, isActive, type NavItem } from "./nav";

const ICONS: Record<string, typeof Bell> = {
  dashboard: LayoutDashboard, create: Plus, matches: Swords, history: History, stats: ChartNoAxesColumn, leaderboard: Trophy, notifications: Bell, profile: UserRound,
  players: Users, reviews: ShieldCheck, disputes: Flag, transactions: Wallet, settings: Settings, audit: ScrollText, kit: Palette,
};
export type ShellUser = { displayName: string; username: string; role: Role; avatarUrl: string | null };

function NavLinks({ items, pathname, onNavigate }: { items: NavItem[]; pathname: string; onNavigate?: () => void }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const Icon = ICONS[item.icon] ?? ClipboardList;
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
              className={cn("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition", active ? "bg-brand-600/20 text-mist-50 ring-1 ring-inset ring-brand-500/40" : "text-mist-400 hover:bg-ink-800 hover:text-mist-50")}>
              <Icon aria-hidden className={cn("h-5 w-5 shrink-0", active && "text-brand-300")} />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Sidebar({ area, user, pathname, logout, onNavigate }: { area: "player" | "admin"; user: ShellUser; pathname: string; logout: ReactNode; onNavigate?: () => void }) {
  const items = area === "admin" ? ADMIN_NAV : PLAYER_NAV;
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5"><Link href={area === "admin" ? "/admin" : "/dashboard"} onClick={onNavigate}><Logo /></Link></div>
      <nav aria-label={area === "admin" ? "Admin" : "Main"} className="flex-1 overflow-y-auto px-3 py-4">
        <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-widest text-mist-500">{area === "admin" ? "Administration" : "Play"}</p>
        <NavLinks items={items} pathname={pathname} onNavigate={onNavigate} />
        {isAdminRole(user.role) && (
          <div className="mt-6 border-t border-ink-700 pt-4">
            <Link href={area === "admin" ? "/dashboard" : "/admin"} onClick={onNavigate} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-mist-400 transition hover:bg-ink-800 hover:text-mist-50">
              {area === "admin" ? <Swords aria-hidden className="h-5 w-5" /> : <ShieldCheck aria-hidden className="h-5 w-5" />}
              {area === "admin" ? "Player view" : "Admin panel"}
            </Link>
          </div>
        )}
      </nav>
      <div className="border-t border-ink-700 p-4">
        <div className="mb-3 flex items-center gap-3">
          <Avatar name={user.displayName} src={user.avatarUrl} />
          <div className="min-w-0"><p className="truncate text-sm font-semibold text-mist-50">{user.displayName}</p><p className="truncate text-xs text-mist-500">@{user.username} · {ROLE_LABELS[user.role]}</p></div>
        </div>
        {logout}
      </div>
    </div>
  );
}

/** Signed-in layout: fixed sidebar on desktop; top bar, slide-in menu and bottom tab bar on phones. */
export function AppShell({ area, user, unreadCount = 0, notifications = [], markAllRead, logoutAction, children }: { area: "player" | "admin"; user: ShellUser; unreadCount?: number; notifications?: MenuNotification[]; markAllRead?: () => Promise<unknown>; logoutAction: () => Promise<void>; children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const items = area === "admin" ? ADMIN_NAV : PLAYER_NAV;
  const title = items.find((item) => isActive(pathname, item.href))?.label ?? (area === "admin" ? "Admin" : "Dashboard");
  const logout = (
    <form action={logoutAction}>
      <button type="submit" className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-sm font-medium text-mist-400 transition hover:bg-ink-800 hover:text-mist-50"><LogOut aria-hidden className="h-4 w-4" />Log out</button>
    </form>
  );
  const tabs = items.filter((item) => item.primary).slice(0, 5);

  return (
    <div className="arena-backdrop min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-ink-700 bg-ink-900/90 backdrop-blur lg:block">
        <Sidebar area={area} user={user} pathname={pathname} logout={logout} />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="absolute inset-0 animate-fade-in bg-ink-950/75" />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] animate-fade-in border-r border-ink-700 bg-ink-900">
            <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="absolute right-3 top-3.5 rounded-lg p-2 text-mist-400 hover:bg-ink-800"><X aria-hidden className="h-5 w-5" /></button>
            <Sidebar area={area} user={user} pathname={pathname} logout={logout} onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-ink-700 bg-ink-950/85 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)} className="rounded-lg p-2 text-mist-300 hover:bg-ink-800 lg:hidden"><Menu aria-hidden className="h-5 w-5" /></button>
            <p className="truncate font-display text-base font-semibold text-mist-50">{title}</p>
            {area === "admin" && <span className="hidden rounded-full bg-gold-400/15 px-2 py-0.5 text-xs font-semibold text-gold-400 sm:inline">Admin</span>}
          </div>
          <div className="flex items-center gap-1">
            {area === "player" && (
              <NotificationMenu items={notifications} unreadCount={unreadCount} markAllRead={markAllRead ?? (async () => {})} />
            )}
            <ThemeToggle />
            <Link href="/profile" aria-label="Your profile" className="rounded-full p-1 hover:bg-ink-800"><Avatar name={user.displayName} src={user.avatarUrl} size="sm" /></Link>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          <div key={pathname} className="animate-rise space-y-6">{children}</div>
        </main>
      </div>

      <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-700 bg-ink-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((item) => {
            const Icon = ICONS[item.icon] ?? ClipboardList;
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium", active ? "text-brand-300" : "text-mist-500")}>
                  <Icon aria-hidden className="h-5 w-5" />
                  <span className="max-w-full truncate px-1">{item.label.split(" ")[0]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

/** Shown in place of the shell while the session is being checked. */
export function ShellSkeleton() {
  return (
    <div className="arena-backdrop min-h-screen" aria-busy="true" aria-label="Loading">
      <div className="fixed inset-y-0 left-0 hidden w-64 border-r border-ink-700 bg-ink-900/90 lg:block" />
      <div className="lg:pl-64">
        <div className="h-16 border-b border-ink-700" />
        <div className="mx-auto max-w-6xl space-y-6 px-4 pt-8 sm:px-6 lg:px-8">
          <div className="h-9 w-56 animate-pulse rounded-lg bg-ink-700/70" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-ink-800" />)}</div>
          <div className="h-64 animate-pulse rounded-2xl bg-ink-800" />
        </div>
      </div>
    </div>
  );
}
