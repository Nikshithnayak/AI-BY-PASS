import { spawn, type ChildProcess } from "node:child_process";
import fsp from "node:fs/promises";
import { z } from "zod";
import { env } from "@/lib/env";
import { inspectVideoFile } from "./metadata";
import {
  resolveWatermarkPixelRect,
  WatermarkPresetSchema,
} from "./watermark-region";

export const VideoProcessParamsSchema = z.object({
  format: z.enum(["mp4", "mov", "webm"]).default("mp4"),
  codec: z.enum(["h264", "h265", "vp9"]).default("h264"),
  crf: z.number().int().min(14).max(38).default(22),
  width: z.number().int().min(128).max(3840).optional(),
  height: z.number().int().min(128).max(3840).optional(),
  aspectMode: z.enum(["original", "pad", "crop"]).default("pad"),
  audioMode: z.enum(["keep", "aac", "opus", "strip"]).default("aac"),
  stripMetadata: z.boolean().default(true),
  losslessRemux: z.boolean().default(false),
  aiDeepClean: z.boolean().default(false),
  enhanceMode: z.enum(["none", "hd", "4k60"]).default("none"),
  watermarkPreset: WatermarkPresetSchema.default("none"),
  watermarkX: z.number().min(0).max(96).optional(),
  watermarkY: z.number().min(0).max(96).optional(),
  watermarkW: z.number().min(2).max(60).optional(),
  watermarkH: z.number().min(2).max(60).optional(),
  secondaryWatermarkPreset: WatermarkPresetSchema.default("none"),
  secondaryX: z.number().min(0).max(96).optional(),
  secondaryY: z.number().min(0).max(96).optional(),
  secondaryW: z.number().min(2).max(60).optional(),
  secondaryH: z.number().min(2).max(60).optional(),
  customSoftware: z.string().max(120).optional(),
  consentToDropProvenance: z.boolean().default(false),
  label: z.string().max(120).optional(),
});

export const VideoEnhanceParamsSchema = z.object({
  mode: z.enum(["hd", "4k60"]).default("hd"),
  versionId: z.string().optional(),
  label: z.string().max(120).optional(),
});

export const VideoWatermarkParamsSchema = z.object({
  preset: WatermarkPresetSchema.refine((p) => p !== "none", {
    message: "Select a watermark corner or custom region",
  }).default("br"),
  xPct: z.number().min(0).max(96).optional(),
  yPct: z.number().min(0).max(96).optional(),
  wPct: z.number().min(2).max(60).optional(),
  hPct: z.number().min(2).max(60).optional(),
  secondaryPreset: WatermarkPresetSchema.default("none"),
  secondaryX: z.number().min(0).max(96).optional(),
  secondaryY: z.number().min(0).max(96).optional(),
  secondaryW: z.number().min(2).max(60).optional(),
  secondaryH: z.number().min(2).max(60).optional(),
  versionId: z.string().optional(),
  label: z.string().max(120).optional(),
});

export type VideoProcessParams = z.infer<typeof VideoProcessParamsSchema>;
export type VideoProcessInput = z.input<typeof VideoProcessParamsSchema>;

export const VIDEO_MIME_BY_FORMAT: Record<"mp4" | "mov" | "webm", string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

const activeVideoProcesses = new Map<string, ChildProcess>();
const cancelledVideoJobIds = new Set<string>();

export function cancelActiveVideoProcess(jobId: string): boolean {
  cancelledVideoJobIds.add(jobId);
  const proc = activeVideoProcesses.get(jobId);
  if (!proc) return false;
  try {
    proc.kill("SIGTERM");
    setTimeout(() => {
      if (!proc.killed) {
        proc.kill("SIGKILL");
      }
    }, 1500);
    return true;
  } catch {
    return false;
  }
}

function toEvenDimension(value: number): number {
  const rounded = Math.max(16, Math.round(value));
  return rounded - (rounded % 2);
}

