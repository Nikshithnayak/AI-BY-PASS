import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { enqueueQuotaCheckedJob } from "@/lib/jobs/runner";
import { VideoProcessParamsSchema } from "@/lib/media/video-processor";

const RequestSchema = z.object({
  assetId: z.string().min(1),
  params: VideoProcessParamsSchema,
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message || "Invalid video processing options",
      parsed.error.flatten()
    );
  }

  const asset = await prisma.mediaAsset.findFirst({
    where: {
      id: parsed.data.assetId,
      workspaceId: auth.ctx.workspace.id,
      mediaType: "VIDEO",
    },
    include: {
      provenanceRecords: {
        where: { versionId: null },
        orderBy: { checkedAt: "desc" },
        take: 1,
      },
    },
  });

  if (!asset) {
    return apiError(404, "NOT_FOUND", "Video asset not found in your workspace");
  }

  const prov = asset.provenanceRecords[0];
  if (
    prov?.manifestPresent &&
    parsed.data.params.stripMetadata &&
    !parsed.data.params.consentToDropProvenance
  ) {
    return apiError(
      409,
      "PROVENANCE_CONSENT_REQUIRED",
      "This video carries C2PA Content Credentials. Acknowledge credential removal before transcoding or stripping."
    );
  }

  const queued = await enqueueQuotaCheckedJob({
    workspaceId: auth.ctx.workspace.id,
    assetId: asset.id,
    createdById: auth.ctx.user.id,
    jobType: "VIDEO_PROCESS",
    mediaKind: "VIDEO",
    params: parsed.data.params,
  });
  if (!queued.ok) return queued.response;

  return NextResponse.json({ job: queued.job }, { status: 202 });
}
