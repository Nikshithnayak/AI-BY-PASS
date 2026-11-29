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
    include: {
      versions: versionId ? { where: { id: versionId } } : false,
    },
  });

  if (!asset) {
    return apiError(404, "NOT_FOUND", "Media asset not found");
  }

  let storageKey = asset.storageKey;
  let mimeType = asset.mimeType;

  if (versionId) {
    const version = await prisma.mediaVersion.findFirst({
      where: { id: versionId, assetId: asset.id },
    });
    if (!version) {
      return apiError(404, "VERSION_NOT_FOUND", "Media version not found");
    }
    storageKey = version.storageKey;
    mimeType = version.mimeType;
  }

  const storage = getStorageProvider();
  const buf = await storage.getObjectBuffer(storageKey);
  const total = buf.length;
  const rangeHeader = req.headers.get("range");

  if (rangeHeader) {
    const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
      if (start < total && start <= end) {
        const chunk = buf.subarray(start, end + 1);
        return new NextResponse(new Uint8Array(chunk), {
          status: 206,
          headers: {
            "Content-Type": mimeType,
            "Content-Range": `bytes ${start}-${end}/${total}`,
            "Accept-Ranges": "bytes",
            "Content-Length": String(chunk.length),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
          },
        });
      }
    }
  }

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(total),
      "Accept-Ranges": "bytes",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
