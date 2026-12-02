import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { MATCH_STATUS_LABELS, MATCH_STATUS_TONES, type MatchStatus, type StatusTone } from "@/lib/matches";

const tones: Record<StatusTone, string> = {
  neutral: "bg-ink-700 text-mist-300 ring-ink-500/60",
  info: "bg-info/12 text-info ring-info/35",
  progress: "bg-brand-500/15 text-brand-300 ring-brand-400/40",
  warning: "bg-warning/12 text-warning ring-warning/35",
  danger: "bg-danger/12 text-danger ring-danger/35",
  success: "bg-success/12 text-success ring-success/35",
};

export function Badge({ tone = "neutral", dot = false, children, className }: { tone?: StatusTone; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset", tones[tone], className)}>
      {dot && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/** The one way a match status is shown anywhere in the app: a label plus a colour, never colour alone. */
export function MatchStatusBadge({ status }: { status: MatchStatus }) {
  return <Badge tone={MATCH_STATUS_TONES[status]} dot>{MATCH_STATUS_LABELS[status]}</Badge>;
}
