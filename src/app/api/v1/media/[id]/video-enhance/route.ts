import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { requirePaidFeature } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { enqueueQuotaCheckedJob } from "@/lib/jobs/runner";
import { VideoEnhanceParamsSchema } from "@/lib/media/video-processor";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const gate = await requirePaidFeature(
    auth.ctx.user.id,
    "HD & 4K 60fps Video Enhancer"
  );
  if (!gate.allowed) return gate.response;

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = VideoEnhanceParamsSchema.safeParse(body || {});
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Select HD or 4K 60fps video enhancement.");
  }

  const asset = await prisma.mediaAsset.findFirst({
    where: { id, workspaceId: auth.ctx.workspace.id },
  });
  if (!asset || asset.mediaType !== "VIDEO") {
    return apiError(404, "NOT_FOUND", "Video asset not found");
  }

  const label =
    parsed.data.mode === "4k60" ? "4K 60fps AI Boost" : "HD Video Boost";

  const queued = await enqueueQuotaCheckedJob({
    workspaceId: auth.ctx.workspace.id,
    assetId: asset.id,
    createdById: auth.ctx.user.id,
    jobType: "VIDEO_ENHANCE",
    mediaKind: "VIDEO",
    params: {
      ...parsed.data,
      label,
    },
  });
  if (!queued.ok) return queued.response;

  return NextResponse.json({ job: queued.job }, { status: 202 });
}
