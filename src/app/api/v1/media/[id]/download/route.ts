import path from "node:path";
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

  let storageKey = asset.storageKey;
  let mimeType = asset.mimeType;
  const baseName = path.parse(asset.originalName).name;
  let downloadName = asset.originalName;

  if (versionId) {
    const version = await prisma.mediaVersion.findFirst({
      where: { id: versionId, assetId: asset.id },
    });
    if (!version) {
      return apiError(404, "VERSION_NOT_FOUND", "Version not found");
    }
    storageKey = version.storageKey;
    mimeType = version.mimeType;
    const ext = version.format === "jpeg" ? "jpg" : version.format;
    downloadName = `${baseName}-v${version.versionNumber}.${ext}`;
  }

  const storage = getStorageProvider();
  if (storage.driver === "s3") {
    const signedUrl = await storage.createSignedDownloadUrl(
      storageKey,
      downloadName,
      300
    );
    return NextResponse.redirect(signedUrl);
  }

  const buf = await storage.getObjectBuffer(storageKey);
  const safeHeaderName = downloadName.replace(/["\r\n]/g, "_");
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Disposition": `attachment; filename="${safeHeaderName}"`,
      "Content-Length": String(buf.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
