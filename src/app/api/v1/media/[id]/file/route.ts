import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { getStorageProvider } from "@/lib/storage";

function nodeReadableToWeb(stream: Readable): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      stream.on("data", (chunk: Buffer | string) => {
        const bytes = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
        controller.enqueue(new Uint8Array(bytes));
      });
      stream.on("end", () => controller.close());
      stream.on("error", (err) => controller.error(err));
    },
    cancel() {
      stream.destroy();
    },
  });
}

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
  const head = await storage.headObject(storageKey);
  if (!head.exists) {
    return apiError(404, "NOT_FOUND", "Stored media file not found");
  }

  const total = head.sizeBytes;
  const rangeHeader = req.headers.get("range");

  if (rangeHeader && total > 0) {
    const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
      if (start < total && start <= end) {
        const rangeStream = await storage.getObjectRangeStream(
          storageKey,
          start,
          end
        );
        return new NextResponse(nodeReadableToWeb(rangeStream), {
          status: 206,
          headers: {
            "Content-Type": mimeType,
            "Content-Range": `bytes ${start}-${end}/${total}`,
            "Accept-Ranges": "bytes",
            "Content-Length": String(end - start + 1),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
          },
        });
      }
    }
  }

  const fullStream = await storage.getObjectStream(storageKey);
  return new NextResponse(nodeReadableToWeb(fullStream), {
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
