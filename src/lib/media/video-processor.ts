import { spawn, type ChildProcess } from "node:child_process";
import fsp from "node:fs/promises";
import { z } from "zod";
import { env } from "@/lib/env";
import { inspectVideoFile } from "./metadata";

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
  consentToDropProvenance: z.boolean().default(false),
  label: z.string().max(120).optional(),
});

export type VideoProcessParams = z.infer<typeof VideoProcessParamsSchema>;

export const VIDEO_MIME_BY_FORMAT: Record<"mp4" | "mov" | "webm", string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

const activeVideoProcesses = new Map<string, ChildProcess>();

export function cancelActiveVideoProcess(jobId: string): boolean {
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

export function buildFfmpegArgs(
  inputPath: string,
  outputPath: string,
  params: VideoProcessParams,
  hasAudio: boolean
): string[] {
  const args: string[] = [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-progress",
    "pipe:1",
    "-i",
    inputPath,
  ];

  if (params.stripMetadata) {
    args.push("-map_metadata", "-1", "-map_chapters", "-1", "-fflags", "+bitexact");
  }

  const canRemux =
    params.losslessRemux &&
    !params.width &&
    !params.height &&
    params.format !== "webm";

  if (canRemux) {
    args.push("-c:v", "copy");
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
  } else {
    vfParts.push("scale=trunc(iw/2)*2:trunc(ih/2)*2");
  }
  args.push("-vf", vfParts.join(","));

  // Codec mapping with container compatibility enforcement
  const effectiveCodec =
    params.format === "webm"
      ? "vp9"
      : params.codec === "vp9"
        ? "h264"
        : params.codec;

  if (effectiveCodec === "h264") {
    args.push(
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      String(params.crf),
      "-pix_fmt",
      "yuv420p"
    );
  } else if (effectiveCodec === "h265") {
    args.push(
      "-c:v",
      "libx265",
      "-preset",
      "medium",
      "-crf",
      String(params.crf),
      "-pix_fmt",
      "yuv420p",
      "-tag:v",
      "hvc1"
    );
  } else {
    args.push(
      "-c:v",
      "libvpx-vp9",
      "-crf",
      String(params.crf),
      "-b:v",
      "0",
      "-row-mt",
      "1"
    );
  }

  // Audio stream handling
  if (params.audioMode === "strip" || !hasAudio) {
    args.push("-an");
  } else if (params.format === "webm" || params.audioMode === "opus") {
    args.push("-c:a", "libopus", "-b:a", "128k");
  } else if (params.audioMode === "keep") {
    args.push("-c:a", "copy");
  } else {
    args.push("-c:a", "aac", "-b:a", "160k");
  }

  if (params.format === "mp4" || params.format === "mov") {
    args.push("-movflags", "+faststart");
  }

  args.push(outputPath);
  return args;
}

export async function processVideoFile(options: {
  jobId: string;
  inputPath: string;
  outputPath: string;
  sourceFormat: string;
  durationSeconds: number | null;
  hasAudio: boolean;
  rawParams: VideoProcessParams;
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
  const args = buildFfmpegArgs(
    options.inputPath,
    options.outputPath,
    params,
    options.hasAudio
  );

  await new Promise<void>((resolve, reject) => {
    const proc = spawn(env.ffmpegPath, args, { shell: false });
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
              options.onProgress?.(pct, `Transcoding video (${pct}%)`);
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
      if (signal === "SIGTERM" || signal === "SIGKILL") {
        return reject(new Error("JOB_CANCELLED"));
      }
      if (code !== 0) {
        const msg = Buffer.concat(errChunks).toString("utf8").trim();
        return reject(new Error(msg || `FFmpeg exited with code ${code}`));
      }
      resolve();
    });
  });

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
        "-map_metadata",
        "-1",
        outputPath,
      ],
      { shell: false }
    );

    const errChunks: Buffer[] = [];
    proc.stderr.on("data", (d: Buffer) => errChunks.push(d));
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code !== 0) {
        return reject(
          new Error(
            `Thumbnail extraction failed (${code}): ${Buffer.concat(errChunks).toString("utf8")}`
          )
        );
      }
      resolve();
    });
  });
}
