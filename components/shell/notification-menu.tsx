"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { cn } from "@/lib/cn";

export type MenuNotification = { id: string; title: string; body: string | null; link: string | null; readAt: string | null; createdAt: string };

/** Bell with an unread count and a dropdown of the latest notifications. Closes on outside click or Escape. */
export function NotificationMenu({ items, unreadCount, markAllRead }: { items: MenuNotification[]; unreadCount: number; markAllRead: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => { if (root.current && !root.current.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button type="button" aria-haspopup="true" aria-expanded={open} aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"} onClick={() => setOpen((value) => !value)}
        className="relative rounded-lg p-2 text-mist-300 transition hover:bg-ink-800 hover:text-mist-50">
        <Bell aria-hidden className="h-5 w-5" />
        {unreadCount > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-token-red px-1 text-[10px] font-bold text-white">{unreadCount > 9 ? "9+" : unreadCount}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-ink-700 bg-ink-900 shadow-2xl animate-fade-in">
          <div className="flex items-center justify-between gap-2 border-b border-ink-700 px-4 py-3">
            <p className="text-sm font-semibold text-mist-50">Notifications</p>
            {unreadCount > 0 && (
              <button type="button" onClick={async () => { await markAllRead(); }} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-300 hover:text-brand-200"><CheckCheck aria-hidden className="h-3.5 w-3.5" />Mark all as read</button>
            )}
          </div>
          {items.length === 0 ? <p className="px-4 py-6 text-center text-sm text-mist-500">You&apos;re all caught up.</p> : (
            <ul className="max-h-96 divide-y divide-ink-700/70 overflow-y-auto">
              {items.map((item) => {
                const body = (
                  <div className={cn("px-4 py-3", !item.readAt && "bg-brand-600/5")}>
                    <p className="text-sm font-medium text-mist-50">{item.title}</p>
                    {item.body && <p className="mt-0.5 line-clamp-2 text-xs text-mist-400">{item.body}</p>}
                    <time className="mt-1 block text-[11px] text-mist-500" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
                  </div>
                );
                return <li key={item.id}>{item.link ? <Link href={item.link} onClick={() => setOpen(false)} className="block transition hover:bg-ink-800/60">{body}</Link> : body}</li>;
              })}
            </ul>
          )}
          <Link href="/notifications" onClick={() => setOpen(false)} className="block border-t border-ink-700 px-4 py-3 text-center text-sm font-semibold text-brand-300 hover:bg-ink-800/60 hover:text-brand-200">View all notifications</Link>
        </div>
      )}
    </div>
  );
}
