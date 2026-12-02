import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CircleCheck, Clock3, Flag, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { getMatchForViewer } from "@/lib/server/matches";
import { getSettings } from "@/lib/server/settings";
import { prisma } from "@/lib/server/prisma";
import { normalizeMatchCode } from "@/lib/ids";
import { resultDeadlineFor, resultWindowEnd } from "@/lib/match-rules";
import { Badge, MatchStatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { PlayerCard } from "@/components/ui/cards";
import { EmptyState, Notice } from "@/components/ui/states";
import { CopyField } from "../../match-actions";
import { ResultForm } from "./result-form";
import { AdditionalEvidenceForm, ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Submit result" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const when = (date: Date) => date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const REASON_LABELS: Record<string, string> = {
  WRONG_WINNER: "Wrong winner", INCORRECT_SCREENSHOT: "Incorrect evidence", FAKE_EVIDENCE: "Fake evidence",
  INCOMPLETE_MATCH: "Incomplete match", IDENTITY_MISMATCH: "Player identity mismatch", OTHER: "Other",
};
const DISPUTE_LABELS: Record<string, string> = { SUBMITTED: "Submitted", UNDER_REVIEW: "Under review", EVIDENCE_REQUESTED: "Additional evidence requested", RESOLVED: "Resolved", REJECTED: "Rejected" };

export default async function ResultPage({ params }: { params: Promise<{ code: string }> }) {
  const user = await requireUser();
  const { code: rawCode } = await params;
  const code = normalizeMatchCode(rawCode);
  const [match, settings] = await Promise.all([getMatchForViewer(code, user), getSettings()]);
  if (!match) notFound();
  // Only the two players see the result page; everyone else is sent back to the match.
  if (match.view !== "lobby" || !match.isParticipant) redirect(`/matches/${code}`);

  const [one, two] = match.players;
  const deadline = match.startedAt ? resultDeadlineFor(match.startedAt, match.rules.matchDurationMinutes, match.rules.resultDeadlineMinutes) : null;
  const result = await prisma.matchResult.findFirst({
    where: { match: { code } },
    select: {
      declaredOutcome: true, submittedById: true, submittedAt: true, verificationStatus: true, finalOutcome: true, finalizedAt: true,
      submittedBy: { select: { profile: { select: { displayName: true } } } },
      evidence: { where: { disputeId: null }, select: { id: true, kind: true }, orderBy: { createdAt: "asc" } },
    },
  });
  const disputes = await prisma.matchDispute.findMany({
    where: { match: { code } },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true, reason: true, explanation: true, resolution: true, createdAt: true, raisedById: true, evidence: { select: { id: true } } },
  });
  const names = { slot1: one?.displayName ?? "Player 1", slot2: two?.displayName ?? "Player 2" };
  const inProgress = match.status === "IN_PROGRESS";
  const winnerLabel = (outcome: string | null | undefined) => outcome === "PLAYER1_WIN" ? `${names.slot1} won` : outcome === "PLAYER2_WIN" ? `${names.slot2} won` : outcome === "DRAW" ? "Draw" : outcome === "VOID" ? "Void" : "";
  const isOpponent = Boolean(result && result.submittedById !== user.id);
  const openDispute = disputes.find((dispute) => ["SUBMITTED", "UNDER_REVIEW", "EVIDENCE_REQUESTED"].includes(dispute.status));
  const reportEnds = result ? resultWindowEnd(result.submittedAt, match.rules.disputeDeadlineMinutes) : null;
  const canReport = Boolean(isOpponent && match.status === "UNDER_ADMIN_REVIEW" && reportEnds && new Date() <= reportEnds && !openDispute);

  return (
    <>
      <PageHeader title="Submit result" description="Both players are in this match. One player submits the result with a screenshot." action={<ButtonLink href={`/matches/${code}`} variant="ghost" size="sm">← Back to match</ButtonLink>} />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-ink-700 bg-gradient-to-br from-brand-600/15 to-transparent p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-300">Match ID</p>
            <p className="mt-1 font-display text-2xl font-bold tracking-[0.2em] text-mist-50">{code}</p>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <MatchStatusBadge status={match.status} />
            {deadline && inProgress && <p className="flex items-center gap-2 text-sm text-mist-300"><Clock3 aria-hidden className="h-4 w-4 text-mist-400" />Submit by {when(deadline)}</p>}
          </div>
        </div>
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-5">
          <div className="space-y-3 lg:col-span-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-mist-400">Players</h2>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
              <PlayerCard player={one} slot={1} tag={one?.userId === user.id ? <Badge tone="info">You</Badge> : undefined} />
              <span className="text-center text-xs font-bold uppercase tracking-widest text-mist-500">vs</span>
              <PlayerCard player={two} slot={2} tag={two?.userId === user.id ? <Badge tone="info">You</Badge> : undefined} />
            </div>
          </div>
          <div className="space-y-3 lg:col-span-2">
            {one?.gameName && <CopyField label={`${names.slot1}'s game name`} value={one.gameName} />}
            {two?.gameName && <CopyField label={`${names.slot2}'s game name`} value={two.gameName} />}
          </div>
        </div>
      </Card>

      {inProgress && (
        <Card>
          <CardHeader title="Submit the result" description="Check the final result screen in the game app before you send it." />
          <div className="p-5 sm:p-6">
            <ol className="mb-6 list-decimal space-y-1 pl-5 text-sm text-mist-300">
              <li>Choose who won. Pick Draw only if the game ended level.</li>
              <li>Upload a screenshot of the final result screen that shows both player names.</li>
              <li>Add a video of the game ending if you have one. It is optional.</li>
              <li>Submit. You can only submit once, so check everything first.</li>
            </ol>
            <ResultForm code={code} names={names} maxScreenshotMb={settings.evidence_max_screenshot_mb} maxVideoMb={settings.evidence_max_video_mb} />
          </div>
        </Card>
      )}

      {!inProgress && result && (
        <Card>
          <CardHeader title="Submitted result" description="This result is saved. It cannot be edited." />
          <div className="space-y-5 p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-3">
              <CircleCheck aria-hidden className="h-5 w-5 text-success" />
              <p className="text-base font-semibold text-mist-50">{winnerLabel(result.declaredOutcome)}</p>
              {match.status === "UNDER_ADMIN_REVIEW" && <Badge tone="warning">Under admin review</Badge>}
              {match.status === "COMPLETED" && <Badge tone="success">Final</Badge>}
              {match.status === "CANCELLED" && <Badge tone="neutral">Voided</Badge>}
            </div>
            <p className="text-sm text-mist-400">Submitted by {result.submittedBy.profile?.displayName ?? "a player"} on {when(result.submittedAt)}.</p>
            {match.status === "UNDER_ADMIN_REVIEW" && <Notice tone="warning">An admin is reviewing this result and will confirm the winner. Automatic checks only assist that review.{reportEnds && new Date() <= reportEnds && !openDispute ? ` ${isOpponent ? "You" : "Your opponent"} can report it until ${when(reportEnds)}.` : ""}</Notice>}
            {match.status === "COMPLETED" && result.finalizedAt && <Notice tone="success">Final result: {winnerLabel(result.finalOutcome)}. Confirmed {when(result.finalizedAt)}.</Notice>}
            {match.status === "CANCELLED" && <Notice tone="warning">This result was voided by an admin.</Notice>}
            <p className="flex items-center gap-2 text-xs text-mist-500"><ShieldCheck aria-hidden className="h-4 w-4" />Only the two players and platform admins can see this evidence.</p>
            {result.evidence.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-2">
                {result.evidence.map((item) => item.kind === "SCREENSHOT" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={item.id} src={`/api/evidence/${item.id}`} alt="Submitted result screenshot" className="w-full rounded-xl border border-ink-700 object-contain" />
                ) : (
                  <video key={item.id} src={`/api/evidence/${item.id}`} controls className="w-full rounded-xl border border-ink-700" />
                ))}
              </div>
            )}
          </div>
        </Card>
      )}

      {!inProgress && !result && <EmptyState icon={<Flag aria-hidden className="h-6 w-6" />} title="No result yet" description="A result can be submitted once the match is in progress." />}

      {canReport && (
        <Card>
          <CardHeader title="Report this result" description="Only report a result you believe is wrong. Reports are reviewed by an admin." />
          <div className="p-5 sm:p-6"><ReportForm code={code} /></div>
        </Card>
      )}

      {disputes.length > 0 && (
        <Card>
          <CardHeader title="Reports" description="Every report on this match, newest first." />
          <ul className="divide-y divide-ink-700">
            {disputes.map((dispute) => (
              <li key={dispute.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={dispute.status === "RESOLVED" ? "success" : dispute.status === "REJECTED" ? "neutral" : "warning"}>{DISPUTE_LABELS[dispute.status]}</Badge>
                  <span className="text-sm font-semibold text-mist-50">{REASON_LABELS[dispute.reason]}</span>
                  <span className="text-xs text-mist-500">{when(dispute.createdAt)}</span>
                </div>
                <p className="text-sm text-mist-300">{dispute.explanation}</p>
                {dispute.resolution && <p className="text-sm text-mist-400">Admin note: {dispute.resolution}</p>}
                {dispute.status === "EVIDENCE_REQUESTED" && dispute.raisedById !== user.id && <AdditionalEvidenceForm disputeId={dispute.id} />}
                {dispute.status === "EVIDENCE_REQUESTED" && dispute.raisedById === user.id && <Notice tone="warning">An admin asked your opponent for more evidence. You can add evidence too.</Notice>}
                {dispute.status === "EVIDENCE_REQUESTED" && dispute.raisedById === user.id && <AdditionalEvidenceForm disputeId={dispute.id} />}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
