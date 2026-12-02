import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { reportResult } from "@/lib/server/disputes";
import { rateLimit } from "@/lib/server/rate-limit";

const asFile = (value: FormDataEntryValue | null): File | null => (value instanceof File ? value : null);

/** The opponent reports a submitted result, with a reason, an explanation and optionally a screenshot. */
export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401 });
  if (!rateLimit(`report:${user.id}`, 10, 60 * 60 * 1000).allowed) return NextResponse.json({ error: "Too many reports. Please try again later." }, { status: 429 });
  const { code } = await context.params;
  const form = await request.formData();
  const result = await reportResult(user, code, {
    reason: String(form.get("reason") ?? ""),
    explanation: String(form.get("explanation") ?? ""),
    screenshot: asFile(form.get("screenshot")),
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true, code: result.code });
}
