import { spawn } from "node:child_process";
import zlib from "node:zlib";
import exifr from "exifr";
import { env } from "@/lib/env";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

export type ProvenanceStatus =
  | "credential_absent"
  | "credential_present_unverified"
  | "credential_present_valid"
  | "credential_present_invalid"
  | "verification_unavailable";

export interface MetadataFieldItem {
  category: "EXIF" | "GPS" | "IPTC" | "XMP" | "PNG_CHUNK" | "JPEG_SEGMENT" | "CONTAINER" | "C2PA" | "TECHNICAL";
  key: string;
  value: string;
  sensitivity: RiskLevel;
  removable: boolean;
  reason?: string;
}

export interface ProvenanceInspection {
  status: ProvenanceStatus;
  manifestPresent: boolean;
  generatorDetected: string | null;
  assertions: string[];
  disclosures: string[];
}

export interface MediaMetadataInspection {
  mediaType: "IMAGE" | "VIDEO" | "DOCUMENT" | "AUDIO";
  format: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  fps: number | null;
  codec: string | null;
  hasAudio: boolean | null;
  riskLevel: RiskLevel;
  fields: MetadataFieldItem[];
  sensitiveFields: MetadataFieldItem[];
  aiTags: MetadataFieldItem[];
  summary: {
    totalFields: number;
    sensitiveCount: number;
    aiTagCount: number;
    aiRiskScore: number;
    hasGps: boolean;
    hasExif: boolean;
    hasXmp: boolean;
    hasIptc: boolean;
    hasC2pa: boolean;
    categories: Record<string, number>;
  };
  provenance: ProvenanceInspection;
  rawMetadata: Record<string, unknown>;
}

const HIGH_SENSITIVITY_KEYS = [
  "gps",
  "latitude",
  "longitude",
  "altitude",
  "location",
  "serial",
  "bodyserialnumber",
  "lensserialnumber",
  "cameraownername",
  "owner",
  "artist",
  "creator",
  "author",
  "copyright",
  "email",
  "by-line",
];

const AI_MARKER_KEYS = [
  "parameters",
  "prompt",
  "workflow",
  "generation",
  "seed",
  "cfg",
  "sampler",
  "checkpoint",
  "model",
  "negative prompt",
  "midjourney",
  "comfy",
  "stable diffusion",
  "automatic1111",
  "dall-e",
  "openai",
  "firefly",
  "sora",
  "runway",
  "veo",
  "imagen",
  "flux",
  "kling",
  "luma",
  "pika",
  "minimax",
  "hailuo",
  "seedance",
  "meta ai",
  "c2pa",
  "digitalcapture",
  "trainedalgorithmicmedia",
  "elevenlabs",
  "suno",
  "udio",
  "murf",
  "playht",
  "descript",
  "lavf",
];

const KNOWN_AI_GENERATORS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /openai|dall-e|chatgpt|gpt-image|sora/i, label: "OpenAI" },
  { pattern: /elevenlabs/i, label: "ElevenLabs" },
  { pattern: /suno/i, label: "Suno AI" },
  { pattern: /udio/i, label: "Udio" },
  { pattern: /murf|play\.?ht/i, label: "AI Voice Generator" },
  { pattern: /adobe\s*firefly|firefly/i, label: "Adobe Firefly" },
  { pattern: /midjourney/i, label: "Midjourney" },
  { pattern: /comfyui/i, label: "ComfyUI" },
  { pattern: /automatic1111|stable\s*diffusion|sdxl|flux/i, label: "Stable Diffusion / Flux" },
  { pattern: /google|imagen|veo|gemini/i, label: "Google AI" },
  { pattern: /runway|gen-2|gen-3/i, label: "Runway" },
  { pattern: /kling/i, label: "Kling AI" },
  { pattern: /luma|dream\s*machine/i, label: "Luma Dream Machine" },
  { pattern: /pika/i, label: "Pika" },
  { pattern: /minimax|hailuo/i, label: "Hailuo / MiniMax" },
  { pattern: /seedance|bytedance/i, label: "Seedance" },
  { pattern: /meta\s*ai/i, label: "Meta AI" },
  { pattern: /novelai/i, label: "NovelAI" },
  { pattern: /black\s*forest\s*labs/i, label: "Black Forest Labs" },
];

