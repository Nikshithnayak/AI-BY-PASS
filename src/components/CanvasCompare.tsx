"use client";

import { useRef, useState, type PointerEvent } from "react";
import { ArrowLeftRight } from "lucide-react";
import { formatBytes } from "@/lib/format";

export function CanvasCompare({
  originalSrc,
  processedSrc,
  originalMeta,
  processedMeta,
  mode,
}: {
  originalSrc: string;
  processedSrc: string | null;
  originalMeta: string;
  processedMeta: string | null;
  mode: "split" | "original" | "processed";
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [splitPct, setSplitPct] = useState(50);
  const [dragging, setDragging] = useState(false);

  function updateFromClientX(clientX: number) {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(2, Math.min(98, Math.round(pct))));
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!processedSrc || mode !== "split") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!dragging || !processedSrc || mode !== "split") return;
    updateFromClientX(e.clientX);
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    if (dragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setDragging(false);
    }
  }

  const effectiveMode = !processedSrc ? "original" : mode;

  return (
    <div className="studio-dot-backdrop relative flex h-full w-full items-center justify-center overflow-hidden p-4 sm:p-6">
      <div
        ref={containerRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        tabIndex={processedSrc && effectiveMode === "split" ? 0 : undefined}
        onKeyDown={(e) => {
          if (!processedSrc || effectiveMode !== "split") return;
          if (e.key === "ArrowLeft") setSplitPct((p) => Math.max(2, p - 4));
          if (e.key === "ArrowRight") setSplitPct((p) => Math.min(98, p + 4));
        }}
        className={`relative flex h-full w-full max-w-4xl select-none items-center justify-center overflow-hidden rounded-xl border border-slate-300/70 bg-white/80 shadow-lg backdrop-blur-xs ${
          processedSrc && effectiveMode === "split" ? "cursor-ew-resize" : ""
        }`}
      >
        {effectiveMode === "original" ? (
          <img
            src={originalSrc}
            alt="Original asset"
            draggable={false}
            className="max-h-full max-w-full object-contain"
          />
        ) : effectiveMode === "processed" && processedSrc ? (
          <img
            src={processedSrc}
            alt="Clean exported asset"
            draggable={false}
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <div className="relative flex h-full w-full items-center justify-center">
            <img
              src={processedSrc!}
              alt="Processed export"
              draggable={false}
              className="max-h-full max-w-full object-contain"
            />

            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            >
              <img
                src={originalSrc}
                alt="Original upload"
                draggable={false}
                className="max-h-full max-w-full object-contain"
              />
            </div>

            <div
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#2563EB] shadow-[0_0_10px_rgba(37,99,235,0.45)]"
              style={{ left: `${splitPct}%` }}
            >
              <div className="absolute top-1/2 -left-4 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-[#2563EB] shadow-md">
                <ArrowLeftRight className="h-3.5 w-3.5" />
              </div>
            </div>
          </div>
        )}

        <div className="pointer-events-none absolute top-3 left-3">
          <span className="rounded-md bg-slate-900/85 px-2.5 py-1 font-mono-tabular text-[11px] font-medium text-white shadow-sm backdrop-blur-xs">
            {effectiveMode === "processed"
              ? `CLEAN · ${processedMeta}`
              : `SRC · ${originalMeta}`}
          </span>
        </div>

        {processedSrc && effectiveMode === "split" && processedMeta ? (
          <div className="pointer-events-none absolute top-3 right-3">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400/30 bg-emerald-950/85 px-2.5 py-1 font-mono-tabular text-[11px] font-medium text-emerald-200 shadow-sm backdrop-blur-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              OUT · {processedMeta}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function sizeDeltaLabel(origBytes: number, newBytes: number): string {
  const diff = newBytes - origBytes;
  const pct = origBytes > 0 ? Math.round((diff / origBytes) * 100) : 0;
  const sign = pct > 0 ? "+" : "";
  return `${formatBytes(newBytes)} (${sign}${pct}%)`;
}
