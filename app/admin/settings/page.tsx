import type { Metadata } from "next";
import { Settings } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { EmptyState, Notice } from "@/components/ui/states";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";

export const metadata: Metadata = { title: "Platform settings" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const show = (value: unknown) => (typeof value === "boolean" ? (value ? "On" : "Off") : Array.isArray(value) ? `${value.length} item${value.length === 1 ? "" : "s"}` : String(value));

export default async function AdminSettingsPage() {
  await requireAdmin();
  const settings = await prisma.platformSetting.findMany({ orderBy: { key: "asc" } });
  return (
    <>
      <PageHeader title="Platform settings" description="Rules, deadlines and limits currently stored in the database." />
      <Notice>Settings are read-only for now. Editing them, with every change authorised and logged, is built in Milestone 10.</Notice>
      <Card className="overflow-hidden">
        <CardHeader title="Current values" />
        {settings.length === 0 ? <EmptyState icon={<Settings aria-hidden className="h-6 w-6" />} title="No settings stored" description="Run the database seed to load the default settings." /> : (
          <Table>
            <THead><tr><Th>Setting</Th><Th>Value</Th><Th>Visible to players</Th></tr></THead>
            <TBody>{settings.map((setting) => <Tr key={setting.key}><Td><span className="block font-mono text-xs text-mist-50">{setting.key}</span><span className="text-xs text-mist-500">{setting.description}</span></Td><Td className="font-semibold text-mist-50">{show(setting.value)}</Td><Td>{setting.isPublic ? <Badge tone="info">Yes</Badge> : <Badge>Admins only</Badge>}</Td></Tr>)}</TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
