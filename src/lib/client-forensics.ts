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
