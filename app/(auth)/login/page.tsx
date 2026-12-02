import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { FormSkeleton, authLink } from "@/components/auth/shared";
import { LoginForm, RegisterLink } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthCard title="Welcome back" description="Sign in to manage your matches." footer={<>New here? <Suspense fallback={<Link href="/register" className={authLink}>Create an account</Link>}><RegisterLink className={authLink} /></Suspense></>}>
      <Suspense fallback={<FormSkeleton />}><LoginForm /></Suspense>
    </AuthCard>
  );
}
