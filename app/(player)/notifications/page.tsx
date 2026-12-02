import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { MarkAllReadButton, MarkReadButton } from "./mark-read";
import { NOTIFICATION_FILTERS, typesFor, type NotificationFilter } from "@/lib/notification-categories";
const FILTER_LABELS: Record<NotificationFilter, string> = { all: "All", unread: "Unread", matches: "Matches", results: "Results", reports: "Reports", account: "Account" };

export const metadata: Metadata = { title: "Notifications" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const user = await requireUser();
  const { filter } = await searchParams;
  const active: NotificationFilter = (NOTIFICATION_FILTERS as readonly string[]).includes(filter ?? "") ? (filter as NotificationFilter) : "all";
  const unreadOnly = active === "unread";
  const types = typesFor(active);
  const where = { userId: user.id, ...(unreadOnly ? { readAt: null } : {}), ...(types ? { type: { in: [...types] } } : {}) };
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, title: true, body: true, link: true, readAt: true, createdAt: true } }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);
  return (
    <>
      <PageHeader title="Notifications" description="Updates about your matches, results and reports. Open one to go to it." action={unread > 0 ? <MarkAllReadButton /> : undefined} />
      <nav aria-label="Filter notifications" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {NOTIFICATION_FILTERS.map((item) => (
          <Link key={item} href={item === "all" ? "/notifications" : `/notifications?filter=${item}`} aria-current={active === item ? "page" : undefined}
            className={`shrink-0 rounded-lg border px-3 py-1.5 text-sm font-medium ${active === item ? "border-brand-400 bg-brand-600/20 text-mist-50" : "border-ink-700 text-mist-400 hover:text-mist-50"}`}>
            {FILTER_LABELS[item]}{item === "unread" ? ` (${unread})` : ""}
          </Link>
        ))}
      </nav>
      <Card className="overflow-hidden">
        <CardHeader title={FILTER_LABELS[active]} description={items.length ? `${items.length} shown` : undefined} />
        {items.length === 0
          ? <EmptyState icon={<Bell aria-hidden className="h-6 w-6" />} title={unreadOnly ? "No unread notifications" : "You're all caught up"} description="Match, result and report updates will appear here." />
          : (
            <ul className="divide-y divide-ink-700/70">
              {items.map((item) => (
                <li key={item.id} className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between ${item.readAt ? "" : "bg-brand-600/5"}`}>
                  <div className="min-w-0 flex-1">
                    {item.link ? <Link href={item.link} className="text-sm font-semibold text-mist-50 hover:text-brand-300">{item.title}</Link> : <p className="text-sm font-semibold text-mist-50">{item.title}</p>}
                    {item.body && <p className="mt-0.5 text-sm text-mist-400">{item.body}</p>}
                    <time className="mt-1 block text-xs text-mist-500" dateTime={item.createdAt.toISOString()}>{item.createdAt.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</time>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {item.readAt ? <Badge tone="neutral">Read</Badge> : <><Badge tone="progress">Unread</Badge><MarkReadButton id={item.id} /></>}
                  </div>
                </li>
              ))}
            </ul>
          )}
      </Card>
    </>
  );
}
