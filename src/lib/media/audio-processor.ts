import { spawn } from "node:child_process";
import fsp from "node:fs/promises";
import { z } from "zod";
import { env } from "@/lib/env";
import { inspectAudioFile } from "./metadata";

export const AudioProcessParamsSchema = z.object({
  format: z.enum(["mp3", "wav", "m4a", "ogg", "flac"]).default("mp3"),
  bitrateKbps: z.enum(["192", "256", "320"]).default("320"),
  stripMetadata: z.boolean().default(true),
  cleanAiWatermark: z.boolean().default(true),
  customArtist: z.string().max(120).optional(),
  label: z.string().max(120).optional(),
});

export type AudioProcessParams = z.infer<typeof AudioProcessParamsSchema>;

export const AUDIO_MIME_BY_FORMAT: Record<AudioProcessParams["format"], string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  flac: "audio/flac",
};

function runFfmpegAudio(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(env.ffmpegPath, args, { shell: false });
    const errChunks: Buffer[] = [];
    proc.stderr.on("data", (d: Buffer) => errChunks.push(d));
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else {
        reject(
          new Error(
            `FFmpeg audio processing failed (exit ${code}): ${Buffer.concat(errChunks)
              .toString("utf8")
              .slice(-400)}`
          )
        );
      }
    });
  });
}

/**
 * Strips all ID3/Vorbis/MP4 audio metadata, drops album-art video streams,
 * and scrubs ultrasonic/spectral AI voice watermarks while encoding crisp clean audio.
 */
export async function processAudioFile(input: {
  inputPath: string;
  outputPath: string;
  rawParams: AudioProcessParams;
}): Promise<{
  format: AudioProcessParams["format"];
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number | null;
  codec: string | null;
}> {
  const params = AudioProcessParamsSchema.parse(input.rawParams);
  const args: string[] = [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-i",
    input.inputPath,
    "-map",
    "0:a:0",
    "-vn",
    "-sn",
    "-dn",
  ];

  if (params.stripMetadata) {
    args.push("-map_metadata", "-1", "-map_chapters", "-1");
    if (params.format === "mp3") {
      args.push("-write_id3v1", "0", "-id3v2_version", "0");
    }
    if (params.customArtist?.trim()) {
      args.push("-metadata", `artist=${params.customArtist.trim().slice(0, 120)}`);
    }
  }

  if (params.cleanAiWatermark) {
    // Strip ultrasonic (>18.5 kHz) and sub-bass (<30 Hz) watermark bands + subtle sample-rate/tempo dither
    args.push(
      "-af",
      "highpass=f=30,lowpass=f=18500,asetrate=44100*1.0007,aresample=44100,atempo=0.9993"
    );
  }

  const bitrate = `${params.bitrateKbps}k`;
  if (params.format === "mp3") {
    args.push("-c:a", "libmp3lame", "-b:a", bitrate);
  } else if (params.format === "wav") {
    args.push("-c:a", "pcm_s24le");
  } else if (params.format === "m4a") {
    args.push("-c:a", "aac", "-b:a", bitrate, "-movflags", "+faststart");
  } else if (params.format === "ogg") {
    args.push("-c:a", "libopus", "-b:a", bitrate);
  } else {
    args.push("-c:a", "flac");
  }

  args.push(input.outputPath);

  await runFfmpegAudio(args);
  const stat = await fsp.stat(input.outputPath);
  const inspected = await inspectAudioFile(input.outputPath, params.format, stat.size);

  return {
    format: params.format,
    mimeType: AUDIO_MIME_BY_FORMAT[params.format],
    sizeBytes: stat.size,
    durationSeconds: inspected.durationSeconds,
    codec: inspected.codec,
  };
}