function formatValue(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (val instanceof Date) return val.toISOString();
  if (Buffer.isBuffer(val)) return `<binary ${val.length} bytes>`;
  if (Array.isArray(val)) return val.map(formatValue).join(", ").slice(0, 500);
  if (typeof val === "object") {
    try {
      return JSON.stringify(val).slice(0, 800);
    } catch {
      return "[Object]";
    }
  }
  return String(val).slice(0, 800);
}

function classifyField(
  key: string,
  value: string,
  category: MetadataFieldItem["category"]
): { sensitivity: RiskLevel; isAiTag: boolean; reason?: string } {
  const lowerKey = key.toLowerCase();
  const lowerVal = value.toLowerCase();

  if (
    category === "GPS" ||
    HIGH_SENSITIVITY_KEYS.some((k) => lowerKey.includes(k)) ||
    lowerKey.includes("quicktime.location")
  ) {
    return {
      sensitivity: "HIGH",
      isAiTag: false,
      reason: "May reveal precise location, device identity, or personal identity",
    };
  }

  const matchesAi =
    AI_MARKER_KEYS.some((k) => lowerKey.includes(k) || lowerVal.includes(k)) ||
    category === "C2PA";

  if (matchesAi) {
    return {
      sensitivity: "MEDIUM",
      isAiTag: true,
      reason: "Contains AI generation parameters, prompt/workflow, or provenance marker",
    };
  }

  if (
    category === "EXIF" ||
    category === "IPTC" ||
    category === "XMP" ||
    category === "PNG_CHUNK" ||
    category === "JPEG_SEGMENT"
  ) {
    if (
      /make|model|software|date|time|comment|description|encoder|handler/i.test(
        lowerKey
      )
    ) {
      return {
        sensitivity: "MEDIUM",
        isAiTag: false,
        reason: "Reveals capture device, timestamp, or software pipeline",
      };
    }
  }

  return { sensitivity: "LOW", isAiTag: false };
}

function detectGeneratorFromText(texts: string[]): string | null {
  const joined = texts.join("\n");
  for (const entry of KNOWN_AI_GENERATORS) {
    if (entry.pattern.test(joined)) {
      return entry.label;
    }
  }
  return null;
}

