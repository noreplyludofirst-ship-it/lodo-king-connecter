import type { Metadata } from "next";
import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { getSettings } from "@/lib/server/settings";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { nextChangeAt } from "@/lib/validation";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/states";
import { site } from "@/lib/site";
import { AvatarUploader, CopyButton, PasswordForm, ProfileForm, SignOutEverywhere } from "./profile-forms";
import { PhoneForm } from "./phone-form";

export const metadata: Metadata = { title: "Profile" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const day = (date: Date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const every = (days: number) => (days <= 0 ? "You can change it at any time." : `Can be changed once every ${days === 1 ? "day" : `${days} days`}.`);

export default async function ProfilePage() {
  const user = await requireUser();
  const [account, settings] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { createdAt: true, lastLoginAt: true, statusReason: true, profile: { select: { usernameChangedAt: true, gameNameChangedAt: true } } } }),
    getSettings(),
  ]);
  const usernameWait = nextChangeAt(account?.profile?.usernameChangedAt, settings.username_change_cooldown_days);
  const gameNameWait = user.gameName ? nextChangeAt(account?.profile?.gameNameChangedAt, settings.game_name_change_cooldown_days) : null;
  const statusTone = user.status === "ACTIVE" ? "success" : "warning";
  const facts: Array<[string, React.ReactNode]> = [
    ["Player ID", <span key="id" className="inline-flex items-center gap-1 font-display tracking-widest">{user.playerCode}<CopyButton value={user.playerCode} label="player ID" /></span>],
    ["Email", user.email],
    ["Member since", account ? day(account.createdAt) : "—"],
    ["Role", ROLE_LABELS[user.role]],
  ];

  return (
    <>
      <PageHeader title="Profile" description={`How other players see you, and the name you use in the game.`} />
      {user.status === "RESTRICTED" && <Notice tone="warning">Your account is restricted{account?.statusReason ? `: ${account.statusReason}` : ""}. You can still update your profile, but you cannot create or join matches.</Notice>}
      {!user.gameName && <Notice>Add your {site.externalGame} name below. You need it before you can create or join a match, and it is how your opponent finds you in the game.</Notice>}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6">
          <AvatarUploader name={user.displayName} avatarUrl={user.avatarUrl} />
          <div className="mt-5 text-center">
            <p className="break-words font-display text-xl font-bold">{user.displayName}</p>
            <p className="text-sm text-mist-400">@{user.username}</p>
            <div className="mt-3 flex justify-center"><Badge tone={statusTone} dot>{user.status === "ACTIVE" ? "Active account" : "Restricted account"}</Badge></div>
          </div>
          <dl className="mt-6 space-y-4 border-t border-ink-700 pt-5">
            {facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs font-medium uppercase tracking-wide text-mist-500">{label}</dt><dd className="mt-0.5 break-words text-sm text-mist-50">{value}</dd></div>)}
            <div><dt className="text-xs font-medium uppercase tracking-wide text-mist-500">{site.externalGame} name</dt><dd className="mt-0.5 break-words text-sm text-mist-50">{user.gameName ? <span className="inline-flex items-center gap-1">{user.gameName}<CopyButton value={user.gameName} label="game name" /></span> : <span className="text-mist-400">Not set yet</span>}</dd></div>
          </dl>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Edit profile" description="Your player ID never changes." />
            <div className="p-5">
              <ProfileForm
                profile={{ displayName: user.displayName, username: user.username, gameName: user.gameName }}
                gameLabel={site.externalGame}
                usernameNote={usernameWait ? `You can change your username again on ${day(usernameWait)}.` : `3–20 lowercase letters, numbers or underscores. ${every(settings.username_change_cooldown_days)}`}
                gameNameNote={gameNameWait ? `You can change your game name again on ${day(gameNameWait)}.` : `Separate from your username here. ${every(settings.game_name_change_cooldown_days)} Locked while you have an unfinished match.`}
              />
            </div>
          </Card>
          <Card>
            <CardHeader title="Phone number" description="Used with your password to sign in." />
            <PhoneForm current={(await prisma.user.findUnique({ where: { id: user.id }, select: { phone: true } }))?.phone ?? null} />
          </Card>
          <Card>
            <CardHeader title="Password" description="Changing your password signs you out on your other devices." />
            <div className="p-5"><PasswordForm /></div>
          </Card>
          <Card>
            <CardHeader title="Sessions" description={account?.lastLoginAt ? `Last sign-in: ${account.lastLoginAt.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}` : undefined} />
            <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-mist-400">If you signed in on a device you no longer use, end every session at once.</p><SignOutEverywhere /></div>
          </Card>
        </div>
      </div>
    </>
  );
}
