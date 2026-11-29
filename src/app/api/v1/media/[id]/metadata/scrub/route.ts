import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { enqueueQuotaCheckedJob } from "@/lib/jobs/runner";

const ScrubSchema = z.object({
  mode: z.enum(["lossless", "reencode"]).default("lossless"),
  preserveColorProfile: z.boolean().default(true),
  consentPersonalMetadataRemoval: z.literal(true, {
    errorMap: () => ({
      message: "Explicit consent is required before stripping metadata.",
    }),
  }),
  consentToDropProvenance: z.boolean().default(false),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = ScrubSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message || "Invalid scrub parameters"
    );
  }

  const asset = await prisma.mediaAsset.findFirst({
    where: { id, workspaceId: auth.ctx.workspace.id },
    include: {
      provenanceRecords: {
        where: { versionId: null },
        orderBy: { checkedAt: "desc" },
        take: 1,
      },
    },
  });

  if (!asset) {
    return apiError(404, "NOT_FOUND", "Media asset not found");
  }

  const latestProv = asset.provenanceRecords[0];
  if (latestProv?.manifestPresent && !parsed.data.consentToDropProvenance) {
    return apiError(
      409,
      "PROVENANCE_CONSENT_REQUIRED",
      "This file contains C2PA Content Credentials. Confirm that you understand stripping metadata removes embedded credentials."
    );
  }

  const isLossless = parsed.data.mode === "lossless";
  const jobParams =
    asset.mediaType === "IMAGE"
      ? {
          format: asset.format,
          quality: 96,
          stripMetadata: true,
          preserveColorProfile: parsed.data.preserveColorProfile,
          losslessMetadataScrub: isLossless,
          consentToDropProvenance: parsed.data.consentToDropProvenance,
          label: isLossless ? "Metadata Scrub (Lossless)" : "Metadata Scrub (Clean Re-encode)",
        }
      : {
          format: asset.format,
          codec: asset.format === "webm" ? "vp9" : "h264",
          crf: 20,
          audioMode: "keep",
          stripMetadata: true,
          losslessRemux: isLossless && asset.format !== "webm",
          consentToDropProvenance: parsed.data.consentToDropProvenance,
          label: isLossless ? "Metadata Scrub (Container Remux)" : "Metadata Scrub (Clean Encode)",
        };

  const queued = await enqueueQuotaCheckedJob({
    workspaceId: auth.ctx.workspace.id,
    assetId: asset.id,
    createdById: auth.ctx.user.id,
    jobType: "METADATA_SCRUB",
    mediaKind: asset.mediaType === "VIDEO" ? "VIDEO" : "IMAGE",
    params: jobParams,
  });
  if (!queued.ok) return queued.response;

  return NextResponse.json({ job: queued.job }, { status: 202 });
}
