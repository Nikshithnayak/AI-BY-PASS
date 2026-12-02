import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  crc32,
  enhanceImageBuffer,
  processImageBuffer,
  removeImageWatermarkBuffer,
} from "@/lib/media/image-processor";
import {
  diffMetadataInspections,
  inspectImageBuffer,
} from "@/lib/media/metadata";

function makePngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function injectPngChunks(png: Buffer, extraChunks: Buffer[]): Buffer {
  // Insert chunks right after IHDR (byte 33 = 8 sig + 25 IHDR)
  const head = png.subarray(0, 33);
  const tail = png.subarray(33);
  return Buffer.concat([head, ...extraChunks, tail]);
}

describe("Real image processing & metadata inspection", () => {
  it("inspects AI PNG text chunks and C2PA caBX chunk, then scrubs them losslessly", async () => {
    const cleanPng = await sharp({
      create: {
        width: 120,
        height: 80,
        channels: 3,
        background: { r: 24, g: 30, b: 44 },
      },
    })
      .png()
      .toBuffer();

    const textChunk = makePngChunk(
      "tEXt",
      Buffer.from("parameters\0a cyberpunk workshop, Steps: 30, Seed: 424242", "latin1")
    );
    const itxtChunk = makePngChunk(
      "iTXt",
      Buffer.concat([
        Buffer.from("workflow\0", "latin1"),
        Buffer.from([0, 0]),
        Buffer.from("\0\0", "latin1"),
        Buffer.from('{"nodes":[{"type":"ComfyUI"}]}', "utf8"),
      ])
    );
    const c2paChunk = makePngChunk(
      "caBX",
      Buffer.from("jumbc2pa.claim.trainedAlgorithmicMedia OpenAI", "utf8")
    );

    const dirtyPng = injectPngChunks(cleanPng, [textChunk, itxtChunk, c2paChunk]);

    const before = await inspectImageBuffer(dirtyPng, "png");
    expect(before.summary.aiTagCount).toBeGreaterThanOrEqual(2);
    expect(before.provenance.manifestPresent).toBe(true);
    expect(before.provenance.status).toBe("credential_present_unverified");

    const processed = await processImageBuffer(dirtyPng, "png", {
      format: "png",
      quality: 100,
      fit: "inside",
      stripMetadata: true,
      preserveColorProfile: true,
      losslessMetadataScrub: true,
      sharpen: 0,
      brightness: 1,
      saturation: 1,
      normalizeContrast: false,
      denoiseKernel: "0",
      consentToDropProvenance: true,
    });

    expect(processed.losslessApplied).toBe(true);
    expect(processed.width).toBe(120);
    expect(processed.height).toBe(80);

    const after = await inspectImageBuffer(processed.buffer, "png");
    expect(after.summary.aiTagCount).toBe(0);
    expect(after.provenance.manifestPresent).toBe(false);
    expect(after.provenance.status).toBe("credential_absent");

    const diff = diffMetadataInspections(before, after);
    expect(diff.removedCount).toBeGreaterThanOrEqual(3);
  });

  it("resizes, converts EXIF JPEG to WebP, and removes EXIF tags", async () => {
    const jpegWithExif = await sharp({
      create: {
        width: 400,
        height: 300,
        channels: 3,
        background: { r: 200, g: 100, b: 50 },
      },
    })
      .withMetadata({
        exif: {
          IFD0: {
            Artist: "Test Creator",
            Software: "Midjourney v6",
            ImageDescription: "AI generated test",
          },
        },
      })
      .jpeg({ quality: 92 })
      .toBuffer();

    const before = await inspectImageBuffer(jpegWithExif, "jpeg");
    expect(before.summary.hasExif).toBe(true);

    const result = await processImageBuffer(jpegWithExif, "jpeg", {
      format: "webp",
      quality: 85,
      width: 240,
      height: 240,
      fit: "cover",
      stripMetadata: true,
      preserveColorProfile: true,
      losslessMetadataScrub: false,
      sharpen: 0.8,
      brightness: 1,
      saturation: 1,
      normalizeContrast: false,
      denoiseKernel: "0",
      consentToDropProvenance: true,
    });

    expect(result.format).toBe("webp");
    expect(result.width).toBe(240);
    expect(result.height).toBe(240);

    const after = await inspectImageBuffer(result.buffer, "webp");
    expect(after.summary.hasExif).toBe(false);
  });

  it("preserves full PNG bit depth without palette drop and runs HD clarity + 2x upscale enhancer", async () => {
    const basePng = await sharp({
      create: {
        width: 120,
        height: 80,
        channels: 3,
        background: { r: 42, g: 112, b: 224 },
      },
    })
      .png()
      .toBuffer();

    const cleanReencode = await processImageBuffer(basePng, "png", {
      format: "png",
      quality: 96,
      fit: "inside",
      stripMetadata: true,
      preserveColorProfile: true,
      losslessMetadataScrub: false,
      sharpen: 0.5,
      brightness: 1,
      saturation: 1,
      normalizeContrast: false,
      denoiseKernel: "0",
      consentToDropProvenance: true,
    });
    const reencodeMeta = await sharp(cleanReencode.buffer).metadata();
    expect(reencodeMeta.channels).toBeGreaterThanOrEqual(3);
    expect(
      (reencodeMeta as { paletteBitDepth?: number }).paletteBitDepth
    ).toBeUndefined();

    const clarity = await enhanceImageBuffer(cleanReencode.buffer, "png", {
      mode: "clarity",
    });
    expect(clarity.width).toBe(120);
    expect(clarity.height).toBe(80);
    expect((await inspectImageBuffer(clarity.buffer, "png")).summary.totalFields).toBe(0);

    const upscaled = await enhanceImageBuffer(cleanReencode.buffer, "png", {
      mode: "upscale2x",
    });
    expect(upscaled.width).toBe(240);
    expect(upscaled.height).toBe(160);
    expect((await inspectImageBuffer(upscaled.buffer, "png")).summary.totalFields).toBe(0);
  });

  it("removes visible bottom-right Gemini corner watermark and strips PNG metadata cleanly", async () => {
    const width = 160;
    const height = 160;
    const raw = Buffer.alloc(width * height * 3);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 3;
        const isStar = x >= 142 && x <= 156 && y >= 143 && y <= 157;
        raw[idx] = isStar ? 250 : 20;
        raw[idx + 1] = isStar ? 250 : 48;
        raw[idx + 2] = isStar ? 250 : 96;
      }
    }

    const basePng = await sharp(raw, { raw: { width, height, channels: 3 } })
      .png()
      .toBuffer();
    const aiTagChunk = makePngChunk("tEXt", Buffer.from("Software\0Gemini 2.0 Flash", "latin1"));
    const dirtyPng = injectPngChunks(basePng, [aiTagChunk]);

    const cleaned = await removeImageWatermarkBuffer(dirtyPng, "png", {
      preset: "gemini_br",
    });
    expect(cleaned.width).toBe(width);
    expect(cleaned.height).toBe(height);

    const afterInspection = await inspectImageBuffer(cleaned.buffer, "png");
    expect(afterInspection.summary.totalFields).toBe(0);

    const { data: outRaw, info } = await sharp(cleaned.buffer)
      .raw()
      .toBuffer({ resolveWithObject: true });
    const sampleIdx = (150 * info.width + 149) * info.channels;
    const avgRgb = (outRaw[sampleIdx] + outRaw[sampleIdx + 1] + outRaw[sampleIdx + 2]) / 3;
    expect(avgRgb).toBeLessThan(110);
  });

  it("handles tiny images, alpha PNG transparency, and EXIF orientation in enhanceImageBuffer cleanly", async () => {
    const tinyPng = await sharp({
      create: { width: 24, height: 24, channels: 4, background: { r: 30, g: 140, b: 220, alpha: 0.7 } },
    })
      .png()
      .toBuffer();
    const tinyClarity = await enhanceImageBuffer(tinyPng, "png", { mode: "clarity" });
    expect(tinyClarity.width).toBe(24);
    expect(tinyClarity.height).toBe(24);

    const alphaPng = await sharp({
      create: { width: 96, height: 64, channels: 4, background: { r: 10, g: 200, b: 120, alpha: 0.45 } },
    })
      .png()
      .toBuffer();
    const alphaUp = await enhanceImageBuffer(alphaPng, "png", { mode: "upscale2x" });
    expect(alphaUp.width).toBe(192);
    expect(alphaUp.height).toBe(128);
    expect((await sharp(alphaUp.buffer).metadata()).hasAlpha).toBe(true);

    // Rotated EXIF Orientation 6 JPEG: stored 400x200 -> rotated display 200x400 -> 2x is 400x800
    const rotatedJpeg = await sharp({
      create: { width: 400, height: 200, channels: 3, background: { r: 220, g: 120, b: 60 } },
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const rotUp = await enhanceImageBuffer(rotatedJpeg, "jpeg", { mode: "upscale2x" });
    expect(rotUp.width).toBe(400);
    expect(rotUp.height).toBe(800);
  });
});
