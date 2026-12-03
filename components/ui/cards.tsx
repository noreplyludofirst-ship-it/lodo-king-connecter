import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { Card } from "./card";
import { MatchStatusBadge } from "./badge";
import type { MatchStatus } from "@/lib/matches";

const accents = { brand: "bg-brand-500/15 text-brand-300", gold: "bg-gold-400/15 text-gold-400", green: "bg-token-green/15 text-token-green", red: "bg-token-red/15 text-token-red", blue: "bg-token-blue/15 text-token-blue", neutral: "bg-ink-700 text-mist-300" };
export type Accent = keyof typeof accents;

/** Dashboard figure: one number with a label and optional hint. */
export function StatCard({ label, value, hint, icon, accent = "brand" }: { label: string; value: string | number; hint?: string; icon: ReactNode; accent?: Accent }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-mist-400">{label}</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-mist-50">{value}</p>
          {hint && <p className="mt-1 text-xs text-mist-500">{hint}</p>}
        </div>
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", accents[accent])}>{icon}</div>
      </div>
    </Card>
  );
}

export function Avatar({ name, src, size = "md", accent = "brand" }: { name: string; src?: string | null; size?: "sm" | "md" | "lg"; accent?: Accent }) {
  const initials = name.trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "?";
  const sizes = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-16 w-16 text-xl" };
  // Player-supplied images are shown with a plain <img>: they come from arbitrary hosts and need no optimisation here.
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt="" className={cn("shrink-0 rounded-full object-cover", sizes[size])} />;
  return <div aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-full font-bold", sizes[size], accents[accent])}>{initials}</div>;
}

export type PlayerSummary = { displayName: string; username: string; gameName: string | null; avatarUrl?: string | null };

/** Player card: who they are here, and what they are called in the external game. */
export function PlayerCard({ player, slot, tag, className }: { player: PlayerSummary | null; slot?: 1 | 2; tag?: ReactNode; className?: string }) {
  const accent: Accent = slot === 2 ? "blue" : "red";
  if (!player) {
    return (
      <div className={cn("flex min-w-0 items-center gap-3 rounded-xl border border-dashed border-ink-600 p-3", className)}>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-dashed border-ink-500 text-mist-500">?</div>
        <div className="min-w-0"><p className="truncate text-sm font-semibold text-mist-300">Waiting for opponent</p><p className="text-xs text-mist-500">{slot ? `Player ${slot}` : "Open slot"}</p></div>
      </div>
    );
  }
  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-ink-700 bg-ink-900 p-3", className)}>
      <Avatar name={player.displayName} src={player.avatarUrl} accent={accent} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-mist-50">{player.displayName}</p>
        <p className="truncate text-xs text-mist-400">@{player.username}</p>
        {/* The game name is how opponents find each other, so it is never cut short. */}
        {player.gameName && <p className="mt-1 break-words text-xs text-mist-300">In game: <span className="font-semibold text-mist-50">{player.gameName}</span></p>}
      </div>
      {tag}
    </div>
  );
}

export type MatchSummary = { code: string; status: MatchStatus; createdAt: Date; entryFee?: string | null; players: Array<PlayerSummary | null> };

/** Match card used in lists: ID, status and the two players. */
export function MatchCard({ match, href }: { match: MatchSummary; href?: string }) {
  const body = (
    <Card className={cn("p-4 transition", href && "hover:border-brand-500/50 hover:shadow-glow")}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-mist-500">Match ID</p>
          <p className="font-display text-lg font-bold tracking-widest text-mist-50">{match.code}</p>
        </div>
        <MatchStatusBadge status={match.status} />
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
        <PlayerCard player={match.players[0] ?? null} slot={1} />
        <span className="text-center text-xs font-bold uppercase tracking-widest text-mist-500">vs</span>
        <PlayerCard player={match.players[1] ?? null} slot={2} />
      </div>
      <div className="mt-4 flex items-center justify-between text-xs text-mist-500">
        <time dateTime={match.createdAt.toISOString()}>{match.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</time>
        <span className="flex items-center gap-1">{match.entryFee ? `Pool ${match.entryFee}` : "Free match"}{href && <ChevronRight aria-hidden className="h-4 w-4" />}</span>
      </div>
    </Card>
  );
  return href ? <Link href={href} className="block rounded-2xl">{body}</Link> : body;
}

