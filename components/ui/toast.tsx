"use client";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";

type Tone = "success" | "error" | "info";
type Toast = { id: number; tone: Tone; message: string };
type ToastApi = { success: (message: string) => void; error: (message: string) => void; info: (message: string) => void };

const ToastContext = createContext<ToastApi | null>(null);
const icons = { success: CircleCheck, error: CircleAlert, info: Info };
const colors = { success: "text-success", error: "text-danger", info: "text-info" };

/** App-wide toast notifications. Errors stay longer than confirmations and are announced immediately to screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);
  const push = useCallback((tone: Tone, message: string) => {
    const id = nextId.current++;
    setToasts((current) => [...current.slice(-2), { id, tone, message }]);
    setTimeout(() => dismiss(id), tone === "error" ? 7000 : 4000);
  }, [dismiss]);
  const api = useMemo<ToastApi>(() => ({ success: (m) => push("success", m), error: (m) => push("error", m), info: (m) => push("info", m) }), [push]);

  return (
    <ToastContext value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:px-6">
        {toasts.map((toast) => {
          const Icon = icons[toast.tone];
          return (
            <div key={toast.id} role={toast.tone === "error" ? "alert" : "status"} className="pointer-events-auto flex w-full max-w-sm animate-toast items-start gap-3 rounded-xl border border-ink-600 bg-ink-800 px-4 py-3 shadow-2xl">
              <Icon aria-hidden className={`mt-0.5 h-5 w-5 shrink-0 ${colors[toast.tone]}`} />
              <p className="min-w-0 flex-1 text-sm text-mist-50">{toast.message}</p>
              <button type="button" aria-label="Dismiss" onClick={() => dismiss(toast.id)} className="rounded-md p-0.5 text-mist-400 hover:text-mist-50"><X aria-hidden className="h-4 w-4" /></button>
            </div>
          );
        })}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast must be used inside <ToastProvider>");
  return api;
}
