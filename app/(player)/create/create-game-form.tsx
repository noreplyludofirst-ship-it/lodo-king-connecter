"use client";
import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { createMatchAction } from "../matches/actions";

/** Price pool picker and create button. A successful create opens the new match's lobby. */
export function CreateGameForm({ tiers, min, max, step, extra, currency, disabledReason }: { tiers: number[]; min: number; max: number; step: number; extra: number[]; currency: string; disabledReason?: string | null }) {
  const [amount, setAmount] = useState(String(tiers[0] ?? min));
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const hint = `Any amount from ${min.toLocaleString("en-IN")} to ${max.toLocaleString("en-IN")} in steps of ${step}${extra.length ? `, or ${extra.join(" or ")} on its own` : ""}.`;
  const create = () => start(async () => {
    setError("");
    const result = await createMatchAction(amount);
    if (result?.error) setError(result.error);
  });
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <label htmlFor="create-pool" className="block text-sm font-semibold text-mist-50">Price pool ({currency})</label>
        <input id="create-pool" type="number" inputMode="numeric" min={min} max={max} step={step} value={amount} disabled={pending || Boolean(disabledReason)}
          onChange={(event) => setAmount(event.target.value)}
          className="w-full rounded-xl border border-ink-700 bg-ink-900 px-4 py-4 text-2xl font-bold text-mist-50 outline-none focus:border-brand-400" />
        <p className="text-xs text-mist-500">{hint}</p>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Quick picks">
        {tiers.map((tier) => (
          <button key={tier} type="button" disabled={pending || Boolean(disabledReason)} onClick={() => setAmount(String(tier))}
            className={cn("min-h-11 min-w-16 rounded-xl border px-4 py-2 text-sm font-semibold transition", amount === String(tier) ? "border-brand-400 bg-brand-600/20 text-mist-50" : "border-ink-700 bg-ink-900 text-mist-300 hover:border-ink-600")}>
            {tier.toLocaleString("en-IN")}
          </button>
        ))}
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      <Button size="lg" className="w-full sm:w-auto" onClick={create} loading={pending} disabled={pending || Boolean(disabledReason) || amount.trim() === ""}>
        <Plus aria-hidden className="h-5 w-5" />{pending ? "Creating…" : "Create match"}
      </Button>
    </div>
  );
}
