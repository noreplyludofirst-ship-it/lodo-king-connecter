import type { Metadata } from "next";
import { requireAdmin } from "@/lib/server/auth";
import { PageHeader } from "@/components/ui/card";
import { UiKit } from "./ui-kit";

export const metadata: Metadata = { title: "UI kit" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;

export default async function UiKitPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="UI kit" description="The reusable building blocks of the design system. Everything on this page is a component preview with sample content, not platform data." />
      <UiKit />
    </>
  );
}