function computeEnhanceScaleFilter(
  mode: "hd" | "4k60",
  srcWidth: number,
  srcHeight: number,
  safeCapWidth = 3840
): string | null {
  const isPortrait = srcHeight > srcWidth;
  if (mode === "4k60") {
    if (isPortrait) {
      const targetH = toEvenDimension(Math.min(safeCapWidth, Math.max(1920, srcHeight * 2)));
      const projectedW = toEvenDimension((srcWidth * targetH) / Math.max(1, srcHeight));
      if (projectedW > 2160) {
        return "scale=2160:-2:flags=lanczos";
      }
      return `scale=-2:${targetH}:flags=lanczos`;
    }
    const targetW = toEvenDimension(Math.min(safeCapWidth, Math.max(1920, srcWidth * 2)));
    return `scale=${targetW}:-2:flags=lanczos`;
  }

  if (mode === "hd") {
    if (isPortrait && srcHeight < 1920) {
      const targetH = toEvenDimension(Math.min(1920, Math.max(1280, srcHeight * 2)));
      return `scale=-2:${targetH}:flags=lanczos`;
    }
    if (!isPortrait && srcWidth < 1920) {
      const targetW = toEvenDimension(Math.min(1920, Math.max(1280, srcWidth * 2)));
      return `scale=${targetW}:-2:flags=lanczos`;
    }
  }

  return null;
}

