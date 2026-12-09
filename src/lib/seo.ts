import type { Metadata } from "next";
import {
  FREE_QUOTA_DEFAULTS,
  PRO_PLAN_DEFAULTS,
  STARTER_PLAN_DEFAULTS,
} from "@/lib/pricing";

export const SITE_NAME = "AI CONTENT REMOVER";
export const SITE_BRAND_TITLE =
  "Free AI Metadata & Gemini Remover | AI Content Remover";
export const SITE_TAGLINE =
  "Strip C2PA, EXIF, ComfyUI PNG prompts, and Gemini corner stars cleanly without blurring, resizing, or sign-up.";

export type WorkbenchPreset =
  | "image-metadata"
  | "gemini-watermark"
  | "media-converter"
  | "video-cleaner"
  | "audio-cleaner"
  | "resume-cleaner"
  | "text-cleaner"
  | "enhancer";

export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (
    configured &&
    configured.startsWith("https://") &&
    !configured.includes("localhost") &&
    !configured.includes("127.0.0.1")
  ) {
    return configured.replace(/\/+$/, "");
  }
  return "https://www.aicontentremover.in";
}

export function buildPageMetadata({
  title,
  description,
  path,
  ogType = "website",
  robots,
  titleAbsolute = false,
}: {
  title: string;
  description: string;
  path: string;
  ogType?: "website" | "article";
  robots?: Metadata["robots"];
  titleAbsolute?: boolean;
}): Metadata {
  const siteUrl = getSiteUrl();
  const normalizedPath = path === "/" ? "/" : `/${path.replace(/^\/+/, "")}`;
  const fullUrl = normalizedPath === "/" ? `${siteUrl}/` : `${siteUrl}${normalizedPath}`;
  const fullTitle = titleAbsolute ? title : `${title} | AI Content Remover`;

  return {
    title: titleAbsolute ? { absolute: title } : title,
    description,
    alternates: { canonical: normalizedPath },
    openGraph: {
      type: ogType,
      locale: "en_US",
      url: fullUrl,
      siteName: SITE_NAME,
      title: fullTitle,
      description,
      images: [
        {
          url: `${siteUrl}/opengraph-image`,
          width: 1200,
          height: 630,
          alt: `${SITE_NAME} — ${title}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [`${siteUrl}/twitter-image`],
    },
    ...(robots ? { robots } : {}),
  };
}

export const SEO_KEYWORDS = [
  "ai content remover",
  "remove instagram ai info label",
  "strip c2pa content credentials",
  "gemini watermark remover",
  "remove comfyui png prompt metadata",
  "strip exif gps and xmp metadata",
  "remove ai metadata from video",
  "ffmpeg sei nal unit remover",
  "elevenlabs suno audio tag cleaner",
  "remove invisible unicode watermarks",
  "clean image without losing quality",
  "free c2pa metadata inspector",
  "aicontentremover",
];

export interface ToolHubConfig {
  slug: string;
  preset: WorkbenchPreset;
  heroCategory: "image" | "video" | "audio" | "document" | "text";
  navLabel: string;
  ctaLabel: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  lead: string;
  quickAnswer: string;
  highlights: Array<{ title: string; detail: string }>;
  matrix: Array<{
    formatOrPlatform: string;
    tagOrMarker: string;
    whatItReveals: string;
    strippedHow: string;
  }>;
  useCases: Array<{
    platform: string;
    scenario: string;
    fix: string;
  }>;
  recommendedGuides: Array<{
    slug: string;
    anchorText: string;
  }>;
  faqs: Array<{ question: string; answer: string }>;
  lastModified: string;
}

export interface TechnicalGuideConfig {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
  summary: string;
  relatedToolSlug: string;
  relatedToolAnchor: string;
}

export const TECHNICAL_GUIDES: TechnicalGuideConfig[] = [
  {
    slug: "remove-instagram-ai-info-label",
    title: "How to Remove the Instagram AI Info & Made with AI Label",
    metaTitle: "Fix Instagram AI Info Labels",
    metaDescription:
      "Learn why Instagram adds the AI Info badge via IPTC DigitalSourceType and C2PA boxes, and how pixel cleaning strips it.",
    publishedAt: "2026-12-07",
    updatedAt: "2026-12-07",
    readingMinutes: 5,
    summary:
      "Exact IPTC trainedAlgorithmicMedia fields and C2PA boxes Meta/Instagram scans during upload—plus how to verify zero remaining provenance before posting.",
    relatedToolSlug: "ai-image-remover",
    relatedToolAnchor: "Strip Instagram AI Info & C2PA metadata from images",
  },
  {
    slug: "remove-comfyui-midjourney-png-prompts",
    title: "Remove ComfyUI, Midjourney & ChatGPT Prompts From PNG Chunks",
    metaTitle: "Strip ComfyUI PNG Prompt Tags",
    metaDescription:
      "Inspect and delete hidden ComfyUI workflow JSON, Midjourney settings, and ChatGPT prompt tags stored inside PNG headers.",
    publishedAt: "2026-12-07",
    updatedAt: "2026-12-07",
    readingMinutes: 6,
    summary:
      "Byte-level anatomy of PNG tEXt, zTXt, and iTXt ancillary blocks used by ComfyUI, Automatic1111, Flux, and Midjourney exports—and how to strip them.",
    relatedToolSlug: "metadata-inspector",
    relatedToolAnchor: "Inspect embedded PNG tEXt and ComfyUI workflow chunks",
  },
  {
    slug: "does-stripping-exif-remove-synthid",
    title: "Does Stripping EXIF Remove Google SynthID Watermarks?",
    metaTitle: "Does EXIF Scrubbing Cut SynthID?",
    metaDescription:
      "An honest engineering breakdown of what EXIF and C2PA cleaning removes compared to pixel-domain Google SynthID watermarks.",
    publishedAt: "2026-12-07",
    updatedAt: "2026-12-07",
    readingMinutes: 5,
    summary:
      "Separates inspectable header tags (EXIF/IPTC/C2PA) and visible Gemini corner stars from imperceptible pixel-domain frequency watermarks like SynthID.",
    relatedToolSlug: "gemini-watermark-remover",
    relatedToolAnchor: "Clean Gemini corner star logos and strip EXIF metadata",
  },
  {
    slug: "strip-ai-video-metadata-ffmpeg",
    title: "Inspect & Strip Lavf, Sora, Veo & C2PA Metadata From MP4/MOV",
    metaTitle: "Strip AI Video & FFmpeg Tags",
    metaDescription:
      "Remove ISO BMFF provenance boxes, Lavf encoder strings, and H.264 SEI units from Sora, Veo, and Runway video files.",
    publishedAt: "2026-12-07",
    updatedAt: "2026-12-07",
    readingMinutes: 6,
    summary:
      "Why container-only remuxing leaves H.264 SEI payloads intact, and how bitstream filtering plus metadata-free transcoding removes every video header tag.",
    relatedToolSlug: "media-converter",
    relatedToolAnchor: "Clean and convert AI MP4 videos without FFmpeg Lavf tags",
  },
  {
    slug: "strip-c2pa-exif-ai-metadata",
    title: "How C2PA, PNG Prompts & H.264 SEI AI Metadata Work",
    metaTitle: "C2PA, PNG Prompts & SEI Guide",
    metaDescription:
      "See how PNG prompt chunks, C2PA Content Credentials, EXIF GPS tags, and H.264 SEI units store data and get stripped.",
    publishedAt: "2026-11-28",
    updatedAt: "2026-12-07",
    readingMinutes: 6,
    summary:
      "Inspect exact container boxes where ComfyUI, OpenAI, Sora, and cameras write provenance, and understand what clean re-encoding strips vs preserves.",
    relatedToolSlug: "ai-image-remover",
    relatedToolAnchor: "Remove C2PA manifests and EXIF GPS from photos",
  },
  {
    slug: "clean-ai-watermarks-pdf-resumes-audio",
    title: "Hidden Unicode Watermarks, Office Revision IDs & Audio AI Tags",
    metaTitle: "Unicode & AI Audio Tag Guide",
    metaDescription:
      "Remove hidden zero-width Unicode markers, Office revision trails, and ElevenLabs or Suno ID3 tags cleanly in minutes.",
    publishedAt: "2026-11-29",
    updatedAt: "2026-12-07",
    readingMinutes: 6,
    summary:
      "Technical walkthrough of document Unicode forensics, resume ATS safety checks, and FFmpeg metadata sanitization for MP3, WAV, and M4A audio.",
    relatedToolSlug: "resume-pdf-ai-remover",
    relatedToolAnchor: "Clean hidden Unicode characters from resumes and PDFs",
  },
];

export const TOOL_HUBS: ToolHubConfig[] = [
  {
    slug: "ai-image-remover",
    preset: "image-metadata",
    heroCategory: "image",
    navLabel: "Image AI Remover",
    ctaLabel: "Drop Image to Strip EXIF & C2PA",
    title: "Remove AI Metadata, C2PA & EXIF from Images Free",
    metaTitle: "Strip AI Metadata, C2PA & EXIF",
    metaDescription:
      "Strip Instagram AI Info labels, Adobe C2PA provenance, EXIF GPS tags, and ComfyUI PNG prompts online with zero sign-up.",
    h1: "Remove AI Metadata, C2PA & EXIF from Images Free",
    lead: "Eliminate triggers behind Instagram 'AI Info' labels, LinkedIn and Adobe C2PA Content Credentials, camera EXIF GPS data, and hidden ComfyUI/Midjourney PNG prompts—starting right below without signing up.",
    quickAnswer:
      "Stripping image AI signals works by inspecting PNG tEXt/iTXt, JPEG APP1/APP11 JUMBF, and IPTC DigitalSourceType chunks first, then decoding raw pixels into a clean sRGB image free of C2PA, prompt workflows, and EXIF headers.",
    lastModified: "2026-12-07",
    highlights: [
      {
        title: "Clear Instagram 'AI Info' & C2PA Badges",
        detail: "Removes IPTC DigitalSourceType (trainedAlgorithmicMedia), XMP CreatorTool strings, and JUMBF/caBX C2PA manifests.",
      },
      {
        title: "Strip ComfyUI, Midjourney & ChatGPT Prompts",
        detail: "Purges hidden PNG tEXt, zTXt, and iTXt JSON workflows, generation seeds, LoRA names, and model parameters.",
      },
      {
        title: "Local Header Preview + Clean Re-Encode",
        detail: "Runs chunk inspection locally in your browser before server-side pixel normalization, HD Image Enhance, or IMG to MP4 conversion.",
      },
    ],
    matrix: [
      {
        formatOrPlatform: "PNG (ComfyUI / Flux / A1111)",
        tagOrMarker: "tEXt / zTXt / iTXt (workflow, parameters)",
        whatItReveals: "Full node graph, prompt text, CFG scale & seed",
        strippedHow: "Clean RGB pixel decode dropping ancillary text chunks",
      },
      {
        formatOrPlatform: "JPEG / WebP (Instagram / LinkedIn)",
        tagOrMarker: "APP1 XMP, IPTC DigitalSourceType, APP11 C2PA",
        whatItReveals: "trainedAlgorithmicMedia flag & Adobe/OpenAI signer",
        strippedHow: "Drops APP1/APP11/APP13 boxes and exports fresh sRGB stream",
      },
      {
        formatOrPlatform: "Camera / Phone Exports",
        tagOrMarker: "EXIF Make, Serial, Software & GPS IFD",
        whatItReveals: "Exact capture coordinates, lens serial & OS version",
        strippedHow: "Zeroes all IFD0, ExifIFD, and GPS tags on export",
      },
    ],
    useCases: [
      {
        platform: "Instagram & Threads",
        scenario: "Lightly edited product or studio shots get auto-badged 'AI Info' from Adobe Generative Fill XMP or ChatGPT C2PA tags.",
        fix: "Inspect and scrub IPTC DigitalSourceType and JUMBF/caBX manifests cleanly before uploading.",
      },
      {
        platform: "LinkedIn & Client Delivery",
        scenario: "Adobe Content Credentials attach persistent edit histories and account attributions inside delivered PNGs/JPEGs.",
        fix: "Strip C2PA APP11/caBX blocks cleanly while keeping crisp high-DPI visual fidelity.",
      },
      {
        platform: "ComfyUI & Stable Diffusion Sharing",
        scenario: "Raw PNG renders leak proprietary LoRA names, custom nodes, and prompt engineering inside tEXt chunks.",
        fix: "Drop every tEXt/iTXt/zTXt chunk and convert seamlessly to clean PNG, JPG, WebP, or MP4.",
      },
    ],
    recommendedGuides: [
      { slug: "remove-instagram-ai-info-label", anchorText: "Why Instagram shows the AI Info label and how to remove it" },
      { slug: "remove-comfyui-midjourney-png-prompts", anchorText: "Where ComfyUI & Midjourney store hidden PNG prompts" },
      { slug: "does-stripping-exif-remove-synthid", anchorText: "EXIF/C2PA scrubbing vs imperceptible SynthID watermarks" },
    ],
    faqs: [
      {
        question: "Does removing C2PA and IPTC DigitalSourceType prevent Instagram's 'AI Info' label?",
        answer: "Removing IPTC trainedAlgorithmicMedia, XMP CreatorTool tags, and C2PA JUMBF boxes eliminates every inspectable file metadata trigger that triggers automated 'AI Info' badges on social uploads.",
      },
      {
        question: "Are ComfyUI, Automatic1111, and ChatGPT prompts stored inside PNG files?",
        answer: "Yes. PNG generators frequently embed full prompt strings and node JSON inside tEXt, iTXt, and zTXt chunks, which viewers hide but platforms and inspectors read instantly.",
      },
      {
        question: "Can I inspect image metadata without uploading to your server?",
        answer: "Yes. Header scanning runs locally in your browser using JavaScript typed arrays, and you can also inspect or strip basic image chunks offline in our Metadata Inspector.",
      },
      {
        question: "Will stripping EXIF & C2PA drop image resolution or make photos blurry?",
        answer: "No. Resolution is preserved cleanly in sRGB format, and Paid Starter/Pro exports can also run HD sharpness enhancement cleanly without writing generator tags back.",
      },
    ],
  },
  {
    slug: "gemini-watermark-remover",
    preset: "gemini-watermark",
    heroCategory: "image",
    navLabel: "Gemini Watermark Remover",
    ctaLabel: "Drop Gemini Image to Clean Corner Star",
    title: "Free Gemini Watermark Remover Online — Clean Sparkle Logo & EXIF",
    metaTitle: "Free Gemini Watermark Remover",
    metaDescription:
      "Erase bottom-right Gemini corner star watermarks cleanly without blurry boxes while removing C2PA, IPTC, and EXIF tags.",
    h1: "Free Gemini Watermark Remover Online — Clean Sparkle Logo & EXIF",
    lead: "Clean Google Gemini's bottom-right star logo without smudged blur boxes, and remove embedded EXIF/XMP/IPTC generator metadata in the same export.",
    quickAnswer:
      "Select a Gemini image directly below to inspect its corner coordinates and metadata locally, then use the calibrated bottom-right corner eraser (plus boundary texture fill or neural inpaint) alongside automatic EXIF/C2PA scrubbing.",
    lastModified: "2026-12-07",
    highlights: [
      {
        title: "Calibrated Bottom-Right Star Preset",
        detail: "Pre-aligned mask coordinates isolate the Google Gemini sparkle mark accurately while leaving portraits and backgrounds crisp.",
      },
      {
        title: "Clean Texture Fill (No Blurry Smear)",
        detail: "Directional multi-ring reconstruction samples clean surrounding texture rather than stretching a smeared blur patch across your corner.",
      },
      {
        title: "Includes Full C2PA & EXIF Scrubbing",
        detail: "Removes IPTC DigitalSourceType, XMP credit tags, and provenance headers automatically alongside the visible corner logo.",
      },
    ],
    matrix: [
      {
        formatOrPlatform: "Gemini 2.5 / Imagen 3 PNG",
        tagOrMarker: "Bottom-right ★ corner pixels + IPTC/XMP credit",
        whatItReveals: "Visible sparkle badge plus Google AI metadata",
        strippedHow: "Corner boundary texture fill + metadata-free export",
      },
      {
        formatOrPlatform: "Gemini WebP / JPEG Downloads",
        tagOrMarker: "Corner logo + C2PA / IPTC DigitalSourceType",
        whatItReveals: "Origin generator credit & visible watermark badge",
        strippedHow: "Clean pixel reconstruction + crisp JPG/PNG/WebP write",
      },
      {
        formatOrPlatform: "Custom Corner Overlays",
        tagOrMarker: "Custom box coordinates (BR / BL / TR / TL)",
        whatItReveals: "Corner stamps, AI badges & exported brand marks",
        strippedHow: "Draggable interactive corner mask box + optional neural eraser",
      },
    ],
    useCases: [
      {
        platform: "Ecommerce Product Mockups",
        scenario: "Gemini-generated lifestyle backdrops show a distracting bottom-right corner sparkle logo right on hero product cards.",
        fix: "Clean the corner star neatly with boundary-guided texture synthesis and export crisp sRGB WebP/PNG.",
      },
      {
        platform: "Thumbnails & Slide Decks",
        scenario: "Cropping out the bottom-right corner cuts off subjects and breaks 16:9 composition.",
        fix: "Erase only the sparkle region cleanly in place while preserving original framing and resolution.",
      },
      {
        platform: "Social Publishing Without Auto-Labels",
        scenario: "Removing the corner logo alone still leaves Google IPTC DigitalSourceType tags inside the file.",
        fix: "Every corner-cleaned export scrubs IPTC, XMP, EXIF, and C2PA tags in one pass.",
      },
    ],
    recommendedGuides: [
      { slug: "does-stripping-exif-remove-synthid", anchorText: "Visible Gemini corner marks vs imperceptible SynthID watermarks" },
      { slug: "remove-instagram-ai-info-label", anchorText: "How IPTC DigitalSourceType triggers Instagram AI Info labels" },
      { slug: "strip-c2pa-exif-ai-metadata", anchorText: "Full guide to image container scrubbing and corner fill" },
    ],
    faqs: [
      {
        question: "How cleanly does it remove Google Gemini's bottom-right star watermark?",
        answer: "The pre-calibrated Gemini corner preset targets the sparkle region precisely and fills surrounding gradients cleanly instead of producing a flat gray smudge box.",
      },
      {
        question: "Does removing the Gemini corner watermark also strip EXIF and IPTC metadata?",
        answer: "Yes. Every cleaned export automatically strips EXIF, XMP, IPTC DigitalSourceType tags, and C2PA provenance headers alongside the corner repair.",
      },
      {
        question: "Does this remove Google SynthID invisible watermarks too?",
        answer: "No. Corner reconstruction and metadata scrubbing remove the visible Gemini corner star and inspectable file metadata, whereas pixel-domain SynthID frequency watermarks sit inside image textures globally.",
      },
      {
        question: "Are visible corner removals free or paid?",
        answer: `Browser metadata inspection and up to ${FREE_QUOTA_DEFAULTS.imagesPerDay} image metadata cleans/day run free with no sign-up; Starter ($${STARTER_PLAN_DEFAULTS.priceUsdFormatted}/mo) and Pro ($${PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo) unlock visible corner watermark removal and 2× HD upscaling.`,
      },
    ],
  },
  {
    slug: "media-converter",
    preset: "media-converter",
    heroCategory: "image",
    navLabel: "IMG / MP4 Converter",
    ctaLabel: "Upload Image, Video or Audio to Clean & Convert",
    title: "Clean & Convert AI Images & Video Free — Strip FFmpeg & EXIF Tags",
    metaTitle: "Convert AI Images & Video Free",
    metaDescription:
      "Convert photos, MP4 reels, and audio between JPG, PNG, WebP, MP4, MP3, and WAV while stripping FFmpeg Lavf and EXIF tags.",
    h1: "Clean & Convert AI Images & Video Free — Strip FFmpeg & EXIF Tags",
    lead: "Cross-convert photos, MP4 reels, and audio stems between JPG, PNG, WebP, MP4, MP3, WAV, and M4A directly below—stripping FFmpeg Lavf tags, C2PA manifests, and EXIF GPS data automatically.",
    quickAnswer:
      "Drop any photo, video clip, or audio file below to decode clean pixel or PCM samples and re-encode directly into JPG, PNG, WebP, H.264 MP4, MP3, WAV, or M4A with container metadata and Lavf muxer strings stripped.",
    lastModified: "2026-12-07",
    highlights: [
      {
        title: "Image to MP4 & Video Frame Capture",
        detail: "Turn clean still images into social-ready H.264 MP4 clips or extract metadata-free JPG, PNG, and WebP frames from video streams.",
      },
      {
        title: "Drops FFmpeg Lavf & Generator Atoms",
        detail: "Applies `-map_metadata -1` and normalized sRGB/AAC stream re-encoding so creator software strings do not leak into exports.",
      },
      {
        title: "Audio & Visual Format Matrix",
        detail: "Supports JPEG, PNG, WebP, AVIF, MP4, MOV, WebM, MP3 (up to 320 kbps), WAV, M4A, OGG, and FLAC.",
      },
    ],
    matrix: [
      {
        formatOrPlatform: "PNG / WebP → JPG / PNG / WebP / MP4",
        tagOrMarker: "PNG tEXt prompts, C2PA, EXIF IFD",
        whatItReveals: "Original generator software & camera location",
        strippedHow: "Fresh sRGB Sharp decode or FFmpeg H.264 MP4 encode",
      },
      {
        formatOrPlatform: "MP4 / MOV / WebM → Clean MP4 or IMG",
        tagOrMarker: "udta, meta, Lavf encoder, QuickTime GPS",
        whatItReveals: "Runway/Sora/FFmpeg muxer & iOS GPS strings",
        strippedHow: "Container atom purge + H.264/HEVC bitstream clean",
      },
      {
        formatOrPlatform: "WAV / M4A / OGG / FLAC → 320k MP3 / WAV",
        tagOrMarker: "ID3v2 TENC/TSSE, BEXT, iTunes atoms",
        whatItReveals: "ElevenLabs, Suno & DAW encoding signatures",
        strippedHow: "Full tag scrub + fresh PCM/AAC/MP3 stream write",
      },
    ],
    useCases: [
      {
        platform: "Turning Static AI Art into Reels",
        scenario: "Instagram Reels and TikTok require MP4 video, yet simple editors copy PNG prompt tags or write raw Lavf fingerprints.",
        fix: "Convert PNG/JPG/WebP into a clean H.264 MP4 clip with normalized color and zero metadata tags.",
      },
      {
        platform: "Sharing Clean Previews Without Massive PNGs",
        scenario: "Raw 12 MB ComfyUI PNGs embed workflow JSON and slow down web pages.",
        fix: "Strip every hidden PNG text chunk and export crisp sub-200 KB WebP or high-quality JPEG.",
      },
      {
        platform: "Grabbing Thumbnails from Video Exports",
        scenario: "Screenshots carry OS display profiles and soft scaling artifacts.",
        fix: "Extract exact keyframe JPG/PNG stills straight from MP4/MOV without parent container tags.",
      },
    ],
    recommendedGuides: [
      { slug: "strip-ai-video-metadata-ffmpeg", anchorText: "Inspecting and stripping FFmpeg Lavf and MP4 atoms" },
      { slug: "remove-comfyui-midjourney-png-prompts", anchorText: "Stripping hidden PNG prompts during image conversion" },
      { slug: "strip-c2pa-exif-ai-metadata", anchorText: "Complete container scrubbing reference guide" },
    ],
    faqs: [
      {
        question: "Why strip Lavf and encoder strings during video or image conversion?",
        answer: "Standard FFmpeg conversions append Writing Application tags like Lavf60.16.100 and preserve ancestor QuickTime atoms. Our converter purges container boxes and encodes a clean output stream.",
      },
      {
        question: "What daily free quotas and paid limits apply cleanly across formats?",
        answer: `Free trials run ${FREE_QUOTA_DEFAULTS.imagesPerDay} images, ${FREE_QUOTA_DEFAULTS.documentsPerDay} docs, ${FREE_QUOTA_DEFAULTS.audioPerDay} audio tracks, and ${FREE_QUOTA_DEFAULTS.videosPerDay} video per UTC day (50 MB workspace). Starter ($${STARTER_PLAN_DEFAULTS.priceUsdFormatted}/mo) unlocks 20/10/20/20 monthly conversions; Pro ($${PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo) is unlimited.`,
      },
      {
        question: "Can I convert an uploaded photo into an H.264 MP4 clip?",
        answer: "Yes. Drop any JPG, PNG, or WebP and choose MP4 inside the Export / Convert tab.",
      },
      {
        question: "Does conversion preserve color accuracy?",
        answer: "Yes. Images are normalized cleanly to standard web sRGB before saving, avoiding dark/washed-out color shifts when uploaded to browsers or social platforms.",
      },
    ],
  },
  {
    slug: "ai-video-cleaner",
    preset: "video-cleaner",
    heroCategory: "video",
    navLabel: "Video AI Cleaner",
    ctaLabel: "Drop MP4, MOV or WebM Video to Inspect & Clean",
    title: "Remove AI Metadata from MP4, MOV & WebM Videos",
    metaTitle: "Remove AI Video Metadata & SEI",
    metaDescription:
      "Remove H.264 SEI units, QuickTime GPS atoms, C2PA boxes, and encoder strings from MP4 and MOV videos, or boost to 4K.",
    h1: "Remove AI Metadata, GPS & Corner Logos from MP4/MOV Videos",
    lead: "Inspect and scrub QuickTime GPS atoms, Sora/Veo/Runway container boxes, Lavf muxer strings, and frame-level H.264/HEVC SEI payloads directly below.",
    quickAnswer:
      "Cleaning video AI signals runs FFmpeg metadata purging (-map_metadata -1 -map_chapters -1), drops subtitle/data tracks (-dn -sn), filters H.264/HEVC SEI user_data NAL units, and optionally removes corner logos via delogo.",
    lastModified: "2026-12-07",
    highlights: [
      {
        title: "Container Box & SEI NALU Scrubbing",
        detail: "Eliminates ISO BMFF udta/meta/uuid C2PA boxes alongside frame-level H.264 SEI user_data payloads.",
      },
      {
        title: "Dual-Corner Delogo & Frame Scrubber",
        detail: "Inspect frames interactively at 0–75% timeline positions and mask single or two bouncing corner badges cleanly.",
      },
      {
        title: "HD Boost & 4K 60fps Video Upscale",
        detail: "Restore crisp motion clarity with hqdn3d temporal denoise, unsharp masking, and 4K 60fps Lanczos scaling.",
      },
    ],
    matrix: [
      {
        formatOrPlatform: "MP4 / MOV (Runway / Sora / Veo)",
        tagOrMarker: "moov/udta, uuid/c2pa boxes, Lavf strings",
        whatItReveals: "AI model software name, creation timestamps & C2PA",
        strippedHow: "Full metadata strip + fresh H.264/HEVC GOP encode",
      },
      {
        formatOrPlatform: "iPhone / Android MOV / MP4",
        tagOrMarker: "com.apple.quicktime.location.ISO6709",
        whatItReveals: "Exact GPS latitude/longitude & device hardware model",
        strippedHow: "Drops Apple QuickTime metadata atoms cleanly",
      },
      {
        formatOrPlatform: "H.264 / HEVC Bitstream",
        tagOrMarker: "SEI user_data_unregistered NAL units",
        whatItReveals: "Hidden x264 options and frame-level encoder marks",
        strippedHow: "FFmpeg filter_units bitstream scrub during export",
      },
    ],
    useCases: [
      {
        platform: "Instagram Reels & YouTube Shorts",
        scenario: "Short-form uploads embed encoder history and corner generator badges that clutter frames.",
        fix: "Clean both container atoms and corner watermarks in a single MP4 export.",
      },
      {
        platform: "Private Video Sharing",
        scenario: "Mobile MOV/MP4 clips store exact GPS home/studio coordinates inside QuickTime headers.",
        fix: "Verify location tags locally in browser slices and strip every GPS atom before sharing.",
      },
    ],
    recommendedGuides: [
      { slug: "strip-ai-video-metadata-ffmpeg", anchorText: "Inspecting & stripping MP4 udta, Lavf, and H.264 SEI atoms" },
      { slug: "strip-c2pa-exif-ai-metadata", anchorText: "Container vs bitstream metadata guide" },
    ],
    faqs: [
      {
        question: "Why does `ffmpeg -c copy -map_metadata -1` miss H.264 SEI watermarks?",
        answer: "Copying compressed video frames keeps Supplemental Enhancement Information (SEI) NAL units inside the elementary H.264/HEVC stream. Bitstream filtering and re-encoding clear both layers.",
      },
      {
        question: "How large a video can I inspect or clean?",
        answer: `Free tier supports 1 video/UTC day up to ${FREE_QUOTA_DEFAULTS.maxUploadMb} MB; Pro Unlimited ($${PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo) unlocks unlimited cleans and ${PRO_PLAN_DEFAULTS.maxUploadMb} MB video uploads.`,
      },
      {
        question: "Can I clean two watermark corners in one video pass?",
        answer: "Yes. Starter and Pro plans unlock primary and 2nd corner delogo masking alongside temporal grain and audio cleaning.",
      },
      {
        question: "How long are cleaned videos kept in my workspace?",
        answer: `Free archives auto-delete after ${FREE_QUOTA_DEFAULTS.retentionHours} hours, while Starter ($${STARTER_PLAN_DEFAULTS.priceUsdFormatted}/mo) and Pro ($${PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo) keep files for 30 days.`,
      },
    ],
  },
  {
    slug: "ai-audio-cleaner",
    preset: "audio-cleaner",
    heroCategory: "audio",
    navLabel: "Audio AI Cleaner",
    ctaLabel: "Drop MP3, WAV or M4A Audio to Strip AI Tags",
    title: "Clean ElevenLabs, Suno & Voice Tags from Audio",
    metaTitle: "Clean AI Audio & Voice Tags",
    metaDescription:
      "Remove ElevenLabs, Suno, Udio, and Lavf metadata plus ultrasonic bands from MP3, WAV, M4A, OGG, and FLAC audio cleanly.",
    h1: "Clean ElevenLabs, Suno & AI Generator Tags from Audio",
    lead: "Inspect and remove ID3v2 encoder strings, Broadcast Wave BEXT originators, Vorbis comments, and ultrasonic >18.5 kHz carrier energy from MP3, WAV, M4A, OGG, and FLAC files.",
    quickAnswer:
      "Audio cleaning drops ID3, Vorbis, RIFF/BEXT, and MP4/M4A generator atoms using `-map_metadata -1`, then encodes clean speech/music framing at up to 320 kbps MP3 or lossless WAV/FLAC.",
    lastModified: "2026-12-07",
    highlights: [
      {
        title: "Detects ElevenLabs, Suno & Udio Headers",
        detail: "Parses ID3 TENC/TSSE frames, iTunes MP4 atoms, and WAV RIFF chunks for creator signatures.",
      },
      {
        title: "Ultrasonic Carrier Roll-Off (>18.5 kHz)",
        detail: "Applies gentle 30 Hz high-pass and 18.5 kHz low-pass filtering without thinning natural vocal warmth.",
      },
      {
        title: "Lossless WAV/FLAC or 320 kbps MP3",
        detail: "Audition before and after audio inline and save in MP3, WAV, M4A AAC, OGG Opus, or FLAC.",
      },
    ],
    matrix: [
      {
        formatOrPlatform: "MP3 (ElevenLabs / Speech Tools)",
        tagOrMarker: "ID3v2 TSSE, TENC, COMM, LAME tags",
        whatItReveals: "TTS engine strings, software version & custom comments",
        strippedHow: "Zeroes ID3 frames and rewrites clean CBR/VBR MP3",
      },
      {
        formatOrPlatform: "WAV / BWF",
        tagOrMarker: "RIFF LIST INFO, BEXT originator chunks",
        whatItReveals: "DAW/AI pipeline identifiers and creation dates",
        strippedHow: "Decodes raw PCM samples into headerless clean WAV",
      },
      {
        formatOrPlatform: "M4A / OGG / FLAC",
        tagOrMarker: "iTunes moov/udta/meta, Vorbis comments",
        whatItReveals: "Generator prompts, album blobs & software encoder",
        strippedHow: "Drops container atoms & exports selected clean format",
      },
    ],
    useCases: [
      {
        platform: "Podcasts & Commercial Voiceovers",
        scenario: "ElevenLabs MP3 exports carry LAME/Lavf/ID3 encoding tags flagged by client delivery checkers.",
        fix: "Scrub ID3 frames cleanly and export broadcast-ready 320 kbps MP3 or uncompressed WAV.",
      },
      {
        platform: "Music Stems & Video BGM",
        scenario: "Suno/Udio stems contain embedded generator metadata tags and high-frequency carrier artifacts.",
        fix: "Run metadata purge + ultrasonic filtering while keeping stereo music punch intact.",
      },
    ],
    recommendedGuides: [
      { slug: "clean-ai-watermarks-pdf-resumes-audio", anchorText: "Technical breakdown of audio ID3/BEXT scrubbing & ultrasonic roll-off" },
      { slug: "strip-ai-video-metadata-ffmpeg", anchorText: "How FFmpeg -map_metadata -1 sanitizes container streams" },
    ],
    faqs: [
      {
        question: "Does stripping audio metadata reduce vocal or music fidelity?",
        answer: "No. Removing ID3/BEXT metadata changes zero audible sound, and optional 18.5 kHz low-pass filtering sits above normal human speech harmonics.",
      },
      {
        question: "Which audio formats are supported?",
        answer: "Upload and cross-convert between MP3, WAV, M4A (AAC), OGG, and FLAC.",
      },
      {
        question: "How many free audio cleans are allowed each day?",
        answer: `Free users get ${FREE_QUOTA_DEFAULTS.audioPerDay} audio cleans per UTC day without signing up; Starter ($${STARTER_PLAN_DEFAULTS.priceUsdFormatted}/mo) gives 20/mo and Pro ($${PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo) is unlimited.`,
      },
      {
        question: "Can I preview the cleaned track before downloading?",
        answer: "Yes. After processing, an inline Before/After audio player lets you compare original and cleaned exports directly in your workspace.",
      },
    ],
  },
  {
    slug: "resume-pdf-ai-remover",
    preset: "resume-cleaner",
    heroCategory: "document",
    navLabel: "Resume, PDF & PPTX",
    ctaLabel: "Drop PDF, DOCX or PPTX to Scrub Hidden Unicode",
    title: "Remove AI Unicode Watermarks from Resumes & PDFs",
    metaTitle: "Clean AI Tags in Resumes & PDF",
    metaDescription:
      "Remove zero-width Unicode tags, Cyrillic homoglyphs, DOCX revision trails, and PDF XMP metadata for clean ATS resumes.",
    h1: "Clean Invisible AI Watermarks from Resumes, PDF, DOCX & PPTX",
    lead: "Prepare resumes, proposals, and slide decks for ATS parsers by removing zero-width Unicode characters, Cyrillic homoglyphs, Word revision history IDs, and PDF creator XMP stamps.",
    quickAnswer:
      "AI text assistants and Office tools leave hidden U+200B zero-width spaces, U+E0000 Unicode tags, Cyrillic lookalike characters, and XML revision trails inside DOCX/PDF files. Scrubbing them deterministically restores clean ASCII/UTF-8 parsing without altering page layout.",
    lastModified: "2026-12-07",
    highlights: [
      {
        title: "Zero-Width & Homoglyph Cleaning",
        detail: "Strips U+200B–U+200F, U+FEFF, soft hyphens, Tag blocks (U+E0000), and normalizes Cyrillic/Greek lookalike letters.",
      },
      {
        title: "DOCX w:rsid & PPTX PieceInfo Purge",
        detail: "Clears OOXML revision tracking IDs, author comments, and slide speaker notes without breaking fonts or margins.",
      },
      {
        title: "Built-In ATS Parseability Audit",
        detail: "Reports real text extractability, email/phone visibility, quantified metrics, and section detection after scrubbing.",
      },
    ],
    matrix: [
      {
        formatOrPlatform: "PDF (.pdf)",
        tagOrMarker: "Info Producer/Creator, XMP XML, U+200B text",
        whatItReveals: "PDF generator signatures and hidden invisible glyphs",
        strippedHow: "Clears Info/XMP dictionaries & normalizes selectable text",
      },
      {
        formatOrPlatform: "Word (.docx)",
        tagOrMarker: "docProps/core.xml, w:rsid, hidden runs, comments",
        whatItReveals: "Original author, paste boundaries & edit session IDs",
        strippedHow: "Sanitizes OOXML document runs, attributes & core metadata",
      },
      {
        formatOrPlatform: "PowerPoint (.pptx)",
        tagOrMarker: "PieceInfo tags, slide notes & invisible characters",
        whatItReveals: "Deck template author, hidden notes & AI characters",
        strippedHow: "Cleans XML text nodes & strips deck metadata cleanly",
      },
    ],
    useCases: [
      {
        platform: "Job Boards & ATS Resume Portals",
        scenario: "Pasted text or DOCX exports with zero-width characters or Cyrillic homoglyphs fail keyword matching in ATS scanners.",
        fix: "Scrub hidden codepoints and check live ATS parseability score in one click.",
      },
      {
        platform: "Academic & Client Proposals",
        scenario: "DOCX w:rsid tracking and author properties expose editing history and tool templates.",
        fix: "Clean XML revision IDs and core author metadata while keeping typography identical.",
      },
    ],
    recommendedGuides: [
      { slug: "clean-ai-watermarks-pdf-resumes-audio", anchorText: "How hidden Unicode watermarks and DOCX w:rsid trails work" },
      { slug: "remove-comfyui-midjourney-png-prompts", anchorText: "Checking embedded screenshots & assets inside decks" },
    ],
    faqs: [
      {
        question: "Does cleaning break Word resume layout, fonts, or ATS parsing?",
        answer: "No. OOXML text-run normalization preserves layout margins, bullet styles, and selectable text while removing invisible characters and revision tracking attributes.",
      },
      {
        question: "Which hidden Unicode characters does it remove?",
        answer: "It removes zero-width spaces (U+200B), ZWJ/ZWNJ (U+200C–U+200F), byte order marks (U+FEFF), soft hyphens (U+00AD), Tag sequences (U+E0000–U+E007F), and maps Cyrillic lookalikes back to clean Latin letters.",
      },
      {
        question: "How many documents can I clean free per day?",
        answer: `Free trials include ${FREE_QUOTA_DEFAULTS.documentsPerDay} document cleans per UTC day (up to 50 MB workspace) with zero sign-up required.`,
      },
      {
        question: "Can I clean pasted text without uploading a file?",
        answer: "Yes. Switch to Text & Prompts in the uploader or use our instant Unicode Text Cleaner.",
      },
    ],
  },
  {
    slug: "video-image-enhancer",
    preset: "enhancer",
    heroCategory: "image",
    navLabel: "HD & 4K Enhancer",
    ctaLabel: "Upload Clean Media for HD & 4K 60fps Boost",
    title: "HD Image Clarity & 4K 60fps Video Enhancer",
    metaTitle: "HD Image & 4K 60fps Enhancer",
    metaDescription:
      "Restore sharp details, contrast, and 4K 60fps clarity on cleaned AI images and videos without writing metadata tags back.",
    h1: "HD Image & 4K 60fps Video Enhancer (Zero Metadata Added)",
    lead: "Counteract softness from compressed exports or stripped renders using optical unsharp convolution, 2× image upscaling, and FFmpeg temporal denoise + 4K 60fps scaling.",
    quickAnswer:
      "Enhance cleaned photos and reels without writing generator metadata back by running Sharp luminance sharpening or FFmpeg hqdn3d + unsharp + Lanczos 4K 60fps encoding with `-map_metadata -1` locked on.",
    lastModified: "2026-12-07",
    highlights: [
      {
        title: "Never Writes AI Tags Back",
        detail: "Every enhanced export keeps EXIF, C2PA, and FFmpeg encoder metadata stripped cleanly.",
      },
      {
        title: "HD Clarity & 2× Image Upscale",
        detail: "Sharp unsharp masking and tonal contrast recovery rescue soft textures on cleaned JPG, PNG, and WebP photos.",
      },
      {
        title: "HD & 4K 60fps Reel Boost",
        detail: "Smooths compression grain via hqdn3d temporal denoise and scales MP4 clips up to 4K 60fps.",
      },
    ],
    matrix: [
      {
        formatOrPlatform: "Images (JPG / PNG / WebP)",
        tagOrMarker: "HD Clarity Boost + 2× Upscale",
        whatItReveals: "Soft compressed edges after social/AI generation",
        strippedHow: "Sharp optical unsharp + clean sRGB save",
      },
      {
        formatOrPlatform: "Videos & Reels (MP4 / MOV)",
        tagOrMarker: "HD Temporal Boost / 4K 60fps Lanczos",
        whatItReveals: "Blocking artifacts, low 24fps jitter & encoder metadata",
        strippedHow: "FFmpeg hqdn3d + unsharp + clean H.264/HEVC 60fps",
      },
    ],
    useCases: [
      {
        platform: "Ecommerce Product Cards",
        scenario: "Web-downloaded product graphics compress cleanly in file size but look soft at Retina display scale.",
        fix: "Apply 2× HD clarity enhancement cleanly without adding Photoshop/Firefly XMP headers.",
      },
      {
        platform: "Vertical Social Reels",
        scenario: "AI video generators often output 720p at 24fps with visible compression shimmer.",
        fix: "Denoise and upscale to 4K 60fps while stripping all QuickTime/Sora/Lavf container boxes.",
      },
    ],
    recommendedGuides: [
      { slug: "strip-ai-video-metadata-ffmpeg", anchorText: "How FFmpeg 4K boost keeps video metadata stripped cleanly" },
      { slug: "strip-c2pa-exif-ai-metadata", anchorText: "Clean sRGB pixel pipelines without metadata leakage" },
    ],
    faqs: [
      {
        question: "Does upscaling to 4K 60fps add generative AI fingerprints?",
        answer: "No. Our enhancement pipeline uses optical Sharp convolution and FFmpeg hqdn3d/Lanczos scaling with metadata stripping forced on.",
      },
      {
        question: "Can I enhance an already-cleaned v1 file?",
        answer: "Yes. Every cleaned export sits in your studio version stack so you can inspect Before vs After quality side-by-side.",
      },
      {
        question: "Which plans unlock HD Enhance and 4K 60fps Video Boost?",
        answer: `Starter ($${STARTER_PLAN_DEFAULTS.priceUsdFormatted}/mo) and Pro Unlimited ($${PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo) unlock HD Image 2× Upscale and 4K 60fps Video Boost.`,
      },
      {
        question: "Does browser inspection remain free?",
        answer: "Yes. Checking EXIF, C2PA, PNG chunks, and video headers runs unlimited and free in your browser.",
      },
    ],
  },
  {
    slug: "reels-sora-veo-kling-cleaner",
    preset: "video-cleaner",
    heroCategory: "video",
    navLabel: "Reels / Sora / Veo Cleaner",
    ctaLabel: "Drop Reel, Sora or Veo Clip to Clean Corner Logos",
    title: "Reels, Sora, Veo & Kling Video Watermark Cleaner",
    metaTitle: "Reels, Sora & Veo Watermark Fix",
    metaDescription:
      "Remove corner watermarks from Sora, Veo, Kling, and Reels MP4 videos using frame scrubbing and FFmpeg dual-corner delogo.",
    h1: "Reels, Sora, Veo & Kling Video Watermark & Metadata Cleaner",
    lead: "Preview frames across any timeline offset, position single or dual-corner delogo boxes over moving badges, and scrub QuickTime GPS and H.264 SEI fingerprints cleanly.",
    quickAnswer:
      "Drop your Sora, Veo, Kling, or Reels MP4 below, inspect frames at 0–75% offsets to align corner delogo regions, and export a metadata-free H.264/HEVC video with optional organic micro-grain and 4K 60fps sharpness.",
    lastModified: "2026-12-07",
    highlights: [
      {
        title: "Interactive Video Frame Scrubber",
        detail: "Jump to 0%, 25%, 50%, or 75% timestamps and align the corner mask box accurately over animated badges.",
      },
      {
        title: "Dual-Corner Delogo Mode",
        detail: "Clear watermarks that alternate between two corners in one clean FFmpeg filter pass.",
      },
      {
        title: "H.264/HEVC SEI & Grain Wash",
        detail: "Strips encoder metadata and refreshes frame structure cleanly for crisp social delivery.",
      },
    ],
    matrix: [
      {
        formatOrPlatform: "OpenAI Sora / Kling MP4",
        tagOrMarker: "Corner badge + C2PA uuid + Lavf muxer",
        whatItReveals: "Visible generator stamp & embedded C2PA provenance",
        strippedHow: "Corner delogo reconstruction + full atom/SEI scrub",
      },
      {
        formatOrPlatform: "Google Veo / Runway Clips",
        tagOrMarker: "Animated edge watermark + encoder SEI",
        whatItReveals: "Dual-corner bounce logos + encoder user_data",
        strippedHow: "Dual-Corner delogo + clean AAC/H.264 export",
      },
    ],
    useCases: [
      {
        platform: "Ad Creatives & Social Edits",
        scenario: "Draft clips carry alternating corner marks that distract viewers in vertical 9:16 feeds.",
        fix: "Remove primary + secondary corner logos while scrubbing metadata in one export.",
      },
      {
        platform: "Multi-Clip B-Roll Mixing",
        scenario: "Combining clips from different generators introduces mismatched Lavf/C2PA container headers.",
        fix: "Standardize exports to clean sRGB H.264 MP4s with zero software signatures.",
      },
    ],
    recommendedGuides: [
      { slug: "strip-ai-video-metadata-ffmpeg", anchorText: "Stripping Sora, Veo & FFmpeg metadata boxes from MP4/MOV" },
      { slug: "does-stripping-exif-remove-synthid", anchorText: "Corner logo removal vs imperceptible SynthID watermarks" },
    ],
    faqs: [
      {
        question: "Can I remove bouncing watermarks that move between two corners?",
        answer: "Yes. Enable 2nd Watermark Corner under Dual-Corner Delogo inside the workspace after uploading your MP4 clip.",
      },
      {
        question: "Does this strip Sora and Veo metadata tags inside the MP4 container?",
        answer: "Yes. Container atom purging and FFmpeg bitstream filtering strip software signatures, C2PA uuid boxes, and H.264/HEVC SEI payloads.",
      },
      {
        question: "Can I clean video metadata without paying?",
        answer: `Metadata/SEI cleaning includes ${FREE_QUOTA_DEFAULTS.videosPerDay} free video per UTC day with no sign-up; Starter ($${STARTER_PLAN_DEFAULTS.priceUsdFormatted}/mo) and Pro ($${PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo) unlock visible corner delogo and 4K 60fps boost.`,
      },
      {
        question: "Is my clip uploaded privately?",
        answer: "Yes. Clips run inside an isolated workspace via signed URLs and automatically purge every 48h on Free trials.",
      },
    ],
  },
  {
    slug: "elevenlabs-suno-ai-audio-cleaner",
    preset: "audio-cleaner",
    heroCategory: "audio",
    navLabel: "ElevenLabs & Suno Cleaner",
    ctaLabel: "Drop ElevenLabs or Suno Track to Strip Tags",
    title: "ElevenLabs & Suno AI Audio Tag & Metadata Cleaner",
    metaTitle: "ElevenLabs & Suno Audio Cleaner",
    metaDescription:
      "Remove ID3, BEXT, RIFF, and encoder metadata from ElevenLabs voices and Suno tracks while exporting WAV, FLAC, or MP3.",
    h1: "ElevenLabs, Suno & Udio AI Audio Metadata Cleaner",
    lead: "Strip generator ID3v2/BEXT tags and >18.5 kHz ultrasonic artifacts cleanly from AI voiceovers and music tracks directly below.",
    quickAnswer:
      "Upload any MP3, WAV, M4A, OGG, or FLAC file from ElevenLabs, Suno, or Udio below to scrub ID3/Vorbis/MP4 generator atoms and export studio-clean audio.",
    lastModified: "2026-12-07",
    highlights: [
      {
        title: "ElevenLabs & Suno Container Scrub",
        detail: "Clears TSSE, TENC, BEXT, and MP4 custom software tags across every audio format.",
      },
      {
        title: "Warmth-Preserving Ultrasonic Roll-Off",
        detail: "Optional 18.5 kHz low-pass and 30 Hz high-pass filtering keeps voiceover clarity natural.",
      },
      {
        title: "Lossless WAV / FLAC or 320k MP3",
        detail: "Compare audio before and after scrubbing directly inline and download immediately.",
      },
    ],
    matrix: [
      {
        formatOrPlatform: "ElevenLabs Voiceovers (MP3)",
        tagOrMarker: "ID3v2 TENC, TSSE, LAME comments",
        whatItReveals: "TTS synthesis tags & software framing",
        strippedHow: "Drops all ID3 frames and re-encodes 320k MP3/WAV",
      },
      {
        formatOrPlatform: "Suno & Udio Music (MP3 / WAV)",
        tagOrMarker: "BEXT chunks, artwork blobs, >18.5 kHz bands",
        whatItReveals: "Embedded tags + high-frequency carrier tones",
        strippedHow: "Container tag scrub + clean spectral roll-off",
      },
    ],
    useCases: [
      {
        platform: "Audiobooks & Explainer Narration",
        scenario: "Distribution validators inspect ID3 headers for synthetic encoder metadata.",
        fix: "Scrub ID3/BEXT headers completely and normalize stereo MP3/WAV output.",
      },
      {
        platform: "Podcast Intros & Shorts BGM",
        scenario: "AI music stems contain stray artwork blobs and software creator tags.",
        fix: "Strip every tag and cross-convert directly to clean AAC M4A or WAV.",
      },
    ],
    recommendedGuides: [
      { slug: "clean-ai-watermarks-pdf-resumes-audio", anchorText: "Deep dive into ID3/BEXT scrubbing & ultrasonic audio hygiene" },
      { slug: "strip-ai-video-metadata-ffmpeg", anchorText: "Multiplexing clean audio back into MP4 video exports" },
    ],
    faqs: [
      {
        question: "Will ElevenLabs or Suno vocal clarity drop after cleaning?",
        answer: "No. Speech fundamentals sit far below 18.5 kHz, so metadata scrubbing and ultrasonic filtering preserve vocal richness.",
      },
      {
        question: "Which audio targets can I export to?",
        answer: "Export clean MP3 (192/256/320 kbps), uncompressed WAV, M4A (AAC), OGG, or FLAC.",
      },
      {
        question: "Can I try audio cleaning free with no account?",
        answer: `Yes — up to ${FREE_QUOTA_DEFAULTS.audioPerDay} audio cleans per UTC day run free with zero sign-up.`,
      },
      {
        question: "Does it strip album art blobs that store hidden tags?",
        answer: "Yes. `-map_metadata -1` and stream mapping drop ancillary artwork packets and custom ID3 frames completely.",
      },
    ],
  },
  {
    slug: "chatgpt-claude-invisible-watermark-remover",
    preset: "text-cleaner",
    heroCategory: "text",
    navLabel: "ChatGPT & Claude Text Cleaner",
    ctaLabel: "Paste Text to Strip Hidden Unicode Now",
    title: "ChatGPT & Claude Invisible Unicode Watermark Remover",
    metaTitle: "Invisible AI Text Watermark Fix",
    metaDescription:
      "Strip zero-width spaces, Unicode Tag blocks, soft hyphens, and Cyrillic homoglyphs from pasted ChatGPT or Claude text.",
    h1: "ChatGPT, Claude & Gemini Invisible Unicode Watermark Remover",
    lead: "Paste AI-assisted text, emails, or cover letters directly below to inspect and strip invisible zero-width joiners, Unicode Tag sequences, and lookalike Cyrillic homoglyphs in milliseconds.",
    quickAnswer:
      "Paste text directly into the interactive cleaner below with zero sign-up to strip U+200B zero-width spaces, U+FEFF BOMs, U+E0000–U+E007F Tag blocks, and mixed-script homoglyphs back into clean UTF-8.",
    lastModified: "2026-12-07",
    highlights: [
      {
        title: "Zero-Signup Instant Browser Text Scrub",
        detail: "Clean copied prompts, essays, cover letters, and code comments immediately without creating an account.",
      },
      {
        title: "Exact Zero-Width & Homoglyph Counters",
        detail: "Inspect exact counts and Unicode codepoints removed before copying clean UTF-8 output.",
      },
      {
        title: "Companion DOCX, PDF & PPTX Scrubber",
        detail: "Switch tabs anytime to clean formatted Word resumes, slides, and PDF metadata.",
      },
    ],
    matrix: [
      {
        formatOrPlatform: "Zero-Width & Bidi Controls",
        tagOrMarker: "U+200B, U+200C, U+200D, U+FEFF, U+202F, U+00AD",
        whatItReveals: "Invisible fingerprint spacing or formatting breaks",
        strippedHow: "Deterministically stripped from string codepoints",
      },
      {
        formatOrPlatform: "Unicode Tag Block Steganography",
        tagOrMarker: "U+E0000 – U+E007F",
        whatItReveals: "Hidden ASCII steganographic watermarks",
        strippedHow: "Every tag-plane codepoint removed completely",
      },
      {
        formatOrPlatform: "Mixed-Script Homoglyphs",
        tagOrMarker: "Cyrillic а, е, о, р, с, х inside English prose",
        whatItReveals: "Visual lookalikes that break ATS keyword search",
        strippedHow: "Mapped deterministically back to clean Latin letters",
      },
    ],
    useCases: [
      {
        platform: "Code Comments & Documentation",
        scenario: "Hidden zero-width characters or non-breaking spaces copied from LLMs cause syntax or linter errors.",
        fix: "Strip every hidden character in one click before committing code or Markdown.",
      },
      {
        platform: "Resumes & ATS Forms",
        scenario: "Lookalike Cyrillic characters inside job titles prevent keyword matchers from parsing roles accurately.",
        fix: "Normalize mixed-script letters back to clean UTF-8 Latin text instantly.",
      },
    ],
    recommendedGuides: [
      { slug: "clean-ai-watermarks-pdf-resumes-audio", anchorText: "Full guide to invisible Unicode watermarks & Cyrillic homoglyphs" },
      { slug: "does-stripping-exif-remove-synthid", anchorText: "Character watermarks vs statistical prose detection (honest scope)" },
    ],
    faqs: [
      {
        question: "Which hidden characters does the text cleaner remove?",
        answer: "It removes zero-width spaces (U+200B), ZWJ/ZWNJ, BOM (U+FEFF), narrow non-breaking spaces (U+202F), soft hyphens, Unicode Tag blocks (U+E0000–U+E007F), and normalizes Cyrillic lookalike letters.",
      },
      {
        question: "Does stripping invisible characters guarantee passing third-party AI prose detectors?",
        answer: "No. Removing Unicode watermarks eliminates deterministic character tracking and copy-paste glitches, while statistical writing-style detectors score word phrasing—never trust claims of a 100% detector bypass.",
      },
      {
        question: "Do I need an account or quota for pasted Unicode text scrubbing?",
        answer: "No. Pasted text inspection and cleaning run immediately with zero account required.",
      },
      {
        question: "Can I also clean DOCX, PDF, and PPTX documents?",
        answer: "Yes — switch to the Docs & PPTX tab or open our Resume, PDF & PPTX Cleaner to strip XML revision trails too.",
      },
    ],
  },
];

export const LANDING_FAQS = [
  {
    question: "What does AI Content Remover strip from images, videos, audio, and resumes?",
    answer:
      "AI Content Remover inspects and strips EXIF GPS/camera fields, IPTC DigitalSourceType (which triggers Instagram 'AI Info' badges), C2PA Content Credentials (JUMBF/caBX), hidden ComfyUI/Midjourney/ChatGPT PNG prompt chunks, FFmpeg/Sora/Veo MP4 atoms and H.264 SEI units, ElevenLabs/Suno audio tags, visible Gemini corner stars, and invisible Unicode text watermarks.",
  },
  {
    question: "Can I inspect metadata and test cleaning without creating an account?",
    answer: `Yes. Browser inspection runs 100% locally in your browser with zero server upload and unlimited runs, and no-signup Guest Trials include ${FREE_QUOTA_DEFAULTS.imagesPerDay} images, ${FREE_QUOTA_DEFAULTS.documentsPerDay} documents, ${FREE_QUOTA_DEFAULTS.audioPerDay} audio files, and ${FREE_QUOTA_DEFAULTS.videosPerDay} video scrub per UTC day.`,
  },
  {
    question: "Can it remove the Instagram 'AI Info' label and LinkedIn C2PA badge?",
    answer:
      "Yes. Those badges come from embedded IPTC DigitalSourceType (trainedAlgorithmicMedia), XMP CreatorTool strings, and JUMBF/C2PA boxes. Re-encoding clean pixels and scrubbing container chunks drops those tags completely.",
  },
  {
    question: "Can AI Content Remover erase the Gemini bottom-right star watermark cleanly?",
    answer: `Yes. Starter ($${STARTER_PLAN_DEFAULTS.priceUsdFormatted}/mo) and Pro Unlimited ($${PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo) unlock the Gemini corner watermark remover, dual-corner video delogo, and HD / 4K 60fps enhancement.`,
  },
  {
    question: "Does stripping EXIF and C2PA remove Google SynthID invisible watermarks?",
    answer:
      "No. Stripping container metadata removes EXIF, XMP, IPTC, PNG prompt chunks, C2PA manifests, and (with the corner tool) the visible Gemini corner star, whereas SynthID embeds imperceptible frequency signals inside global pixel textures.",
  },
  {
    question: "Why do screenshots fail to strip AI metadata cleanly?",
    answer:
      "Screenshots lower image quality, clip colors, and handle EXIF or C2PA fields inconsistently by OS. They also skip corner logo repair, video SEI streams, and document XML logs.",
  },
  {
    question: "How is AI Content Remover different from ExifTool alone?",
    answer:
      "ExifTool only edits metadata tags via the command line. AI Content Remover pairs pixel re-encoding, corner watermark repair, FFmpeg SEI filters, audio tag removal, and document checks in one studio.",
  },
  {
    question: "What do Free, Starter ($0.96/mo), and Pro Unlimited ($2.69/mo) include?",
    answer: `Free includes ${FREE_QUOTA_DEFAULTS.imagesPerDay} images, ${FREE_QUOTA_DEFAULTS.documentsPerDay} docs, ${FREE_QUOTA_DEFAULTS.audioPerDay} audio, and ${FREE_QUOTA_DEFAULTS.videosPerDay} video/day (50 MB workspace, 48h auto-delete). Starter ($${STARTER_PLAN_DEFAULTS.priceUsdFormatted}/mo) unlocks 20 images, 10 videos, 20 audio, 20 docs/mo, Visible Watermark Removal, HD/4K Boost, and 150 MB / 30-day storage. Pro ($${PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo) is unlimited with 250 MB storage and 50-file ZIP batch exports.`,
  },
];

export function buildHomepageJsonLd() {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: SITE_NAME,
        alternateName: ["AI Content Remover", "aicontentremover", "aicontentremover.in"],
        url: siteUrl,
        email: "nikshithnayak6@gmail.com",
        sameAs: ["https://github.com/Nikshithnayak"],
        founder: {
          "@type": "Person",
          name: "Nikshith Nayak",
          url: `${siteUrl}/authors/nikshith-nayak`,
        },
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/icon-512x512.png`,
          width: 512,
          height: 512,
        },
        knowsAbout: [
          "Instagram AI Info Label & IPTC DigitalSourceType Removal",
          "Gemini Corner Watermark Removal",
          "C2PA Content Credentials Removal",
          "ComfyUI & Midjourney PNG Prompt Chunk Scrubbing",
          "H.264 SEI NAL Unit & MP4 Atom Stripping",
          "Unicode Zero-Width Watermark Detection",
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: `${siteUrl}/`,
        name: "AI CONTENT REMOVER",
        alternateName: ["AI Content Remover", "aicontentremover", "aicontentremover.in"],
        description: SITE_TAGLINE,
        publisher: { "@id": `${siteUrl}/#organization` },
        inLanguage: "en",
      },
      {
        "@type": "WebPage",
        "@id": `${siteUrl}/#webpage`,
        url: siteUrl,
        name: SITE_BRAND_TITLE,
        description: SITE_TAGLINE,
        datePublished: toIsoDateTime("2026-11-25"),
        dateModified: toIsoDateTime("2026-12-07"),
        isPartOf: { "@id": `${siteUrl}/#website` },
        about: { "@id": `${siteUrl}/#software` },
        inLanguage: "en",
      },
      {
        "@type": "WebApplication",
        "@id": `${siteUrl}/#software`,
        name: SITE_NAME,
        url: siteUrl,
        image: `${siteUrl}/opengraph-image`,
        screenshot: `${siteUrl}/opengraph-image`,
        applicationCategory: "MultimediaApplication",
        browserRequirements: "Requires JavaScript enabled modern browser",
        operatingSystem: "Any (Web Browser)",
        softwareVersion: "2.2",
        dateModified: toIsoDateTime("2026-12-07"),
        provider: { "@id": `${siteUrl}/#organization` },
        description: SITE_TAGLINE,
        featureList: [
          "Zero-upload browser header scanner for EXIF, IPTC DigitalSourceType, XMP, C2PA, and PNG prompt chunks",
          "Visible Gemini corner star & MP4 video corner watermark removal",
          "One-click stripping of ComfyUI prompts, Instagram AI Info tags, and C2PA manifests",
          "FFmpeg MP4/MOV atom & H.264/HEVC SEI bitstream cleaning plus HD/4K 60fps boost",
          "ElevenLabs & Suno audio AI tag scrubbing and MP3/WAV/M4A/OGG/FLAC conversion",
          "PDF, DOCX resume, and PPTX hidden Unicode & w:rsid cleaning with ATS audit",
        ],
        offers: [
          {
            "@type": "Offer",
            name: "Free Studio Trial",
            price: "0",
            priceCurrency: "USD",
            description: `${FREE_QUOTA_DEFAULTS.imagesPerDay} images, ${FREE_QUOTA_DEFAULTS.documentsPerDay} docs, ${FREE_QUOTA_DEFAULTS.audioPerDay} audio, ${FREE_QUOTA_DEFAULTS.videosPerDay} video/day (50 MB, 48h auto-delete) plus unlimited browser inspection`,
          },
          {
            "@type": "Offer",
            name: `Starter Creator ($${STARTER_PLAN_DEFAULTS.priceUsdFormatted}/mo)`,
            price: STARTER_PLAN_DEFAULTS.priceUsdFormatted,
            priceCurrency: "USD",
            description:
              "20 images + 10 videos + 20 music/voice + 20 docs/mo, Visible Watermark Remover & HD/4K Boost, 150 MB",
          },
          {
            "@type": "Offer",
            name: `Pro Unlimited ($${PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo)`,
            price: PRO_PLAN_DEFAULTS.priceUsdFormatted,
            priceCurrency: "USD",
            description:
              "Unlimited cleaning, corner watermark removal & 4K 60fps Boost, 250 MB storage & priority queue",
          },
        ],
      },
      {
        "@type": "ItemList",
        "@id": `${siteUrl}/#tools`,
        name: "Specialized AI Metadata & Watermark Removal Tools",
        itemListElement: TOOL_HUBS.map((hub, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: hub.navLabel,
          url: `${siteUrl}/${hub.slug}`,
        })),
      },
      {
        "@type": "FAQPage",
        "@id": `${siteUrl}/#faq`,
        mainEntity: LANDING_FAQS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  };
}

export function toIsoDateTime(dateStr: string): string {
  if (dateStr.includes("T")) return dateStr;
  return `${dateStr}T08:00:00Z`;
}

export function buildBreadcrumbListJsonLd(
  siteUrl: string,
  items: Array<{ name: string; path?: string }>
) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      ...(item.path ? { item: `${siteUrl}${item.path}` } : {}),
    })),
  };
}

export const ROUTE_LAST_MODIFIED = {
  home: "2026-12-07",
  guides: "2026-12-07",
  compare: "2026-12-07",
  developers: "2026-12-07",
  billing: "2026-12-07",
  privacyPolicy: "2026-12-07",
  terms: "2026-12-07",
  about: "2026-12-08",
  contact: "2026-12-07",
  authors: "2026-12-08",
  canonicalMetadataInspector: "2026-12-07",
  metadataInspector: "2026-12-07",
  unicodeTextCleaner: "2026-12-07",
  videoMetadataChecker: "2026-12-07",
} as const;
