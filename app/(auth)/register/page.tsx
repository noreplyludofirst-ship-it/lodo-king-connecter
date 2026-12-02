import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { FormSkeleton, authLink } from "@/components/auth/shared";
import { site } from "@/lib/site";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <AuthCard title="Create your account" description={`Set up your player profile. You can add your ${site.externalGame} name right after.`} footer={<>Already have an account? <Link href="/login" className={authLink}>Sign in</Link></>}>
      <Suspense fallback={<FormSkeleton rows={5} />}><RegisterForm /></Suspense>
    </AuthCard>
  );
}
