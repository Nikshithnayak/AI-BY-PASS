"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowLeftRight } from "lucide-react";
import { formatBytes } from "@/lib/format";

export interface WatermarkOverlayBox {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

function isDynamicImageSrc(src: string): boolean {
  return (
    src.startsWith("/api/") ||
    src.startsWith("blob:") ||
    src.startsWith("data:")
  );
}

export function CanvasCompare({
  originalSrc,
  processedSrc,
  originalMeta,
  processedMeta,
  mode,
  watermarkOverlay,
  onWatermarkBoxChange,
  originalAlt = "Original media asset before cleaning",
  processedAlt = "Cleaned media export after watermark and metadata removal",
  width,
  height,
  priority = false,
}: {
  originalSrc: string;
  processedSrc: string | null;
  originalMeta: string;
  processedMeta: string | null;
  mode: "split" | "original" | "processed";
  watermarkOverlay?: WatermarkOverlayBox | null;
  onWatermarkBoxChange?: (next: WatermarkOverlayBox) => void;
  originalAlt?: string;
  processedAlt?: string;
  width?: number;
  height?: number;
  priority?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const containerRectRef = useRef<DOMRect | null>(null);
  const [splitPct, setSplitPct] = useState(50);
  const [dragging, setDragging] = useState(false);
  const [imgBox, setImgBox] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  const hasWatermarkOverlay = Boolean(watermarkOverlay);

  const scheduleSyncImageBox = useCallback(() => {
    if (!hasWatermarkOverlay) return;
    requestAnimationFrame(() => {
      const cont = containerRef.current;
      const img = imgRef.current;
      if (!cont || !img) return;
      const contRect = cont.getBoundingClientRect();
      containerRectRef.current = contRect;
      const imgRect = img.getBoundingClientRect();
      if (imgRect.width <= 0 || imgRect.height <= 0) return;
      setImgBox({
        left: imgRect.left - contRect.left,
        top: imgRect.top - contRect.top,
        width: imgRect.width,
        height: imgRect.height,
      });
    });
  }, [hasWatermarkOverlay]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let rafId = 0;
    if (hasWatermarkOverlay) {
      rafId = requestAnimationFrame(() => scheduleSyncImageBox());
    }
    if (typeof ResizeObserver === "undefined") {
      return () => {
        if (rafId) cancelAnimationFrame(rafId);
      };
    }
    const obs = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        containerRectRef.current = el.getBoundingClientRect();
      }
      if (hasWatermarkOverlay) {
        scheduleSyncImageBox();
      }
    });
    obs.observe(el);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      obs.disconnect();
    };
  }, [originalSrc, processedSrc, mode, hasWatermarkOverlay, scheduleSyncImageBox]);

  function updateFromClientX(clientX: number) {
    const el = containerRef.current;
    if (!el) return;
    const rect = containerRectRef.current ?? el.getBoundingClientRect();
    containerRectRef.current = rect;
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(2, Math.min(98, Math.round(pct))));
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!processedSrc || mode !== "split") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    containerRectRef.current = containerRef.current?.getBoundingClientRect() ?? null;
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
  const imgWidth = width ?? 960;
  const imgHeight = height ?? 600;
  const commonSizes = "(max-width: 640px) calc(100vw - 56px), 491px";

  return (
    <div className="studio-dot-backdrop relative flex h-full w-full items-center justify-center overflow-hidden p-4 sm:p-6">
      <div
        ref={containerRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        role={processedSrc && effectiveMode === "split" ? "slider" : undefined}
        aria-label={
          processedSrc && effectiveMode === "split"
            ? "Before and after image comparison slider"
            : undefined
        }
        aria-valuemin={processedSrc && effectiveMode === "split" ? 2 : undefined}
        aria-valuemax={processedSrc && effectiveMode === "split" ? 98 : undefined}
        aria-valuenow={processedSrc && effectiveMode === "split" ? splitPct : undefined}
        tabIndex={processedSrc && effectiveMode === "split" ? 0 : undefined}
        onKeyDown={(e) => {
          if (!processedSrc || effectiveMode !== "split") return;
          if (e.key === "ArrowLeft") setSplitPct((p) => Math.max(2, p - 4));
          if (e.key === "ArrowRight") setSplitPct((p) => Math.min(98, p + 4));
        }}
        className={`relative flex h-full w-full max-w-4xl select-none items-center justify-center overflow-hidden rounded-xl border border-slate-300/70 bg-white/80 shadow-lg backdrop-blur-xs ${processedSrc && effectiveMode === "split" ? "cursor-ew-resize" : ""
          }`}
      >
        {effectiveMode === "original" ? (
          <Image
            ref={imgRef}
            onLoad={scheduleSyncImageBox}
            src={originalSrc}
            alt={originalAlt}
            title={originalAlt}
            width={imgWidth}
            height={imgHeight}
            sizes={commonSizes}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            unoptimized={isDynamicImageSrc(originalSrc)}
            draggable={false}
            style={{ width: "auto", height: "auto" }}
            className="max-h-full max-w-full object-contain"
          />
        ) : effectiveMode === "processed" && processedSrc ? (
          <Image
            ref={imgRef}
            onLoad={scheduleSyncImageBox}
            src={processedSrc}
            alt={processedAlt}
            title={processedAlt}
            width={imgWidth}
            height={imgHeight}
            sizes={commonSizes}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            unoptimized={isDynamicImageSrc(processedSrc)}
            draggable={false}
            style={{ width: "auto", height: "auto" }}
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <div className="relative flex h-full w-full items-center justify-center">
            <Image
              ref={imgRef}
              onLoad={scheduleSyncImageBox}
              src={processedSrc!}
              alt={processedAlt}
              title={processedAlt}
              width={imgWidth}
              height={imgHeight}
              sizes={commonSizes}
              loading={priority ? "eager" : "lazy"}
              decoding="async"
              unoptimized={isDynamicImageSrc(processedSrc!)}
              draggable={false}
              style={{ width: "auto", height: "auto" }}
              className="max-h-full max-w-full object-contain"
            />

            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            >
              <Image
                src={originalSrc}
                alt={originalAlt}
                title={originalAlt}
                width={imgWidth}
                height={imgHeight}
                sizes={commonSizes}
                loading={priority ? "eager" : "lazy"}
                decoding="async"
                unoptimized={isDynamicImageSrc(originalSrc)}
                draggable={false}
                style={{ width: "auto", height: "auto" }}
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

        {watermarkOverlay && imgBox ? (
          <div
            aria-label="Selected watermark removal area"
            onPointerDown={(e) => {
              if (!onWatermarkBoxChange) return;
              e.stopPropagation();
              e.preventDefault();
              const startX = e.clientX;
              const startY = e.clientY;
              const init = { ...watermarkOverlay };
              const onMove = (ev: globalThis.PointerEvent) => {
                const dxPct = ((ev.clientX - startX) / Math.max(1, imgBox.width)) * 100;
                const dyPct = ((ev.clientY - startY) / Math.max(1, imgBox.height)) * 100;
                const xPct = Math.max(0, Math.min(100 - init.wPct, init.xPct + dxPct));
                const yPct = Math.max(0, Math.min(100 - init.hPct, init.yPct + dyPct));
                onWatermarkBoxChange({
                  xPct: Number(xPct.toFixed(1)),
                  yPct: Number(yPct.toFixed(1)),
                  wPct: init.wPct,
                  hPct: init.hPct,
                });
              };
              const onUp = () => {
                window.removeEventListener("pointermove", onMove);
                window.removeEventListener("pointerup", onUp);
              };
              window.addEventListener("pointermove", onMove);
              window.addEventListener("pointerup", onUp);
            }}
            className={`absolute rounded border-2 border-dashed border-amber-400 bg-amber-400/20 shadow-[0_0_0_1px_rgba(15,23,42,0.45)] ${onWatermarkBoxChange ? "cursor-move" : "pointer-events-none"
              }`}
            style={{
              left: `${imgBox.left + (imgBox.width * watermarkOverlay.xPct) / 100}px`,
              top: `${imgBox.top + (imgBox.height * watermarkOverlay.yPct) / 100}px`,
              width: `${(imgBox.width * watermarkOverlay.wPct) / 100}px`,
              height: `${(imgBox.height * watermarkOverlay.hPct) / 100}px`,
            }}
          >
            <span className="pointer-events-none absolute -top-5 left-0 rounded bg-amber-500 px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold whitespace-nowrap text-slate-950 shadow-xs">
              {onWatermarkBoxChange ? "Drag Box · Erase Area" : "Erase Area"}
            </span>
            {onWatermarkBoxChange ? (
              <div
                aria-label="Resize watermark removal box"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  const startX = e.clientX;
                  const startY = e.clientY;
                  const init = { ...watermarkOverlay };
                  const onMove = (ev: globalThis.PointerEvent) => {
                    const dwPct = ((ev.clientX - startX) / Math.max(1, imgBox.width)) * 100;
                    const dhPct = ((ev.clientY - startY) / Math.max(1, imgBox.height)) * 100;
                    const wPct = Math.max(3, Math.min(100 - init.xPct, init.wPct + dwPct));
                    const hPct = Math.max(3, Math.min(100 - init.yPct, init.hPct + dhPct));
                    onWatermarkBoxChange({
                      xPct: init.xPct,
                      yPct: init.yPct,
                      wPct: Number(wPct.toFixed(1)),
                      hPct: Number(hPct.toFixed(1)),
                    });
                  };
                  const onUp = () => {
                    window.removeEventListener("pointermove", onMove);
                    window.removeEventListener("pointerup", onUp);
                  };
                  window.addEventListener("pointermove", onMove);
                  window.addEventListener("pointerup", onUp);
                }}
                className="absolute -right-1.5 -bottom-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-xs border border-slate-900 bg-amber-400 shadow-xs"
              />
            ) : null}
          </div>
        ) : null}

        <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate rounded-md bg-slate-900/85 px-2 py-1 font-mono-tabular text-[10px] font-medium text-white shadow-sm backdrop-blur-xs sm:text-[11px]">
            {effectiveMode === "processed"
              ? `CLEAN · ${processedMeta}`
              : `SRC · ${originalMeta}`}
          </span>

          {processedSrc && effectiveMode === "split" && processedMeta ? (
            <span className="inline-flex min-w-0 shrink items-center gap-1.5 truncate rounded-md border border-emerald-400/30 bg-emerald-950/85 px-2 py-1 font-mono-tabular text-[10px] font-medium text-emerald-200 shadow-sm backdrop-blur-xs sm:text-[11px]">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              <span className="truncate">OUT · {processedMeta}</span>
            </span>
          ) : null}
        </div>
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
