import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { getStorageProvider } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const asset = await prisma.mediaAsset.findFirst({
    where: { id, workspaceId: auth.ctx.workspace.id },
    include: {
      versions: { orderBy: { versionNumber: "desc" } },
      jobs: { orderBy: { createdAt: "desc" }, take: 20 },
      metadataReports: { orderBy: { createdAt: "desc" } },
      provenanceRecords: { orderBy: { checkedAt: "desc" } },
    },
  });

  if (!asset) {
    return apiError(404, "NOT_FOUND", "Media asset not found");
  }

  return NextResponse.json({ asset });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const asset = await prisma.mediaAsset.findFirst({
    where: { id, workspaceId: auth.ctx.workspace.id },
    include: { versions: true },
  });

  if (!asset) {
    return apiError(404, "NOT_FOUND", "Media asset not found");
  }

  const keysToDelete = new Set<string>([asset.storageKey]);
  if (asset.thumbnailKey) keysToDelete.add(asset.thumbnailKey);
  for (const v of asset.versions) {
    keysToDelete.add(v.storageKey);
    if (v.thumbnailKey) keysToDelete.add(v.thumbnailKey);
  }

  const storage = getStorageProvider();
  await Promise.all(
    Array.from(keysToDelete).map((k) => storage.deleteObject(k).catch(() => {}))
  );

  await prisma.$transaction([
    prisma.mediaAsset.delete({ where: { id: asset.id } }),
    prisma.auditLog.create({
      data: {
        workspaceId: auth.ctx.workspace.id,
        userId: auth.ctx.user.id,
        action: "MEDIA_DELETED",
        targetType: "MediaAsset",
        targetId: asset.id,
        detailJson: JSON.stringify({ originalName: asset.originalName }),
      },
    }),
  ]);

  return NextResponse.json({ ok: true });
}
