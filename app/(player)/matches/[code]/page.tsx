import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck, Clock3, Hourglass, ListChecks, ShieldCheck, Smartphone, Users } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { getMatchForViewer, type MatchView, expireRoomCodeIfDue } from "@/lib/server/matches";
import { getSettings } from "@/lib/server/settings";
import { accountBlocker, cancelBlocker, leaveBlocker } from "@/lib/match-rules";
import { Badge, MatchStatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PlayerCard } from "@/components/ui/cards";
import { EmptyState, Notice } from "@/components/ui/states";
import { site } from "@/lib/site";
import { CancelMatchButton, Countdown, CopyField, InviteLinkField, JoinThisMatch, LeaveMatchButton, ReadyControl, ShareInvite } from "../match-actions";
import { LiveRefresh } from "@/components/shell/live-refresh";
import { RoomCodeBox } from "../room-code";
import { payoutPreview } from "@/lib/payout";

export const metadata: Metadata = { title: "Match" };
// Blocking route: the page needs its data before it renders, so it is not prerendered as a shell.
export const instant = false;

/** Both seats are filled, so readiness can be set. */
const bothSeatedReady = (match: Extract<MatchView, { view: "lobby" }>) => match.players[0] !== null && match.players[1] !== null;
const when = (date: Date) => date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function Rules({ rules }: { rules: Extract<MatchView, { view: "lobby" }>["rules"] }) {
  return (
    <Card>
      <CardHeader title="Match rules" description="The rules in force when this match was created." />
      <div className="p-5">
        {rules.rules.length === 0 ? <p className="text-sm text-mist-400">No rules have been published.</p> : <ol className="space-y-3">{rules.rules.map((rule, index) => <li key={rule} className="flex gap-3 text-sm text-mist-200"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600/20 text-xs font-bold text-brand-300">{index + 1}</span>{rule}</li>)}</ol>}
        <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-ink-700 pt-5 text-sm sm:grid-cols-3">
          <div><dt className="text-xs uppercase tracking-wide text-mist-500">Match length</dt><dd className="mt-0.5 text-mist-50">About {rules.matchDurationMinutes} min</dd></div>
          <div><dt className="text-xs uppercase tracking-wide text-mist-500">Submit result within</dt><dd className="mt-0.5 text-mist-50">{rules.resultDeadlineMinutes} min</dd></div>
          <div><dt className="text-xs uppercase tracking-wide text-mist-500">Report a problem within</dt><dd className="mt-0.5 text-mist-50">{rules.disputeDeadlineMinutes} min</dd></div>
        </dl>
      </div>
    </Card>
  );
}

function Price({ price }: { price: string | null }) {
  return <div className="rounded-xl border border-ink-700 bg-ink-900 px-4 py-3"><p className="text-xs font-medium uppercase tracking-wide text-mist-500">Price pool</p><p className="mt-0.5 text-sm font-semibold text-mist-50">{price ?? "Free match"}</p></div>;
}

export default async function MatchPage({ params }: { params: Promise<{ code: string }> }) {
  const user = await requireUser();
  const { code } = await params;
  await expireRoomCodeIfDue(code);
  const [match, settings] = await Promise.all([getMatchForViewer(code, user), getSettings()]);
  if (!match) notFound();
  const back = <ButtonLink href="/matches" variant="ghost" size="sm">← All matches</ButtonLink>;

  /* ---- Someone else's match that can no longer be joined ---- */
  if (match.view === "closed") {
    return (
      <>
        {back}
        <Card>
          <EmptyState icon={<Users aria-hidden className="h-6 w-6" />} title={match.reason} description={`Match ${match.code} cannot be joined. Ask your opponent for a new match ID, or create a match yourself.`} action={<ButtonLink href="/matches">Go to matches</ButtonLink>} />
        </Card>
      </>
    );
  }

  /* ---- Invitation: an open match the viewer has not joined yet ---- */
  if (match.view === "preview") {
    const problem = accountBlocker(user, site.externalGame) ?? (settings.maintenance_mode ? "The platform is under maintenance. Matches cannot be joined right now." : null);
    return (
      <>
        {back}
        <Card className="overflow-hidden">
          <div className="border-b border-ink-700 bg-gradient-to-br from-brand-600/20 to-transparent p-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-300">Match invitation</p>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{match.host?.displayName ?? "A player"} invited you to a match</h1>
            <div className="mt-3 flex flex-wrap items-center gap-3"><span className="font-display text-lg font-bold tracking-[0.25em] text-mist-50">{match.code}</span><MatchStatusBadge status={match.status} /></div>
          </div>
          <div className="grid gap-6 p-6 lg:grid-cols-2">
            <div className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-mist-400">Players</h2>
              <PlayerCard player={match.host} slot={1} tag={<Badge tone="info">Host</Badge>} />
              <PlayerCard player={null} slot={2} />
              <Price price={match.price} />
            </div>
            <div className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-mist-400">Join this match</h2>
              <p className="text-sm text-mist-300">You will take the Player 2 slot and play as <span className="font-semibold text-mist-50">{user.gameName ?? "(no game name yet)"}</span> in the game.</p>
              {problem && <Notice tone="warning">{problem}{!user.gameName && user.status === "ACTIVE" && <> <ButtonLink href="/profile" variant="secondary" size="sm" className="ml-2 align-middle">Open profile</ButtonLink></>}</Notice>}
              <JoinThisMatch code={match.code} disabledReason={problem} />
            </div>
          </div>
        </Card>
        <Rules rules={match.rules} />
      </>
    );
  }

  /* ---- Lobby: the two players (and admins) ---- */
  const [one, two] = match.players;
  const seats = match.players.filter((player) => player !== null).map((player) => ({ slot: player.slot, userId: player.userId }));
  const hostId = one?.isHost ? one.userId : two?.isHost ? two.userId : "";
  const rulesInput = { status: match.status, createdById: hostId, players: seats };
  const canCancel = match.isParticipant && cancelBlocker(rulesInput, user.id, settings.cancel_after_join_allowed) === null;
  const canLeave = match.isParticipant && leaveBlocker(rulesInput, user.id) === null;
  const waiting = match.status === "WAITING_FOR_PLAYERS", ready = match.status === "READY", cancelled = match.status === "CANCELLED";
  const starting = match.status === "STARTING", inProgress = match.status === "IN_PROGRESS";
  const me = match.players.find((player) => player?.userId === user.id) ?? null;
  const opponent = match.players.find((player) => player && player.userId !== user.id) ?? null;
  const invitePath = `/matches/${match.code}`;
  const readyTag = (player: typeof one) => player ? <Badge tone={player.isReady ? "success" : "neutral"} dot>{player.isReady ? "Ready" : "Not ready"}</Badge> : undefined;
  const steps = [
    { icon: Users, text: "Confirm both players' game usernames." },
    { icon: Smartphone, text: `Open the game app.` },
    { icon: ListChecks, text: "Follow the agreed game setup." },
    { icon: Hourglass, text: "Play the match." },
    { icon: Smartphone, text: "Return to this platform after completing the game." },
    { icon: ShieldCheck, text: "Submit the result and evidence." },
  ];

  return (
    <>
      <LiveRefresh url={`/api/matches/${match.code}/events`} />
      {back}
      {!match.isParticipant && <Notice>You are viewing this match as an administrator.</Notice>}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-ink-700 bg-gradient-to-br from-brand-600/15 to-transparent p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-300">Match lobby</p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{waiting ? "Waiting for your opponent" : ready ? "Mark yourselves ready" : starting ? "Get ready to play" : inProgress ? "Match in progress" : match.status === "VERIFIED" ? "Result submitted" : match.status === "UNDER_ADMIN_REVIEW" ? "Result under review" : match.status === "COMPLETED" ? "Match finished" : cancelled ? "Match cancelled" : "Match"}</h1>
            <p className="mt-1 text-sm text-mist-400">Created {when(match.createdAt)}</p>
          </div>
          <MatchStatusBadge status={match.status} />
        </div>

        <div className="border-b border-ink-700 p-5 sm:p-6">
          <div className="relative overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 p-5 text-mist-50 sm:p-6">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-mist-500">Your stake</p>
            <p className="mt-1 font-display text-4xl font-black tracking-tight sm:text-5xl">{match.price ?? "Free match"}</p>
            {match.stake > 0 && (() => {
              const p = payoutPreview(match.stake);
              return (
                <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-ink-700 bg-ink-800 p-3 text-sm">
                  <div><dt className="text-[10px] uppercase tracking-wider text-mist-500">Pool</dt><dd className="font-bold">{match.currency} {p.pool.toLocaleString("en-IN")}</dd></div>
                  <div><dt className="text-[10px] uppercase tracking-wider text-mist-500">Platform 5%</dt><dd className="font-bold">{match.currency} {p.fee.toLocaleString("en-IN")}</dd></div>
                  <div className="col-span-3 mt-1 flex items-center justify-between gap-3 rounded-lg bg-white px-4 py-3 text-ink-950 shadow-glow sm:col-span-1 sm:block sm:py-2"><dt className="text-[10px] font-bold uppercase tracking-widest text-gold-400">Winner gets</dt><dd className="font-display text-2xl font-black text-gold-400">{match.currency} {p.winner.toLocaleString("en-IN")}</dd></div>
                </dl>
              );
            })()}
            <p className="mt-3 text-xs text-mist-500">Preview only. Real money is switched off, so nothing is charged or paid.</p>
          </div>
        </div>
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-5">
          <div className="space-y-3 lg:col-span-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-mist-400">Players</h2>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
              <PlayerCard player={one} slot={1} tag={<span className="flex basis-full flex-wrap gap-2"><Badge tone="info">{one?.userId === user.id ? "You · Host" : "Host"}</Badge>{readyTag(one)}</span>} />
              <span className="text-center text-xs font-bold uppercase tracking-widest text-mist-500">vs</span>
              <PlayerCard player={two} slot={2} tag={two ? <span className="flex basis-full flex-wrap gap-2"><Badge tone="success" dot>{two.userId === user.id ? "You · Joined" : "Joined"}</Badge>{readyTag(two)}</span> : undefined} />
            </div>
            {waiting && <div role="status" className="flex items-center gap-3 rounded-xl border border-dashed border-ink-600 px-4 py-3 text-sm text-mist-300"><Hourglass aria-hidden className="h-5 w-5 shrink-0 animate-pulse text-brand-300" />Waiting for Player 2 to join. This page updates on its own.</div>}
            {ready && <div role="status" className="flex items-center gap-3 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-mist-200"><CircleCheck aria-hidden className="h-5 w-5 shrink-0 text-success" />The match is full. Both player slots are taken and nobody else can join.</div>}
            <RoomCodeBox code={match.code} isHost={match.roomCodeOwnerId === user.id} hostName={[one, two].find((p) => p?.userId === match.roomCodeOwnerId)?.displayName ?? "the chosen player"} roomCode={match.roomCode ?? null} deadlineAt={match.roomDeadlineAt ? match.roomDeadlineAt.toISOString() : null} status={match.status} />
            {starting && match.countdownEndsAt && <Countdown code={match.code} endsAt={match.countdownEndsAt.toISOString()} />}
            {inProgress && <Notice tone="success">The match is in progress. Play it in the game app, then come back here to submit the result.</Notice>}
            {(match.status === "VERIFIED" || match.status === "UNDER_ADMIN_REVIEW" || match.status === "COMPLETED") && <Notice tone={match.status === "UNDER_ADMIN_REVIEW" ? "warning" : "success"}>{match.status === "VERIFIED" ? "A result has been submitted and passed the automatic checks. It is open for reports for a short time." : match.status === "UNDER_ADMIN_REVIEW" ? "The result is on hold while an admin reviews it." : "This match is finished."} <ButtonLink href={`/matches/${match.code}/result`} variant="secondary" size="sm" className="ml-2 align-middle">View result</ButtonLink></Notice>}
            {cancelled && <Notice tone="warning">{match.cancelReason ?? "This match was cancelled."}{match.cancelledAt ? ` (${when(match.cancelledAt)})` : ""}</Notice>}
            <div className="grid gap-3 sm:grid-cols-2">
              <Price price={match.price} />
              <div className="rounded-xl border border-ink-700 bg-ink-900 px-4 py-3"><p className="text-xs font-medium uppercase tracking-wide text-mist-500">Players</p><p className="mt-0.5 flex items-center gap-2 text-sm font-semibold text-mist-50"><Clock3 aria-hidden className="h-4 w-4 text-mist-400" />{seats.length} of 2 joined</p></div>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-mist-400">{waiting ? "Invite your opponent" : "Match ID"}</h2>
            <CopyField label="Match ID" value={match.code} />
            {me?.gameName && <CopyField label="Your game name" value={me.gameName} />}
            {opponent?.gameName && <CopyField label="Opponent's game name" value={opponent.gameName} />}
            {match.isParticipant && inProgress && <div className="border-t border-ink-700 pt-4"><ButtonLink href={`/matches/${match.code}/result`} size="lg" className="w-full sm:w-auto">Submit result</ButtonLink></div>}
            {match.isParticipant && (ready || starting) && bothSeatedReady(match) && match.roomCode && <div className="space-y-3 border-t border-ink-700 pt-4"><p className="text-sm font-semibold text-mist-50">Your readiness</p><ReadyControl code={match.code} ready={Boolean(me?.isReady)} /></div>}
            {waiting && <><InviteLinkField path={invitePath} /><ShareInvite code={match.code} path={invitePath} /></>}
            {(canCancel || canLeave) && <div className="flex flex-wrap gap-2 border-t border-ink-700 pt-4">{canCancel && <CancelMatchButton code={match.code} opponentJoined={seats.length === 2} />}{canLeave && <LeaveMatchButton code={match.code} />}</div>}
          </div>
        </div>
      </Card>

      {!cancelled && (
        <Card>
          <CardHeader title="How to play this match" description="Follow these steps in order." />
          <ol className="grid gap-3 p-5 sm:grid-cols-2">
            {steps.map(({ icon: Icon, text }, index) => <li key={text} className="flex items-start gap-3 rounded-xl border border-ink-700 bg-ink-900 p-4"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600/20 text-brand-300"><Icon aria-hidden className="h-4 w-4" /></span><p className="text-sm text-mist-200"><span className="mr-1 font-semibold text-mist-50">{index + 1}.</span>{text}</p></li>)}
          </ol>
          <p className="border-t border-ink-700 px-5 py-4 text-sm text-mist-400">This platform records the match and its result. It does not control or read the game; players follow these steps themselves.</p>
        </Card>
      )}
      <Rules rules={match.rules} />
    </>
  );
}
