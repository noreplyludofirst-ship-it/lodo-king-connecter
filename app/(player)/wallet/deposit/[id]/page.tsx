import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { getSettings } from "@/lib/server/settings";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/states";
import { DepositProof } from "./deposit-proof";

export const metadata: Metadata = { title: "Demo deposit" };
export const instant = false;

export default async function DemoDepositPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const isAmountPath = /^\d{1,6}(\.\d{1,2})?$/.test(id);
  const [request, settings] = await Promise.all([
    prisma.demoDepositRequest.findFirst({
      where: isAmountPath ? { userId: user.id, amount: Number(id) } : { id, userId: user.id },
      orderBy: { createdAt: "desc" },
    }),
    getSettings(),
  ]);
  if (!request) notFound();
  const amount = Number(request.amount).toFixed(2);
  const appName = settings.demo_payment_payee_name || "Demo Payee";
  const appUrl = (settings.demo_payment_base_url || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const linkAmount = Number(request.amount).toString();
  const demoPaymentUrl = `upi://pay?pa=${appUrl}&pn=${appName}&am=${linkAmount}&cu=INR`;
  const demoAppPaymentUrl = `/pay?pa=${appUrl}&pn=${appName}&am=${linkAmount}&cu=INR`;

  const qrUrl = new URL("https://api.qrserver.com/v1/create-qr-code/");
  qrUrl.searchParams.set("size", "220x220");
  qrUrl.searchParams.set("format", "png");
  qrUrl.searchParams.set("data", demoPaymentUrl);
  return <>
    <PageHeader title="Demo payment" description={`Request ID: ${amount}`} />
    <Notice tone="warning">Learning prototype only. This page does not create a real payment QR or payment link, and demo credits have no cash value.</Notice>
    <Card>
      <CardHeader title={appName} description={`Demo payee · Amount: ${amount} credits`} />
      <div className="grid gap-5 p-5 sm:grid-cols-[180px_1fr] sm:p-6">
        <div className="space-y-2">
          {/* The QR encodes only this app's mock request URL; it is not a payment QR. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <a href={demoPaymentUrl} target="_blank" rel="noreferrer" aria-label="Open the demo link encoded in this QR code">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrUrl.toString()} alt="Clickable QR code linking to this demo deposit request" width={220} height={220} className="aspect-square rounded-xl border-8 border-white bg-white transition hover:opacity-90" />
          </a>
          <p className="text-center text-xs font-bold uppercase tracking-wide text-mist-400">Demo link QR · no payment</p>
          <div className="grid grid-cols-3 gap-1.5 pt-1 text-center text-[10px] font-bold" aria-label="Example payment app brands">
            <a href={'phonepe:/${demoAppPaymentUrl}'} target="_blank" rel="noreferrer" className="rounded-lg border border-ink-700 bg-ink-900 px-1.5 py-2 text-violet-300 hover:border-violet-400">PhonePe</a>
            <a href={'tez://upi${demoAppPaymentUrl}'} target="_blank" rel="noreferrer" className="rounded-lg border border-ink-700 bg-ink-900 px-1.5 py-2 text-sky-300 hover:border-sky-400">Paytm</a>
            <a href={'paytmmp:/${demoAppPaymentUrl}'} target="_blank" rel="noreferrer" className="rounded-lg border border-ink-700 bg-ink-900 px-1.5 py-2 text-mist-100 hover:border-mist-400">Google Pay</a>
          </div>
          <p className="text-center text-[10px] text-mist-500">Visual examples only</p>
        </div>
        <div className="space-y-4">
          <p className="text-sm text-mist-300">Request ID: <code className="rounded bg-ink-900 px-2 py-1 text-brand-300">{amount}</code></p>
          <div className="space-y-2"><p className="text-xs text-mist-500">Demo link (opens this request; no money is sent)</p><a href={demoPaymentUrl} target="_blank" rel="noreferrer" className="block break-all rounded-xl border border-ink-700 bg-ink-900 p-3 font-mono text-xs text-brand-300 underline">{demoPaymentUrl}</a><a href={demoPaymentUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-500">Open demo link ↗</a></div>
          {request.status === "PENDING" && request.proofStoragePath ? <Notice tone="info">Demo receipt submitted. An admin can approve the request to add demo credits.</Notice> : request.status === "PENDING" ? <DepositProof id={request.id} /> : <Notice tone={request.status === "APPROVED" ? "success" : "warning"}>Request {request.status.toLowerCase()}{request.reviewNote ? `: ${request.reviewNote}` : "."}</Notice>}
        </div>
      </div>
    </Card>
  </>;
}
