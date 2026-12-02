"use client";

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
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eraser,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  LogIn,
  Music,
  Copy,
  FileCheck2,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Type,
  UploadCloud,
  UserPlus,
} from "lucide-react";
import { formatBytes, formatDuration } from "@/lib/format";
import {
  SYSTEM_DOCUMENT_PRESETS,
  SYSTEM_IMAGE_PRESETS,
  SYSTEM_VIDEO_PRESETS,
} from "@/lib/presets";
import {
  CanvasCompare,
  sizeDeltaLabel,
  type WatermarkOverlayBox,
} from "@/components/CanvasCompare";
import { StudioBar } from "@/components/StudioBar";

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
      badge: "AI Photos · Logos · Gemini Marks",
      headline: "Remove AI Metadata, Gemini Watermarks & Restore HD Clarity",
      subcopy:
        "Strip C2PA Content Credentials, Stable Diffusion / OpenAI / Flux prompt chunks, EXIF GPS tags, and visible corner watermarks cleanly.",
      formats: ["JPEG", "PNG", "WebP"],
      accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
      ctaLabel: "Select Images",
    },
    {
      id: "video",
      label: "Videos & Reels",
      badge: "Reels · Shorts · AI Clips",
      headline: "Deep-Clean Reels & Videos: SEI Stripping, Delogo & 4K Boost",
      subcopy:
        "Remove H.264/HEVC encoder SEI atoms, strip C2PA boxes, erase corner watermarks with delogo reconstruction, and add subtle organic grain & audio wash.",
      formats: ["MP4", "MOV", "WebM"],
      accept: "video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm",
      ctaLabel: "Select Videos & Reels",
    },
    {
      id: "audio",
      label: "Music & Voice",
      badge: "ElevenLabs · Suno · Voiceovers",
      headline: "Clean AI Voice & Music Tags Without Fidelity Loss",
      subcopy:
        "Strip ID3/BEXT generator headers and attenuate 20kHz+ synthetic carrier signatures while keeping vocals and music punchy.",
      formats: ["MP3", "WAV", "M4A", "OGG", "FLAC"],
      accept: "audio/*,.mp3,.wav,.m4a,.ogg,.flac",
      ctaLabel: "Select Music or Voice",
    },
    {
      id: "document",
      label: "Docs & PPTX",
      badge: "Resumes · PDF · Word · Slides",
      headline: "Scrub PDF, DOCX & PPTX Watermarks & Creator Fingerprints",
      subcopy:
        "Remove invisible zero-width Unicode tokens, homoglyphs, w:rsid trails, and PieceInfo generator markers while keeping ATS formatting intact.",
      formats: ["PDF", "DOCX", "PPTX"],
      accept:
        "application/pdf,.pdf,.docx,.pptx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation",
      ctaLabel: "Select PDF, DOCX or PPTX",
    },
    {
      id: "text",
      label: "Text & Prompts",
      badge: "Zero-Width · Homoglyphs · ChatGPT/Claude",
      headline: "Scrub Hidden AI Text Watermarks Instantly in Browser",
      subcopy:
        "Paste drafts, cover letters, or ChatGPT/Claude text to strip invisible zero-width tokens, mixed Cyrillic lookalikes, and robotic phrasing — no signup needed.",
      formats: ["Plain Text", "Markdown", "Prompts", "Resumes"],
      accept: "",
      ctaLabel: "Paste Text Below",
    },
  ];

interface MediaVersionItem {
  id: string;
  versionNumber: number;
  label: string;
  mimeType: string;
  format: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  codec: string | null;
  metadataStripped: boolean;
  provenanceStatus: string;
  createdAt: string;
}

interface MediaAssetItem {
  id: string;
  originalName: string;
  mediaType: "IMAGE" | "VIDEO" | "DOCUMENT" | "AUDIO";
  format: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  fps: number | null;
  codec: string | null;
  hasAudio: boolean | null;
  createdAt: string;
  versions: MediaVersionItem[];
  provenanceRecords: Array<{ status: string; manifestPresent: boolean }>;
  metadataReports: Array<{ riskLevel: string }>;
}

interface FieldEntry {
  category: string;
  key: string;
  value: string;
  sensitivity: string;
  reason?: string;
}

interface DocumentAuditView {
  pageOrSlideCount: number;
  aiAudit: {
    wordCount: number;
    sentenceCount: number;
    avgSentenceLength: number;
    burstiness: number;
    hiddenCharCount: number;
    tagBlockCount: number;
    homoglyphCount: number;
    emDashCount: number;
    aiClicheMatches: string[];
    aiRiskScore: number;
    aiRiskLevel: string;
  };
  atsAudit: {
    isResumeLikely: boolean;
    textExtractable: boolean;
    atsScore: number;
    hasContactEmail: boolean;
    hasPhone: boolean;
    hasActionVerbs: boolean;
    hasQuantifiedMetrics: boolean;
    detectedSections: string[];
    warnings: string[];
  };
  textPreview: string;
}

interface MetadataPayload {
  before: {
    riskLevel: string;
    aiRiskScore?: number;
    summary: {
      totalFields?: number;
      sensitiveCount?: number;
      aiTagCount?: number;
      aiRiskScore?: number;
      hasGps?: boolean;
      fields?: FieldEntry[];
    };
    rawMetadata?: {
      documentAudit?: DocumentAuditView;
    };
  } | null;
  after: {
    riskLevel: string;
    aiRiskScore?: number;
    removedFieldsCount: number;
    byteDelta: number;
    summary: {
      totalFields?: number;
      aiRiskScore?: number;
      fields?: FieldEntry[];
      diff?: {
        removedCount: number;
        byteDelta: number;
        removedFields?: FieldEntry[];
      };
    };
    rawMetadata?: {
      documentAudit?: DocumentAuditView;
    };
  } | null;
  provenance: {
    before: {
      status: string;
      manifestPresent: boolean;
      generatorDetected: string | null;
      disclosures: string[];
    } | null;
    after: {
      status: string;
      manifestPresent: boolean;
    } | null;
  };
}

interface UploadTask {
  id: string;
  name: string;
  progress: number;
  status: "uploading" | "analyzing" | "error";
  error?: string;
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

export function Workbench() {
  const [requestedId, setRequestedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("assetId");
    if (id) setRequestedId(id);
  }, []);

