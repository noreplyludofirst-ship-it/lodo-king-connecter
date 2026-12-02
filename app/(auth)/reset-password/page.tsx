import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { FormSkeleton, authLink } from "@/components/auth/shared";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default function ResetPasswordPage() {
  return (
    <AuthCard guestOnly={false} title="Choose a new password" description="Setting a new password signs you out on every device." footer={<Link href="/login" className={authLink}>Back to sign in</Link>}>
      <Suspense fallback={<FormSkeleton rows={2} />}><ResetForm /></Suspense>
    </AuthCard>
  );
}
