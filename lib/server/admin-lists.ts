import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { PENDING_STATUSES } from "@/lib/stats";
import { OPEN_DISPUTE_STATUSES } from "@/lib/match-rules";
import type { MatchStatus } from "@/lib/matches";
import { parseIsoDay } from "@/lib/validation";
import { DISPUTE_REASONS } from "@/lib/match-rules";
const DISPUTE_STATUSES = ["SUBMITTED", "UNDER_REVIEW", "EVIDENCE_REQUESTED", "RESOLVED", "REJECTED"] as const;

export const ADMIN_PAGE_SIZE = 20;
const MATCH_STATUSES_FILTER = ["all", "pending", "CANCELLED", "COMPLETED", "UNDER_ADMIN_REVIEW", "IN_PROGRESS"] as const;
export type MatchFilter = (typeof MATCH_STATUSES_FILTER)[number];
const dayRange = (from?: string, to?: string): Prisma.DateTimeFilter | undefined => {
  const range: Prisma.DateTimeFilter = {};
  const start = parseIsoDay(from);
  const end = parseIsoDay(to);
  if (start) range.gte = start;
  if (end) range.lt = new Date(end.getTime() + 86400000);
  return Object.keys(range).length ? range : undefined;
};

/** Every match on the platform, filtered and paged (admin only; callers check permission). */
export async function listAdminMatches(o: { code: string; status: string; from?: string; to?: string; player: string; page: number }) {
  const clauses: Prisma.MatchWhereInput[] = [];
  const code = o.code.trim().toUpperCase().slice(0, 12);
  if (code) clauses.push({ code: { contains: code } });
  if (o.status === "pending") clauses.push({ status: { in: [...PENDING_STATUSES] } });
  else if (o.status !== "all" && (MATCH_STATUSES_FILTER as readonly string[]).includes(o.status)) clauses.push({ status: o.status as MatchStatus });
  const created = dayRange(o.from, o.to);
  if (created) clauses.push({ createdAt: created });
  const player = o.player.trim().slice(0, 60);
  if (player) clauses.push({ players: { some: { user: { OR: [{ profile: { username: { contains: player.toLowerCase() } } }, { profile: { playerCode: { equals: player.toUpperCase() } } }, { email: { contains: player.toLowerCase() } }] } } } });
  const where: Prisma.MatchWhereInput = clauses.length ? { AND: clauses } : {};
  const [total, rows] = await Promise.all([
    prisma.match.count({ where }),
    prisma.match.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (o.page - 1) * ADMIN_PAGE_SIZE, take: ADMIN_PAGE_SIZE,
      select: {
        code: true, status: true, createdAt: true, entryFee: true, currency: true,
        players: { orderBy: { slot: "asc" }, select: { slot: true, gameName: true, user: { select: { profile: { select: { displayName: true, username: true } } } } } },
        result: { select: { finalOutcome: true, verificationStatus: true } },
        disputes: { where: { status: { in: [...OPEN_DISPUTE_STATUSES] } }, select: { id: true }, take: 1 },
      },
    }),
  ]);
  return { total, rows };
}

/** Disputes with search and filters, paged. */
export async function listAdminDisputes(o: { query: string; status: string; reason: string; page: number }) {
  const clauses: Prisma.MatchDisputeWhereInput[] = [];
  const q = o.query.trim().slice(0, 60);
  if (q) clauses.push({ OR: [{ match: { code: { contains: q.toUpperCase() } } }, { raisedBy: { profile: { username: { contains: q.toLowerCase() } } } }] });
  if (o.status === "open") clauses.push({ status: { in: [...OPEN_DISPUTE_STATUSES] } });
  else if ((DISPUTE_STATUSES as readonly string[]).includes(o.status)) clauses.push({ status: o.status as (typeof DISPUTE_STATUSES)[number] });
  if ((DISPUTE_REASONS as readonly string[]).includes(o.reason)) clauses.push({ reason: o.reason as (typeof DISPUTE_REASONS)[number] });
  const where: Prisma.MatchDisputeWhereInput = clauses.length ? { AND: clauses } : {};
  const [total, rows] = await Promise.all([
    prisma.matchDispute.count({ where }),
    prisma.matchDispute.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (o.page - 1) * ADMIN_PAGE_SIZE, take: ADMIN_PAGE_SIZE,
      select: { id: true, status: true, reason: true, createdAt: true, resolvedAt: true, match: { select: { code: true } }, raisedBy: { select: { profile: { select: { username: true, displayName: true } } } } },
    }),
  ]);
  return { total, rows };
}

/** Audit entries from both the match log and the admin action log, newest first, filtered and paged. */
export async function listAuditEntries(o: { code: string; action: string; from?: string; to?: string; page: number }) {
  const code = o.code.trim().toUpperCase().slice(0, 12);
  const created = dayRange(o.from, o.to);
  const actionQ = o.action.trim().toLowerCase().replace(/\s+/g, "_").slice(0, 60);
  const matchWhere: Prisma.MatchAuditLogWhereInput = { AND: [
    code ? { match: { code: { contains: code } } } : {},
    actionQ ? { action: { contains: actionQ } } : {},
    created ? { createdAt: created } : {},
  ] };
  const adminWhere: Prisma.AdminActionWhereInput = { AND: [
    code ? { targetType: "match", targetId: { in: (await prisma.match.findMany({ where: { code: { contains: code } }, select: { id: true } })).map((m) => m.id) } } : {},
    actionQ ? { action: { contains: actionQ } } : {},
    created ? { createdAt: created } : {},
  ] };
  const [matchLogs, adminLogs] = await Promise.all([
    prisma.matchAuditLog.findMany({ where: matchWhere, orderBy: { createdAt: "desc" }, take: 200, select: { id: true, action: true, fromStatus: true, toStatus: true, createdAt: true, details: true, actorId: true, match: { select: { code: true } }, actor: { select: { profile: { select: { displayName: true } } } } } }),
    prisma.adminAction.findMany({ where: adminWhere, orderBy: { createdAt: "desc" }, take: 200, select: { id: true, adminId: true, action: true, targetType: true, targetId: true, reason: true, details: true, createdAt: true, admin: { select: { profile: { select: { displayName: true } } } } } }),
  ]);
  const entries = [
    ...matchLogs.map((log) => ({ key: `m${log.id}`, at: log.createdAt, adminId: log.actorId, admin: log.actor?.profile?.displayName ?? "System or player", action: log.action, matchCode: log.match.code, from: log.fromStatus, to: log.toStatus, reason: (log.details as { note?: string })?.note ?? null })),
    ...adminLogs.map((log) => ({ key: `a${log.id}`, at: log.createdAt, adminId: log.adminId, admin: log.admin?.profile?.displayName ?? "Admin", action: log.action, matchCode: log.targetType === "match" ? "" : `${log.targetType} ${log.targetId ?? ""}`.trim(), from: ((log.details as { from?: string })?.from ?? null), to: ((log.details as { to?: string })?.to ?? null), reason: log.reason })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  const start = (o.page - 1) * ADMIN_PAGE_SIZE;
  return { total: entries.length, rows: entries.slice(start, start + ADMIN_PAGE_SIZE) };
}
