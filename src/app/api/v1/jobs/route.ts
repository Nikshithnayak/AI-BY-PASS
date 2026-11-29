import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status")?.toUpperCase();
  const batchId = searchParams.get("batchId")?.trim();

  const jobs = await prisma.processingJob.findMany({
    where: {
      workspaceId: auth.ctx.workspace.id,
      ...(status && ["QUEUED", "RUNNING", "COMPLETED", "FAILED", "CANCELLED"].includes(status)
        ? { status }
        : {}),
      ...(batchId ? { batchId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 60,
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

  return NextResponse.json({ jobs });
}
