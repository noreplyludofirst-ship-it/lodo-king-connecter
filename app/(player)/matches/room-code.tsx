"use client";
import { useEffect, useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Hourglass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useNow } from "@/components/ui/clock";
import { submitRoomCodeAction } from "./actions";
import { CopyField } from "./match-actions";

const mmss = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/** Counts down the room-code window and refreshes the lobby when it ends, so the cancellation shows at once. */
function Timer({ endsAt }: { endsAt: string }) {
  const router = useRouter();
  const end = new Date(endsAt).getTime();
  const now = useNow();
  const left = end - now;
  useEffect(() => { if (now > 0 && left <= 0) router.refresh(); }, [now, left, router]);
  return <span className="font-display text-2xl font-bold tabular-nums text-mist-50" aria-live="off">{now > 0 ? mmss(left) : "--:--"}</span>;
}

/**
 * The game room step. The host enters the code of the room they made in the game app; the guest waits.
 * Both players see the 3-minute countdown until the code is entered.
 */
/** isHost means this viewer is the player picked at random to enter the code. */
export function RoomCodeBox({ code, isHost, hostName, roomCode, deadlineAt, status }: { code: string; isHost: boolean; hostName: string; roomCode: string | null; deadlineAt: string | null; status: string }) {
  const router = useRouter();
  const toast = useToast();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  if (status !== "READY" && status !== "STARTING" && status !== "IN_PROGRESS") return null;

  if (roomCode) {
    return (
      <div className="space-y-3 rounded-2xl border border-success/40 bg-success/10 p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-mist-50"><KeyRound aria-hidden className="h-4 w-4 text-success" />Game room code</p>
        <p className="font-display text-3xl font-bold tracking-[0.2em] text-mist-50">{roomCode}</p>
        <p className="text-sm text-mist-300">{isHost ? "Your room is open in the game app. Your opponent joins with this code." : "Join the game room with this code in the game app, then press I'm ready."}</p>
        <CopyField label="Room code" value={roomCode} />
      </div>
    );
  }

  if (!deadlineAt) return null;
  if (!isHost) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-brand-400/50 bg-brand-600/10 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Hourglass aria-hidden className="h-6 w-6 shrink-0 animate-pulse text-brand-300" />
          <div>
            <p className="font-semibold text-mist-50">Waiting for {hostName} to enter the room code</p>
            <p className="text-sm text-mist-400">They have to create the game room first. This page updates by itself.</p>
          </div>
        </div>
        <div className="text-right"><p className="text-xs uppercase tracking-wide text-mist-500">Time left</p><Timer endsAt={deadlineAt} /></div>
      </div>
    );
  }

  const submit = () => start(async () => {
    setError("");
    const result = await submitRoomCodeAction(code, value);
    if (result.error) { setError(result.error); return; }
    toast.success("Room code saved. Your opponent can now join the room.");
    router.refresh();
  });
  return (
    <div className="space-y-4 rounded-2xl border border-brand-400/50 bg-brand-600/10 p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 font-semibold text-mist-50"><KeyRound aria-hidden className="h-4 w-4 text-brand-300" />You were picked to enter the game room code</p>
          <p className="text-sm text-mist-300">Create a room in the game app, then type its code here within 3 minutes.</p>
        </div>
        <div className="text-right"><p className="text-xs uppercase tracking-wide text-mist-500">Time left</p><Timer endsAt={deadlineAt} /></div>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Input label="Room code" name="roomCode" value={value} onChange={(event) => setValue(event.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="for example LK4821" maxLength={20} />
        </div>
        <Button type="submit" size="lg" loading={pending} disabled={pending || value.trim().length < 4}>Save room code</Button>
      </form>
      {error && <Notice tone="danger">{error}</Notice>}
    </div>
  );
}
