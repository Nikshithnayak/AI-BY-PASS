export interface UnicodeInspectionResult {
  cleaned: string;
  zeroWidthCount: number;
  unicodeTagCount: number;
  homoglyphCount: number;
  examples: string[];
}

export interface VideoAtomFinding {
  id: string;
  label: string;
  severity: "high" | "medium" | "info";
  detail: string;
}

export interface VideoContainerInspection {
  fileName: string;
  format: "MP4 / MOV" | "WebM / MKV" | "Unknown";
  sizeBytes: number;
  scannedBytes: number;
  majorBrand: string | null;
  findings: VideoAtomFinding[];
}

const HOMOGLYPH_MAP: Record<string, string> = {
  "\u0410": "A",
  "\u0412": "B",
  "\u0415": "E",
  "\u041A": "K",
  "\u041C": "M",
  "\u041D": "H",
  "\u041E": "O",
  "\u0420": "P",
  "\u0421": "C",
  "\u0422": "T",
  "\u0425": "X",
  "\u0430": "a",
  "\u0435": "e",
  "\u043E": "o",
  "\u0440": "p",
  "\u0441": "c",
  "\u0443": "y",
  "\u0445": "x",
};

const INVISIBLE_RE =
  /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u00AD\u202F]/;

export function inspectUnicodeText(input: string): UnicodeInspectionResult {
  let zeroWidthCount = 0;
  let unicodeTagCount = 0;
  let homoglyphCount = 0;
  const examples: string[] = [];

  let cleaned = "";
  for (const ch of input) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0xe0000 && cp <= 0xe007f) {
      unicodeTagCount++;
      if (examples.length < 12) examples.push(`U+${cp.toString(16).toUpperCase()} (Tag)`);
      continue;
    }
    if (INVISIBLE_RE.test(ch)) {
      zeroWidthCount++;
      if (examples.length < 12) {
        examples.push(`U+${cp.toString(16).toUpperCase()} (Invisible)`);
      }
      continue;
    }
    if (HOMOGLYPH_MAP[ch]) {
      homoglyphCount++;
      if (examples.length < 12) {
        examples.push(`U+${cp.toString(16).toUpperCase()} "${ch}" -> "${HOMOGLYPH_MAP[ch]}"`);
      }
      cleaned += HOMOGLYPH_MAP[ch];
      continue;
    }
    cleaned += ch;
  }

  return { cleaned, zeroWidthCount, unicodeTagCount, homoglyphCount, examples };
}

function readUint32BE(b: Uint8Array, offset: number): number {
  return (
    ((b[offset] << 24) >>> 0) +
    (b[offset + 1] << 16) +
    (b[offset + 2] << 8) +
    b[offset + 3]
  );
}

function extractPrintableAscii(b: Uint8Array, start: number, end: number): string {
  const limit = Math.min(end, start + 65_536);
  let out = "";
  for (let i = start; i < limit; i++) {
    const c = b[i];
    out += c >= 32 && c <= 126 ? String.fromCharCode(c) : " ";
  }
  return out.replace(/\s+/g, " ").trim();
}

const VIDEO_SIGNAL_RE =
  /(c2pa|jumbf|com\.apple\.quicktime|location|gps|sora|veo|runway|kling|pika|openai|google|lavf|ffmpeg|handbrake|x264|x265|com\.android\.version|encoder|creation_time|ai[-_ ]?generated)/gi;

