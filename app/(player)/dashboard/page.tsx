import type { Metadata } from "next";
import { CircleCheck, CircleDashed, Flag, Percent, Plus, Swords, Trophy } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { listMatchesForPlayer } from "@/lib/server/queries";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { MatchCard, StatCard } from "@/components/ui/cards";
import { EmptyState, Notice } from "@/components/ui/states";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Dashboard" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const user = await requireUser();
  const { welcome } = await searchParams;
  const [stats, activeMatches, openDisputes] = await Promise.all([
    prisma.playerStatistics.findUnique({ where: { userId: user.id } }),
    listMatchesForPlayer(user.id, "active", 4),
    prisma.matchDispute.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW", "EVIDENCE_REQUESTED"] }, match: { players: { some: { userId: user.id } } } } }),
  ]);
  const played = stats?.matchesPlayed ?? 0;
  const winRate = played > 0 ? `${Math.round(((stats?.wins ?? 0) / played) * 100)}%` : "—";
  const steps = [
    { done: true, label: "Account created", detail: `Player ID ${user.playerCode}` },
    { done: Boolean(user.gameName), label: `Add your ${site.externalGame} name`, detail: user.gameName ? `In game: ${user.gameName}` : "Needed so your opponent can find you and results can be checked" },
    { done: played > 0, label: "Play your first match", detail: played > 0 ? `${played} finished` : "Create a match or join one with a match ID" },
  ];

  return (
    <>
      <section aria-label="Welcome" className="relative overflow-hidden rounded-2xl border border-brand-400/30 bg-gradient-to-br from-brand-600 via-brand-500 to-brand-700 p-6 text-white shadow-glow sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gold-400/25 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/75">Welcome back</p>
            <h1 className="mt-1 truncate font-display text-3xl font-bold sm:text-4xl">Hi, {user.displayName}</h1>
            <p className="mt-2 max-w-xl text-sm text-white/85">
              {activeMatches.length > 0
                ? `You have ${activeMatches.length} active match${activeMatches.length === 1 ? "" : "es"}. Open one to keep it moving.`
                : "No match in play. Start a game and share its ID with your opponent."}
              {!user.gameName && " Add your game name so opponents can find you."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/create" size="lg" variant="gold"><Plus aria-hidden className="h-5 w-5" />Create game</ButtonLink>
            <ButtonLink href="/matches" size="lg" variant="secondary" className="border-white/40 bg-white/10 text-white hover:bg-white/20">Join with ID</ButtonLink>
            {!user.gameName && <ButtonLink href="/profile" size="lg" variant="ghost" className="text-white hover:bg-white/15">Add game name</ButtonLink>}
          </div>
        </div>
      </section>
      {welcome && <Notice tone="success">Welcome to {site.name}! Your account is ready. Next, add your {site.externalGame} name on your profile.</Notice>}
      {user.status === "RESTRICTED" && <Notice tone="warning">Your account is restricted, so you cannot create or join matches right now. Contact support for details.</Notice>}

      <section aria-label="Your statistics" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Matches played" value={played} hint="Finalised results only" icon={<Swords aria-hidden className="h-5 w-5" />} />
        <StatCard label="Wins" value={stats?.wins ?? 0} hint={`${stats?.losses ?? 0} losses · ${stats?.draws ?? 0} draws`} icon={<Trophy aria-hidden className="h-5 w-5" />} accent="gold" />
        <StatCard label="Win rate" value={winRate} hint={played > 0 ? "Across all finished matches" : "Appears after your first match"} icon={<Percent aria-hidden className="h-5 w-5" />} accent="green" />
        <StatCard label="Open disputes" value={openDisputes} hint="On your matches" icon={<Flag aria-hidden className="h-5 w-5" />} accent={openDisputes > 0 ? "red" : "neutral"} />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Active matches" description="Matches that are waiting, in play or awaiting a result." action={<ButtonLink href="/matches" variant="ghost" size="sm">View all</ButtonLink>} />
          {activeMatches.length === 0
            ? <EmptyState icon={<Swords aria-hidden className="h-6 w-6" />} title="No active matches" description="When you create or join a match it appears here with its match ID and status." />
            : <div className="grid gap-3 p-4">{activeMatches.map((match, index) => <div key={match.code} className={index >= 2 ? "hidden lg:block" : undefined}><MatchCard match={match} href={`/matches/${match.code}`} /></div>)}</div>}
        </Card>
        <Card className="hidden lg:block">
          <CardHeader title="Get match-ready" description="Three steps to your first result." />
          <ol className="space-y-1 p-3">
            {steps.map((step) => (
              <li key={step.label} className="flex items-start gap-3 rounded-xl px-2 py-2.5">
                {step.done ? <CircleCheck aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-success" /> : <CircleDashed aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-mist-500" />}
                <div className="min-w-0"><p className="text-sm font-medium text-mist-50">{step.label}<span className="sr-only">{step.done ? " (done)" : " (to do)"}</span></p><p className="text-xs text-mist-400">{step.detail}</p></div>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </>
  );
}
