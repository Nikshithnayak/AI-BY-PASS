import crypto from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import {
  generateDocumentThumbnail,
  inspectDocumentBuffer,
  type DocumentFormat,
} from "@/lib/media/document-engine";
import { generateImageThumbnail } from "@/lib/media/image-processor";
import {
  inspectAudioFile,
  inspectImageBuffer,
  inspectVideoFile,
  type MediaMetadataInspection,
} from "@/lib/media/metadata";
import {
  detectMediaSignature,
  detectOoxmlArchiveSignature,
  sanitizeFilename,
} from "@/lib/media/validation";
import { generateVideoThumbnail } from "@/lib/media/video-processor";
import { buildStorageKey, getStorageProvider } from "@/lib/storage";

const CompleteSchema = z.object({
  storageKey: z.string().min(5).max(300),
  originalName: z.string().min(1).max(180),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = CompleteSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Missing storageKey or originalName");
  }

  const expectedPrefix = `workspaces/${auth.ctx.workspace.id}/originals/`;
  if (!parsed.data.storageKey.startsWith(expectedPrefix)) {
    return apiError(403, "FORBIDDEN", "Storage key does not belong to your workspace");
  }

  const storage = getStorageProvider();
  const head = await storage.headObject(parsed.data.storageKey);
  if (!head.exists || head.sizeBytes <= 0) {
    return apiError(404, "UPLOAD_MISSING", "Uploaded file was not found in storage");
  }

  const tempDir = await fsp.mkdtemp(
    path.join(os.tmpdir(), `amb-up-${crypto.randomBytes(4).toString("hex")}-`)
  );

  try {
    const tempInput = path.join(tempDir, "upload.bin");
    await storage.materializeToFile(parsed.data.storageKey, tempInput);

    const fh = await fsp.open(tempInput, "r");
    let headerBuf: Buffer;
    try {
      headerBuf = Buffer.alloc(Math.min(head.sizeBytes, 512));
      await fh.read(headerBuf, 0, headerBuf.length, 0);
    } finally {
      await fh.close();
    }

    let sig = detectMediaSignature(headerBuf, parsed.data.originalName);
    if (!sig) {
      await storage.deleteObject(parsed.data.storageKey);
      return apiError(
        400,
        "INVALID_MEDIA_SIGNATURE",
        "File signature does not match a valid JPEG, PNG, WebP, MP4, MOV, WebM, MP3, WAV, M4A, OGG, FLAC, PDF, DOCX, or PPTX file."
      );
    }

    const fileBufForHash = await fsp.readFile(tempInput);

    if (sig.format === "docx" || sig.format === "pptx") {
      const verifiedOoxml = await detectOoxmlArchiveSignature(fileBufForHash);
      if (!verifiedOoxml) {
        await storage.deleteObject(parsed.data.storageKey);
        return apiError(
          400,
          "INVALID_MEDIA_SIGNATURE",
          "Archive does not contain valid Word (DOCX) or PowerPoint (PPTX) XML structure."
        );
      }
      sig = verifiedOoxml;
    }

    const maxAllowed = auth.ctx.user.isPro
      ? sig.mediaType === "VIDEO"
        ? env.maxVideoUploadBytes
        : env.proMaxFileUploadBytes
      : env.freeMaxUploadBytes;
    if (head.sizeBytes > maxAllowed) {
      await storage.deleteObject(parsed.data.storageKey);
      return apiError(413, "FILE_TOO_LARGE", "Uploaded media exceeds size limit");
    }

    const sha256 = crypto.createHash("sha256").update(fileBufForHash).digest("hex");

    const existingDup = await prisma.mediaAsset.findFirst({
      where: { workspaceId: auth.ctx.workspace.id, sha256 },
      select: { id: true, originalName: true },
    });

    let inspection: MediaMetadataInspection;
    let width: number | null = null;
    let height: number | null = null;
    let thumbnailKey: string | null = null;
    const draftAssetId = crypto.randomUUID().replace(/-/g, "");

    if (sig.mediaType === "IMAGE") {
      const sharpMeta = await sharp(fileBufForHash, { failOn: "error" }).metadata();
      width = sharpMeta.width ?? null;
      height = sharpMeta.height ?? null;

      inspection = await inspectImageBuffer(fileBufForHash, sig.format);
      inspection.width = width;
      inspection.height = height;

      const thumbBuf = await generateImageThumbnail(fileBufForHash);
      thumbnailKey = buildStorageKey(
        auth.ctx.workspace.id,
        draftAssetId,
        "thumbnails",
        ".webp"
      );
      await storage.putObject(thumbnailKey, thumbBuf, "image/webp");
    } else if (sig.mediaType === "DOCUMENT") {
      const docInspection = await inspectDocumentBuffer(
        fileBufForHash,
        sig.format as DocumentFormat
      );
      inspection = docInspection;
      width = docInspection.documentAudit.pageOrSlideCount;
      height = docInspection.documentAudit.aiAudit.wordCount;

      const thumbBuf = await generateDocumentThumbnail(
        sig.format as DocumentFormat,
        docInspection.documentAudit.pageOrSlideCount,
        docInspection.documentAudit.aiAudit.wordCount
      );
      thumbnailKey = buildStorageKey(
        auth.ctx.workspace.id,
        draftAssetId,
        "thumbnails",
        ".webp"
      );
      await storage.putObject(thumbnailKey, thumbBuf, "image/webp");
    } else if (sig.mediaType === "AUDIO") {
      inspection = await inspectAudioFile(tempInput, sig.format, head.sizeBytes);
      const badgeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320">
        <rect width="480" height="320" fill="#0F172A"/>
        <rect x="24" y="24" width="432" height="272" rx="16" fill="#1E293B"/>
        <text x="240" y="138" text-anchor="middle" fill="#93C5FD" font-family="sans-serif" font-size="22" font-weight="bold">AUDIO · ${sig.format.toUpperCase()}</text>
        <text x="240" y="176" text-anchor="middle" fill="#E2E8F0" font-family="sans-serif" font-size="16">${inspection.durationSeconds ? `${inspection.durationSeconds.toFixed(1)}s` : "Track Ready"}</text>
      </svg>`;
      const thumbBuf = await sharp(Buffer.from(badgeSvg)).webp({ quality: 82 }).toBuffer();
      thumbnailKey = buildStorageKey(
        auth.ctx.workspace.id,
        draftAssetId,
        "thumbnails",
        ".webp"
      );
      await storage.putObject(thumbnailKey, thumbBuf, "image/webp");
    } else {
      inspection = await inspectVideoFile(tempInput, sig.format, head.sizeBytes);
      width = inspection.width;
      height = inspection.height;

      const thumbPath = path.join(tempDir, "thumb.webp");
      try {
        await generateVideoThumbnail(
          tempInput,
          thumbPath,
          inspection.durationSeconds
        );
        thumbnailKey = buildStorageKey(
          auth.ctx.workspace.id,
          draftAssetId,
          "thumbnails",
          ".webp"
        );
        await storage.uploadFromFilePath(thumbnailKey, thumbPath, "image/webp");
      } catch {
        thumbnailKey = null;
      }
    }

    const safeName = sanitizeFilename(parsed.data.originalName);

    const createdAsset = await prisma.$transaction(async (tx) => {
      const asset = await tx.mediaAsset.create({
        data: {
          workspaceId: auth.ctx.workspace.id,
          uploadedById: auth.ctx.user.id,
          originalName: safeName,
          mediaType: sig.mediaType,
          mimeType: sig.mimeType,
          format: sig.format,
          sizeBytes: head.sizeBytes,
          sha256,
          width,
          height,
          durationSeconds: inspection.durationSeconds,
          fps: inspection.fps,
          codec: inspection.codec,
          hasAudio: inspection.hasAudio,
          storageKey: parsed.data.storageKey,
          thumbnailKey,
          status: "READY",
        },
      });

      await tx.metadataReport.create({
        data: {
          assetId: asset.id,
          phase: "BEFORE",
          summaryJson: JSON.stringify({
            ...inspection.summary,
            fields: inspection.fields,
          }),
          rawMetadataJson: JSON.stringify(inspection.rawMetadata),
          sensitiveFieldsJson: JSON.stringify(inspection.sensitiveFields),
          aiTagsJson: JSON.stringify(inspection.aiTags),
          riskLevel: inspection.riskLevel,
          removedFieldsCount: 0,
          byteDelta: 0,
        },
      });

      await tx.provenanceRecord.create({
        data: {
          assetId: asset.id,
          status: inspection.provenance.status,
          manifestPresent: inspection.provenance.manifestPresent,
          generatorDetected: inspection.provenance.generatorDetected,
          assertionsJson: JSON.stringify(inspection.provenance.assertions),
          disclosuresJson: JSON.stringify(inspection.provenance.disclosures),
        },
      });

      await tx.auditLog.create({
        data: {
          workspaceId: auth.ctx.workspace.id,
          userId: auth.ctx.user.id,
          action: "MEDIA_UPLOADED",
          targetType: "MediaAsset",
          targetId: asset.id,
          detailJson: JSON.stringify({
            originalName: safeName,
            mediaType: sig.mediaType,
            sizeBytes: head.sizeBytes,
          }),
        },
      });

      return asset;
    });

    return NextResponse.json(
      {
        asset: createdAsset,
        duplicateOf: existingDup,
        inspectionSummary: inspection.summary,
        provenance: inspection.provenance,
      },
      { status: 201 }
    );
  } catch (err) {
    await storage.deleteObject(parsed.data.storageKey).catch(() => {});
    return apiError(
      400,
      "MEDIA_ANALYSIS_FAILED",
      err instanceof Error ? err.message : "Failed to decode uploaded media"
    );
  } finally {
    await fsp.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}