function scanIsoBoxes(
  b: Uint8Array,
  startOffset: number,
  endOffset: number,
  findings: VideoAtomFinding[],
  depth = 0
): void {
  if (depth > 4) return;
  let offset = startOffset;
  const containers = new Set(["moov", "udta", "meta", "trak", "mdia", "ilst"]);

  while (offset + 8 <= endOffset && findings.length < 24) {
    const size32 = readUint32BE(b, offset);
    const boxType = String.fromCharCode(
      b[offset + 4],
      b[offset + 5],
      b[offset + 6],
      b[offset + 7]
    );
    if (!/^[\x20-\x7e]{4}$/.test(boxType)) break;

    let headerSize = 8;
    let boxSize = size32;
    if (size32 === 1 && offset + 16 <= endOffset) {
      const hi = readUint32BE(b, offset + 8);
      const lo = readUint32BE(b, offset + 12);
      boxSize = hi * 2 ** 32 + lo;
      headerSize = 16;
    } else if (size32 === 0) {
      boxSize = endOffset - offset;
    }

    if (boxSize < headerSize || offset + boxSize > endOffset) break;

    const payloadStart = offset + headerSize;
    const payloadEnd = offset + boxSize;

    if (boxType === "uuid" || boxType === "c2pa" || boxType === "jumb") {
      const sample = extractPrintableAscii(b, payloadStart, payloadEnd).slice(0, 180);
      findings.push({
        id: `${boxType}-${offset}-${findings.length}`,
        label: `ISO BMFF ${boxType} provenance / custom box (${boxSize} bytes)`,
        severity: "high",
        detail: sample || "Custom binary UUID / JUMBF C2PA container atom detected.",
      });
    } else if (boxType === "udta" || boxType === "meta" || boxType === "XMP_") {
      const sample = extractPrintableAscii(b, payloadStart, payloadEnd);
      const matches = Array.from(new Set(sample.match(VIDEO_SIGNAL_RE) || [])).slice(0, 6);
      findings.push({
        id: `${boxType}-${offset}-${findings.length}`,
        label: `Container ${boxType} metadata atom (${boxSize} bytes)`,
        severity: matches.length > 0 ? "high" : "medium",
        detail:
          matches.length > 0
            ? `Matched tags: ${matches.join(", ")} · ${sample.slice(0, 140)}`
            : sample.slice(0, 160) || "Container metadata atom present.",
      });
    }

    if (containers.has(boxType)) {
      const childStart = boxType === "meta" ? payloadStart + 4 : payloadStart;
      if (childStart < payloadEnd) {
        scanIsoBoxes(b, childStart, payloadEnd, findings, depth + 1);
      }
    }

    offset += boxSize;
  }
}

export function inspectVideoContainerSlices(
  headBytes: Uint8Array,
  tailBytes: Uint8Array | null,
  fileName: string,
  totalSizeBytes: number
): VideoContainerInspection {
  const scannedBytes = headBytes.length + (tailBytes?.length ?? 0);
  const findings: VideoAtomFinding[] = [];

  const isIso =
    headBytes.length >= 12 &&
    String.fromCharCode(headBytes[4], headBytes[5], headBytes[6], headBytes[7]) === "ftyp";
  const isWebm =
    headBytes.length >= 4 &&
    headBytes[0] === 0x1a &&
    headBytes[1] === 0x45 &&
    headBytes[2] === 0xdf &&
    headBytes[3] === 0xa3;

  if (isIso) {
    const majorBrand = String.fromCharCode(
      headBytes[8],
      headBytes[9],
      headBytes[10],
      headBytes[11]
    ).trim();

    scanIsoBoxes(headBytes, 0, headBytes.length, findings, 0);

    const combinedAscii =
      extractPrintableAscii(headBytes, 0, headBytes.length) +
      " " +
      (tailBytes ? extractPrintableAscii(tailBytes, 0, tailBytes.length) : "");

    const tagMatches = Array.from(new Set(combinedAscii.match(VIDEO_SIGNAL_RE) || []));
    if (tagMatches.length > 0 && findings.length === 0) {
      findings.push({
        id: "ascii-signals",
        label: "Encoder / provenance strings detected in header or tail atoms",
        severity: "high",
        detail: `Matched container strings: ${tagMatches.slice(0, 10).join(", ")}`,
      });
    } else if (tagMatches.length > 0) {
      findings.push({
        id: "matched-keywords",
        label: "Detected encoder & generator markers",
        severity: "medium",
        detail: tagMatches.slice(0, 12).join(", "),
      });
    }

    return {
      fileName,
      format: "MP4 / MOV",
      sizeBytes: totalSizeBytes,
      scannedBytes,
      majorBrand,
      findings,
    };
  }

  if (isWebm) {
    const text = extractPrintableAscii(headBytes, 0, headBytes.length);
    const matches = Array.from(new Set(text.match(VIDEO_SIGNAL_RE) || []));
    if (matches.length > 0) {
      findings.push({
        id: "webm-tags",
        label: "WebM MuxingApp / WritingApp or generator strings",
        severity: "high",
        detail: matches.slice(0, 10).join(", "),
      });
    }
    return {
      fileName,
      format: "WebM / MKV",
      sizeBytes: totalSizeBytes,
      scannedBytes,
      majorBrand: "webm",
      findings,
    };
  }

  return {
    fileName,
    format: "Unknown",
    sizeBytes: totalSizeBytes,
    scannedBytes,
    majorBrand: null,
    findings: [
      {
        id: "unknown-video",
        label: "Unrecognized video header",
        severity: "info",
        detail:
          "Browser header checker supports MP4, MOV (ISO BMFF), and WebM containers. Use AI Content Remover Studio for full FFmpeg ffprobe & SEI NALU inspection.",
      },
    ],
  };
}

