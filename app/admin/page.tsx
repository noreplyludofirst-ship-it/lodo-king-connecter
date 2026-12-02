import type { Metadata } from "next";
import { Ban, CircleCheck, Flag, ShieldCheck, Swords, UserCheck, Users, Activity } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { getSettings } from "@/lib/server/settings";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { Badge, MatchStatusBadge } from "@/components/ui/badge";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/cards";
import { EmptyState, Notice } from "@/components/ui/states";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";

export const metadata: Metadata = { title: "Admin overview" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const day = (date: Date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function AdminOverviewPage() {
  await requireAdmin();
  const [players, activePlayers, statusGroups, disputes, reviews, recentPlayers, recentMatches, settings] = await Promise.all([
    prisma.user.count({ where: { role: "PLAYER" } }),
    prisma.user.count({ where: { role: "PLAYER", status: "ACTIVE" } }),
    prisma.match.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.match.count({ where: { disputes: { some: { status: { in: ["SUBMITTED", "UNDER_REVIEW", "EVIDENCE_REQUESTED"] } } } } }),
    prisma.matchResult.count({ where: { finalizedAt: null, verificationStatus: { in: ["PENDING", "NEEDS_REVIEW"] } } }),
    prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, role: true, status: true, createdAt: true, profile: { select: { username: true, displayName: true } } } }),
    prisma.match.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, code: true, status: true, createdAt: true, _count: { select: { players: true } } } }),
    getSettings(),
  ]);
  const count = (...statuses: string[]) => statusGroups.filter((group) => statuses.includes(group.status)).reduce((sum, group) => sum + group._count._all, 0);
  const totalMatches = statusGroups.reduce((sum, group) => sum + group._count._all, 0);
  const completed = count("COMPLETED"), cancelled = count("CANCELLED");

  return (
    <>
      <PageHeader title="Admin overview" description="Live counts from the database. Management tools for each area arrive in Milestones 8 to 10." />
      {!settings.real_money_enabled && <Notice>Real-money features (entry fees, prizes, payouts) are switched off. Financial figures stay hidden until they are enabled after compliance is confirmed.</Notice>}
      {settings.maintenance_mode && <Notice tone="warning">Maintenance mode is on: players cannot create or join matches.</Notice>}

      <section aria-label="Platform totals" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Registered players" value={players} icon={<Users aria-hidden className="h-5 w-5" />} />
        <StatCard label="Active players" value={activePlayers} hint={`${players - activePlayers} restricted or suspended`} icon={<UserCheck aria-hidden className="h-5 w-5" />} accent="green" />
        <StatCard label="Total matches" value={totalMatches} icon={<Swords aria-hidden className="h-5 w-5" />} accent="blue" />
        <StatCard label="Active matches" value={totalMatches - completed - cancelled} hint="Not yet completed or cancelled" icon={<Activity aria-hidden className="h-5 w-5" />} />
        <StatCard label="Completed" value={completed} icon={<CircleCheck aria-hidden className="h-5 w-5" />} accent="green" />
        <StatCard label="Cancelled" value={cancelled} icon={<Ban aria-hidden className="h-5 w-5" />} accent="neutral" />
        <StatCard label="Disputed matches" value={disputes} hint="With an open report" icon={<Flag aria-hidden className="h-5 w-5" />} accent={disputes ? "red" : "neutral"} />
        <StatCard label="Pending reviews" value={reviews} hint="Results awaiting a decision" icon={<ShieldCheck aria-hidden className="h-5 w-5" />} accent={reviews ? "gold" : "neutral"} />
      </section>

      <Card>
        <CardHeader title="Matches by status" description="Share of all matches on the platform." />
        <ul className="space-y-3 p-5">
          {(["WAITING_FOR_PLAYERS", "READY", "IN_PROGRESS", "UNDER_ADMIN_REVIEW", "COMPLETED", "CANCELLED"] as const).map((status) => {
            const value = count(status);
            const share = totalMatches ? Math.round((value / totalMatches) * 100) : 0;
            return (
              <li key={status} className="grid grid-cols-[minmax(7rem,11rem)_1fr_3rem] items-center gap-3 text-sm">
                <span className="truncate text-mist-300">{status.replace(/_/g, " ").toLowerCase()}</span>
                <span className="h-2 overflow-hidden rounded-full bg-ink-700" aria-hidden><span className="block h-full rounded-full bg-brand-500" style={{ width: `${share}%` }} /></span>
                <span className="text-right tabular-nums text-mist-200">{value}</span>
              </li>
            );
          })}
          {totalMatches === 0 && <li className="text-sm text-mist-500">No matches yet.</li>}
        </ul>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader title="Recent matches" />
          {recentMatches.length === 0 ? <EmptyState icon={<Swords aria-hidden className="h-6 w-6" />} title="No matches yet" description="Matches appear here as players create them." /> : (
            <Table minWidth="28rem">
              <THead><tr><Th>Match ID</Th><Th>Players</Th><Th>Created</Th><Th>Status</Th></tr></THead>
              <TBody>{recentMatches.map((match) => <Tr key={match.id}><Td className="font-display font-semibold tracking-widest text-mist-50">{match.code}</Td><Td>{match._count.players} / 2</Td><Td className="whitespace-nowrap">{day(match.createdAt)}</Td><Td><MatchStatusBadge status={match.status} /></Td></Tr>)}</TBody>
            </Table>
          )}
        </Card>
        <Card className="overflow-hidden">
          <CardHeader title="Recent accounts" />
          {recentPlayers.length === 0 ? <EmptyState icon={<Users aria-hidden className="h-6 w-6" />} title="No accounts yet" /> : (
            <Table minWidth="28rem">
              <THead><tr><Th>Player</Th><Th>Role</Th><Th>Joined</Th><Th>Status</Th></tr></THead>
              <TBody>{recentPlayers.map((account) => <Tr key={account.id}><Td><span className="block font-medium text-mist-50">{account.profile?.displayName ?? "—"}</span><span className="text-xs text-mist-500">@{account.profile?.username}</span></Td><Td>{ROLE_LABELS[account.role]}</Td><Td className="whitespace-nowrap">{day(account.createdAt)}</Td><Td><Badge tone={account.status === "ACTIVE" ? "success" : account.status === "RESTRICTED" ? "warning" : "danger"} dot>{account.status === "ACTIVE" ? "Active" : account.status === "RESTRICTED" ? "Restricted" : "Suspended"}</Badge></Td></Tr>)}</TBody>
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
