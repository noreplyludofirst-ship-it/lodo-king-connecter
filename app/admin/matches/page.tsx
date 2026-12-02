import type { Metadata } from "next";
import Link from "next/link";
import { Search, Swords } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { listAdminMatches, ADMIN_PAGE_SIZE } from "@/lib/server/admin-lists";
import { outcomeLabel } from "@/lib/stats";
import { MatchStatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import type { MatchStatus } from "@/lib/matches";

export const metadata: Metadata = { title: "Matches" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const day = (date: Date) => date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function AdminMatchesPage({ searchParams }: { searchParams: Promise<{ code?: string; status?: string; from?: string; to?: string; player?: string; page?: string }> }) {
  await requireAdmin();
  const p = await searchParams;
  const filters = { code: p.code ?? "", status: p.status ?? "all", from: p.from ?? "", to: p.to ?? "", player: p.player ?? "" };
  const page = Math.max(1, Number.parseInt(p.page ?? "1", 10) || 1);
  const { total, rows } = await listAdminMatches({ ...filters, page });
  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const link = (next: Record<string, string | number>) => {
    const qs = new URLSearchParams(Object.entries({ ...filters, page, ...next }).filter(([k, v]) => v !== "" && v !== "all" && !(k === "page" && Number(v) === 1)).map(([k, v]) => [k, String(v)]));
    return `/admin/matches${qs.toString() ? `?${qs}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Matches" description={`${total} match${total === 1 ? "" : "es"} match your filters. Open one to review its players, result, evidence and history.`} />
      <Card className="p-4 sm:p-5">
        <form action="/admin/matches" className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto_auto_minmax(0,1fr)_auto]">
          <label className="relative"><span className="sr-only">Match ID</span><Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-500" /><input name="code" defaultValue={filters.code} placeholder="Match ID" className="w-full rounded-xl border border-ink-700 bg-ink-900 py-2 pl-9 pr-3 text-sm text-mist-50 outline-none focus:border-brand-400" /></label>
          <select name="status" defaultValue={filters.status} aria-label="Status" className="rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-mist-50">
            <option value="all">All statuses</option><option value="pending">Pending (still open)</option><option value="IN_PROGRESS">In progress</option><option value="UNDER_ADMIN_REVIEW">Under admin review</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option>
          </select>
          <input type="date" name="from" defaultValue={filters.from} aria-label="Created from" className="rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-mist-50" />
          <input type="date" name="to" defaultValue={filters.to} aria-label="Created to" className="rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-mist-50" />
          <input name="player" defaultValue={filters.player} placeholder="Player username, player ID or email" aria-label="Player" className="rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-mist-50" />
          <button type="submit" className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Apply</button>
        </form>
      </Card>

      {rows.length === 0 ? <EmptyState icon={<Swords aria-hidden className="h-6 w-6" />} title="No matches found" description="Try different filters." /> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table minWidth="60rem">
              <THead><tr><Th>Match</Th><Th>Players</Th><Th>Created</Th><Th>Status</Th><Th>Final</Th><Th>Verification</Th><Th>Reports</Th><Th>Price</Th></tr></THead>
              <TBody>
                {rows.map((match) => (
                  <Tr key={match.code}>
                    <Td><Link href={`/admin/reviews/${match.code}`} className="font-display font-bold tracking-[0.15em] text-mist-50 hover:text-brand-300">{match.code}</Link></Td>
                    <Td className="text-mist-300">{match.players.map((player) => <span key={player.slot} className="block text-xs">{player.user.profile?.displayName ?? "Player"} <span className="text-mist-500">@{player.user.profile?.username} · {player.gameName}</span></span>)}</Td>
                    <Td className="whitespace-nowrap text-xs text-mist-400">{day(match.createdAt)}</Td>
                    <Td><MatchStatusBadge status={match.status as MatchStatus} /></Td>
                    <Td className="text-mist-200">{match.result?.finalOutcome ? outcomeLabel(match.result.finalOutcome, null) : "—"}</Td>
                    <Td className="text-xs text-mist-400">{match.result ? match.result.verificationStatus.replace(/_/g, " ").toLowerCase() : "—"}</Td>
                    <Td className="text-xs text-mist-400">{match.disputes.length ? "Open" : "—"}</Td>
                    <Td className="whitespace-nowrap text-mist-300">{Number(match.entryFee) > 0 ? `${match.currency} ${Number(match.entryFee).toLocaleString("en-IN")}` : "—"}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </div>
        </Card>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
          <span className="text-sm text-mist-500">Page {page} of {pages}</span>
          <div className="flex gap-2">
            {page > 1 && <ButtonLink href={link({ page: page - 1 })} variant="secondary" size="sm">Previous</ButtonLink>}
            {page < pages && <ButtonLink href={link({ page: page + 1 })} variant="secondary" size="sm">Next</ButtonLink>}
          </div>
        </nav>
      )}
    </>
  );
}
