"use client";
import { useState } from "react";
import { Swords, Trophy } from "lucide-react";
import { Badge, MatchStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { MatchCard, PlayerCard, StatCard } from "@/components/ui/cards";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/field";
import { EmptyState, ErrorState, Notice, Skeleton } from "@/components/ui/states";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { MATCH_STATUSES } from "@/lib/matches";

const samplePlayers = [
  { displayName: "Sample Player One", username: "sample_one", gameName: "SampleOne" },
  { displayName: "Sample Player Two", username: "sample_two", gameName: "SampleTwo" },
];
// A fixed date keeps this preview identical on the server and in the browser.
const sampleDate = new Date("2026-01-15T10:00:00Z");

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <Card className="min-w-0"><CardHeader title={title} /><div className="min-w-0 space-y-4 p-5">{children}</div></Card>;
}

export function UiKit() {
  const toast = useToast();
  const [dialog, setDialog] = useState<"info" | "confirm" | null>(null);
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Section title="Buttons">
        <div className="flex flex-wrap gap-3"><Button>Primary</Button><Button variant="secondary">Secondary</Button><Button variant="ghost">Ghost</Button><Button variant="gold">Gold</Button><Button variant="danger">Danger</Button></div>
        <div className="flex flex-wrap items-center gap-3"><Button size="sm">Small</Button><Button size="lg">Large</Button><Button loading>Loading</Button><Button disabled>Disabled</Button></div>
      </Section>
      <Section title="Match status badges">
        <div className="flex flex-wrap gap-2">{MATCH_STATUSES.map((status) => <MatchStatusBadge key={status} status={status} />)}</div>
        <div className="flex flex-wrap gap-2"><Badge tone="success" dot>Active</Badge><Badge tone="warning" dot>Restricted</Badge><Badge tone="danger" dot>Suspended</Badge><Badge tone="info">Info</Badge><Badge>Neutral</Badge></div>
      </Section>
      <Section title="Form fields">
        <Input label="Text input" placeholder="Type here" hint="Helper text explains what to enter." />
        <Input label="With an error" defaultValue="bad value" error="Explain what is wrong and how to fix it." />
        <Select label="Select" defaultValue="one"><option value="one">Option one</option><option value="two">Option two</option></Select>
        <Textarea label="Text area" placeholder="Longer text" />
      </Section>
      <Section title="Dialogs and toasts">
        <div className="flex flex-wrap gap-3"><Button variant="secondary" onClick={() => setDialog("info")}>Open dialog</Button><Button variant="danger" onClick={() => setDialog("confirm")}>Confirm dialog</Button></div>
        <div className="flex flex-wrap gap-3"><Button variant="secondary" onClick={() => toast.success("Saved successfully")}>Success toast</Button><Button variant="secondary" onClick={() => toast.error("That did not work. Please try again.")}>Error toast</Button><Button variant="secondary" onClick={() => toast.info("Your opponent joined the match")}>Info toast</Button></div>
        <Notice>Informational notice.</Notice><Notice tone="warning">Warning notice.</Notice><Notice tone="danger">Error notice.</Notice><Notice tone="success">Success notice.</Notice>
      </Section>
      <Section title="Dashboard cards">
        <div className="grid grid-cols-2 gap-3"><StatCard label="Stat card" value={12} hint="With a hint" icon={<Swords aria-hidden className="h-5 w-5" />} /><StatCard label="Gold accent" value="75%" icon={<Trophy aria-hidden className="h-5 w-5" />} accent="gold" /></div>
        <PlayerCard player={samplePlayers[0]} slot={1} tag={<Badge tone="success" dot>Ready</Badge>} />
        <PlayerCard player={null} slot={2} />
      </Section>
      <Section title="Match card">
        <MatchCard match={{ code: "SAMPLE01", status: "WAITING_FOR_PLAYERS", createdAt: sampleDate, players: [samplePlayers[0], null] }} />
        <MatchCard match={{ code: "SAMPLE02", status: "IN_PROGRESS", createdAt: sampleDate, players: samplePlayers }} />
      </Section>
      <Section title="Table">
        <div className="-mx-5 -mb-5 overflow-hidden rounded-b-2xl border-t border-ink-700">
          <Table minWidth="24rem"><THead><tr><Th>Column</Th><Th>Status</Th><Th className="text-right">Number</Th></tr></THead><TBody><Tr><Td className="text-mist-50">Sample row</Td><Td><MatchStatusBadge status="VERIFIED" /></Td><Td className="text-right tabular-nums">128</Td></Tr><Tr><Td className="text-mist-50">Another row</Td><Td><MatchStatusBadge status="DISPUTED" /></Td><Td className="text-right tabular-nums">64</Td></Tr></TBody></Table>
        </div>
      </Section>
      <Section title="Loading, empty and error states">
        <div className="space-y-2"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-5 w-3/4" /><Skeleton className="h-20" /></div>
        <EmptyState title="Empty state" description="Says what will appear here and how to get started." className="min-h-40 rounded-xl border border-ink-700" />
        <ErrorState className="min-h-40 rounded-xl border border-ink-700" action={<Button variant="secondary" size="sm">Try again</Button>} />
      </Section>

      <Dialog open={dialog === "info"} onClose={() => setDialog(null)} title="Dialog title" description="Dialogs trap focus and close with Escape or the close button." footer={<Button onClick={() => setDialog(null)}>Got it</Button>}>
        <p className="text-sm text-mist-300">Use a dialog for a short task that needs the player&apos;s full attention.</p>
      </Dialog>
      <ConfirmDialog open={dialog === "confirm"} onClose={() => setDialog(null)} onConfirm={() => { setDialog(null); toast.success("Confirmed"); }} title="Cancel this match?" description="This cannot be undone. Your opponent will be notified." confirmLabel="Cancel match" danger />
    </div>
  );
}
