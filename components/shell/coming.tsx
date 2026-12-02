import type { ReactNode } from "react";
import { Hammer } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";

/**
 * Honest placeholder for a section whose features are built in a later milestone.
 * It shows no sample data: only what the section will do and when it arrives.
 */
export function ComingInMilestone({ milestone, title, points, children }: { milestone: number; title: string; points: string[]; children?: ReactNode }) {
  return (
    <Card>
      <EmptyState
        icon={<Hammer aria-hidden className="h-6 w-6" />}
        title={title}
        description={`This section is built in Milestone ${milestone}. The layout, navigation and database tables for it are already in place.`}
      />
      <ul className="mx-auto grid max-w-2xl gap-2 px-6 pb-8 text-sm text-mist-400 sm:grid-cols-2">
        {points.map((point) => <li key={point} className="flex items-start gap-2 rounded-lg border border-ink-700 bg-ink-900 px-3 py-2"><span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />{point}</li>)}
      </ul>
      {children}
    </Card>
  );
}
