import sharp from "sharp";
import { z } from "zod";
import { env } from "@/lib/env";
import {
  resolveWatermarkPixelRect,
  WatermarkPresetSchema,
} from "./watermark-region";

export const ImageProcessParamsSchema = z.object({
  format: z.enum(["jpeg", "png", "webp", "avif"]).default("webp"),
  quality: z.number().int().min(10).max(100).default(90),
  width: z.number().int().min(16).max(8192).optional(),
  height: z.number().int().min(16).max(8192).optional(),
  fit: z.enum(["cover", "contain", "inside"]).default("inside"),
  stripMetadata: z.boolean().default(true),
  preserveColorProfile: z.boolean().default(true),
  losslessMetadataScrub: z.boolean().default(false),
  sharpen: z.number().min(0).max(3).default(0),
  brightness: z.number().min(0.5).max(1.5).default(1),
  saturation: z.number().min(0.5).max(1.5).default(1),
  normalizeContrast: z.boolean().default(false),
  denoiseKernel: z.enum(["0", "3", "5"]).default("0"),
  consentToDropProvenance: z.boolean().default(false),
  label: z.string().max(120).optional(),
});

export type ImageProcessParams = z.infer<typeof ImageProcessParamsSchema>;

export interface ImageProcessResult {
  buffer: Buffer;
  mimeType: string;
  format: "jpeg" | "png" | "webp" | "avif";
  width: number;
  height: number;
  sizeBytes: number;
  losslessApplied: boolean;
}

const MIME_BY_FORMAT: Record<ImageProcessResult["format"], string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function stripPngMetadataLossless(
  buf: Buffer,
  preserveIcc: boolean
): Buffer {
  const STRIP_CHUNKS = new Set([
    "tEXt",
    "zTXt",
    "iTXt",
    "eXIf",
    "tIME",
    "caBX",
    "pHYs",
  ]);
  if (!preserveIcc) {
    STRIP_CHUNKS.add("iCCP");
  }

  const out: Buffer[] = [buf.subarray(0, 8)];
  let offset = 8;
  while (offset + 12 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const chunkTotal = 12 + length;
    if (offset + chunkTotal > buf.length) break;

    if (!STRIP_CHUNKS.has(type)) {
      out.push(buf.subarray(offset, offset + chunkTotal));
    }
    offset += chunkTotal;
    if (type === "IEND") break;
  }
  return Buffer.concat(out);
}

export function stripJpegMetadataLossless(
  buf: Buffer,
  preserveIcc: boolean
): Buffer {
  const out: Buffer[] = [buf.subarray(0, 2)]; // SOI
  let offset = 2;

  while (offset + 2 <= buf.length) {
    if (buf[offset] !== 0xff) {
      out.push(buf.subarray(offset));
      break;
    }
    const marker = buf[offset + 1];
    if (marker === 0xda || marker === 0xd9) {
      out.push(buf.subarray(offset));
      break;
    }
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) {
      out.push(buf.subarray(offset, offset + 2));
      offset += 2;
      continue;
    }
    if (offset + 4 > buf.length) break;
    const segLen = buf.readUInt16BE(offset + 2);
    if (segLen < 2 || offset + 2 + segLen > buf.length) break;

    const payload = buf.subarray(offset + 4, offset + 2 + segLen);
    const isCom = marker === 0xfe;
    const isApp = marker >= 0xe1 && marker <= 0xef;
    const isIcc =
      marker === 0xe2 &&
      payload.subarray(0, 11).toString("ascii") === "ICC_PROFILE";

    const shouldDrop = isCom || (isApp && !(preserveIcc && isIcc));
    if (!shouldDrop) {
      out.push(buf.subarray(offset, offset + 2 + segLen));
    }
    offset += 2 + segLen;
  }
  return Buffer.concat(out);
}