export interface ChunkFinding {
  id: string;
  label: string;
  severity: "high" | "medium" | "info";
  detail: string;
}

export interface ImageInspectionResult {
  fileName: string;
  format: "PNG" | "JPEG" | "WebP" | "Unknown";
  sizeBytes: number;
  width: number | null;
  height: number | null;
  findings: ChunkFinding[];
}

function readUint16BE(b: Uint8Array, offset: number): number {
  return (b[offset] << 8) + b[offset + 1];
}

function readUint32LE(b: Uint8Array, offset: number): number {
  return (
    (b[offset] +
      (b[offset + 1] << 8) +
      (b[offset + 2] << 16) +
      ((b[offset + 3] << 24) >>> 0)) >>>
    0
  );
}

function decodeAscii(b: Uint8Array, start: number, end: number): string {
  const slice = b.subarray(start, Math.min(end, start + 500));
  let out = "";
  for (let i = 0; i < slice.length; i++) {
    const c = slice[i];
    out += c >= 32 && c <= 126 ? String.fromCharCode(c) : c === 0 ? " " : "";
  }
  return out.trim();
}

function isAiMetadataKeyword(text: string): boolean {
  return /(c2pa|jumbf|comfyui|parameters|prompt|workflow|stable\s*diffusion|midjourney|dall-e|openai|gemini|firefly|adobe|photoshop|trainedalgorithmicmedia|digitalSourceType|chatgpt|flux)/i.test(
    text
  );
}

function inspectPngBytes(b: Uint8Array, fileName: string): ImageInspectionResult {
  const findings: ChunkFinding[] = [];
  let width: number | null = null;
  let height: number | null = null;
  let offset = 8;

  while (offset + 12 <= b.length) {
    const len = readUint32BE(b, offset);
    const type = String.fromCharCode(b[offset + 4], b[offset + 5], b[offset + 6], b[offset + 7]);
    const dataStart = offset + 8;
    const dataEnd = dataStart + len;
    if (dataEnd > b.length) break;

    if (type === "IHDR" && len >= 8) {
      width = readUint32BE(b, dataStart);
      height = readUint32BE(b, dataStart + 4);
    } else if (type === "tEXt" || type === "iTXt" || type === "zTXt") {
      const sample = decodeAscii(b, dataStart, dataEnd);
      const aiMatch = isAiMetadataKeyword(sample);
      findings.push({
        id: `${type}-${offset}`,
        label: `PNG ${type} text chunk (${len} bytes)`,
        severity: aiMatch ? "high" : "medium",
        detail: sample.slice(0, 220) || "Embedded PNG keyword/value metadata",
      });
    } else if (type === "eXIf" || type === "caBX" || type === "c2pa" || type === "jumb") {
      findings.push({
        id: `${type}-${offset}`,
        label: `PNG ${type} provenance / EXIF chunk (${len} bytes)`,
        severity: "high",
        detail:
          type === "caBX" || type === "c2pa" || type === "jumb"
            ? "Embedded C2PA / JUMBF provenance manifest box detected"
            : "Embedded binary EXIF metadata block detected",
      });
    } else if (type === "pHYs" || type === "iCCP") {
      findings.push({
        id: `${type}-${offset}`,
        label: `PNG ${type} profile chunk (${len} bytes)`,
        severity: "info",
        detail: type === "iCCP" ? "ICC color profile header" : "Physical pixel density chunk",
      });
    }

    offset = dataEnd + 4;
    if (type === "IEND") break;
  }

  return { fileName, format: "PNG", sizeBytes: b.length, width, height, findings };
}

