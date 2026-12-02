import type { ReactNode } from "react";
import { CircleAlert, Inbox } from "lucide-react";
import { cn } from "@/lib/cn";

/** Placeholder block shown while content loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-lg bg-ink-700/70", className)} />;
}

export function EmptyState({ title, description, icon, action, className }: { title: string; description?: string; icon?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-h-56 flex-col items-center justify-center px-6 py-10 text-center", className)}>
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-ink-700 text-mist-400">{icon ?? <Inbox aria-hidden className="h-6 w-6" />}</div>
      <h3 className="text-base font-semibold text-mist-50">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-mist-400">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", description = "Please try again. If it keeps happening, contact support.", action, className }: { title?: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div role="alert" className={cn("flex min-h-56 flex-col items-center justify-center px-6 py-10 text-center", className)}>
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-danger/15 text-danger"><CircleAlert aria-hidden className="h-6 w-6" /></div>
      <h3 className="text-base font-semibold text-mist-50">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-mist-400">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Inline message at the top of a form or section. */
export function Notice({ tone = "info", children }: { tone?: "info" | "warning" | "danger" | "success"; children: ReactNode }) {
  const styles = { info: "border-info/30 bg-info/10 text-mist-200", warning: "border-warning/30 bg-warning/10 text-mist-200", danger: "border-danger/40 bg-danger/10 text-mist-50", success: "border-success/30 bg-success/10 text-mist-200" };
  return <div role={tone === "danger" ? "alert" : "status"} className={cn("rounded-xl border px-4 py-3 text-sm", styles[tone])}>{children}</div>;
}
