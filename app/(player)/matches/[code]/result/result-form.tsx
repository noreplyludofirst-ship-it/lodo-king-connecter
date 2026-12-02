"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, ImagePlus, Trash2, Upload, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

const SCREENSHOT_TYPES = ["image/png", "image/jpeg", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/webm"];
const MB = 1024 * 1024;

/** Picks, previews, replaces and removes evidence before submission, then sends it with upload progress. */
export function ResultForm({ code, names, maxScreenshotMb, maxVideoMb }: { code: string; names: { slot1: string; slot2: string }; maxScreenshotMb: number; maxVideoMb: number }) {
  const router = useRouter();
  const toast = useToast();
  const [choice, setChoice] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [video, setVideo] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  // Preview links are created from the chosen files and released when the file changes or the form closes.
  const previewShot = useMemo(() => (screenshot ? URL.createObjectURL(screenshot) : null), [screenshot]);
  const previewVideo = useMemo(() => (video ? URL.createObjectURL(video) : null), [video]);
  const shotInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (previewShot) URL.revokeObjectURL(previewShot); }, [previewShot]);
  useEffect(() => () => { if (previewVideo) URL.revokeObjectURL(previewVideo); }, [previewVideo]);

  /** Checks type and size in the browser for quick feedback. The server checks the file contents again. */
  function pick(file: File | undefined, kind: "screenshot" | "video") {
    if (!file) return;
    const types = kind === "screenshot" ? SCREENSHOT_TYPES : VIDEO_TYPES;
    const limit = (kind === "screenshot" ? maxScreenshotMb : maxVideoMb) * MB;
    if (!types.includes(file.type)) { setError(kind === "screenshot" ? "The screenshot must be a PNG, JPG or WebP image" : "The video must be an MP4 or WebM file"); return; }
    if (file.size > limit) { setError(`The ${kind} must be ${kind === "screenshot" ? maxScreenshotMb : maxVideoMb} MB or smaller`); return; }
    setError("");
    if (kind === "screenshot") setScreenshot(file); else setVideo(file);
  }

  function submit() {
    if (sending) return;
    if (!choice) { setError("Choose who won, or a draw"); return; }
    if (!screenshot) { setError("Upload a screenshot of the final result"); return; }
    setError("");
    setSending(true);
    setProgress(0);
    const body = new FormData();
    body.append("choice", choice);
    body.append("screenshot", screenshot);
    if (video) body.append("video", video);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/matches/${code}/result`);
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100)); };
    xhr.onload = () => {
      let data: { error?: string } = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status >= 200 && xhr.status < 300) {
        toast.success("Result submitted. Your opponent has been notified.");
        router.refresh();
        return;
      }
      setSending(false);
      setProgress(null);
      setError(data.error ?? "The result could not be submitted. Please try again.");
    };
    xhr.onerror = () => { setSending(false); setProgress(null); setError("The upload failed. Check your connection and try again."); };
    xhr.send(body);
  }

  const options = [
    { value: "PLAYER1_WIN", label: `${names.slot1} won` },
    { value: "PLAYER2_WIN", label: `${names.slot2} won` },
    { value: "DRAW", label: "Draw" },
  ];

  return (
    <div className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold text-mist-50">Who won?</legend>
        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Winner">
          {options.map((option) => (
            <button key={option.value} type="button" role="radio" aria-checked={choice === option.value} onClick={() => setChoice(option.value)} disabled={sending}
              className={cn("rounded-xl border px-4 py-3 text-left text-sm font-semibold transition", choice === option.value ? "border-brand-400 bg-brand-600/20 text-mist-50" : "border-ink-700 bg-ink-900 text-mist-300 hover:border-ink-600")}>
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="space-y-3">
        <p className="text-sm font-semibold text-mist-50">Screenshot of the final result <span className="font-normal text-mist-500">(required)</span></p>
        {previewShot ? (
          <div className="space-y-3 rounded-xl border border-ink-700 bg-ink-900 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewShot} alt="Preview of the screenshot you chose" className="max-h-72 w-full rounded-lg object-contain" />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => shotInput.current?.click()} disabled={sending}><ImagePlus aria-hidden className="h-4 w-4" />Replace</Button>
              <Button variant="ghost" size="sm" onClick={() => setScreenshot(null)} disabled={sending}><Trash2 aria-hidden className="h-4 w-4" />Remove</Button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => shotInput.current?.click()} disabled={sending} className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-ink-600 bg-ink-900 px-4 py-8 text-sm text-mist-300 hover:border-brand-400">
            <ImagePlus aria-hidden className="h-6 w-6 text-brand-300" />Choose a PNG, JPG or WebP screenshot (up to {maxScreenshotMb} MB)
          </button>
        )}
        <input ref={shotInput} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Screenshot" onChange={(event) => { pick(event.target.files?.[0], "screenshot"); event.target.value = ""; }} />
      </div>

      <div className="space-y-3">
        <p className="text-sm font-semibold text-mist-50">Video <span className="font-normal text-mist-500">(optional, up to {maxVideoMb} MB, MP4 or WebM)</span></p>
        {previewVideo ? (
          <div className="space-y-3 rounded-xl border border-ink-700 bg-ink-900 p-3">
            <video src={previewVideo} controls className="max-h-72 w-full rounded-lg" />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => videoInput.current?.click()} disabled={sending}><Video aria-hidden className="h-4 w-4" />Replace</Button>
              <Button variant="ghost" size="sm" onClick={() => setVideo(null)} disabled={sending}><Trash2 aria-hidden className="h-4 w-4" />Remove</Button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => videoInput.current?.click()} disabled={sending} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-ink-600 bg-ink-900 px-4 py-5 text-sm text-mist-400 hover:border-brand-400">
            <Video aria-hidden className="h-5 w-5" />Add a video
          </button>
        )}
        <input ref={videoInput} type="file" accept="video/mp4,video/webm" className="sr-only" aria-label="Video" onChange={(event) => { pick(event.target.files?.[0], "video"); event.target.value = ""; }} />
      </div>

      {error && <Notice tone="danger">{error}</Notice>}

      {progress !== null && (
        <div role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="space-y-2">
          <div className="h-2 overflow-hidden rounded-full bg-ink-700"><div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${progress}%` }} /></div>
          <p className="text-xs text-mist-400">{progress < 100 ? `Uploading ${progress}%` : "Checking your files…"}</p>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-ink-700 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-xs text-mist-500"><CircleCheck aria-hidden className="h-4 w-4" />You can submit once. Check the winner before you send.</p>
        <Button size="lg" onClick={submit} loading={sending} disabled={!choice || !screenshot || sending}><Upload aria-hidden className="h-4 w-4" />{sending ? "Submitting…" : "Submit result"}</Button>
      </div>
    </div>
  );
}
