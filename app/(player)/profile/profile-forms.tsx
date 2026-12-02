"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Camera, Check, Copy, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { Avatar } from "@/components/ui/cards";
import { useToast } from "@/components/ui/toast";
import { AVATAR_MAX_BYTES } from "@/lib/validation";
import { changePassword, removeAvatar, signOutEverywhere, updateProfile, uploadAvatar, type ProfileState } from "./actions";

const initial: ProfileState = {};

/** Shows a toast when an action finishes, once per result. */
function useResultToast(state: ProfileState) {
  const toast = useToast();
  const seen = useRef<ProfileState>(initial);
  useEffect(() => {
    if (state === seen.current) return;
    seen.current = state;
    if (state.ok && state.message) toast.success(state.message);
    else if (state.error && !state.fieldErrors) toast.error(state.error);
  }, [state, toast]);
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();
  async function copy() {
    try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { toast.error("Could not copy. Select the text and copy it manually."); }
  }
  return <button type="button" onClick={copy} aria-label={copied ? `${label} copied` : `Copy ${label}`} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-mist-400 hover:bg-ink-700 hover:text-mist-50">{copied ? <Check aria-hidden className="h-4 w-4 text-success" /> : <Copy aria-hidden className="h-4 w-4" />}</button>;
}

export function AvatarUploader({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  const [state, action, pending] = useActionState(uploadAvatar, initial);
  const [removing, startRemove] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useToast();
  useResultToast(state);

  function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > AVATAR_MAX_BYTES) { toast.error("Image must be 2 MB or smaller"); event.target.value = ""; return; }
    formRef.current?.requestSubmit();
  }
  function remove() {
    startRemove(async () => {
      const result = await removeAvatar();
      setConfirming(false);
      if (result.ok) toast.success(result.message ?? "Removed"); else toast.error(result.error ?? "Could not remove the picture");
    });
  }
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative">
        <Avatar name={name} src={avatarUrl} size="lg" />
        {pending && <span className="absolute inset-0 flex items-center justify-center rounded-full bg-ink-950/70 text-xs text-mist-50" role="status">Saving…</span>}
      </div>
      <form ref={formRef} action={action} className="flex flex-wrap justify-center gap-2">
        <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-ink-600 bg-ink-800 px-3 text-sm font-semibold text-mist-50 hover:border-ink-500 hover:bg-ink-700 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-400">
          <Camera aria-hidden className="h-4 w-4" />{avatarUrl ? "Change picture" : "Upload picture"}
          <input type="file" name="avatar" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={onPick} disabled={pending} />
        </label>
        {avatarUrl && <Button variant="ghost" size="sm" onClick={() => setConfirming(true)} disabled={pending}><Trash2 aria-hidden className="h-4 w-4" />Remove</Button>}
      </form>
      <p className="text-center text-xs text-mist-500">PNG, JPG or WebP, up to 2 MB.</p>
      <ConfirmDialog open={confirming} onClose={() => setConfirming(false)} onConfirm={remove} loading={removing} title="Remove your profile picture?" description="Your initials will be shown instead." confirmLabel="Remove picture" danger />
    </div>
  );
}

export function ProfileForm({ profile, gameLabel, usernameNote, gameNameNote }: { profile: { displayName: string; username: string; gameName: string | null }; gameLabel: string; usernameNote: string; gameNameNote: string }) {
  const [state, action, pending] = useActionState(updateProfile, initial);
  useResultToast(state);
  const errors = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="Display name" name="displayName" required maxLength={40} defaultValue={profile.displayName} error={errors.displayName} hint="Shown to other players." />
        <Input label="Username" name="username" required maxLength={20} autoCapitalize="none" spellCheck={false} defaultValue={profile.username} error={errors.username} hint={usernameNote} />
      </div>
      <Input label={`${gameLabel} name`} name="gameName" maxLength={30} autoCapitalize="none" spellCheck={false} defaultValue={profile.gameName ?? ""} error={errors.gameName} hint={gameNameNote} placeholder={`Exactly as it appears in ${gameLabel}`} />
      <div className="flex justify-end"><Button type="submit" loading={pending}>{pending ? "Saving…" : "Save changes"}</Button></div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, initial);
  const formRef = useRef<HTMLFormElement>(null);
  useResultToast(state);
  useEffect(() => { if (state.ok) formRef.current?.reset(); }, [state]);
  const errors = state.fieldErrors ?? {};
  return (
    <form ref={formRef} action={action} className="space-y-5" noValidate>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      {state.ok && <Notice tone="success">{state.message}</Notice>}
      <Input label="Current password" name="currentPassword" type="password" autoComplete="current-password" required error={errors.currentPassword} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="New password" name="newPassword" type="password" autoComplete="new-password" required error={errors.newPassword} hint="At least 8 characters, with a letter and a number." />
        <Input label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" required error={errors.confirmPassword} />
      </div>
      <div className="flex justify-end"><Button type="submit" loading={pending}>{pending ? "Changing…" : "Change password"}</Button></div>
    </form>
  );
}

export function SignOutEverywhere() {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>Sign out on all devices</Button>
      <ConfirmDialog open={open} onClose={() => setOpen(false)} onConfirm={() => start(() => signOutEverywhere())} loading={pending} title="Sign out everywhere?" description="You will be signed out on this device and every other device, and will need to sign in again." confirmLabel="Sign out everywhere" danger />
    </>
  );
}