function parsePngChunks(buf: Buffer): {
  fields: MetadataFieldItem[];
  exifBuffer: Buffer | null;
  c2paPayloads: Buffer[];
  rawChunks: Array<{ type: string; key?: string; value?: string; length: number }>;
} {
  const fields: MetadataFieldItem[] = [];
  const c2paPayloads: Buffer[] = [];
  const rawChunks: Array<{ type: string; key?: string; value?: string; length: number }> = [];
  let exifBuffer: Buffer | null = null;

  let offset = 8; // skip PNG signature
  while (offset + 12 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buf.length) break;
    const data = buf.subarray(dataStart, dataEnd);

    if (type === "tEXt") {
      const nul = data.indexOf(0);
      if (nul > 0) {
        const key = data.subarray(0, nul).toString("latin1");
        const val = data.subarray(nul + 1).toString("utf8");
        const cls = classifyField(key, val, "PNG_CHUNK");
        fields.push({
          category: "PNG_CHUNK",
          key: `PNG:tEXt:${key}`,
          value: val.slice(0, 1200),
          sensitivity: cls.sensitivity,
          removable: true,
          reason: cls.reason,
        });
        rawChunks.push({ type, key, value: val.slice(0, 2000), length });
      }
    } else if (type === "zTXt") {
      const nul = data.indexOf(0);
      if (nul > 0 && nul + 2 <= data.length) {
        const key = data.subarray(0, nul).toString("latin1");
        let val = "<compressed data>";
        try {
          val = zlib.inflateSync(data.subarray(nul + 2)).toString("utf8");
        } catch {
          // ignore corrupted zTXt
        }
        const cls = classifyField(key, val, "PNG_CHUNK");
        fields.push({
          category: "PNG_CHUNK",
          key: `PNG:zTXt:${key}`,
          value: val.slice(0, 1200),
          sensitivity: cls.sensitivity,
          removable: true,
          reason: cls.reason,
        });
        rawChunks.push({ type, key, value: val.slice(0, 2000), length });
      }
    } else if (type === "iTXt") {
      const nul1 = data.indexOf(0);
      if (nul1 > 0 && nul1 + 3 < data.length) {
        const key = data.subarray(0, nul1).toString("latin1");
        const compFlag = data[nul1 + 1];
        const nul2 = data.indexOf(0, nul1 + 3);
        const nul3 = nul2 >= 0 ? data.indexOf(0, nul2 + 1) : -1;
        const textStart = nul3 >= 0 ? nul3 + 1 : nul1 + 3;
        let val = "";
        try {
          const textSlice = data.subarray(textStart);
          val =
            compFlag === 1
              ? zlib.inflateSync(textSlice).toString("utf8")
              : textSlice.toString("utf8");
        } catch {
          val = data.subarray(textStart).toString("utf8");
        }
        const category = key.toLowerCase().includes("xmp") ? "XMP" : "PNG_CHUNK";
        const cls = classifyField(key, val, category);
        fields.push({
          category,
          key: `PNG:iTXt:${key}`,
          value: val.slice(0, 1200),
          sensitivity: cls.sensitivity,
          removable: true,
          reason: cls.reason,
        });
        rawChunks.push({ type, key, value: val.slice(0, 2000), length });
      }
    } else if (type === "eXIf") {
      exifBuffer = data;
      rawChunks.push({ type, length });
    } else if (type === "caBX") {
      c2paPayloads.push(data);
      rawChunks.push({ type, length });
    }

    offset = dataEnd + 4; // skip CRC
    if (type === "IEND") break;
  }

  return { fields, exifBuffer, c2paPayloads, rawChunks };
}

function parseJpegSegments(buf: Buffer): {
  fields: MetadataFieldItem[];
  c2paPayloads: Buffer[];
  segments: Array<{ marker: string; length: number; preview?: string }>;
} {
  const fields: MetadataFieldItem[] = [];
  const c2paPayloads: Buffer[] = [];
  const segments: Array<{ marker: string; length: number; preview?: string }> = [];

  let offset = 2; // skip FF D8
  while (offset + 4 <= buf.length) {
    if (buf[offset] !== 0xff) break;
    const marker = buf[offset + 1];
    if (marker === 0xda || marker === 0xd9) break; // SOS or EOI
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const segLen = buf.readUInt16BE(offset + 2);
    if (segLen < 2 || offset + 2 + segLen > buf.length) break;
    const payload = buf.subarray(offset + 4, offset + 2 + segLen);

    if (marker === 0xfe) {
      const comment = payload.toString("utf8").replace(/\0+$/, "");
      const cls = classifyField("JPEG_COM", comment, "JPEG_SEGMENT");
      fields.push({
        category: "JPEG_SEGMENT",
        key: "JPEG:COM",
        value: comment.slice(0, 1200),
        sensitivity: cls.sensitivity,
        removable: true,
        reason: cls.reason,
      });
      segments.push({ marker: "COM", length: segLen, preview: comment.slice(0, 300) });
    } else if (marker === 0xeb) {
      // APP11 - JUMBF / C2PA container
      const header = payload.subarray(0, 32).toString("latin1");
      if (header.includes("JP") || payload.includes(Buffer.from("c2pa")) || payload.includes(Buffer.from("jumb"))) {
        c2paPayloads.push(payload);
      }
      segments.push({ marker: "APP11", length: segLen });
    } else if (marker >= 0xe1 && marker <= 0xef) {
      const name = `APP${marker - 0xe0}`;
      if (marker === 0xe1 && payload.subarray(0, 29).toString("ascii").includes("ns.adobe.com/xap")) {
        const xmpText = payload.toString("utf8");
        const cls = classifyField("XMP", xmpText, "XMP");
        fields.push({
          category: "XMP",
          key: "JPEG:APP1:XMP",
          value: xmpText.slice(0, 1200),
          sensitivity: cls.sensitivity,
          removable: true,
          reason: cls.reason,
        });
      }
      segments.push({ marker: name, length: segLen });
    }

    offset += 2 + segLen;
  }

  return { fields, c2paPayloads, segments };
}

