import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, Clock3, Flag, Percent, Swords, Trophy } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { getPlayerStats, listHistory } from "@/lib/server/stats";
import { outcomeLabel } from "@/lib/stats";
import { StatCard } from "@/components/ui/cards";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";

export const metadata: Metadata = { title: "Statistics" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;

function summary(s: Awaited<ReturnType<typeof getPlayerStats>>) {
  if (s.matchesPlayed === 0) return "No finalized matches yet. Your statistics appear once a result is final.";
  const parts = [`You have ${s.wins} win${s.wins === 1 ? "" : "s"} from ${s.matchesPlayed} finalized match${s.matchesPlayed === 1 ? "" : "es"} (${s.winRate}% win rate).`];
  if (s.pending > 0) parts.push(`${s.pending} match${s.pending === 1 ? " is" : "es are"} still in progress or being decided.`);
  if (s.disputed > 0) parts.push(`${s.disputed} match${s.disputed === 1 ? " has" : "es have"} a report; those are held until an admin decides.`);
  return parts.join(" ");
}

export default async function StatsPage() {
  const user = await requireUser();
  const [stats, recent] = await Promise.all([getPlayerStats(user.id), listHistory(user.id, { filter: "all", query: "", page: 1 })]);
  const latest = recent.rows.slice(0, 5);

  return (
    <>
      <PageHeader title="Statistics" description="Calculated from your finalized matches only. Held or disputed results are not counted." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Matches played" value={stats.matchesPlayed} hint="Finalized" icon={<Swords aria-hidden className="h-5 w-5" />} accent="brand" />
        <StatCard label="Wins" value={stats.wins} icon={<Trophy aria-hidden className="h-5 w-5" />} accent="gold" />
        <StatCard label="Losses" value={stats.losses} icon={<Flag aria-hidden className="h-5 w-5" />} accent="red" />
        <StatCard label="Win rate" value={`${stats.winRate}%`} hint={`${stats.draws} draw${stats.draws === 1 ? "" : "s"}`} icon={<Percent aria-hidden className="h-5 w-5" />} accent="green" />
        <StatCard label="Pending" value={stats.pending} hint="Not final yet" icon={<Clock3 aria-hidden className="h-5 w-5" />} accent="blue" />
        <StatCard label="Disputed" value={stats.disputed} hint="Held for review" icon={<BarChart3 aria-hidden className="h-5 w-5" />} accent="red" />
      </div>

      <Card>
        <CardHeader title="Performance summary" />
        <p className="p-5 text-sm leading-relaxed text-mist-300">{summary(stats)}</p>
      </Card>

      <Card>
        <CardHeader title="Recent matches" description="Your five most recent matches." action={<Link href="/history" className="text-sm font-semibold text-brand-300 hover:text-brand-200">All matches →</Link>} />
        {latest.length === 0 ? <EmptyState title="No matches yet" description="Your recent matches will show here." /> : (
          <ul className="divide-y divide-ink-700">
            {latest.map((match) => {
              const me = match.players.find((player) => player.userId === user.id);
              const opponent = match.players.find((player) => player.userId !== user.id)?.user.profile;
              return (
                <li key={match.code}>
                  <Link href={`/history/${match.code}`} className="flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-ink-800/60">
                    <div className="min-w-0">
                      <p className="font-display font-bold tracking-[0.15em] text-mist-50">{match.code}</p>
                      <p className="truncate text-sm text-mist-400">vs {opponent?.displayName ?? "waiting for opponent"}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {match.result?.finalOutcome ? <Badge tone="success">{outcomeLabel(match.result.finalOutcome, me?.slot ?? null)}</Badge> : <Badge tone="info">{match.status.replace(/_/g, " ").toLowerCase()}</Badge>}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
