import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { cancelProcessingJob } from "@/lib/jobs/runner";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const updated = await cancelProcessingJob(id, auth.ctx.workspace.id);
  if (!updated) {
    return apiError(404, "NOT_FOUND", "Processing job not found");
  }

  return NextResponse.json({ job: updated });
}