function parseWebpChunks(buf: Buffer): {
  fields: MetadataFieldItem[];
  c2paPayloads: Buffer[];
  chunks: string[];
} {
  const fields: MetadataFieldItem[] = [];
  const c2paPayloads: Buffer[] = [];
  const chunks: string[] = [];

  let offset = 12;
  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString("ascii", offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = Math.min(buf.length, dataStart + size);
    const payload = buf.subarray(dataStart, dataEnd);
    chunks.push(chunkId);

    if (chunkId === "XMP ") {
      const text = payload.toString("utf8");
      const cls = classifyField("WebP:XMP", text, "XMP");
      fields.push({
        category: "XMP",
        key: "WebP:XMP",
        value: text.slice(0, 1200),
        sensitivity: cls.sensitivity,
        removable: true,
        reason: cls.reason,
      });
    } else if (chunkId === "C2PA" || payload.includes(Buffer.from("c2pa"))) {
      c2paPayloads.push(payload);
    }

    offset = dataStart + size + (size % 2);
  }

  return { fields, c2paPayloads, chunks };
}

function inspectC2paPayloads(
  payloads: Buffer[],
  extraTexts: string[]
): ProvenanceInspection {
  const combinedText = [
    ...payloads.map((b) => b.toString("utf8").replace(/[^\x20-\x7E]+/g, " ")),
    ...extraTexts,
  ].join(" ");

  const hasC2paSignature =
    payloads.length > 0 ||
    /\bc2pa\b|c2pa\.assertions|c2pa\.claim|trainedAlgorithmicMedia|dcterms:provenance/i.test(
      combinedText
    );

  if (!hasC2paSignature) {
    return {
      status: "credential_absent",
      manifestPresent: false,
      generatorDetected: detectGeneratorFromText(extraTexts),
      assertions: [],
      disclosures: [
        "No C2PA Content Credentials manifest was found in this file.",
        "Absence of Content Credentials does not confirm whether media is human-captured or AI-generated.",
      ],
    };
  }

  const assertions: string[] = [];
  const knownAssertions = [
    "c2pa.actions",
    "c2pa.claim",
    "c2pa.hash.data",
    "stds.schema-org.CreativeWork",
    "stds.iptc",
    "trainedAlgorithmicMedia",
    "digitalCapture",
  ];
  for (const a of knownAssertions) {
    if (combinedText.toLowerCase().includes(a.toLowerCase())) {
      assertions.push(a);
    }
  }

  const hasJumbfMarkers = payloads.some(
    (p) => p.includes(Buffer.from("jumb")) || p.includes(Buffer.from("c2pa"))
  );
  const validStructure = payloads.length === 0 || (hasJumbfMarkers && payloads.some((p) => p.length >= 32));
  const generatorDetected = detectGeneratorFromText([combinedText]);

  if (!validStructure) {
    return {
      status: "credential_present_invalid",
      manifestPresent: true,
      generatorDetected,
      assertions,
      disclosures: [
        "A C2PA marker was detected, but the JUMBF manifest container appears malformed or truncated.",
      ],
    };
  }

  return {
    status: "credential_present_unverified",
    manifestPresent: true,
    generatorDetected,
    assertions,
    disclosures: [
      "C2PA Content Credentials metadata is embedded in this file.",
      "Cryptographic certificate chain verification requires a live trust-anchor store (c2patool/X.509 trust list), so signature validity is reported honestly as unverified.",
      "Re-encoding pixels, resizing, or stripping metadata removes embedded C2PA manifests because cryptographic hashes bind to the exact byte stream.",
    ],
  };
}