export function buildFfmpegArgs(
  inputPath: string,
  outputPath: string,
  rawParams: VideoProcessInput,
  hasAudio: boolean,
  sourceInfo?: {
    codec?: string | null;
    width?: number | null;
    height?: number | null;
  },
  fallbackOptions?: {
    preset?: string;
    skipBitstreamFilter?: boolean;
    simpleFilters?: boolean;
    maxEnhanceEdge?: number;
  }
): string[] {
  const params = VideoProcessParamsSchema.parse(rawParams);
  const args: string[] = [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-progress",
    "pipe:1",
    "-i",
    inputPath,
    "-map",
    "0:v:0",
    "-map",
    "0:a?",
    "-dn",
    "-sn",
  ];

  if (params.stripMetadata) {
    args.push(
      "-map_metadata",
      "-1",
      "-map_chapters",
      "-1",
      "-fflags",
      "+bitexact",
      "-flags:v",
      "+bitexact",
      "-flags:a",
      "+bitexact"
    );
  }

  const cleanSoftware = params.customSoftware?.trim();
  if (cleanSoftware) {
    args.push("-metadata", `encoder=${cleanSoftware}`);
  }

  const canRemux =
    params.losslessRemux &&
    !params.aiDeepClean &&
    params.watermarkPreset === "none" &&
    !params.width &&
    !params.height &&
    params.format !== "webm";

  if (canRemux) {
    args.push("-c:v", "copy");
    const srcCodec = (sourceInfo?.codec || "").toLowerCase();
    if (params.stripMetadata && (srcCodec === "h264" || srcCodec === "avc1")) {
      args.push("-bsf:v", "filter_units=remove_types=6");
    } else if (
      params.stripMetadata &&
      (srcCodec === "hevc" || srcCodec === "h265" || srcCodec === "hvc1")
    ) {
      args.push("-bsf:v", "filter_units=remove_types=39|40");
    }

    if (params.audioMode === "strip" || !hasAudio) {
      args.push("-an");
    } else {
      args.push("-c:a", "copy");
    }
    if (params.format === "mp4" || params.format === "mov") {
      args.push("-movflags", "+faststart");
    }
    args.push(outputPath);
    return args;
  }

  // Video filter construction using validated integers only
  const vfParts: string[] = [];

  if (sourceInfo?.width && sourceInfo?.height) {
    for (const region of [
      {
        preset: params.watermarkPreset,
        xPct: params.watermarkX,
        yPct: params.watermarkY,
        wPct: params.watermarkW,
        hPct: params.watermarkH,
      },
      {
        preset: params.secondaryWatermarkPreset,
        xPct: params.secondaryX,
        yPct: params.secondaryY,
        wPct: params.secondaryW,
        hPct: params.secondaryH,
      },
    ]) {
      if (region.preset === "none") continue;
      const delogoRect = resolveWatermarkPixelRect({
        ...region,
        width: sourceInfo.width,
        height: sourceInfo.height,
      });
      if (delogoRect) {
        vfParts.push(
          `delogo=x=${delogoRect.x}:y=${delogoRect.y}:w=${delogoRect.w}:h=${delogoRect.h}:show=0`
        );
      }
    }
  }

  const srcW = sourceInfo?.width || 1280;
  const srcH = sourceInfo?.height || 720;
  const hasExplicitResize = Boolean(params.width || params.height);
  const enhanceScale =
    !hasExplicitResize && (params.enhanceMode === "hd" || params.enhanceMode === "4k60")
      ? computeEnhanceScaleFilter(
          params.enhanceMode,
          srcW,
          srcH,
          fallbackOptions?.maxEnhanceEdge ?? 3840
        )
      : null;

  if (params.width && params.height) {
    const w = params.width - (params.width % 2);
    const h = params.height - (params.height % 2);
    if (params.aspectMode === "crop") {
      vfParts.push(
        `scale=${w}:${h}:force_original_aspect_ratio=increase`,
        `crop=${w}:${h}`
      );
    } else {
      vfParts.push(
        `scale=${w}:${h}:force_original_aspect_ratio=decrease`,
        `pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:black`
      );
    }
  } else if (params.width) {
    const w = params.width - (params.width % 2);
    vfParts.push(`scale=${w}:-2:flags=lanczos`);
  } else if (params.height) {
    const h = params.height - (params.height % 2);
    vfParts.push(`scale=-2:${h}:flags=lanczos`);
  } else if (enhanceScale) {
    vfParts.push(enhanceScale);
  } else if (
    params.aiDeepClean &&
    srcW >= 256 &&
    srcH >= 256
  ) {
    vfParts.push(
      "crop=iw-4:ih-4:2:2",
      "scale=trunc(iw*1.01/2)*2:trunc(ih*1.01/2)*2:flags=lanczos"
    );
  } else {
    vfParts.push("scale=trunc(iw/2)*2:trunc(ih/2)*2");
  }

  // Normalize aspect and pixel format so 10-bit / HDR / mobile SAR clips encode reliably
  vfParts.push("setsar=1", "format=yuv420p");

  if (params.enhanceMode === "4k60") {
    vfParts.push("fps=60");
    if (fallbackOptions?.simpleFilters) {
      vfParts.push("unsharp=5:5:0.8:5:5:0.2", "eq=contrast=1.04:saturation=1.06");
    } else {
      vfParts.push(
        "hqdn3d=1.4:1.1:3:3",
        "cas=strength=0.4",
        "unsharp=5:5:0.7:5:5:0.15",
        "eq=contrast=1.04:saturation=1.07"
      );
    }
  } else if (params.enhanceMode === "hd") {
    if (fallbackOptions?.simpleFilters) {
      vfParts.push("unsharp=5:5:0.8:5:5:0.2", "eq=contrast=1.04:saturation=1.06");
    } else {
      vfParts.push(
        "hqdn3d=1.4:1.2:3:3",
        "cas=strength=0.4",
        "unsharp=5:5:0.75:5:5:0.15",
        "eq=contrast=1.04:saturation=1.07"
      );
    }
  } else if (params.aiDeepClean) {
    vfParts.push(
      "hqdn3d=1.2:1.0:2:2",
      "noise=alls=1.4:allf=t",
      "eq=contrast=1.015:saturation=1.02:gamma=1.01"
    );
  }

  args.push("-vf", vfParts.join(","));

  // Codec mapping with container compatibility enforcement
  const effectiveCodec =
    params.format === "webm"
      ? "vp9"
      : params.codec === "vp9"
        ? "h264"
        : params.codec;
  const encodePreset = fallbackOptions?.preset || "fast";

  args.push("-threads", "2", "-max_muxing_queue_size", "1024");

  if (effectiveCodec === "h264") {
    args.push(
      "-c:v",
      "libx264",
      "-preset",
      encodePreset,
      "-crf",
      String(params.crf),
      "-pix_fmt",
      "yuv420p"
    );
    if (
      !fallbackOptions?.skipBitstreamFilter &&
      params.stripMetadata &&
      (params.format === "mp4" || params.format === "mov")
    ) {
      args.push("-bsf:v", "filter_units=remove_types=6");
    }
  } else if (effectiveCodec === "h265") {
    args.push(
      "-c:v",
      "libx265",
      "-preset",
      encodePreset,
      "-crf",
      String(params.crf),
      "-pix_fmt",
      "yuv420p",
      "-tag:v",
      "hvc1"
    );
    if (
      !fallbackOptions?.skipBitstreamFilter &&
      params.stripMetadata &&
      (params.format === "mp4" || params.format === "mov")
    ) {
      args.push("-bsf:v", "filter_units=remove_types=39|40");
    }
  } else {
    args.push(
      "-c:v",
      "libvpx-vp9",
      "-crf",
      String(params.crf),
      "-b:v",
      "0",
      "-deadline",
      "good",
      "-cpu-used",
      "3",
      "-row-mt",
      "1"
    );
  }

  // Audio stream handling — sanitize ultrasonic bands when AI deep-cleaning Reels
  if (params.audioMode === "strip" || !hasAudio) {
    args.push("-an");
  } else if (params.format === "webm" || params.audioMode === "opus") {
    if (params.aiDeepClean) {
      args.push("-af", "highpass=f=30,lowpass=f=18500,asetrate=44100*1.0007,aresample=44100,atempo=0.9993");
    }
    args.push("-c:a", "libopus", "-b:a", "128k");
  } else if (params.audioMode === "keep" && !params.aiDeepClean) {
    args.push("-c:a", "copy");
  } else {
    if (params.aiDeepClean) {
      args.push("-af", "highpass=f=30,lowpass=f=18500,asetrate=44100*1.0007,aresample=44100,atempo=0.9993");
    }
    args.push("-c:a", "aac", "-b:a", "160k", "-ac", "2", "-ar", "48000");
  }

  if (params.format === "mp4" || params.format === "mov") {
    args.push("-movflags", "+faststart");
  }

  args.push(outputPath);
  return args;
}