function inspectJpegBytes(b: Uint8Array, fileName: string): ImageInspectionResult {
  const findings: ChunkFinding[] = [];
  let width: number | null = null;
  let height: number | null = null;
  let offset = 2;

  while (offset + 4 <= b.length) {
    if (b[offset] !== 0xff) break;
    while (offset < b.length && b[offset] === 0xff) offset++;
    if (offset >= b.length) break;
    const marker = b[offset++];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > b.length) break;
    const segLen = readUint16BE(b, offset);
    if (segLen < 2 || offset + segLen > b.length) break;
    const payloadStart = offset + 2;
    const payloadEnd = offset + segLen;

    if ((marker === 0xc0 || marker === 0xc2) && segLen >= 7) {
      height = readUint16BE(b, payloadStart + 1);
      width = readUint16BE(b, payloadStart + 3);
    } else if (marker === 0xe1) {
      const header = decodeAscii(b, payloadStart, Math.min(payloadEnd, payloadStart + 260));
      const aiMatch = isAiMetadataKeyword(header);
      findings.push({
        id: `APP1-${offset}`,
        label: `JPEG APP1 (${header.startsWith("Exif") ? "EXIF" : "XMP / IPTC / DigitalSourceType"})`,
        severity: aiMatch || header.includes("xmp") ? "high" : "medium",
        detail: header.slice(0, 200) || "APP1 camera/software metadata segment",
      });
    } else if (marker === 0xeb) {
      const header = decodeAscii(b, payloadStart, payloadEnd);
      findings.push({
        id: `APP11-${offset}`,
        label: `JPEG APP11 (${segLen - 2} bytes)`,
        severity: "high",
        detail: isAiMetadataKeyword(header)
          ? `JUMBF / C2PA Content Credentials segment detected: ${header.slice(0, 140)}`
          : "JPEG APP11 extension / JUMBF container segment",
      });
    } else if (marker === 0xed || marker === 0xfe) {
      const sample = decodeAscii(b, payloadStart, payloadEnd);
      findings.push({
        id: `SEG-${marker}-${offset}`,
        label: marker === 0xfe ? "JPEG COM Comment Segment" : "JPEG APP13 IPTC Segment",
        severity: isAiMetadataKeyword(sample) ? "high" : "medium",
        detail: sample.slice(0, 180) || "Embedded IPTC / creator comment bytes",
      });
    }

    offset = payloadEnd;
  }

  return { fileName, format: "JPEG", sizeBytes: b.length, width, height, findings };
}