export function stripWebpMetadataLossless(
  buf: Buffer,
  preserveIcc: boolean
): Buffer {
  const DROP_CHUNKS = new Set(["EXIF", "XMP ", "C2PA"]);
  if (!preserveIcc) {
    DROP_CHUNKS.add("ICCP");
  }

  const chunks: Buffer[] = [];
  let offset = 12;
  let hasVp8x = false;
  let vp8xFlagsOffset = -1;

  while (offset + 8 <= buf.length) {
    const id = buf.toString("ascii", offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const paddedSize = size + (size % 2);
    const total = Math.min(buf.length - offset, 8 + paddedSize);

    if (!DROP_CHUNKS.has(id)) {
      const copy = Buffer.from(buf.subarray(offset, offset + total));
      if (id === "VP8X" && copy.length >= 12) {
        hasVp8x = true;
        vp8xFlagsOffset = chunks.length;
        // Clear EXIF (bit 3 = 0x08) and XMP (bit 2 = 0x04), optionally ICC (bit 5 = 0x20)
        copy[8] &= ~0x0c;
        if (!preserveIcc) {
          copy[8] &= ~0x20;
        }
      }
      chunks.push(copy);
    }
    offset += total;
  }

  void hasVp8x;
  void vp8xFlagsOffset;

  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(4 + body.length, 4);
  header.write("WEBP", 8, "ascii");
  return Buffer.concat([header, body]);
}

// Keep crc32 exported for unit tests or PNG chunk construction
export { crc32 };

export async function processImageBuffer(
  inputBuffer: Buffer,
  sourceFormat: string,
  rawParams: ImageProcessParams
): Promise<ImageProcessResult> {
  const params = ImageProcessParamsSchema.parse(rawParams);

  const srcMeta = await sharp(inputBuffer, { failOn: "error" }).metadata();
  if (!srcMeta.width || !srcMeta.height) {
    throw new Error("Unable to decode valid image dimensions");
  }

  const canLosslessScrub =
    params.losslessMetadataScrub &&
    params.stripMetadata &&
    !params.width &&
    !params.height &&
    params.sharpen === 0 &&
    params.brightness === 1 &&
    params.saturation === 1 &&
    !params.normalizeContrast &&
    params.denoiseKernel === "0" &&
    params.format === sourceFormat;

  if (canLosslessScrub) {
    let scrubbed: Buffer | null = null;
    if (sourceFormat === "png") {
      scrubbed = stripPngMetadataLossless(
        inputBuffer,
        params.preserveColorProfile
      );
    } else if (sourceFormat === "jpeg") {
      scrubbed = stripJpegMetadataLossless(
        inputBuffer,
        params.preserveColorProfile
      );
    } else if (sourceFormat === "webp") {
      scrubbed = stripWebpMetadataLossless(
        inputBuffer,
        params.preserveColorProfile
      );
    }

    if (scrubbed) {
      const check = await sharp(scrubbed, { failOn: "error" }).metadata();
      return {
        buffer: scrubbed,
        mimeType: MIME_BY_FORMAT[params.format],
        format: params.format,
        width: check.width || srcMeta.width,
        height: check.height || srcMeta.height,
        sizeBytes: scrubbed.length,
        losslessApplied: true,
      };
    }
  }

  // Standard Sharp processing pipeline: auto-orient pixels first so rotation is preserved even when EXIF is stripped.
  let pipeline = sharp(inputBuffer, { failOn: "error" }).rotate();

  if (params.width || params.height) {
    pipeline = pipeline.resize({
      width: params.width,
      height: params.height,
      fit: params.fit,
      withoutEnlargement: false,
    });
  }

  if (params.denoiseKernel !== "0") {
    pipeline = pipeline.median(Number(params.denoiseKernel));
  }

  if (params.brightness !== 1 || params.saturation !== 1) {
    pipeline = pipeline.modulate({
      brightness: params.brightness,
      saturation: params.saturation,
    });
  }

  if (params.normalizeContrast) {
    pipeline = pipeline.normalize();
  }

  if (params.sharpen > 0) {
    pipeline = pipeline.sharpen({ sigma: params.sharpen });
  }

  if (params.stripMetadata) {
    if (params.preserveColorProfile) {
      pipeline = pipeline.toColorspace("srgb");
    }
  } else {
    pipeline = pipeline.withMetadata();
  }

  if (params.format === "jpeg") {
    pipeline = pipeline.jpeg({
      quality: params.quality,
      mozjpeg: true,
      progressive: true,
      ...(params.quality >= 92 ? { chromaSubsampling: "4:4:4" } : {}),
    });
  } else if (params.format === "png") {
    pipeline = pipeline.png({
      compressionLevel: 9,
      adaptiveFiltering: true,
      palette: params.quality < 85,
      quality: params.quality,
    });
  } else if (params.format === "webp") {
    pipeline = pipeline.webp({
      quality: params.quality,
      lossless: params.quality === 100,
      effort: 5,
    });
  } else if (params.format === "avif") {
    pipeline = pipeline.avif({
      quality: params.quality,
      effort: 4,
    });
  }

  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });

  return {
    buffer: data,
    mimeType: MIME_BY_FORMAT[params.format],
    format: params.format,
    width: info.width,
    height: info.height,
    sizeBytes: data.length,
    losslessApplied: false,
  };
}

