"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/states";
import { reviewDemoDepositAction, reviewDemoPayoutAction } from "./actions";

export function ReviewDemoDeposit({ id }: { id: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  function decide(decision: "APPROVE" | "REJECT") {
    setError("");
    start(async () => {
      const result = await reviewDemoDepositAction(id, decision, note);
      if (result.error) { setError(result.error); return; }
      router.refresh();
    });
  }
  return <div className="space-y-2">
    <label className="sr-only" htmlFor={`review-note-${id}`}>Review note</label>
    <input id={`review-note-${id}`} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional approval note; rejection needs a reason" disabled={pending} className="w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-xs text-mist-100" />
    <div className="flex gap-2"><Button size="sm" onClick={() => decide("APPROVE")} loading={pending} disabled={pending}>Approve demo credits</Button><Button size="sm" variant="danger" onClick={() => decide("REJECT")} disabled={pending}>Reject</Button></div>
    {error && <Notice tone="danger">{error}</Notice>}
  </div>;
}

export function ReviewDemoPayout({ id }: { id: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  function decide(decision: "APPROVE" | "REJECT") {
    setError("");
    start(async () => {
      const result = await reviewDemoPayoutAction(id, decision, note);
      if (result.error) { setError(result.error); return; }
      router.refresh();
    });
  }
  return <div className="space-y-2">
    <label className="sr-only" htmlFor={`payout-note-${id}`}>Review note</label>
    <input id={`payout-note-${id}`} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional note; rejection needs a reason" disabled={pending} className="w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-xs text-mist-100" />
    <div className="flex gap-2"><Button size="sm" onClick={() => decide("APPROVE")} loading={pending} disabled={pending}>Mark simulated payout complete</Button><Button size="sm" variant="danger" onClick={() => decide("REJECT")} disabled={pending}>Reject</Button></div>
    {error && <Notice tone="danger">{error}</Notice>}
  </div>;
}