async function runFfmpegOnce(options: {
  jobId: string;
  args: string[];
  durationSeconds: number | null;
  onProgress?: (progress: number, detail: string) => void;
}) {
  await new Promise<void>((resolve, reject) => {
    const proc = spawn(env.ffmpegPath, options.args, { shell: false });
    activeVideoProcesses.set(options.jobId, proc);

    const errChunks: Buffer[] = [];
    let stdoutBuf = "";
    let lastReport = 0;

    proc.stdout.on("data", (chunk: Buffer) => {
      stdoutBuf += chunk.toString("utf8");
      const lines = stdoutBuf.split(/\r?\n/);
      stdoutBuf = lines.pop() ?? "";

      for (const line of lines) {
        if (line.startsWith("out_time_us=") || line.startsWith("out_time_ms=")) {
          const us = Number(line.split("=")[1]);
          if (
            Number.isFinite(us) &&
            options.durationSeconds &&
            options.durationSeconds > 0
          ) {
            const pct = Math.min(
              95,
              Math.max(
                5,
                Math.round((us / 1_000_000 / options.durationSeconds) * 100)
              )
            );
            const now = Date.now();
            if (now - lastReport >= 350) {
              lastReport = now;
              options.onProgress?.(pct, `Processing video (${pct}%)`);
            }
          }
        } else if (line === "progress=end") {
          options.onProgress?.(96, "Verifying output streams");
        }
      }
    });

    proc.stderr.on("data", (d: Buffer) => errChunks.push(d));

    const timer = setTimeout(() => {
      proc.kill("SIGKILL");
      reject(new Error("Video processing exceeded timeout limit"));
    }, 10 * 60 * 1000);

    proc.on("error", (err) => {
      clearTimeout(timer);
      activeVideoProcesses.delete(options.jobId);
      reject(err);
    });

    proc.on("close", (code, signal) => {
      clearTimeout(timer);
      activeVideoProcesses.delete(options.jobId);
      const wasExplicitCancel = cancelledVideoJobIds.delete(options.jobId);
      if (wasExplicitCancel || signal === "SIGTERM") {
        return reject(new Error("JOB_CANCELLED"));
      }
      if (signal) {
        const msg = Buffer.concat(errChunks).toString("utf8").trim();
        return reject(
          new Error(msg || `FFmpeg terminated with signal ${signal}`)
        );
      }
      if (code !== 0) {
        const msg = Buffer.concat(errChunks).toString("utf8").trim();
        return reject(new Error(msg || `FFmpeg exited with code ${code}`));
      }
      resolve();
    });
  });
}

