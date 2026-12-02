"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { updatePhone } from "./actions";

/** Add or change the phone number used for sign-in. */
export function PhoneForm({ current }: { current: string | null }) {
  const [state, action, pending] = useActionState(updatePhone, {});
  return (
    <form action={action} className="space-y-4 p-5 sm:p-6">
      <p className="text-sm text-mist-300">{current ? <>Current: <span className="font-semibold text-mist-50">{current}</span></> : "No phone number yet. Add one to sign in with it."}</p>
      <Input label="Phone number" name="phone" type="tel" autoComplete="tel" inputMode="tel" required placeholder="9876543210 or +44 20 7946 0958" error={state.fieldErrors?.phone} hint="A 10-digit number is treated as Indian (+91)." />
      {state.error && !state.fieldErrors && <Notice tone="danger">{state.error}</Notice>}
      {state.ok && <Notice tone="success">{state.message}</Notice>}
      <div className="flex justify-end"><Button type="submit" loading={pending}>{pending ? "Saving…" : "Save phone number"}</Button></div>
    </form>
  );
}
