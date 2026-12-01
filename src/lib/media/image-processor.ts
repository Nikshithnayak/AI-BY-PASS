import sharp from "sharp";
import { z } from "zod";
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
  versionId: z.string().optional(),
  label: z.string().max(120).optional(),
});

export type ImageEnhanceParams = z.infer<typeof ImageEnhanceParamsSchema>;

/**
 * Restores and boosts visual sharpness, micro-contrast, and resolution (1x HD Clarity or 2x Lanczos3 Upscale)
 * while preserving sRGB color and keeping all metadata stripped.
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

  const outFormat: ImageProcessResult["format"] =
    sourceFormat === "png" ||
    sourceFormat === "jpeg" ||
    sourceFormat === "webp" ||
    sourceFormat === "avif"
      ? sourceFormat
      : "png";

  let pipeline = sharp(inputBuffer, { failOn: "error" }).rotate();

  if (params.mode === "upscale2x") {
    const maxEdge = 4096;
    const rawW = srcMeta.width * 2;
    const rawH = srcMeta.height * 2;
    const ratio = Math.min(1, maxEdge / Math.max(rawW, rawH));
    const targetW = Math.max(16, Math.round(rawW * ratio));
    const targetH = Math.max(16, Math.round(rawH * ratio));
    pipeline = pipeline.resize({
      width: targetW,
      height: targetH,
      kernel: sharp.kernel.lanczos3,
      withoutEnlargement: false,
    });
  }

  pipeline = pipeline
    .toColorspace("srgb")
    .clahe({ width: 48, height: 48, maxSlope: 2 })
    .modulate({ brightness: 1.01, saturation: 1.06 })
    .sharpen({
      sigma: params.mode === "upscale2x" ? 1.15 : 0.85,
      m1: 0.7,
      m2: 1.8,
    });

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
  versionId: z.string().optional(),
  label: z.string().max(120).optional(),
});

export type ImageWatermarkParams = z.input<typeof ImageWatermarkParamsSchema>;

/**
 * Removes visible corner / Gemini star / custom rectangular watermarks from RGBA pixel buffers
 * via boundary-guided Laplace harmonic reconstruction + perimeter variance micro-texture synthesis,
 * then strips all ancestor metadata chunks cleanly.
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

  // Work on float32 RGBA copy for smooth harmonic convergence across boundary gradients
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
  const avgBorderGrain = sampleCount > 0 ? Math.min(6.5, sumDiff / sampleCount) : 1.5;

  // Initialize interior cleanly via bilinear edge interpolation between top/bottom & left/right borders
  for (let y = y0; y <= y1; y++) {
    const ty = (y - y0 + 1) / (y1 - y0 + 2);
    const leftIdx = (y * width + (x0 - 1)) * channels;
    const rightIdx = (y * width + (x1 + 1)) * channels;
    for (let x = x0; x <= x1; x++) {
      const tx = (x - x0 + 1) / (x1 - x0 + 2);
      const topIdx = ((y0 - 1) * width + x) * channels;
      const botIdx = ((y1 + 1) * width + x) * channels;
      const dst = (y * width + x) * channels;
      for (let c = 0; c < 3; c++) {
        const horiz = buf[leftIdx + c] * (1 - tx) + buf[rightIdx + c] * tx;
        const vert = buf[topIdx + c] * (1 - ty) + buf[botIdx + c] * ty;
        buf[dst + c] = 0.5 * (horiz + vert);
      }
      buf[dst + 3] = 255;
    }
  }

  // Iterative Gauss-Seidel Laplace diffusion sweeps (forward + backward)
  for (let iter = 0; iter < 36; iter++) {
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

  // Deterministic micro-grain blend near texture regions & soft 2px feather on perimeter
  const outBytes = Buffer.allocUnsafe(data.length);
  for (let i = 0; i < data.length; i++) {
    outBytes[i] = data[i];
  }

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const idx = (y * width + x) * channels;
      const hash = (((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000;
      const dither = ((hash / 1000) - 0.5) * avgBorderGrain * 1.1;
      for (let c = 0; c < 3; c++) {
        outBytes[idx + c] = Math.min(255, Math.max(0, Math.round(buf[idx + c] + dither)));
      }
      outBytes[idx + 3] = 255;
    }
  }

  const outFormat: ImageProcessResult["format"] =
    sourceFormat === "jpeg" || sourceFormat === "webp" || sourceFormat === "avif"
      ? sourceFormat
      : "png";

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
