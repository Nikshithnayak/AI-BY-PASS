import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { enqueueQuotaCheckedJob } from "@/lib/jobs/runner";
import { ImageProcessParamsSchema } from "@/lib/media/image-processor";

const RequestSchema = z.object({
  assetId: z.string().min(1),
  params: ImageProcessParamsSchema,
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
      parsed.error.issues[0]?.message || "Invalid image processing options",
      parsed.error.flatten()
    );
  }

  const asset = await prisma.mediaAsset.findFirst({
    where: {
      id: parsed.data.assetId,
      workspaceId: auth.ctx.workspace.id,
      mediaType: "IMAGE",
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
    return apiError(404, "NOT_FOUND", "Image asset not found in your workspace");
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
      "This image carries C2PA Content Credentials. Acknowledge credential removal before stripping or re-encoding."
    );
  }

  const queued = await enqueueQuotaCheckedJob({
    workspaceId: auth.ctx.workspace.id,
    assetId: asset.id,
    createdById: auth.ctx.user.id,
    jobType: "IMAGE_PROCESS",
    mediaKind: "IMAGE",
    params: parsed.data.params,
  });
  if (!queued.ok) return queued.response;

  return NextResponse.json({ job: queued.job }, { status: 202 });
}
