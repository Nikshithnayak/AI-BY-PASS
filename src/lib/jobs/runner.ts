import crypto from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import {
  maybeRunArchiveCleanup,
  startPeriodicArchiveCleanup,
} from "@/lib/archive-cleanup";
import {
  quotaExceededResponse,
  refundDailyQuota,
  reserveDailyQuota,
  type QuotaMediaKind,
} from "@/lib/billing/quota";
import { buildStorageKey, getStorageProvider } from "@/lib/storage";
import {
  AUDIO_MIME_BY_FORMAT,
  AudioProcessParamsSchema,
  processAudioFile,
} from "@/lib/media/audio-processor";
import {
  convertImageFileToMp4,
  convertVideoFileToImageBuffer,
  MediaConvertParamsSchema,
} from "@/lib/media/converter";
import {
  generateDocumentThumbnail,
  inspectDocumentBuffer,
  processDocumentBuffer,
  DocumentProcessParamsSchema,
  type DocumentFormat,
} from "@/lib/media/document-engine";
import {
  enhanceImageBuffer,
  generateImageThumbnail,
  ImageEnhanceParamsSchema,
  ImageProcessParamsSchema,
  ImageWatermarkParamsSchema,
  processImageBuffer,
  removeImageWatermarkBuffer,
} from "@/lib/media/image-processor";
import {
  diffMetadataInspections,
  inspectAudioFile,
  inspectImageBuffer,
  inspectVideoFile,
  type MediaMetadataInspection,
} from "@/lib/media/metadata";
import {
  cancelActiveVideoProcess,
  generateVideoThumbnail,
  processVideoFile,
  VideoEnhanceParamsSchema,
  VideoProcessParamsSchema,
  VideoWatermarkParamsSchema,
} from "@/lib/media/video-processor";

const cancelledJobIds = new Set<string>();
const pendingQueue: string[] = [];
let activeCount = 0;
let recoveryRan = false;

