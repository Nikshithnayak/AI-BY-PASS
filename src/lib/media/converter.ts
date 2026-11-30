import { spawn } from "node:child_process";
import fsp from "node:fs/promises";
import { z } from "zod";
import { env } from "@/lib/env";
import { processImageBuffer } from "./image-processor";
import { inspectVideoFile } from "./metadata";

export const MediaConvertParamsSchema = z.object({
  targetFormat: z.enum(["png", "jpeg", "webp", "mp4"]),
  durationSeconds: z.number().min(1).max(15).default(3),
  label: z.string().max(120).optional(),
});

export type MediaConvertParams = z.infer<typeof MediaConvertParamsSchema>;

function runFfmpegBuffer(args: string[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const proc = spawn(env.ffmpegPath, args, { shell: false });
    const outChunks: Buffer[] = [];
    const errChunks: Buffer[] = [];

    proc.stdout.on("data", (d: Buffer) => outChunks.push(d));
    proc.stderr.on("data", (d: Buffer) => errChunks.push(d));
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code === 0) {
        resolve(Buffer.concat(outChunks));
      } else {
        reject(
          new Error(
            `FFmpeg conversion failed (exit ${code}): ${Buffer.concat(errChunks)
              .toString("utf8")
              .slice(-400)}`
          )
        );
      }
    });
  });
}

/**
 * Converts a still image file into a clean, metadata-free H.264 MP4 clip.
 */
export async function convertImageFileToMp4(input: {
  inputPath: string;
  outputPath: string;
  durationSeconds: number;
}): Promise<{
  format: "mp4";
  mimeType: "video/mp4";
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  codec: string;
}> {
  await runFfmpegBuffer([
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-loop",
    "1",
    "-i",
    input.inputPath,
    "-t",
    String(input.durationSeconds),
    "-vf",
    "scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p",
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "20",
    "-r",
    "30",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    "-map_metadata",
    "-1",
    "-map_chapters",
    "-1",
    input.outputPath,
  ]);

  const stat = await fsp.stat(input.outputPath);
  const inspected = await inspectVideoFile(input.outputPath, "mp4", stat.size);
  const meta = inspected.rawMetadata as {
    video?: { width?: number | null; height?: number | null };
    format?: { duration?: number | null };
  };

  return {
    format: "mp4",
    mimeType: "video/mp4",
    sizeBytes: stat.size,
    width: meta.video?.width ?? null,
    height: meta.video?.height ?? null,
    durationSeconds: meta.format?.duration ?? input.durationSeconds,
    codec: "h264",
  };
}

/**
 * Extracts a clean frame from a video and encodes it to PNG, JPEG, or WebP with zero metadata.
 */
export async function convertVideoFileToImageBuffer(input: {
  inputPath: string;
  targetFormat: "png" | "jpeg" | "webp";
}): Promise<{
  buffer: Buffer;
  format: "png" | "jpeg" | "webp";
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
}> {
  let framePng: Buffer;
  try {
    framePng = await runFfmpegBuffer([
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-ss",
      "00:00:00.2",
      "-i",
      input.inputPath,
      "-frames:v",
      "1",
      "-c:v",
      "png",
      "-f",
      "image2pipe",
      "pipe:1",
    ]);
  } catch {
    framePng = Buffer.alloc(0);
  }

  if (framePng.length === 0) {
    framePng = await runFfmpegBuffer([
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      input.inputPath,
      "-frames:v",
      "1",
      "-c:v",
      "png",
      "-f",
      "image2pipe",
      "pipe:1",
    ]);
  }

  const processed = await processImageBuffer(framePng, "png", {
    format: input.targetFormat,
    quality: 92,
    fit: "cover",
    sharpen: 0,
    brightness: 1,
    saturation: 1,
    normalizeContrast: false,
    denoiseKernel: "0",
    stripMetadata: true,
    preserveColorProfile: true,
    losslessMetadataScrub: false,
    consentToDropProvenance: true,
  });

  return {
    buffer: processed.buffer,
    format: input.targetFormat,
    mimeType: processed.mimeType,
    width: processed.width,
    height: processed.height,
    sizeBytes: processed.sizeBytes,
  };
}
