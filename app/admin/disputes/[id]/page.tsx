import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { disputeLabel } from "@/lib/labels";
import { isUuid } from "@/lib/validation";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { Avatar } from "@/components/ui/cards";

export const metadata: Metadata = { title: "Report" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const day = (date: Date | null) => (date ? date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const REASONS: Record<string, string> = { WRONG_WINNER: "Wrong winner", INCORRECT_SCREENSHOT: "Incorrect evidence", FAKE_EVIDENCE: "Fake evidence", INCOMPLETE_MATCH: "Incomplete match", IDENTITY_MISMATCH: "Player identity mismatch", OTHER: "Other" };

export default async function DisputeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const dispute = await prisma.matchDispute.findUnique({
    where: { id },
    select: {
      id: true, status: true, reason: true, explanation: true, resolution: true, createdAt: true, resolvedAt: true, matchId: true,
      match: { select: { code: true, status: true, result: { select: { declaredOutcome: true, submittedAt: true, submittedById: true, verificationStatus: true } }, players: { orderBy: { slot: "asc" }, select: { userId: true, slot: true, gameName: true, user: { select: { profile: { select: { displayName: true, username: true, avatarUrl: true } } } } } } } },
      raisedBy: { select: { id: true, profile: { select: { displayName: true, username: true, avatarUrl: true } } } },
      resolvedBy: { select: { profile: { select: { displayName: true } } } },
      evidence: { select: { id: true, kind: true, uploadedById: true, createdAt: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!dispute) notFound();
  const history = await prisma.matchAuditLog.findMany({
    where: { matchId: dispute.matchId, details: { path: ["disputeId"], equals: dispute.id } },
    orderBy: { createdAt: "asc" },
    select: { id: true, action: true, fromStatus: true, toStatus: true, createdAt: true, details: true, actor: { select: { profile: { select: { displayName: true } } } } },
  });
  const decisions = await prisma.adminAction.findMany({
    where: { targetType: "match", targetId: dispute.matchId, action: { in: ["dispute_under_review", "dispute_evidence_requested", "dispute_resolved", "dispute_rejected", "result_approved", "result_rejected"] } },
    orderBy: { createdAt: "asc" }, select: { id: true, action: true, reason: true, createdAt: true, admin: { select: { profile: { select: { displayName: true } } } } },
  });
  const p1 = dispute.match.players[0], p2 = dispute.match.players[1];
  const decidesOn = admin.role !== "PLAYER";

  return (
    <>
      <PageHeader title={`Report on ${dispute.match.code}`} description={`${REASONS[dispute.reason]} · filed ${day(dispute.createdAt)}`} action={<ButtonLink href="/admin/disputes" variant="ghost" size="sm">← All reports</ButtonLink>} />
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={["RESOLVED", "REJECTED"].includes(dispute.status) ? "neutral" : "warning"}>{disputeLabel(dispute.status)}</Badge>
          <span className="text-sm text-mist-400">Reported by @{dispute.raisedBy.profile?.username}</span>
          <Link href={`/admin/reviews/${dispute.match.code}`} className="ml-auto text-sm font-semibold text-brand-300 hover:text-brand-200">Open the match review to decide →</Link>
        </div>
        <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-mist-200">{dispute.explanation}</p>
      </Card>

      <Card>
        <CardHeader title="Players" description={`Submitted winner: ${dispute.match.result ? (dispute.match.result.declaredOutcome === "PLAYER1_WIN" ? `${p1?.user.profile?.displayName} won` : dispute.match.result.declaredOutcome === "PLAYER2_WIN" ? `${p2?.user.profile?.displayName} won` : dispute.match.result.declaredOutcome === "DRAW" ? "Draw" : "—") : "no result"}`} />
        <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
          {[p1, p2].filter(Boolean).map((player) => (
            <div key={player!.slot} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-ink-700 bg-ink-900 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={player!.user.profile?.displayName ?? "Player"} src={player!.user.profile?.avatarUrl} size="sm" />
                <div className="min-w-0"><p className="truncate font-semibold text-mist-50">{player!.user.profile?.displayName}</p><p className="truncate text-xs text-mist-500">@{player!.user.profile?.username} · game name {player!.gameName}</p></div>
              </div>
              {decidesOn && <Link href={`/admin/players/${player!.userId}`} className="shrink-0 text-xs font-semibold text-brand-300 hover:text-brand-200">Details →</Link>}
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader title="Evidence" description={`${dispute.evidence.length} file${dispute.evidence.length === 1 ? "" : "s"} attached to this report`} />
        {dispute.evidence.length === 0 ? <p className="p-5 text-sm text-mist-500">No evidence was attached to this report.</p> : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            {dispute.evidence.filter((item) => item.kind === "SCREENSHOT").map((item) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={item.id} src={`/api/evidence/${item.id}`} alt="Report screenshot" className="w-full rounded-xl border border-ink-700 object-contain" />
            ))}
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="Resolution history" description="Every step taken on this report, oldest first." />
        <ol className="divide-y divide-ink-700 text-sm">
          {history.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
              <span className="text-mist-100">{entry.action.replace(/_/g, " ")}{entry.toStatus ? ` → ${entry.toStatus.replace(/_/g, " ").toLowerCase()}` : ""} · {entry.actor?.profile?.displayName ?? "player"}</span>
              <span className="text-xs text-mist-500">{day(entry.createdAt)}</span>
            </li>
          ))}
          {history.length === 0 && <li className="px-5 py-4 text-mist-500">No steps yet.</li>}
        </ol>
        {dispute.resolution && <p className="border-t border-ink-700 px-5 py-4 text-sm text-mist-300">Decision by {dispute.resolvedBy?.profile?.displayName ?? "an admin"} on {day(dispute.resolvedAt)}: {dispute.resolution}</p>}
        {decisions.length > 0 && (
          <ul className="divide-y divide-ink-700 border-t border-ink-700 text-sm">
            {decisions.map((entry) => <li key={entry.id} className="px-5 py-3 text-mist-300">{entry.action.replace(/_/g, " ")} by {entry.admin?.profile?.displayName ?? "admin"} · {day(entry.createdAt)}{entry.reason ? ` · ${entry.reason}` : ""}</li>)}
          </ul>
        )}
      </Card>
    </>
  );
}
