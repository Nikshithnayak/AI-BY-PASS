import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { enqueueQuotaCheckedJob } from "@/lib/jobs/runner";
import { AudioProcessParamsSchema } from "@/lib/media/audio-processor";

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const assetId = typeof body?.assetId === "string" ? body.assetId : "";
  const parsed = AudioProcessParamsSchema.safeParse(body?.params || {});
  if (!assetId || !parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Valid audio assetId and params are required");
  }

  const asset = await prisma.mediaAsset.findFirst({
    where: { id: assetId, workspaceId: auth.ctx.workspace.id },
  });
  if (!asset || asset.mediaType !== "AUDIO") {
    return apiError(404, "NOT_FOUND", "Audio asset not found");
  }

  const queued = await enqueueQuotaCheckedJob({
    workspaceId: auth.ctx.workspace.id,
    assetId: asset.id,
    createdById: auth.ctx.user.id,
    jobType: "AUDIO_PROCESS",
    mediaKind: "AUDIO",
    params: parsed.data,
  });
  if (!queued.ok) return queued.response;

  return NextResponse.json({ job: queued.job }, { status: 202 });
}
