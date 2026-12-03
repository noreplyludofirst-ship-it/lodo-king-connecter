"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/states";
import { createDemoDepositAction } from "./actions";

export function CreateDemoDeposit() {
  const router = useRouter();
  const [amount, setAmount] = useState("50");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  function submit() {
    setError("");
    start(async () => {
      const result = await createDemoDepositAction(amount);
      if (result.error) { setError(result.error); return; }
      if (result.id) router.push(`/wallet/deposit/${result.id}`);
    });
  }
  return <div className="space-y-3">
    <label htmlFor="demo-amount" className="block text-sm font-semibold text-mist-100">Demo credit amount</label>
    <div className="flex flex-col gap-3 sm:flex-row">
      <input id="demo-amount" type="number" min="1" max="10000" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} disabled={pending} className="min-h-11 flex-1 rounded-xl border border-ink-700 bg-ink-900 px-3 text-mist-50 outline-none focus:border-brand-400" />
      <Button onClick={submit} loading={pending} disabled={pending}>Continue to demo payment</Button>
    </div>
    {error && <Notice tone="danger">{error}</Notice>}
  </div>;
}
