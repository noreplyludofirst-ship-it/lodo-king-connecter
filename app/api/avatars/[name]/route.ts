import { getCurrentUser } from "@/lib/server/auth";
import { readAvatar } from "@/lib/server/avatars";

/** Serves profile pictures to signed-in users only. */
export async function GET(_request: Request, context: { params: Promise<{ name: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.status === "SUSPENDED") return new Response("Not found", { status: 404 });
  const { name } = await context.params;
  const avatar = await readAvatar(name);
  if (!avatar) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(avatar.data), {
    headers: {
      "Content-Type": avatar.contentType,
      // Each upload gets a new name, so a stored picture never changes and can be cached privately.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
