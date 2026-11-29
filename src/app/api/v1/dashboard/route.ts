import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { getWorkspaceStorageUsedBytes } from "@/lib/workspace-usage";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const wsId = auth.ctx.workspace.id;

  const [
    totalAssets,
    imageCount,
    videoCount,
    activeJobs,
    completedJobs,
    storageUsedBytes,
    recentAssets,
    recentExports,
    recentJobs,
  ] = await Promise.all([
    prisma.mediaAsset.count({ where: { workspaceId: wsId } }),
    prisma.mediaAsset.count({ where: { workspaceId: wsId, mediaType: "IMAGE" } }),
    prisma.mediaAsset.count({ where: { workspaceId: wsId, mediaType: "VIDEO" } }),
    prisma.processingJob.count({
      where: { workspaceId: wsId, status: { in: ["QUEUED", "RUNNING"] } },
    }),
    prisma.processingJob.count({
      where: { workspaceId: wsId, status: "COMPLETED" },
    }),
    getWorkspaceStorageUsedBytes(wsId),
    prisma.mediaAsset.findMany({
      where: { workspaceId: wsId },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        versions: { orderBy: { versionNumber: "desc" }, take: 1 },
      },
    }),
    prisma.mediaVersion.findMany({
      where: { asset: { workspaceId: wsId } },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        asset: {
          select: { id: true, originalName: true, mediaType: true },
        },
      },
    }),
    prisma.processingJob.findMany({
      where: { workspaceId: wsId },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        asset: {
          select: { id: true, originalName: true, mediaType: true },
        },
      },
    }),
  ]);

  return NextResponse.json({
    workspace: auth.ctx.workspace,
    stats: {
      totalAssets,
      imageCount,
      videoCount,
      activeJobs,
      completedJobs,
      storageUsedBytes,
      storageQuotaBytes: auth.ctx.workspace.storageQuotaBytes,
    },
    recentAssets,
    recentExports,
    recentJobs,
  });
}
