import { getCurrentUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";

const TICK_MS = 3000;

/** Pushes a message when the signed-in player's unread notifications change, so the badge and list update without a reload. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Not found", { status: 404 });
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  const signature = async () => {
    const [unread, latest] = await Promise.all([
      prisma.notification.count({ where: { userId: user.id, readAt: null } }),
      prisma.notification.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { id: true, readAt: true } }),
    ]);
    return `${unread}|${latest?.id ?? ""}|${latest?.readAt ? "r" : "u"}`;
  };
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (data: string) => controller.enqueue(encoder.encode(`data: ${data}\n\n`));
      let last = await signature();
      send(last);
      timer = setInterval(async () => {
        try {
          const now = await signature();
          if (now !== last) { last = now; send("update"); }
        } catch { /* retried next tick */ }
      }, TICK_MS);
      request.signal.addEventListener("abort", () => { if (timer) clearInterval(timer); try { controller.close(); } catch { /* closed */ } });
    },
    cancel() { if (timer) clearInterval(timer); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "Connection": "keep-alive", "X-Accel-Buffering": "no" } });
}
