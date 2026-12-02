"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleCheck, Copy, Link2, LogIn, Plus, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { cancelMatchAction, createMatchAction, joinMatchAction, leaveMatchAction, setReadinessAction, startMatchAction, type MatchActionState } from "./actions";

const initial: MatchActionState = {};

/** "Create match" button: the player picks a price pool, then confirms, since a new match counts toward the active-match limit. */
export function CreateMatchButton({ tiers, min, max, step, extra, currency, disabledReason, size = "md" }: { tiers: number[]; min: number; max: number; step: number; extra: number[]; currency: string; disabledReason?: string | null; size?: "md" | "lg" }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [amount, setAmount] = useState(String(tiers[0] ?? min));
  const create = () => start(async () => {
    const result = await createMatchAction(amount);
    if (result?.error) setError(result.error);
  });
  return (
    <>
      <Button size={size} onClick={() => { setError(""); setOpen(true); }} disabled={Boolean(disabledReason)} title={disabledReason ?? undefined}><Plus aria-hidden className="h-4 w-4" />Create match</Button>
      <Dialog open={open} onClose={() => !pending && setOpen(false)} title="Create a new match?" description="You become Player 1 and get a match ID to share with your opponent."
        footer={<><Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>Not now</Button><Button onClick={create} loading={pending}>{pending ? "Creating…" : "Create match"}</Button></>}>
        <label htmlFor="pool-amount" className="mb-2 block text-sm font-medium text-mist-200">Price pool ({currency})</label>
        <input id="pool-amount" name="pool" type="number" inputMode="numeric" min={min} max={max} step={step} value={amount} onChange={(event) => setAmount(event.target.value)}
          className="w-full rounded-xl border border-ink-700 bg-ink-900 px-4 py-3 text-lg font-semibold text-mist-50 outline-none focus:border-brand-400" />
        <p className="mt-2 text-xs text-mist-500">Enter any amount from {min.toLocaleString("en-IN")} to {max.toLocaleString("en-IN")}, in steps of {step}{extra.length ? `, or ${extra.join(" or ")} on its own` : ""}.</p>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Quick picks">
          {tiers.map((tier) => (
            <button key={tier} type="button" onClick={() => setAmount(String(tier))}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${amount === String(tier) ? "border-brand-400 bg-brand-600/20 text-mist-50" : "border-ink-700 bg-ink-900 text-mist-300 hover:border-ink-600"}`}>
              {tier.toLocaleString("en-IN")}
            </button>
          ))}
        </div>
        {error && <div className="mt-4"><Notice tone="danger">{error}</Notice></div>}
      </Dialog>
    </>
  );
}

/** Match ID box. Accepts what people actually paste: lower case, spaces, dashes, or a whole invitation link. */
export function JoinMatchForm({ initialCode = "", autoFocus = false }: { initialCode?: string; autoFocus?: boolean }) {
  const [state, action, pending] = useActionState(joinMatchAction, initial);
  const [value, setValue] = useState(initialCode);
  const clean = (raw: string) => (raw.match(/matches\/([0-9A-Za-z]{8})/)?.[1] ?? raw).toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 8);
  return (
    <form action={action} className="space-y-3" noValidate>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex-1">
          <Input label="Match ID" name="code" value={value} onChange={(event) => setValue(clean(event.target.value))} error={state.error} autoFocus={autoFocus}
            autoCapitalize="characters" autoComplete="off" spellCheck={false} inputMode="text" maxLength={80} placeholder="e.g. K7M2QX9A" className="font-display text-lg tracking-[0.3em] uppercase placeholder:tracking-normal placeholder:font-sans placeholder:text-sm" />
        </div>
        <Button type="submit" loading={pending} disabled={value.length !== 8} className="sm:mt-[1.625rem]"><LogIn aria-hidden className="h-4 w-4" />{pending ? "Joining…" : "Join match"}</Button>
      </div>
    </form>
  );
}

/** One-tap join used on the invitation page, where the match ID is already known. */
export function JoinThisMatch({ code, disabledReason }: { code: string; disabledReason?: string | null }) {
  const [state, action, pending] = useActionState(joinMatchAction, initial);
  return (
    <form action={action} className="space-y-3">
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      <input type="hidden" name="code" value={code} />
      <Button type="submit" size="lg" loading={pending} disabled={Boolean(disabledReason)} className="w-full sm:w-auto"><LogIn aria-hidden className="h-4 w-4" />{pending ? "Joining…" : "Join as Player 2"}</Button>
    </form>
  );
}

export function CopyField({ label, value, display, icon = "copy" }: { label: string; value: string; display?: string; icon?: "copy" | "link" }) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();
  async function copy() {
    try { await navigator.clipboard.writeText(value); setCopied(true); toast.success(`${label} copied`); setTimeout(() => setCopied(false), 2000); }
    catch { toast.error("Could not copy. Select the text and copy it manually."); }
  }
  const Icon = copied ? Check : icon === "link" ? Link2 : Copy;
  return (
    <button type="button" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`} className="group flex w-full items-center justify-between gap-3 rounded-xl border border-ink-600 bg-ink-900 px-4 py-3 text-left transition hover:border-brand-500/60">
      <span className="min-w-0"><span className="block text-xs font-medium uppercase tracking-wide text-mist-500">{label}</span><span className={icon === "link" ? "block truncate text-sm text-mist-200" : "block font-display text-2xl font-bold tracking-[0.25em] text-mist-50"}>{display ?? value}</span></span>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink-700 text-mist-300 group-hover:text-mist-50"><Icon aria-hidden className={copied ? "h-4 w-4 text-success" : "h-4 w-4"} /></span>
    </button>
  );
}

/** Uses the phone's share sheet where there is one; otherwise copies the invitation link. */
export function ShareInvite({ code, path }: { code: string; path: string }) {
  const toast = useToast();
  async function share() {
    const url = `${window.location.origin}${path}`;
    const text = `Join my match. Match ID: ${code}`;
    if (navigator.share) { try { await navigator.share({ title: "Match invitation", text, url }); } catch { /* the player closed the share sheet */ } return; }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); toast.success("Invitation copied"); } catch { toast.error("Could not copy the invitation"); }
  }
  return <Button variant="secondary" onClick={share}><Share2 aria-hidden className="h-4 w-4" />Share invitation</Button>;
}

