"use client";

import Link from "next/link";
import { useEffect, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSearch,
  Image as ImageIcon,
  Loader2,
  ShieldCheck,
  Sparkles,
  Type,
  UploadCloud,
} from "lucide-react";

interface ChunkFinding {
  id: string;
  label: string;
  severity: "high" | "medium" | "info";
  detail: string;
}

interface ImageInspectionResult {
  fileName: string;
  format: "PNG" | "JPEG" | "WebP" | "Unknown";
  sizeBytes: number;
  width: number | null;
  height: number | null;
  findings: ChunkFinding[];
}

interface TextInspectionResult {
  cleaned: string;
  zeroWidthCount: number;
  unicodeTagCount: number;
  homoglyphCount: number;
  examples: string[];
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
  /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u00AD\u202F]/g;

function readUint32BE(b: Uint8Array, offset: number): number {
  return (
    ((b[offset] << 24) >>> 0) +
    (b[offset + 1] << 16) +
    (b[offset + 2] << 8) +
    b[offset + 3]
  );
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

function isAiKeyword(text: string): boolean {
  return /(c2pa|jumbf|comfyui|parameters|prompt|workflow|stable\s*diffusion|midjourney|dall-e|openai|gemini|firefly|adobe|photoshop)/i.test(
    text
  );
}

function inspectPng(b: Uint8Array, fileName: string): ImageInspectionResult {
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
      const aiMatch = isAiKeyword(sample);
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

function inspectJpeg(b: Uint8Array, fileName: string): ImageInspectionResult {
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
      const header = decodeAscii(b, payloadStart, Math.min(payloadEnd, payloadStart + 220));
      const aiMatch = isAiKeyword(header);
      findings.push({
        id: `APP1-${offset}`,
        label: `JPEG APP1 (${header.startsWith("Exif") ? "EXIF" : "XMP / Adobe"})`,
        severity: aiMatch || header.includes("xmp") ? "high" : "medium",
        detail: header.slice(0, 180) || "APP1 camera/software metadata segment",
      });
    } else if (marker === 0xeb) {
      const header = decodeAscii(b, payloadStart, payloadEnd);
      findings.push({
        id: `APP11-${offset}`,
        label: `JPEG APP11 (${segLen - 2} bytes)`,
        severity: "high",
        detail: isAiKeyword(header)
          ? `JUMBF / C2PA Content Credentials segment detected: ${header.slice(0, 140)}`
          : "JPEG APP11 extension / JUMBF container segment",
      });
    } else if (marker === 0xed || marker === 0xfe) {
      const sample = decodeAscii(b, payloadStart, payloadEnd);
      findings.push({
        id: `SEG-${marker}-${offset}`,
        label: marker === 0xfe ? "JPEG COM Comment Segment" : "JPEG APP13 IPTC Segment",
        severity: isAiKeyword(sample) ? "high" : "medium",
        detail: sample.slice(0, 180) || "Embedded IPTC / creator comment bytes",
      });
    }

    offset = payloadEnd;
  }

  return { fileName, format: "JPEG", sizeBytes: b.length, width, height, findings };
}

function inspectWebp(b: Uint8Array, fileName: string): ImageInspectionResult {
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
        severity: fourCC === "XMP " || fourCC === "C2PA" || fourCC === "JUMD" || isAiKeyword(sample) ? "high" : "medium",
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

function inspectBytes(b: Uint8Array, fileName: string): ImageInspectionResult {
  if (
    b.length >= 8 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47
  ) {
    return inspectPng(b, fileName);
  }
  if (b.length >= 2 && b[0] === 0xff && b[1] === 0xd8) {
    return inspectJpeg(b, fileName);
  }
  if (
    b.length >= 12 &&
    String.fromCharCode(b[0], b[1], b[2], b[3]) === "RIFF" &&
    String.fromCharCode(b[8], b[9], b[10], b[11]) === "WEBP"
  ) {
    return inspectWebp(b, fileName);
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
          "Client-side inspector parses PNG, JPEG, and WebP headers. For MP4, MOV, audio, PDF, DOCX, and PPTX binaries, upload directly inside AI Content Remover Studio.",
      },
    ],
  };
}

