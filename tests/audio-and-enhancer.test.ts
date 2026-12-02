import { spawn } from "node:child_process";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { hashOpaqueToken, verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db";
import { issueEmailVerification, issuePasswordReset } from "@/lib/email/mailer";
import { env } from "@/lib/env";
import { processAudioFile } from "@/lib/media/audio-processor";
import { inspectAudioFile, inspectVideoFile } from "@/lib/media/metadata";
import { detectMediaSignature } from "@/lib/media/validation";
import { processVideoFile } from "@/lib/media/video-processor";

function runFfmpegRaw(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn(env.ffmpegPath, args, { shell: false });
    const errs: Buffer[] = [];
    p.stderr.on("data", (d: Buffer) => errs.push(d));
    p.on("error", reject);
    p.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(Buffer.concat(errs).toString("utf8")));
    });
  });
}

describe("Audio AI Cleaner, Video 4K/60fps Enhancer, R2 Env & Email Auth", () => {
  let tmpDir = "";
  const createdEmails: string[] = [];

  afterAll(async () => {
    if (tmpDir) {
      await fsp.rm(tmpDir, { recursive: true, force: true });
    }
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
  });

  it("detects audio signatures (MP3, WAV, M4A, OGG, FLAC)", () => {
    expect(detectMediaSignature(Buffer.from("ID3\x04\x00\x00\x00\x00\x00\x00\x00\x00"))?.format).toBe("mp3");
    expect(detectMediaSignature(Buffer.from("RIFF\x24\x00\x00\x00WAVEfmt "))?.format).toBe("wav");
    expect(detectMediaSignature(Buffer.from("\x00\x00\x00\x18ftypM4A \x00\x00\x00\x00"))?.format).toBe("m4a");
    expect(detectMediaSignature(Buffer.from("OggS\x00\x02\x00\x00\x00\x00\x00\x00"))?.format).toBe("ogg");
    expect(detectMediaSignature(Buffer.from("fLaC\x00\x00\x00\x22\x10\x00\x10\x00"))?.format).toBe("flac");
  });

  it("strips ElevenLabs/Suno tags & ultrasonic bands from audio with AI Risk Score reduction", async () => {
    tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "acr-aud-vid-"));
    const srcMp3 = path.join(tmpDir, "voice-ai.mp3");
    const cleanMp3 = path.join(tmpDir, "voice-clean.mp3");

    await runFfmpegRaw([
      "-y",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=1.0",
      "-c:a",
      "libmp3lame",
      "-metadata",
      "artist=ElevenLabs Voice Clone",
      "-metadata",
      "comment=Generated via ElevenLabs AI",
      srcMp3,
    ]);

    const beforeStat = await fsp.stat(srcMp3);
    const before = await inspectAudioFile(srcMp3, "mp3", beforeStat.size);
    expect(before.mediaType).toBe("AUDIO");
    expect(before.summary.aiTagCount).toBeGreaterThanOrEqual(1);
    expect(before.summary.aiRiskScore).toBeGreaterThanOrEqual(45);

    const out = await processAudioFile({
      inputPath: srcMp3,
      outputPath: cleanMp3,
      rawParams: {
        format: "mp3",
        bitrateKbps: "320",
        stripMetadata: true,
        cleanAiWatermark: true,
      },
    });
    expect(out.format).toBe("mp3");

    const after = await inspectAudioFile(cleanMp3, "mp3", out.sizeBytes);
    expect(after.summary.aiTagCount).toBe(0);
    expect(after.summary.aiRiskScore).toBe(0);
  });

  it("enhances video with HD Boost and 4K/60fps pipeline", async () => {
    tmpDir = tmpDir || (await fsp.mkdtemp(path.join(os.tmpdir(), "acr-aud-vid-")));
    const srcVid = path.join(tmpDir, "src.mp4");
    const hdVid = path.join(tmpDir, "hd.mp4");

    await runFfmpegRaw([
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc=duration=0.6:size=320x240:rate=24",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      srcVid,
    ]);

    const res = await processVideoFile({
      jobId: "test-hd-boost",
      inputPath: srcVid,
      outputPath: hdVid,
      sourceFormat: "mp4",
      sourceCodec: "h264",
      sourceWidth: 320,
      sourceHeight: 240,
      durationSeconds: 0.6,
      hasAudio: false,
      rawParams: {
        format: "mp4",
        codec: "h264",
        crf: 18,
        aspectMode: "pad",
        audioMode: "strip",
        stripMetadata: true,
        losslessRemux: false,
        aiDeepClean: false,
        enhanceMode: "4k60",
        consentToDropProvenance: true,
      },
    });
    expect(res.width).toBeGreaterThanOrEqual(1920);
    const verified = await inspectVideoFile(hdVid, "mp4", res.sizeBytes);
    expect(verified.fps).toBeGreaterThanOrEqual(59);
    expect(verified.summary.aiRiskScore).toBe(0);

    // Portrait 9:16 Reels clip scales portrait-safe (never 1920x3414 OOM blow-up)
    const portraitSrc = path.join(tmpDir, "portrait.mp4");
    const portrait4k = path.join(tmpDir, "portrait-4k.mp4");
    await runFfmpegRaw([
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc=duration=0.4:size=360x640:rate=24",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      portraitSrc,
    ]);
    const portRes = await processVideoFile({
      jobId: "test-portrait-4k",
      inputPath: portraitSrc,
      outputPath: portrait4k,
      sourceFormat: "mp4",
      sourceCodec: "h264",
      sourceWidth: 360,
      sourceHeight: 640,
      durationSeconds: 0.4,
      hasAudio: false,
      rawParams: {
        format: "mp4",
        codec: "h264",
        crf: 18,
        aspectMode: "pad",
        audioMode: "strip",
        stripMetadata: true,
        losslessRemux: false,
        aiDeepClean: false,
        enhanceMode: "4k60",
        consentToDropProvenance: true,
      },
    });
    expect(portRes.width).toBe(1080);
    expect(portRes.height).toBe(1920);
  });

  it("resolves Cloudflare R2 credentials automatically and supports email verification & password reset", async () => {
    const prevAcct = process.env.R2_ACCOUNT_ID;
    const prevBucket = process.env.R2_BUCKET;
    const prevKey = process.env.R2_ACCESS_KEY_ID;
    const prevSec = process.env.R2_SECRET_ACCESS_KEY;
    const prevDriver = process.env.STORAGE_DRIVER;

    try {
      delete process.env.STORAGE_DRIVER;
      process.env.R2_ACCOUNT_ID = "cf123456";
      process.env.R2_BUCKET = "acr-bucket";
      process.env.R2_ACCESS_KEY_ID = "r2-key";
      process.env.R2_SECRET_ACCESS_KEY = "r2-secret";
      expect(env.s3Endpoint).toBe("https://cf123456.r2.cloudflarestorage.com");
      expect(env.storageDriver).toBe("s3");
    } finally {
      process.env.R2_ACCOUNT_ID = prevAcct;
      process.env.R2_BUCKET = prevBucket;
      process.env.R2_ACCESS_KEY_ID = prevKey;
      process.env.R2_SECRET_ACCESS_KEY = prevSec;
      process.env.STORAGE_DRIVER = prevDriver;
    }

    const email = `verify-reset-${Date.now()}@example.com`;
    createdEmails.push(email);
    const user = await prisma.user.create({
      data: { email, name: "Verify User" },
    });

    const { verifyUrl } = await issueEmailVerification({
      userId: user.id,
      email: user.email,
      name: user.name,
      baseUrl: "https://www.aicontentremover.in",
    });
    const rawVerifyToken = new URL(verifyUrl).searchParams.get("token")!;
    const dbVerify = await prisma.verificationToken.findUnique({
      where: { tokenHash: hashOpaqueToken(rawVerifyToken) },
    });
    expect(dbVerify?.userId).toBe(user.id);

    const { resetUrl } = await issuePasswordReset({
      userId: user.id,
      email: user.email,
      name: user.name,
      baseUrl: "https://www.aicontentremover.in",
    });
    const rawResetToken = new URL(resetUrl).searchParams.get("token")!;
    const dbReset = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashOpaqueToken(rawResetToken) },
    });
    expect(dbReset?.userId).toBe(user.id);
    expect(await verifyPassword("x", "invalid")).toBe(false);
  });
});
