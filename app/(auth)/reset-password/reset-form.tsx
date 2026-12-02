"use client";
import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { authLink } from "@/components/auth/shared";
import { resetPassword, type ResetState } from "../actions";

const initial: ResetState = {};

export function ResetForm() {
  const [state, action, pending] = useActionState(resetPassword, initial);
  const token = useSearchParams().get("token") ?? "";
  if (!token) return <Notice tone="danger">This reset link is incomplete. <Link href="/forgot-password" className={authLink}>Request a new one</Link>.</Notice>;
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error && <Notice tone="danger">{state.error} {!state.fieldErrors && <Link href="/forgot-password" className={authLink}>Request a new link</Link>}</Notice>}
      <input type="hidden" name="token" value={token} />
      <Input label="New password" name="password" type="password" autoComplete="new-password" required error={state.fieldErrors?.password} hint="At least 8 characters, with a letter and a number." />
      <Input label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" required error={state.fieldErrors?.confirmPassword} />
      <Button type="submit" size="lg" loading={pending} className="w-full">{pending ? "Saving…" : "Set new password"}</Button>
    </form>
  );
}
