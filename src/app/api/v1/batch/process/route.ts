import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { quotaExceededResponse, refundDailyQuota, reserveDailyQuota } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { enqueueProcessingJob } from "@/lib/jobs/runner";
import { ImageProcessParamsSchema } from "@/lib/media/image-processor";
import { DocumentProcessParamsSchema } from "@/lib/media/document-engine";
import { VideoProcessParamsSchema } from "@/lib/media/video-processor";

const BatchSchema = z.object({
  assetIds: z.array(z.string().min(1)).min(1).max(50),
  mediaType: z.enum(["IMAGE", "VIDEO", "DOCUMENT"]),
  params: z.record(z.unknown()),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = BatchSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Select at least 1 asset to process");
  }

  const maxBatch =
    auth.ctx.user.plan === "PRO" ? 50 : auth.ctx.user.plan === "STARTER" ? 15 : 3;
  if (parsed.data.assetIds.length > maxBatch) {
    return apiError(
      402,
      "SUBSCRIPTION_REQUIRED",
      auth.ctx.user.plan === "STARTER"
        ? "Starter accounts can batch up to 15 files at once. Upgrade to Pro Unlimited (₹249 · ~$2.69/mo) for 50-file bulk batches."
        : "Free accounts can batch up to 3 files at once. Upgrade to Starter (₹89 · ~$0.96/mo) or Pro Unlimited (₹249 · ~$2.69/mo)."
    );
  }

  const validatedParams =
    parsed.data.mediaType === "IMAGE"
      ? ImageProcessParamsSchema.safeParse(parsed.data.params)
      : parsed.data.mediaType === "DOCUMENT"
        ? DocumentProcessParamsSchema.safeParse(parsed.data.params)
        : VideoProcessParamsSchema.safeParse(parsed.data.params);

  if (!validatedParams.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      validatedParams.error.issues[0]?.message || "Invalid batch preset parameters"
    );
  }

  const assets = await prisma.mediaAsset.findMany({
    where: {
      id: { in: parsed.data.assetIds },
      workspaceId: auth.ctx.workspace.id,
      mediaType: parsed.data.mediaType,
    },
  });

  if (assets.length === 0) {
    return apiError(
      404,
      "NO_MATCHING_ASSETS",
      `No matching ${parsed.data.mediaType.toLowerCase()} assets found in your workspace`
    );
  }

  const reservation = await reserveDailyQuota(
    auth.ctx.user.id,
    parsed.data.mediaType,
    assets.length
  );
  if (!reservation.allowed) {
    return quotaExceededResponse(parsed.data.mediaType, reservation.summary);
  }

  const batchId = `batch_${crypto.randomBytes(6).toString("hex")}`;
  const jobType =
    parsed.data.mediaType === "IMAGE"
      ? "IMAGE_PROCESS"
      : parsed.data.mediaType === "DOCUMENT"
        ? "DOCUMENT_PROCESS"
        : "VIDEO_PROCESS";

  const jobs = [];
  try {
    for (const asset of assets) {
      const job = await enqueueProcessingJob({
        workspaceId: auth.ctx.workspace.id,
        assetId: asset.id,
        createdById: auth.ctx.user.id,
        jobType,
        params: validatedParams.data,
        batchId,
        priority: reservation.isPro,
        quotaReservation: reservation.isPro
          ? undefined
          : { kind: parsed.data.mediaType, dateKey: reservation.dateKey },
      });
      jobs.push(job);
    }
  } catch (err) {
    const unqueued = assets.length - jobs.length;
    if (!reservation.isPro && unqueued > 0) {
      await refundDailyQuota(
        auth.ctx.user.id,
        parsed.data.mediaType,
        reservation.dateKey,
        unqueued
      );
    }
    throw err;
  }

  return NextResponse.json({ batchId, count: jobs.length, jobs }, { status: 202 });
}
