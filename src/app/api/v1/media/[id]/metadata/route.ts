import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";

function safeParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const versionId = new URL(req.url).searchParams.get("versionId");

  const asset = await prisma.mediaAsset.findFirst({
    where: { id, workspaceId: auth.ctx.workspace.id },
    include: {
      versions: { orderBy: { versionNumber: "desc" } },
      metadataReports: { orderBy: { createdAt: "desc" } },
      provenanceRecords: { orderBy: { checkedAt: "desc" } },
    },
  });

  if (!asset) {
    return apiError(404, "NOT_FOUND", "Media asset not found");
  }

  const beforeReport =
    asset.metadataReports.find((r) => r.phase === "BEFORE" && !r.versionId) ?? null;

  const afterReport = versionId
    ? asset.metadataReports.find((r) => r.phase === "AFTER" && r.versionId === versionId) ?? null
    : asset.metadataReports.find((r) => r.phase === "AFTER") ?? null;

  const beforeProvenance =
    asset.provenanceRecords.find((p) => !p.versionId) ?? null;
  const afterProvenance = versionId
    ? asset.provenanceRecords.find((p) => p.versionId === versionId) ?? null
    : asset.provenanceRecords.find((p) => Boolean(p.versionId)) ?? null;

  return NextResponse.json({
    asset: {
      id: asset.id,
      originalName: asset.originalName,
      mediaType: asset.mediaType,
      format: asset.format,
      sizeBytes: asset.sizeBytes,
      width: asset.width,
      height: asset.height,
      durationSeconds: asset.durationSeconds,
      fps: asset.fps,
      codec: asset.codec,
      hasAudio: asset.hasAudio,
    },
    versions: asset.versions,
    before: beforeReport
      ? {
          id: beforeReport.id,
          riskLevel: beforeReport.riskLevel,
          summary: safeParse<Record<string, unknown>>(beforeReport.summaryJson, {}),
          sensitiveFields: safeParse<unknown[]>(beforeReport.sensitiveFieldsJson, []),
          aiTags: safeParse<unknown[]>(beforeReport.aiTagsJson, []),
          rawMetadata: safeParse<Record<string, unknown>>(beforeReport.rawMetadataJson, {}),
          createdAt: beforeReport.createdAt,
        }
      : null,
    after: afterReport
      ? {
          id: afterReport.id,
          versionId: afterReport.versionId,
          riskLevel: afterReport.riskLevel,
          removedFieldsCount: afterReport.removedFieldsCount,
          byteDelta: afterReport.byteDelta,
          summary: safeParse<Record<string, unknown>>(afterReport.summaryJson, {}),
          sensitiveFields: safeParse<unknown[]>(afterReport.sensitiveFieldsJson, []),
          aiTags: safeParse<unknown[]>(afterReport.aiTagsJson, []),
          rawMetadata: safeParse<Record<string, unknown>>(afterReport.rawMetadataJson, {}),
          createdAt: afterReport.createdAt,
        }
      : null,
    provenance: {
      before: beforeProvenance
        ? {
            status: beforeProvenance.status,
            manifestPresent: beforeProvenance.manifestPresent,
            generatorDetected: beforeProvenance.generatorDetected,
            assertions: safeParse<string[]>(beforeProvenance.assertionsJson, []),
            disclosures: safeParse<string[]>(beforeProvenance.disclosuresJson, []),
          }
        : null,
      after: afterProvenance
        ? {
            status: afterProvenance.status,
            manifestPresent: afterProvenance.manifestPresent,
            generatorDetected: afterProvenance.generatorDetected,
            assertions: safeParse<string[]>(afterProvenance.assertionsJson, []),
            disclosures: safeParse<string[]>(afterProvenance.disclosuresJson, []),
          }
        : null,
    },
  });
}
