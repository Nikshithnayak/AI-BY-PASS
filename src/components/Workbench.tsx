"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import {
  Copy,
  Download,
  Eraser,
  FileSearch,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Music,
  Plus,
  ShieldCheck,
  Sparkles,
  Type,
  UploadCloud,
} from "lucide-react";
import { CanvasCompare } from "@/components/CanvasCompare";
import { StudioBar } from "@/components/StudioBar";
import {
  FREE_QUOTA_DEFAULTS,
  PRO_PLAN_DEFAULTS,
  STARTER_PLAN_DEFAULTS,
} from "@/lib/pricing";
import type { WorkbenchPreset } from "@/lib/seo";
import type { MediaAssetItem } from "@/lib/workbench-types";

const ActiveWorkspaceStage = dynamic(
  () =>
    import("@/components/ActiveWorkspaceStage").then(
      (m) => m.ActiveWorkspaceStage
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-1 items-center justify-center p-8 font-mono-tabular text-xs text-slate-500">
        Loading studio workspace...
      </div>
    ),
  }
);

const WorkbenchModals = dynamic(
  () => import("@/components/WorkbenchModals").then((m) => m.WorkbenchModals),
  { ssr: false }
);

type HeroCategory = "image" | "video" | "audio" | "document" | "text";

const ALL_ACCEPTED_TYPES =
  "image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,audio/*,.mp3,.wav,.m4a,.ogg,.flac,application/pdf,.pdf,.docx,.pptx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation";

const HERO_CATEGORIES: Array<{
  id: HeroCategory;
  label: string;
  badge: string;
  headline: string;
  subcopy: string;
  formats: string[];
  accept: string;
  ctaLabel: string;
}> = [
  {
    id: "image",
    label: "Images",
    badge: "Instagram AI Info · LinkedIn C2PA · Gemini Logo",
    headline: "Remove AI Metadata, C2PA & Gemini Watermarks Free",
    subcopy:
      "Strip Instagram 'AI Info' IPTC flags, LinkedIn & Adobe C2PA Content Credentials, hidden ComfyUI/Midjourney/ChatGPT PNG prompt chunks, EXIF GPS, and Gemini corner stars cleanly.",
    formats: ["JPEG", "PNG", "WebP"],
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    ctaLabel: "Drop an Image to Inspect & Clean — No Sign-Up Required",
  },
  {
    id: "video",
    label: "Videos & Reels",
    badge: "Reels · Sora · Veo · QuickTime GPS",
    headline: "Strip MP4 AI Metadata, FFmpeg Tags & Corner Watermarks",
    subcopy:
      "Remove H.264/HEVC SEI user data, QuickTime GPS atoms, Lavf muxer strings, and C2PA boxes, clean corner badges cleanly, and upscale up to 4K 60fps.",
    formats: ["MP4", "MOV", "WebM"],
    accept: "video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm",
    ctaLabel: "Drop a Video to Inspect & Clean — No Sign-Up Required",
  },
  {
    id: "audio",
    label: "Music & Voice",
    badge: "ElevenLabs · Suno · Udio · Podcast Audio",
    headline: "Clean AI Voice & Music Tags Without Fidelity Loss",
    subcopy:
      "Strip ID3v2/BEXT/Vorbis generator headers and attenuate >18.5 kHz carrier energy across MP3, WAV, M4A, OGG, and FLAC while keeping speech crisp.",
    formats: ["MP3", "WAV", "M4A", "OGG", "FLAC"],
    accept: "audio/*,.mp3,.wav,.m4a,.ogg,.flac",
    ctaLabel: "Drop Audio to Inspect & Clean — No Sign-Up Required",
  },
  {
    id: "document",
    label: "Docs & PPTX",
    badge: "Resumes · PDF · Word · Slides",
    headline: "Scrub PDF, DOCX & PPTX Watermarks & Creator Fingerprints",
    subcopy:
      "Remove invisible zero-width Unicode tokens, Cyrillic homoglyphs, Word w:rsid edit trails, and PDF creator stamps while keeping ATS layout intact.",
    formats: ["PDF", "DOCX", "PPTX"],
    accept:
      "application/pdf,.pdf,.docx,.pptx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ctaLabel: "Drop PDF, DOCX or PPTX — No Sign-Up Required",
  },
  {
    id: "text",
    label: "Text & Prompts",
    badge: "Zero-Width · Homoglyphs · ChatGPT/Claude",
    headline: "Scrub Hidden AI Text Watermarks Instantly in Browser",
    subcopy:
      "Paste drafts, cover letters, or ChatGPT/Claude text to strip invisible zero-width tokens, mixed Cyrillic lookalikes, and repetitive filler — no sign-up required.",
    formats: ["Plain Text", "Markdown", "Prompts", "Resumes"],
    accept: "",
    ctaLabel: "Paste Text Below",
  },
];