function inspectWebpBytes(b: Uint8Array, fileName: string): ImageInspectionResult {
  const findings: ChunkFinding[] = [];
  let offset = 12;

  while (offset + 8 <= b.length) {
    const fourCC = String.fromCharCode(b[offset], b[offset + 1], b[offset + 2], b[offset + 3]);
    const size = readUint32LE(b, offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + size;
    if (dataEnd > b.length) break;

    if (fourCC === "EXIF" || fourCC === "XMP " || fourCC === "C2PA" || fourCC === "JUMD") {
      const sample = decodeAscii(b, dataStart, dataEnd);
      findings.push({
        id: `${fourCC}-${offset}`,
        label: `WebP ${fourCC.trim()} chunk (${size} bytes)`,
        severity:
          fourCC === "XMP " || fourCC === "C2PA" || fourCC === "JUMD" || isAiMetadataKeyword(sample)
            ? "high"
            : "medium",
        detail: sample.slice(0, 180) || "Embedded metadata/provenance RIFF chunk",
      });
    } else if (fourCC === "ICCP") {
      findings.push({
        id: `${fourCC}-${offset}`,
        label: `WebP ICCP color profile (${size} bytes)`,
        severity: "info",
        detail: "Embedded ICC color profile chunk",
      });
    }

    offset = dataEnd + (size % 2);
  }

  return { fileName, format: "WebP", sizeBytes: b.length, width: null, height: null, findings };
}

export function inspectImageBytes(b: Uint8Array, fileName: string): ImageInspectionResult {
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return inspectPngBytes(b, fileName);
  }
  if (b.length >= 2 && b[0] === 0xff && b[1] === 0xd8) {
    return inspectJpegBytes(b, fileName);
  }
  if (
    b.length >= 12 &&
    String.fromCharCode(b[0], b[1], b[2], b[3]) === "RIFF" &&
    String.fromCharCode(b[8], b[9], b[10], b[11]) === "WEBP"
  ) {
    return inspectWebpBytes(b, fileName);
  }
  return {
    fileName,
    format: "Unknown",
    sizeBytes: b.length,
    width: null,
    height: null,
    findings: [
      {
        id: "unknown",
        label: "Format notice",
        severity: "info",
        detail:
          "Browser image inspector parses PNG, JPEG, and WebP headers. For MP4, MOV, audio, PDF, DOCX, and PPTX binaries, inspect or clean directly in the studio.",
      },
    ],
  };
}

export interface UnifiedMediaInspection {
  kind: "image" | "video" | "unknown";
  fileName: string;
  format: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  majorBrand?: string | null;
  findings: ChunkFinding[];
}

export async function inspectBrowserMediaFile(file: File): Promise<UnifiedMediaInspection> {
  const lower = file.name.toLowerCase();
  const isVideoHint =
    file.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv)$/i.test(lower);

  if (isVideoHint) {
    const sliceBytes = 524_288;
    const headBuf = new Uint8Array(
      await file.slice(0, Math.min(file.size, sliceBytes)).arrayBuffer()
    );
    const tailBuf =
      file.size > sliceBytes
        ? new Uint8Array(
            await file.slice(Math.max(0, file.size - sliceBytes), file.size).arrayBuffer()
          )
        : null;
    const vid = inspectVideoContainerSlices(headBuf, tailBuf, file.name, file.size);
    return {
      kind: vid.format === "Unknown" ? "unknown" : "video",
      fileName: vid.fileName,
      format: vid.format,
      sizeBytes: vid.sizeBytes,
      width: null,
      height: null,
      majorBrand: vid.majorBrand,
      findings: vid.findings,
    };
  }

  const head = new Uint8Array(await file.slice(0, Math.min(file.size, 12)).arrayBuffer());
  const looksVideoMagic =
    (head.length >= 8 &&
      String.fromCharCode(head[4], head[5], head[6], head[7]) === "ftyp") ||
    (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3);

  if (looksVideoMagic) {
    const sliceBytes = 524_288;
    const headBuf = new Uint8Array(
      await file.slice(0, Math.min(file.size, sliceBytes)).arrayBuffer()
    );
    const tailBuf =
      file.size > sliceBytes
        ? new Uint8Array(
            await file.slice(Math.max(0, file.size - sliceBytes), file.size).arrayBuffer()
          )
        : null;
    const vid = inspectVideoContainerSlices(headBuf, tailBuf, file.name, file.size);
    return {
      kind: "video",
      fileName: vid.fileName,
      format: vid.format,
      sizeBytes: vid.sizeBytes,
      width: null,
      height: null,
      majorBrand: vid.majorBrand,
      findings: vid.findings,
    };
  }

  const buf = new Uint8Array(await file.arrayBuffer());
  const img = inspectImageBytes(buf, file.name);
  return {
    kind: img.format === "Unknown" ? "unknown" : "image",
    fileName: img.fileName,
    format: img.format,
    sizeBytes: img.sizeBytes,
    width: img.width,
    height: img.height,
    findings: img.findings,
  };
}