function scanIsoBmffBoxes(buf: Buffer): {
  boxes: string[];
  c2paPayloads: Buffer[];
} {
  const boxes: string[] = [];
  const c2paPayloads: Buffer[] = [];
  const maxScan = Math.min(buf.length, 16 * 1024 * 1024);

  function walk(start: number, end: number, depth: number) {
    if (depth > 4) return;
    let offset = start;
    while (offset + 8 <= end) {
      let size = buf.readUInt32BE(offset);
      const type = buf.toString("ascii", offset + 4, offset + 8);
      let headerSize = 8;
      if (size === 1 && offset + 16 <= end) {
        const hi = buf.readUInt32BE(offset + 8);
        const lo = buf.readUInt32BE(offset + 12);
        size = hi * 2 ** 32 + lo;
        headerSize = 16;
      } else if (size === 0) {
        size = end - offset;
      }
      if (size < headerSize || offset + size > end) break;

      boxes.push(type);
      const payload = buf.subarray(offset + headerSize, offset + size);

      if (
        type === "jumb" ||
        type === "c2pa" ||
        (type === "uuid" &&
          (payload.includes(Buffer.from("c2pa")) ||
            payload.includes(Buffer.from("jumb"))))
      ) {
        c2paPayloads.push(payload.subarray(0, Math.min(payload.length, 262144)));
      }

      if (["moov", "udta", "meta", "ilst"].includes(type)) {
        const innerOffset = type === "meta" ? offset + headerSize + 4 : offset + headerSize;
        if (innerOffset < offset + size) {
          walk(innerOffset, offset + size, depth + 1);
        }
      }

      offset += size;
    }
  }

  walk(0, maxScan, 0);
  return { boxes: Array.from(new Set(boxes)), c2paPayloads };
}

export async function runFfprobe(filePath: string): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      env.ffprobePath,
      [
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        "-show_chapters",
        filePath,
      ],
      { shell: false }
    );

    const chunks: Buffer[] = [];
    const errChunks: Buffer[] = [];
    proc.stdout.on("data", (d: Buffer) => chunks.push(d));
    proc.stderr.on("data", (d: Buffer) => errChunks.push(d));
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code !== 0) {
        return reject(
          new Error(
            `ffprobe failed (${code}): ${Buffer.concat(errChunks).toString("utf8")}`
          )
        );
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (e) {
        reject(e);
      }
    });
  });
}

function summarizeReport(
  fields: MetadataFieldItem[],
  provenance: ProvenanceInspection
) {
  const sensitiveFields = fields.filter(
    (f) => f.sensitivity === "HIGH" || f.sensitivity === "MEDIUM"
  );
  const aiTags = fields.filter((f) => {
    const low = `${f.key} ${f.value}`.toLowerCase();
    return (
      f.category === "C2PA" ||
      AI_MARKER_KEYS.some((k) => low.includes(k))
    );
  });

  let riskLevel: RiskLevel = "LOW";
  if (fields.some((f) => f.sensitivity === "HIGH")) {
    riskLevel = "HIGH";
  } else if (sensitiveFields.length > 0) {
    riskLevel = "MEDIUM";
  }

  const categories: Record<string, number> = {};
  for (const f of fields) {
    categories[f.category] = (categories[f.category] || 0) + 1;
  }

  let aiScore = 0;
  if (provenance.manifestPresent || provenance.generatorDetected) {
    aiScore += 45;
  }
  aiScore += Math.min(45, aiTags.length * 18);
  const highCount = fields.filter((f) => f.sensitivity === "HIGH").length;
  const medCount = fields.filter((f) => f.sensitivity === "MEDIUM").length;
  aiScore += Math.min(25, highCount * 12);
  aiScore += Math.min(15, medCount * 5);
  const aiRiskScore = Math.min(100, aiScore);

  return {
    riskLevel,
    sensitiveFields,
    aiTags,
    summary: {
      totalFields: fields.length,
      sensitiveCount: sensitiveFields.length,
      aiTagCount: aiTags.length,
      aiRiskScore,
      hasGps: fields.some((f) => f.category === "GPS" || f.key.toLowerCase().includes("gps") || f.key.toLowerCase().includes("location")),
      hasExif: fields.some((f) => f.category === "EXIF"),
      hasXmp: fields.some((f) => f.category === "XMP"),
      hasIptc: fields.some((f) => f.category === "IPTC"),
      hasC2pa: provenance.manifestPresent,
      categories,
    },
  };
}