async function recoverStaleJobsIfNeeded() {
  if (recoveryRan) return;
  recoveryRan = true;
  try {
    const stale = await prisma.processingJob.findMany({
      where: { status: { in: ["QUEUED", "RUNNING"] } },
      select: { id: true },
    });
    for (const j of stale) {
      await prisma.processingJob.update({
        where: { id: j.id },
        data: { status: "QUEUED", statusDetail: "Resuming after server restart" },
      });
      if (!pendingQueue.includes(j.id)) {
        pendingQueue.push(j.id);
      }
    }
    pumpQueue();
    startPeriodicArchiveCleanup();
    void maybeRunArchiveCleanup();
  } catch (err) {
    logger.error("job.recovery_failed", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

interface JobQuotaMeta {
  kind: QuotaMediaKind;
  dateKey: string;
}

function extractQuotaMeta(paramsJson: string): JobQuotaMeta | null {
  try {
    const parsed = JSON.parse(paramsJson || "{}") as { _quota?: JobQuotaMeta };
    if (
      parsed?._quota &&
      (parsed._quota.kind === "IMAGE" ||
        parsed._quota.kind === "VIDEO" ||
        parsed._quota.kind === "DOCUMENT" ||
        parsed._quota.kind === "AUDIO") &&
      typeof parsed._quota.dateKey === "string"
    ) {
      return parsed._quota;
    }
  } catch {
    // ignore malformed paramsJson
  }
  return null;
}

export async function enqueueProcessingJob(input: {
  workspaceId: string;
  assetId: string;
  createdById: string;
  jobType:
  | "IMAGE_PROCESS"
  | "VIDEO_PROCESS"
  | "DOCUMENT_PROCESS"
  | "METADATA_SCRUB"
  | "MEDIA_CONVERT"
  | "IMAGE_ENHANCE"
  | "AUDIO_PROCESS"
  | "VIDEO_ENHANCE"
  | "IMAGE_WATERMARK"
  | "VIDEO_WATERMARK";
  params: Record<string, unknown>;
  batchId?: string | null;
  priority?: boolean;
  quotaReservation?: JobQuotaMeta;
}) {
  await recoverStaleJobsIfNeeded();
  const payload = input.quotaReservation
    ? { ...input.params, _quota: input.quotaReservation }
    : input.params;
  const job = await prisma.processingJob.create({
    data: {
      workspaceId: input.workspaceId,
      assetId: input.assetId,
      createdById: input.createdById,
      batchId: input.batchId ?? null,
      jobType: input.jobType,
      status: "QUEUED",
      progress: 0,
      statusDetail: input.priority ? "Priority queued for Pro worker" : "Queued for worker",
      paramsJson: JSON.stringify(payload),
    },
  });

  if (input.priority) {
    pendingQueue.unshift(job.id);
  } else {
    pendingQueue.push(job.id);
  }
  pumpQueue();
  return job;
}

export async function enqueueQuotaCheckedJob(input: {
  workspaceId: string;
  assetId: string;
  createdById: string;
  jobType:
  | "IMAGE_PROCESS"
  | "VIDEO_PROCESS"
  | "DOCUMENT_PROCESS"
  | "METADATA_SCRUB"
  | "MEDIA_CONVERT"
  | "IMAGE_ENHANCE"
  | "AUDIO_PROCESS"
  | "VIDEO_ENHANCE"
  | "IMAGE_WATERMARK"
  | "VIDEO_WATERMARK";
  mediaKind: QuotaMediaKind;
  params: Record<string, unknown>;
  batchId?: string | null;
}) {
  const reservation = await reserveDailyQuota(
    input.createdById,
    input.mediaKind,
    1
  );
  if (!reservation.allowed) {
    return {
      ok: false as const,
      response: quotaExceededResponse(input.mediaKind, reservation.summary),
    };
  }

  try {
    const job = await enqueueProcessingJob({
      workspaceId: input.workspaceId,
      assetId: input.assetId,
      createdById: input.createdById,
      jobType: input.jobType,
      params: input.params,
      batchId: input.batchId,
      priority: reservation.isPro,
      quotaReservation: reservation.isPro
        ? undefined
        : { kind: input.mediaKind, dateKey: reservation.dateKey },
    });
    return { ok: true as const, job };
  } catch (err) {
    if (!reservation.isPro) {
      await refundDailyQuota(
        input.createdById,
        input.mediaKind,
        reservation.dateKey,
        1
      );
    }
    throw err;
  }
}

export async function cancelProcessingJob(jobId: string, workspaceId: string) {
  const job = await prisma.processingJob.findFirst({
    where: { id: jobId, workspaceId },
  });
  if (!job) return null;

  if (job.status === "COMPLETED" || job.status === "FAILED" || job.status === "CANCELLED") {
    return job;
  }

  cancelledJobIds.add(job.id);
  cancelActiveVideoProcess(job.id);

  const transitioned = await prisma.processingJob.updateMany({
    where: { id: job.id, status: { in: ["QUEUED", "RUNNING"] } },
    data: {
      status: "CANCELLED",
      statusDetail: "Cancelled by user",
      completedAt: new Date(),
    },
  });

  if (transitioned.count === 1) {
    const quota = extractQuotaMeta(job.paramsJson);
    if (quota) {
      await refundDailyQuota(job.createdById, quota.kind, quota.dateKey, 1);
    }
  }

  return prisma.processingJob.findUnique({ where: { id: job.id } });
}

function pumpQueue() {
  while (activeCount < env.workerConcurrency && pendingQueue.length > 0) {
    const jobId = pendingQueue.shift();
    if (!jobId) break;
    activeCount++;
    void executeJob(jobId).finally(() => {
      activeCount--;
      pumpQueue();
    });
  }
}

async function getBeforeInspection(
  _assetId: string,
  fallbackFn: () => Promise<MediaMetadataInspection>
): Promise<MediaMetadataInspection> {
  return fallbackFn();
}

async function executeJob(jobId: string) {
  const storage = getStorageProvider();
  const tempDir = await fsp.mkdtemp(
    path.join(os.tmpdir(), `acr-job-${crypto.randomBytes(4).toString("hex")}-`)
  );

  try {
    const job = await prisma.processingJob.findUnique({
      where: { id: jobId },
      include: { asset: true },
    });
    if (!job || cancelledJobIds.has(jobId) || job.status === "CANCELLED") {
      return;
    }

    await prisma.processingJob.update({
      where: { id: jobId },
      data: {
        status: "RUNNING",
        progress: 5,
        statusDetail: "Loading source media",
        startedAt: new Date(),
      },
    });

    const parsedParams = JSON.parse(job.paramsJson || "{}") as Record<string, unknown>;
    const nextVersionAgg = await prisma.mediaVersion.aggregate({
      where: { assetId: job.assetId },
      _max: { versionNumber: true },
    });
    const versionNumber = (nextVersionAgg._max.versionNumber ?? 0) + 1;

    if (job.jobType === "MEDIA_CONVERT") {
      const convertParams = MediaConvertParamsSchema.parse(parsedParams);
      const isTargetVideo = convertParams.targetFormat === "mp4";

      if (job.asset.mediaType === "IMAGE" && isTargetVideo) {
        const inputExt = job.asset.format === "jpeg" ? ".jpg" : `.${job.asset.format}`;
        const inputPath = path.join(tempDir, `convert-in${inputExt}`);
        const outputPath = path.join(tempDir, "convert-out.mp4");
        const thumbPath = path.join(tempDir, "thumb.webp");
        await storage.materializeToFile(job.asset.storageKey, inputPath);
        if (cancelledJobIds.has(jobId)) return;

        await prisma.processingJob.update({
          where: { id: jobId },
          data: { progress: 35, statusDetail: "Converting image into clean MP4" },
        });

        const converted = await convertImageFileToMp4({
          inputPath,
          outputPath,
          durationSeconds: convertParams.durationSeconds,
        });
        if (cancelledJobIds.has(jobId)) return;

        const versionKey = buildStorageKey(job.workspaceId, job.assetId, "versions", ".mp4");
        await storage.uploadFromFilePath(versionKey, outputPath, converted.mimeType);

        let thumbKey: string | null = job.asset.thumbnailKey;
        try {
          await generateVideoThumbnail(outputPath, thumbPath, converted.durationSeconds);
          thumbKey = buildStorageKey(job.workspaceId, job.assetId, "thumbnails", ".webp");
          await storage.uploadFromFilePath(thumbKey, thumbPath, "image/webp");
        } catch {
          thumbKey = job.asset.thumbnailKey;
        }

        const afterInspection = await inspectVideoFile(outputPath, "mp4", converted.sizeBytes);
        await prisma.$transaction(async (tx) => {
          const created = await tx.mediaVersion.create({
            data: {
              assetId: job.assetId,
              jobId: job.id,
              versionNumber,
              label: convertParams.label || "Converted to MP4",
              mimeType: converted.mimeType,
              format: "mp4",
              sizeBytes: converted.sizeBytes,
              width: converted.width,
              height: converted.height,
              durationSeconds: converted.durationSeconds,
              codec: converted.codec,
              storageKey: versionKey,
              thumbnailKey: thumbKey,
              metadataStripped: true,
              provenanceStatus: afterInspection.provenance.status,
              settingsJson: JSON.stringify(convertParams),
            },
          });
          await tx.processingJob.update({
            where: { id: job.id },
            data: {
              status: "COMPLETED",
              progress: 100,
              statusDetail: "Converted image to clean MP4",
              resultVersionId: created.id,
              completedAt: new Date(),
            },
          });
        });
        return;
      }

      if (job.asset.mediaType === "VIDEO" && !isTargetVideo) {
        const inputExt = job.asset.format === "mov" ? ".mov" : job.asset.format === "webm" ? ".webm" : ".mp4";
        const inputPath = path.join(tempDir, `convert-in${inputExt}`);
        await storage.materializeToFile(job.asset.storageKey, inputPath);
        if (cancelledJobIds.has(jobId)) return;

        await prisma.processingJob.update({
          where: { id: jobId },
          data: { progress: 35, statusDetail: `Extracting clean ${convertParams.targetFormat.toUpperCase()} frame` },
        });

        const imgOut = await convertVideoFileToImageBuffer({
          inputPath,
          targetFormat: convertParams.targetFormat as "png" | "jpeg" | "webp",
        });
        if (cancelledJobIds.has(jobId)) return;

        const ext = imgOut.format === "jpeg" ? ".jpg" : `.${imgOut.format}`;
        const versionKey = buildStorageKey(job.workspaceId, job.assetId, "versions", ext);
        await storage.putObject(versionKey, imgOut.buffer, imgOut.mimeType);

        const thumbBuf = await generateImageThumbnail(imgOut.buffer);
        const thumbKey = buildStorageKey(job.workspaceId, job.assetId, "thumbnails", ".webp");
        await storage.putObject(thumbKey, thumbBuf, "image/webp");

        await prisma.$transaction(async (tx) => {
          const created = await tx.mediaVersion.create({
            data: {
              assetId: job.assetId,
              jobId: job.id,
              versionNumber,
              label:
                convertParams.label ||
                `Converted to ${imgOut.format === "jpeg" ? "JPG" : imgOut.format.toUpperCase()}`,
              mimeType: imgOut.mimeType,
              format: imgOut.format,
              sizeBytes: imgOut.sizeBytes,
              width: imgOut.width,
              height: imgOut.height,
              codec: imgOut.format,
              storageKey: versionKey,
              thumbnailKey: thumbKey,
              metadataStripped: true,
              provenanceStatus: "credential_absent",
              settingsJson: JSON.stringify(convertParams),
            },
          });
          await tx.processingJob.update({
            where: { id: job.id },
            data: {
              status: "COMPLETED",
              progress: 100,
              statusDetail: `Converted video to clean ${imgOut.format.toUpperCase()}`,
              resultVersionId: created.id,
              completedAt: new Date(),
            },
          });
        });
        return;
      }

      // Same-family conversion (Image->PNG/JPG/WebP or Video->MP4) reuses normal clean pipelines below
      if (job.asset.mediaType === "IMAGE") {
        Object.assign(parsedParams, {
          format: convertParams.targetFormat,
          quality: 98,
          stripMetadata: true,
          preserveColorProfile: true,
          losslessMetadataScrub: false,
          consentToDropProvenance: true,
        });
      } else if (job.asset.mediaType === "VIDEO") {
        Object.assign(parsedParams, {
          format: "mp4",
          codec: "h264",
          audioMode: "aac",
          stripMetadata: true,
          losslessRemux: false,
          aiDeepClean: true,
          consentToDropProvenance: true,
        });
      }
    }

    if (job.asset.mediaType === "IMAGE") {
      const isEnhance = job.jobType === "IMAGE_ENHANCE";
      const isWatermark = job.jobType === "IMAGE_WATERMARK";
      const enhanceParams = isEnhance
        ? ImageEnhanceParamsSchema.parse(parsedParams)
        : null;
      const watermarkParams = isWatermark
        ? ImageWatermarkParamsSchema.parse(parsedParams)
        : null;

      let sourceKey = job.asset.storageKey;
      let sourceFormat = job.asset.format;
      const requestedVersionId = enhanceParams?.versionId ?? watermarkParams?.versionId;
      if (requestedVersionId) {
        const ver = await prisma.mediaVersion.findFirst({
          where: { id: requestedVersionId, assetId: job.assetId },
        });
        if (ver && ver.mimeType.startsWith("image/")) {
          sourceKey = ver.storageKey;
          sourceFormat = ver.format;
        }
      }

      const srcBuf = await storage.getObjectBuffer(sourceKey);
      if (cancelledJobIds.has(jobId)) return;

      const beforeInspection = await getBeforeInspection(job.assetId, () =>
        inspectImageBuffer(srcBuf, sourceFormat)
      );

      if (
        !isEnhance &&
        !isWatermark &&
        beforeInspection.provenance.manifestPresent &&
        parsedParams.stripMetadata !== false &&
        !parsedParams.consentToDropProvenance
      ) {
        throw new Error(
          "This image contains C2PA Content Credentials. Explicit user consent is required before stripping or re-encoding it."
        );
      }

      await prisma.processingJob.update({
        where: { id: jobId },
        data: {
          progress: 35,
          statusDetail: isWatermark
            ? "Removing visible corner / Gemini watermark & AI tags"
            : isEnhance
              ? enhanceParams?.mode === "upscale2x"
                ? "Upscaling 2× HD & enhancing clarity"
                : "Enhancing image clarity & micro-contrast"
              : "Processing image pixels & metadata",
        },
      });

      const imgParams = ImageProcessParamsSchema.parse({
        ...parsedParams,
        format:
          typeof parsedParams.format === "string"
            ? parsedParams.format
            : sourceFormat,
        stripMetadata: parsedParams.stripMetadata !== false,
      });
      const processed = watermarkParams
        ? await removeImageWatermarkBuffer(srcBuf, sourceFormat, watermarkParams)
        : enhanceParams
          ? await enhanceImageBuffer(srcBuf, sourceFormat, enhanceParams)
          : await processImageBuffer(srcBuf, job.asset.format, imgParams);

      if (cancelledJobIds.has(jobId)) return;

      await prisma.processingJob.update({
        where: { id: jobId },
        data: { progress: 70, statusDetail: "Inspecting output & uploading" },
      });

      const afterInspection = await inspectImageBuffer(
        processed.buffer,
        processed.format
      );
      const diff = diffMetadataInspections(beforeInspection, afterInspection);

      const ext = processed.format === "jpeg" ? ".jpg" : `.${processed.format}`;
      const versionKey = buildStorageKey(
        job.workspaceId,
        job.assetId,
        "versions",
        ext
      );
      await storage.putObject(versionKey, processed.buffer, processed.mimeType);

      const thumbBuf = await generateImageThumbnail(processed.buffer);
      const thumbKey = buildStorageKey(
        job.workspaceId,
        job.assetId,
        "thumbnails",
        ".webp"
      );
      await storage.putObject(thumbKey, thumbBuf, "image/webp");

      const version = await prisma.$transaction(async (tx) => {
        const created = await tx.mediaVersion.create({
          data: {
            assetId: job.assetId,
            jobId: job.id,
            versionNumber,
            label:
              imgParams.label ||
              (imgParams.losslessMetadataScrub
                ? `Lossless Clean (${processed.format.toUpperCase()})`
                : `${processed.format.toUpperCase()} · ${processed.width}×${processed.height}`),
            mimeType: processed.mimeType,
            format: processed.format,
            sizeBytes: processed.sizeBytes,
            width: processed.width,
            height: processed.height,
            codec: processed.format,
            storageKey: versionKey,
            thumbnailKey: thumbKey,
            metadataStripped: imgParams.stripMetadata,
            provenanceStatus: afterInspection.provenance.status,
            settingsJson: JSON.stringify(imgParams),
          },
        });

        await tx.metadataReport.create({
          data: {
            assetId: job.assetId,
            versionId: created.id,
            phase: "AFTER",
            summaryJson: JSON.stringify({
              ...afterInspection.summary,
              fields: afterInspection.fields,
              diff,
            }),
            rawMetadataJson: JSON.stringify(afterInspection.rawMetadata),
            sensitiveFieldsJson: JSON.stringify(afterInspection.sensitiveFields),
            aiTagsJson: JSON.stringify(afterInspection.aiTags),
            riskLevel: afterInspection.riskLevel,
            removedFieldsCount: diff.removedCount,
            byteDelta: diff.byteDelta,
          },
        });

        await tx.provenanceRecord.create({
          data: {
            assetId: job.assetId,
            versionId: created.id,
            status: afterInspection.provenance.status,
            manifestPresent: afterInspection.provenance.manifestPresent,
            generatorDetected: afterInspection.provenance.generatorDetected,
            assertionsJson: JSON.stringify(afterInspection.provenance.assertions),
            disclosuresJson: JSON.stringify(
              afterInspection.provenance.disclosures
            ),
          },
        });

        await tx.processingJob.update({
          where: { id: job.id },
          data: {
            status: "COMPLETED",
            progress: 100,
            statusDetail: `Completed (${diff.removedCount} metadata fields removed)`,
            resultVersionId: created.id,
            completedAt: new Date(),
          },
        });

        return created;
      });

      logger.info("job.image_completed", {
        jobId: job.id,
        versionId: version.id,
        removedFields: diff.removedCount,
      });
      return;
    }

    if (job.asset.mediaType === "DOCUMENT") {
      const format = (
        job.asset.format === "docx" || job.asset.format === "pptx"
          ? job.asset.format
          : "pdf"
      ) as DocumentFormat;
      const srcBuf = await storage.getObjectBuffer(job.asset.storageKey);
      if (cancelledJobIds.has(jobId)) return;

      const beforeInspection = await inspectDocumentBuffer(srcBuf, format);

      await prisma.processingJob.update({
        where: { id: jobId },
        data: { progress: 40, statusDetail: "Scrubbing metadata, watermarks & text" },
      });

      const docParams = DocumentProcessParamsSchema.parse(parsedParams);
      const processed = await processDocumentBuffer(srcBuf, format, docParams);
      if (cancelledJobIds.has(jobId)) return;

      await prisma.processingJob.update({
        where: { id: jobId },
        data: { progress: 75, statusDetail: "Auditing cleaned document" },
      });

      const afterInspection = await inspectDocumentBuffer(processed.buffer, format);
      const diff = diffMetadataInspections(beforeInspection, afterInspection);

      const versionKey = buildStorageKey(
        job.workspaceId,
        job.assetId,
        "versions",
        `.${format}`
      );
      await storage.putObject(versionKey, processed.buffer, processed.mimeType);

      const thumbBuf = await generateDocumentThumbnail(
        format,
        afterInspection.documentAudit.pageOrSlideCount,
        afterInspection.documentAudit.aiAudit.wordCount
      );
      const thumbKey = buildStorageKey(
        job.workspaceId,
        job.assetId,
        "thumbnails",
        ".webp"
      );
      await storage.putObject(thumbKey, thumbBuf, "image/webp");

      const version = await prisma.$transaction(async (tx) => {
        const created = await tx.mediaVersion.create({
          data: {
            assetId: job.assetId,
            jobId: job.id,
            versionNumber,
            label:
              docParams.label ||
              (docParams.humanizeText
                ? `Clean + Humanized (${format.toUpperCase()})`
                : `Clean Metadata & Watermarks (${format.toUpperCase()})`),
            mimeType: processed.mimeType,
            format,
            sizeBytes: processed.sizeBytes,
            width: afterInspection.documentAudit.pageOrSlideCount,
            height: afterInspection.documentAudit.aiAudit.wordCount,
            codec: format,
            storageKey: versionKey,
            thumbnailKey: thumbKey,
            metadataStripped: docParams.stripMetadata || docParams.stripWatermarks,
            provenanceStatus: afterInspection.provenance.status,
            settingsJson: JSON.stringify(docParams),
          },
        });

        await tx.metadataReport.create({
          data: {
            assetId: job.assetId,
            versionId: created.id,
            phase: "AFTER",
            summaryJson: JSON.stringify({
              ...afterInspection.summary,
              fields: afterInspection.fields,
              diff,
            }),
            rawMetadataJson: JSON.stringify(afterInspection.rawMetadata),
            sensitiveFieldsJson: JSON.stringify(afterInspection.sensitiveFields),
            aiTagsJson: JSON.stringify(afterInspection.aiTags),
            riskLevel: afterInspection.riskLevel,
            removedFieldsCount: diff.removedCount,
            byteDelta: diff.byteDelta,
          },
        });

        await tx.provenanceRecord.create({
          data: {
            assetId: job.assetId,
            versionId: created.id,
            status: afterInspection.provenance.status,
            manifestPresent: afterInspection.provenance.manifestPresent,
            generatorDetected: afterInspection.provenance.generatorDetected,
            assertionsJson: JSON.stringify(afterInspection.provenance.assertions),
            disclosuresJson: JSON.stringify(afterInspection.provenance.disclosures),
          },
        });

        await tx.processingJob.update({
          where: { id: job.id },
          data: {
            status: "COMPLETED",
            progress: 100,
            statusDetail: `Completed (${diff.removedCount} document signals removed)`,
            resultVersionId: created.id,
            completedAt: new Date(),
          },
        });

        return created;
      });

      logger.info("job.document_completed", {
        jobId: job.id,
        versionId: version.id,
        removedFields: diff.removedCount,
      });
      return;
    }

    if (job.asset.mediaType === "AUDIO") {
      const audioExt = `.${job.asset.format || "mp3"}`;
      const inputPath = path.join(tempDir, `audio-in${audioExt}`);
      await storage.materializeToFile(job.asset.storageKey, inputPath);
      if (cancelledJobIds.has(jobId)) return;

      const beforeInspection = await inspectAudioFile(
        inputPath,
        job.asset.format,
        job.asset.sizeBytes
      );

      await prisma.processingJob.update({
        where: { id: jobId },
        data: {
          progress: 35,
          statusDetail: "Removing audio AI watermarks & metadata tags",
        },
      });

      const audioParams = AudioProcessParamsSchema.parse(parsedParams);
      const outputPath = path.join(tempDir, `audio-out.${audioParams.format}`);
      const processed = await processAudioFile({
        inputPath,
        outputPath,
        rawParams: audioParams,
      });
      if (cancelledJobIds.has(jobId)) return;

      const afterInspection = await inspectAudioFile(
        outputPath,
        processed.format,
        processed.sizeBytes
      );
      const diff = diffMetadataInspections(beforeInspection, afterInspection);

      const versionKey = buildStorageKey(
        job.workspaceId,
        job.assetId,
        "versions",
        `.${processed.format}`
      );
      await storage.uploadFromFilePath(
        versionKey,
        outputPath,
        AUDIO_MIME_BY_FORMAT[processed.format]
      );

      const version = await prisma.$transaction(async (tx) => {
        const created = await tx.mediaVersion.create({
          data: {
            assetId: job.assetId,
            jobId: job.id,
            versionNumber,
            label:
              audioParams.label ||
              `Clean Audio (${processed.format.toUpperCase()} · ${audioParams.bitrateKbps}k)`,
            mimeType: processed.mimeType,
            format: processed.format,
            sizeBytes: processed.sizeBytes,
            durationSeconds: processed.durationSeconds,
            codec: processed.codec,
            storageKey: versionKey,
            thumbnailKey: job.asset.thumbnailKey,
            metadataStripped: audioParams.stripMetadata,
            provenanceStatus: afterInspection.provenance.status,
            settingsJson: JSON.stringify(audioParams),
          },
        });

        await tx.metadataReport.create({
          data: {
            assetId: job.assetId,
            versionId: created.id,
            phase: "AFTER",
            summaryJson: JSON.stringify({
              ...afterInspection.summary,
              fields: afterInspection.fields,
              diff,
            }),
            rawMetadataJson: JSON.stringify(afterInspection.rawMetadata),
            sensitiveFieldsJson: JSON.stringify(afterInspection.sensitiveFields),
            aiTagsJson: JSON.stringify(afterInspection.aiTags),
            riskLevel: afterInspection.riskLevel,
            removedFieldsCount: diff.removedCount,
            byteDelta: diff.byteDelta,
          },
        });

        await tx.provenanceRecord.create({
          data: {
            assetId: job.assetId,
            versionId: created.id,
            status: afterInspection.provenance.status,
            manifestPresent: afterInspection.provenance.manifestPresent,
            generatorDetected: afterInspection.provenance.generatorDetected,
            assertionsJson: JSON.stringify(afterInspection.provenance.assertions),
            disclosuresJson: JSON.stringify(afterInspection.provenance.disclosures),
          },
        });

        await tx.processingJob.update({
          where: { id: job.id },
          data: {
            status: "COMPLETED",
            progress: 100,
            statusDetail: `Completed (${diff.removedCount} audio tags removed)`,
            resultVersionId: created.id,
            completedAt: new Date(),
          },
        });

        return created;
      });

      logger.info("job.audio_completed", {
        jobId: job.id,
        versionId: version.id,
        removedFields: diff.removedCount,
      });
      return;
    }

    // VIDEO processing branch
    const isVideoEnhance = job.jobType === "VIDEO_ENHANCE";
    const isVideoWatermark = job.jobType === "VIDEO_WATERMARK";
    const videoEnhanceParams = isVideoEnhance
      ? VideoEnhanceParamsSchema.parse(parsedParams)
      : null;
    const videoWatermarkParams = isVideoWatermark
      ? VideoWatermarkParamsSchema.parse(parsedParams)
      : null;

    let videoSourceKey = job.asset.storageKey;
    let videoSourceFormat = job.asset.format;
    const videoVersionId = videoEnhanceParams?.versionId ?? videoWatermarkParams?.versionId;
    if (videoVersionId) {
      const ver = await prisma.mediaVersion.findFirst({
        where: { id: videoVersionId, assetId: job.assetId },
      });
      if (ver && ver.mimeType.startsWith("video/")) {
        videoSourceKey = ver.storageKey;
        videoSourceFormat = ver.format;
      }
    }

    const inputExt =
      videoSourceFormat === "mov" ? ".mov" : videoSourceFormat === "webm" ? ".webm" : ".mp4";
    const inputPath = path.join(tempDir, `input${inputExt}`);
    await storage.materializeToFile(videoSourceKey, inputPath);

    if (cancelledJobIds.has(jobId)) return;

    const beforeInspection = await getBeforeInspection(job.assetId, () =>
      inspectVideoFile(inputPath, videoSourceFormat, job.asset.sizeBytes)
    );

    if (
      !isVideoEnhance &&
      !isVideoWatermark &&
      beforeInspection.provenance.manifestPresent &&
      parsedParams.stripMetadata !== false &&
      !parsedParams.consentToDropProvenance
    ) {
      throw new Error(
        "This video contains C2PA Content Credentials. Explicit user consent is required before stripping or transcoding it."
      );
    }

    const vidParams = videoWatermarkParams
      ? VideoProcessParamsSchema.parse({
        format: "mp4",
        codec: "h264",
        crf: 18,
        audioMode: "aac",
        stripMetadata: true,
        losslessRemux: false,
        aiDeepClean: true,
        watermarkPreset: videoWatermarkParams.preset,
        watermarkX: videoWatermarkParams.xPct,
        watermarkY: videoWatermarkParams.yPct,
        watermarkW: videoWatermarkParams.wPct,
        watermarkH: videoWatermarkParams.hPct,
        secondaryWatermarkPreset: videoWatermarkParams.secondaryPreset,
        secondaryX: videoWatermarkParams.secondaryX,
        secondaryY: videoWatermarkParams.secondaryY,
        secondaryW: videoWatermarkParams.secondaryW,
        secondaryH: videoWatermarkParams.secondaryH,
        consentToDropProvenance: true,
        label: videoWatermarkParams.label || "Video Watermark & AI Wash",
      })
      : videoEnhanceParams
        ? VideoProcessParamsSchema.parse({
          format: "mp4",
          codec: "h264",
          crf: 18,
          audioMode: "aac",
          stripMetadata: true,
          losslessRemux: false,
          aiDeepClean: false,
          enhanceMode: videoEnhanceParams.mode,
          consentToDropProvenance: true,
          label: videoEnhanceParams.label,
        })
        : VideoProcessParamsSchema.parse(parsedParams);
    const outputPath = path.join(tempDir, `output.${vidParams.format}`);
    const thumbPath = path.join(tempDir, `thumb.webp`);

    const processed = await processVideoFile({
      jobId,
      inputPath,
      outputPath,
      sourceFormat: videoSourceFormat,
      sourceCodec: beforeInspection.codec ?? job.asset.codec,
      sourceWidth: beforeInspection.width ?? job.asset.width,
      sourceHeight: beforeInspection.height ?? job.asset.height,
      durationSeconds: beforeInspection.durationSeconds ?? job.asset.durationSeconds,
      hasAudio: Boolean(beforeInspection.hasAudio ?? job.asset.hasAudio),
      rawParams: vidParams,
      onProgress: (pct, detail) => {
        if (!cancelledJobIds.has(jobId)) {
          void prisma.processingJob
            .update({
              where: { id: jobId },
              data: { progress: pct, statusDetail: detail },
            })
            .catch(() => { });
        }
      },
    });

    if (cancelledJobIds.has(jobId)) return;

    const afterInspection = await inspectVideoFile(
      outputPath,
      processed.format,
      processed.sizeBytes
    );
    const diff = diffMetadataInspections(beforeInspection, afterInspection);

    const versionKey = buildStorageKey(
      job.workspaceId,
      job.assetId,
      "versions",
      `.${processed.format}`
    );
    await storage.uploadFromFilePath(versionKey, outputPath, processed.mimeType);

    let thumbKey: string | null = null;
    try {
      await generateVideoThumbnail(
        outputPath,
        thumbPath,
        processed.durationSeconds
      );
      thumbKey = buildStorageKey(
        job.workspaceId,
        job.assetId,
        "thumbnails",
        ".webp"
      );
      await storage.uploadFromFilePath(thumbKey, thumbPath, "image/webp");
    } catch {
      thumbKey = job.asset.thumbnailKey;
    }

    await prisma.$transaction(async (tx) => {
      const created = await tx.mediaVersion.create({
        data: {
          assetId: job.assetId,
          jobId: job.id,
          versionNumber,
          label:
            vidParams.label ||
            (vidParams.losslessRemux
              ? `Lossless Scrub (${processed.format.toUpperCase()})`
              : `${processed.format.toUpperCase()} · ${processed.width ?? "?"}×${processed.height ?? "?"}`),
          mimeType: processed.mimeType,
          format: processed.format,
          sizeBytes: processed.sizeBytes,
          width: processed.width,
          height: processed.height,
          durationSeconds: processed.durationSeconds,
          codec: processed.codec,
          storageKey: versionKey,
          thumbnailKey: thumbKey,
          metadataStripped: vidParams.stripMetadata,
          provenanceStatus: afterInspection.provenance.status,
          settingsJson: JSON.stringify(vidParams),
        },
      });

      await tx.metadataReport.create({
        data: {
          assetId: job.assetId,
          versionId: created.id,
          phase: "AFTER",
          summaryJson: JSON.stringify({
            ...afterInspection.summary,
            fields: afterInspection.fields,
            diff,
          }),
          rawMetadataJson: JSON.stringify(afterInspection.rawMetadata),
          sensitiveFieldsJson: JSON.stringify(afterInspection.sensitiveFields),
          aiTagsJson: JSON.stringify(afterInspection.aiTags),
          riskLevel: afterInspection.riskLevel,
          removedFieldsCount: diff.removedCount,
          byteDelta: diff.byteDelta,
        },
      });

      await tx.provenanceRecord.create({
        data: {
          assetId: job.assetId,
          versionId: created.id,
          status: afterInspection.provenance.status,
          manifestPresent: afterInspection.provenance.manifestPresent,
          generatorDetected: afterInspection.provenance.generatorDetected,
          assertionsJson: JSON.stringify(afterInspection.provenance.assertions),
          disclosuresJson: JSON.stringify(afterInspection.provenance.disclosures),
        },
      });

      await tx.processingJob.update({
        where: { id: job.id },
        data: {
          status: "COMPLETED",
          progress: 100,
          statusDetail: `Completed (${diff.removedCount} metadata fields removed)`,
          resultVersionId: created.id,
          completedAt: new Date(),
        },
      });
    });

    logger.info("job.video_completed", {
      jobId: job.id,
      removedFields: diff.removedCount,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === "JOB_CANCELLED" || cancelledJobIds.has(jobId)) {
      await prisma.processingJob
        .update({
          where: { id: jobId },
          data: {
            status: "CANCELLED",
            statusDetail: "Cancelled by user",
            completedAt: new Date(),
          },
        })
        .catch(() => { });
    } else {
      logger.error("job.failed", { jobId, error: msg });
      const failedJob = await prisma.processingJob
        .findUnique({ where: { id: jobId }, select: { createdById: true, paramsJson: true, status: true } })
        .catch(() => null);
      await prisma.processingJob
        .updateMany({
          where: { id: jobId, status: { in: ["QUEUED", "RUNNING"] } },
          data: {
            status: "FAILED",
            errorMessage: msg.slice(0, 1000),
            statusDetail: "Processing failed",
            completedAt: new Date(),
          },
        })
        .catch(() => { });
      if (failedJob && (failedJob.status === "QUEUED" || failedJob.status === "RUNNING")) {
        const quota = extractQuotaMeta(failedJob.paramsJson);
        if (quota) {
          await refundDailyQuota(failedJob.createdById, quota.kind, quota.dateKey, 1);
        }
      }
    }
  } finally {
    cancelledJobIds.delete(jobId);
    await fsp.rm(tempDir, { recursive: true, force: true }).catch(() => { });
  }
}
