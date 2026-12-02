import type { Metadata } from "next";
import Link from "next/link";
import { History, Search } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { HISTORY_FILTERS, listHistory, PAGE_SIZE, type HistoryFilter } from "@/lib/server/stats";
import { outcomeLabel } from "@/lib/stats";
import { disputeLabel, VERIFICATION_LABELS } from "@/lib/labels";
import type { MatchStatus } from "@/lib/matches";
import { Badge, MatchStatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";

export const metadata: Metadata = { title: "Match history" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const FILTER_LABELS: Record<HistoryFilter, string> = { all: "All", pending: "Pending", finalized: "Finalized", disputed: "Disputed", cancelled: "Cancelled" };
const when = (date: Date) => date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ filter?: string; q?: string; page?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  const filter = (HISTORY_FILTERS as readonly string[]).includes(params.filter ?? "") ? (params.filter as HistoryFilter) : "all";
  const query = (params.q ?? "").slice(0, 40);
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const { total, rows } = await listHistory(user.id, { filter, query, page });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (next: Partial<{ filter: string; q: string; page: number }>) => {
    const merged = { filter, q: query, page: 1, ...next };
    const qs = new URLSearchParams({ ...(merged.filter !== "all" ? { filter: merged.filter } : {}), ...(merged.q ? { q: merged.q } : {}), ...(merged.page > 1 ? { page: String(merged.page) } : {}) });
    return `/history${qs.toString() ? `?${qs}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Match history" description="Every match you have played, with its submitted and final result." />
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label="Filter matches" className="flex flex-wrap gap-2">
            {HISTORY_FILTERS.map((item) => (
              <Link key={item} href={link({ filter: item })} aria-current={filter === item ? "page" : undefined}
                className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${filter === item ? "border-brand-400 bg-brand-600/20 text-mist-50" : "border-ink-700 text-mist-400 hover:text-mist-50"}`}>{FILTER_LABELS[item]}</Link>
            ))}
          </nav>
          <form action="/history" className="flex w-full gap-2 lg:max-w-sm">
            {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
            <label className="relative flex-1">
              <span className="sr-only">Search by match ID or opponent username</span>
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-500" />
              <input name="q" defaultValue={query} placeholder="Match ID or opponent" className="w-full rounded-xl border border-ink-700 bg-ink-900 py-2 pl-9 pr-3 text-sm text-mist-50 outline-none focus:border-brand-400" />
            </label>
            <button type="submit" className="rounded-xl border border-ink-700 px-3 text-sm text-mist-300 hover:text-mist-50">Search</button>
          </form>
        </div>
      </Card>

      {rows.length === 0 ? (
        <EmptyState icon={<History aria-hidden className="h-6 w-6" />} title={query || filter !== "all" ? "No matches found" : "No matches yet"} description={query || filter !== "all" ? "Try another filter or search." : "Create or join a match and it will appear here."} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <THead><tr><Th>Match</Th><Th>Date</Th><Th>Opponent</Th><Th>Submitted</Th><Th>Final</Th><Th>Status</Th><Th>Verification</Th><Th>Dispute</Th><Th>Price</Th><Th>Submitted at</Th></tr></THead>
              <TBody>
                {rows.map((match) => {
                  const me = match.players.find((player) => player.userId === user.id);
                  const opponent = match.players.find((player) => player.userId !== user.id);
                  const opponentProfile = opponent?.user.profile;
                  const mySlot = me?.slot ?? null;
                  return (
                    <Tr key={match.code}>
                      <Td><Link href={`/history/${match.code}`} className="font-display font-bold tracking-[0.15em] text-mist-50 hover:text-brand-300">{match.code}</Link></Td>
                      <Td className="whitespace-nowrap text-mist-400">{when(match.createdAt)}</Td>
                      <Td>
                        <p className="font-semibold text-mist-50">{opponentProfile?.displayName ?? "Waiting for opponent"}</p>
                        {opponentProfile && <p className="text-xs text-mist-500">@{opponentProfile.username} · {opponent?.gameName}</p>}
                      </Td>
                      <Td className="text-mist-200">{match.result ? outcomeLabel(match.result.declaredOutcome, mySlot) : "—"}</Td>
                      <Td className="text-mist-200">{match.result ? outcomeLabel(match.result.finalOutcome, mySlot) : "—"}</Td>
                      <Td><MatchStatusBadge status={match.status as MatchStatus} /></Td>
                      <Td className="text-xs text-mist-400">{match.result ? VERIFICATION_LABELS[match.result.verificationStatus] ?? match.result.verificationStatus : "—"}</Td>
                      <Td>{match.disputes[0] ? <Badge tone="warning">{disputeLabel(match.disputes[0].status)}</Badge> : <span className="text-xs text-mist-500">No report</span>}</Td>
                      <Td className="whitespace-nowrap text-mist-300">{Number(match.entryFee) > 0 ? `${match.currency} ${Number(match.entryFee).toLocaleString("en-IN")}` : "—"}</Td>
                      <Td className="whitespace-nowrap text-mist-400">{match.result ? when(match.result.submittedAt) : "—"}</Td>
                    </Tr>
                  );
                })}
              </TBody>
            </Table>
          </div>
        </Card>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
          <span className="text-sm text-mist-500">Page {page} of {pages} · {total} matches</span>
          <div className="flex gap-2">
            {page > 1 && <ButtonLink href={link({ page: page - 1 })} variant="secondary" size="sm">Previous</ButtonLink>}
            {page < pages && <ButtonLink href={link({ page: page + 1 })} variant="secondary" size="sm">Next</ButtonLink>}
          </div>
        </nav>
      )}
      <p className="text-xs text-mist-500">Only finalized results count in your statistics.</p>
    </>
  );
}