export async function inspectImageBuffer(
  buf: Buffer,
  format: string
): Promise<MediaMetadataInspection> {
  const fields: MetadataFieldItem[] = [];
  const rawMetadata: Record<string, unknown> = {};
  const c2paPayloads: Buffer[] = [];
  const textHints: string[] = [];

  let pngExif: Buffer | null = null;
  if (format === "png") {
    const png = parsePngChunks(buf);
    fields.push(...png.fields);
    c2paPayloads.push(...png.c2paPayloads);
    pngExif = png.exifBuffer;
    rawMetadata.pngChunks = png.rawChunks;
    textHints.push(...png.fields.map((f) => `${f.key}: ${f.value}`));
  } else if (format === "jpeg") {
    const jpg = parseJpegSegments(buf);
    fields.push(...jpg.fields);
    c2paPayloads.push(...jpg.c2paPayloads);
    rawMetadata.jpegSegments = jpg.segments;
    textHints.push(...jpg.fields.map((f) => `${f.key}: ${f.value}`));
  } else if (format === "webp") {
    const webp = parseWebpChunks(buf);
    fields.push(...webp.fields);
    c2paPayloads.push(...webp.c2paPayloads);
    rawMetadata.webpChunks = webp.chunks;
    textHints.push(...webp.fields.map((f) => `${f.key}: ${f.value}`));
  }

  let parsedExif: Record<string, unknown> | null = null;
  try {
    parsedExif = (await exifr.parse(pngExif ?? buf, {
      tiff: true,
      exif: true,
      gps: true,
      iptc: true,
      xmp: true,
      icc: true,
      jfif: true,
      mergeOutput: false,
    })) as Record<string, unknown> | null;
  } catch {
    parsedExif = null;
  }

  let width: number | null = null;
  let height: number | null = null;

  if (parsedExif) {
    rawMetadata.exifr = parsedExif;
    const sectionMap: Array<[string, MetadataFieldItem["category"]]> = [
      ["ifd0", "EXIF"],
      ["exif", "EXIF"],
      ["gps", "GPS"],
      ["iptc", "IPTC"],
      ["xmp", "XMP"],
      ["jfif", "TECHNICAL"],
      ["icc", "TECHNICAL"],
    ];

    for (const [sectionName, category] of sectionMap) {
      const sec = parsedExif[sectionName];
      if (!sec || typeof sec !== "object") continue;
      for (const [k, v] of Object.entries(sec as Record<string, unknown>)) {
        const valStr = formatValue(v);
        if (!valStr) continue;
        if (k === "ImageWidth" || k === "ExifImageWidth") {
          width = width ?? (Number(v) || null);
        }
        if (k === "ImageHeight" || k === "ExifImageHeight") {
          height = height ?? (Number(v) || null);
        }
        const cls = classifyField(k, valStr, category);
        const removable = category !== "TECHNICAL";
        fields.push({
          category,
          key: `${sectionName.toUpperCase()}:${k}`,
          value: valStr,
          sensitivity: cls.sensitivity,
          removable,
          reason: cls.reason,
        });
        textHints.push(`${k}: ${valStr}`);
      }
    }
  }

  const provenance = inspectC2paPayloads(c2paPayloads, textHints);
  if (provenance.manifestPresent) {
    fields.push({
      category: "C2PA",
      key: "C2PA:Manifest",
      value: `Present (${provenance.status})${provenance.generatorDetected ? ` — ${provenance.generatorDetected}` : ""}`,
      sensitivity: "MEDIUM",
      removable: true,
      reason: "Embedded Content Credentials provenance box",
    });
  }

  const { riskLevel, sensitiveFields, aiTags, summary } = summarizeReport(
    fields,
    provenance
  );

  return {
    mediaType: "IMAGE",
    format,
    sizeBytes: buf.length,
    width,
    height,
    durationSeconds: null,
    fps: null,
    codec: format,
    hasAudio: null,
    riskLevel,
    fields,
    sensitiveFields,
    aiTags,
    summary,
    provenance,
    rawMetadata,
  };
}

