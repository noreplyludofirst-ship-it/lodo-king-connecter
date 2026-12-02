import { getCurrentUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { EVIDENCE_CONTENT_TYPES, readEvidenceFile } from "@/lib/server/evidence";
import { isAdminRole } from "@/lib/auth/roles";

const UUID = /^[0-9a-f-]{36}$/;

/** Serves submitted evidence to the two players in the match and to admins only. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.status === "SUSPENDED") return new Response("Not found", { status: 404 });
  const { id } = await context.params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const evidence = await prisma.matchEvidence.findUnique({
    where: { id },
    select: { storagePath: true, mimeType: true, match: { select: { players: { select: { userId: true } } } } },
  });
  if (!evidence) return new Response("Not found", { status: 404 });
  const allowed = evidence.match.players.some((player) => player.userId === user.id) || isAdminRole(user.role);
  if (!allowed) return new Response("Not found", { status: 404 });
  const bytes = await readEvidenceFile(evidence.storagePath);
  if (!bytes) return new Response("Not found", { status: 404 });
  const extension = evidence.storagePath.split(".").pop() ?? "";
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": EVIDENCE_CONTENT_TYPES[extension] ?? evidence.mimeType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
      "Content-Disposition": "inline",
    },
  });
}
