import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { enqueueProcessingJob } from "@/lib/jobs/runner";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.processingJob.findFirst({
    where: { id, workspaceId: auth.ctx.workspace.id },
  });

  if (!existing) {
    return apiError(404, "NOT_FOUND", "Processing job not found");
  }
  if (existing.status === "QUEUED" || existing.status === "RUNNING") {
    return apiError(409, "JOB_ACTIVE", "Job is already queued or running");
  }

  const params = JSON.parse(existing.paramsJson || "{}") as Record<string, unknown>;
  const job = await enqueueProcessingJob({
    workspaceId: auth.ctx.workspace.id,
    assetId: existing.assetId,
    createdById: auth.ctx.user.id,
    jobType: existing.jobType as "IMAGE_PROCESS" | "VIDEO_PROCESS" | "METADATA_SCRUB",
    params,
    batchId: existing.batchId,
  });

  return NextResponse.json({ job }, { status: 202 });
}
