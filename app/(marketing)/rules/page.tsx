import type { Metadata } from "next";
import { Suspense } from "react";
import { getSettings } from "@/lib/server/settings";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/states";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Rules" };

/** Rules and deadlines come from the platform settings, so admins can change them without a code change. */
async function Rules() {
  const settings = await getSettings();
  const facts: Array<[string, string]> = [
    ["Players per match", "2"],
    ["Expected match length", `${settings.match_duration_minutes} minutes`],
    ["Time to submit a result", `${settings.result_deadline_minutes} minutes after the match`],
    ["Time to report a wrong result", `${settings.dispute_deadline_minutes} minutes after it is submitted`],
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="p-6 lg:col-span-2">
        <h2 className="text-lg font-semibold">Match rules</h2>
        {settings.match_rules.length === 0
          ? <p className="mt-3 text-sm text-mist-400">The match rules have not been published yet.</p>
          : <ol className="mt-4 space-y-3">{settings.match_rules.map((rule, index) => <li key={rule} className="flex gap-3 text-sm text-mist-200"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600/20 text-xs font-bold text-brand-300">{index + 1}</span>{rule}</li>)}</ol>}
      </Card>
      <Card className="p-6">
        <h2 className="text-lg font-semibold">Cancellation and refunds</h2>
        <p className="mt-3 text-sm text-mist-300">{settings.cancellation_policy}</p>
        <p className="mt-3 text-sm text-mist-300">{settings.refund_policy}</p>
      </Card>
      <Card className="p-6">
        <h2 className="text-lg font-semibold">Key facts</h2>
        <dl className="mt-4 space-y-4">{facts.map(([label, value]) => <div key={label}><dt className="text-xs font-medium uppercase tracking-wide text-mist-500">{label}</dt><dd className="mt-0.5 text-sm text-mist-50">{value}</dd></div>)}</dl>
      </Card>
    </div>
  );
}

export default function RulesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">Rules</h1>
      <p className="mb-8 mt-2 max-w-2xl text-mist-400">Matches are played in the official {site.externalGame} app. {site.name} records the match and its result.</p>
      <Suspense fallback={<div className="grid gap-6 lg:grid-cols-3"><Skeleton className="h-72 lg:col-span-2" /><Skeleton className="h-72" /></div>}><Rules /></Suspense>
    </div>
  );
}
