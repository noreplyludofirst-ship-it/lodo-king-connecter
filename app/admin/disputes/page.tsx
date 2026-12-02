import type { Metadata } from "next";
import Link from "next/link";
import { Flag, Search } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { listAdminDisputes, ADMIN_PAGE_SIZE } from "@/lib/server/admin-lists";
import { disputeLabel } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";

export const metadata: Metadata = { title: "Disputes" };

// Blocking route: the page reads signed-in data before it renders, so it is not prerendered as a shell.
export const instant = false;
const REASONS: Record<string, string> = { WRONG_WINNER: "Wrong winner", INCORRECT_SCREENSHOT: "Incorrect evidence", FAKE_EVIDENCE: "Fake evidence", INCOMPLETE_MATCH: "Incomplete match", IDENTITY_MISMATCH: "Identity mismatch", OTHER: "Other" };
const day = (date: Date) => date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function DisputesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; reason?: string; page?: string }> }) {
  await requireAdmin();
  const p = await searchParams;
  const filters = { query: p.q ?? "", status: p.status ?? "open", reason: p.reason ?? "all" };
  const page = Math.max(1, Number.parseInt(p.page ?? "1", 10) || 1);
  const { total, rows } = await listAdminDisputes({ ...filters, page });
  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const link = (next: Record<string, string | number>) => {
    const qs = new URLSearchParams(Object.entries({ ...filters, page, ...next }).filter(([k, v]) => v !== "" && v !== "all" && !(k === "page" && Number(v) === 1) && !(k === "status" && v === "open")).map(([k, v]) => [k, String(v)]));
    return `/admin/disputes${qs.toString() ? `?${qs}` : ""}`;
  };
  return (
    <>
      <PageHeader title="Disputes" description={`${total} report${total === 1 ? "" : "s"} match your filters. Open one to review both players' evidence and decide.`} />
      <Card className="p-4 sm:p-5">
        <form action="/admin/disputes" className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_auto_auto_auto]">
          <label className="relative"><span className="sr-only">Match ID or reporter username</span><Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-500" /><input name="q" defaultValue={filters.query} placeholder="Match ID or reporter username" className="w-full rounded-xl border border-ink-700 bg-ink-900 py-2 pl-9 pr-3 text-sm text-mist-50 outline-none focus:border-brand-400" /></label>
          <select name="status" defaultValue={filters.status} aria-label="Status" className="rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-mist-50">
            <option value="open">Open</option><option value="all">All statuses</option><option value="SUBMITTED">Reported</option><option value="UNDER_REVIEW">Under review</option><option value="EVIDENCE_REQUESTED">More evidence requested</option><option value="RESOLVED">Resolved</option><option value="REJECTED">Rejected</option>
          </select>
          <select name="reason" defaultValue={filters.reason} aria-label="Reason" className="rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-mist-50">
            <option value="all">All reasons</option>{Object.entries(REASONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button type="submit" className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Apply</button>
        </form>
      </Card>
      {rows.length === 0 ? <EmptyState icon={<Flag aria-hidden className="h-6 w-6" />} title="No reports found" description="Reports from opponents appear here." /> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table minWidth="46rem">
              <THead><tr><Th>Match</Th><Th>Reason</Th><Th>Reported by</Th><Th>Status</Th><Th>Filed</Th><Th>Closed</Th></tr></THead>
              <TBody>
                {rows.map((dispute) => (
                  <Tr key={dispute.id}>
                    <Td><Link href={`/admin/disputes/${dispute.id}`} className="font-display font-bold tracking-[0.15em] text-mist-50 hover:text-brand-300">{dispute.match.code}</Link></Td>
                    <Td className="text-mist-300">{REASONS[dispute.reason]}</Td>
                    <Td className="text-mist-300">@{dispute.raisedBy.profile?.username ?? "player"}</Td>
                    <Td><Badge tone={["RESOLVED", "REJECTED"].includes(dispute.status) ? "neutral" : "warning"}>{disputeLabel(dispute.status)}</Badge></Td>
                    <Td className="whitespace-nowrap text-xs text-mist-400">{day(dispute.createdAt)}</Td>
                    <Td className="whitespace-nowrap text-xs text-mist-400">{dispute.resolvedAt ? day(dispute.resolvedAt) : "—"}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </div>
        </Card>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
          <span className="text-sm text-mist-500">Page {page} of {pages}</span>
          <div className="flex gap-2">
            {page > 1 && <ButtonLink href={link({ page: page - 1 })} variant="secondary" size="sm">Previous</ButtonLink>}
            {page < pages && <ButtonLink href={link({ page: page + 1 })} variant="secondary" size="sm">Next</ButtonLink>}
          </div>
        </nav>
      )}
    </>
  );
}
