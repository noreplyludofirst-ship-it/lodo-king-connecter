"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { requestPasswordReset, type ForgotState } from "../actions";

const initial: ForgotState = {};

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, initial);
  if (state.sent) return <Notice tone="success">If an account exists for that email, a reset link is on its way. The link works once and expires after 30 minutes. Check your spam folder if you do not see it.</Notice>;
  return (
    <form action={action} className="space-y-5">
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      <Input label="Email" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={state.email ?? ""} placeholder="you@example.com" />
      <Button type="submit" size="lg" loading={pending} className="w-full">{pending ? "Sending…" : "Send reset link"}</Button>
    </form>
  );
}
