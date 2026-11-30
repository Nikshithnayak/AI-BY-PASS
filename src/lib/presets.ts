export interface SystemImagePreset {
  key: string;
  name: string;
  description: string;
  format: "jpeg" | "png" | "webp" | "avif";
  width?: number;
  height?: number;
  fit?: "cover" | "contain" | "inside";
  quality: number;
  stripMetadata: boolean;
}

export interface SystemVideoPreset {
  key: string;
  name: string;
  description: string;
  format: "mp4" | "mov" | "webm";
  width?: number;
  height?: number;
  aspectMode?: "original" | "pad" | "crop";
  crf: number;
  codec: "h264" | "h265" | "vp9";
  audioMode: "keep" | "aac" | "opus" | "strip";
  stripMetadata: boolean;
  aiDeepClean?: boolean;
}

export interface SystemDocumentPreset {
  key: string;
  name: string;
  description: string;
  stripMetadata: boolean;
  stripWatermarks: boolean;
  stripCommentsAndRevisions: boolean;
  humanizeText: boolean;
  customAuthor?: string;
  customSoftware?: string;
}

export const SYSTEM_DOCUMENT_PRESETS: SystemDocumentPreset[] = [
  {
    key: "doc_clean_metadata_watermarks",
    name: "Clean Metadata + Watermarks (Lossless Layout)",
    description: "Strips PDF/Office metadata, XMP, revision IDs, and hidden Unicode/homoglyphs",
    stripMetadata: true,
    stripWatermarks: true,
    stripCommentsAndRevisions: true,
    humanizeText: false,
  },
  {
    key: "doc_clean_and_humanize",
    name: "Scrub + Humanize AI Phrasing",
    description: "Strips metadata/watermarks and polishes cliché AI phrasing in DOCX/PPTX",
    stripMetadata: true,
    stripWatermarks: true,
    stripCommentsAndRevisions: true,
    humanizeText: true,
  },
  {
    key: "doc_resume_word_spoof",
    name: "Resume Clean (Microsoft Word Profile)",
    description: "Replaces Canva/ChatGPT generator metadata with clean Microsoft Word profile",
    stripMetadata: true,
    stripWatermarks: true,
    stripCommentsAndRevisions: true,
    humanizeText: true,
    customSoftware: "Microsoft Word",
  },
];

export const SYSTEM_IMAGE_PRESETS: SystemImagePreset[] = [
  {
    key: "clean_webp_original",
    name: "Clean WebP (Original Size)",
    description: "Convert to high-efficiency WebP and strip personal/AI metadata",
    format: "webp",
    quality: 90,
    stripMetadata: true,
  },
  {
    key: "ig_square",
    name: "Instagram Feed Square (1080×1080)",
    description: "1:1 square JPEG tuned for crisp social uploads",
    format: "jpeg",
    width: 1080,
    height: 1080,
    fit: "cover",
    quality: 90,
    stripMetadata: true,
  },
  {
    key: "ig_portrait",
    name: "Instagram Portrait (1080×1350)",
    description: "4:5 vertical frame maximizing feed screen area",
    format: "jpeg",
    width: 1080,
    height: 1350,
    fit: "cover",
    quality: 90,
    stripMetadata: true,
  },
  {
    key: "story_vertical",
    name: "Reels / TikTok / Shorts Cover (1080×1920)",
    description: "9:16 vertical full-bleed cover image",
    format: "jpeg",
    width: 1080,
    height: 1920,
    fit: "cover",
    quality: 88,
    stripMetadata: true,
  },
  {
    key: "youtube_thumb",
    name: "YouTube Thumbnail (1280×720)",
    description: "16:9 HD thumbnail optimized under 2 MB",
    format: "jpeg",
    width: 1280,
    height: 720,
    fit: "cover",
    quality: 92,
    stripMetadata: true,
  },
  {
    key: "web_lossless_png",
    name: "Clean Lossless PNG",
    description: "Pixel-exact PNG export with all text/EXIF chunks removed",
    format: "png",
    quality: 100,
    stripMetadata: true,
  },
];

export const SYSTEM_VIDEO_PRESETS: SystemVideoPreset[] = [
  {
    key: "ai_deep_clean_original",
    name: "AI Video Deep Clean (Original Size)",
    description: "Re-encodes video + audio, strips SEI/C2PA/GPS atoms, and resets frame hashes",
    format: "mp4",
    crf: 21,
    codec: "h264",
    audioMode: "aac",
    stripMetadata: true,
    aiDeepClean: true,
  },
  {
    key: "clean_h264_1080p",
    name: "Balanced MP4 (1080p H.264)",
    description: "Standard H.264 MP4 with faststart and stripped container tags",
    format: "mp4",
    width: 1920,
    height: 1080,
    aspectMode: "pad",
    crf: 21,
    codec: "h264",
    audioMode: "aac",
    stripMetadata: true,
  },
  {
    key: "vertical_reels_9_16",
    name: "Vertical 9:16 (1080×1920)",
    description: "Formatted for Reels, TikTok, and YouTube Shorts",
    format: "mp4",
    width: 1080,
    height: 1920,
    aspectMode: "crop",
    crf: 22,
    codec: "h264",
    audioMode: "aac",
    stripMetadata: true,
  },
  {
    key: "compact_web_720p",
    name: "Compact Web 720p",
    description: "Smaller file size at 720p for fast web playback",
    format: "mp4",
    width: 1280,
    height: 720,
    aspectMode: "pad",
    crf: 25,
    codec: "h264",
    audioMode: "aac",
    stripMetadata: true,
  },
  {
    key: "webm_vp9",
    name: "WebM VP9 + Opus",
    description: "Modern open-web container for browser embeds",
    format: "webm",
    crf: 28,
    codec: "vp9",
    audioMode: "opus",
    stripMetadata: true,
  },
  {
    key: "silent_loop_mp4",
    name: "Silent Clean MP4",
    description: "Removes audio track and all container metadata",
    format: "mp4",
    crf: 22,
    codec: "h264",
    audioMode: "strip",
    stripMetadata: true,
  },
];
