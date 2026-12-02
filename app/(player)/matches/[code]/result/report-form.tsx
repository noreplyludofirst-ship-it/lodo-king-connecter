"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Flag, ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";

const REASONS = [
  { value: "WRONG_WINNER", label: "Wrong winner" },
  { value: "INCORRECT_SCREENSHOT", label: "Incorrect evidence" },
  { value: "FAKE_EVIDENCE", label: "Fake evidence" },
  { value: "INCOMPLETE_MATCH", label: "Incomplete match" },
  { value: "IDENTITY_MISMATCH", label: "Player identity mismatch" },
  { value: "OTHER", label: "Other" },
];

/** The opponent reports an incorrect result. Sends the reason, an explanation and an optional screenshot. */
export function ReportForm({ code }: { code: string }) {
  const router = useRouter();
  const toast = useToast();
  const [reason, setReason] = useState("");
  const [explanation, setExplanation] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function send() {
    if (!reason) { setError("Choose a reason"); return; }
    if (explanation.trim().length < 10) { setError("Explain the problem in at least 10 characters"); return; }
    setError(""); setSending(true);
    const body = new FormData();
    body.append("reason", reason); body.append("explanation", explanation);
    if (screenshot) body.append("screenshot", screenshot);
    const response = await fetch(`/api/matches/${code}/dispute`, { method: "POST", body });
    const data = await response.json().catch(() => ({}));
    setSending(false);
    if (!response.ok) { setError(data.error ?? "The report could not be sent. Please try again."); return; }
    toast.success("Report sent. An admin will review the result.");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold text-mist-50">What is wrong?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {REASONS.map((option) => (
            <button key={option.value} type="button" role="radio" aria-checked={reason === option.value} onClick={() => setReason(option.value)} disabled={sending}
              className={`rounded-xl border px-4 py-3 text-left text-sm font-semibold transition ${reason === option.value ? "border-brand-400 bg-brand-600/20 text-mist-50" : "border-ink-700 bg-ink-900 text-mist-300 hover:border-ink-600"}`}>
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="space-y-2">
        <label htmlFor="report-explanation" className="block text-sm font-semibold text-mist-50">Explain what happened</label>
        <textarea id="report-explanation" value={explanation} onChange={(event) => setExplanation(event.target.value)} maxLength={1000} rows={4} disabled={sending}
          className="w-full rounded-xl border border-ink-700 bg-ink-900 px-4 py-3 text-sm text-mist-50 outline-none focus:border-brand-400" placeholder="For example: the final screen shows my name as the winner." />
        <p className="text-xs text-mist-500">{explanation.length}/1000</p>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold text-mist-50">Screenshot <span className="font-normal text-mist-500">(optional)</span></p>
        {screenshot ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-ink-700 bg-ink-900 px-4 py-3 text-sm text-mist-300">
            <span className="truncate">{screenshot.name}</span>
            <Button variant="ghost" size="sm" onClick={() => setScreenshot(null)} disabled={sending}><Trash2 aria-hidden className="h-4 w-4" />Remove</Button>
          </div>
        ) : (
          <button type="button" onClick={() => input.current?.click()} disabled={sending} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-ink-600 bg-ink-900 px-4 py-4 text-sm text-mist-400 hover:border-brand-400">
            <ImagePlus aria-hidden className="h-4 w-4" />Add a PNG, JPG or WebP screenshot
          </button>
        )}
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Report screenshot" onChange={(event) => { setScreenshot(event.target.files?.[0] ?? null); event.target.value = ""; }} />
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="flex justify-end">
        <Button variant="danger" onClick={send} loading={sending} disabled={!reason || sending}><Flag aria-hidden className="h-4 w-4" />{sending ? "Sending…" : "Report this result"}</Button>
      </div>
    </div>
  );
}

/** Lets a player add the screenshot an admin asked for on their report. */
export function AdditionalEvidenceForm({ disputeId }: { disputeId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  async function upload(file: File) {
    setError(""); setSending(true);
    const body = new FormData();
    body.append("screenshot", file);
    const response = await fetch(`/api/disputes/${disputeId}/evidence`, { method: "POST", body });
    const data = await response.json().catch(() => ({}));
    setSending(false);
    if (!response.ok) { setError(data.error ?? "The screenshot could not be uploaded."); return; }
    toast.success("Screenshot added. An admin will review it.");
    router.refresh();
  }
  return (
    <div className="space-y-3">
      <Notice tone="warning">An admin has asked for more evidence on this report.</Notice>
      <Button variant="secondary" onClick={() => input.current?.click()} loading={sending} disabled={sending}><ImagePlus aria-hidden className="h-4 w-4" />Upload requested screenshot</Button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Requested screenshot" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) upload(file); }} />
      {error && <Notice tone="danger">{error}</Notice>}
    </div>
  );
}
