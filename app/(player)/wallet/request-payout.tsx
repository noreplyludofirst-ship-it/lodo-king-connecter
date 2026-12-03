"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/states";
import { createDemoPayoutAction } from "./actions";

export function RequestDemoPayout() {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  function submit() {
    setError("");
    start(async () => {
      const result = await createDemoPayoutAction(amount);
      if (result.error) { setError(result.error); return; }
      setAmount(""); router.refresh();
    });
  }
  return <div className="space-y-3">
    <label htmlFor="demo-payout-amount" className="block text-sm font-semibold text-mist-100">Demo credits to reserve</label>
    <div className="flex flex-col gap-3 sm:flex-row"><input id="demo-payout-amount" type="number" min="1" max="10000" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} disabled={pending} className="min-h-11 flex-1 rounded-xl border border-ink-700 bg-ink-900 px-3 text-mist-50" /><Button variant="secondary" onClick={submit} loading={pending} disabled={pending}>Request simulated payout</Button></div>
    {error && <Notice tone="danger">{error}</Notice>}
  </div>;
}
