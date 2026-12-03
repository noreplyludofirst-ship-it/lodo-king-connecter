import { getCurrentUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { EVIDENCE_CONTENT_TYPES, readEvidenceFile } from "@/lib/server/evidence";
import { isAdminRole } from "@/lib/auth/roles";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.status === "SUSPENDED") return new Response("Not found", { status: 404 });
  const { id } = await context.params;
  const request = await prisma.demoDepositRequest.findUnique({ where: { id }, select: { userId: true, proofStoragePath: true } });
  if (!request?.proofStoragePath || (request.userId !== user.id && !isAdminRole(user.role))) return new Response("Not found", { status: 404 });
  const bytes = await readEvidenceFile(request.proofStoragePath);
  if (!bytes) return new Response("Not found", { status: 404 });
  const ext = request.proofStoragePath.split(".").pop() ?? "";
  const body = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new Response(body, { headers: { "Content-Type": EVIDENCE_CONTENT_TYPES[ext] ?? "application/octet-stream", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": "inline" } });
}
