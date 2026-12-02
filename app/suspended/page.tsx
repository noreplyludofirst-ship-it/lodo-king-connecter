import type { Metadata } from "next";
import { Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/shell/logo";
import { logout } from "../(auth)/actions";

export const metadata: Metadata = { title: "Account suspended" };

export default function SuspendedPage() {
  return (
    <main className="arena-backdrop flex min-h-screen flex-col items-center justify-center px-4">
      <Logo />
      <Card className="mt-8 w-full max-w-md p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-danger/15 text-danger"><Ban aria-hidden className="h-6 w-6" /></div>
        <h1 className="mt-4 text-xl font-bold">Your account is suspended</h1>
        <p className="mt-2 text-sm text-mist-400">You cannot use the platform while your account is suspended. If you think this is a mistake, contact support.</p>
        <form action={logout} className="mt-6"><Button type="submit" variant="secondary" className="w-full">Log out</Button></form>
      </Card>
    </main>
  );
}