export async function inspectVideoFile(
  filePath: string,
  format: string,
  sizeBytes: number
): Promise<MediaMetadataInspection> {
  const probe = await runFfprobe(filePath);
  const fields: MetadataFieldItem[] = [];
  const textHints: string[] = [];

  const streams = Array.isArray(probe.streams)
    ? (probe.streams as Array<Record<string, unknown>>)
    : [];
  const formatObj = (probe.format ?? {}) as Record<string, unknown>;

  const videoStream = streams.find((s) => s.codec_type === "video");
  const audioStream = streams.find((s) => s.codec_type === "audio");

  const width = videoStream?.width ? Number(videoStream.width) : null;
  const height = videoStream?.height ? Number(videoStream.height) : null;
  const durationSeconds = formatObj.duration
    ? Number(Number(formatObj.duration).toFixed(3))
    : null;
  const codec = videoStream?.codec_name ? String(videoStream.codec_name) : null;

  let fps: number | null = null;
  if (typeof videoStream?.r_frame_rate === "string") {
    const [num, den] = videoStream.r_frame_rate.split("/").map(Number);
    if (num > 0 && den > 0) {
      fps = Number((num / den).toFixed(2));
    }
  }

  const formatTags =
    formatObj.tags && typeof formatObj.tags === "object"
      ? (formatObj.tags as Record<string, unknown>)
      : {};

  for (const [k, v] of Object.entries(formatTags)) {
    const valStr = formatValue(v);
    if (!valStr) continue;
    const isGps = /location|gps|iso6709/i.test(k);
    const cat: MetadataFieldItem["category"] = isGps ? "GPS" : "CONTAINER";
    const cls = classifyField(k, valStr, cat);
    fields.push({
      category: cat,
      key: `FORMAT:${k}`,
      value: valStr,
      sensitivity: cls.sensitivity,
      removable: true,
      reason: cls.reason,
    });
    textHints.push(`${k}: ${valStr}`);
  }

  for (const stream of streams) {
    const idx = stream.index ?? 0;
    const tags =
      stream.tags && typeof stream.tags === "object"
        ? (stream.tags as Record<string, unknown>)
        : {};
    for (const [k, v] of Object.entries(tags)) {
      const valStr = formatValue(v);
      if (!valStr) continue;
      const cls = classifyField(k, valStr, "CONTAINER");
      fields.push({
        category: "CONTAINER",
        key: `STREAM[${idx}]:${k}`,
        value: valStr,
        sensitivity: cls.sensitivity,
        removable: true,
        reason: cls.reason,
      });
      textHints.push(`${k}: ${valStr}`);
    }
  }

  const c2paPayloads: Buffer[] = [];
  if (format === "mp4" || format === "mov") {
    const fsp = await import("node:fs/promises");
    const fh = await fsp.open(filePath, "r");
    try {
      let fileOffset = 0;
      const headerBuf = Buffer.alloc(16);
      let boxSteps = 0;
      while (fileOffset + 8 <= sizeBytes && boxSteps < 512) {
        boxSteps++;
        const { bytesRead } = await fh.read(headerBuf, 0, 16, fileOffset);
        if (bytesRead < 8) break;
        let boxSize = headerBuf.readUInt32BE(0);
        const boxType = headerBuf.toString("ascii", 4, 8);
        let hdrLen = 8;
        if (boxSize === 1 && bytesRead === 16) {
          const hi = headerBuf.readUInt32BE(8);
          const lo = headerBuf.readUInt32BE(12);
          boxSize = hi * 2 ** 32 + lo;
          hdrLen = 16;
        } else if (boxSize === 0) {
          boxSize = sizeBytes - fileOffset;
        }
        if (boxSize < hdrLen || fileOffset + boxSize > sizeBytes) break;

        if (
          ["moov", "udta", "meta", "uuid", "jumb", "c2pa"].includes(boxType) &&
          boxSize <= 16 * 1024 * 1024
        ) {
          const boxBuf = Buffer.alloc(boxSize);
          await fh.read(boxBuf, 0, boxSize, fileOffset);
          const bmff = scanIsoBmffBoxes(boxBuf);
          c2paPayloads.push(...bmff.c2paPayloads);
        }

        fileOffset += boxSize;
      }
    } finally {
      await fh.close();
    }
  }

  const provenance = inspectC2paPayloads(c2paPayloads, textHints);
  if (provenance.manifestPresent) {
    fields.push({
      category: "C2PA",
      key: "C2PA:ContainerBox",
      value: `Present (${provenance.status})`,
      sensitivity: "MEDIUM",
      removable: true,
      reason: "Embedded Content Credentials container box",
    });
  }

  const { riskLevel, sensitiveFields, aiTags, summary } = summarizeReport(
    fields,
    provenance
  );

  return {
    mediaType: "VIDEO",
    format,
    sizeBytes,
    width,
    height,
    durationSeconds,
    fps,
    codec,
    hasAudio: Boolean(audioStream),
    riskLevel,
    fields,
    sensitiveFields,
    aiTags,
    summary,
    provenance,
    rawMetadata: probe,
  };
}