export const ImageEnhanceParamsSchema = z.object({
  mode: z.enum(["clarity", "upscale2x"]).default("clarity"),
  engine: z.enum(["smart", "neural"]).default("smart"),
  versionId: z.string().optional(),
  label: z.string().max(120).optional(),
});

export type ImageEnhanceParams = z.input<typeof ImageEnhanceParamsSchema>;

async function tryNeuralImageEnhance(
  cleanPngBuffer: Buffer,
  mode: "clarity" | "upscale2x"
): Promise<Buffer | null> {
  if (env.falKey) {
    try {
      const endpoint =
        mode === "upscale2x"
          ? "https://fal.run/fal-ai/aura-sr"
          : "https://fal.run/fal-ai/clarity-upscaler";
      const imageUri = `data:image/png;base64,${cleanPngBuffer.toString("base64")}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Key ${env.falKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          mode === "upscale2x"
            ? { image_url: imageUri, upscaling_factor: 2 }
            : { image_url: imageUri, upscale_factor: 1 }
        ),
      });
      if (res.ok) {
        const json = (await res.json()) as { image?: { url?: string } };
        const outUrl = json?.image?.url;
        if (outUrl && outUrl.startsWith("https://")) {
          const outRes = await fetch(outUrl);
          if (outRes.ok) {
            return Buffer.from(await outRes.arrayBuffer());
          }
        }
      }
    } catch {
      // Fall back cleanly to local multi-stage Sharp enhancer
    }
  }
  return null;
}

/**
 * Restores and boosts visual sharpness, micro-contrast, and resolution (1x HD Clarity or 2x Lanczos3 Upscale
 * with optional Cloud AI Super-Resolution) while honoring EXIF orientation, preserving alpha transparency,
 * clamping CLAHE safely on small images, and keeping all metadata stripped.
 */
export async function enhanceImageBuffer(
  inputBuffer: Buffer,
  sourceFormat: string,
  rawParams: ImageEnhanceParams
): Promise<ImageProcessResult> {
  const params = ImageEnhanceParamsSchema.parse(rawParams);
  const srcMeta = await sharp(inputBuffer, { failOn: "error" }).metadata();
  if (!srcMeta.width || !srcMeta.height) {
    throw new Error("Unable to decode image dimensions for enhancement");
  }

  // Normalize EXIF orientation into true pixel coordinates before measuring or resizing
  const orientedPng = await sharp(inputBuffer, { failOn: "error" })
    .rotate()
    .toColorspace("srgb")
    .png({ compressionLevel: 1 })
    .toBuffer();

  const orientedMeta = await sharp(orientedPng).metadata();
  const baseW = orientedMeta.width || srcMeta.width;
  const baseH = orientedMeta.height || srcMeta.height;

  const outFormat: ImageProcessResult["format"] =
    sourceFormat === "png" ||
      sourceFormat === "jpeg" ||
      sourceFormat === "webp" ||
      sourceFormat === "avif"
      ? sourceFormat
      : "png";

  let workingBuffer = orientedPng;
  let neuralApplied = false;

  if (params.engine === "neural") {
    const neuralOut = await tryNeuralImageEnhance(orientedPng, params.mode);
    if (neuralOut) {
      workingBuffer = neuralOut;
      neuralApplied = true;
    }
  }

  const workMeta = neuralApplied ? await sharp(workingBuffer).metadata() : orientedMeta;
  const curW = workMeta.width || baseW;
  const curH = workMeta.height || baseH;

  let targetW = curW;
  let targetH = curH;
  if (params.mode === "upscale2x" && !neuralApplied) {
    const maxEdge = 4096;
    const rawW = curW * 2;
    const rawH = curH * 2;
    const ratio = Math.min(1, maxEdge / Math.max(rawW, rawH));
    targetW = Math.max(16, Math.round(rawW * ratio));
    targetH = Math.max(16, Math.round(rawH * ratio));
  }

  let basePipeline = sharp(workingBuffer, { failOn: "error" }).toColorspace("srgb");
  if (targetW !== curW || targetH !== curH) {
    basePipeline = basePipeline.resize({
      width: targetW,
      height: targetH,
      fit: "fill",
      kernel: sharp.kernel.lanczos3,
      withoutEnlargement: false,
    });
  }

  // Separate alpha channel if present so CLAHE/contrast enhancement never halos transparent edges
  const hasAlpha = Boolean(workMeta.hasAlpha);
  let enhancedRgbOrRgba: sharp.Sharp;

  if (hasAlpha) {
    const resizedBuf = await basePipeline.png({ compressionLevel: 1 }).toBuffer();
    const alphaMask = await sharp(resizedBuf).extractChannel("alpha").toBuffer();
    let rgbStage = sharp(resizedBuf).removeAlpha().toColorspace("srgb");

    const minDim = Math.min(targetW, targetH);
    if (!neuralApplied && minDim >= 32) {
      const tile = Math.min(48, Math.max(8, Math.floor(minDim / 4)));
      rgbStage = rgbStage.clahe({
        width: tile,
        height: tile,
        maxSlope: params.mode === "clarity" ? 3 : 2,
      });
    }
    if (!neuralApplied) {
      rgbStage = rgbStage
        .modulate({ brightness: 1.02, saturation: 1.08 })
        .sharpen({
          sigma: params.mode === "upscale2x" ? 1.2 : 0.95,
          m1: 0.75,
          m2: 2.0,
        });
    }
    const cleanRgbBuf = await rgbStage.toBuffer();
    enhancedRgbOrRgba = sharp(cleanRgbBuf).joinChannel(alphaMask).toColorspace("srgb");
  } else {
    let rgbStage = basePipeline.toColorspace("srgb");
    const minDim = Math.min(targetW, targetH);
    if (!neuralApplied && minDim >= 32) {
      const tile = Math.min(48, Math.max(8, Math.floor(minDim / 4)));
      rgbStage = rgbStage.clahe({
        width: tile,
        height: tile,
        maxSlope: params.mode === "clarity" ? 3 : 2,
      });
    }
    if (!neuralApplied) {
      rgbStage = rgbStage
        .modulate({ brightness: 1.02, saturation: 1.08 })
        .sharpen({
          sigma: params.mode === "upscale2x" ? 1.2 : 0.95,
          m1: 0.75,
          m2: 2.0,
        });
    }
    enhancedRgbOrRgba = rgbStage;
  }

  let pipeline = enhancedRgbOrRgba;

  if (outFormat === "jpeg") {
    pipeline = pipeline.jpeg({
      quality: 98,
      mozjpeg: true,
      progressive: true,
      chromaSubsampling: "4:4:4",
    });
  } else if (outFormat === "png") {
    pipeline = pipeline.png({
      compressionLevel: 9,
      adaptiveFiltering: true,
      palette: false,
    });
  } else if (outFormat === "webp") {
    pipeline = pipeline.webp({
      quality: 98,
      effort: 5,
    });
  } else {
    pipeline = pipeline.avif({
      quality: 92,
      effort: 4,
    });
  }

  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });

  return {
    buffer: data,
    mimeType: MIME_BY_FORMAT[outFormat],
    format: outFormat,
    width: info.width,
    height: info.height,
    sizeBytes: data.length,
    losslessApplied: false,
  };
}

export async function generateImageThumbnail(inputBuffer: Buffer): Promise<Buffer> {
  return sharp(inputBuffer, { failOn: "error" })
    .rotate()
    .resize({ width: 480, height: 480, fit: "inside", withoutEnlargement: true })
    .toColorspace("srgb")
    .webp({ quality: 78 })
    .toBuffer();
}

export const ImageWatermarkParamsSchema = z.object({
  preset: WatermarkPresetSchema.refine((p) => p !== "none", {
    message: "Select a corner preset or custom watermark box",
  }).default("gemini_br"),
  xPct: z.number().min(0).max(96).optional(),
  yPct: z.number().min(0).max(96).optional(),
  wPct: z.number().min(2).max(60).optional(),
  hPct: z.number().min(2).max(60).optional(),
  engine: z.enum(["smart", "neural"]).default("smart"),
  versionId: z.string().optional(),
  label: z.string().max(120).optional(),
});

export type ImageWatermarkParams = z.input<typeof ImageWatermarkParamsSchema>;

async function tryNeuralWatermarkInpaint(
  cleanRgbPng: Buffer,
  maskPng: Buffer
): Promise<Buffer | null> {
  if (env.falKey) {
    try {
      const imageUri = `data:image/png;base64,${cleanRgbPng.toString("base64")}`;
      const maskUri = `data:image/png;base64,${maskPng.toString("base64")}`;
      const res = await fetch("https://fal.run/fal-ai/bria/eraser", {
        method: "POST",
        headers: {
          Authorization: `Key ${env.falKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          image_url: imageUri,
          mask_url: maskUri,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { image?: { url?: string } };
        const outUrl = json?.image?.url;
        if (outUrl && outUrl.startsWith("https://")) {
          const outRes = await fetch(outUrl);
          if (outRes.ok) {
            return Buffer.from(await outRes.arrayBuffer());
          }
        }
      }
    } catch {
      // Fall back cleanly to local onion-peel synthesis
    }
  }
  return null;
}

