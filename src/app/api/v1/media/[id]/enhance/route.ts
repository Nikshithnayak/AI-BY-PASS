import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { requirePaidFeature } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { enqueueQuotaCheckedJob } from "@/lib/jobs/runner";
import { ImageEnhanceParamsSchema } from "@/lib/media/image-processor";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const gate = await requirePaidFeature(auth.ctx.user.id, "HD Image Enhancer");
  if (!gate.allowed) return gate.response;

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = ImageEnhanceParamsSchema.safeParse(body || {});
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message || "Invalid image enhancement options"
    );
  }

  const asset = await prisma.mediaAsset.findFirst({
    where: { id, workspaceId: auth.ctx.workspace.id },
  });
  if (!asset) {
    return apiError(404, "NOT_FOUND", "Media asset not found");
  }
  if (asset.mediaType !== "IMAGE") {
    return apiError(
      400,
      "UNSUPPORTED_MEDIA_TYPE",
      "HD Image Enhancer supports PNG, JPEG, WebP, and AVIF images."
    );
  }

  const label =
    parsed.data.mode === "upscale2x"
      ? parsed.data.engine === "neural"
        ? "2× AI Super-Res Upscaled"
        : "2× HD Upscaled"
      : parsed.data.engine === "neural"
        ? "AI Clarity Enhanced"
        : "HD Enhanced";

  const queued = await enqueueQuotaCheckedJob({
    workspaceId: auth.ctx.workspace.id,
    assetId: asset.id,
    createdById: auth.ctx.user.id,
    jobType: "IMAGE_ENHANCE",
    mediaKind: "IMAGE",
    params: {
      ...parsed.data,
      label,
    },
  });
  if (!queued.ok) return queued.response;

  return NextResponse.json({ job: queued.job }, { status: 202 });
}
