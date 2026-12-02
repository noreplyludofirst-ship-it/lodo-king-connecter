import { getCurrentUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { normalizeMatchCode, MATCH_CODE_PATTERN } from "@/lib/ids";
import { isAdminRole } from "@/lib/auth/roles";

const TICK_MS = 2000;

/**
 * Live match updates over Server-Sent Events. Sends one message whenever the match, its seats, readiness or result changes.
 * The page reacts by refreshing its data, so nobody has to reload the browser. Only the two players and admins may listen.
 */
export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Not found", { status: 404 });
  const code = normalizeMatchCode((await context.params).code);
  if (!MATCH_CODE_PATTERN.test(code)) return new Response("Not found", { status: 404 });

  const snapshot = async () => {
    const match = await prisma.match.findUnique({
      where: { code },
      select: { status: true, countdownEndsAt: true, updatedAt: true, players: { orderBy: { slot: "asc" }, select: { userId: true, slot: true, isReady: true } }, result: { select: { id: true, verificationStatus: true } } },
    });
    return match;
  };
  const first = await snapshot();
  if (!first || !(first.players.some((p) => p.userId === user.id) || isAdminRole(user.role))) return new Response("Not found", { status: 404 });

  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  let last = "";
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (data: string) => controller.enqueue(encoder.encode(`data: ${data}\n\n`));
      const sign = (m: NonNullable<typeof first>) => JSON.stringify([m.status, m.countdownEndsAt, m.updatedAt, m.players, m.result]);
      last = sign(first);
      send(last);
      const tick = async () => {
        try {
          const m = await snapshot();
          if (!m) return;
          const now = sign(m);
          if (now !== last) { last = now; send("update"); }
        } catch {
          // A failed check is retried on the next tick; the page keeps working either way.
        }
      };
      timer = setInterval(tick, TICK_MS);
      request.signal.addEventListener("abort", () => { if (timer) clearInterval(timer); try { controller.close(); } catch { /* already closed */ } });
    },
    cancel() { if (timer) clearInterval(timer); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "Connection": "keep-alive", "X-Accel-Buffering": "no" } });
}