export async function processVideoFile(options: {
  jobId: string;
  inputPath: string;
  outputPath: string;
  sourceFormat: string;
  sourceCodec?: string | null;
  sourceWidth?: number | null;
  sourceHeight?: number | null;
  durationSeconds: number | null;
  hasAudio: boolean;
  rawParams: VideoProcessInput;
  onProgress?: (progress: number, detail: string) => void;
}): Promise<{
  format: "mp4" | "mov" | "webm";
  mimeType: string;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  codec: string | null;
  sizeBytes: number;
}> {
  const params = VideoProcessParamsSchema.parse(options.rawParams);
  const sourceInfo = {
    codec: options.sourceCodec,
    width: options.sourceWidth,
    height: options.sourceHeight,
  };
  const args = buildFfmpegArgs(
    options.inputPath,
    options.outputPath,
    params,
    options.hasAudio,
    sourceInfo
  );

  try {
    await runFfmpegOnce({
      jobId: options.jobId,
      args,
      durationSeconds: options.durationSeconds,
      onProgress: options.onProgress,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === "JOB_CANCELLED") {
      throw err;
    }
    // Safe fallback for lossless remux incompatibilities, 10-bit/HDR streams, cas filter, or memory caps
    options.onProgress?.(12, "Retrying with universal compatibility profile");
    const fallbackArgs = buildFfmpegArgs(
      options.inputPath,
      options.outputPath,
      { ...params, losslessRemux: false },
      options.hasAudio,
      sourceInfo,
      {
        preset: "superfast",
        skipBitstreamFilter: true,
        simpleFilters: true,
        maxEnhanceEdge: params.enhanceMode === "4k60" ? 2560 : 1920,
      }
    );
    await runFfmpegOnce({
      jobId: options.jobId,
      args: fallbackArgs,
      durationSeconds: options.durationSeconds,
      onProgress: options.onProgress,
    });
  }

  const stat = await fsp.stat(options.outputPath);
  if (!stat.isFile() || stat.size === 0) {
    throw new Error("Video encoder produced an empty output file");
  }

  const verified = await inspectVideoFile(
    options.outputPath,
    params.format,
    stat.size
  );

  return {
    format: params.format,
    mimeType: VIDEO_MIME_BY_FORMAT[params.format],
    width: verified.width,
    height: verified.height,
    durationSeconds: verified.durationSeconds,
    codec: verified.codec,
    sizeBytes: stat.size,
  };
}

export async function generateVideoThumbnail(
  inputPath: string,
  outputPath: string,
  durationSeconds: number | null
): Promise<void> {
  const seekSec =
    durationSeconds && durationSeconds > 2
      ? Math.min(1.5, durationSeconds / 3).toFixed(2)
      : "0";

  await new Promise<void>((resolve, reject) => {
    const proc = spawn(
      env.ffmpegPath,
      [
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-ss",
        seekSec,
        "-i",
        inputPath,
        "-frames:v",
        "1",
        "-vf",
        "scale=480:-2",
        "-f",
        "webp",
        "-quality",
        "82",
        outputPath,
      ],
      { shell: false }
    );

    const errChunks: Buffer[] = [];
    proc.stderr.on("data", (d: Buffer) => errChunks.push(d));
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else
        reject(
          new Error(
            Buffer.concat(errChunks).toString("utf8").trim() ||
            `Thumbnail ffmpeg failed (${code})`
          )
        );
    });
  });
}

export async function extractVideoFrameWebp(
  inputPath: string,
  seekSeconds: number
): Promise<Buffer> {
  const safeSeek = Number.isFinite(seekSeconds) && seekSeconds >= 0 ? seekSeconds.toFixed(2) : "0.00";
  return new Promise<Buffer>((resolve, reject) => {
    const proc = spawn(
      env.ffmpegPath,
      [
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-ss",
        safeSeek,
        "-i",
        inputPath,
        "-frames:v",
        "1",
        "-vf",
        "scale=960:-2",
        "-f",
        "webp",
        "-quality",
        "84",
        "pipe:1",
      ],
      { shell: false }
    );
    const outChunks: Buffer[] = [];
    const errChunks: Buffer[] = [];
    proc.stdout.on("data", (d: Buffer) => outChunks.push(d));
    proc.stderr.on("data", (d: Buffer) => errChunks.push(d));
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code === 0 && outChunks.length > 0) {
        resolve(Buffer.concat(outChunks));
      } else {
        reject(
          new Error(
            Buffer.concat(errChunks).toString("utf8").trim() ||
              `Frame extract ffmpeg failed (${code})`
          )
        );
      }
    });
  });
}
