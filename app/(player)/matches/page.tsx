import type { Metadata } from "next";
import { Swords } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { listMatchesForPlayer } from "@/lib/server/queries";
import { accountBlocker, activeMatchLimitMessage } from "@/lib/match-rules";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { MatchCard } from "@/components/ui/cards";
import { EmptyState, Notice } from "@/components/ui/states";
import { site } from "@/lib/site";
import { CreateMatchButton, JoinMatchForm } from "./match-actions";

export const metadata: Metadata = { title: "Matches" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;

export default async function MatchesPage({ searchParams }: { searchParams: Promise<{ left?: string }> }) {
  const user = await requireUser();
  const [{ left }, settings, matches] = await Promise.all([searchParams, getSettings(), listMatchesForPlayer(user.id, "active")]);
  const accountProblem = accountBlocker(user, site.externalGame);
  const atLimit = matches.length >= settings.max_active_matches_per_player;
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
        <CardHeader title="Your active matches" description={`You can have ${settings.max_active_matches_per_player} unfinished match${settings.max_active_matches_per_player === 1 ? "" : "es"} at a time.`} />
        {matches.length === 0
          ? <EmptyState icon={<Swords aria-hidden className="h-6 w-6" />} title="No active matches" description="Create a match to get a match ID, or join one above." />
          : <div className="grid gap-3 p-4 lg:grid-cols-2">{matches.map((match) => <MatchCard key={match.code} match={match} href={`/matches/${match.code}`} />)}</div>}
      </Card>
    </>
  );
}