export function diffMetadataInspections(
  before: MediaMetadataInspection,
  after: MediaMetadataInspection
) {
  const afterMap = new Map(after.fields.map((f) => [`${f.key}::${f.value}`, f]));
  const removedFields = before.fields.filter(
    (f) => !afterMap.has(`${f.key}::${f.value}`)
  );
  return {
    removedCount: removedFields.length,
    removedFields,
    remainingFields: after.fields,
    byteDelta: after.sizeBytes - before.sizeBytes,
    riskBefore: before.riskLevel,
    riskAfter: after.riskLevel,
    aiScoreBefore: before.summary.aiRiskScore,
    aiScoreAfter: after.summary.aiRiskScore,
  };
}

export async function inspectAudioFile(
  filePath: string,
  format: string,
  sizeBytes: number
): Promise<MediaMetadataInspection> {
  const probe = await runFfprobe(filePath);
  const fields: MetadataFieldItem[] = [];
  const textHints: string[] = [];

  const streams = Array.isArray(probe.streams)
    ? (probe.streams as Array<Record<string, unknown>>)
    : [];
  const formatObj = (probe.format ?? {}) as Record<string, unknown>;
  const audioStream = streams.find((s) => s.codec_type === "audio");

  const durationSeconds = formatObj.duration
    ? Number(Number(formatObj.duration).toFixed(3))
    : null;
  const codec = audioStream?.codec_name ? String(audioStream.codec_name) : format;

  const formatTags =
    formatObj.tags && typeof formatObj.tags === "object"
      ? (formatObj.tags as Record<string, unknown>)
      : {};

  for (const [k, v] of Object.entries(formatTags)) {
    const valStr = formatValue(v);
    if (!valStr) continue;
    const cls = classifyField(k, valStr, "CONTAINER");
    fields.push({
      category: "CONTAINER",
      key: `AUDIO:${k}`,
      value: valStr,
      sensitivity: cls.sensitivity,
      removable: true,
      reason: cls.reason,
    });
    textHints.push(`${k}: ${valStr}`);
  }

  for (const stream of streams) {
    const idx = stream.index ?? 0;
    const tags =
      stream.tags && typeof stream.tags === "object"
        ? (stream.tags as Record<string, unknown>)
        : {};
    for (const [k, v] of Object.entries(tags)) {
      const valStr = formatValue(v);
      if (!valStr) continue;
      const cls = classifyField(k, valStr, "CONTAINER");
      fields.push({
        category: "CONTAINER",
        key: `STREAM[${idx}]:${k}`,
        value: valStr,
        sensitivity: cls.sensitivity,
        removable: true,
        reason: cls.reason,
      });
      textHints.push(`${k}: ${valStr}`);
    }
  }

  const provenance = inspectC2paPayloads([], textHints);
  const { riskLevel, sensitiveFields, aiTags, summary } = summarizeReport(
    fields,
    provenance
  );

  return {
    mediaType: "AUDIO",
    format,
    sizeBytes,
    width: null,
    height: null,
    durationSeconds,
    fps: null,
    codec,
    hasAudio: true,
    riskLevel,
    fields,
    sensitiveFields,
    aiTags,
    summary,
    provenance,
    rawMetadata: probe,
  };
}
