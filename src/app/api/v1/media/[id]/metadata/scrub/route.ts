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
          quality: 100,
          sharpen: isLossless ? 0 : 0.5,
          stripMetadata: true,
          preserveColorProfile: parsed.data.preserveColorProfile,
          losslessMetadataScrub: isLossless,
          consentToDropProvenance: parsed.data.consentToDropProvenance,
          label: isLossless ? "Metadata Scrub (Lossless)" : "Clean AI Output (Full Quality)",
        }
      : asset.mediaType === "AUDIO"
        ? {
            format:
              asset.format === "wav" ||
              asset.format === "m4a" ||
              asset.format === "ogg" ||
              asset.format === "flac"
                ? asset.format
                : "mp3",
            bitrateKbps: "320",
            stripMetadata: true,
            cleanAiWatermark: true,
            label: "Clean AI Audio (Tags + Watermark Removed)",
          }
        : asset.mediaType === "DOCUMENT"
          ? {
              stripMetadata: true,
              stripWatermarks: true,
              stripCommentsAndRevisions: true,
              humanizeText: !isLossless,
              label: isLossless
                ? "Document Clean (Metadata + Watermarks)"
                : "Document Clean + Text Humanize",
            }
          : {
              format: asset.format,
              codec: asset.format === "webm" ? "vp9" : "h264",
              crf: 22,
              audioMode: isLossless ? "keep" : "aac",
              stripMetadata: true,
              losslessRemux: isLossless && asset.format !== "webm",
              aiDeepClean: !isLossless,
              consentToDropProvenance: parsed.data.consentToDropProvenance,
              label: isLossless ? "Metadata Scrub (SEI + Container)" : "AI Deep Clean (Re-encode)",
            };

  const mediaKind =
    asset.mediaType === "VIDEO"
      ? "VIDEO"
      : asset.mediaType === "DOCUMENT"
        ? "DOCUMENT"
        : asset.mediaType === "AUDIO"
          ? "AUDIO"
          : "IMAGE";

  const queued = await enqueueQuotaCheckedJob({
    workspaceId: auth.ctx.workspace.id,
    assetId: asset.id,
    createdById: auth.ctx.user.id,
    jobType:
      asset.mediaType === "DOCUMENT"
        ? "DOCUMENT_PROCESS"
        : asset.mediaType === "AUDIO"
          ? "AUDIO_PROCESS"
          : "METADATA_SCRUB",
    mediaKind,
    params: jobParams,
  });
  if (!queued.ok) return queued.response;

  return NextResponse.json({ job: queued.job }, { status: 202 });
}
