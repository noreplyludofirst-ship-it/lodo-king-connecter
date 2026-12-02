import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { addDisputeEvidence } from "@/lib/server/disputes";

/** A player uploads the additional screenshot an admin asked for on a report. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401 });
  const { id } = await context.params;
  const form = await request.formData();
  const file = form.get("screenshot");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a screenshot to upload" }, { status: 400 });
  const result = await addDisputeEvidence(user, id, file);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true, code: result.code });
}
