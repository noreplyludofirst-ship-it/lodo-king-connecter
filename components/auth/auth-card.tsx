import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/server/auth";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/shell/logo";
import { ThemeToggle } from "@/components/ui/theme";
import { site } from "@/lib/site";

/**
 * Sends people who are already signed in to their start page (players: Create game; admins: admin overview).
 * If the session cannot be read here, the sign-in form is shown instead of an error page.
 */
async function RedirectIfSignedIn() {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    user = null;
  }
  if (user && user.status !== "SUSPENDED") redirect(user.role === "PLAYER" ? "/create" : "/admin");
  return null;
}

/** Shared frame for the sign-in, sign-up and password pages. */
export function AuthCard({ title, description, children, footer, guestOnly = true }: { title: string; description: string; children: ReactNode; footer?: ReactNode; guestOnly?: boolean }) {
  return (
    <main className="arena-backdrop flex min-h-screen flex-col items-center justify-center px-4 py-10">
      {guestOnly && <Suspense fallback={null}><RedirectIfSignedIn /></Suspense>}
      <div className="mb-6 flex w-full max-w-md items-center justify-between"><Link href="/"><Logo /></Link><ThemeToggle /></div>
      <Card className="w-full max-w-md animate-rise p-6 sm:p-8">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mb-6 mt-1.5 text-sm text-mist-400">{description}</p>
        {children}
        {footer && <div className="mt-6 border-t border-ink-700 pt-5 text-center text-sm text-mist-400">{footer}</div>}
      </Card>
      <p className="mt-8 max-w-md text-center text-xs text-mist-500">{site.disclaimer}</p>
    </main>
  );
}
