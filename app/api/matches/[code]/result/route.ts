import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { submitResult } from "@/lib/server/results";
import { rateLimit } from "@/lib/server/rate-limit";

const asFile = (value: FormDataEntryValue | null): File | null => (value instanceof File ? value : null);

/** Receives a result submission: winner choice, screenshot and optional video. Used by the result page's upload form. */
export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401 });
  if (!rateLimit(`result:${user.id}`, 10, 60 * 60 * 1000).allowed) return NextResponse.json({ error: "Too many submissions. Please try again later." }, { status: 429 });
  const { code } = await context.params;
  const form = await request.formData();
  const result = await submitResult(user, code, {
    choice: String(form.get("choice") ?? ""),
    screenshot: asFile(form.get("screenshot")),
    video: asFile(form.get("video")),
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true, code: result.code });
}
