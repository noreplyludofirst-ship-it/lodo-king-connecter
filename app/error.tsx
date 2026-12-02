"use client";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/states";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="arena-backdrop flex min-h-screen items-center justify-center"><ErrorState action={<Button variant="secondary" onClick={reset}>Try again</Button>} /></main>;
}
