"use client";
import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { authLink } from "@/components/auth/shared";
import { login, type LoginState } from "../actions";

const initial: LoginState = {};

/** The sign-up link keeps the page the visitor was heading to (for example a match invitation). */
export function RegisterLink({ className }: { className: string }) {
  const next = useSearchParams().get("next");
  return <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className={className}>Create an account</Link>;
}

export function LoginForm() {
  const [state, action, pending] = useActionState(login, initial);
  const params = useSearchParams();
  return (
    <form action={action} className="space-y-5">
      {state.error ? <Notice tone="danger">{state.error}</Notice> : params.get("reset") ? <Notice tone="success">Your password has been changed. Sign in with the new password.</Notice> : params.get("signedout") ? <Notice>You have been signed out on all devices.</Notice> : null}
      <input type="hidden" name="next" value={params.get("next") ?? ""} />
      <Input label="Email or phone number" name="email" autoComplete="username" required defaultValue={state.email ?? ""} placeholder="you@example.com or 9876543210" />
      <div>
        <Input label="Password" name="password" type="password" autoComplete="current-password" required placeholder="Your password" />
        <p className="mt-2 text-right text-sm"><Link href="/forgot-password" className={authLink}>Forgot password?</Link></p>
      </div>
      <Button type="submit" size="lg" loading={pending} className="w-full">{pending ? "Signing in…" : "Sign in"}</Button>
    </form>
  );
}
