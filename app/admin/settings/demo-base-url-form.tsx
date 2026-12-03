"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/states";
import { saveDemoBaseUrl } from "./actions";

export function DemoBaseUrlForm({ initialName, initialValue }: { initialName: string; initialValue: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [value, setValue] = useState(initialValue);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  function save() {
    setError(""); setMessage("");
    start(async () => {
      const result = await saveDemoBaseUrl(name, value);
      if (result.error) { setError(result.error); return; }
      setMessage("Demo payment settings saved."); router.refresh();
    });
  }
  return <div className="space-y-3">
    <label htmlFor="demo-payment-name" className="block text-sm font-semibold text-mist-100">Payee name</label>
    <input id="demo-payment-name" type="text" value={name} onChange={(event) => setName(event.target.value)} placeholder="Demo Payee" maxLength={100} disabled={pending} className="min-h-11 w-full rounded-xl border border-ink-700 bg-ink-900 px-3 text-sm text-mist-50 outline-none focus:border-brand-400" />
    <label htmlFor="demo-payment-base-url" className="block text-sm font-semibold text-mist-100">Demo wallet QR base URL</label>
    <input id="demo-payment-base-url" type="text" value={value} onChange={(event) => setValue(event.target.value)} placeholder="https://your-site.example" maxLength={300} disabled={pending} className="min-h-11 w-full rounded-xl border border-ink-700 bg-ink-900 px-3 text-sm text-mist-50 outline-none focus:border-brand-400" />
    <p className="text-xs text-mist-500">Used as the base for demo QR links. Leave blank to use APP_URL.</p>
    {error && <Notice tone="danger">{error}</Notice>}{message && <Notice tone="success">{message}</Notice>}
    <Button size="sm" onClick={save} loading={pending} disabled={pending}>Save URL</Button>
  </div>;
}
