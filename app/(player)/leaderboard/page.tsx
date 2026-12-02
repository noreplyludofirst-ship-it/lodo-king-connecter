import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { getLeaderboard, type LeaderboardPeriod } from "@/lib/server/stats";
import { Avatar } from "@/components/ui/cards";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { EmptyState, Notice } from "@/components/ui/states";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Leaderboard" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const PERIODS: Array<{ value: LeaderboardPeriod; label: string; note: string }> = [
  { value: "all", label: "All time", note: "Every finalized match" },
  { value: "30d", label: "Last 30 days", note: "Matches finalized in the last 30 days" },
];

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const user = await requireUser();
  const [settings, params] = await Promise.all([getSettings(), searchParams]);
  const period: LeaderboardPeriod = params.period === "30d" ? "30d" : "all";
  const current = PERIODS.find((item) => item.value === period)!;

  return (
    <>
      <PageHeader title="Leaderboard" description="Ranked by wins, then win rate. Only finalized matches count, and only players with at least one count appear." />
      {!settings.leaderboard_enabled && <Notice tone="warning">The leaderboard is turned off right now.</Notice>}
      {settings.leaderboard_enabled && (
        <>
          <nav aria-label="Ranking period" className="flex flex-wrap gap-2">
            {PERIODS.map((item) => (
              <Link key={item.value} href={item.value === "all" ? "/leaderboard" : `/leaderboard?period=${item.value}`} aria-current={period === item.value ? "page" : undefined}
                className={cn("rounded-lg border px-3 py-1.5 text-sm font-medium transition", period === item.value ? "border-brand-400 bg-brand-600/20 text-mist-50" : "border-ink-700 text-mist-400 hover:text-mist-50")}>{item.label}</Link>
            ))}
          </nav>
          <Card className="overflow-hidden">
            <CardHeader title={current.label} description={current.note} />
            <RankingTable period={period} viewerId={user.id} />
          </Card>
        </>
      )}
    </>
  );
}

async function RankingTable({ period, viewerId }: { period: LeaderboardPeriod; viewerId: string }) {
  const rows = await getLeaderboard(period);
  if (rows.length === 0) return <EmptyState icon={<Trophy aria-hidden className="h-6 w-6" />} title="No rankings yet" description="The leaderboard fills in as finalized matches are recorded." />;
  return (
    <div className="overflow-x-auto">
      <Table>
        <THead><tr><Th>Rank</Th><Th>Player</Th><Th>Wins</Th><Th>Matches</Th><Th>Win rate</Th></tr></THead>
        <TBody>
          {rows.map((row) => (
            <Tr key={row.userId} className={row.userId === viewerId ? "bg-brand-600/10" : undefined}>
              <Td className="font-display text-lg font-bold text-mist-50">{row.rank}</Td>
              <Td>
                <div className="flex items-center gap-3">
                  <Avatar name={row.profile?.displayName ?? "Player"} src={row.profile?.avatarUrl} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-mist-50">{row.profile?.displayName ?? "Player"}{row.userId === viewerId && <span className="ml-2 text-xs text-brand-300">You</span>}</p>
                    <p className="truncate text-xs text-mist-500">@{row.profile?.username ?? ""}</p>
                  </div>
                </div>
              </Td>
              <Td className="font-semibold text-mist-50">{row.wins}</Td>
              <Td className="text-mist-300">{row.matchesPlayed}</Td>
              <Td className="text-mist-300">{row.winRate}%</Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </div>
  );
}
