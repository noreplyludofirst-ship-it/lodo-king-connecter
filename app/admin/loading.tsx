import { Skeleton } from "@/components/ui/states";

/** Shown while an admin page loads its data. */
export default function AdminLoading() {
  return (
    <div className="space-y-6" role="status" aria-live="polite" aria-label="Loading">
      <div className="space-y-2"><Skeleton className="h-8 w-56" /><Skeleton className="h-4 w-80 max-w-full" /></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>
      <Skeleton className="h-72" />
    </div>
  );
}