  const [assets, setAssets] = useState<MediaAssetItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [activeVersionId, setActiveVersionId] = useState<string>("");
  const [viewMode, setViewMode] = useState<"split" | "original" | "processed">("split");
  const [inspectorTab, setInspectorTab] = useState<"inspect" | "export" | "history">("inspect");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dragActive, setDragActive] = useState(false);
  const [uploads, setUploads] = useState<UploadTask[]>([]);

  const [meta, setMeta] = useState<MetadataPayload | null>(null);

  // Image export controls
  const [imgFormat, setImgFormat] = useState<"webp" | "jpeg" | "png" | "avif">("webp");
  const [imgQuality, setImgQuality] = useState(90);
  const [imgWidth, setImgWidth] = useState("");
  const [imgHeight, setImgHeight] = useState("");
  const [imgFit, setImgFit] = useState<"cover" | "contain" | "inside">("cover");
  const [imgSharpen, setImgSharpen] = useState(0);
  const [imgBrightness, setImgBrightness] = useState(1);
  const [imgSaturation, setImgSaturation] = useState(1);
  const [imgContrast, setImgContrast] = useState(false);
  const [imgDenoise, setImgDenoise] = useState<"0" | "3" | "5">("0");
  const [imgStripMeta, setImgStripMeta] = useState(true);
  const [imgLosslessScrub, setImgLosslessScrub] = useState(false);
  const [imgPreserveColor, setImgPreserveColor] = useState(true);

  // Video export controls
  const [vidFormat, setVidFormat] = useState<"mp4" | "mov" | "webm">("mp4");
  const [vidCodec, setVidCodec] = useState<"h264" | "h265" | "vp9">("h264");
  const [vidCrf, setVidCrf] = useState(22);
  const [vidWidth, setVidWidth] = useState("");
  const [vidHeight, setVidHeight] = useState("");
  const [vidAspectMode, setVidAspectMode] = useState<"pad" | "crop">("pad");
  const [vidAudio, setVidAudio] = useState<"aac" | "keep" | "opus" | "strip">("aac");
  const [vidStripMeta, setVidStripMeta] = useState(true);
  const [vidLosslessRemux, setVidLosslessRemux] = useState(false);
  const [vidAiDeepClean, setVidAiDeepClean] = useState(true);
  const [vidCustomSoftware, setVidCustomSoftware] = useState("");

  // Document / Resume / PDF / PPTX cleaner controls
  const [docStripMeta, setDocStripMeta] = useState(true);
  const [docStripWatermarks, setDocStripWatermarks] = useState(true);
  const [docStripRevisions, setDocStripRevisions] = useState(true);
  const [docHumanizeText, setDocHumanizeText] = useState(false);
  const [docCustomAuthor, setDocCustomAuthor] = useState("");
  const [docCustomSoftware, setDocCustomSoftware] = useState("");

  // Audio AI cleaner controls
  const [audFormat, setAudFormat] = useState<"mp3" | "wav" | "m4a" | "ogg" | "flac">("mp3");
  const [audBitrate, setAudBitrate] = useState<"192" | "256" | "320">("320");
  const [audCleanWatermark, setAudCleanWatermark] = useState(true);

  const [activeJob, setActiveJob] = useState<{
    id: string;
    status: string;
    progress: number;
    statusDetail: string | null;
    errorMessage: string | null;
  } | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [isGuestUser, setIsGuestUser] = useState(false);
  const [userPlan, setUserPlan] = useState<"FREE" | "STARTER" | "PRO">("FREE");
  const [canUsePaidTools, setCanUsePaidTools] = useState(false);
  const [neuralInpaintEnabled, setNeuralInpaintEnabled] = useState(false);
  const [heroCategory, setHeroCategory] = useState<HeroCategory>("image");
  const [wmPreset, setWmPreset] = useState<"gemini_br" | "br" | "bl" | "tr" | "tl" | "custom">("gemini_br");
  const [wmEngine, setWmEngine] = useState<"smart" | "neural">("smart");
  const [wmSecPreset, setWmSecPreset] = useState<"none" | "br" | "bl" | "tr" | "tl">("none");
  const [wmXPct, setWmXPct] = useState("78");
  const [wmYPct, setWmYPct] = useState("86");
  const [wmWPct, setWmWPct] = useState("20");
  const [wmHPct, setWmHPct] = useState("12");
  const [showWmPreview, setShowWmPreview] = useState(false);
  const [videoFramePreview, setVideoFramePreview] = useState(false);
  const [videoFramePct, setVideoFramePct] = useState<number>(15);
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
        const plan = (me?.billing?.plan as "FREE" | "STARTER" | "PRO" | undefined) ?? "FREE";
        setUserPlan(plan);
        setCanUsePaidTools(Boolean(me?.billing?.isPaid || plan === "STARTER" || plan === "PRO"));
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
          return list[0]?.id || "";
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load workspace");
      } finally {
        setLoading(false);
      }
    },
    [requestedId]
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

  const loadMetadata = useCallback(async (assetId: string, versionId?: string) => {
    if (!assetId) return;
    const qs = versionId ? `?versionId=${encodeURIComponent(versionId)}` : "";
    const res = await fetch(`/api/v1/media/${assetId}/metadata${qs}`);
    if (res.ok) {
      setMeta(await res.json());
    }
  }, []);

  useEffect(() => {
    setVideoFramePreview(false);
    if (!currentAsset) {
      setMeta(null);
      setActiveVersionId("");
      return;
    }
    const latest = currentAsset.versions[0]?.id || "";
    setActiveVersionId(latest);
    void loadMetadata(currentAsset.id, latest || undefined);
  }, [currentAsset?.id]);

  useEffect(() => {
    if (!activeJob || ["COMPLETED", "FAILED", "CANCELLED"].includes(activeJob.status)) {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/v1/jobs/${activeJob.id}`);
        if (!res.ok) return;
        const json = await res.json();
        setActiveJob(json.job);
        if (json.job.status === "COMPLETED") {
          clearInterval(timer);
          window.dispatchEvent(new Event("acr:refresh-bar"));
          setVideoFramePreview(false);
          await loadAssets(currentAsset?.id);
          if (json.resultVersion?.id && currentAsset) {
            setActiveVersionId(json.resultVersion.id);
            const nextMime = String(json.resultVersion?.mimeType || "");
            setViewMode(
              nextMime.startsWith("video/") || currentAsset.mediaType !== "IMAGE"
                ? "processed"
                : "split"
            );
            await loadMetadata(currentAsset.id, json.resultVersion.id);
          }
        } else if (json.job.status === "FAILED" || json.job.status === "CANCELLED") {
          clearInterval(timer);
          window.dispatchEvent(new Event("acr:refresh-bar"));
          if (json.job.errorMessage) setError(json.job.errorMessage);
        }
      } catch {
        // ignore transient poll errors
      }
    }, 550);
    return () => clearInterval(timer);
  }, [activeJob?.id, activeJob?.status, currentAsset?.id, loadAssets, loadMetadata]);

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

  function handleProcessFailure(status: number, json: { error?: { code?: string; message?: string } }, fallback: string) {
    const msg = json?.error?.message || fallback;
    if (status === 401 || json?.error?.code === "AUTH_REQUIRED") {
      setAuthModalOpen(true);
      return;
    }
    if (status === 402 || json?.error?.code === "SUBSCRIPTION_REQUIRED") {
      setUpgradeMessage(msg);
      return;
    }
    setError(msg);
  }

  async function dispatchJobAction(
    url: string,
    payload: Record<string, unknown>,
    fallbackMessage: string,
    startingLabel: string
  ) {
    setError(null);
    const previousJob = activeJob;
    setActiveJob({
      id: "starting",
      status: "QUEUED",
      progress: 4,
      statusDetail: startingLabel,
      errorMessage: null,
    });
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActiveJob(previousJob);
        handleProcessFailure(res.status, json, fallbackMessage);
        return;
      }
      window.dispatchEvent(new Event("acr:refresh-bar"));
      setActiveJob(json.job);
    } catch (err) {
      setActiveJob(previousJob);
      setError(err instanceof Error ? err.message : fallbackMessage);
    }
  }

  async function runImageEnhance(mode: "clarity" | "upscale2x") {
    if (!currentAsset) return;
    const sourceVersionId =
      activeVersion && activeVersion.mimeType.startsWith("image/")
        ? activeVersion.id
        : undefined;
    await dispatchJobAction(
      `/api/v1/media/${currentAsset.id}/enhance`,
      { mode, engine: wmEngine, versionId: sourceVersionId },
      "Image enhancement failed",
      mode === "upscale2x" ? "Starting 2× HD upscale..." : "Starting HD clarity enhance..."
    );
  }

  async function runWatermarkRemover() {
    if (!currentAsset) return;
    const effectivePreset =
      currentAsset.mediaType === "VIDEO" && wmPreset === "gemini_br"
        ? "br"
        : wmPreset;
    const sourceVersionId =
      activeVersion &&
        ((currentAsset.mediaType === "IMAGE" && activeVersion.mimeType.startsWith("image/")) ||
          (currentAsset.mediaType === "VIDEO" && activeVersion.mimeType.startsWith("video/")))
        ? activeVersion.id
        : undefined;
    if (currentAsset.mediaType === "VIDEO") {
      setVideoFramePreview(false);
    }
    await dispatchJobAction(
      `/api/v1/media/${currentAsset.id}/watermark`,
      {
        preset: effectivePreset,
        engine: currentAsset.mediaType === "IMAGE" ? wmEngine : undefined,
        secondaryPreset:
          currentAsset.mediaType === "VIDEO" && wmSecPreset !== "none"
            ? wmSecPreset
            : undefined,
        xPct: effectivePreset === "custom" ? Number(wmXPct) : undefined,
        yPct: effectivePreset === "custom" ? Number(wmYPct) : undefined,
        wPct: effectivePreset === "custom" ? Number(wmWPct) : undefined,
        hPct: effectivePreset === "custom" ? Number(wmHPct) : undefined,
        versionId: sourceVersionId,
      },
      "Watermark removal failed",
      "Starting watermark removal..."
    );
  }

  async function runVideoEnhance(mode: "hd" | "4k60") {
    if (!currentAsset) return;
    const sourceVersionId =
      activeVersion && activeVersion.mimeType.startsWith("video/")
        ? activeVersion.id
        : undefined;
    setVideoFramePreview(false);
    await dispatchJobAction(
      `/api/v1/media/${currentAsset.id}/video-enhance`,
      { mode, versionId: sourceVersionId },
      "Video enhancement failed",
      mode === "4k60" ? "Starting 4K 60fps upscale..." : "Starting HD video enhance..."
    );
  }

  async function runAudioExport() {
    if (!currentAsset) return;
    await dispatchJobAction(
      "/api/v1/audio/process",
      {
        assetId: currentAsset.id,
        params: {
          format: audFormat,
          bitrateKbps: audBitrate,
          stripMetadata: true,
          cleanAiWatermark: audCleanWatermark,
        },
      },
      "Audio cleaning failed",
      "Cleaning audio metadata & watermarks..."
    );
  }

  async function runMediaConvert(targetFormat: "png" | "jpeg" | "webp" | "mp4") {
    if (!currentAsset) return;
    setVideoFramePreview(false);
    await dispatchJobAction(
      `/api/v1/media/${currentAsset.id}/convert`,
      { targetFormat },
      "Media conversion failed",
      `Converting to ${targetFormat.toUpperCase()}...`
    );
  }

  async function runQuickScrub() {
    if (!currentAsset) return;
    if (currentAsset.mediaType === "VIDEO") {
      setVideoFramePreview(false);
    }
    await dispatchJobAction(
      `/api/v1/media/${currentAsset.id}/metadata/scrub`,
      {
        mode: "reencode",
        preserveColorProfile: true,
        consentPersonalMetadataRemoval: true,
        consentToDropProvenance: true,
      },
      "Could not remove AI content",
      "Stripping AI signatures & metadata..."
    );
  }

  async function runImageExport() {
    if (!currentAsset) return;
    await dispatchJobAction(
      "/api/v1/image/process",
      {
        assetId: currentAsset.id,
        params: {
          format: imgFormat,
          quality: imgQuality,
          width: imgWidth ? Number(imgWidth) : undefined,
          height: imgHeight ? Number(imgHeight) : undefined,
          fit: imgFit,
          stripMetadata: imgStripMeta,
          preserveColorProfile: imgPreserveColor,
          losslessMetadataScrub: imgLosslessScrub,
          sharpen: imgSharpen,
          brightness: imgBrightness,
          saturation: imgSaturation,
          normalizeContrast: imgContrast,
          denoiseKernel: imgDenoise,
          consentToDropProvenance: true,
        },
      },
      "Image processing failed",
      "Rendering clean image export..."
    );
  }

  async function runVideoExport() {
    if (!currentAsset) return;
    setVideoFramePreview(false);
    await dispatchJobAction(
      "/api/v1/video/process",
      {
        assetId: currentAsset.id,
        params: {
          format: vidFormat,
          codec: vidFormat === "webm" ? "vp9" : vidCodec,
          crf: vidCrf,
          width: vidWidth ? Number(vidWidth) : undefined,
          height: vidHeight ? Number(vidHeight) : undefined,
          aspectMode: vidAspectMode,
          audioMode: vidFormat === "webm" && vidAudio === "aac" ? "opus" : vidAudio,
          stripMetadata: vidStripMeta,
          losslessRemux: vidLosslessRemux,
          aiDeepClean: vidAiDeepClean && !vidLosslessRemux,
          customSoftware: vidCustomSoftware.trim() || undefined,
          consentToDropProvenance: true,
        },
      },
      "Video encoding failed",
      "Rendering clean video export..."
    );
  }

  async function runDocumentExport() {
    if (!currentAsset) return;
    await dispatchJobAction(
      "/api/v1/document/process",
      {
        assetId: currentAsset.id,
        params: {
          stripMetadata: docStripMeta,
          stripWatermarks: docStripWatermarks,
          stripCommentsAndRevisions: docStripRevisions,
          humanizeText: docHumanizeText,
          customAuthor: docCustomAuthor.trim() || undefined,
          customSoftware: docCustomSoftware.trim() || undefined,
        },
      },
      "Document cleaning failed",
      "Scrubbing document metadata & Unicode..."
    );
  }

  async function cancelActiveJob() {
    if (!activeJob || activeJob.id === "starting") return;
    await fetch(`/api/v1/jobs/${activeJob.id}/cancel`, { method: "POST" });
    window.dispatchEvent(new Event("acr:refresh-bar"));
  }

  async function batchScrubAll() {
    const uncleaned = assets.filter((a) => a.versions.length === 0);
    if (uncleaned.length === 0) return;
    setBatchBusy(true);
    setError(null);
    try {
      for (const item of uncleaned) {
        const res = await fetch(`/api/v1/media/${item.id}/metadata/scrub`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "reencode",
            preserveColorProfile: true,
            consentPersonalMetadataRemoval: true,
            consentToDropProvenance: true,
          }),
        });
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          handleProcessFailure(res.status, json, "Batch scrub stopped");
          break;
        }
      }
      window.dispatchEvent(new Event("acr:refresh-bar"));
      setTimeout(() => void loadAssets(currentAsset?.id), 1200);
    } finally {
      setBatchBusy(false);
    }
  }

  async function deleteAsset(id: string) {
    const res = await fetch(`/api/v1/media/${id}`, { method: "DELETE" });
    if (res.ok) {
      const remaining = assets.filter((a) => a.id !== id);
      setAssets(remaining);
      if (selectedId === id) {
        setSelectedId(remaining[0]?.id || "");
      }
    }
  }

  const activeVersion =
    currentAsset?.versions.find((v) => v.id === activeVersionId) || null;
  const hasC2pa = Boolean(meta?.provenance?.before?.manifestPresent);
  const jobRunning =
    Boolean(activeJob) &&
    (activeJob!.status === "QUEUED" || activeJob!.status === "RUNNING");

  const signalsDetected =
    (meta?.before?.summary?.totalFields ?? 0) + (hasC2pa ? 1 : 0);

  const currentHero =
    HERO_CATEGORIES.find((c) => c.id === heroCategory) ?? HERO_CATEGORIES[0];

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

  function downloadProofCertificate() {
    if (!currentAsset || !meta) return;
    const report = {
      generator: "AI Content Remover (https://www.aicontentremover.in/)",
      exportedAt: new Date().toISOString(),
      asset: {
        id: currentAsset.id,
        originalName: currentAsset.originalName,
        mediaType: currentAsset.mediaType,
        originalSizeBytes: currentAsset.sizeBytes,
        activeVersionNumber: activeVersion?.versionNumber ?? null,
        activeVersionSizeBytes: activeVersion?.sizeBytes ?? null,
        activeVersionFormat: activeVersion?.format ?? null,
      },
      audit: {
        beforeRiskScore: meta.before?.summary?.aiRiskScore ?? null,
        afterRiskScore: meta.after?.summary?.aiRiskScore ?? null,
        removedFieldsCount: meta.after?.removedFieldsCount ?? null,
        beforeSignals: (meta.before?.summary?.fields || []).map((f: FieldEntry) => ({
          category: f.category,
          key: f.key,
          sensitivity: f.sensitivity,
        })),
        afterRemainingFieldsCount: meta.after?.summary?.totalFields ?? null,
      },
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clean-proof-${currentAsset.originalName.replace(/\.[^.]+$/, "")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const activeWatermarkBox: WatermarkOverlayBox | null = useMemo(() => {
    const canShow =
      (currentAsset?.mediaType === "IMAGE" && showWmPreview) ||
      (currentAsset?.mediaType === "VIDEO" && (showWmPreview || videoFramePreview));
    if (!canShow) return null;
    if (wmPreset === "gemini_br") {
      return currentAsset?.mediaType === "VIDEO"
        ? { xPct: 78.5, yPct: 86.5, wPct: 20, hPct: 12 }
        : { xPct: 86.7, yPct: 87.7, wPct: 12.5, hPct: 11.5 };
    }
    if (wmPreset === "br") return { xPct: 78.5, yPct: 86.5, wPct: 20, hPct: 12 };
    if (wmPreset === "bl") return { xPct: 1.5, yPct: 86.5, wPct: 20, hPct: 12 };
    if (wmPreset === "tr") return { xPct: 78.5, yPct: 1.5, wPct: 20, hPct: 12 };
    if (wmPreset === "tl") return { xPct: 1.5, yPct: 1.5, wPct: 20, hPct: 12 };
    return {
      xPct: Math.max(0, Math.min(96, Number(wmXPct) || 78)),
      yPct: Math.max(0, Math.min(96, Number(wmYPct) || 86)),
      wPct: Math.max(2, Math.min(60, Number(wmWPct) || 18)),
      hPct: Math.max(2, Math.min(60, Number(wmHPct) || 12)),
    };
  }, [
    showWmPreview,
    videoFramePreview,
    currentAsset?.mediaType,
    wmPreset,
    wmXPct,
    wmYPct,
    wmWPct,
    wmHPct,
  ]);

  function handleWatermarkBoxDrag(next: WatermarkOverlayBox) {
    setWmPreset("custom");
    setShowWmPreview(true);
    setWmXPct(String(next.xPct));
    setWmYPct(String(next.yPct));
    setWmWPct(String(next.wPct));
    setWmHPct(String(next.hPct));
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
      className={`flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900 ${currentAsset ? "lg:h-screen lg:overflow-hidden" : ""
        }`}
    >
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
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap text-slate-700 shadow-xs transition hover:bg-slate-50 sm:text-sm"
            >
              <Download className="h-4 w-4 text-slate-500" />
              <span className="hidden sm:inline">
                {activeVersion ? `Download v${activeVersion.versionNumber}` : "Download Source"}
              </span>
            </a>
          ) : null
        }
      />

      {/* Global Drag Overlay */}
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

      {/* Upload Progress Bar */}
      {uploads.length > 0 ? (
        <div className="border-b border-blue-200 bg-blue-50 px-4 py-2">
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
        <div className="flex items-center justify-between border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-700">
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

      {loading ? (
        <div className="flex flex-1 items-center justify-center font-mono-tabular text-xs text-slate-500">
          Loading studio workspace...
        </div>
      ) : !currentAsset ? (
        /* Liquid Glass Studio Hero & Interactive Sample Pipeline Stage */
        <main className="studio-shader-mesh relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-8 sm:px-6 sm:py-12">
          <div
            aria-hidden="true"
            className="studio-hero-aura pointer-events-none absolute -top-24 left-1/2 h-80 w-[44rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-blue-400/20 via-sky-300/15 to-indigo-400/20 blur-3xl"
          />

          <div className="relative z-10 w-full max-w-5xl space-y-6">
            <div className="mx-auto max-w-3xl text-center">
              <p className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#2563EB] shadow-2xs backdrop-blur-xs">
                <Sparkles className="h-3 w-3" />
                <span>AI Content Remover · Private Creator Studio</span>
              </p>
              <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                {currentHero.headline}
              </h1>
              <p className="text-pretty-body mx-auto mt-2.5 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                {currentHero.subcopy}
              </p>

              {/* 5 Dedicated Workspace Category Tabs */}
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
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${selected
                        ? "bg-[#2563EB] text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.06fr_0.94fr] lg:items-stretch">
              {/* Category-Specific Dropzone or Instant Text Cleaner */}
              <div className="liquid-glass-card flex flex-col justify-between rounded-2xl border border-white/80 p-5 sm:p-7">
                {heroCategory === "text" ? (
                  <div className="flex flex-1 flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                          {currentHero.badge}
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Instant · No Upload Needed
                        </span>
                      </div>
                      <h2 className="font-display mt-1 text-lg font-bold tracking-tight text-slate-900">
                        Paste Text to Strip Hidden AI Tokens
                      </h2>
                      <textarea
                        rows={6}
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
                        {textBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                        {textBusy ? "Scrubbing..." : "Scrub Hidden Characters"}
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
                          <Copy className="h-3.5 w-3.5" />
                          {textCopied ? "Copied!" : "Copy Clean Text"}
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={onDrop}
                    className="flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white/75 px-5 py-8 text-center transition hover:border-[#2563EB]"
                  >
                    <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] ring-1 ring-blue-100">
                      <UploadCloud className="h-6 w-6" />
                    </div>

                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                      {currentHero.badge}
                    </p>
                    <h2 className="font-display mt-1 text-lg font-bold tracking-tight text-slate-900">
                      Drop {currentHero.label} to inspect &amp; clean
                    </h2>
                    <p className="text-pretty-body mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
                      Keeps your original safe in private storage while creating a clean export ready
                      for direct download.
                    </p>

                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => triggerFilePicker(currentHero.accept)}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8]"
                      >
                        <Plus className="h-4 w-4" />
                        {authenticated === false
                          ? `Try 1 File Free — ${currentHero.ctaLabel}`
                          : currentHero.ctaLabel}
                      </button>
                      {authenticated === false ? (
                        <Link
                          href="/login?next=/"
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                        >
                          <LogIn className="h-3.5 w-3.5" />
                          Sign In
                        </Link>
                      ) : null}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-medium text-slate-600">
                      {currentHero.formats.map((fmt) => (
                        <span key={fmt} className="rounded-md bg-slate-100 px-2 py-0.5">
                          {fmt}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <p className="mt-3 text-center text-[11px] font-medium text-slate-500">
                  Instant Guest Trial · Starter ₹89 (~$0.96/mo): 20 IMG + 10 VID + Watermark &amp;
                  4K · Pro ₹249 (~$2.69/mo): Unlimited &amp; 250 MB
                </p>
              </div>

              {/* Before / After Showcase Slot */}
              <div className="liquid-glass-card flex flex-col justify-between rounded-2xl border border-white/80 p-5 sm:p-6">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <Eraser className="h-4 w-4 text-[#2563EB]" />
                      Before &amp; After Preview Stage
                    </span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                      {currentHero.label}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                    {heroCategory === "image"
                      ? "Drag the slider across our real Gemini corner-star sample processed by our Onion-Peel engine."
                      : heroCategory === "text"
                        ? "See zero-width characters, Unicode tag blocks, and Cyrillic homoglyphs stripped in real time."
                        : "Upload your own file to unlock the live draggable before/after canvas and byte-level AI tag removal report."}
                  </p>
                </div>

                {heroCategory === "image" ? (
                  <div className="my-4 aspect-[16/10] w-full max-h-60 overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
                    <CanvasCompare
                      originalSrc="/samples/before-gemini.webp"
                      processedSrc="/samples/after-gemini.webp"
                      originalAlt="AI portrait showing bottom-right Gemini star watermark before cleaning"
                      processedAlt="Clean portrait after Onion-Peel Gemini watermark reconstruction and EXIF scrubbing"
                      originalMeta="GEMINI ★ SRC · 960×600"
                      processedMeta="ONION-PEEL CLEAN · 0 WATERMARKS"
                      mode="split"
                      width={960}
                      height={600}
                      priority
                    />
                  </div>
                ) : heroCategory === "text" ? (
                  <div className="my-4 flex flex-1 flex-col justify-between gap-2.5 rounded-xl border border-slate-200 bg-white/90 p-3.5 text-xs">
                    {textResult ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded bg-rose-100 px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-rose-700">
                            Removed {textResult.removed.totalSignals} signals ({textResult.removed.hiddenChars} zero-width · {textResult.removed.homoglyphs} homoglyphs)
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
                          <p className="text-[10px] font-bold uppercase text-rose-700">Before Scrub</p>
                          <p className="mt-1.5 text-[11px] text-slate-600">
                            Hidden U+200B zero-width spaces, U+E0000 tags &amp; Cyrillic lookalike letters (`а`, `е`, `о`).
                          </p>
                        </div>
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
                          <p className="text-[10px] font-bold uppercase text-emerald-700">After Scrub</p>
                          <p className="mt-1.5 text-[11px] text-slate-700">
                            Clean normalized UTF-8 ASCII letters ready for Google Docs, ATS systems, and publishing.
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
                        <span className="text-[10px] font-medium text-rose-700">Original Upload</span>
                      </div>
                      <div className="my-4 flex h-24 items-center justify-center rounded-lg border border-dashed border-rose-200 bg-white/80 p-2 text-center">
                        <p className="text-[11px] font-medium text-slate-600">
                          {heroCategory === "video"
                            ? "Reels AI Container + Encoder SEI + Corner Logo"
                            : heroCategory === "audio"
                              ? "AI Generator ID3 / BEXT Headers & Carrier Tone"
                              : "Hidden Zero-Width Tokens, w:rsid & PieceInfo"}
                        </p>
                      </div>
                      <p className="text-[10px] font-medium text-rose-700">
                        Flagged metadata &amp; watermark present
                      </p>
                    </div>

                    <div className="flex flex-col justify-between rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                          After
                        </span>
                        <span className="text-[10px] font-medium text-emerald-700">Clean Export</span>
                      </div>
                      <div className="my-4 flex h-24 items-center justify-center rounded-lg border border-dashed border-emerald-200 bg-white/80 p-2 text-center">
                        <p className="text-[11px] font-medium text-slate-700">
                          {heroCategory === "video"
                            ? "SEI Stripped + Dual Delogo Clean + Organic Grain / 4K"
                            : heroCategory === "audio"
                              ? "Zero Generator Tags + Clean Stereo Export"
                              : "Normalized UTF-8 Text + Clean Author & ATS Structure"}
                        </p>
                      </div>
                      <p className="text-[10px] font-medium text-emerald-700">
                        Ready to download or verify on canvas
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white/80 px-3.5 py-2.5 text-[11px]">
                  <span className="text-slate-600">
                    Need Gemini Watermark Removal or 4K Boost?
                  </span>
                  <Link
                    href="/billing"
                    className="font-semibold text-[#2563EB] hover:underline"
                  >
                    Starter ₹89 · Pro ₹249 →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </main>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* LEFT / CENTER STAGE */}
          <div className="flex min-h-[420px] min-w-0 flex-1 flex-col lg:border-r lg:border-slate-200">
            {/* Viewport Sub-toolbar */}
            <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-50 text-[#2563EB]">
                  {currentAsset.mediaType === "VIDEO" ? (
                    <Film className="h-4 w-4" />
                  ) : currentAsset.mediaType === "AUDIO" ? (
                    <Music className="h-4 w-4" />
                  ) : currentAsset.mediaType === "DOCUMENT" ? (
                    <FileText className="h-4 w-4" />
                  ) : (
                    <ImageIcon className="h-4 w-4" />
                  )}
                </div>
                <span className="font-display truncate text-xs font-bold text-slate-900">
                  {currentAsset.originalName}
                </span>
                <span className="hidden rounded bg-slate-100 px-2.5 py-0.5 font-mono-tabular text-[11px] font-medium text-slate-600 sm:inline">
                  {currentAsset.mediaType === "DOCUMENT"
                    ? `${currentAsset.width ?? 1} ${currentAsset.format === "pptx" ? "slides" : "pages"} · ${currentAsset.height ?? 0} words`
                    : `${currentAsset.width ?? "?"} × ${currentAsset.height ?? "?"}`}{" "}
                  · {currentAsset.format.toUpperCase()} ·{" "}
                  {formatBytes(currentAsset.sizeBytes)}
                  {currentAsset.durationSeconds
                    ? ` · ${formatDuration(currentAsset.durationSeconds)}`
                    : ""}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {currentAsset.mediaType === "IMAGE" ? (
                  <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                    {(["split", "original", "processed"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        disabled={m !== "original" && !activeVersion}
                        onClick={() => setViewMode(m)}
                        className={`rounded-md px-2.5 py-1 capitalize transition disabled:opacity-40 ${viewMode === m
                          ? "bg-white font-semibold text-[#2563EB] shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                          }`}
                      >
                        {m === "processed" ? "Clean" : m}
                      </button>
                    ))}
                  </div>
                ) : activeVersion ? (
                  <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setViewMode("original")}
                      className={`rounded-md px-2.5 py-1 ${viewMode === "original"
                        ? "bg-white font-semibold text-[#2563EB] shadow-xs"
                        : "text-slate-600"
                        }`}
                    >
                      Original
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("processed")}
                      className={`rounded-md px-2.5 py-1 ${viewMode !== "original"
                        ? "bg-white font-semibold text-[#2563EB] shadow-xs"
                        : "text-slate-600"
                        }`}
                    >
                      v{activeVersion.versionNumber}
                    </button>
                  </div>
                ) : null}

                <button
                  type="button"
                  title="Delete asset"
                  onClick={() => void deleteAsset(currentAsset.id)}
                  className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Guest Trial Banner (non-blocking) */}
            {isGuestUser ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50/90 px-4 py-2 text-[11px] text-amber-900">
                <span>
                  <strong>Guest Trial Active</strong> — Process &amp; download now. Save exports up to 48h &amp; unlock more cleans with a free account.
                </span>
                <Link
                  href="/register?next=/"
                  className="font-semibold text-[#2563EB] hover:underline"
                >
                  Create Free Account →
                </Link>
              </div>
            ) : null}

            {/* Viewport Canvas */}
            <div className="relative min-h-0 flex-1 overflow-hidden">
              {currentAsset.mediaType === "IMAGE" ? (
                activeVersion &&
                  activeVersion.mimeType.startsWith("video/") &&
                  viewMode === "processed" ? (
                  <div className="studio-dot-backdrop flex h-full w-full items-center justify-center p-4 sm:p-6">
                    <div className="overflow-hidden rounded-xl border border-slate-300 bg-slate-950 shadow-lg">
                      <video
                        key={`img-vid-${activeVersion.id}`}
                        src={`/api/v1/media/${currentAsset.id}/file?versionId=${activeVersion.id}`}
                        controls
                        playsInline
                        className="max-h-[460px] max-w-full"
                      />
                    </div>
                  </div>
                ) : (
                  <CanvasCompare
                    originalSrc={`/api/v1/media/${currentAsset.id}/file`}
                    processedSrc={
                      activeVersion && !activeVersion.mimeType.startsWith("video/")
                        ? `/api/v1/media/${currentAsset.id}/file?versionId=${activeVersion.id}`
                        : null
                    }
                    originalAlt={`Original uploaded image: ${currentAsset.originalName}`}
                    processedAlt={`Cleaned metadata-free export of ${currentAsset.originalName}`}
                    originalMeta={`${currentAsset.format.toUpperCase()} · ${formatBytes(currentAsset.sizeBytes)}`}
                    processedMeta={
                      activeVersion && !activeVersion.mimeType.startsWith("video/")
                        ? `${activeVersion.format.toUpperCase()} · ${sizeDeltaLabel(currentAsset.sizeBytes, activeVersion.sizeBytes)}`
                        : null
                    }
                    mode={viewMode}
                    watermarkOverlay={activeWatermarkBox}
                    onWatermarkBoxChange={handleWatermarkBoxDrag}
                    priority
                  />
                )
              ) : currentAsset.mediaType === "DOCUMENT" ? (
                (() => {
                  const docBefore = meta?.before?.rawMetadata?.documentAudit;
                  const docAfter = meta?.after?.rawMetadata?.documentAudit;
                  const activeDoc =
                    viewMode !== "original" && docAfter ? docAfter : docBefore;
                  return (
                    <div className="studio-dot-backdrop h-full w-full overflow-y-auto p-4 sm:p-6">
                      <div className="mx-auto max-w-3xl space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                              {currentAsset.format.toUpperCase()} Document Audit{" "}
                              {viewMode !== "original" && docAfter ? "(Cleaned)" : "(Source)"}
                            </p>
                            <h2 className="font-display mt-0.5 text-base font-bold text-slate-900">
                              {currentAsset.originalName}
                            </h2>
                            <p className="mt-1 font-mono-tabular text-[11px] text-slate-500">
                              {activeDoc?.pageOrSlideCount ?? currentAsset.width ?? 1}{" "}
                              {currentAsset.format === "pptx" ? "slides" : "pages"} ·{" "}
                              {activeDoc?.aiAudit.wordCount ?? currentAsset.height ?? 0} words ·{" "}
                              {activeVersion && viewMode !== "original"
                                ? formatBytes(activeVersion.sizeBytes)
                                : formatBytes(currentAsset.sizeBytes)}
                            </p>
                          </div>
                          <a
                            href={
                              activeVersion && viewMode !== "original"
                                ? `/api/v1/media/${currentAsset.id}/download?versionId=${activeVersion.id}`
                                : `/api/v1/media/${currentAsset.id}/download`
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download{" "}
                            {activeVersion && viewMode !== "original"
                              ? `Clean v${activeVersion.versionNumber}`
                              : "Original"}
                          </a>
                        </div>

                        {activeDoc ? (
                          <div className="grid gap-4 md:grid-cols-2">
                            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                              <div className="flex items-center justify-between">
                                <h3 className="font-display text-sm font-bold text-slate-900">
                                  AI &amp; Watermark Signals
                                </h3>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold ${activeDoc.aiAudit.aiRiskScore >= 50
                                    ? "bg-rose-50 text-rose-700"
                                    : activeDoc.aiAudit.aiRiskScore >= 20
                                      ? "bg-amber-50 text-amber-800"
                                      : "bg-emerald-50 text-emerald-700"
                                    }`}
                                >
                                  Risk {activeDoc.aiAudit.aiRiskScore}/100
                                </span>
                              </div>
                              <dl className="mt-3 space-y-2 text-xs text-slate-600">
                                <div className="flex justify-between">
                                  <dt>Hidden Unicode watermarks</dt>
                                  <dd className="font-mono-tabular font-semibold text-slate-900">
                                    {activeDoc.aiAudit.hiddenCharCount +
                                      activeDoc.aiAudit.tagBlockCount}
                                  </dd>
                                </div>
                                <div className="flex justify-between">
                                  <dt>Mixed-script homoglyphs</dt>
                                  <dd className="font-mono-tabular font-semibold text-slate-900">
                                    {activeDoc.aiAudit.homoglyphCount}
                                  </dd>
                                </div>
                                <div className="flex justify-between">
                                  <dt>Em-dashes / Sentence burstiness</dt>
                                  <dd className="font-mono-tabular font-semibold text-slate-900">
                                    {activeDoc.aiAudit.emDashCount} · σ={activeDoc.aiAudit.burstiness}
                                  </dd>
                                </div>
                              </dl>
                              {activeDoc.aiAudit.aiClicheMatches.length > 0 ? (
                                <div className="mt-3 rounded-lg bg-amber-50 p-2.5 text-[11px] text-amber-900">
                                  <span className="font-semibold">Flagged AI clichés:</span>{" "}
                                  {activeDoc.aiAudit.aiClicheMatches.join(", ")}
                                </div>
                              ) : (
                                <div className="mt-3 rounded-lg bg-emerald-50 p-2.5 text-[11px] text-emerald-800">
                                  No flagged AI phrasing clichés detected.
                                </div>
                              )}
                            </div>

                            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                              <div className="flex items-center justify-between">
                                <h3 className="font-display text-sm font-bold text-slate-900">
                                  Resume ATS Readiness
                                </h3>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold ${activeDoc.atsAudit.atsScore >= 75
                                    ? "bg-emerald-50 text-emerald-700"
                                    : activeDoc.atsAudit.atsScore >= 45
                                      ? "bg-amber-50 text-amber-800"
                                      : "bg-slate-100 text-slate-700"
                                    }`}
                                >
                                  ATS {activeDoc.atsAudit.atsScore}/100
                                </span>
                              </div>
                              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-slate-700">
                                <span>
                                  Selectable Text:{" "}
                                  <strong>{activeDoc.atsAudit.textExtractable ? "Yes" : "Low/Scan"}</strong>
                                </span>
                                <span>
                                  Email:{" "}
                                  <strong>{activeDoc.atsAudit.hasContactEmail ? "Found" : "Missing"}</strong>
                                </span>
                                <span>
                                  Action Verbs:{" "}
                                  <strong>{activeDoc.atsAudit.hasActionVerbs ? "Yes" : "None"}</strong>
                                </span>
                                <span>
                                  Metrics:{" "}
                                  <strong>{activeDoc.atsAudit.hasQuantifiedMetrics ? "Yes" : "None"}</strong>
                                </span>
                              </div>
                              {activeDoc.atsAudit.detectedSections.length > 0 ? (
                                <p className="mt-2.5 text-[11px] text-slate-600">
                                  <span className="font-semibold text-slate-800">Sections:</span>{" "}
                                  {activeDoc.atsAudit.detectedSections.join(", ")}
                                </p>
                              ) : null}
                              {activeDoc.atsAudit.warnings.length > 0 ? (
                                <ul className="mt-2.5 list-disc space-y-1 pl-4 text-[11px] text-amber-800">
                                  {activeDoc.atsAudit.warnings.map((w, idx) => (
                                    <li key={idx}>{w}</li>
                                  ))}
                                </ul>
                              ) : null}
                            </div>
                          </div>
                        ) : null}

                        {activeDoc?.textPreview ? (
                          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                              Extracted Selectable Text Preview
                            </p>
                            <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-mono-tabular text-[11px] leading-relaxed text-slate-700">
                              {activeDoc.textPreview}
                            </pre>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })()
              ) : currentAsset.mediaType === "AUDIO" ? (
                <div className="studio-dot-backdrop flex h-full w-full items-center justify-center p-6">
                  <div className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                        <Music className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display truncate text-sm font-bold text-slate-900">
                          {currentAsset.originalName}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-slate-500">
                          {viewMode !== "original" && activeVersion
                            ? `Cleaned v${activeVersion.versionNumber} · ${activeVersion.format.toUpperCase()} · ${formatBytes(activeVersion.sizeBytes)}`
                            : `Original · ${currentAsset.format.toUpperCase()} · ${formatBytes(currentAsset.sizeBytes)}`}
                        </p>
                      </div>
                    </div>
                    <audio
                      key={`aud-${currentAsset.id}-${viewMode === "original" ? "orig" : activeVersion?.id || "orig"}`}
                      src={
                        viewMode !== "original" && activeVersion
                          ? `/api/v1/media/${currentAsset.id}/file?versionId=${activeVersion.id}`
                          : `/api/v1/media/${currentAsset.id}/file`
                      }
                      controls
                      className="w-full"
                    />
                  </div>
                </div>
              ) : (
                <div className="studio-dot-backdrop flex h-full w-full flex-col items-center justify-center gap-3 p-4 sm:p-6">
                  {videoFramePreview ? (
                    <>
                      <div className="h-[410px] w-full max-w-3xl overflow-hidden rounded-xl border border-slate-300 bg-slate-950 shadow-lg">
                        <CanvasCompare
                          originalSrc={`/api/v1/media/${currentAsset.id}/frame?pct=${videoFramePct}`}
                          processedSrc={null}
                          originalAlt={`Video frame preview at ${videoFramePct}% of ${currentAsset.originalName}`}
                          originalMeta={`FRAME @ ${videoFramePct}% · DRAG BOX`}
                          processedMeta={null}
                          mode="original"
                          watermarkOverlay={activeWatermarkBox}
                          onWatermarkBoxChange={handleWatermarkBoxDrag}
                          priority
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] shadow-xs">
                        <span className="mr-1 font-semibold text-slate-600">Frame Scrub:</span>
                        {[0, 25, 50, 75].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setVideoFramePct(pct)}
                            className={`rounded-md px-2.5 py-1 font-mono-tabular font-semibold transition ${videoFramePct === pct
                              ? "bg-[#2563EB] text-white"
                              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                              }`}
                          >
                            {pct}%
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setVideoFramePreview(false)}
                          className="ml-2 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Back to Video Player
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="overflow-hidden rounded-xl border border-slate-300 bg-slate-950 shadow-lg">
                      {viewMode !== "original" &&
                        activeVersion &&
                        activeVersion.mimeType.startsWith("image/") ? (
                        <img
                          src={`/api/v1/media/${currentAsset.id}/file?versionId=${activeVersion.id}`}
                          alt={`Cleaned preview frame of ${currentAsset.originalName}`}
                          decoding="async"
                          className="max-h-[460px] max-w-full object-contain"
                        />
                      ) : (
                        <video
                          key={`${currentAsset.id}-${viewMode === "original" ? "orig" : activeVersion?.id || "orig"}`}
                          src={
                            viewMode !== "original" && activeVersion
                              ? `/api/v1/media/${currentAsset.id}/file?versionId=${activeVersion.id}`
                              : `/api/v1/media/${currentAsset.id}/file`
                          }
                          controls
                          playsInline
                          className="max-h-[460px] max-w-full"
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Filmstrip Dock */}
            <div className="flex h-24 shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white px-4">
              <div className="flex min-w-0 flex-1 items-center gap-3 overflow-x-auto py-1">
                {assets.map((a) => {
                  const isSelected = a.id === currentAsset.id;
                  const isClean = a.versions.some((v) => v.metadataStripped);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setSelectedId(a.id)}
                      className="group flex shrink-0 flex-col items-center gap-1"
                    >
                      <div
                        className={`relative h-14 w-16 overflow-hidden rounded-lg bg-slate-100 transition ${isSelected
                          ? "ring-2 ring-[#2563EB] ring-offset-2"
                          : "border border-slate-200 opacity-85 group-hover:opacity-100"
                          }`}
                      >
                        <img
                          src={`/api/v1/media/${a.id}/thumbnail`}
                          alt={`Thumbnail preview of ${a.originalName}`}
                          width={64}
                          height={56}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                        {isClean ? (
                          <span
                            title="Cleaned export available"
                            className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xs"
                          >
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        ) : (
                          <span
                            title="Pending metadata scrub"
                            className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-white shadow-xs"
                          >
                            <Clock className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                      <span
                        className={`max-w-[68px] truncate font-mono-tabular text-[10px] ${isSelected
                          ? "font-semibold text-[#2563EB]"
                          : "text-slate-500"
                          }`}
                      >
                        {a.originalName}
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mb-4 flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-[10px] font-medium text-slate-500 transition hover:border-[#2563EB] hover:bg-blue-50/40 hover:text-[#2563EB]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add</span>
                </button>
              </div>

              {assets.some((a) => a.versions.length === 0) ? (
                <button
                  type="button"
                  disabled={batchBusy}
                  onClick={batchScrubAll}
                  className="hidden shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50 sm:inline-flex"
                >
                  {batchBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Layers className="h-3.5 w-3.5" />
                  )}
                  Remove AI ({assets.filter((a) => a.versions.length === 0).length})
                </button>
              ) : null}
            </div>
          </div>

          {/* RIGHT INSPECTOR PANEL */}
          <aside className="flex w-full shrink-0 flex-col border-t border-slate-200 bg-white lg:h-full lg:w-[390px] lg:border-t-0">
            {/* Inspector Tabs */}
            <div className="grid h-12 shrink-0 grid-cols-3 border-b border-slate-200 px-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setInspectorTab("inspect")}
                className={`border-b-2 transition ${inspectorTab === "inspect"
                  ? "border-[#2563EB] text-[#2563EB]"
                  : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
              >
                Clean AI
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab("export")}
                className={`border-b-2 transition ${inspectorTab === "export"
                  ? "border-[#2563EB] text-[#2563EB]"
                  : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
              >
                Export
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab("history")}
                className={`border-b-2 transition ${inspectorTab === "history"
                  ? "border-[#2563EB] text-[#2563EB]"
                  : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
              >
                Versions ({currentAsset.versions.length})
              </button>
            </div>

            {/* Active Job Strip */}
            {activeJob && (jobRunning || activeJob.status === "FAILED") ? (
              <div
                className={`shrink-0 border-b px-4 py-3 text-xs ${
                  activeJob.status === "FAILED"
                    ? "border-rose-200 bg-rose-50/80"
                    : "border-slate-200 bg-blue-50/70"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-semibold ${
                      activeJob.status === "FAILED" ? "text-rose-800" : "text-slate-800"
                    }`}
                  >
                    {activeJob.statusDetail || activeJob.status}
                  </span>
                  <span
                    className={`font-mono-tabular font-semibold ${
                      activeJob.status === "FAILED" ? "text-rose-700" : "text-[#2563EB]"
                    }`}
                  >
                    {activeJob.progress}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-blue-100">
                  <div
                    className={`h-full transition-all ${
                      activeJob.status === "FAILED" ? "bg-rose-500" : "bg-[#2563EB]"
                    }`}
                    style={{ width: `${activeJob.progress}%` }}
                  />
                </div>
                {activeJob.status === "FAILED" && activeJob.errorMessage ? (
                  <p className="mt-2 rounded-lg border border-rose-200 bg-white/90 px-2.5 py-1.5 text-[11px] leading-relaxed text-rose-700">
                    {activeJob.errorMessage}
                  </p>
                ) : null}
                {jobRunning && activeJob.id !== "starting" ? (
                  <button
                    type="button"
                    onClick={cancelActiveJob}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 hover:text-rose-900"
                  >
                    <Square className="h-3 w-3" />
                    Cancel job
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {inspectorTab === "inspect" ? (
                <div className="space-y-4">
                  {/* Simple User-Friendly Status Cards */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Hidden Tags
                      </p>
                      <p className="font-display mt-1 text-lg font-bold text-slate-900">
                        {signalsDetected > 0 ? `${signalsDetected} Found` : "None"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Status
                      </p>
                      <p
                        className={`font-display mt-1 text-sm font-bold ${meta?.after || currentAsset.versions.length > 0
                          ? "text-emerald-600"
                          : "text-[#2563EB]"
                          }`}
                      >
                        {meta?.after || currentAsset.versions.length > 0
                          ? "Clean & Ready"
                          : "Ready to Clean"}
                      </p>
                    </div>
                  </div>

                  {/* Real-Time Before / After AI Score Meter */}
                  {(() => {
                    const docBeforeScore = meta?.before?.rawMetadata?.documentAudit?.aiAudit?.aiRiskScore;
                    const docAfterScore = meta?.after?.rawMetadata?.documentAudit?.aiAudit?.aiRiskScore;
                    const beforeScore =
                      docBeforeScore ??
                      meta?.before?.aiRiskScore ??
                      meta?.before?.summary?.aiRiskScore ??
                      (signalsDetected > 0 ? Math.min(95, 35 + signalsDetected * 12) : 0);
                    const hasCleanOutput = Boolean(meta?.after || activeVersion);
                    const afterScore = hasCleanOutput
                      ? (docAfterScore ?? meta?.after?.aiRiskScore ?? meta?.after?.summary?.aiRiskScore ?? 0)
                      : null;

                    return (
                      <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-800">AI Risk Meter</span>
                          {afterScore !== null ? (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-emerald-700">
                              {beforeScore}% → {afterScore}%
                            </span>
                          ) : (
                            <span className="font-mono-tabular text-[11px] font-semibold text-slate-500">
                              {beforeScore}% detected
                            </span>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <div>
                            <div className="mb-1 flex justify-between text-[10px] text-slate-500">
                              <span>Original File</span>
                              <span className="font-mono-tabular font-semibold">{beforeScore}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full transition-all ${beforeScore >= 50
                                  ? "bg-rose-500"
                                  : beforeScore >= 20
                                    ? "bg-amber-500"
                                    : "bg-slate-400"
                                  }`}
                                style={{ width: `${Math.max(4, beforeScore)}%` }}
                              />
                            </div>
                          </div>
                          {afterScore !== null ? (
                            <div>
                              <div className="mb-1 flex justify-between text-[10px] text-emerald-700">
                                <span>After Clean Export</span>
                                <span className="font-mono-tabular font-bold">{afterScore}% Clean</span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-100">
                                <div
                                  className="h-full bg-emerald-500 transition-all"
                                  style={{ width: `${Math.max(3, afterScore)}%` }}
                                />
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    );
                  })()}

                  {/* One-Click Remove AI Content Card */}
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                      <Sparkles className="h-4 w-4 text-[#2563EB]" />
                      <span>One-Click AI Content Remover</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-600">
                      Automatically strips AI signatures, hidden watermarks, tracking tags,
                      and device metadata while keeping your original file untouched.
                    </p>

                    <button
                      type="button"
                      disabled={jobRunning}
                      onClick={runQuickScrub}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-3 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {jobRunning ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      {jobRunning ? "Removing AI Content..." : "Remove AI Content"}
                    </button>
                  </div>

                  {/* Visible Gemini & Watermark Remover (Images & Videos) */}
                  {currentAsset.mediaType === "IMAGE" || currentAsset.mediaType === "VIDEO" ? (
                    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                          <Eraser className="h-3.5 w-3.5 text-[#2563EB]" />
                          Visible Watermark Remover
                        </span>
                        {!canUsePaidTools ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            <Lock className="h-2.5 w-2.5" />
                            Starter / Pro
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-emerald-700">
                            {currentAsset.mediaType === "IMAGE" ? "Gemini Star + Box" : "Delogo + AI Wash"}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        {currentAsset.mediaType === "IMAGE"
                          ? "Erases visible Gemini corner stars & watermarks via harmonic texture fill and strips metadata."
                          : "Removes corner video watermarks with FFmpeg delogo, strips encoder SEI atoms & adds subtle grain."}
                      </p>

                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          currentAsset.mediaType === "IMAGE"
                            ? ([
                              { id: "gemini_br", label: "Gemini ★" },
                              { id: "br", label: "Bottom-R" },
                              { id: "bl", label: "Bottom-L" },
                              { id: "tr", label: "Top-R" },
                              { id: "tl", label: "Top-L" },
                              { id: "custom", label: "Custom" },
                            ] as const)
                            : ([
                              { id: "br", label: "Bottom-R" },
                              { id: "bl", label: "Bottom-L" },
                              { id: "tr", label: "Top-R" },
                              { id: "tl", label: "Top-L" },
                              { id: "custom", label: "Custom" },
                            ] as const)
                        ).map((opt) => {
                          const selected =
                            wmPreset === opt.id ||
                            (currentAsset.mediaType === "VIDEO" &&
                              wmPreset === "gemini_br" &&
                              opt.id === "br");
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setWmPreset(opt.id);
                                if (currentAsset.mediaType === "IMAGE") setShowWmPreview(true);
                              }}
                              className={`rounded-lg border px-2 py-1.5 text-[10px] font-semibold transition ${selected
                                ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
                                }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      {wmPreset === "custom" ? (
                        <div className="grid grid-cols-4 gap-1.5 pt-1">
                          <div>
                            <label className="block text-[9px] font-semibold text-slate-500">
                              X %
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={96}
                              value={wmXPct}
                              onChange={(e) => setWmXPct(e.target.value)}
                              className="w-full rounded border border-slate-200 px-1.5 py-1 font-mono-tabular text-[11px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-semibold text-slate-500">
                              Y %
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={96}
                              value={wmYPct}
                              onChange={(e) => setWmYPct(e.target.value)}
                              className="w-full rounded border border-slate-200 px-1.5 py-1 font-mono-tabular text-[11px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-semibold text-slate-500">
                              W %
                            </label>
                            <input
                              type="number"
                              min={2}
                              max={60}
                              value={wmWPct}
                              onChange={(e) => setWmWPct(e.target.value)}
                              className="w-full rounded border border-slate-200 px-1.5 py-1 font-mono-tabular text-[11px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-semibold text-slate-500">
                              H %
                            </label>
                            <input
                              type="number"
                              min={2}
                              max={60}
                              value={wmHPct}
                              onChange={(e) => setWmHPct(e.target.value)}
                              className="w-full rounded border border-slate-200 px-1.5 py-1 font-mono-tabular text-[11px]"
                            />
                          </div>
                        </div>
                      ) : null}

                      {currentAsset.mediaType === "IMAGE" ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                            <button
                              type="button"
                              onClick={() => setWmEngine("smart")}
                              className={`rounded-lg border px-2 py-1.5 font-semibold transition ${wmEngine === "smart"
                                ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                                : "border-slate-200 bg-slate-50 text-slate-600"
                                }`}
                            >
                              Onion-Peel Smart
                            </button>
                            <button
                              type="button"
                              onClick={() => setWmEngine("neural")}
                              className={`rounded-lg border px-2 py-1.5 font-semibold transition ${wmEngine === "neural"
                                ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                                : "border-slate-200 bg-slate-50 text-slate-600"
                                }`}
                            >
                              {neuralInpaintEnabled ? "Neural AI (Ready)" : "Neural AI (Auto-Fallback)"}
                            </button>
                          </div>
                          <label className="flex items-center gap-2 text-[11px] text-slate-600">
                            <input
                              type="checkbox"
                              checked={showWmPreview}
                              onChange={(e) => setShowWmPreview(e.target.checked)}
                              className="accent-[#2563EB]"
                            />
                            Highlight &amp; drag erase box on canvas
                          </label>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div>
                            <label className="mb-1 block text-[10px] font-medium text-slate-600">
                              2nd Watermark Corner (Dual-Corner Delogo)
                            </label>
                            <select
                              value={wmSecPreset}
                              onChange={(e) => setWmSecPreset(e.target.value as typeof wmSecPreset)}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-800"
                            >
                              <option value="none">None (Single Region)</option>
                              <option value="br">Bottom-Right</option>
                              <option value="bl">Bottom-Left</option>
                              <option value="tr">Top-Right</option>
                              <option value="tl">Top-Left</option>
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setShowWmPreview(true);
                              setVideoFramePreview((prev) => !prev);
                            }}
                            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100"
                          >
                            <SlidersHorizontal className="h-3 w-3" />
                            {videoFramePreview ? "Hide Frame Scrubber" : "Preview Video Frame & Drag Box"}
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={jobRunning}
                        onClick={() => void runWatermarkRemover()}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/80 px-3 py-2 text-[11px] font-semibold text-[#2563EB] transition hover:bg-blue-100 disabled:opacity-45"
                      >
                        {!canUsePaidTools ? <Lock className="h-3 w-3" /> : <Eraser className="h-3 w-3" />}
                        Remove Visible Watermark
                      </button>
                    </div>
                  ) : null}

                  {/* HD Image Quality Enhancer */}
                  {currentAsset.mediaType === "IMAGE" ? (
                    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                          <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
                          HD Image Enhancer
                        </span>
                        {!canUsePaidTools ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            <Lock className="h-2.5 w-2.5" />
                            Starter / Pro
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">
                            Restore Clarity
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        Sharpens details, restores contrast &amp; vibrance, or upscales 2× cleanly after removing AI content.
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={jobRunning}
                          onClick={() => void runImageEnhance("clarity")}
                          className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-[11px] font-semibold text-[#2563EB] transition hover:bg-blue-100 disabled:opacity-45"
                        >
                          HD Clarity Boost
                        </button>
                        <button
                          type="button"
                          disabled={jobRunning}
                          onClick={() => void runImageEnhance("upscale2x")}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-800 transition hover:border-[#2563EB] hover:bg-blue-50 hover:text-[#2563EB] disabled:opacity-45"
                        >
                          2× Upscale HD
                        </button>
                      </div>
                      {!canUsePaidTools ? (
                        <Link
                          href="/billing"
                          className="block text-[10px] font-medium text-amber-700 hover:underline"
                        >
                          Included in Starter (₹89) &amp; Pro (₹249) →
                        </Link>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Video Quality Enhancer (HD & 4K/60fps) */}
                  {currentAsset.mediaType === "VIDEO" ? (
                    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                          <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
                          Video Quality Enhancer
                        </span>
                        {!canUsePaidTools ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            <Lock className="h-2.5 w-2.5" />
                            Starter / Pro
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">
                            HD / 4K 60fps
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        Sharpens edges, reduces grain, and boosts clarity or upscales up to 4K 60fps cleanly (landscape &amp; portrait Reels safe).
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={jobRunning}
                          onClick={() => void runVideoEnhance("hd")}
                          className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-[11px] font-semibold text-[#2563EB] transition hover:bg-blue-100 disabled:opacity-45"
                        >
                          HD Video Boost
                        </button>
                        <button
                          type="button"
                          disabled={jobRunning}
                          onClick={() => void runVideoEnhance("4k60")}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-800 transition hover:border-[#2563EB] hover:bg-blue-50 hover:text-[#2563EB] disabled:opacity-45"
                        >
                          4K 60fps Boost
                        </button>
                      </div>
                      {!canUsePaidTools ? (
                        <Link
                          href="/billing"
                          className="block text-[10px] font-medium text-amber-700 hover:underline"
                        >
                          Included in Starter (₹89) &amp; Pro (₹249) →
                        </Link>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Quick Convert to IMG / MP4 */}
                  {currentAsset.mediaType === "IMAGE" || currentAsset.mediaType === "VIDEO" ? (
                    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-900">
                          Convert Media to IMG / MP4
                        </span>
                        <span className="text-[10px] font-medium text-slate-400">
                          Clean Export
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(
                          [
                            { id: "jpeg", label: "JPG" },
                            { id: "png", label: "PNG" },
                            { id: "webp", label: "WebP" },
                            { id: "mp4", label: "MP4" },
                          ] as const
                        ).map((fmt) => (
                          <button
                            key={fmt.id}
                            type="button"
                            disabled={jobRunning}
                            onClick={() => void runMediaConvert(fmt.id)}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-[11px] font-semibold text-slate-800 transition hover:border-[#2563EB] hover:bg-blue-50 hover:text-[#2563EB] disabled:opacity-45"
                          >
                            {fmt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Clean Result Banner */}
                  {meta?.after || activeVersion ? (
                    <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <div>
                          <p className="font-semibold">
                            AI Content Removed
                            {meta?.after?.removedFieldsCount
                              ? ` · ${meta.after.removedFieldsCount} tags stripped`
                              : ""}
                          </p>
                          <p className="mt-0.5 text-[11px] text-emerald-700">
                            Your clean export is ready to download.
                          </p>
                        </div>
                      </div>
                      {activeVersion ? (
                        <div className="flex flex-col gap-2">
                          <a
                            href={`/api/v1/media/${currentAsset.id}/download?versionId=${activeVersion.id}`}
                            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download Clean File
                          </a>
                          <button
                            type="button"
                            onClick={downloadProofCertificate}
                            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-100/60"
                          >
                            <FileCheck2 className="h-3.5 w-3.5" />
                            Proof Certificate (.json)
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : inspectorTab === "export" ? (
                currentAsset.mediaType === "IMAGE" ? (
                  /* IMAGE STUDIO CONTROLS */
                  <div className="space-y-4 text-xs">
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold text-slate-600">
                        Quick Presets
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {SYSTEM_IMAGE_PRESETS.map((p) => (
                          <button
                            key={p.key}
                            type="button"
                            onClick={() => {
                              setImgFormat(p.format);
                              setImgQuality(p.quality);
                              setImgWidth(p.width ? String(p.width) : "");
                              setImgHeight(p.height ? String(p.height) : "");
                              setImgFit(p.fit || "cover");
                              setImgStripMeta(p.stripMetadata);
                              setImgLosslessScrub(false);
                            }}
                            className="truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 hover:text-[#2563EB]"
                          >
                            {p.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          Format
                        </label>
                        <select
                          value={imgFormat}
                          onChange={(e) => setImgFormat(e.target.value as typeof imgFormat)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        >
                          <option value="webp">WebP</option>
                          <option value="jpeg">JPEG (MozJPEG)</option>
                          <option value="png">PNG</option>
                          <option value="avif">AVIF</option>
                        </select>
                      </div>
                      <div>
                        <div className="mb-1 flex justify-between text-[11px] text-slate-600">
                          <span className="font-medium">Quality</span>
                          <span className="font-mono-tabular font-semibold text-slate-900">
                            {imgQuality}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={20}
                          max={100}
                          value={imgQuality}
                          onChange={(e) => setImgQuality(Number(e.target.value))}
                          className="mt-1.5 w-full accent-[#2563EB]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          Width
                        </label>
                        <input
                          type="number"
                          placeholder="Auto"
                          value={imgWidth}
                          onChange={(e) => setImgWidth(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono-tabular text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          Height
                        </label>
                        <input
                          type="number"
                          placeholder="Auto"
                          value={imgHeight}
                          onChange={(e) => setImgHeight(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono-tabular text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          Fit
                        </label>
                        <select
                          value={imgFit}
                          onChange={(e) => setImgFit(e.target.value as typeof imgFit)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
                        >
                          <option value="cover">Crop</option>
                          <option value="contain">Contain</option>
                          <option value="inside">Inside</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2.5 border-t border-slate-200 pt-3">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Adjustments
                      </div>
                      <div>
                        <div className="flex justify-between text-[11px] text-slate-600">
                          <span>Sharpen</span>
                          <span className="font-mono-tabular font-semibold text-slate-900">
                            {imgSharpen.toFixed(1)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={3}
                          step={0.2}
                          value={imgSharpen}
                          onChange={(e) => setImgSharpen(Number(e.target.value))}
                          className="w-full accent-[#2563EB]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between text-[11px] text-slate-600">
                            <span>Brightness</span>
                            <span className="font-mono-tabular font-semibold text-slate-900">
                              {imgBrightness.toFixed(2)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.7}
                            max={1.3}
                            step={0.05}
                            value={imgBrightness}
                            onChange={(e) => setImgBrightness(Number(e.target.value))}
                            className="w-full accent-[#2563EB]"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] text-slate-600">
                            <span>Saturation</span>
                            <span className="font-mono-tabular font-semibold text-slate-900">
                              {imgSaturation.toFixed(2)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.7}
                            max={1.3}
                            step={0.05}
                            value={imgSaturation}
                            onChange={(e) => setImgSaturation(Number(e.target.value))}
                            className="w-full accent-[#2563EB]"
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                          <input
                            type="checkbox"
                            checked={imgContrast}
                            onChange={(e) => setImgContrast(e.target.checked)}
                            className="accent-[#2563EB]"
                          />
                          Normalize contrast
                        </label>
                        <select
                          value={imgDenoise}
                          onChange={(e) => setImgDenoise(e.target.value as typeof imgDenoise)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-800"
                        >
                          <option value="0">Denoise: Off</option>
                          <option value="3">Denoise: 3px</option>
                          <option value="5">Denoise: 5px</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-slate-200 pt-3 text-[11px] text-slate-600">
                      <label className="flex items-center gap-2 font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={imgStripMeta}
                          onChange={(e) => setImgStripMeta(e.target.checked)}
                          className="accent-[#2563EB]"
                        />
                        Strip personal & AI metadata
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={imgPreserveColor}
                          onChange={(e) => setImgPreserveColor(e.target.checked)}
                          className="accent-[#2563EB]"
                        />
                        Convert color profile to sRGB
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={imgLosslessScrub}
                          onChange={(e) => setImgLosslessScrub(e.target.checked)}
                          className="accent-[#2563EB]"
                        />
                        Lossless container strip (unchanged size/format)
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={jobRunning}
                      onClick={runImageExport}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:opacity-45"
                    >
                      {jobRunning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      Export Clean Image
                    </button>
                  </div>
                ) : currentAsset.mediaType === "VIDEO" ? (
                  /* VIDEO STUDIO CONTROLS */
                  <div className="space-y-4 text-xs">
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold text-slate-600">
                        Video Presets
                      </p>
                      <div className="grid grid-cols-1 gap-1.5">
                        {SYSTEM_VIDEO_PRESETS.map((p) => (
                          <button
                            key={p.key}
                            type="button"
                            onClick={() => {
                              setVidFormat(p.format);
                              setVidCodec(p.codec);
                              setVidCrf(p.crf);
                              setVidWidth(p.width ? String(p.width) : "");
                              setVidHeight(p.height ? String(p.height) : "");
                              setVidAspectMode(p.aspectMode === "crop" ? "crop" : "pad");
                              setVidAudio(p.audioMode);
                              setVidStripMeta(p.stripMetadata);
                              setVidAiDeepClean(Boolean(p.aiDeepClean));
                              setVidLosslessRemux(false);
                            }}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 hover:text-[#2563EB]"
                          >
                            {p.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          Container
                        </label>
                        <select
                          value={vidFormat}
                          onChange={(e) => {
                            const f = e.target.value as typeof vidFormat;
                            setVidFormat(f);
                            if (f === "webm") {
                              setVidCodec("vp9");
                              if (vidAudio === "aac") setVidAudio("opus");
                            } else if (vidCodec === "vp9") {
                              setVidCodec("h264");
                            }
                          }}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        >
                          <option value="mp4">MP4</option>
                          <option value="mov">MOV</option>
                          <option value="webm">WebM</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          Codec
                        </label>
                        <select
                          value={vidFormat === "webm" ? "vp9" : vidCodec}
                          disabled={vidFormat === "webm"}
                          onChange={(e) => setVidCodec(e.target.value as typeof vidCodec)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 disabled:opacity-50"
                        >
                          <option value="h264">H.264</option>
                          <option value="h265">H.265</option>
                          {vidFormat === "webm" ? <option value="vp9">VP9</option> : null}
                        </select>
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex justify-between text-[11px] text-slate-600">
                        <span className="font-medium">CRF Quality</span>
                        <span className="font-mono-tabular font-semibold text-slate-900">
                          {vidCrf}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={14}
                        max={34}
                        value={vidCrf}
                        onChange={(e) => setVidCrf(Number(e.target.value))}
                        className="w-full accent-[#2563EB]"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          Width
                        </label>
                        <input
                          type="number"
                          step={2}
                          placeholder="Auto"
                          value={vidWidth}
                          onChange={(e) => setVidWidth(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono-tabular text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          Height
                        </label>
                        <input
                          type="number"
                          step={2}
                          placeholder="Auto"
                          value={vidHeight}
                          onChange={(e) => setVidHeight(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono-tabular text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          Aspect
                        </label>
                        <select
                          value={vidAspectMode}
                          onChange={(e) => setVidAspectMode(e.target.value as typeof vidAspectMode)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
                        >
                          <option value="pad">Pad</option>
                          <option value="crop">Crop</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Audio
                      </label>
                      <select
                        value={vidAudio}
                        onChange={(e) => setVidAudio(e.target.value as typeof vidAudio)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="aac">Encode AAC (160k)</option>
                        <option value="keep">Copy original stream</option>
                        <option value="opus">Encode Opus</option>
                        <option value="strip">Strip audio track</option>
                      </select>
                    </div>

                    <div className="space-y-2 border-t border-slate-200 pt-3 text-[11px] text-slate-600">
                      <label className="flex items-center gap-2 font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={vidStripMeta}
                          onChange={(e) => setVidStripMeta(e.target.checked)}
                          className="accent-[#2563EB]"
                        />
                        Strip container tags, chapters & GPS atoms
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={vidLosslessRemux}
                          onChange={(e) => setVidLosslessRemux(e.target.checked)}
                          className="accent-[#2563EB]"
                        />
                        Lossless SEI + container scrub (no video re-encode)
                      </label>
                      <label className="flex items-center gap-2 font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={vidAiDeepClean && !vidLosslessRemux}
                          disabled={vidLosslessRemux}
                          onChange={(e) => setVidAiDeepClean(e.target.checked)}
                          className="accent-[#2563EB]"
                        />
                        AI Deep Clean (reset frame hashes, noise &amp; audio)
                      </label>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Custom Encoder / Software Tag (optional)
                      </label>
                      <input
                        type="text"
                        placeholder="Leave empty for clean blank tags"
                        value={vidCustomSoftware}
                        onChange={(e) => setVidCustomSoftware(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={jobRunning}
                      onClick={runVideoExport}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:opacity-45"
                    >
                      {jobRunning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      Render Video
                    </button>
                  </div>
                ) : currentAsset.mediaType === "AUDIO" ? (
                  /* AUDIO AI & VOICE CLONE CLEANER CONTROLS */
                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          Output Format
                        </label>
                        <select
                          value={audFormat}
                          onChange={(e) => setAudFormat(e.target.value as typeof audFormat)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900"
                        >
                          <option value="mp3">MP3</option>
                          <option value="wav">WAV (Lossless PCM)</option>
                          <option value="m4a">M4A (AAC)</option>
                          <option value="ogg">OGG (Opus)</option>
                          <option value="flac">FLAC (Lossless)</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          Bitrate
                        </label>
                        <select
                          value={audBitrate}
                          onChange={(e) => setAudBitrate(e.target.value as typeof audBitrate)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900"
                        >
                          <option value="320">320 kbps (Max)</option>
                          <option value="256">256 kbps</option>
                          <option value="192">192 kbps</option>
                        </select>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-[11px] font-medium text-slate-800">
                      <input
                        type="checkbox"
                        checked={audCleanWatermark}
                        onChange={(e) => setAudCleanWatermark(e.target.checked)}
                        className="accent-[#2563EB]"
                      />
                      Scrub ElevenLabs / Suno ultrasonic watermarks &amp; reset sample framing
                    </label>

                    <button
                      type="button"
                      disabled={jobRunning}
                      onClick={runAudioExport}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:opacity-45"
                    >
                      {jobRunning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Music className="h-3.5 w-3.5" />
                      )}
                      Clean &amp; Export Audio
                    </button>
                  </div>
                ) : (
                  /* DOCUMENT / RESUME / PDF / PPTX STUDIO CONTROLS */
                  <div className="space-y-4 text-xs">
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold text-slate-600">
                        Document &amp; Resume Presets
                      </p>
                      <div className="grid grid-cols-1 gap-1.5">
                        {SYSTEM_DOCUMENT_PRESETS.map((p) => (
                          <button
                            key={p.key}
                            type="button"
                            onClick={() => {
                              setDocStripMeta(p.stripMetadata);
                              setDocStripWatermarks(p.stripWatermarks);
                              setDocStripRevisions(p.stripCommentsAndRevisions);
                              setDocHumanizeText(p.humanizeText);
                              setDocCustomAuthor(p.customAuthor || "");
                              setDocCustomSoftware(p.customSoftware || "");
                            }}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 hover:text-[#2563EB]"
                          >
                            {p.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-slate-200 pt-3 text-[11px] text-slate-600">
                      <label className="flex items-center gap-2 font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={docStripMeta}
                          onChange={(e) => setDocStripMeta(e.target.checked)}
                          className="accent-[#2563EB]"
                        />
                        Strip PDF/Office metadata, XMP &amp; PieceInfo
                      </label>
                      <label className="flex items-center gap-2 font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={docStripWatermarks}
                          onChange={(e) => setDocStripWatermarks(e.target.checked)}
                          className="accent-[#2563EB]"
                        />
                        Strip invisible Unicode watermarks &amp; homoglyphs
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={docStripRevisions}
                          onChange={(e) => setDocStripRevisions(e.target.checked)}
                          className="accent-[#2563EB]"
                        />
                        Remove revision IDs (w:rsid) &amp; comments
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={docHumanizeText}
                          onChange={(e) => setDocHumanizeText(e.target.checked)}
                          className="accent-[#2563EB]"
                        />
                        Humanize cliché AI phrasing (DOCX / PPTX text runs)
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 border-t border-slate-200 pt-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          Custom Author
                        </label>
                        <input
                          type="text"
                          placeholder="Blank"
                          value={docCustomAuthor}
                          onChange={(e) => setDocCustomAuthor(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          Custom Software
                        </label>
                        <input
                          type="text"
                          placeholder="ex: Microsoft Word"
                          value={docCustomSoftware}
                          onChange={(e) => setDocCustomSoftware(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={jobRunning}
                      onClick={runDocumentExport}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:opacity-45"
                    >
                      {jobRunning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      Clean &amp; Export Document
                    </button>
                  </div>
                )
              ) : (
                /* VERSIONS TAB */
                <div className="space-y-2.5">
                  {currentAsset.versions.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                      No cleaned versions yet. Click Remove AI Content or use the Export tab to
                      render a clean file.
                    </div>
                  ) : (
                    currentAsset.versions.map((v) => {
                      const active = v.id === activeVersionId;
                      return (
                        <div
                          key={v.id}
                          className={`rounded-xl border p-3 text-xs transition ${active
                            ? "border-[#2563EB] bg-blue-50/40"
                            : "border-slate-200 bg-white"
                            }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveVersionId(v.id);
                                setViewMode("split");
                                void loadMetadata(currentAsset.id, v.id);
                              }}
                              className="text-left"
                            >
                              <p className="font-semibold text-slate-900">
                                v{v.versionNumber} · {v.label}
                              </p>
                              <p className="font-mono-tabular mt-0.5 text-[11px] text-slate-500">
                                {v.width ?? "?"}×{v.height ?? "?"} ·{" "}
                                {sizeDeltaLabel(currentAsset.sizeBytes, v.sizeBytes)}
                              </p>
                            </button>
                            <a
                              href={`/api/v1/media/${currentAsset.id}/download?versionId=${v.id}`}
                              className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Download
                            </a>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

            </div>
          </aside>
        </div>
      )}

      {authModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="font-display text-base font-bold text-slate-900">
              Sign in required to process media
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Free accounts include 2 images, 1 video, 2 audio, and 2 docs per day with 50 MB
              storage (48h auto-delete). Starter (₹89 / ~$0.96/mo) unlocks 20 images, 10 videos,
              Watermark Remover &amp; 4K Boost. Pro (₹249 / ~$2.69/mo) gives 250 MB storage &amp;
              unlimited scrubs.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <Link
                href="/login?next=/"
                className="flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
              <Link
                href="/register?next=/"
                className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Create Free Account
              </Link>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="mt-1 text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {upgradeMessage ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2 text-[#2563EB]">
              <Sparkles className="h-5 w-5" />
              <h2 className="font-display text-base font-bold text-slate-900">
                {userPlan === "FREE" ? "Upgrade Required" : "Monthly Quota Reached"}
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {upgradeMessage}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <Link
                href="/billing"
                className="flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {userPlan === "STARTER"
                  ? "Upgrade to Pro Unlimited (₹249 / ~$2.69)"
                  : "See Starter (₹89 / ~$0.96) & Pro (₹249 / ~$2.69)"}
              </Link>
              {userPlan === "FREE" ? (
                <Link
                  href="/register?next=/"
                  className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Create Another Free Account
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => setUpgradeMessage(null)}
                className="mt-1 text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
