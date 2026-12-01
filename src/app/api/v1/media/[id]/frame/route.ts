import crypto from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { extractVideoFrameWebp } from "@/lib/media/video-processor";
import { getStorageProvider } from "@/lib/storage";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const pctRaw = Number(req.nextUrl.searchParams.get("pct") || "10");
  const pct = Number.isFinite(pctRaw) ? Math.max(0, Math.min(95, pctRaw)) : 10;

  const asset = await prisma.mediaAsset.findFirst({
    where: { id, workspaceId: auth.ctx.workspace.id },
    select: {
      id: true,
      mediaType: true,
      format: true,
      durationSeconds: true,
      storageKey: true,
    },
  });
  if (!asset || asset.mediaType !== "VIDEO") {
    return apiError(404, "NOT_FOUND", "Video asset not found");
  }

  const storage = getStorageProvider();
  const tempDir = await fsp.mkdtemp(
    path.join(os.tmpdir(), `amb-frame-${crypto.randomBytes(4).toString("hex")}-`)
  );
  try {
    const ext = asset.format === "mov" ? ".mov" : asset.format === "webm" ? ".webm" : ".mp4";
    const inputPath = path.join(tempDir, `src${ext}`);
    await storage.materializeToFile(asset.storageKey, inputPath);
    const seekSec =
      asset.durationSeconds && asset.durationSeconds > 0.2
        ? (asset.durationSeconds * pct) / 100
        : 0;
    const frameBuf = await extractVideoFrameWebp(inputPath, seekSec);
    return new NextResponse(new Uint8Array(frameBuf), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch (err) {
    return apiError(
      500,
      "FRAME_EXTRACT_FAILED",
      err instanceof Error ? err.message : "Could not extract video frame"
    );
  } finally {
    await fsp.rm(tempDir, { recursive: true, force: true }).catch(() => { });
  }
}
