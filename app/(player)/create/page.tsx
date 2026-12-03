import type { Metadata } from "next";
import { requireUser } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { listMatchesForPlayer } from "@/lib/server/queries";
import { accountBlocker, activeMatchLimitMessage, reachedActiveLimit } from "@/lib/match-rules";
import { site } from "@/lib/site";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/states";
import { ButtonLink } from "@/components/ui/button";
import { CreateGameForm } from "./create-game-form";

export const metadata: Metadata = { title: "Create game" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;

export default async function CreateGamePage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const user = await requireUser();
  const [settings, active, { welcome }] = await Promise.all([getSettings(), listMatchesForPlayer(user.id, "active", 10), searchParams]);
  const accountProblem = accountBlocker(user, site.externalGame);
  const atLimit = reachedActiveLimit(active.length, settings.max_active_matches_per_player);
  const blocked = accountProblem ?? (settings.maintenance_mode ? "The platform is under maintenance. Matches cannot be created right now." : atLimit ? activeMatchLimitMessage(settings.max_active_matches_per_player) : null);

  return (
    <>
      <PageHeader title="Create game" description="Pick a price pool, create the match and share its ID with your opponent." />
      {welcome && <Notice tone="success">Welcome to {site.name}! Create your first game below. Add your {site.externalGame} name on your profile before you play.</Notice>}
      {blocked && <Notice tone={accountProblem || settings.maintenance_mode ? "warning" : "info"}>{blocked}{!user.gameName && user.status === "ACTIVE" && <> <ButtonLink href="/profile" variant="secondary" size="sm" className="ml-2 align-middle">Open profile</ButtonLink></>}</Notice>}
      <Card>
        <CardHeader title="New match" description="You become Player 1. The price pool is shown to both players." />
        <div className="p-5 sm:p-6">
          <CreateGameForm tiers={settings.price_pool_tiers} min={settings.price_pool_min} max={settings.price_pool_max} step={settings.price_pool_step} extra={settings.price_pool_extra} currency={settings.currency} disabledReason={blocked} />
        </div>
      </Card>
      <p className="text-center text-sm text-mist-500">Already have a match ID? <ButtonLink href="/matches" variant="ghost" size="sm">Join a match</ButtonLink></p>
    </>
  );
}
