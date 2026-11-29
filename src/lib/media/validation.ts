export type DetectedMediaInfo = {
  mediaType: "IMAGE" | "VIDEO";
  format: "jpeg" | "png" | "webp" | "mp4" | "mov" | "webm";
  mimeType: string;
  extension: string;
};

const MP4_BRANDS = new Set([
  "isom",
  "iso2",
  "iso5",
  "iso6",
  "mp41",
  "mp42",
  "avc1",
  "hvc1",
  "hev1",
  "M4V ",
  "M4A ",
  "f4v ",
  "dash",
]);

export function detectMediaSignature(buf: Buffer): DetectedMediaInfo | null {
  if (buf.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return {
      mediaType: "IMAGE",
      format: "jpeg",
      mimeType: "image/jpeg",
      extension: ".jpg",
    };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return {
      mediaType: "IMAGE",
      format: "png",
      mimeType: "image/png",
      extension: ".png",
    };
  }

  // WebP: RIFF....WEBP
  if (
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return {
      mediaType: "IMAGE",
      format: "webp",
      mimeType: "image/webp",
      extension: ".webp",
    };
  }

  // ISO BMFF (MP4 / MOV): ....ftyp<brand>
  if (buf.toString("ascii", 4, 8) === "ftyp") {
    const brand = buf.toString("ascii", 8, 12);
    if (brand === "qt  ") {
      return {
        mediaType: "VIDEO",
        format: "mov",
        mimeType: "video/quicktime",
        extension: ".mov",
      };
    }
    if (MP4_BRANDS.has(brand) || /^[a-zA-Z0-9 ]{4}$/.test(brand)) {
      return {
        mediaType: "VIDEO",
        format: "mp4",
        mimeType: "video/mp4",
        extension: ".mp4",
      };
    }
  }

  // WebM / Matroska EBML header: 1A 45 DF A3
  if (
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3
  ) {
    const sliceText = buf
      .subarray(0, Math.min(buf.length, 256))
      .toString("latin1");
    if (sliceText.includes("webm") || sliceText.includes("matroska")) {
      return {
        mediaType: "VIDEO",
        format: "webm",
        mimeType: "video/webm",
        extension: ".webm",
      };
    }
  }

  return null;
}

export const ALLOWED_UPLOAD_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
  "video/webm",
]);

export function sanitizeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() || "media";
  const cleaned = base.replace(/[\x00-\x1f<>:"/\\|?*]+/g, "_").trim();
  return cleaned.slice(0, 140) || "media";
}
