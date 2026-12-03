"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/states";
import { grantDemoCreditsAction } from "../../transactions/actions";

export function DemoCreditGrant({ playerId }: { playerId: string }) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  function submit() {
    setError("");
    start(async () => {
      const result = await grantDemoCreditsAction(playerId, amount, reason);
      if (result.error) { setError(result.error); return; }
      setAmount(""); setReason(""); router.refresh();
    });
  }
  return <div className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
      <label className="space-y-1 text-xs text-mist-400">Amount<input type="number" min="1" max="10000" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} disabled={pending} className="mt-1 min-h-10 w-full rounded-lg border border-ink-700 bg-ink-900 px-3 text-sm text-mist-50" /></label>
      <label className="space-y-1 text-xs text-mist-400">Reason<input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} disabled={pending} placeholder="For example: demo account test credit" className="mt-1 min-h-10 w-full rounded-lg border border-ink-700 bg-ink-900 px-3 text-sm text-mist-50" /></label>
    </div>
    {error && <Notice tone="danger">{error}</Notice>}
    <Button size="sm" onClick={submit} loading={pending} disabled={pending}>Grant demo credits</Button>
  </div>;
}
