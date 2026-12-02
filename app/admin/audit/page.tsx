import type { Metadata } from "next";
import { ScrollText } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { listAuditEntries, ADMIN_PAGE_SIZE } from "@/lib/server/admin-lists";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";

export const metadata: Metadata = { title: "Audit log" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const when = (date: Date) => date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const label = (value: string | null) => (value ? value.replace(/_/g, " ").toLowerCase() : "—");

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ code?: string; action?: string; from?: string; to?: string; page?: string }> }) {
  await requireAdmin();
  const p = await searchParams;
  const filters = { code: p.code ?? "", action: p.action ?? "", from: p.from ?? "", to: p.to ?? "" };
  const page = Math.max(1, Number.parseInt(p.page ?? "1", 10) || 1);
  const { total, rows } = await listAuditEntries({ ...filters, page });
  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const link = (next: Record<string, number>) => {
    const qs = new URLSearchParams(Object.entries({ ...filters, ...next }).filter(([k, v]) => v !== "" && !(k === "page" && Number(v) === 1)).map(([k, v]) => [k, String(v)]));
    return `/admin/audit${qs.toString() ? `?${qs}` : ""}`;
  };
  return (
    <>
      <PageHeader title="Audit log" description="Every match status change and every admin decision, with who made it, when, and why. Entries cannot be edited." />
      <Card className="p-4 sm:p-5">
        <form action="/admin/audit" className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto_auto]">
          <input name="code" defaultValue={filters.code} placeholder="Match ID" aria-label="Match ID" className="rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-mist-50" />
          <input name="action" defaultValue={filters.action} placeholder="Action, for example approved" aria-label="Action" className="rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-mist-50" />
          <input type="date" name="from" defaultValue={filters.from} aria-label="From" className="rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-mist-50" />
          <input type="date" name="to" defaultValue={filters.to} aria-label="To" className="rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-mist-50" />
          <button type="submit" className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Apply</button>
        </form>
      </Card>
      {rows.length === 0 ? <EmptyState icon={<ScrollText aria-hidden className="h-6 w-6" />} title="No entries" description="Nothing matches these filters." /> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table minWidth="60rem">
              <THead><tr><Th>Time</Th><Th>Admin or actor</Th><Th>Action</Th><Th>Match or target</Th><Th>Previous status</Th><Th>Updated status</Th><Th>Reason</Th></tr></THead>
              <TBody>
                {rows.map((entry) => (
                  <Tr key={entry.key}>
                    <Td className="whitespace-nowrap text-xs text-mist-400">{when(entry.at)}</Td>
                    <Td className="text-mist-200">{entry.admin}<span className="block break-all text-[10px] text-mist-600">{entry.adminId ?? ""}</span></Td>
                    <Td className="text-mist-100">{label(entry.action)}</Td>
                    <Td className="font-display tracking-widest text-mist-300">{entry.matchCode || "—"}</Td>
                    <Td className="text-xs text-mist-400">{label(entry.from)}</Td>
                    <Td className="text-xs text-mist-400">{label(entry.to)}</Td>
                    <Td className="max-w-xs whitespace-normal text-xs text-mist-300">{entry.reason ?? "—"}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </div>
        </Card>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
          <span className="text-sm text-mist-500">Page {page} of {pages} · {total} entries</span>
          <div className="flex gap-2">
            {page > 1 && <ButtonLink href={link({ page: page - 1 })} variant="secondary" size="sm">Previous</ButtonLink>}
            {page < pages && <ButtonLink href={link({ page: page + 1 })} variant="secondary" size="sm">Next</ButtonLink>}
          </div>
        </nav>
      )}
    </>
  );
}
