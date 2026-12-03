import type { Metadata } from "next";
import { requireUser } from "@/lib/server/auth";
import { walletOverview } from "@/lib/server/demo-wallet";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/states";
import { CreateDemoDeposit } from "./create-deposit";
import { RequestDemoPayout } from "./request-payout";

export const metadata: Metadata = { title: "Demo wallet" };
export const instant = false;

export default async function WalletPage() {
  const user = await requireUser();
  const wallet = await walletOverview(user.id);
  return <>
    <PageHeader title="Demo wallet" description="Practice a deposit review flow using non-redeemable demo credits." />
    <Notice tone="warning">Demo mode: no money is accepted, sent, or withdrawable. Do not upload real payment receipts.</Notice>
    <Card><CardHeader title="Available demo credits" description="Only approved requests and admin grants count toward this balance." /><p className="p-5 font-display text-4xl font-bold text-mist-50">{wallet.balance.toFixed(2)} <span className="text-base font-medium text-mist-400">credits</span></p></Card>
    <Card><CardHeader title="Try a deposit request" description="Create a mock payment reference, upload a sample receipt, and ask an admin to approve demo credits." /><div className="p-5 sm:p-6"><CreateDemoDeposit /></div></Card>
    <Card><CardHeader title="Try a payout request" description="Reserve demo credits for an admin-reviewed simulated payout. No money is sent." /><div className="p-5 sm:p-6"><RequestDemoPayout /></div></Card>
    <Card><CardHeader title="Recent wallet activity" /><ul className="divide-y divide-ink-700">{wallet.entries.map((entry) => <li key={entry.id} className="flex justify-between gap-3 p-4 text-sm"><span className="text-mist-300">{entry.description}</span><span className="font-semibold text-mist-100">{Number(entry.amount) >= 0 ? "+" : ""}{Number(entry.amount).toFixed(2)}</span></li>)}{wallet.entries.length === 0 && <li className="p-4 text-sm text-mist-500">No credits yet.</li>}</ul></Card>
    <Card><CardHeader title="Your requests" /><ul className="divide-y divide-ink-700">{wallet.deposits.map((request) => <li key={request.id} className="flex flex-wrap justify-between gap-2 p-4 text-sm"><span className="text-mist-300">Request ID: {Number(request.amount).toFixed(2)} demo credits</span><span className="text-mist-400">{request.status.toLowerCase()}{request.proofStoragePath ? " · receipt uploaded" : " · receipt needed"}</span></li>)}{wallet.deposits.length === 0 && <li className="p-4 text-sm text-mist-500">No deposit requests.</li>}</ul></Card>
    <Card><CardHeader title="Payout requests" /><ul className="divide-y divide-ink-700">{wallet.payouts.map((request) => <li key={request.id} className="flex flex-wrap justify-between gap-2 p-4 text-sm"><span className="text-mist-300">{Number(request.amount).toFixed(2)} demo credits</span><span className="text-mist-400">{request.status.toLowerCase()}{request.reviewNote ? ` · ${request.reviewNote}` : ""}</span></li>)}{wallet.payouts.length === 0 && <li className="p-4 text-sm text-mist-500">No payout requests.</li>}</ul></Card>
  </>;
}
