import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldAlert, Trophy, Swords, Percent, Clock3 } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { getPlayerForAdmin } from "@/lib/server/players";
import { can } from "@/lib/auth/roles";
import { Badge, MatchStatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { Avatar, StatCard } from "@/components/ui/cards";
import { Notice } from "@/components/ui/states";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { outcomeLabel } from "@/lib/stats";
import { disputeLabel } from "@/lib/labels";
import type { MatchStatus } from "@/lib/matches";
import { AccountActions } from "./account-actions";
import { DemoCreditGrant } from "./demo-credit-grant";
import { walletOverview } from "@/lib/server/demo-wallet";

export const metadata: Metadata = { title: "Player" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const when = (date: Date | null) => (date ? date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Never");
const STATUS_TONE = { ACTIVE: "success", RESTRICTED: "warning", SUSPENDED: "danger" } as const;
const ACTION_LABELS: Record<string, string> = { account_suspend: "Suspended", account_restrict: "Restricted", account_reactivate: "Reactivated" };

export default async function PlayerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ hp?: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const { hp } = await searchParams;
  const historyPage = Math.max(1, Number.parseInt(hp ?? "1", 10) || 1);
  const data = await getPlayerForAdmin(id, historyPage);
  if (!data) notFound();
  const { user, stats, history, signals, activity, actions } = data;
  const canManage = can(admin, "admin.players.manage") && user.role === "PLAYER" && user.id !== admin.id;
  const wallet = canManage ? await walletOverview(user.id) : null;
  const pages = Math.max(1, Math.ceil(history.total / history.pageSize));

  return (
    <>
      <PageHeader title={user.profile!.displayName} description={`@${user.profile!.username} · Player ID ${user.profile!.playerCode}`} action={<ButtonLink href="/admin/players" variant="ghost" size="sm">← All players</ButtonLink>} />

      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={user.profile!.displayName} src={user.profile!.avatarUrl} size="lg" />
            <div className="min-w-0 space-y-1 text-sm">
              <p className="break-all text-mist-200">{user.email}</p>
              <p className="text-mist-400">Game name: <span className="text-mist-50">{user.profile!.gameName ?? "not set"}</span></p>
              <p className="text-mist-400">Joined {when(user.createdAt)} · Last sign-in {when(user.lastLoginAt)}</p>
            </div>
          </div>
          <div className="space-y-3 sm:text-right">
            <Badge tone={STATUS_TONE[user.status]} dot>{user.status.toLowerCase()}</Badge>
            {user.statusReason && <p className="max-w-xs text-sm text-mist-400">Reason: {user.statusReason}</p>}
            {user.statusChangedAt && <p className="text-xs text-mist-500">Changed {when(user.statusChangedAt)}</p>}
            {canManage ? <AccountActions playerId={user.id} status={user.status} /> : <p className="text-xs text-mist-500">You can view this account but not change it.</p>}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Matches" value={stats.totalMatches} hint={`${stats.matchesPlayed} finalized`} icon={<Swords aria-hidden className="h-5 w-5" />} accent="blue" />
        <StatCard label="Wins" value={stats.wins} hint={`${stats.losses} losses · ${stats.draws} draws`} icon={<Trophy aria-hidden className="h-5 w-5" />} accent="gold" />
        <StatCard label="Win rate" value={`${stats.winRate}%`} icon={<Percent aria-hidden className="h-5 w-5" />} accent="green" />
        <StatCard label="Pending or disputed" value={`${stats.pending} · ${stats.disputed}`} hint="Pending · disputed" icon={<Clock3 aria-hidden className="h-5 w-5" />} accent="red" />
      </div>

      <Card>
        <CardHeader title="Suspicious activity" description="Signals to review. They do not change the account on their own." />
        <div className="space-y-3 p-5 sm:p-6">
          {signals.length === 0 ? <p className="flex items-center gap-2 text-sm text-mist-400"><ShieldAlert aria-hidden className="h-4 w-4" />No signals right now.</p> : (
            <ul className="list-disc space-y-1 pl-5 text-sm text-mist-200">{signals.map((signal) => <li key={signal}>{signal}</li>)}</ul>
          )}
          <dl className="grid gap-3 text-sm sm:grid-cols-5">
            <div><dt className="text-xs text-mist-500">Flagged results</dt><dd className="text-mist-100">{activity.flaggedResults}</dd></div>
            <div><dt className="text-xs text-mist-500">Voided results</dt><dd className="text-mist-100">{activity.voidedResults}</dd></div>
            <div><dt className="text-xs text-mist-500">Reports raised</dt><dd className="text-mist-100">{activity.reportsRaised}</dd></div>
            <div><dt className="text-xs text-mist-500">Reports received</dt><dd className="text-mist-100">{activity.reportsReceived}</dd></div>
            <div><dt className="text-xs text-mist-500">Cancelled matches</dt><dd className="text-mist-100">{activity.cancelledMatches}</dd></div>
          </dl>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title="Match history" description={`${history.total} match${history.total === 1 ? "" : "es"}, newest first. Open a match to review it.`} />
        {history.rows.length === 0 ? <p className="p-5 text-sm text-mist-500">No matches yet.</p> : (
          <div className="overflow-x-auto">
            <Table minWidth="48rem">
              <THead><tr><Th>Match</Th><Th>Opponent</Th><Th>Final</Th><Th>Status</Th><Th>Dispute</Th><Th>Submitted</Th></tr></THead>
              <TBody>
                {history.rows.map((match) => {
                  const me = match.players.find((player) => player.userId === user.id);
                  const opponent = match.players.find((player) => player.userId !== user.id)?.user.profile;
                  return (
                    <Tr key={match.code}>
                      <Td><Link href={`/admin/reviews/${match.code}`} className="font-display font-bold tracking-[0.15em] text-mist-50 hover:text-brand-300">{match.code}</Link></Td>
                      <Td className="text-mist-300">{opponent ? `${opponent.displayName} (@${opponent.username})` : "—"}</Td>
                      <Td className="text-mist-200">{match.result?.finalOutcome ? outcomeLabel(match.result.finalOutcome, me?.slot ?? null) : "Not final"}</Td>
                      <Td><MatchStatusBadge status={match.status as MatchStatus} /></Td>
                      <Td className="text-xs text-mist-400">{match.disputes[0] ? disputeLabel(match.disputes[0].status) : "—"}</Td>
                      <Td className="whitespace-nowrap text-xs text-mist-500">{match.result ? when(match.result.submittedAt) : "—"}</Td>
                    </Tr>
                  );
                })}
              </TBody>
            </Table>
          </div>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-between gap-3 border-t border-ink-700 p-4 text-sm">
            <span className="text-mist-500">Page {historyPage} of {pages}</span>
            <div className="flex gap-2">
              {historyPage > 1 && <ButtonLink href={`/admin/players/${user.id}?hp=${historyPage - 1}`} variant="secondary" size="sm">Previous</ButtonLink>}
              {historyPage < pages && <ButtonLink href={`/admin/players/${user.id}?hp=${historyPage + 1}`} variant="secondary" size="sm">Next</ButtonLink>}
            </div>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="Demo wallet" description="Manual, non-redeemable test credits. These never represent a payment." />
        {canManage && wallet ? <div className="space-y-4 p-5 sm:p-6"><p className="font-display text-3xl font-bold text-mist-50">{wallet.balance.toFixed(2)} credits</p><DemoCreditGrant playerId={user.id} /><ul className="divide-y divide-ink-700">{wallet.entries.slice(0, 8).map((entry) => <li key={entry.id} className="flex justify-between gap-3 py-2 text-sm"><span className="text-mist-300">{entry.description}</span><span className="text-mist-100">{Number(entry.amount).toFixed(2)} credits</span></li>)}</ul></div> : <p className="p-5 text-sm text-mist-500">Admin accounts do not use the player demo wallet.</p>}
      </Card>

      <Card>
        <CardHeader title="Account actions" description="Every change made to this account, newest first." />
        <ul className="divide-y divide-ink-700 text-sm">
          {actions.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
              <div className="min-w-0"><p className="text-mist-100">{ACTION_LABELS[entry.action] ?? entry.action.replace(/_/g, " ")} by {entry.admin?.profile?.displayName ?? "an admin"}</p>{entry.reason && <p className="text-xs text-mist-400">Reason: {entry.reason}</p>}</div>
              <span className="text-xs text-mist-500">{when(entry.createdAt)}</span>
            </li>
          ))}
          {actions.length === 0 && <li className="px-5 py-4 text-mist-500">No account changes yet.</li>}
        </ul>
      </Card>
      {!canManage && user.role !== "PLAYER" && <Notice>Admin accounts are changed from the super admin tools.</Notice>}
    </>
  );
}
