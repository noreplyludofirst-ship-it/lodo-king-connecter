"use client";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { markAllNotificationsRead, markNotificationRead } from "./actions";

export function MarkReadButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Button variant="ghost" size="sm" loading={pending} disabled={pending} onClick={() => start(async () => { const r = await markNotificationRead(id); if (!r.ok) toast.error(r.error ?? "Could not update"); })}>Mark as read</Button>
  );
}

export function MarkAllReadButton() {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Button variant="secondary" size="sm" loading={pending} disabled={pending} onClick={() => start(async () => { const r = await markAllNotificationsRead(); if (!r.ok) toast.error(r.error ?? "Could not update"); else toast.success("All notifications marked as read"); })}>Mark all as read</Button>
  );
}
