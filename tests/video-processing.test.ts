import { spawn } from "node:child_process";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { env } from "@/lib/env";
import { convertImageFileToMp4, convertVideoFileToImageBuffer } from "@/lib/media/converter";
import { diffMetadataInspections, inspectVideoFile } from "@/lib/media/metadata";
import { detectMediaSignature } from "@/lib/media/validation";
import { buildFfmpegArgs, generateVideoThumbnail, processVideoFile } from "@/lib/media/video-processor";

async function runFfmpegRaw(args: string[]): Promise<void> {
  await new Promise<void>((resolve, reject) => {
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

describe("Real FFmpeg video inspection & transcoding", () => {
  let tempDir = "";

  afterAll(async () => {
    if (tempDir) {
      await fsp.rm(tempDir, { recursive: true, force: true });
    }
  });

  it("inspects video metadata including GPS/comment, transcodes & strips tags, and generates thumbnail", async () => {
    tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), "acr-vid-test-"));
    const inputPath = path.join(tempDir, "source.mp4");
    const outputPath = path.join(tempDir, "clean.mp4");
    const thumbPath = path.join(tempDir, "thumb.webp");

    await runFfmpegRaw([
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc=duration=1.2:size=320x240:rate=24",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=1.2",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-metadata",
      "title=Synthetic Prompt Video",
      "-metadata",
      "comment=Generated with Runway Gen-3",
      "-metadata",
      "location=+37.7749-122.4194/",
      inputPath,
    ]);

    const headBuf = await fsp.readFile(inputPath);
    expect(detectMediaSignature(headBuf)?.format).toBe("mp4");

    const before = await inspectVideoFile(inputPath, "mp4", headBuf.length);
    expect(before.width).toBe(320);
    expect(before.height).toBe(240);
    expect(before.hasAudio).toBe(true);
    expect(before.summary.hasGps).toBe(true);
    expect(before.riskLevel).toBe("HIGH");

    const remuxArgs = buildFfmpegArgs(
      inputPath,
      outputPath,
      {
        format: "mp4",
        codec: "h264",
        crf: 22,
        aspectMode: "pad",
        audioMode: "keep",
        stripMetadata: true,
        losslessRemux: true,
        aiDeepClean: false,
        consentToDropProvenance: true,
      },
      true,
      { codec: "h264", width: 320, height: 240 }
    );
    expect(remuxArgs).toContain("filter_units=remove_types=6");
    expect(remuxArgs).toContain("-dn");
    expect(remuxArgs).toContain("-sn");

    const deepCleanCropArgs = buildFfmpegArgs(
      inputPath,
      outputPath,
      {
        format: "mp4",
        codec: "h264",
        crf: 22,
        aspectMode: "pad",
        audioMode: "aac",
        stripMetadata: true,
        losslessRemux: false,
        aiDeepClean: true,
        consentToDropProvenance: true,
      },
      true,
      { codec: "h264", width: 1280, height: 720 }
    );
    expect(deepCleanCropArgs.join(" ")).toContain("crop=iw-4:ih-4:2:2");

    const singleAxisArgs = buildFfmpegArgs(
      inputPath,
      outputPath,
      {
        format: "mp4",
        codec: "h264",
        crf: 22,
        width: 256,
        aspectMode: "pad",
        audioMode: "aac",
        stripMetadata: true,
        losslessRemux: false,
        aiDeepClean: true,
        consentToDropProvenance: true,
      },
      true,
      { codec: "h264", width: 320, height: 240 }
    );
    expect(singleAxisArgs.join(" ")).toContain("scale=256:-2");
    expect(singleAxisArgs.join(" ")).toContain("hqdn3d=1.2:1.0:2:2");
    expect(singleAxisArgs.join(" ")).toContain("noise=alls=1.4:allf=t");
    expect(singleAxisArgs.join(" ")).toContain("filter_units=remove_types=6");
    expect(singleAxisArgs.join(" ")).toContain("highpass=f=30");

    const delogoArgs = buildFfmpegArgs(
      inputPath,
      outputPath,
      {
        format: "mp4",
        codec: "h264",
        crf: 20,
        aspectMode: "pad",
        audioMode: "aac",
        stripMetadata: true,
        losslessRemux: false,
        aiDeepClean: true,
        watermarkPreset: "br",
        consentToDropProvenance: true,
      },
      true,
      { codec: "h264", width: 320, height: 240 }
    );
    expect(delogoArgs.join(" ")).toContain("delogo=");

    const delogoOutPath = path.join(tempDir, "clean-delogo.mp4");
    const delogoRes = await processVideoFile({
      jobId: "test-video-delogo-job",
      inputPath,
      outputPath: delogoOutPath,
      sourceFormat: "mp4",
      sourceCodec: before.codec,
      sourceWidth: before.width,
      sourceHeight: before.height,
      durationSeconds: before.durationSeconds,
      hasAudio: true,
      rawParams: {
        format: "mp4",
        codec: "h264",
        crf: 22,
        aspectMode: "pad",
        audioMode: "aac",
        stripMetadata: true,
        losslessRemux: false,
        aiDeepClean: true,
        watermarkPreset: "br",
        consentToDropProvenance: true,
      },
    });
    expect(delogoRes.width).toBe(320);
    expect(delogoRes.height).toBe(240);
    const delogoAfter = await inspectVideoFile(delogoOutPath, "mp4", delogoRes.sizeBytes);
    expect(delogoAfter.fields.some((f) => f.key.includes("comment"))).toBe(false);

    const res = await processVideoFile({
      jobId: "test-video-job",
      inputPath,
      outputPath,
      sourceFormat: "mp4",
      sourceCodec: before.codec,
      sourceWidth: before.width,
      sourceHeight: before.height,
      durationSeconds: before.durationSeconds,
      hasAudio: true,
      rawParams: {
        format: "mp4",
        codec: "h264",
        crf: 24,
        aspectMode: "pad",
        audioMode: "strip",
        stripMetadata: true,
        losslessRemux: false,
        aiDeepClean: true,
        consentToDropProvenance: true,
      },
    });

    expect(res.width).toBe(320);
    expect(res.height).toBe(240);

    const after = await inspectVideoFile(outputPath, "mp4", res.sizeBytes);
    expect(after.hasAudio).toBe(false);
    expect(after.summary.hasGps).toBe(false);
    expect(after.fields.some((f) => f.key.includes("comment"))).toBe(false);

    const diff = diffMetadataInspections(before, after);
    expect(diff.removedCount).toBeGreaterThanOrEqual(2);

    await generateVideoThumbnail(outputPath, thumbPath, after.durationSeconds);
    const thumbBuf = await fsp.readFile(thumbPath);
    expect(detectMediaSignature(thumbBuf)?.format).toBe("webp");

    // Cross-convert video -> clean PNG and PNG -> clean MP4
    const extractedImg = await convertVideoFileToImageBuffer({
      inputPath: outputPath,
      targetFormat: "png",
    });
    expect(extractedImg.format).toBe("png");
    expect(detectMediaSignature(extractedImg.buffer)?.format).toBe("png");

    const imgPath = path.join(tempDir, "frame.png");
    const convertedMp4Path = path.join(tempDir, "from-img.mp4");
    await fsp.writeFile(imgPath, extractedImg.buffer);
    const convertedMp4 = await convertImageFileToMp4({
      inputPath: imgPath,
      outputPath: convertedMp4Path,
      durationSeconds: 1,
    });
    expect(convertedMp4.format).toBe("mp4");
    expect(convertedMp4.sizeBytes).toBeGreaterThan(1000);
  });
});
