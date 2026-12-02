"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { accountAction } from "./actions";
import type { AccountAction } from "@/lib/admin-rules";

const COPY: Record<AccountAction, { title: string; description: string; confirm: string; danger: boolean }> = {
  SUSPEND: { title: "Suspend this account?", description: "The player is signed out everywhere and cannot use the platform until reactivated. Their match history is kept.", confirm: "Suspend account", danger: true },
  RESTRICT: { title: "Restrict this account?", description: "The player can still sign in and edit their profile, but cannot create or join matches.", confirm: "Restrict account", danger: true },
  REACTIVATE: { title: "Reactivate this account?", description: "The player can use the platform again.", confirm: "Reactivate account", danger: false },
};

export function AccountActions({ playerId, status }: { playerId: string; status: "ACTIVE" | "RESTRICTED" | "SUSPENDED" }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState<AccountAction | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const available: AccountAction[] = status === "ACTIVE" ? ["RESTRICT", "SUSPEND"] : status === "RESTRICTED" ? ["SUSPEND", "REACTIVATE"] : ["REACTIVATE"];

  function confirm(action: AccountAction) {
    setError("");
    start(async () => {
      const result = await accountAction(playerId, action, action === "REACTIVATE" ? "" : reason);
      if (result.error) { setError(result.error); return; }
      setOpen(null); setReason("");
      toast.success(action === "REACTIVATE" ? "Account reactivated" : action === "SUSPEND" ? "Account suspended" : "Account restricted");
      router.refresh();
    });
  }

  const current = open ? COPY[open] : null;
  const needsReason = open !== null && open !== "REACTIVATE";
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {available.map((action) => (
          <Button key={action} variant={action === "REACTIVATE" ? "secondary" : "danger"} size="sm" onClick={() => { setError(""); setReason(""); setOpen(action); }}>
            {action === "REACTIVATE" ? "Reactivate" : action === "SUSPEND" ? "Suspend" : "Restrict"}
          </Button>
        ))}
      </div>
      <Dialog open={open !== null} onClose={() => !pending && setOpen(null)} title={current?.title ?? ""} description={current?.description}
        footer={<><Button variant="secondary" onClick={() => setOpen(null)} disabled={pending}>Cancel</Button>
          <Button variant={current?.danger ? "danger" : "primary"} loading={pending} disabled={pending || (needsReason && reason.trim().length < 5)} onClick={() => open && confirm(open)}>{current?.confirm}</Button></>}>
        {needsReason && (
          <div className="space-y-2">
            <label htmlFor="account-reason" className="block text-sm font-semibold text-mist-50">Reason <span className="font-normal text-mist-500">(shown to the player)</span></label>
            <textarea id="account-reason" value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={500} disabled={pending}
              className="w-full rounded-xl border border-ink-700 bg-ink-900 px-4 py-3 text-sm text-mist-50 outline-none focus:border-brand-400" placeholder="For example: repeated false result submissions." />
          </div>
        )}
        {error && <div className="mt-3"><Notice tone="danger">{error}</Notice></div>}
      </Dialog>
    </>
  );
}
