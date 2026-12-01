"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, CheckCircle2, FileText, Film, Image as ImageIcon, Music, ShieldAlert, Sparkles } from "lucide-react";
import { getReducedFadeTransition, motionTokens, springs } from "@/lib/motion-tokens";

interface SamplePreset {
  id: "image" | "video" | "audio" | "document";
  tabLabel: string;
  fileName: string;
  badge: string;
  href: string;
  beforeScore: number;
  afterScore: number;
  detectedSignals: Array<{ tag: string; detail: string }>;
  cleanAction: string;
  outputNote: string;
}

const SAMPLES: SamplePreset[] = [
  {
    id: "image",
    tabLabel: "Image PNG",
    fileName: "product-render.png",
    badge: "ComfyUI + C2PA",
    href: "/ai-image-remover",
    beforeScore: 92,
    afterScore: 0,
    detectedSignals: [
      { tag: "C2PA:Manifest", detail: "Present (OpenAI / JUMBF box)" },
      { tag: "PNG:parameters", detail: "Prompt, seed & LoRA workflow JSON" },
      { tag: "EXIF:GPSLatitude", detail: "Camera make & coordinates" },
    ],
    cleanAction: "sRGB Pixel Decode + HD Image Enhance",
    outputNote: "Export clean JPG, PNG, WebP, or H.264 MP4",
  },
  {
    id: "video",
    tabLabel: "Video MP4",
    fileName: "generated-clip.mp4",
    badge: "H.264 SEI + Atoms",
    href: "/ai-video-cleaner",
    beforeScore: 86,
    afterScore: 0,
    detectedSignals: [
      { tag: "H264:SEI", detail: "Encoder user_data bitstream string" },
      { tag: "QuickTime:Location", detail: "ISO6709 GPS & creation atoms" },
      { tag: "MP4:encoder", detail: "Lavf / generator software signature" },
    ],
    cleanAction: "FFmpeg filter_units + 4K 60fps Boost",
    outputNote: "Stream clean MP4 or extract clean JPG frame",
  },
  {
    id: "audio",
    tabLabel: "Audio MP3",
    fileName: "voiceover-take.mp3",
    badge: "ElevenLabs / Suno",
    href: "/ai-audio-cleaner",
    beforeScore: 84,
    afterScore: 0,
    detectedSignals: [
      { tag: "ID3:TSSE", detail: "ElevenLabs / Lavf encoding header" },
      { tag: "ID3:TXXX", detail: "Generation model & comment tag" },
      { tag: "Spectral >18.5kHz", detail: "High-frequency ultrasonic band" },
    ],
    cleanAction: "Metadata Strip + Ultrasonic Roll-Off",
    outputNote: "Export clean MP3, WAV, M4A, OGG, or FLAC",
  },
  {
    id: "document",
    tabLabel: "Resume PDF",
    fileName: "candidate-resume.pdf",
    badge: "Unicode + RSID",
    href: "/resume-pdf-ai-remover",
    beforeScore: 78,
    afterScore: 0,
    detectedSignals: [
      { tag: "Unicode:U+200B", detail: "14 zero-width & tag codepoints" },
      { tag: "Homoglyphs", detail: "Mixed Cyrillic lookalike characters" },
      { tag: "XMP:CreatorTool", detail: "Generator tool & DOCX w:rsid trails" },
    ],
    cleanAction: "Unicode Scrub + ATS Readability Audit",
    outputNote: "Preserves layout & ATS keyword parsing",
  },
];

function SampleIcon({ id }: { id: SamplePreset["id"] }) {
  if (id === "video") return <Film className="h-3.5 w-3.5" />;
  if (id === "audio") return <Music className="h-3.5 w-3.5" />;
  if (id === "document") return <FileText className="h-3.5 w-3.5" />;
  return <ImageIcon className="h-3.5 w-3.5" />;
}

export function InteractiveSampleDemo() {
  const [activeId, setActiveId] = useState<SamplePreset["id"]>("image");
  const reduced = useReducedMotion();
  const active = SAMPLES.find((s) => s.id === activeId) ?? SAMPLES[0];

  return (
    <aside
      aria-label="Sample AI Metadata Inspection Preview"
      className="liquid-glass-card flex flex-col justify-between rounded-2xl border border-white/80 p-5 text-left"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Sample Pipeline Inspector</span>
          </div>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-slate-600">
            Illustrative Demo
          </span>
        </div>

        {/* Category Switcher with shared pill indicator */}
        <div
          role="tablist"
          aria-label="Choose media format demo"
          className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-slate-200/80 bg-slate-100/90 p-1 sm:grid-cols-4"
        >
          {SAMPLES.map((sample) => {
            const selected = sample.id === active.id;
            return (
              <button
                key={sample.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setActiveId(sample.id)}
                className={`relative flex min-h-[34px] items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                  selected ? "text-slate-900" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {selected ? (
                  <motion.span
                    layoutId={reduced ? undefined : "sample-demo-tab"}
                    transition={springs.pill}
                    className="absolute inset-0 rounded-lg bg-white shadow-xs"
                  />
                ) : null}
                <span className="relative z-10 flex items-center gap-1">
                  <SampleIcon id={sample.id} />
                  <span>{sample.tabLabel}</span>
                </span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active.id}
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: motionTokens.distance.xs }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 1 } : { opacity: 0, y: -motionTokens.distance.xs }}
            transition={getReducedFadeTransition(reduced)}
            className="mt-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white/95 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="truncate font-mono-tabular text-xs font-bold text-slate-900">
                  {active.fileName}
                </p>
                <p className="text-[11px] text-slate-500">{active.badge}</p>
              </div>
              <div className="flex items-center gap-1.5 font-mono-tabular text-xs font-bold">
                <span className="rounded-md bg-rose-50 px-2 py-0.5 text-rose-700">
                  {active.beforeScore}
                </span>
                <span className="text-slate-400">→</span>
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-700">
                  {active.afterScore}
                </span>
              </div>
            </div>

            {/* Before vs After AI Risk Bar (animates transform/scaleX only) */}
            <div className="rounded-xl border border-slate-200/80 bg-white/95 p-3">
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1 font-semibold text-rose-700">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Before: {active.beforeScore}/100 AI Risk
                </span>
                <span className="flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  After Scrub: {active.afterScore}/100
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <motion.div
                  key={`bar-${active.id}`}
                  initial={{ scaleX: active.beforeScore / 100 }}
                  animate={{ scaleX: 1 }}
                  transition={getReducedFadeTransition(reduced)}
                  style={{ originX: 0 }}
                  className="h-full w-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400"
                />
              </div>
            </div>

            <ul className="space-y-1.5">
              {active.detectedSignals.map((sig) => (
                <li
                  key={sig.tag}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/70 bg-white/85 px-3 py-1.5 text-[11px]"
                >
                  <code className="font-mono-tabular font-semibold text-slate-800">
                    {sig.tag}
                  </code>
                  <span className="truncate text-slate-500">{sig.detail}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 text-[11px]">
        <span className="font-medium text-slate-600">{active.outputNote}</span>
        <Link
          href={active.href}
          className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
        >
          <span>Explore {active.tabLabel.split(" ")[0]} Tool</span>
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </aside>
  );
}