export function InviteLinkField({ path }: { path: string }) {
  // The full address is only known in the browser; until then the path is shown.
  const [origin, setOrigin] = useState("");
  useEffect(() => { const timer = setTimeout(() => setOrigin(window.location.origin), 0); return () => clearTimeout(timer); }, []);
  return <CopyField label="Invitation link" value={`${origin}${path}`} display={`${origin.replace(/^https?:\/\//, "")}${path}`} icon="link" />;
}

export function CancelMatchButton({ code, opponentJoined }: { code: string; opponentJoined: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  const run = () => start(async () => {
    const result = await cancelMatchAction(code);
    setOpen(false);
    if (result?.error) toast.error(result.error); else toast.success("Match cancelled");
  });
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>Cancel match</Button>
      <ConfirmDialog open={open} onClose={() => !pending && setOpen(false)} onConfirm={run} loading={pending} danger title="Cancel this match?" confirmLabel="Cancel match"
        description={opponentJoined ? "Your opponent has already joined and will be told the match was cancelled. This cannot be undone." : "The match ID will stop working. This cannot be undone."} />
    </>
  );
}

export function LeaveMatchButton({ code }: { code: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  const run = () => start(async () => {
    const result = await leaveMatchAction(code);
    if (result?.error) { setOpen(false); toast.error(result.error); }
  });
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>Leave match</Button>
      <ConfirmDialog open={open} onClose={() => !pending && setOpen(false)} onConfirm={run} loading={pending} danger title="Leave this match?" confirmLabel="Leave match" description="Your slot opens up for another player and the host is told you left." />
    </>
  );
}

/** Keeps the lobby current while it can still change, without the player having to reload. */
export function LobbyAutoRefresh({ active, seconds = 5 }: { active: boolean; seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, seconds * 1000);
    return () => clearInterval(timer);
  }, [active, seconds, router]);
  return null;
}

/** The signed-in player's own ready button. Taking readiness back is allowed until play starts. */
export function ReadyControl({ code, ready, disabledReason }: { code: string; ready: boolean; disabledReason?: string | null }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const change = () => start(async () => {
    const result = await setReadinessAction(code, !ready);
    if (result?.error) toast.error(result.error);
  });
  return (
    <Button size="lg" variant={ready ? "secondary" : "primary"} onClick={change} loading={pending} disabled={Boolean(disabledReason) && !ready} className="w-full sm:w-auto">
      <CircleCheck aria-hidden className="h-4 w-4" />{ready ? "Not ready yet" : "I'm ready"}
    </Button>
  );
}

/** Counts down to the start time shown on the server. The server checks the time again before the match starts. */
export function Countdown({ code, endsAt }: { code: string; endsAt: string }) {
  const end = new Date(endsAt).getTime();
  const [now, setNow] = useState(() => Date.now());
  const router = useRouter();
  const toast = useToast();
  const sent = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const remaining = Math.max(0, Math.ceil((end - now) / 1000));
  useEffect(() => {
    if (remaining > 0 || sent.current) return;
    sent.current = true;
    startMatchAction(code).then((result) => {
      if (result?.error) { toast.error(result.error); sent.current = false; setTimeout(() => router.refresh(), 1000); }
      else router.refresh();
    });
  }, [remaining, code, router, toast]);
  return (
    <div role="timer" aria-live="polite" className="flex items-center gap-5 rounded-2xl border border-brand-400/40 bg-brand-600/10 p-5">
      <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
        <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-brand-500/30" />
        <span className="relative flex h-20 w-20 items-center justify-center rounded-full border-4 border-brand-400 bg-ink-900 font-display text-3xl font-bold tabular-nums text-mist-50">{remaining}</span>
      </div>
      <div>
        <p className="text-sm font-semibold text-mist-50">Both players are ready</p>
        <p className="mt-1 text-sm text-mist-400">{remaining > 0 ? "The match starts when this countdown reaches zero." : "Starting the match…"}</p>
      </div>
    </div>
  );
}
