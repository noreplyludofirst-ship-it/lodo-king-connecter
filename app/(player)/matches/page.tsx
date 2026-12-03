import type { Metadata } from "next";
import { Swords, Users } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { listMatchesForPlayer, listOpenMatches } from "@/lib/server/queries";
import { accountBlocker, activeMatchLimitMessage, reachedActiveLimit } from "@/lib/match-rules";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { MatchCard } from "@/components/ui/cards";
import { EmptyState, Notice } from "@/components/ui/states";
import { site } from "@/lib/site";
import { CreateMatchButton, JoinMatchForm, JoinThisMatch } from "./match-actions";
import { LiveRefresh } from "@/components/shell/live-refresh";
import { Avatar } from "@/components/ui/cards";
import { payoutPreview } from "@/lib/payout";

export const metadata: Metadata = { title: "Matches" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;

export default async function MatchesPage({ searchParams }: { searchParams: Promise<{ left?: string }> }) {
  const user = await requireUser();
  const [{ left }, settings, matches, openMatches] = await Promise.all([searchParams, getSettings(), listMatchesForPlayer(user.id, "active"), listOpenMatches(user.id)]);
  const accountProblem = accountBlocker(user, site.externalGame);
  const atLimit = reachedActiveLimit(matches.length, settings.max_active_matches_per_player);
  const blocked = accountProblem ?? (settings.maintenance_mode ? "The platform is under maintenance. Matches cannot be created or joined right now." : atLimit ? activeMatchLimitMessage(settings.max_active_matches_per_player) : null);

  return (
    <>
      <PageHeader title="Matches" description="Create a 2-player match and share its match ID, or join a match with an ID someone sent you." action={<CreateMatchButton tiers={settings.price_pool_tiers} min={settings.price_pool_min} max={settings.price_pool_max} step={settings.price_pool_step} extra={settings.price_pool_extra} currency={settings.currency} disabledReason={blocked} />} />
      {left && <Notice>You left the match. The host has been told.</Notice>}
      {blocked && <Notice tone={accountProblem || settings.maintenance_mode ? "warning" : "info"}>{blocked}{!user.gameName && user.status === "ACTIVE" && <> <ButtonLink href="/profile" variant="secondary" size="sm" className="ml-2 align-middle">Open profile</ButtonLink></>}</Notice>}

      <Card>
        <CardHeader title="Join a match" description="Type or paste the 8-character match ID, or the whole invitation link." />
        <div className="p-5">{accountProblem || settings.maintenance_mode ? <p className="text-sm text-mist-400">Joining is unavailable for now.</p> : <JoinMatchForm />}</div>
      </Card>

      <Card>
        <CardHeader title="Open matches" description="Matches from other players that are waiting for an opponent. Join one to play." />
        <LiveRefresh url="/api/matches/open/stream" />
        {openMatches.length === 0
          ? <EmptyState icon={<Users aria-hidden className="h-6 w-6" />} title="No open matches right now" description="When another player creates a match it appears here. You can also create your own." />
          : (
            <ul className="grid gap-3 p-4 lg:grid-cols-2">
              {openMatches.map((open) => {
                const host = open.players[0];
                const profile = host?.user.profile;
                const price = Number(open.entryFee) > 0 ? `${open.currency} ${Number(open.entryFee).toLocaleString("en-IN")}` : "Free";
                return (
                  <li key={open.code} className="flex flex-col gap-4 rounded-xl border border-ink-700 bg-ink-900 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={profile?.displayName ?? "Player"} src={profile?.avatarUrl} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-mist-50">{profile?.displayName ?? "Player"} <span className="font-normal text-mist-500">@{profile?.username}</span></p>
                        <p className="truncate text-xs text-mist-400">In game: {host?.gameName} · Match {open.code}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-sm text-mist-300">Price pool {price}</span>{Number(open.entryFee) > 0 && <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-r from-brand-600 to-brand-500 px-3 py-1 text-white shadow-glow"><span className="text-[10px] font-bold uppercase tracking-widest text-white/85">Winner gets</span><span className="font-display text-base font-black">{open.currency} {payoutPreview(Number(open.entryFee)).winner.toLocaleString("en-IN")}</span></span>}</div>
                      </div>
                    </div>
                    <JoinThisMatch code={open.code} disabledReason={blocked} />
                  </li>
                );
              })}
            </ul>
          )}
      </Card>

      <Card>
        <CardHeader title="Your active matches" description={settings.max_active_matches_per_player > 0 ? `You can have ${settings.max_active_matches_per_player} unfinished matches at a time.` : "You can have as many unfinished matches as you like."} />
        {matches.length === 0
          ? <EmptyState icon={<Swords aria-hidden className="h-6 w-6" />} title="No active matches" description="Create a match to get a match ID, or join one above." />
          : <div className="grid gap-3 p-4 lg:grid-cols-2">{matches.map((match) => <MatchCard key={match.code} match={match} href={`/matches/${match.code}`} />)}</div>}
      </Card>
    </>
  );
}
