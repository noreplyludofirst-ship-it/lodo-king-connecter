import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { can } from "@/lib/auth/roles";
import { FLAG_LABELS, type Flag } from "@/lib/verification";
import { Badge } from "@/components/ui/badge";
import { Card, PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";

export const metadata: Metadata = { title: "Evidence review" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const when = (date: Date) => date.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function ReviewQueuePage() {
  const admin = await requireAdmin();
  const matches = await prisma.match.findMany({
    where: { status: "UNDER_ADMIN_REVIEW" },
    orderBy: { updatedAt: "asc" },
    take: 100,
    select: {
      code: true, updatedAt: true,
      result: { select: { submittedAt: true, verificationStatus: true, verificationDetails: true } },
      players: { select: { slot: true, gameName: true, user: { select: { profile: { select: { displayName: true } } } } } },
      disputes: { where: { status: { in: ["SUBMITTED", "UNDER_REVIEW", "EVIDENCE_REQUESTED"] } }, select: { id: true } },
    },
  });
  const canReview = can(admin, "admin.evidence.review");

  return (
    <>
      <PageHeader title="Evidence review" description="Results that need a human decision: flagged by automatic checks or reported by an opponent." />
      {!canReview && <EmptyState title="You cannot review results" description="Your role does not include evidence review." />}
      {canReview && matches.length === 0 && <EmptyState icon={<ShieldAlert aria-hidden className="h-6 w-6" />} title="Nothing waiting" description="No results need a decision right now." />}
      {canReview && matches.length > 0 && (
        <div className="grid gap-3">
          {matches.map((match) => {
            const flags = ((match.result?.verificationDetails as { flags?: Flag[] } | null)?.flags ?? []) as Flag[];
            return (
              <Link key={match.code} href={`/admin/reviews/${match.code}`} className="block">
                <Card className="flex flex-col gap-3 p-4 transition hover:border-ink-600 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-display text-lg font-bold tracking-[0.15em] text-mist-50">{match.code}</p>
                    <p className="truncate text-sm text-mist-400">{match.players.map((player) => player.user.profile?.displayName ?? "Player").join(" vs ")}</p>
                    <p className="mt-1 text-xs text-mist-500">Waiting since {when(match.updatedAt)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {match.disputes.length > 0 && <Badge tone="danger">Reported</Badge>}
                    {flags.slice(0, 2).map((flag) => <Badge key={flag} tone="warning">{FLAG_LABELS[flag]}</Badge>)}
                    {flags.length === 0 && <Badge tone="neutral">Awaiting decision</Badge>}
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
