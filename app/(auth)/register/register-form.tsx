"use client";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { register, type RegisterState } from "../actions";

const initial: RegisterState = {};

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, initial);
  const errors = state.fieldErrors ?? {};
  const next = useSearchParams().get("next") ?? "";
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      {next.startsWith("/matches/") && !state.error && <Notice>Create your account to open the match you were invited to.</Notice>}
      <input type="hidden" name="next" value={next} />
      <Input label="Email" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={state.values?.email ?? ""} error={errors.email} placeholder="you@example.com" />
      <Input label="Phone number" name="phone" type="tel" autoComplete="tel" inputMode="tel" required defaultValue={state.values?.phone ?? ""} error={errors.phone} placeholder="9876543210 or +44 20 7946 0958" hint="Used to sign in. A 10-digit number is treated as Indian (+91)." />
      <Input label="Display name" name="displayName" autoComplete="name" required maxLength={40} defaultValue={state.values?.displayName ?? ""} error={errors.displayName} hint="Shown to other players." placeholder="Your name" />
      <Input label="Username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={20} defaultValue={state.values?.username ?? ""} error={errors.username} hint="3–20 lowercase letters, numbers or underscores." placeholder="your_username" />
      <Input label="Password" name="password" type="password" autoComplete="new-password" required error={errors.password} hint="At least 8 characters, with a letter and a number." />
      <Input label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" required error={errors.confirmPassword} />
      <Button type="submit" size="lg" loading={pending} className="w-full">{pending ? "Creating account…" : "Create account"}</Button>
    </form>
  );
}
