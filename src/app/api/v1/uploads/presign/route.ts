import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requireApiAuth } from "@/lib/auth/api-guard";
import { maybeRunArchiveCleanup } from "@/lib/archive-cleanup";
import { env } from "@/lib/env";
import { ALLOWED_UPLOAD_MIMES, DOCX_MIME, PPTX_MIME, sanitizeFilename } from "@/lib/media/validation";
import { buildStorageKey, getStorageProvider, sanitizeExtension } from "@/lib/storage";
import { LocalStorageProvider } from "@/lib/storage/local";
import { getWorkspaceStorageUsedBytes } from "@/lib/workspace-usage";

const PresignSchema = z.object({
  filename: z.string().min(1).max(180),
  contentType: z.string().min(3).max(120),
  sizeBytes: z.number().int().positive(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = PresignSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid upload metadata", parsed.error.flatten());
  }

  const normalizedMime = parsed.data.contentType.toLowerCase().split(";")[0].trim();
  if (!ALLOWED_UPLOAD_MIMES.has(normalizedMime)) {
    return apiError(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      `Unsupported MIME type: ${normalizedMime}. Supported: JPEG, PNG, WebP, MP4, MOV, WebM, MP3, WAV, M4A, OGG, FLAC, PDF, DOCX, PPTX.`
    );
  }

  const isPro = auth.ctx.user.isPro;
  const isVideo = normalizedMime.startsWith("video/");
  const isAudio = normalizedMime.startsWith("audio/");
  const isDoc =
    normalizedMime === "application/pdf" ||
    normalizedMime === DOCX_MIME ||
    normalizedMime === PPTX_MIME;
  const maxAllowed = isPro
    ? isVideo
      ? env.maxVideoUploadBytes
      : env.proMaxFileUploadBytes
    : env.freeMaxUploadBytes;
  if (parsed.data.sizeBytes > maxAllowed) {
    const kindLabel = isVideo
      ? "videos"
      : isAudio
        ? "audio files"
        : isDoc
          ? "documents"
          : "images";
    return apiError(
      413,
      "FILE_TOO_LARGE",
      `File exceeds ${Math.round(maxAllowed / (1024 * 1024))} MB limit for ${kindLabel}${isPro ? "" : ". Upgrade to Starter (₹89 · ~$0.96/mo) or Pro Unlimited (₹249 · ~$2.69/mo) for larger uploads."}`
    );
  }

  await maybeRunArchiveCleanup();

  const usedBytes = await getWorkspaceStorageUsedBytes(auth.ctx.workspace.id);
  if (usedBytes + parsed.data.sizeBytes > auth.ctx.workspace.storageQuotaBytes) {
    const quotaMb = Math.round(auth.ctx.workspace.storageQuotaBytes / (1024 * 1024));
    return apiError(
      507,
      "QUOTA_EXCEEDED",
      auth.ctx.user.plan === "PRO"
        ? `Pro workspace storage quota (${quotaMb} MB max) exceeded. Delete unused media before uploading.`
        : `Workspace storage quota (${quotaMb} MB max) exceeded. Delete older media or upgrade to Starter (150 MB · ₹89) or Pro Unlimited (250 MB · ₹249).`
    );
  }

  const assetDraftId = crypto.randomUUID().replace(/-/g, "");
  const safeName = sanitizeFilename(parsed.data.filename);
  const fallbackExt = normalizedMime.includes("png")
    ? ".png"
    : normalizedMime.includes("webp")
      ? ".webp"
      : normalizedMime.includes("quicktime")
        ? ".mov"
        : normalizedMime.includes("webm")
          ? ".webm"
          : normalizedMime === "application/pdf"
            ? ".pdf"
            : normalizedMime === DOCX_MIME
              ? ".docx"
              : normalizedMime === PPTX_MIME
                ? ".pptx"
                : normalizedMime.includes("wav")
                  ? ".wav"
                  : normalizedMime.includes("ogg")
                    ? ".ogg"
                    : normalizedMime.includes("flac")
                      ? ".flac"
                      : normalizedMime === "audio/mp4" || normalizedMime.includes("m4a")
                        ? ".m4a"
                        : isAudio
                          ? ".mp3"
                          : isVideo
                            ? ".mp4"
                            : ".jpg";
  const ext = sanitizeExtension(safeName, fallbackExt);
  const storageKey = buildStorageKey(
    auth.ctx.workspace.id,
    assetDraftId,
    "originals",
    ext
  );

  const storage = getStorageProvider();
  const uploadTarget =
    storage.driver === "s3" && env.s3UseDirectProxy
      ? await new LocalStorageProvider().createSignedUploadUrl(
          storageKey,
          normalizedMime,
          maxAllowed,
          900
        )
      : await storage.createSignedUploadUrl(
          storageKey,
          normalizedMime,
          maxAllowed,
          900
        );

  return NextResponse.json({
    storageKey,
    originalName: safeName,
    upload: uploadTarget,
  });
}
