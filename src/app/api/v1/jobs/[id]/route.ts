import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const job = await prisma.processingJob.findFirst({
    where: { id, workspaceId: auth.ctx.workspace.id },
    include: {
      asset: {
        select: {
          id: true,
          originalName: true,
          mediaType: true,
          format: true,
          sizeBytes: true,
        },
      },
    },
  });

  if (!job) {
    return apiError(404, "NOT_FOUND", "Processing job not found");
  }

  const resultVersion = job.resultVersionId
    ? await prisma.mediaVersion.findUnique({ where: { id: job.resultVersionId } })
    : null;

  return NextResponse.json({ job, resultVersion });
}
