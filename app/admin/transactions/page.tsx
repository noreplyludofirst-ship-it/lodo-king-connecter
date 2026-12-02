import type { Metadata } from "next";
import { requireAdmin } from "@/lib/server/auth";
import { PageHeader } from "@/components/ui/card";
import { ComingInMilestone } from "@/components/shell/coming";

export const metadata: Metadata = { title: "Transactions" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Transactions" description="Payment records. Hidden until real-money features are enabled after compliance is confirmed." />
      <ComingInMilestone milestone={10} title="Transactions" points={["Transaction history and status", "Refund and cancellation rules", "Duplicate-payment protection", "Stays disabled until compliance is confirmed"]} />
    </>
  );
}