function getInitialCategoryForPreset(preset?: WorkbenchPreset): HeroCategory {
  if (preset === "video-cleaner") return "video";
  if (preset === "audio-cleaner") return "audio";
  if (preset === "resume-cleaner") return "document";
  if (preset === "text-cleaner") return "text";
  return "image";
}

function getPresetOverrides(preset?: WorkbenchPreset): {
  title?: string;
  subnote?: string;
  cta?: string;
  accept?: string;
  allowAllCategories?: boolean;
} {
  if (preset === "gemini-watermark") {
    return {
      title: "Drop Gemini Images to Clean Corner Star & EXIF",
      subnote:
        "Inspects IPTC/C2PA headers locally in browser, then cleans the bottom-right sparkle mark cleanly without blur boxes.",
      cta: "Drop a Gemini Image to Clean — No Sign-Up Required",
    };
  }
  if (preset === "image-metadata") {
    return {
      title: "Drop Images to Strip C2PA, EXIF & PNG Prompts",
      subnote:
        "Clears Instagram 'AI Info' DigitalSourceType tags, LinkedIn/Adobe C2PA Content Credentials, and ComfyUI JSON chunks.",
      cta: "Drop an Image to Inspect & Clean — No Sign-Up Required",
    };
  }
  if (preset === "media-converter") {
    return {
      title: "Drop Any Photo, Video or Audio to Clean & Convert",
      subnote:
        "Convert JPG, PNG, WebP, MP4, MP3, WAV & M4A while stripping FFmpeg Lavf, C2PA, and EXIF headers cleanly.",
      cta: "Choose Photo, Video or Audio — No Sign-Up Required",
      accept: ALL_ACCEPTED_TYPES,
      allowAllCategories: true,
    };
  }
  if (preset === "enhancer") {
    return {
      title: "Drop Photos or Clips for HD & 4K 60fps Boost",
      subnote:
        "Boost sharpness, detail, and 4K 60fps clarity using Sharp and FFmpeg without writing AI metadata back.",
      cta: "Upload Image or Video for HD Boost — No Sign-Up",
      accept: ALL_ACCEPTED_TYPES,
      allowAllCategories: true,
    };
  }
  return {};
}

interface UploadTask {
  id: string;
  name: string;
  progress: number;
  status: "uploading" | "analyzing" | "error";
  error?: string;
}

interface LocalPreviewSummary {
  fileName: string;
  format: string;
  findingsCount: number;
  highSeverityCount: number;
  previewLabels: string[];
}

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const PPTX_MIME =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";

const ACCEPTED_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/x-m4a",
  "audio/ogg",
  "audio/flac",
  "audio/x-flac",
  "application/pdf",
  DOCX_MIME,
  PPTX_MIME,
]);

function resolveMime(file: File): string {
  const m = file.type.toLowerCase();
  if (ACCEPTED_MIME.has(m)) return m;
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "mov") return "video/quicktime";
  if (ext === "webm") return "video/webm";
  if (ext === "mp4") return "video/mp4";
  if (ext === "mp3") return "audio/mpeg";
  if (ext === "wav") return "audio/wav";
  if (ext === "m4a") return "audio/mp4";
  if (ext === "ogg") return "audio/ogg";
  if (ext === "flac") return "audio/flac";
  if (ext === "pdf") return "application/pdf";
  if (ext === "docx") return DOCX_MIME;
  if (ext === "pptx") return PPTX_MIME;
  return "image/jpeg";
}

