"use client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/states";

export default function PlayerError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <Card><ErrorState title="This page could not be loaded" action={<Button variant="secondary" onClick={reset}>Try again</Button>} /></Card>;
}
