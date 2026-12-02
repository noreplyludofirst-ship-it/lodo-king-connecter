import { useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const control = "w-full rounded-lg border bg-ink-900 px-3 text-sm text-mist-50 placeholder:text-mist-500 transition focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-60";
const border = (error?: string) => (error ? "border-danger/70" : "border-ink-600");

function Wrapper({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-mist-200">{label}</label>
      {children}
      {error ? <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-danger">{error}</p> : hint ? <p id={`${id}-hint`} className="mt-1.5 text-xs text-mist-500">{hint}</p> : null}
    </div>
  );
}
type Extra = { label: string; hint?: string; error?: string };
const describedBy = (id: string, hint?: string, error?: string) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

export function Input({ label, hint, error, className, ...props }: InputHTMLAttributes<HTMLInputElement> & Extra) {
  const id = useId();
  return <Wrapper id={id} label={label} hint={hint} error={error}><input id={id} aria-invalid={Boolean(error) || undefined} aria-describedby={describedBy(id, hint, error)} className={cn(control, "min-h-11", border(error), className)} {...props} /></Wrapper>;
}
export function Textarea({ label, hint, error, className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & Extra) {
  const id = useId();
  return <Wrapper id={id} label={label} hint={hint} error={error}><textarea id={id} aria-invalid={Boolean(error) || undefined} aria-describedby={describedBy(id, hint, error)} className={cn(control, "min-h-24 py-2.5", border(error), className)} {...props} /></Wrapper>;
}
export function Select({ label, hint, error, className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & Extra) {
  const id = useId();
  return <Wrapper id={id} label={label} hint={hint} error={error}><select id={id} aria-invalid={Boolean(error) || undefined} aria-describedby={describedBy(id, hint, error)} className={cn(control, "min-h-11", border(error), className)} {...props}>{children}</select></Wrapper>;
}