/**
 * Removes visible corner / Gemini star / custom rectangular watermarks from RGBA pixel buffers
 * via multi-ring onion-peel neighbor extrapolation + Laplace harmonic stabilization + perimeter
 * texture noise (or optional cloud Neural Inpaint when FAL_KEY is configured), then strips metadata.
 */
export async function removeImageWatermarkBuffer(
  inputBuffer: Buffer,
  sourceFormat: string,
  rawParams: ImageWatermarkParams
): Promise<ImageProcessResult> {
  const params = ImageWatermarkParamsSchema.parse(rawParams);
  const { data, info } = await sharp(inputBuffer, { failOn: "error" })
    .rotate()
    .toColorspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const width = info.width;
  const height = info.height;
  const channels = info.channels; // 4 (RGBA)
  const rect = resolveWatermarkPixelRect({
    preset: params.preset,
    xPct: params.xPct,
    yPct: params.yPct,
    wPct: params.wPct,
    hPct: params.hPct,
    width,
    height,
  });

  if (!rect) {
    throw new Error("Could not resolve a valid watermark removal region");
  }

  const outFormat: ImageProcessResult["format"] =
    sourceFormat === "jpeg" || sourceFormat === "webp" || sourceFormat === "avif"
      ? sourceFormat
      : "png";

  // Optional Neural AI Inpaint pass when explicitly chosen and configured
  if (params.engine === "neural" && env.neuralInpaintEnabled) {
    const cleanPng = await sharp(data, { raw: { width, height, channels } })
      .removeAlpha()
      .png()
      .toBuffer();
    const maskRaw = Buffer.alloc(width * height, 0);
    for (let y = rect.y; y < Math.min(height, rect.y + rect.h); y++) {
      for (let x = rect.x; x < Math.min(width, rect.x + rect.w); x++) {
        maskRaw[y * width + x] = 255;
      }
    }
    const maskPng = await sharp(maskRaw, { raw: { width, height, channels: 1 } })
      .png()
      .toBuffer();
    const neuralBuf = await tryNeuralWatermarkInpaint(cleanPng, maskPng);
    if (neuralBuf) {
      let neuralPipe = sharp(neuralBuf).toColorspace("srgb");
      if (outFormat === "jpeg") neuralPipe = neuralPipe.jpeg({ quality: 96, mozjpeg: true });
      else if (outFormat === "png") neuralPipe = neuralPipe.png({ compressionLevel: 9 });
      else if (outFormat === "webp") neuralPipe = neuralPipe.webp({ quality: 96 });
      else neuralPipe = neuralPipe.avif({ quality: 92 });
      const { data: encoded, info: outInfo } = await neuralPipe.toBuffer({ resolveWithObject: true });
      return {
        buffer: encoded,
        mimeType: MIME_BY_FORMAT[outFormat],
        format: outFormat,
        width: outInfo.width,
        height: outInfo.height,
        sizeBytes: encoded.length,
        losslessApplied: false,
      };
    }
  }

  // Float32 RGBA working buffer for Onion-Peel + Gauss-Seidel Laplace convergence
  const buf = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) {
    buf[i] = data[i];
  }

  const x0 = rect.x;
  const y0 = rect.y;
  const x1 = Math.min(width - 2, rect.x + rect.w - 1);
  const y1 = Math.min(height - 2, rect.y + rect.h - 1);

  // Measure outer perimeter luminance noise to preserve organic texture instead of flat smudge
  let sumDiff = 0;
  let sampleCount = 0;
  for (let x = x0; x <= x1; x++) {
    const topIdx = ((y0 - 1) * width + x) * channels;
    const prevIdx = ((y0 - 1) * width + Math.max(0, x - 1)) * channels;
    sumDiff += Math.abs(buf[topIdx] - buf[prevIdx]);
    sampleCount++;
  }
  const avgBorderGrain = sampleCount > 0 ? Math.min(7.5, sumDiff / sampleCount) : 1.5;

  // Step 1: Inward onion-peel directional mirror extrapolation from outer ring gradients
  const ringDepthMax = Math.ceil(Math.min(x1 - x0 + 1, y1 - y0 + 1) / 2);
  for (let ring = 0; ring <= ringDepthMax; ring++) {
    const rx0 = x0 + ring;
    const ry0 = y0 + ring;
    const rx1 = x1 - ring;
    const ry1 = y1 - ring;
    if (rx0 > rx1 || ry0 > ry1) break;

    for (let y = ry0; y <= ry1; y++) {
      for (let x = rx0; x <= rx1; x++) {
        if (ring > 0 && x > rx0 && x < rx1 && y > ry0 && y < ry1) continue;
        const dst = (y * width + x) * channels;
        const mirrorX =
          x - rx0 < rx1 - x
            ? Math.max(0, x0 - (x - x0) - 2)
            : Math.min(width - 1, x1 + (x1 - x) + 2);
        const mirrorY =
          y - ry0 < ry1 - y
            ? Math.max(0, y0 - (y - y0) - 2)
            : Math.min(height - 1, y1 + (y1 - y) + 2);
        const srcA = (mirrorY * width + x) * channels;
        const srcB = (y * width + mirrorX) * channels;
        const wx = 1 / Math.max(1, Math.min(x - x0 + 1, x1 - x + 1));
        const wy = 1 / Math.max(1, Math.min(y - y0 + 1, y1 - y + 1));
        const denom = wx + wy;
        for (let c = 0; c < 3; c++) {
          buf[dst + c] = (buf[srcA + c] * wy + buf[srcB + c] * wx) / denom;
        }
        buf[dst + 3] = 255;
      }
    }
  }

  // Step 2: Iterative Gauss-Seidel Laplace diffusion sweeps to smooth seams seamlessly
  for (let iter = 0; iter < 30; iter++) {
    const reverse = iter % 2 === 1;
    const yStart = reverse ? y1 : y0;
    const yEnd = reverse ? y0 - 1 : y1 + 1;
    const yStep = reverse ? -1 : 1;
    const xStart = reverse ? x1 : x0;
    const xEnd = reverse ? x0 - 1 : x1 + 1;
    const xStep = reverse ? -1 : 1;

    for (let y = yStart; y !== yEnd; y += yStep) {
      for (let x = xStart; x !== xEnd; x += xStep) {
        const idx = (y * width + x) * channels;
        const up = ((y - 1) * width + x) * channels;
        const down = ((y + 1) * width + x) * channels;
        const left = (y * width + (x - 1)) * channels;
        const right = (y * width + (x + 1)) * channels;
        for (let c = 0; c < 3; c++) {
          buf[idx + c] =
            0.25 * (buf[up + c] + buf[down + c] + buf[left + c] + buf[right + c]);
        }
      }
    }
  }

  // Step 3: Blend perimeter variance texture + subtle feather into output bytes
  const outBytes = Buffer.allocUnsafe(data.length);
  for (let i = 0; i < data.length; i++) {
    outBytes[i] = data[i];
  }

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const idx = (y * width + x) * channels;
      const hash = (((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000;
      const dither = ((hash / 1000) - 0.5) * avgBorderGrain * 1.15;
      for (let c = 0; c < 3; c++) {
        outBytes[idx + c] = Math.min(255, Math.max(0, Math.round(buf[idx + c] + dither)));
      }
      outBytes[idx + 3] = 255;
    }
  }

  let outPipeline = sharp(outBytes, {
    raw: { width, height, channels },
  }).toColorspace("srgb");

  if (outFormat === "jpeg") {
    outPipeline = outPipeline.jpeg({
      quality: 96,
      mozjpeg: true,
      progressive: true,
      chromaSubsampling: "4:4:4",
    });
  } else if (outFormat === "png") {
    outPipeline = outPipeline.png({ compressionLevel: 9, adaptiveFiltering: true });
  } else if (outFormat === "webp") {
    outPipeline = outPipeline.webp({ quality: 96, effort: 5 });
  } else {
    outPipeline = outPipeline.avif({ quality: 92, effort: 4 });
  }

  const { data: encoded, info: outInfo } = await outPipeline.toBuffer({
    resolveWithObject: true,
  });

  return {
    buffer: encoded,
    mimeType: MIME_BY_FORMAT[outFormat],
    format: outFormat,
    width: outInfo.width,
    height: outInfo.height,
    sizeBytes: encoded.length,
    losslessApplied: false,
  };
}
