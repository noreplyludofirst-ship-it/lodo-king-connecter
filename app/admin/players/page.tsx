import type { Metadata } from "next";
import Link from "next/link";
import { Search, Users } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { listPlayers, PLAYER_PAGE_SIZE, PLAYER_SORTS, PLAYER_STATUS_FILTERS, type PlayerSort } from "@/lib/server/players";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { Avatar } from "@/components/ui/cards";
import { EmptyState } from "@/components/ui/states";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";

export const metadata: Metadata = { title: "Players" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const STATUS_TONE = { ACTIVE: "success", RESTRICTED: "warning", SUSPENDED: "danger" } as const;
const SORT_LABELS: Record<PlayerSort, string> = { joined: "Joined", name: "Username", last_login: "Last sign-in", matches: "Matches played" };
const day = (date: Date | null) => (date ? date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Never");

export default async function PlayersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; sort?: string; dir?: string; page?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const query = (params.q ?? "").slice(0, 60);
  const status = (PLAYER_STATUS_FILTERS as readonly string[]).includes(params.status ?? "") ? params.status! : "all";
  const sort = (PLAYER_SORTS as readonly string[]).includes(params.sort ?? "") ? (params.sort as PlayerSort) : "joined";
  const direction = params.dir === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const { total, rows } = await listPlayers({ query, status, sort, direction, page });
  const pages = Math.max(1, Math.ceil(total / PLAYER_PAGE_SIZE));
  const link = (next: Record<string, string | number>) => {
    const merged = { q: query, status, sort, dir: direction, page, ...next };
    const qs = new URLSearchParams(Object.entries(merged).filter(([key, value]) => value !== "" && value !== "all" && !(key === "page" && value === 1) && !(key === "dir" && value === "desc") && !(key === "sort" && value === "joined")).map(([key, value]) => [key, String(value)]));
    return `/admin/players${qs.toString() ? `?${qs}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Players" description={`${total} player${total === 1 ? "" : "s"} match your filters. Open a player to see their statistics, matches and account actions.`} />
      <Card className="p-4 sm:p-5">
        <form action="/admin/players" className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]">
          <label className="relative">
            <span className="sr-only">Search by name, username, email or player ID</span>
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-500" />
            <input name="q" defaultValue={query} placeholder="Name, username, email or player ID" className="w-full rounded-xl border border-ink-700 bg-ink-900 py-2 pl-9 pr-3 text-sm text-mist-50 outline-none focus:border-brand-400" />
          </label>
          <select name="status" defaultValue={status} aria-label="Account status" className="rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-mist-50">
            <option value="all">All statuses</option><option value="ACTIVE">Active</option><option value="RESTRICTED">Restricted</option><option value="SUSPENDED">Suspended</option>
          </select>
          <select name="sort" defaultValue={sort} aria-label="Sort by" className="rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-mist-50">
            {PLAYER_SORTS.map((item) => <option key={item} value={item}>Sort: {SORT_LABELS[item]}</option>)}
          </select>
          <select name="dir" defaultValue={direction} aria-label="Sort direction" className="rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-mist-50">
            <option value="desc">Highest or newest first</option><option value="asc">Lowest or oldest first</option>
          </select>
          <button type="submit" className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Apply</button>
        </form>
      </Card>

      {rows.length === 0 ? <EmptyState icon={<Users aria-hidden className="h-6 w-6" />} title="No players found" description="Try a different search or filter." /> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table minWidth="58rem">
              <THead><tr><Th>Player</Th><Th>Email</Th><Th>Status</Th><Th>Matches</Th><Th>Wins</Th><Th>Joined</Th><Th>Last sign-in</Th></tr></THead>
              <TBody>
                {rows.map((player) => (
                  <Tr key={player.id}>
                    <Td>
                      <Link href={`/admin/players/${player.id}`} className="flex items-center gap-3 hover:text-brand-300">
                        <Avatar name={player.profile?.displayName ?? "Player"} src={player.profile?.avatarUrl} size="sm" />
                        <span className="min-w-0"><span className="block truncate font-semibold text-mist-50">{player.profile?.displayName}</span><span className="block truncate text-xs text-mist-500">@{player.profile?.username} · {player.profile?.playerCode}</span></span>
                      </Link>
                    </Td>
                    <Td className="break-all text-xs text-mist-400">{player.email}</Td>
                    <Td><Badge tone={STATUS_TONE[player.status]} dot>{player.status.toLowerCase()}</Badge></Td>
                    <Td className="text-mist-300">{player.stats.totalMatches}</Td>
                    <Td className="text-mist-300">{player.stats.wins}</Td>
                    <Td className="whitespace-nowrap text-mist-400">{day(player.createdAt)}</Td>
                    <Td className="whitespace-nowrap text-mist-400">{day(player.lastLoginAt)}</Td>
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
