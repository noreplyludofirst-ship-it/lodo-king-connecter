"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/states";
import { submitDemoProofAction } from "../../actions";

export function DepositProof({ id }: { id: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  function submit(formData: FormData) {
    setError("");
    start(async () => {
      const result = await submitDemoProofAction(id, formData);
      if (result.error) { setError(result.error); return; }
      router.refresh();
    });
  }
  return <form action={submit} className="space-y-4">
    <label className="block space-y-2 text-sm font-semibold text-mist-100">
      <span>Upload a demo receipt screenshot</span>
      <input required name="proof" type="file" accept="image/png,image/jpeg,image/webp" disabled={pending} className="block w-full rounded-xl border border-ink-700 bg-ink-900 p-3 text-sm text-mist-300 file:mr-3 file:rounded-lg file:border-0 file:bg-ink-700 file:px-3 file:py-2 file:font-semibold file:text-mist-100" />
      <span className="block text-xs font-normal text-mist-500">PNG, JPG or WebP, up to 2 MB. Use a sample image; this demo does not accept or verify real payments.</span>
    </label>
    {error && <Notice tone="danger">{error}</Notice>}
    <Button type="submit" loading={pending} disabled={pending}>Submit demo receipt</Button>
  </form>;
}
