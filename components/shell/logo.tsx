import { cn } from "@/lib/cn";
import { site } from "@/lib/site";

/** Brand mark: four tokens in the classic board colours. Our own mark, not the external game's logo. */
export function Logo({ className, showName = true }: { className?: string; showName?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span aria-hidden className="grid h-9 w-9 shrink-0 grid-cols-2 gap-1 rounded-xl bg-ink-800 p-1.5 ring-1 ring-ink-600">
        <span className="rounded-full bg-token-red" /><span className="rounded-full bg-token-green" />
        <span className="rounded-full bg-token-yellow" /><span className="rounded-full bg-token-blue" />
      </span>
      {showName && <span className="font-display text-base font-bold tracking-tight text-mist-50">{site.name}</span>}
    </span>
  );
}
