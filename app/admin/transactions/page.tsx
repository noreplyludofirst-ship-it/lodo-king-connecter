import type { Metadata } from "next";
import { requireAdmin } from "@/lib/server/auth";
import { listDemoDepositsAndPayouts } from "@/lib/server/demo-wallet";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { ReviewDemoDeposit, ReviewDemoPayout } from "./review-requests";

export const metadata: Metadata = { title: "Transactions" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;

export default async function Page() {
  await requireAdmin();
  const { deposits, payouts } = await listDemoDepositsAndPayouts();
  return (
    <>
      <PageHeader title="Demo credit review" description="Approve or reject mock deposit requests. This page never verifies or transfers real money." />
      <Card><CardHeader title="Mock deposit requests" description={`${deposits.length} latest requests`} />
        <ul className="divide-y divide-ink-700">{deposits.map((request) => <li key={request.id} className="grid gap-4 p-5 lg:grid-cols-[1fr_1fr]">
          <div className="space-y-1 text-sm"><p className="font-semibold text-mist-50">{request.user.profile?.displayName ?? "Player"} (@{request.user.profile?.username ?? "unknown"})</p><p className="text-mist-300">{Number(request.amount).toFixed(2)} demo credits · {request.reference}</p><p className="text-xs text-mist-500">{request.status.toLowerCase()} · {request.proofStoragePath ? <a className="text-brand-300 underline" href={`/api/wallet/proofs/${request.id}`} target="_blank" rel="noreferrer">View uploaded sample</a> : "No screenshot uploaded"}</p></div>
          {request.status === "PENDING" ? <ReviewDemoDeposit id={request.id} /> : <p className="self-center text-sm text-mist-500">{request.reviewNote ?? `Reviewed ${request.reviewedAt?.toLocaleString() ?? ""}`}</p>}
        </li>)}{deposits.length === 0 && <li className="p-5 text-sm text-mist-500">No requests yet.</li>}</ul>
      </Card>
      <Card><CardHeader title="Simulated payout requests" description="Approval marks the mock request complete; it does not transfer funds." />
        <ul className="divide-y divide-ink-700">{payouts.map((request) => <li key={request.id} className="grid gap-4 p-5 lg:grid-cols-[1fr_1fr]">
          <div className="space-y-1 text-sm"><p className="font-semibold text-mist-50">{request.user.profile?.displayName ?? "Player"} (@{request.user.profile?.username ?? "unknown"})</p><p className="text-mist-300">{Number(request.amount).toFixed(2)} demo credits</p><p className="text-xs text-mist-500">{request.status.toLowerCase()}</p></div>
          {request.status === "PENDING" ? <ReviewDemoPayout id={request.id} /> : <p className="self-center text-sm text-mist-500">{request.reviewNote ?? `Reviewed ${request.reviewedAt?.toLocaleString() ?? ""}`}</p>}
        </li>)}{payouts.length === 0 && <li className="p-5 text-sm text-mist-500">No payout requests yet.</li>}</ul>
      </Card>
    </>
  );
}
