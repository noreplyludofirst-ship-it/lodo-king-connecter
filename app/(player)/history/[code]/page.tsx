import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck, Clock3, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { getHistoryDetail } from "@/lib/server/stats";
import { normalizeMatchCode } from "@/lib/ids";
import { outcomeLabel } from "@/lib/stats";
import { disputeLabel, VERIFICATION_LABELS } from "@/lib/labels";
import { FLAG_LABELS, type Flag } from "@/lib/verification";
import { Badge, MatchStatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { PlayerCard } from "@/components/ui/cards";
import { CopyField } from "../../matches/match-actions";
import type { MatchStatus } from "@/lib/matches";

export const metadata: Metadata = { title: "Match detail" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const when = (date: Date) => date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const ACTION_LABELS: Record<string, string> = {
  match_created: "Match created", waiting_for_opponent: "Waiting for an opponent", player_joined: "Opponent joined", player_left: "Opponent left",
  player_ready: "A player got ready", player_unready: "A player took readiness back", countdown_started: "Countdown started", countdown_cancelled: "Countdown cancelled",
  match_started: "Match started", result_submitted: "Result submitted", result_reported: "Result reported", dispute_evidence_added: "Evidence added to a report",
  dispute_under_review: "Report under review", dispute_evidence_requested: "More evidence requested", result_approved: "Admin confirmed the result",
  result_rejected: "Admin voided the result", dispute_resolved: "Report resolved", dispute_rejected: "Report closed", match_cancelled: "Match cancelled",
};

export default async function HistoryDetailPage({ params }: { params: Promise<{ code: string }> }) {
  const user = await requireUser();
  const { code: rawCode } = await params;
  const code = normalizeMatchCode(rawCode);
  const match = await getHistoryDetail(user.id, code);
  if (!match) notFound();

  const one = match.players[0], two = match.players[1];
  const me = match.players.find((player) => player.userId === user.id);
  const opponent = match.players.find((player) => player.userId !== user.id);
  const mySlot = me?.slot ?? null;
  const details = (match.result?.verificationDetails ?? {}) as { flags?: Flag[] };
  const hasEvidence = Boolean(match.result?.evidence.length);

  return (
    <>
      <PageHeader title={`Match ${match.code}`} description={`Created ${when(match.createdAt)}`} action={<ButtonLink href="/history" variant="ghost" size="sm">← All matches</ButtonLink>} />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-ink-700 bg-gradient-to-br from-brand-600/15 to-transparent p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-300">Match ID</p>
            <p className="mt-1 font-display text-2xl font-bold tracking-[0.2em] text-mist-50">{match.code}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <MatchStatusBadge status={match.status as MatchStatus} />
            {match.result?.finalOutcome && <Badge tone="success">Final: {outcomeLabel(match.result.finalOutcome, mySlot)}</Badge>}
          </div>
        </div>
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-5">
          <div className="space-y-3 lg:col-span-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-mist-400">Players</h2>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
              <PlayerCard player={one ? { displayName: one.user.profile?.displayName ?? "Player", username: one.user.profile?.username ?? "", gameName: one.gameName, avatarUrl: one.user.profile?.avatarUrl } : null} slot={1} tag={one?.userId === user.id ? <Badge tone="info">You</Badge> : undefined} />
              <span className="text-center text-xs font-bold uppercase tracking-widest text-mist-500">vs</span>
              <PlayerCard player={two ? { displayName: two.user.profile?.displayName ?? "Player", username: two.user.profile?.username ?? "", gameName: two.gameName, avatarUrl: two.user.profile?.avatarUrl } : null} slot={2} tag={two?.userId === user.id ? <Badge tone="info">You</Badge> : undefined} />
            </div>
          </div>
          <div className="space-y-3 lg:col-span-2">
            {opponent && <CopyField label="Opponent's game name" value={opponent.gameName} />}
            {me && <CopyField label="Your game name" value={me.gameName} />}
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Result" description="What was submitted, and what was finally decided." />
        <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
          <div className="rounded-xl border border-ink-700 bg-ink-900 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-mist-500">Submitted winner</p>
            <p className="mt-1 text-base font-semibold text-mist-50">{match.result ? outcomeLabel(match.result.declaredOutcome, mySlot) : "No result submitted"}</p>
            {match.result && <p className="mt-1 text-xs text-mist-500">Submitted {when(match.result.submittedAt)}</p>}
          </div>
          <div className="rounded-xl border border-ink-700 bg-ink-900 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-mist-500">Final result</p>
            <p className="mt-1 flex items-center gap-2 text-base font-semibold text-mist-50">
              {match.result?.finalOutcome && <CircleCheck aria-hidden className="h-4 w-4 text-success" />}
              {match.result?.finalOutcome ? outcomeLabel(match.result.finalOutcome, mySlot) : "Not final yet"}
            </p>
            {match.result?.finalizedAt && <p className="mt-1 text-xs text-mist-500">Decided {when(match.result.finalizedAt)}</p>}
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Verification and reports" description="Automatic checks help the admin review. They do not prove a screenshot is genuine." />
        <div className="space-y-4 p-5 sm:p-6">
          <p className="flex flex-wrap items-center gap-2 text-sm text-mist-200"><ShieldCheck aria-hidden className="h-4 w-4 text-mist-400" />{match.result ? VERIFICATION_LABELS[match.result.verificationStatus] ?? match.result.verificationStatus : "No result yet"}</p>
          {(details.flags ?? []).length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm text-mist-300">{(details.flags ?? []).map((flag) => <li key={flag}>{FLAG_LABELS[flag] ?? flag}</li>)}</ul>
          )}
          {match.disputes.length === 0 ? <p className="text-sm text-mist-400">No reports on this match.</p> : (
            <ul className="divide-y divide-ink-700">
              {match.disputes.map((dispute) => (
                <li key={dispute.id} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-center gap-2"><Badge tone="warning">{disputeLabel(dispute.status)}</Badge><span className="text-xs text-mist-500">{when(dispute.createdAt)}</span></div>
                  <p className="text-sm text-mist-300">{dispute.explanation}</p>
                  {dispute.resolution && <p className="text-sm text-mist-400">Admin note: {dispute.resolution}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      {hasEvidence && (
        <Card>
          <CardHeader title="Evidence" description="Only the two players and platform admins can see this." />
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            {match.result!.evidence.map((item) => item.kind === "SCREENSHOT" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={item.id} src={`/api/evidence/${item.id}`} alt="Submitted screenshot" className="w-full rounded-xl border border-ink-700 object-contain" />
            ) : (
              <video key={item.id} src={`/api/evidence/${item.id}`} controls className="w-full rounded-xl border border-ink-700" />
            ))}
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title="Timeline" description="Every step this match went through, oldest first." />
        <ol className="divide-y divide-ink-700">
          {match.auditLogs.map((entry) => (
            <li key={entry.id} className="flex items-start gap-3 px-5 py-3 text-sm">
              <Clock3 aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-mist-500" />
              <div className="min-w-0 flex-1">
                <p className="text-mist-100">{ACTION_LABELS[entry.action] ?? entry.action.replace(/_/g, " ")}{entry.toStatus ? ` · ${entry.toStatus.replace(/_/g, " ").toLowerCase()}` : ""}</p>
                <p className="text-xs text-mist-500">{when(entry.createdAt)}</p>
              </div>
            </li>
          ))}
          {match.auditLogs.length === 0 && <li className="px-5 py-4 text-sm text-mist-500">No steps recorded yet.</li>}
        </ol>
      </Card>
      {match.status === "CANCELLED" && match.cancelReason && <p className="text-sm text-mist-400">Reason: {match.cancelReason}</p>}
    </>
  );
}