export function Workbench({
  preset,
  embedded = false,
  dropTitle,
}: {
  preset?: WorkbenchPreset;
  embedded?: boolean;
  dropTitle?: string;
}) {
  const [requestedId, setRequestedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const localInspectInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("assetId");
    if (id) setRequestedId(id);
  }, []);

  const [assets, setAssets] = useState<MediaAssetItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [activeVersionId, setActiveVersionId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploads, setUploads] = useState<UploadTask[]>([]);
  const [localPreview, setLocalPreview] = useState<LocalPreviewSummary | null>(null);

  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [isGuestUser, setIsGuestUser] = useState(false);
  const [userPlan, setUserPlan] = useState<"FREE" | "STARTER" | "PRO">("FREE");
  const [canUsePaidTools, setCanUsePaidTools] = useState(false);
  const [neuralInpaintEnabled, setNeuralInpaintEnabled] = useState(false);

  const [heroCategory, setHeroCategory] = useState<HeroCategory>(() =>
    getInitialCategoryForPreset(preset)
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [upgradeMessage, setUpgradeMessage] = useState<string | null>(null);

  const [textInput, setTextInput] = useState("");
  const [textHumanize, setTextHumanize] = useState(true);
  const [textBusy, setTextBusy] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);
  const [textCopied, setTextCopied] = useState(false);
  const [textResult, setTextResult] = useState<{
    cleanedText: string;
    removed: {
      hiddenChars: number;
      unicodeTagBlocks: number;
      homoglyphs: number;
      totalSignals: number;
    };
    before: { riskScore: number; wordCount: number; flags: string[] };
    after: { riskScore: number; wordCount: number; flags: string[] };
  } | null>(null);

  const loadAssets = useCallback(
    async (preferId?: string) => {
      try {
        const meRes = await fetch("/api/v1/auth/me");
        const me = await meRes.json().catch(() => null);
        if (!me?.authenticated) {
          setAuthenticated(false);
          setIsGuestUser(false);
          setUserPlan("FREE");
          setCanUsePaidTools(false);
          setNeuralInpaintEnabled(Boolean(me?.neuralInpaintEnabled));
          setAssets([]);
          setSelectedId("");
          return;
        }
        setAuthenticated(true);
        setIsGuestUser(Boolean(me?.user?.isGuest));
        const plan =
          (me?.billing?.plan as "FREE" | "STARTER" | "PRO" | undefined) ?? "FREE";
        setUserPlan(plan);
        setCanUsePaidTools(
          Boolean(me?.billing?.isPaid || plan === "STARTER" || plan === "PRO")
        );
        setNeuralInpaintEnabled(Boolean(me?.neuralInpaintEnabled));

        const res = await fetch("/api/v1/media?limit=60");
        if (res.status === 401) {
          setAuthenticated(false);
          setAssets([]);
          return;
        }
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message || "Failed to load media");
        const list = (json.items || []) as MediaAssetItem[];
        setAssets(list);
        setSelectedId((prev) => {
          const target = preferId || requestedId || prev;
          if (target && list.some((a) => a.id === target)) return target;
          return embedded && !preferId && !requestedId ? "" : list[0]?.id || "";
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load workspace");
      } finally {
        setLoading(false);
      }
    },
    [embedded, requestedId]
  );

  useEffect(() => {
    void loadAssets();
    const onRefresh = () => void loadAssets();
    window.addEventListener("acr:refresh-bar", onRefresh);
    return () => window.removeEventListener("acr:refresh-bar", onRefresh);
  }, [loadAssets]);

  const currentAsset = useMemo(
    () => assets.find((a) => a.id === selectedId) || null,
    [assets, selectedId]
  );

  const activeVersion = useMemo(
    () => currentAsset?.versions.find((v) => v.id === activeVersionId) || null,
    [currentAsset, activeVersionId]
  );

  async function inspectLocallyOnly(file: File) {
    const { inspectBrowserMediaFile } = await import("@/lib/client-forensics");
    const result = await inspectBrowserMediaFile(file);
    setLocalPreview({
      fileName: result.fileName,
      format: result.format,
      findingsCount: result.findings.length,
      highSeverityCount: result.findings.filter((f) => f.severity === "high").length,
      previewLabels: result.findings.slice(0, 3).map((f) => f.label),
    });
  }

  async function ensureGuestSession(): Promise<boolean> {
    if (authenticated) return true;
    try {
      const gRes = await fetch("/api/v1/auth/guest", { method: "POST" });
      const gJson = await gRes.json().catch(() => null);
      if (!gRes.ok || !gJson?.authenticated) {
        setAuthModalOpen(true);
        return false;
      }
      setAuthenticated(true);
      setIsGuestUser(true);
      window.dispatchEvent(new Event("acr:refresh-bar"));
      return true;
    } catch {
      setAuthModalOpen(true);
      return false;
    }
  }

  async function uploadSingleFile(file: File) {
    const taskId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setUploads((prev) => [
      { id: taskId, name: file.name, progress: 5, status: "uploading" },
      ...prev,
    ]);

    try {
      const okSession = await ensureGuestSession();
      if (!okSession) {
        setUploads((prev) => prev.filter((u) => u.id !== taskId));
        return;
      }
      const contentType = resolveMime(file);
      const presignRes = await fetch("/api/v1/uploads/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          contentType,
          sizeBytes: file.size,
        }),
      });
      const presign = await presignRes.json();
      if (!presignRes.ok) {
        throw new Error(presign?.error?.message || "Upload rejected");
      }

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(presign.upload.method, presign.upload.url);
        for (const [k, v] of Object.entries(
          presign.upload.headers as Record<string, string>
        )) {
          xhr.setRequestHeader(k, v);
        }
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            const pct = Math.min(88, Math.round((ev.loaded / ev.total) * 88));
            setUploads((prev) =>
              prev.map((u) => (u.id === taskId ? { ...u, progress: pct } : u))
            );
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error(`Upload error (${xhr.status})`));
        };
        xhr.onerror = () => reject(new Error("Network error"));
        xhr.send(file);
      });

      setUploads((prev) =>
        prev.map((u) =>
          u.id === taskId ? { ...u, progress: 94, status: "analyzing" } : u
        )
      );

      const completeRes = await fetch("/api/v1/uploads/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storageKey: presign.storageKey,
          originalName: presign.originalName,
        }),
      });
      const complete = await completeRes.json();
      if (!completeRes.ok) {
        throw new Error(complete?.error?.message || "Invalid media file");
      }

      setUploads((prev) => prev.filter((u) => u.id !== taskId));
      await loadAssets(complete.asset.id);
    } catch (err) {
      setUploads((prev) =>
        prev.map((u) =>
          u.id === taskId
            ? {
                ...u,
                status: "error",
                error: err instanceof Error ? err.message : "Upload failed",
              }
            : u
        )
      );
    }
  }

  function triggerFilePicker(customAccept?: string) {
    if (fileInputRef.current) {
      fileInputRef.current.accept =
        typeof customAccept === "string" && customAccept.length > 0
          ? customAccept
          : ALL_ACCEPTED_TYPES;
      fileInputRef.current.click();
    }
  }

  function handleFileList(list: FileList | null) {
    if (!list || list.length === 0) return;
    setError(null);
    for (const file of Array.from(list)) {
      void uploadSingleFile(file);
    }
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    handleFileList(e.dataTransfer.files);
  }

  async function runTextScrub() {
    if (!textInput.trim()) return;
    setTextBusy(true);
    setTextError(null);
    setTextCopied(false);
    try {
      const res = await fetch("/api/v1/text/clean", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textInput,
          humanizeText: textHumanize,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to clean text");
      }
      setTextResult(json);
    } catch (err) {
      setTextError(err instanceof Error ? err.message : "Text clean failed");
    } finally {
      setTextBusy(false);
    }
  }

  const currentHero =
    HERO_CATEGORIES.find((c) => c.id === heroCategory) ?? HERO_CATEGORIES[0];
  const presetOverrides = getPresetOverrides(preset);
  const initialInspectorTab = preset === "media-converter" ? "export" : "inspect";
  const initialWmPreset = "gemini_br" as const;
  const activeAccept = presetOverrides.accept ?? currentHero.accept;

  const workspaceCards = (
    <div className="grid gap-5 lg:grid-cols-[1.06fr_0.94fr] lg:items-stretch">
      <div className="liquid-glass-card flex flex-col justify-between rounded-2xl border border-white/80 p-5 sm:p-7">
        {heroCategory === "text" ? (
          <div className="flex flex-1 flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  {currentHero.badge}
                </span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  Zero Server Storage · No Sign-Up
                </span>
              </div>
              <h2 className="font-display mt-1 text-lg font-bold tracking-tight text-slate-900">
                Paste Text to Strip Hidden AI Tokens
              </h2>
              <textarea
                rows={6}
                aria-label="Paste AI text to strip hidden characters"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Paste ChatGPT, Claude, or Gemini text (zero-width chars, Cyrillic lookalikes, or cover letters)..."
                className="mt-2.5 w-full rounded-xl border border-slate-200 bg-white/95 p-3 font-sans text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
              />
              <label className="mt-2 flex items-center gap-2 text-[11px] font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={textHumanize}
                  onChange={(e) => setTextHumanize(e.target.checked)}
                  className="accent-[#2563EB]"
                />
                Also normalize repetitive AI transitions (keeps meaning intact)
              </label>
              {textError ? (
                <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700">
                  {textError}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={textBusy || !textInput.trim()}
                onClick={() => void runTextScrub()}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                {textBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {textBusy ? "Scrubbing..." : "Scrub Hidden Characters — No Sign-Up"}
              </button>
              {textResult ? (
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(textResult.cleanedText);
                    setTextCopied(true);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {textCopied ? "Copied" : "Copy Clean Text"}
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={onDrop}
            className={`flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white/80 text-center transition hover:border-[#2563EB] ${
              embedded ? "px-4 py-5" : "px-5 py-7"
            }`}
          >
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] ring-1 ring-blue-100 ${embedded ? "mb-2" : "mb-3"}`}>
              <UploadCloud className="h-5 w-5" aria-hidden="true" />
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              Runs locally in your browser — zero server upload for inspection
            </span>

            <h2 className="font-display mt-2.5 text-lg font-bold tracking-tight text-slate-900">
              {dropTitle ?? presetOverrides.title ?? `Drop ${currentHero.label} to Inspect & Clean`}
            </h2>
            <p className="text-pretty-body mt-1.5 max-w-md text-xs leading-relaxed text-slate-600">
              {presetOverrides.subnote ??
                "Starts cleaning immediately without creating an account. Keeps originals isolated while producing a verified clean export."}
            </p>

            <div className="mt-5 flex min-h-[40px] flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => triggerFilePicker(activeAccept)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{presetOverrides.cta ?? currentHero.ctaLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => localInspectInputRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <FileSearch className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                <span>Inspect Locally (0 Upload)</span>
              </button>
            </div>

            {localPreview ? (
              <div className="mt-3 w-full rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-left text-[11px] text-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-900">
                  <span>
                    Local Browser Scan ({localPreview.format}): {localPreview.findingsCount} tag
                    {localPreview.findingsCount === 1 ? "" : "s"} found
                  </span>
                  <Link href="/metadata-inspector" className="text-[#2563EB] hover:underline">
                    Full JSON Report →
                  </Link>
                </div>
                {localPreview.previewLabels.length > 0 ? (
                  <p className="mt-0.5 truncate font-mono-tabular text-[10px] text-slate-600">
                    {localPreview.previewLabels.join(" · ")}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-medium text-slate-600">
              {currentHero.formats.map((fmt) => (
                <span key={fmt} className="rounded-md bg-slate-100 px-2 py-0.5">
                  {fmt}
                </span>
              ))}
            </div>
          </div>
        )}

        <p className="mt-3 text-center text-[11px] font-medium text-slate-600">
          Free Without Sign-Up: {FREE_QUOTA_DEFAULTS.imagesPerDay} IMG ·{" "}
          {FREE_QUOTA_DEFAULTS.documentsPerDay} DOC · {FREE_QUOTA_DEFAULTS.audioPerDay} AUD ·{" "}
          {FREE_QUOTA_DEFAULTS.videosPerDay} VID/day · Starter $
          {STARTER_PLAN_DEFAULTS.priceUsdFormatted}/mo · Pro $
          {PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo
        </p>
      </div>

      <div className="liquid-glass-card flex flex-col justify-between rounded-2xl border border-white/80 p-5 sm:p-6">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Eraser className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
              Before &amp; After Preview Stage
            </span>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
              {currentHero.label}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            {heroCategory === "image"
              ? "Drag the slider across our Gemini corner-star sample—corner logo erased & EXIF/C2PA metadata stripped cleanly."
              : heroCategory === "text"
                ? "See zero-width characters, Unicode tag blocks, and Cyrillic homoglyphs stripped in real time."
                : "Drop your file to inspect embedded container atoms and generate a verified clean export."}
          </p>
        </div>

        {heroCategory === "image" ? (
          <div className="my-4 aspect-[16/10] max-h-60 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
            <CanvasCompare
              originalSrc="/samples/before-gemini.webp"
              processedSrc="/samples/after-gemini.webp"
              originalAlt="AI portrait showing bottom-right Gemini star watermark before cleaning"
              processedAlt="Clean portrait after Gemini corner star removal and EXIF/C2PA metadata scrubbing"
              originalMeta="GEMINI ★ SRC · 960×600"
              processedMeta="GEMINI CLEAN · 0 WATERMARKS"
              mode="split"
              width={960}
              height={600}
              priority={!embedded}
            />
          </div>
        ) : heroCategory === "text" ? (
          <div className="my-4 flex flex-1 flex-col justify-between gap-2.5 rounded-xl border border-slate-200 bg-white/90 p-3.5 text-xs">
            {textResult ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded bg-rose-100 px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-rose-700">
                    Removed {textResult.removed.totalSignals} signals (
                    {textResult.removed.hiddenChars} zero-width ·{" "}
                    {textResult.removed.homoglyphs} homoglyphs)
                  </span>
                  <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-emerald-700">
                    Risk {textResult.before.riskScore}% → {textResult.after.riskScore}%
                  </span>
                </div>
                <pre className="max-h-40 flex-1 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-2.5 font-sans text-[11px] leading-relaxed text-slate-800">
                  {textResult.cleanedText}
                </pre>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3">
                  <p className="text-[10px] font-bold uppercase text-rose-700">
                    Before Scrub
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-600">
                    Hidden U+200B zero-width spaces, U+E0000 tags &amp; Cyrillic lookalike
                    letters (`а`, `е`, `о`).
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
                  <p className="text-[10px] font-bold uppercase text-emerald-700">
                    After Scrub
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-700">
                    Clean normalized UTF-8 ASCII letters ready for Google Docs, ATS systems,
                    and publishing.
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="my-4 grid grid-cols-2 gap-3">
            <div className="flex flex-col justify-between rounded-xl border border-rose-200/80 bg-rose-50/50 p-3.5">
              <div className="flex items-center justify-between">
                <span className="rounded bg-rose-700 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                  Before
                </span>
                <span className="text-[10px] font-medium text-rose-700">
                  Original File
                </span>
              </div>
              <div className="my-4 flex h-24 items-center justify-center rounded-lg border border-dashed border-rose-200 bg-white/80 p-2 text-center">
                <p className="text-[11px] font-medium text-slate-600">
                  {heroCategory === "video"
                    ? "MP4 Atoms + FFmpeg Lavf + Encoder SEI + Corner Logo"
                    : heroCategory === "audio"
                      ? "AI Generator ID3 / BEXT Headers & Carrier Tone"
                      : "Hidden Zero-Width Tokens, w:rsid & PieceInfo"}
                </p>
              </div>
              <p className="text-[10px] font-medium text-rose-700">
                Traceable tags &amp; watermarks present
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5">
              <div className="flex items-center justify-between">
                <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                  After
                </span>
                <span className="text-[10px] font-medium text-emerald-700">
                  Clean Export
                </span>
              </div>
              <div className="my-4 flex h-24 items-center justify-center rounded-lg border border-dashed border-emerald-200 bg-white/80 p-2 text-center">
                <p className="text-[11px] font-medium text-slate-700">
                  {heroCategory === "video"
                    ? "SEI Stripped + Dual Delogo Clean + 4K 60fps Option"
                    : heroCategory === "audio"
                      ? "Zero Generator Tags + Clean Stereo Export"
                      : "Normalized UTF-8 Text + Clean Author & ATS Structure"}
                </p>
              </div>
              <p className="text-[10px] font-medium text-emerald-700">
                Verified tag-free output ready to download
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white/80 px-3.5 py-2.5 text-[11px]">
          <Link
            href="/metadata-inspector"
            className="font-semibold text-slate-700 hover:text-[#2563EB] hover:underline"
          >
            Want a zero-upload JSON header audit? Open Inspector →
          </Link>
          <Link
            href="/billing"
            className="font-semibold text-[#2563EB] hover:underline"
          >
            Starter ${STARTER_PLAN_DEFAULTS.priceUsdFormatted} · Pro $
            {PRO_PLAN_DEFAULTS.priceUsdFormatted} →
          </Link>
        </div>
      </div>
    </div>
  );

  const sharedInputsAndNotifications = (
    <>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ALL_ACCEPTED_TYPES}
        className="hidden"
        onChange={(e) => {
          handleFileList(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={localInspectInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm,.png,.jpg,.jpeg,.webp,.mp4,.mov,.webm"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void inspectLocallyOnly(f);
          e.target.value = "";
        }}
      />

      {dragActive ? (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs">
          <div className="rounded-2xl border-2 border-dashed border-[#2563EB] bg-white px-10 py-8 text-center shadow-2xl">
            <UploadCloud className="mx-auto mb-2 h-8 w-8 text-[#2563EB]" />
            <p className="font-display text-base font-semibold text-slate-900">
              Drop files to inspect and clean
            </p>
            <p className="mt-1 font-mono-tabular text-xs text-slate-500">
              JPEG · PNG · WebP · MP4 · MOV · WebM · PDF · DOCX · PPTX
            </p>
          </div>
        </div>
      ) : null}

      {uploads.length > 0 ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2">
          <div className="flex flex-wrap items-center gap-4">
            {uploads.map((u) => (
              <div key={u.id} className="flex items-center gap-2 text-xs">
                {u.status === "error" ? (
                  <span className="font-medium text-rose-700">
                    {u.name}: {u.error}
                  </span>
                ) : (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
                    <span className="max-w-44 truncate font-medium text-slate-800">
                      {u.name}
                    </span>
                    <span className="font-mono-tabular text-blue-700">
                      {u.status === "analyzing" ? "Inspecting..." : `${u.progress}%`}
                    </span>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="underline hover:text-rose-900"
          >
            Dismiss
          </button>
        </div>
      ) : null}
    </>
  );

  if (embedded) {
    return (
      <section
        aria-label="Interactive Media Cleaner"
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setDragActive(false);
        }}
        onDrop={onDrop}
        className="space-y-4"
      >
        {sharedInputsAndNotifications}

        {presetOverrides.allowAllCategories ? (
          <div
            role="tablist"
            aria-label="Choose format category"
            className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
          >
            {HERO_CATEGORIES.map((cat) => {
              const selected = cat.id === heroCategory;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setHeroCategory(cat.id)}
                  className={`inline-flex min-h-[34px] items-center justify-center rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    selected
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        ) : null}

        {!currentAsset ? (
          workspaceCards
        ) : (
          <div className="flex min-h-[680px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#F4F6F9] shadow-xs">
            <ActiveWorkspaceStage
              assets={assets}
              currentAsset={currentAsset}
              isGuestUser={isGuestUser}
              userPlan={userPlan}
              canUsePaidTools={canUsePaidTools}
              neuralInpaintEnabled={neuralInpaintEnabled}
              initialInspectorTab={initialInspectorTab}
              initialWmPreset={initialWmPreset}
              onSetAssets={setAssets}
              onSelectId={setSelectedId}
              onActiveVersionChange={setActiveVersionId}
              onReloadAssets={loadAssets}
              onTriggerFilePicker={() => triggerFilePicker(activeAccept)}
              onRequireAuth={() => setAuthModalOpen(true)}
              onRequireUpgrade={(msg) => setUpgradeMessage(msg)}
              onError={setError}
            />
          </div>
        )}

        {authModalOpen || upgradeMessage ? (
          <WorkbenchModals
            authModalOpen={authModalOpen}
            onCloseAuthModal={() => setAuthModalOpen(false)}
            upgradeMessage={upgradeMessage}
            onCloseUpgradeMessage={() => setUpgradeMessage(null)}
            userPlan={userPlan}
          />
        ) : null}
      </section>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragActive(false);
      }}
      onDrop={onDrop}
      className={`flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900 ${
        currentAsset ? "lg:h-screen lg:overflow-hidden" : ""
      }`}
    >
      <StudioBar
        onAddMedia={() => triggerFilePicker()}
        rightSlot={
          currentAsset ? (
            <a
              href={
                activeVersion
                  ? `/api/v1/media/${currentAsset.id}/download?versionId=${activeVersion.id}`
                  : `/api/v1/media/${currentAsset.id}/download`
              }
              aria-label={
                activeVersion
                  ? `Download v${activeVersion.versionNumber}`
                  : "Download Source"
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap text-slate-700 shadow-xs transition hover:bg-slate-50 sm:text-sm"
            >
              <Download className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span className="hidden sm:inline">
                {activeVersion
                  ? `Download v${activeVersion.versionNumber}`
                  : "Download Source"}
              </span>
            </a>
          ) : null
        }
      />

      {sharedInputsAndNotifications}

      {loading ? (
        <div className="flex flex-1 items-center justify-center font-mono-tabular text-xs text-slate-500">
          Loading studio workspace...
        </div>
      ) : !currentAsset ? (
        <main className="studio-shader-mesh relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-8 sm:px-6 sm:py-12">
          <div className="relative z-10 w-full max-w-5xl space-y-6">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs font-medium text-[#2563EB]">
                Free AI Content Remover · Browser Inspection &amp; Studio Scrubbing
              </p>
              <h1 className="font-display mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                {currentHero.headline}
              </h1>
              <p className="text-pretty-body mx-auto mt-2.5 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                {currentHero.subcopy}
              </p>

              <div
                role="tablist"
                aria-label="Choose media category"
                className="mx-auto mt-5 grid max-w-3xl grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/90 bg-white/85 p-1.5 shadow-xs backdrop-blur-xs sm:grid-cols-5"
              >
                {HERO_CATEGORIES.map((cat) => {
                  const selected = cat.id === heroCategory;
                  const Icon =
                    cat.id === "image"
                      ? ImageIcon
                      : cat.id === "video"
                        ? Film
                        : cat.id === "audio"
                          ? Music
                          : cat.id === "document"
                            ? FileText
                            : Type;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setHeroCategory(cat.id)}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        selected
                          ? "bg-[#2563EB] text-white shadow-xs"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {workspaceCards}
          </div>
        </main>
      ) : (
        <ActiveWorkspaceStage
          assets={assets}
          currentAsset={currentAsset}
          isGuestUser={isGuestUser}
          userPlan={userPlan}
          canUsePaidTools={canUsePaidTools}
          neuralInpaintEnabled={neuralInpaintEnabled}
          initialInspectorTab={initialInspectorTab}
          initialWmPreset={initialWmPreset}
          onSetAssets={setAssets}
          onSelectId={setSelectedId}
          onActiveVersionChange={setActiveVersionId}
          onReloadAssets={loadAssets}
          onTriggerFilePicker={() => fileInputRef.current?.click()}
          onRequireAuth={() => setAuthModalOpen(true)}
          onRequireUpgrade={(msg) => setUpgradeMessage(msg)}
          onError={setError}
        />
      )}

      {authModalOpen || upgradeMessage ? (
        <WorkbenchModals
          authModalOpen={authModalOpen}
          onCloseAuthModal={() => setAuthModalOpen(false)}
          upgradeMessage={upgradeMessage}
          onCloseUpgradeMessage={() => setUpgradeMessage(null)}
          userPlan={userPlan}
        />
      ) : null}
    </div>
  );
}
