"use client";

import Link from "next/link";
import { useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Film,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import {
  inspectVideoContainerSlices,
  type VideoContainerInspection,
} from "@/lib/client-forensics";

const HEAD_SLICE_BYTES = 4 * 1024 * 1024;
const TAIL_SLICE_BYTES = 2 * 1024 * 1024;

export function VideoMetadataCheckerClient() {
  const [result, setResult] = useState<VideoContainerInspection | null>(null);
  const [scanning, setScanning] = useState(false);

  async function onFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    try {
      const headEnd = Math.min(file.size, HEAD_SLICE_BYTES);
      const headBuf = new Uint8Array(await file.slice(0, headEnd).arrayBuffer());
      let tailBuf: Uint8Array | null = null;
      if (file.size > HEAD_SLICE_BYTES) {
        const tailStart = Math.max(headEnd, file.size - TAIL_SLICE_BYTES);
        tailBuf = new Uint8Array(await file.slice(tailStart, file.size).arrayBuffer());
      }
      setResult(
        inspectVideoContainerSlices(headBuf, tailBuf, file.name, file.size)
      );
    } finally {
      setScanning(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
          <Film className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
          <span>MP4, MOV &amp; WebM Atom Header Checker</span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          100% Local Browser Scan — Zero Video Bytes Uploaded
        </span>
      </div>

      <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-8 text-center transition hover:border-[#2563EB] hover:bg-blue-50/30">
        <UploadCloud className="h-8 w-8 text-[#2563EB]" aria-hidden="true" />
        <span className="font-display mt-3 text-sm font-bold text-slate-900">
          {scanning
            ? "Scanning MP4/MOV atoms locally..."
            : "Select an MP4, MOV, or WebM video to inspect metadata locally"}
        </span>
        <span className="mt-1 text-xs text-slate-500">
          Checks header/tail moov, udta, meta, c2pa/uuid provenance atoms &amp; encoder signatures
        </span>
        <input
          type="file"
          accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
          onChange={(e) => void onFileSelect(e)}
          className="sr-only"
        />
      </label>

      {result ? (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-display text-sm font-bold text-slate-900">
                {result.fileName}
              </p>
              <p className="font-mono-tabular text-[11px] text-slate-500">
                {result.format}
                {result.majorBrand ? ` · brand: ${result.majorBrand}` : ""} ·{" "}
                {(result.sizeBytes / (1024 * 1024)).toFixed(2)} MB (
                {Math.round(result.scannedBytes / 1024)} KB scanned locally)
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                result.findings.some((f) => f.severity === "high")
                  ? "bg-rose-100 text-rose-800"
                  : result.findings.length > 0
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-800"
              }`}
            >
              {result.findings.length === 0 ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  No Header/Tail Atoms Flagged
                </>
              ) : (
                <>
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  {result.findings.length} Container Signal
                  {result.findings.length === 1 ? "" : "s"} Found
                </>
              )}
            </span>
          </div>

          {result.findings.length > 0 ? (
            <ul className="space-y-2">
              {result.findings.map((item) => (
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

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
            <p className="text-[11px] text-slate-600">
              Want to strip QuickTime atoms, filter H.264/HEVC SEI NALs, or remove corner logos?
            </p>
            <Link
              href="/ai-video-cleaner"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Open Video SEI Cleaner
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : null}
    </section>
  );
}
