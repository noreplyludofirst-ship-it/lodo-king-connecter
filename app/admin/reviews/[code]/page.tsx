import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { can } from "@/lib/auth/roles";
import { normalizeMatchCode } from "@/lib/ids";
import { FLAG_LABELS, VERIFICATION_NOTE, type Flag } from "@/lib/verification";
import { Badge, MatchStatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { PlayerCard } from "@/components/ui/cards";
import { Notice } from "@/components/ui/states";
import { ReviewActions } from "./review-actions";
import { ADMIN_CANCELLABLE } from "@/lib/match-rules";

export const metadata: Metadata = { title: "Review match" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const when = (date: Date) => date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const WINNER = (outcome: string | null | undefined, p1: string, p2: string) => outcome === "PLAYER1_WIN" ? `${p1} won` : outcome === "PLAYER2_WIN" ? `${p2} won` : outcome === "DRAW" ? "Draw" : outcome === "VOID" ? "Void" : "—";

export default async function ReviewMatchPage({ params }: { params: Promise<{ code: string }> }) {
  const admin = await requireAdmin();
  const { code: rawCode } = await params;
  const code = normalizeMatchCode(rawCode);
  const match = await prisma.match.findUnique({
    where: { code },
    select: {
      code: true, status: true, createdAt: true, startedAt: true, completedAt: true, cancelReason: true,
      players: { orderBy: { slot: "asc" }, select: { slot: true, userId: true, gameName: true, user: { select: { status: true, profile: { select: { displayName: true, username: true, playerCode: true, avatarUrl: true } } } } } },
      result: {
        select: {
          declaredOutcome: true, submittedAt: true, verificationStatus: true, verificationDetails: true, finalOutcome: true, finalizedAt: true, submittedById: true,
          evidence: { where: { disputeId: null }, select: { id: true, kind: true, mimeType: true, sizeBytes: true, sha256: true, ocrText: true, createdAt: true }, orderBy: { createdAt: "asc" } },
        },
      },
      disputes: {
        orderBy: { createdAt: "desc" },
        select: { id: true, status: true, reason: true, explanation: true, resolution: true, createdAt: true, raisedById: true, evidence: { select: { id: true, kind: true } } },
      },
      auditLogs: { orderBy: { id: "desc" }, take: 25, select: { id: true, action: true, fromStatus: true, toStatus: true, createdAt: true, actorId: true, details: true } },
    },
  });
  if (!match) notFound();

  const names = match.players.map((player) => player.user.profile?.displayName ?? "Player");
  const [p1, p2] = [names[0] ?? "Player 1", names[1] ?? "Player 2"];
  const details = (match.result?.verificationDetails ?? {}) as { flags?: Flag[]; note?: string; detectedWinnerSlot?: number | null; ocrConfidence?: number | null; namesFound?: Record<string, boolean> };
  const flags = details.flags ?? [];
  const canReview = can(admin, "admin.evidence.review");
  const canResolve = can(admin, "admin.disputes.resolve");
  const cancellable = (ADMIN_CANCELLABLE as readonly string[]).includes(match.status) && can(admin, "admin.matches.manage");
  const openDisputes = match.disputes.filter((dispute) => ["SUBMITTED", "UNDER_REVIEW", "EVIDENCE_REQUESTED"].includes(dispute.status));

  return (
    <>
      <PageHeader title={`Review ${match.code}`} description="Check the evidence and the automatic checks, then decide. Automatic checks help you decide; they do not prove a screenshot is genuine." action={<ButtonLink href="/admin/reviews" variant="ghost" size="sm">← Review queue</ButtonLink>} />

      <Card>
        <div className="flex flex-wrap items-center gap-3 p-5">
          <MatchStatusBadge status={match.status} />
          <span className="text-sm text-mist-400">Created {when(match.createdAt)}</span>
          {match.completedAt && <span className="text-sm text-mist-400">· Completed {when(match.completedAt)}</span>}
        </div>
        <div className="grid gap-3 border-t border-ink-700 p-5 sm:grid-cols-2">
          {match.players.map((player) => (
            <PlayerCard key={player.slot} slot={player.slot as 1 | 2} player={{ displayName: player.user.profile?.displayName ?? "Player", username: player.user.profile?.username ?? "", gameName: player.gameName, avatarUrl: player.user.profile?.avatarUrl }}
              tag={<span className="flex flex-wrap gap-2"><Badge tone="neutral">{player.user.profile?.playerCode ?? ""} · {player.user.status}</Badge><Link href={`/admin/players/${player.userId}`} className="text-xs font-semibold text-brand-300 hover:text-brand-200">Player details →</Link></span>} />
          ))}
        </div>
      </Card>

      {match.result ? (
        <Card>
          <CardHeader title="Submitted result" description={`Submitted ${when(match.result.submittedAt)} by ${match.players.find((player) => player.userId === match.result?.submittedById)?.user.profile?.displayName ?? "a player"}`} />
          <div className="space-y-5 p-5">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-base font-semibold text-mist-50">{WINNER(match.result.declaredOutcome, p1, p2)}</p>
              <Badge tone={match.result.verificationStatus === "PASSED" ? "success" : match.result.verificationStatus === "FAILED" ? "danger" : "warning"}>Automatic checks: {match.result.verificationStatus.replace(/_/g, " ").toLowerCase()}</Badge>
              {match.result.finalOutcome && <Badge tone="info">Final: {WINNER(match.result.finalOutcome, p1, p2)}</Badge>}
            </div>
            <div className="rounded-xl border border-ink-700 bg-ink-900 p-4">
              <p className="text-sm font-semibold text-mist-50">Automatic checks</p>
              {flags.length === 0 ? <p className="mt-1 text-sm text-mist-300">No issues found.</p> : (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-mist-300">{flags.map((flag) => <li key={flag}>{FLAG_LABELS[flag] ?? flag}</li>)}</ul>
              )}
              <dl className="mt-3 grid gap-2 text-xs text-mist-400 sm:grid-cols-3">
                <div><dt>Text confidence</dt><dd className="text-mist-200">{details.ocrConfidence ?? "—"}</dd></div>
                <div><dt>Winner read from screen</dt><dd className="text-mist-200">{details.detectedWinnerSlot ? (details.detectedWinnerSlot === 1 ? p1 : p2) : "Not read"}</dd></div>
                <div><dt>Names found</dt><dd className="text-mist-200">{match.players.map((player, index) => `${names[index]}: ${details.namesFound?.[`player${player.slot}`] ? "yes" : "no"}`).join(" · ")}</dd></div>
              </dl>
              <p className="mt-3 text-xs text-mist-500">{VERIFICATION_NOTE}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {match.result.evidence.map((item) => item.kind === "SCREENSHOT" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={item.id} src={`/api/evidence/${item.id}`} alt="Submitted screenshot" className="w-full rounded-xl border border-ink-700 object-contain" />
              ) : (
                <video key={item.id} src={`/api/evidence/${item.id}`} controls className="w-full rounded-xl border border-ink-700" />
              ))}
            </div>
            {match.result.evidence.length > 0 && <p className="break-all text-xs text-mist-500">SHA-256: {match.result.evidence.map((item) => item.sha256?.slice(0, 16)).join(", ")}</p>}
            <div className="rounded-xl border border-ink-700 bg-ink-900 p-4">
              <p className="text-sm font-semibold text-mist-50">Text read from the screenshot</p>
              <p className="mt-1 text-xs text-mist-500">Read by OCR, so it can contain mistakes. Check it against the image.</p>
              <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words font-sans text-sm text-mist-300">{match.result.evidence.find((item) => item.kind === "SCREENSHOT")?.ocrText || "No text was read."}</pre>
            </div>
          </div>
        </Card>
      ) : <Notice>No result has been submitted for this match.</Notice>}

      {match.disputes.length > 0 && (
        <Card>
          <CardHeader title="Reports" description={`${openDisputes.length} open`} />
          <ul className="divide-y divide-ink-700">
            {match.disputes.map((dispute) => (
              <li key={dispute.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={["RESOLVED", "REJECTED"].includes(dispute.status) ? "neutral" : "warning"}>{dispute.status.replace(/_/g, " ").toLowerCase()}</Badge>
                  <span className="text-sm font-semibold text-mist-50">{dispute.reason.replace(/_/g, " ").toLowerCase()}</span>
                  <span className="text-xs text-mist-500">{when(dispute.createdAt)}</span>
                </div>
                <p className="text-sm text-mist-300">{dispute.explanation}</p>
                {dispute.resolution && <p className="text-sm text-mist-400">Decision note: {dispute.resolution}</p>}
                {dispute.evidence.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {dispute.evidence.map((item) => item.kind === "SCREENSHOT" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={item.id} src={`/api/evidence/${item.id}`} alt="Report screenshot" className="w-full rounded-xl border border-ink-700 object-contain" />
                    ) : null)}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {(canReview || canResolve) && (
        <Card>
          <CardHeader title="Decision" description="Approve or reject the result, or work through open reports. Every decision is recorded." />
          <div className="p-5">
            <ReviewActions code={match.code} canDecide={canReview} canResolve={canResolve} decidable={match.status === "UNDER_ADMIN_REVIEW"} disputes={openDisputes.map((dispute) => ({ id: dispute.id, status: dispute.status }))} names={{ p1, p2 }} cancellable={cancellable} />
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title="Audit trail" description="Every status change and decision on this match, newest first." />
        <ul className="divide-y divide-ink-700 text-sm">
          {match.auditLogs.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
              <span className="text-mist-200">{entry.action.replace(/_/g, " ")}{entry.toStatus ? ` → ${entry.toStatus.replace(/_/g, " ").toLowerCase()}` : ""}</span>
              <span className="text-xs text-mist-500">{when(entry.createdAt)}</span>
            </li>
          ))}
          {match.auditLogs.length === 0 && <li className="px-5 py-4 text-mist-500">No entries yet.</li>}
        </ul>
      </Card>
    </>
  );
}
