import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { requirePaidFeature } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { enqueueQuotaCheckedJob } from "@/lib/jobs/runner";
import { ImageWatermarkParamsSchema } from "@/lib/media/image-processor";
import { VideoWatermarkParamsSchema } from "@/lib/media/video-processor";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const gate = await requirePaidFeature(
    auth.ctx.user.id,
    "Visible Gemini & Video Watermark Remover"
  );
  if (!gate.allowed) return gate.response;

  const { id } = await context.params;
  const body = await req.json().catch(() => null);

  const asset = await prisma.mediaAsset.findFirst({
    where: { id, workspaceId: auth.ctx.workspace.id },
  });
  if (!asset) {
    return apiError(404, "NOT_FOUND", "Media asset not found");
  }

  if (asset.mediaType === "IMAGE") {
    const parsed = ImageWatermarkParamsSchema.safeParse(body || {});
    if (!parsed.success) {
      return apiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid image watermark region."
      );
    }

    const presetLabel =
      parsed.data.preset === "gemini_br"
        ? "Gemini Watermark Removed"
        : parsed.data.preset === "custom"
          ? "Custom Watermark Removed"
          : "Corner Watermark Removed";

    const queued = await enqueueQuotaCheckedJob({
      workspaceId: auth.ctx.workspace.id,
      assetId: asset.id,
      createdById: auth.ctx.user.id,
      jobType: "IMAGE_WATERMARK",
      mediaKind: "IMAGE",
      params: {
        ...parsed.data,
        label: parsed.data.label || presetLabel,
      },
    });
    if (!queued.ok) return queued.response;
    return NextResponse.json({ job: queued.job }, { status: 202 });
  }

  if (asset.mediaType === "VIDEO") {
    const parsed = VideoWatermarkParamsSchema.safeParse(body || {});
    if (!parsed.success) {
      return apiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid video watermark region."
      );
    }

    const queued = await enqueueQuotaCheckedJob({
      workspaceId: auth.ctx.workspace.id,
      assetId: asset.id,
      createdById: auth.ctx.user.id,
      jobType: "VIDEO_WATERMARK",
      mediaKind: "VIDEO",
      params: {
        ...parsed.data,
        label: parsed.data.label || "Video Watermark & AI Wash",
      },
    });
    if (!queued.ok) return queued.response;
    return NextResponse.json({ job: queued.job }, { status: 202 });
  }

  return apiError(
    400,
    "UNSUPPORTED_MEDIA",
    "Visible watermark removal supports images and videos."
  );
}
