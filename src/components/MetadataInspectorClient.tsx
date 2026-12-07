"use client";

import Link from "next/link";
import { useEffect, useState, type ChangeEvent, type DragEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  FileSearch,
  Film,
  Image as ImageIcon,
  Loader2,
  ShieldCheck,
  Sparkles,
  Type,
  UploadCloud,
} from "lucide-react";
import {
  inspectBrowserMediaFile,
  inspectImageBytes,
  inspectUnicodeText,
  type UnifiedMediaInspection,
} from "@/lib/client-forensics";

export function MetadataInspectorClient({
  mode = "image-unicode",
}: {
  mode?: "unified" | "image-unicode";
}) {
  const isUnified = mode === "unified";
  const [tab, setTab] = useState<"media" | "text">("media");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaResult, setMediaResult] = useState<UnifiedMediaInspection | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [scrubbing, setScrubbing] = useState(false);
  const [scrubError, setScrubError] = useState<string | null>(null);
  const [cleanDownloadUrl, setCleanDownloadUrl] = useState<string | null>(null);
  const [cleanFileName, setCleanFileName] = useState<string | null>(null);
  const [cleanImageCheck, setCleanImageCheck] = useState<{
    remainingCount: number;
    sizeBytes: number;
    width: number | null;
    height: number | null;
  } | null>(null);

  const [jsonCopied, setJsonCopied] = useState(false);
  const [rawText, setRawText] = useState(
    "Here is a sample AI draft\u200B containing invisible zero-width\u200D markers and Cyrillic \u043E homoglyphs.\u{E0001}"
  );
  const [textCopied, setTextCopied] = useState(false);

  const textResult = inspectUnicodeText(rawText);

  useEffect(() => {
    return () => {
      if (cleanDownloadUrl) URL.revokeObjectURL(cleanDownloadUrl);
    };
  }, [cleanDownloadUrl]);

  async function inspectSelectedFile(file: File) {
    if (cleanDownloadUrl) URL.revokeObjectURL(cleanDownloadUrl);
    setCleanDownloadUrl(null);
    setCleanFileName(null);
    setCleanImageCheck(null);
    setScrubError(null);
    setJsonCopied(false);
    setMediaFile(file);
    const inspected = await inspectBrowserMediaFile(file);
    setMediaResult(inspected);
  }

  async function onFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await inspectSelectedFile(file);
  }

  async function onDropFile(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await inspectSelectedFile(file);
  }

  function buildJsonReport(): string {
    if (!mediaResult) return "{}";
    return JSON.stringify(
      {
        inspector: "aicontentremover.in Browser Metadata & C2PA Inspector",
        processedLocallyInBrowser: true,
        serverUploadPerformed: false,
        scannedAt: new Date().toISOString(),
        file: {
          name: mediaResult.fileName,
          kind: mediaResult.kind,
          format: mediaResult.format,
          sizeBytes: mediaResult.sizeBytes,
          width: mediaResult.width,
          height: mediaResult.height,
          majorBrand: mediaResult.majorBrand ?? undefined,
        },
        detectedFindingsCount: mediaResult.findings.length,
        findings: mediaResult.findings.map((f) => ({
          id: f.id,
          label: f.label,
          severity: f.severity,
          detail: f.detail,
        })),
      },
      null,
      2
    );
  }

  async function copyJsonReport() {
    if (!mediaResult) return;
    await navigator.clipboard?.writeText(buildJsonReport());
    setJsonCopied(true);
    setTimeout(() => setJsonCopied(false), 1800);
  }

  async function stripImageMetadataLocally() {
    if (!mediaFile || !mediaResult || mediaResult.kind !== "image") return;
    setScrubbing(true);
    setScrubError(null);
    try {
      const bitmap = await createImageBitmap(mediaFile);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable.");
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();

      const outMime =
        mediaResult.format === "PNG"
          ? "image/png"
          : mediaResult.format === "WebP"
            ? "image/webp"
            : "image/jpeg";
      const outExt =
        mediaResult.format === "PNG" ? ".png" : mediaResult.format === "WebP" ? ".webp" : ".jpg";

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
      const baseName = mediaFile.name.replace(/\.[^.]+$/, "");
      const outName = `${baseName}-clean${outExt}`;
      const url = URL.createObjectURL(cleanBlob);
      if (cleanDownloadUrl) URL.revokeObjectURL(cleanDownloadUrl);
      setCleanDownloadUrl(url);
      setCleanFileName(outName);
      const verified = inspectImageBytes(cleanBuf, outName);
      setCleanImageCheck({
        remainingCount: verified.findings.length,
        sizeBytes: verified.sizeBytes,
        width: verified.width,
        height: verified.height,
      });
    } catch (err) {
      setScrubError(err instanceof Error ? err.message : "Local image scrubbing failed.");
    } finally {
      setScrubbing(false);
    }
  }

  const acceptAttr = isUnified
    ? "image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm,.png,.jpg,.jpeg,.webp,.mp4,.mov,.webm"
    : "image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp";

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab("media")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
              tab === "media"
                ? "bg-white text-[#2563EB] shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {isUnified ? (
              <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {isUnified ? "Image & Video C2PA / EXIF Inspector" : "Image Chunk & C2PA Inspector"}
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
            <Type className="h-3.5 w-3.5" aria-hidden="true" />
            Unicode Watermark Inspector
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Runs locally in your browser — zero server upload for inspection
        </span>
      </div>

      {tab === "media" ? (
        <div className="space-y-4">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => void onDropFile(e)}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
              dragActive
                ? "border-[#2563EB] bg-blue-50/50"
                : "border-slate-300 bg-slate-50/70 hover:border-[#2563EB] hover:bg-blue-50/30"
            }`}
          >
            <UploadCloud className="h-8 w-8 text-[#2563EB]" aria-hidden="true" />
            <span className="font-display mt-3 text-sm font-bold text-slate-900">
              {isUnified
                ? "Drop PNG, JPEG, WebP, MP4, MOV, or WebM to inspect locally"
                : "Select a PNG, JPEG, or WebP file to inspect headers locally"}
            </span>
            <span className="mt-1 max-w-xl text-xs text-slate-500">
              {isUnified
                ? "Scans EXIF, IPTC DigitalSourceType (Instagram AI Info), XMP, PNG tEXt/iTXt/zTXt prompts, C2PA/JUMBF, and MP4 QuickTime/Sora/Lavf boxes with zero upload."
                : "Detects PNG tEXt/iTXt prompts, C2PA/JUMBF segments, JPEG APP1 EXIF/XMP, and WebP chunks."}
            </span>
            <input
              type="file"
              accept={acceptAttr}
              onChange={(e) => void onFileSelect(e)}
              className="sr-only"
            />
          </label>

          {mediaResult ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold text-slate-900">
                    {mediaResult.fileName}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-slate-500">
                    {mediaResult.format}
                    {mediaResult.majorBrand ? ` (${mediaResult.majorBrand})` : ""} ·{" "}
                    {(mediaResult.sizeBytes / 1024).toFixed(1)} KB
                    {mediaResult.width && mediaResult.height
                      ? ` · ${mediaResult.width}×${mediaResult.height}px`
                      : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyJsonReport()}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB]"
                  >
                    {jsonCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <FileJson className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                    )}
                    {jsonCopied ? "Copied JSON Report" : "Copy JSON Report"}
                  </button>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                      mediaResult.findings.some((f) => f.severity === "high")
                        ? "bg-rose-100 text-rose-800"
                        : mediaResult.findings.length > 0
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {mediaResult.findings.length === 0 ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Zero C2PA / EXIF / AI Chunks Found
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        {mediaResult.findings.length} Metadata Marker
                        {mediaResult.findings.length === 1 ? "" : "s"} Found
                      </>
                    )}
                  </span>
                </div>
              </div>

              {mediaResult.findings.length > 0 ? (
                <ul className="space-y-2">
                  {mediaResult.findings.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-slate-900">{item.label}</p>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            item.severity === "high"
                              ? "bg-rose-50 text-rose-700"
                              : item.severity === "medium"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {item.severity}
                        </span>
                      </div>
                      <p className="mt-1 break-words font-mono-tabular text-[11px] text-slate-600">
                        {item.detail}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}

              {mediaResult.kind === "image" ? (
                <div className="space-y-3 rounded-xl border border-blue-200/80 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-display text-xs font-bold text-slate-900">
                        1-Click Zero-Upload Tag Stripping
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Re-encodes clean pixels locally in your browser to strip EXIF, IPTC, XMP,
                        PNG prompts, and C2PA boxes immediately.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={scrubbing}
                        onClick={() => void stripImageMetadataLocally()}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                      >
                        {scrubbing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {scrubbing ? "Stripping Tags..." : "Strip Detected Tags Free"}
                      </button>
                      {cleanDownloadUrl && cleanFileName ? (
                        <a
                          href={cleanDownloadUrl}
                          download={cleanFileName}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Download Clean {mediaResult.format}
                        </a>
                      ) : null}
                    </div>
                  </div>

                  {scrubError ? (
                    <p className="text-[11px] font-medium text-rose-700">{scrubError}</p>
                  ) : null}

                  {cleanImageCheck ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-[11px] text-emerald-900">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        Verified Clean Export: {cleanImageCheck.remainingCount} metadata chunks remaining
                      </span>
                      <span className="font-mono-tabular text-emerald-800">
                        {(cleanImageCheck.sizeBytes / 1024).toFixed(1)} KB
                        {cleanImageCheck.width && cleanImageCheck.height
                          ? ` · ${cleanImageCheck.width}×${cleanImageCheck.height}px`
                          : ""}
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : mediaResult.kind === "video" ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200/80 bg-white p-4">
                  <div className="flex items-start gap-2.5">
                    <Film className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
                    <div>
                      <p className="font-display text-xs font-bold text-slate-900">
                        Strip Video Container Atoms, Lavf &amp; H.264 SEI Tags
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Full FFmpeg `-map_metadata -1` and bitstream SEI cleaning runs safely on our
                        video cleaner without leaving tags behind.
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/media-converter"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                  >
                    Strip Video Metadata Free
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
                <p className="text-[11px] text-slate-600">
                  Want to remove Gemini&apos;s corner star or scrub ComfyUI / C2PA photos cleanly?
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/ai-image-remover"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-[#2563EB] hover:text-[#2563EB]"
                  >
                    Strip Image C2PA &amp; EXIF
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/gemini-watermark-remover"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-[#2563EB] hover:text-[#2563EB]"
                  >
                    Remove Gemini Corner Logo
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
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
              <FileSearch className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
              Cleaned output strips hidden markers deterministically while preserving prose.
            </span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(textResult.cleaned);
                setTextCopied(true);
                setTimeout(() => setTextCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              {textCopied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              {textCopied ? "Copied Clean UTF-8" : "Copy Clean UTF-8"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
