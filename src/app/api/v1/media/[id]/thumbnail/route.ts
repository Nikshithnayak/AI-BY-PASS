import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { getStorageProvider } from "@/lib/storage";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const versionId = new URL(req.url).searchParams.get("versionId");

  const asset = await prisma.mediaAsset.findFirst({
    where: { id, workspaceId: auth.ctx.workspace.id },
  });
  if (!asset) {
    return apiError(404, "NOT_FOUND", "Media asset not found");
  }

  let thumbKey = asset.thumbnailKey;
  if (versionId) {
    const version = await prisma.mediaVersion.findFirst({
      where: { id: versionId, assetId: asset.id },
    });
    if (version?.thumbnailKey) {
      thumbKey = version.thumbnailKey;
    }
  }

  if (!thumbKey) {
    return apiError(404, "THUMBNAIL_NOT_FOUND", "Thumbnail unavailable");
  }

  const storage = getStorageProvider();
  const buf = await storage.getObjectBuffer(thumbKey);

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(buf.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=300",
    },
  });
}
