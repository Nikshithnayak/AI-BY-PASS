import JSZip from "jszip";

export type DetectedMediaInfo = {
  mediaType: "IMAGE" | "VIDEO" | "DOCUMENT" | "AUDIO";
  format:
    | "jpeg"
    | "png"
    | "webp"
    | "mp4"
    | "mov"
    | "webm"
    | "pdf"
    | "docx"
    | "pptx"
    | "mp3"
    | "wav"
    | "m4a"
    | "ogg"
    | "flac";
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
  "f4v ",
  "dash",
]);

export const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const PPTX_MIME =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";

export function detectMediaSignature(
  buf: Buffer,
  filenameHint?: string
): DetectedMediaInfo | null {
  if (buf.length < 5) {
    return null;
  }

  // PDF: %PDF-
  if (buf.subarray(0, 5).toString("ascii") === "%PDF-") {
    return {
      mediaType: "DOCUMENT",
      format: "pdf",
      mimeType: "application/pdf",
      extension: ".pdf",
    };
  }

  // OOXML ZIP container (DOCX / PPTX): PK\x03\x04
  if (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    buf[2] === 0x03 &&
    buf[3] === 0x04
  ) {
    const ext = filenameHint?.split(".").pop()?.toLowerCase() || "";
    if (ext === "pptx") {
      return {
        mediaType: "DOCUMENT",
        format: "pptx",
        mimeType: PPTX_MIME,
        extension: ".pptx",
      };
    }
    if (ext === "docx") {
      return {
        mediaType: "DOCUMENT",
        format: "docx",
        mimeType: DOCX_MIME,
        extension: ".docx",
      };
    }
  }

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

  // WebP: RIFF....WEBP  |  WAV: RIFF....WAVE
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
  if (
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WAVE"
  ) {
    return {
      mediaType: "AUDIO",
      format: "wav",
      mimeType: "audio/wav",
      extension: ".wav",
    };
  }

  // OGG: OggS
  if (buf.toString("ascii", 0, 4) === "OggS") {
    return {
      mediaType: "AUDIO",
      format: "ogg",
      mimeType: "audio/ogg",
      extension: ".ogg",
    };
  }

  // FLAC: fLaC
  if (buf.toString("ascii", 0, 4) === "fLaC") {
    return {
      mediaType: "AUDIO",
      format: "flac",
      mimeType: "audio/flac",
      extension: ".flac",
    };
  }

  // MP3: ID3 tag or MPEG ADTS/frame sync (avoid matching 0xFF 0xF1 AAC unless mp3 hint)
  if (
    buf.toString("ascii", 0, 3) === "ID3" ||
    (buf[0] === 0xff && (buf[1] === 0xfb || buf[1] === 0xf3 || buf[1] === 0xf2))
  ) {
    return {
      mediaType: "AUDIO",
      format: "mp3",
      mimeType: "audio/mpeg",
      extension: ".mp3",
    };
  }

  // ISO BMFF (M4A / MP4 / MOV): ....ftyp<brand>
  if (buf.toString("ascii", 4, 8) === "ftyp") {
    const brand = buf.toString("ascii", 8, 12);
    if (brand === "M4A ") {
      return {
        mediaType: "AUDIO",
        format: "m4a",
        mimeType: "audio/mp4",
        extension: ".m4a",
      };
    }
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

/**
 * Verifies the inner OOXML archive structure so arbitrary .zip files renamed to
 * .docx/.pptx are rejected during upload completion.
 */
export async function detectOoxmlArchiveSignature(
  buf: Buffer
): Promise<DetectedMediaInfo | null> {
  try {
    const zip = await JSZip.loadAsync(buf);
    if (zip.file("word/document.xml")) {
      return {
        mediaType: "DOCUMENT",
        format: "docx",
        mimeType: DOCX_MIME,
        extension: ".docx",
      };
    }
    if (zip.file("ppt/presentation.xml")) {
      return {
        mediaType: "DOCUMENT",
        format: "pptx",
        mimeType: PPTX_MIME,
        extension: ".pptx",
      };
    }
  } catch {
    return null;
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
  "application/pdf",
  DOCX_MIME,
  PPTX_MIME,
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/x-m4a",
  "audio/ogg",
  "audio/flac",
  "audio/x-flac",
]);

export function sanitizeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() || "upload";
  return base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 140) || "upload";
}
