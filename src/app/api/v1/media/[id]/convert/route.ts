import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { enqueueQuotaCheckedJob } from "@/lib/jobs/runner";
import { MediaConvertParamsSchema } from "@/lib/media/converter";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = MediaConvertParamsSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message || "Select PNG, JPEG, WebP, or MP4."
    );
  }

  const asset = await prisma.mediaAsset.findFirst({
    where: { id, workspaceId: auth.ctx.workspace.id },
  });
  if (!asset) {
    return apiError(404, "NOT_FOUND", "Media asset not found");
  }

  if (asset.mediaType !== "IMAGE" && asset.mediaType !== "VIDEO") {
    return apiError(
      400,
      "UNSUPPORTED_CONVERSION",
      "Documents export cleanly as PDF, DOCX, or PPTX. Upload an image or video to convert to IMG or MP4."
    );
  }

  const targetUpper = parsed.data.targetFormat === "jpeg" ? "JPG" : parsed.data.targetFormat.toUpperCase();
  const queued = await enqueueQuotaCheckedJob({
    workspaceId: auth.ctx.workspace.id,
    assetId: asset.id,
    createdById: auth.ctx.user.id,
    jobType: "MEDIA_CONVERT",
    mediaKind: parsed.data.targetFormat === "mp4" || asset.mediaType === "VIDEO" ? "VIDEO" : "IMAGE",
    params: {
      ...parsed.data,
      label: parsed.data.label || `Converted to ${targetUpper}`,
    },
  });

  if (!queued.ok) return queued.response;
  return NextResponse.json({ job: queued.job }, { status: 202 });
}