function inspectText(input: string): TextInspectionResult {
  let zeroWidthCount = 0;
  let unicodeTagCount = 0;
  let homoglyphCount = 0;
  const examples: string[] = [];

  let cleaned = "";
  for (const ch of input) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0xe0000 && cp <= 0xe007f) {
      unicodeTagCount++;
      if (examples.length < 8) examples.push(`U+${cp.toString(16).toUpperCase()} (Tag)`);
      continue;
    }
    if (new RegExp(INVISIBLE_RE.source).test(ch)) {
      zeroWidthCount++;
      if (examples.length < 8) examples.push(`U+${cp.toString(16).toUpperCase()} (Invisible)`);
      continue;
    }
    if (HOMOGLYPH_MAP[ch]) {
      homoglyphCount++;
      if (examples.length < 8) {
        examples.push(`U+${cp.toString(16).toUpperCase()} "${ch}" -> "${HOMOGLYPH_MAP[ch]}"`);
      }
      cleaned += HOMOGLYPH_MAP[ch];
      continue;
    }
    cleaned += ch;
  }

  return { cleaned, zeroWidthCount, unicodeTagCount, homoglyphCount, examples };
}

export function MetadataInspectorClient() {
  const [tab, setTab] = useState<"image" | "text">("image");
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [imgResult, setImgResult] = useState<ImageInspectionResult | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const [scrubError, setScrubError] = useState<string | null>(null);
  const [cleanDownloadUrl, setCleanDownloadUrl] = useState<string | null>(null);
  const [cleanFileName, setCleanFileName] = useState<string | null>(null);
  const [cleanResult, setCleanResult] = useState<ImageInspectionResult | null>(null);
  const [rawText, setRawText] = useState(
    "Here is a sample AI draft\u200B containing invisible zero-width\u200D markers and Cyrillic \u043E homoglyphs.\u{E0001}"
  );
  const [copied, setCopied] = useState(false);

  const textResult = inspectText(rawText);

  useEffect(() => {
    return () => {
      if (cleanDownloadUrl) URL.revokeObjectURL(cleanDownloadUrl);
    };
  }, [cleanDownloadUrl]);

  async function onFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (cleanDownloadUrl) URL.revokeObjectURL(cleanDownloadUrl);
    setCleanDownloadUrl(null);
    setCleanFileName(null);
    setCleanResult(null);
    setScrubError(null);
    setImgFile(file);
    const buf = new Uint8Array(await file.arrayBuffer());
    setImgResult(inspectBytes(buf, file.name));
  }

  async function stripMetadataLocally() {
    if (!imgFile || !imgResult || imgResult.format === "Unknown") return;
    setScrubbing(true);
    setScrubError(null);
    try {
      const bitmap = await createImageBitmap(imgFile);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable.");
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();

      const outMime =
        imgResult.format === "PNG"
          ? "image/png"
          : imgResult.format === "WebP"
            ? "image/webp"
            : "image/jpeg";
      const outExt =
        imgResult.format === "PNG" ? ".png" : imgResult.format === "WebP" ? ".webp" : ".jpg";

      const cleanBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error("Could not encode clean image in browser."));
          },
          outMime,
          outMime === "image/png" ? undefined : 0.95
        );
      });

      const cleanBuf = new Uint8Array(await cleanBlob.arrayBuffer());
      const baseName = imgFile.name.replace(/\.[^.]+$/, "");
      const outName = `${baseName}-clean${outExt}`;
      const url = URL.createObjectURL(cleanBlob);
      if (cleanDownloadUrl) URL.revokeObjectURL(cleanDownloadUrl);
      setCleanDownloadUrl(url);
      setCleanFileName(outName);
      setCleanResult(inspectBytes(cleanBuf, outName));
    } catch (err) {
      setScrubError(err instanceof Error ? err.message : "Local image scrubbing failed.");
    } finally {
      setScrubbing(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab("image")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
              tab === "image"
                ? "bg-white text-[#2563EB] shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Image Chunk &amp; C2PA Inspector
          </button>
          <button
            type="button"
            onClick={() => setTab("text")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
              tab === "text"
                ? "bg-white text-[#2563EB] shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Type className="h-3.5 w-3.5" />
            Unicode Watermark Inspector
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          100% Local Browser Inspection — Zero Files Uploaded
        </span>
      </div>

      {tab === "image" ? (
        <div className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-8 text-center transition hover:border-[#2563EB] hover:bg-blue-50/30">
            <UploadCloud className="h-8 w-8 text-[#2563EB]" />
            <span className="font-display mt-3 text-sm font-bold text-slate-900">
              Select a PNG, JPEG, or WebP file to inspect headers locally
            </span>
            <span className="mt-1 text-xs text-slate-500">
              Detects PNG tEXt/iTXt prompts, C2PA/JUMBF segments, JPEG APP1 EXIF/XMP, and WebP chunks
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
              onChange={(e) => void onFileSelect(e)}
              className="sr-only"
            />
          </label>

          {imgResult ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold text-slate-900">
                    {imgResult.fileName}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-slate-500">
                    {imgResult.format} · {(imgResult.sizeBytes / 1024).toFixed(1)} KB
                    {imgResult.width && imgResult.height
                      ? ` · ${imgResult.width}×${imgResult.height}px`
                      : ""}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                    imgResult.findings.some((f) => f.severity === "high")
                      ? "bg-rose-100 text-rose-800"
                      : imgResult.findings.length > 0
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {imgResult.findings.length === 0 ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Zero EXIF/XMP/C2PA Chunks Found
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {imgResult.findings.length} Metadata Segment
                      {imgResult.findings.length === 1 ? "" : "s"} Found
                    </>
                  )}
                </span>
              </div>

              {imgResult.findings.length > 0 ? (
                <ul className="space-y-2">
                  {imgResult.findings.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <p className="font-semibold text-slate-900">{item.label}</p>
                      <p className="mt-1 break-words font-mono-tabular text-[11px] text-slate-600">
                        {item.detail}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}

              {imgResult.format !== "Unknown" ? (
                <div className="space-y-3 rounded-xl border border-blue-200/80 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-display text-xs font-bold text-slate-900">
                        Instant Zero-Upload Clean Export
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Re-encodes pixels in your browser canvas to drop PNG prompts, EXIF, XMP, and
                        C2PA boxes locally without touching any server.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={scrubbing}
                        onClick={() => void stripMetadataLocally()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                      >
                        {scrubbing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        {scrubbing ? "Scrubbing Locally..." : "Strip All Metadata Locally"}
                      </button>
                      {cleanDownloadUrl && cleanFileName ? (
                        <a
                          href={cleanDownloadUrl}
                          download={cleanFileName}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download Clean {imgResult.format}
                        </a>
                      ) : null}
                    </div>
                  </div>

                  {scrubError ? (
                    <p className="text-[11px] font-medium text-rose-700">{scrubError}</p>
                  ) : null}

                  {cleanResult ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-[11px] text-emerald-900">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Verified Export: {cleanResult.findings.length} metadata chunks remaining
                      </span>
                      <span className="font-mono-tabular text-emerald-800">
                        {(cleanResult.sizeBytes / 1024).toFixed(1)} KB ·{" "}
                        {cleanResult.width && cleanResult.height
                          ? `${cleanResult.width}×${cleanResult.height}px`
                          : cleanResult.format}
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
                <p className="text-[11px] text-slate-600">
                  Need visible corner Gemini watermark removal, MP4 SEI cleaning, or audio/PDF workflows?
                </p>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  Open Full Studio
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          <div>
            <label htmlFor="inspector-text-input" className="mb-1.5 block font-semibold text-slate-800">
              Paste text to audit invisible zero-width tokens, Unicode Tag blocks, and homoglyphs
            </label>
            <textarea
              id="inspector-text-input"
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans text-xs text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Invisible Zero-Width Chars</p>
              <p className="font-mono-tabular mt-0.5 text-lg font-bold text-slate-900">
                {textResult.zeroWidthCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Unicode Tag Block (U+E0000)</p>
              <p className="font-mono-tabular mt-0.5 text-lg font-bold text-slate-900">
                {textResult.unicodeTagCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Cyrillic Lookalike Homoglyphs</p>
              <p className="font-mono-tabular mt-0.5 text-lg font-bold text-slate-900">
                {textResult.homoglyphCount}
              </p>
            </div>
          </div>

          {textResult.examples.length > 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-900">
              <span className="font-semibold">Detected codepoints: </span>
              <span className="font-mono-tabular">{textResult.examples.join(" · ")}</span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
              <FileSearch className="h-3.5 w-3.5 text-[#2563EB]" />
              Cleaned output strips hidden markers deterministically while preserving prose.
            </span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(textResult.cleaned);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied Clean UTF-8" : "Copy Clean UTF-8"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
