"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/states";
import { cancelMatchAction, closeDisputeAction, decideResultAction, disputeStatusAction } from "./actions";

type Dispute = { id: string; status: string };

/** Admin decisions on one match. Every action needs a written note, and each one is recorded in the audit trail. */
export function ReviewActions({ code, canDecide, canResolve, disputes, decidable, names, cancellable }: { code: string; canDecide: boolean; canResolve: boolean; disputes: Dispute[]; decidable: boolean; names: { p1: string; p2: string }; cancellable: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  // The winner is a human decision: nothing here is taken from the player's claim or from OCR.
  const [outcome, setOutcome] = useState<"PLAYER1_WIN" | "PLAYER2_WIN" | "DRAW" | "VOID" | "">("");
  const outcomePicker = (id: string) => (
    <select id={id} value={outcome} onChange={(event) => setOutcome(event.target.value as typeof outcome)} disabled={pending}
      className="rounded-lg border border-ink-700 bg-ink-800 px-3 py-2 text-sm text-mist-50">
      <option value="">Choose the winner…</option>
      <option value="PLAYER1_WIN">{names.p1} won</option>
      <option value="PLAYER2_WIN">{names.p2} won</option>
      <option value="DRAW">Draw</option>
      <option value="VOID">Void the match</option>
    </select>
  );
  const open = disputes.filter((dispute) => ["SUBMITTED", "UNDER_REVIEW", "EVIDENCE_REQUESTED"].includes(dispute.status));

  function run(action: () => Promise<{ error?: string; ok?: boolean }>, done: string) {
    setError("");
    start(async () => {
      const result = await action();
      if (result.error) { setError(result.error); return; }
      toast.success(done);
      setNote("");
      router.refresh();
    });
  }

  const noteTooShort = note.trim().length < 5;
  const noWinner = outcome === "";
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label htmlFor="admin-note" className="block text-sm font-semibold text-mist-50">Admin note <span className="font-normal text-mist-500">(required for every decision)</span></label>
        <textarea id="admin-note" value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={1000} disabled={pending}
          className="w-full rounded-xl border border-ink-700 bg-ink-900 px-4 py-3 text-sm text-mist-50 outline-none focus:border-brand-400" placeholder="Say what you checked and why you decided." />
      </div>

      {error && <Notice tone="danger">{error}</Notice>}

      {canDecide && decidable && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-mist-50">Result</p>
          <div className="flex flex-wrap items-center gap-2">
            {outcomePicker("final-outcome")}
            <Button disabled={pending || noteTooShort || noWinner || open.length > 0} onClick={() => run(() => decideResultAction(code, "APPROVE", note, outcome), "Result approved")}>Approve with this winner</Button>
            <Button variant="danger" disabled={pending || noteTooShort || open.length > 0} onClick={() => run(() => decideResultAction(code, "REJECT", note, "VOID"), "Result rejected")}>Reject and void</Button>
          </div>
          {open.length > 0 && <p className="text-xs text-mist-500">Close the open report below before deciding on the result.</p>}
        </div>
      )}

      {open.map((dispute) => (
        <div key={dispute.id} className="space-y-2 rounded-xl border border-ink-700 bg-ink-900 p-4">
          <p className="text-sm font-semibold text-mist-50">Report · {dispute.status.replace(/_/g, " ").toLowerCase()}</p>
          <div className="flex flex-wrap gap-2">
            {canResolve && dispute.status === "SUBMITTED" && <Button variant="secondary" size="sm" disabled={pending || noteTooShort} onClick={() => run(() => disputeStatusAction(dispute.id, "UNDER_REVIEW", note), "Report is now under review")}>Start review</Button>}
            {canResolve && <Button variant="secondary" size="sm" disabled={pending || noteTooShort} onClick={() => run(() => disputeStatusAction(dispute.id, "EVIDENCE_REQUESTED", note), "Additional evidence requested")}>Request more evidence</Button>}
          </div>
          {canResolve && (
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <label htmlFor={`outcome-${dispute.id}`} className="text-sm text-mist-300">Final outcome</label>
              {outcomePicker(`outcome-${dispute.id}`)}
              <Button size="sm" disabled={pending || noteTooShort || noWinner} onClick={() => run(() => closeDisputeAction(dispute.id, "RESOLVE", outcome as "PLAYER1_WIN" | "PLAYER2_WIN" | "DRAW" | "VOID", note), "Report resolved")}>Resolve report</Button>
              <Button size="sm" variant="ghost" disabled={pending || noteTooShort || noWinner} onClick={() => run(() => closeDisputeAction(dispute.id, "REJECT", outcome as "PLAYER1_WIN" | "PLAYER2_WIN" | "DRAW" | "VOID", note), "Report rejected")}>Reject report</Button>
            </div>
          )}
        </div>
      ))}
      {cancellable && canDecide && (
        <div className="space-y-2 border-t border-ink-700 pt-5">
          <p className="text-sm font-semibold text-mist-50">Cancel match</p>
          <p className="text-xs text-mist-500">Closes any open reports, voids a submitted result, and tells both players. Uses the note above.</p>
          <Button variant="danger" disabled={pending || noteTooShort} onClick={() => run(() => cancelMatchAction(code, note), "Match cancelled")}>Cancel match</Button>
        </div>
      )}
      {!canDecide && !canResolve && <Notice>Your role cannot make review decisions.</Notice>}
    </div>
  );
}
