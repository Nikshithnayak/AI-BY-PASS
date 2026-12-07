export const SITE_NAME = "AI CONTENT REMOVER";
export const SITE_BRAND_TITLE = "AI CONTENT REMOVER";
export const SITE_TAGLINE =
  "Remove AI metadata, C2PA manifests, Gemini corner watermarks, voice tags, and hidden Unicode tells from photos, MP4 reels, audio, and resumes cleanly.";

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

export const SEO_KEYWORDS = [
  "ai content remover",
  "remove ai content",
  "remove ai detection",
  "gemini watermark remover",
  "remove ai watermark from video",
  "remove ai metadata from image",
  "remove ai detection from video",
  "remove ai watermark from audio",
  "elevenlabs suno metadata remover",
  "remove ai detection from pdf",
  "chatgpt claude unicode watermark remover",
  "docx pptx ai watermark remover",
  "strip exif and c2pa metadata",
  "hd image and 4k video enhancer",
  "image to mp4 converter online",
  "video to jpg png converter",
  "aicontentremover",
];

export interface ToolHubConfig {
  slug: string;
  navLabel: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  lead: string;
  quickAnswer: string;
  highlights: Array<{ title: string; detail: string }>;
  steps: string[];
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
}

export const TECHNICAL_GUIDES: TechnicalGuideConfig[] = [
  {
    slug: "strip-c2pa-exif-ai-metadata",
    title: "How C2PA, PNG Prompts & H.264 SEI AI Metadata Work",
    metaTitle: "C2PA, PNG Prompts & H.264 SEI Guide",
    metaDescription:
      "Technical breakdown of PNG tEXt/iTXt chunks, C2PA JUMBF provenance manifests, EXIF/GPS tags, and H.264 SEI NAL units—plus clean sRGB and FFmpeg scrubbing.",
    publishedAt: "2026-11-28",
    updatedAt: "2026-12-02",
    readingMinutes: 6,
    summary:
      "Inspect exact container boxes where ComfyUI, OpenAI, Sora, and cameras write provenance, and understand what clean re-encoding strips vs preserves.",
  },
  {
    slug: "clean-ai-watermarks-pdf-resumes-audio",
    title: "Hidden Unicode Watermarks, Office Revision IDs & Audio AI Tags",
    metaTitle: "Unicode Watermarks & Audio AI Guide",
    metaDescription:
      "How hidden Unicode watermarks (U+200B, TAGs), mixed homoglyphs, DOCX w:rsid trails, and ElevenLabs/Suno audio tags work and how to scrub them cleanly.",
    publishedAt: "2026-11-29",
    updatedAt: "2026-12-02",
    readingMinutes: 6,
    summary:
      "Technical walkthrough of document Unicode forensics, resume ATS safety checks, and FFmpeg spectral/metadata sanitization for MP3, WAV, and M4A audio.",
  },
];

export const TOOL_HUBS: ToolHubConfig[] = [
  {
    slug: "ai-image-remover",
    navLabel: "Image AI Remover",
    title: "Remove AI Signals from Images",
    metaTitle: "Image AI, C2PA & EXIF Remover",
    metaDescription:
      "Strip EXIF, GPS, ComfyUI workflows, and C2PA manifests from PNG, JPG & WebP photos in one click, remove corner marks, and boost with HD Image Enhance.",
    h1: "One-Click AI Image Content & Metadata Remover",
    lead: "Audits and strips AI generator prompts, ComfyUI/Midjourney chunks, EXIF camera fingerprints, GPS location, and C2PA manifests while leaving your original file untouched.",
    quickAnswer:
      "Removing AI metadata from an image works by decoding only raw pixel channels into a fresh sRGB buffer and dropping every ancestor PNG tEXt/iTXt, XMP, EXIF, GPS, and JUMBF/C2PA container chunk before writing a clean JPG, PNG, WebP, or MP4 file.",
    lastModified: "2026-12-01",
    highlights: [
      {
        title: "Full AI, C2PA & EXIF Scrubbing",
        detail: "Clears PNG tEXt/iTXt workflow prompts, XMP creator/generator fields, IPTC tags, GPS coordinates, and C2PA Content Credentials.",
      },
      {
        title: "Before/After AI Risk Score & HD Boost",
        detail: "Shows a live 0–100 AI Risk Score drop after cleaning and lets you run HD Image Enhancer to restore crisp edges and contrast.",
      },
      {
        title: "Instant IMG to MP4 Conversion",
        detail: "Turn any uploaded PNG, JPG, or WebP into a clean H.264 MP4 video clip in one click inside the same studio.",
      },
    ],
    steps: [
      "Upload any PNG, JPEG, WebP, or AVIF image to inspect every embedded tag and calculate its initial AI Risk Score.",
      "Click the single Remove AI Content button to strip all AI generator chunks, C2PA manifests, EXIF, and GPS metadata.",
      "Optionally click HD Image Enhance to sharpen detail or convert directly to clean JPG, PNG, WebP, or MP4.",
    ],
    faqs: [
      {
        question: "What metadata does the Image AI Remover strip?",
        answer: "It removes EXIF camera/device tags, GPS coordinates, XMP, IPTC creator metadata, PNG AI workflow prompts (ComfyUI, Automatic1111, OpenAI), and C2PA manifests.",
      },
      {
        question: "Why use HD Image Enhance after cleaning?",
        answer: "Re-encoding or JPEG compression can slightly soften fine textures. Clicking HD Image Enhance runs controlled sharpening and tonal micro-contrast on clean pixels without adding AI metadata back.",
      },
    ],
  },
  {
    slug: "ai-video-cleaner",
    navLabel: "Video AI Cleaner",
    title: "Video AI Remover & MP4 Clean",
    metaTitle: "Video AI, SEI & MP4 Cleaner",
    metaDescription:
      "Strip H.264/HEVC SEI user data, GPS atoms, and AI encoder signatures from MP4, MOV & WebM videos in one click, erase corner logos, or boost to 4K 60fps.",
    h1: "Remove AI Detection Signals from Videos Online",
    lead: "Cleans container metadata, QuickTime GPS atoms, encoder signatures, and H.264/HEVC SEI user-data NAL units, with optional HD and 4K 60fps quality restoration.",
    quickAnswer:
      "Clean video AI detection signals by running FFmpeg bitstream filtering (filter_units to strip H.264/HEVC SEI payloads), purging QuickTime/MP4 container atoms, dropping hidden data/subtitle tracks (-dn -sn), and re-encoding clean frames and AAC audio.",
    lastModified: "2026-12-01",
    highlights: [
      {
        title: "H.264/HEVC SEI & Atom Stripping",
        detail: "Eliminates hidden FFmpeg, Runway, Sora, Kling, and mobile device metadata strings inside ISO BMFF boxes and bitstream NAL units.",
      },
      {
        title: "HD Boost & 4K 60fps Video Enhancer",
        detail: "Restore sharpness and frame fluidity after cleaning using hqdn3d denoise, unsharp masking, and 4K 60fps Lanczos scaling.",
      },
      {
        title: "Range Streaming & Frame-to-JPG Export",
        detail: "Compare Before/After playback inline via HTTP range streaming or extract metadata-free JPG, PNG, and WebP frames in one click.",
      },
    ],
    steps: [
      "Upload MP4, MOV, or WebM footage (up to 50 MB on Free or 250 MB on Pro) to inspect video container atoms and AI Risk Score.",
      "Click Remove AI Content to strip container atoms, H.264 SEI messages, chapters, and audio/video generator tags.",
      "Run HD Video Boost or 4K 60fps Boost if needed, download the clean MP4, or extract a clean JPG/PNG frame.",
    ],
    faqs: [
      {
        question: "How long are uploaded videos stored?",
        answer: "Free workspace archives are deleted automatically after 48 hours. Starter ($0.96/mo) includes 150 MB & Pro Unlimited ($2.69/mo) includes 250 MB storage, 250 MB video uploads, and 1-month retention.",
      },
      {
        question: "Can I extract a thumbnail or image from my video?",
        answer: "Yes. Click JPG, PNG, or WebP in Convert Media to extract a clean, metadata-free image frame directly from your uploaded clip.",
      },
    ],
  },
  {
    slug: "ai-audio-cleaner",
    navLabel: "Audio AI Cleaner",
    title: "Audio AI & Voice Watermark Remover",
    metaTitle: "Audio AI & Voice Tag Remover",
    metaDescription:
      "Strip ElevenLabs, Suno, Udio, and Lavf generator metadata plus ultrasonic carrier bands from MP3, WAV, M4A, OGG, and FLAC audio cleanly in one click.",
    h1: "Audio AI & Voice Clone Metadata Cleaner",
    lead: "Detects and strips ElevenLabs, Suno, Udio, Murf, PlayHT, and encoder tags alongside ultrasonic watermark bands while exporting clean MP3, WAV, or M4A tracks.",
    quickAnswer:
      "Cleaning AI-generated audio requires stripping ID3/Vorbis/MP4 container metadata atoms (which frequently store generator names like ElevenLabs, Suno, or Lavf) and applying controlled spectral roll-off (18.5 kHz lowpass and micro-pitch stabilization) to remove high-frequency carrier tags.",
    lastModified: "2026-12-01",
    highlights: [
      {
        title: "Detects ElevenLabs, Suno & Voice Tools",
        detail: "Inspects ID3v2 frames, iTunes MP4 atoms, and Vorbis comments for generator names, prompts, and DAW software signatures.",
      },
      {
        title: "Ultrasonic & Metadata Scrub Pipeline",
        detail: "Strips all metadata and chapters (-map_metadata -1) and applies clean speech/music filtering (highpass 30 Hz, lowpass 18.5 kHz).",
      },
      {
        title: "Multi-Format Export (MP3 / WAV / M4A)",
        detail: "Play before/after audio inline with HTML5 controls and export studio-clean MP3, uncompressed WAV, M4A AAC, OGG, or FLAC.",
      },
    ],
    steps: [
      "Upload any MP3, WAV, M4A, OGG, or FLAC audio file to inspect embedded ID3/Vorbis/MP4 tags and see your AI Risk Score.",
      "Click Remove AI Content for 1-click scrubbing of generator signatures, comments, and ultrasonic carrier bands.",
      "Audition the cleaned track inline and download in clean MP3, WAV, M4A, OGG, or FLAC format.",
    ],
    faqs: [
      {
        question: "Which audio formats can I inspect and clean?",
        answer: "MP3, WAV, M4A (AAC), OGG Vorbis, and lossless FLAC files are all supported with real magic-byte verification and inline preview.",
      },
      {
        question: "Does audio cleaning preserve audible speech and music clarity?",
        answer: "Yes. Filtering focuses below 30 Hz rumble and above 18.5 kHz ultrasonic bands while maintaining crisp voice presence and natural tempo.",
      },
    ],
  },
  {
    slug: "resume-pdf-ai-remover",
    navLabel: "Resume, PDF & PPTX",
    title: "Resume, PDF & PPTX Cleaner",
    metaTitle: "Resume, PDF & PPTX AI Cleaner",
    metaDescription:
      "Clean PDF XMP metadata, Word w:rsid revision IDs, PPTX slide notes, hidden zero-width Unicode watermarks, and homoglyphs for clean ATS resume checks.",
    h1: "Remove AI Watermarks from Resumes, PDF, DOCX & PPTX",
    lead: "Prepares resumes, essays, and slide decks for ATS parsers and clean sharing by stripping zero-width Unicode watermarks, homoglyphs, Office revision trails, and generator metadata.",
    quickAnswer:
      "LLM-generated resumes and PDFs often carry hidden Unicode watermarks (U+200B zero-width spaces, U+FEFF, U+E0000 Unicode tags), Cyrillic homoglyphs, and DOCX/PDF creator tags. Stripping those invisible codepoints and normalizing OOXML revision trails restores clean ATS readability.",
    lastModified: "2026-12-01",
    highlights: [
      {
        title: "Unicode & Homoglyph Forensics",
        detail: "Detects and scrubs zero-width spaces, soft hyphens, Unicode Tag blocks, non-breaking spaces, and mixed-script Cyrillic lookalikes.",
      },
      {
        title: "Office Revision & Creator Scrubbing",
        detail: "Removes DOCX w:rsid edit histories, author comments, PPTX PieceInfo/speaker notes, and PDF XMP/Info creator metadata.",
      },
      {
        title: "ATS Readiness & Cliché Polish",
        detail: "Reports real ATS parseability, quantified metrics, and optional phrasing cleanup inside DOCX/PPTX XML runs without breaking layout.",
      },
    ],
    steps: [
      "Upload your PDF resume, Word DOCX document, or PowerPoint PPTX deck to audit Unicode watermarks, ATS health, and AI Risk Score.",
      "Click Remove AI Content for immediate cleaning across invisible characters, document properties, and XML revision trails.",
      "Download your verified clean document ready for job portals, university submissions, or client handoffs.",
    ],
    faqs: [
      {
        question: "Does cleaning break resume formatting or ATS readability?",
        answer: "No. PDF cleaning preserves selectable text and page layout, while DOCX and PPTX scrubbing cleans OOXML metadata and character runs without shifting margins.",
      },
      {
        question: "Which document formats are supported?",
        answer: "PDF (.pdf), Microsoft Word (.docx), and Microsoft PowerPoint (.pptx) are supported with built-in AI and ATS scoring.",
      },
    ],
  },
  {
    slug: "video-image-enhancer",
    navLabel: "HD & 4K Enhancer",
    title: "HD Image & 4K 60fps Video Enhancer",
    metaTitle: "HD Image & 4K 60fps Enhancer",
    metaDescription:
      "Restore sharpness, tonal contrast, and smooth 4K 60fps detail on images and videos immediately after stripping AI metadata—without re-adding watermarks.",
    h1: "HD Image & 4K 60fps Video Enhancer",
    lead: "Counteracts softness from stripped exports or compressed AI renders using Sharp optical sharpening and FFmpeg hqdn3d + unsharp + 4K/60fps pipelines—keeping AI Risk Score at 0.",
    quickAnswer:
      "Enhance cleaned photos and videos without re-introducing AI generator tags by running deterministic optical filters (Sharp unsharp convolution and sRGB tonal normalization for images; FFmpeg hqdn3d temporal denoise, unsharp masking, and 60fps Lanczos upscaling for MP4s) with metadata stripping locked on.",
    lastModified: "2026-12-01",
    highlights: [
      {
        title: "Zero-Watermark Enhancement",
        detail: "Every enhanced export keeps `-map_metadata -1` and SEI stripping active so sharpening never adds C2PA or software tags back.",
      },
      {
        title: "HD Image Clarity Boost",
        detail: "Applies selective luminance sharpening, contrast balancing, and crisp high-DPI lossless or high-bitrate sRGB encoding.",
      },
      {
        title: "HD & 4K 60fps Video Boost",
        detail: "Choose crisp HD temporal denoise/sharpen or full 3840px wide 60fps Lanczos upscaling directly inside the Workbench.",
      },
    ],
    steps: [
      "Upload your photo or video and run Remove AI Content first (or enhance directly on your clean file).",
      "Click HD Image Enhance on photos, or pick HD Video Boost / 4K 60fps Boost on videos inside the Studio Panel.",
      "Inspect Before/After sharpness inline and download your enhanced, clean file.",
    ],
    faqs: [
      {
        question: "Will upscaling to 4K 60fps add AI generator fingerprints back?",
        answer: "No. Unlike cloud generative upscalers that embed new workflow metadata, our FFmpeg and Sharp pipelines strip metadata while enhancing contrast and edge sharpness.",
      },
      {
        question: "Does the enhancer work on already cleaned versions?",
        answer: "Yes. You can enhance the clean v1 export directly so your final download stays clean at AI Risk Score 0/100.",
      },
    ],
  },
  {
    slug: "media-converter",
    navLabel: "IMG / MP4 Converter",
    title: "Convert Media to JPG, PNG & MP4",
    metaTitle: "Convert IMG, MP4 & Audio Cleanly",
    metaDescription:
      "Convert images, videos, and audio between JPG, PNG, WebP, H.264 MP4, MP3, WAV, and M4A online in one click with all EXIF and C2PA metadata stripped cleanly.",
    h1: "Convert Uploaded Media to Clean IMG, MP4 & Audio",
    lead: "Turn photos into playable H.264 MP4 clips, pull crisp JPG/PNG frames from videos, or convert MP3/WAV/M4A audio while automatically stripping hidden metadata.",
    quickAnswer:
      "Clean media conversion decodes the visual or audio stream into raw frames/samples and encodes a fresh JPG, PNG, WebP, H.264 MP4, MP3, WAV, or M4A target while dropping EXIF, GPS, C2PA, and generator tags during export.",
    lastModified: "2026-12-01",
    highlights: [
      {
        title: "Image to MP4 & Video to IMG",
        detail: "Cross-convert still photos into clean H.264 MP4 clips or extract metadata-free JPG, PNG, and WebP frames from videos.",
      },
      {
        title: "Audio & Visual Format Matrix",
        detail: "Export JPG, PNG, WebP, MP4, MP3, WAV, or M4A directly from the right-hand Convert Media studio panel.",
      },
      {
        title: "Privacy Scrubbed During Conversion",
        detail: "Every converted export runs with sRGB color normalization and metadata stripping so no hidden tags leak into converted files.",
      },
    ],
    steps: [
      "Upload an image (PNG/JPG/WebP), video (MP4/MOV/WebM), or audio track (MP3/WAV/M4A/OGG/FLAC).",
      "Choose your target format (JPG, PNG, WebP, MP4, MP3, WAV, M4A) inside the Convert Media panel.",
      "Preview your converted asset in the viewport and download immediately.",
    ],
    faqs: [
      {
        question: "Are converted files kept private?",
        answer: "Yes. Workspaces are isolated per account, Free archives purge automatically every 48 hours, and you can delete files anytime.",
      },
      {
        question: "What storage limits apply to conversions?",
        answer: "Free accounts include 50 MB workspace storage (48h auto-delete); Starter ($0.96/mo) includes 150 MB & Pro Unlimited ($2.69/mo) unlocks 250 MB storage, 30-day retention & priority queue.",
      },
    ],
  },
  {
    slug: "gemini-watermark-remover",
    navLabel: "Gemini Watermark Remover",
    title: "Gemini Corner Star & Watermark Remover",
    metaTitle: "Gemini Corner Watermark Remover",
    metaDescription:
      "Erase visible Google Gemini corner stars and AI watermarks cleanly without blur boxes using Onion-Peel texture synthesis and C2PA metadata stripping.",
    h1: "Gemini Watermark Remover & Clean Texture Fill",
    lead: "Targets the Google Gemini bottom-right corner star and visible corner marks using multi-ring Onion-Peel extrapolation plus optional Neural AI Inpainting.",
    quickAnswer:
      "To remove a Google Gemini corner star without creating an obvious blurry smear, select the Gemini BR preset (or drag the interactive erase box over the watermark). Our Onion-Peel directional blend reconstructs the ambient gradient and strips embedded IPTC/EXIF/C2PA markers automatically.",
    lastModified: "2026-12-01",
    highlights: [
      {
        title: "Precision Gemini BR Preset",
        detail: "Pre-calibrated corner coordinates isolate the Gemini sparkle region while leaving foreground subjects untouched.",
      },
      {
        title: "Onion-Peel + Neural AI Options",
        detail: "Runs deterministic multi-ring harmonic texture synthesis locally with optional cloud FAL Bria eraser mode.",
      },
      {
        title: "Metadata Scrubbing Built In",
        detail: "Strips XMP, C2PA manifests, and generator tags in the exact same export pass.",
      },
    ],
    steps: [
      "Upload any Gemini-exported PNG, JPG, or WebP directly in the Workbench (Guest Trial works without signup).",
      "Choose the Gemini ★ preset or drag the dashed Erase Area box precisely over the corner mark.",
      "Inspect the live Before/After split slider and download the clean WebP/PNG/JPG plus Proof Certificate JSON.",
    ],
    faqs: [
      {
        question: "Does this remove the visible Gemini sparkle in the bottom-right corner?",
        answer: "Yes. Choose the Gemini ★ preset or drag the custom box to erase the corner logo cleanly and rebuild surrounding background gradients.",
      },
      {
        question: "Is my original image overwritten?",
        answer: "Never. Your original stays safe in private storage while every cleaned watermark pass creates a versioned export (v1, v2) you can compare side-by-side.",
      },
    ],
  },
  {
    slug: "reels-sora-veo-kling-cleaner",
    navLabel: "Reels / Sora / Veo Cleaner",
    title: "Reels, Sora, Veo & Kling Video Cleaner",
    metaTitle: "Reels, Sora & Veo Video Cleaner",
    metaDescription:
      "Scrub corner logos on MP4/MOV reels using interactive frame scrubbing + Dual-Corner FFmpeg delogo, strip H.264 SEI payloads, and boost up to 4K 60fps.",
    h1: "Reels, Sora, Veo & Kling Video Watermark Cleaner",
    lead: "Built for short-form creators cleaning corner branding logos, QuickTime metadata atoms, and H.264/HEVC encoder SEI fingerprints before publishing Reels or Shorts.",
    quickAnswer:
      "Use the interactive Video Frame Scrubber in AI CONTENT REMOVER to inspect any timestamp of your MP4/MOV clip, drag the primary Erase Area box (plus an optional 2nd corner delogo region), strip container/SEI metadata tags, and export crisp H.264/HEVC or 4K 60fps.",
    lastModified: "2026-12-01",
    highlights: [
      {
        title: "Interactive Frame Scrubber",
        detail: "Preview still frames at 0%, 25%, 50%, or 75% and drag the Erase Area box directly onto your corner logo.",
      },
      {
        title: "Dual-Corner Delogo Filter",
        detail: "Remove watermarks that bounce or appear in two corners in a single clean FFmpeg re-encode.",
      },
      {
        title: "4K 60fps Clarity Upgrade",
        detail: "Combine corner cleanup with temporal denoising and Lanczos upscaling for sharp social exports.",
      },
    ],
    steps: [
      "Drop your MP4, MOV, or WebM clip into the Reels & Video tab.",
      "Click Preview Video Frame & Drag Box to align the corner mask (or add a 2nd corner delogo region).",
      "Export a clean MP4 free of software tags, GPS atoms, and corner overlays.",
    ],
    faqs: [
      {
        question: "Can I clean two watermark corners in one video pass?",
        answer: "Yes. Select a primary corner preset or custom dragged box and pick a 2nd Watermark Corner under Dual-Corner Delogo.",
      },
      {
        question: "Does cleaning strip H.264/HEVC SEI generator metadata?",
        answer: "Yes. AI Deep Clean and SEI scrubbers strip container software strings, chapters, GPS atoms, and H.264/HEVC SEI user data.",
      },
    ],
  },
  {
    slug: "elevenlabs-suno-ai-audio-cleaner",
    navLabel: "ElevenLabs & Suno Cleaner",
    title: "ElevenLabs & Suno AI Audio Cleaner",
    metaTitle: "ElevenLabs & Suno Audio Cleaner",
    metaDescription:
      "Scrub ID3, BEXT, RIFF, and encoder tags from ElevenLabs voiceovers and Suno/Udio music exports while encoding crisp 320 kbps MP3, WAV, M4A, OGG, or FLAC.",
    h1: "ElevenLabs & Suno AI Audio Metadata & Tag Cleaner",
    lead: "Cleans AI voiceover and music stems by stripping generator tags across ID3, Vorbis, RIFF/BEXT, and MP4 atoms and resetting container sample framing.",
    quickAnswer:
      "Upload MP3, WAV, M4A, OGG, or FLAC tracks from ElevenLabs, Suno, or Udio to strip hidden encoder and software tags cleanly and re-encode at up to 320 kbps or lossless WAV/FLAC.",
    lastModified: "2026-12-01",
    highlights: [
      {
        title: "Multi-Container Tag Scrubbing",
        detail: "Removes TENC, TSSE, BEXT originators, artwork blobs, and custom iTunes/MP4 generator atoms.",
      },
      {
        title: "Ultrasonic Roll-Off Option",
        detail: "Optional high-frequency >18.5 kHz low-pass filtering removes ultrasonic carrier artifacts while keeping vocals warm.",
      },
      {
        title: "Studio Lossless & 320k Exports",
        detail: "Save clean PCM WAV, FLAC, M4A AAC, OGG Opus, or 320 kbps MP3 files.",
      },
    ],
    steps: [
      "Upload any MP3, WAV, M4A, OGG, or FLAC export under Music & Voice.",
      "Inspect the exact metadata fields and bitrate in the Inspector.",
      "Run One-Click Remove AI Content or choose custom format/bitrate under Export.",
    ],
    faqs: [
      {
        question: "Does audio cleaning degrade vocal quality?",
        answer: "No. Standard vocal speech sits well below 16 kHz, so stripping metadata tags and rolling off ultrasonic carriers keeps clarity intact.",
      },
      {
        question: "What formats are supported?",
        answer: "You can upload and cross-convert between MP3, WAV, M4A, OGG, and FLAC.",
      },
    ],
  },
  {
    slug: "chatgpt-claude-invisible-watermark-remover",
    navLabel: "ChatGPT & Claude Text Cleaner",
    title: "ChatGPT & Claude Invisible Text Watermark Remover",
    metaTitle: "Invisible AI Text Watermark Tool",
    metaDescription:
      "Instant browser cleaner to strip zero-width spaces (U+200B), Unicode Tag characters (U+E0000), soft hyphens, and Cyrillic homoglyphs from pasted text or files.",
    h1: "ChatGPT, Claude & Gemini Invisible Text Watermark Remover",
    lead: "Detects and strips hidden zero-width joiners, Unicode variation selectors, mixed-script homoglyphs, and repetitive cliché patterns directly from pasted text or uploaded DOCX/PDFs.",
    quickAnswer:
      "Paste AI-drafted text directly in the Text & Prompts tab (zero signup) to remove invisible zero-width Unicode tokens (U+200B–U+200F, U+FEFF, U+E0000 tags) and Cyrillic/Greek homoglyph substitutions in milliseconds, returning clean normalized UTF-8 ready for pasting anywhere.",
    lastModified: "2026-12-01",
    highlights: [
      {
        title: "Zero-Signup Instant Scrubber",
        detail: "Clean pasted prompts, essays, code comments, and cover letters right on the homepage with zero account required.",
      },
      {
        title: "Homoglyph & Zero-Width Counter",
        detail: "See the exact count of hidden characters and lookalike script characters removed before and after cleaning.",
      },
      {
        title: "Honest Engineering Notice",
        detail: "Deterministically removes character-level artifacts; we never claim a magic bypass against third-party prose classifiers.",
      },
    ],
    steps: [
      "Select the Text & Prompts tab on the AI CONTENT REMOVER homepage.",
      "Paste your draft and optionally enable repetitive AI transition cleanup.",
      "Click Scrub Hidden Characters and copy the normalized clean UTF-8 output.",
    ],
    faqs: [
      {
        question: "Which hidden characters does the text cleaner remove?",
        answer: "It strips U+200B zero-width spaces, ZWNJ/ZWJ joiners, BOM (U+FEFF), soft hyphens, bidirectional marks, Unicode Tag blocks (U+E0000–U+E007F), and maps mixed Cyrillic/Greek lookalike characters back to clean Latin letters.",
      },
      {
        question: "Can I also clean DOCX, PDF, and PPTX files?",
        answer: "Yes. Drop your file in the Docs & PPTX tab to clean XML runs, w:rsid history, comments, and PDF XMP metadata together.",
      },
    ],
  },
];

export const LANDING_FAQS = [
  {
    question: "What is AI CONTENT REMOVER and how does it work?",
    answer:
      "AI CONTENT REMOVER (aicontentremover.in) is a private web studio that inspects and removes hidden AI metadata, C2PA manifests, PNG prompts, H.264/HEVC encoder SEI atoms, visible corner watermarks, synthetic audio headers, and invisible Unicode document watermarks across images, videos & reels, audio, PDFs, DOCX resumes, and PPTX decks.",
  },
  {
    question: "Can AI CONTENT REMOVER remove visible Gemini stars and video corner watermarks?",
    answer:
      "Yes. Starter ($0.96/mo) and Pro Unlimited ($2.69/mo) unlock the Visible Watermark Remover for Gemini corner stars, video corner badges, and custom regions using boundary-guided harmonic pixel reconstruction on images and temporal delogo + grain/SEI sanitization on videos.",
  },
  {
    question: "Why do AI images and videos still get flagged after cropping or renaming?",
    answer:
      "Simply renaming or cropping a file preserves C2PA JUMBF boxes, XMP CreatorTool tags, ComfyUI iTXt workflow JSON, and H.264/HEVC encoder SEI user_data NAL units inside the file stream. Re-decoding pixels, purging SEI bitstreams, and stripping container atoms clears those traceable file-level signals.",
  },
  {
    question: "Does it clean hidden ChatGPT, Claude, Gemini, or DeepSeek document watermarks?",
    answer:
      "Yes. Our Docs & PPTX cleaner strips invisible zero-width Unicode characters (U+200B, U+FEFF, U+E0000 tags), Cyrillic/Greek homoglyph substitutions, Word revision IDs (w:rsid), PowerPoint PieceInfo tags, and PDF XMP creator stamps while verifying real ATS parseability.",
  },
  {
    question: "How do HD Image Enhance and 4K 60fps Video Boost improve output quality?",
    answer:
      "Paid Starter and Pro plans unlock HD Clarity Boost, 2× Image Upscale, and HD / 4K 60fps Video Boost directly after metadata or watermark removal while keeping AI tags stripped.",
  },
  {
    question: "Is my uploaded media private and how long is it kept?",
    answer:
      "Every file runs inside an isolated workspace accessible only via your authenticated session or signed URLs. Free tier workspaces (50 MB) automatically purge files after 48 hours, while Starter (150 MB) and Pro Unlimited (250 MB) retain archives for 30 days, and you can delete files anytime.",
  },
  {
    question: "What do the Free, Starter ($0.96/mo), and Pro Unlimited ($2.69/mo) plans include?",
    answer:
      "Free gives 50 MB storage (48h auto-delete) plus daily trial limits (without AI Enhance or Visible Watermark Removal). Starter ($0.96/mo) includes 20 images + 10 videos + 20 music/voice + 20 docs/mo with Watermark Removal & HD/4K Boost (150 MB). Pro Unlimited ($2.69/mo) gives unlimited usage, 250 MB storage, 1-month retention, and bulk ZIP exports.",
  },
  {
    question: "What are the honest technical limits of AI content removal?",
    answer:
      "Removing C2PA, EXIF, XMP, SEI NALUs, ID3 tags, invisible Unicode watermarks, and visible corner watermarks clears inspectable container and pixel-region markers. No tool can honestly guarantee 0% flags from external visual AI classifiers or invisible cryptographic watermarks embedded across whole image frequencies.",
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
          url: `${siteUrl}/icon-512.png`,
          width: 512,
          height: 512,
        },
        knowsAbout: [
          "Gemini & Video Corner Watermark Removal",
          "C2PA Content Credentials Removal",
          "EXIF and XMP Metadata Scrubbing",
          "H.264 SEI NAL Unit Stripping",
          "Unicode Zero-Width Watermark Detection",
          "Audio AI Metadata Sanitization",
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
        datePublished: "2026-11-25",
        dateModified: "2026-12-01",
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
        softwareVersion: "2.1",
        dateModified: "2026-12-01",
        provider: { "@id": `${siteUrl}/#organization` },
        description: SITE_TAGLINE,
        featureList: [
          "Real-time Before/After AI Risk Score (0-100) meter across Image, Video, Audio, and Document uploads",
          "Visible Gemini corner & custom region watermark remover for images and MP4 reels",
          "One-click EXIF, GPS, IPTC, XMP, PNG workflow prompt, and C2PA manifest removal",
          "Video H.264/HEVC SEI bitstream, chapter, and QuickTime atom cleaning",
          "Audio AI & voice clone tag scrubbing for MP3, WAV, M4A, OGG, and FLAC",
          "PDF, DOCX resume, and PPTX hidden Unicode, homoglyph, and w:rsid history cleaning with ATS audit",
          "HD Image Enhance and HD / 4K 60fps Video Boost quality restoration",
        ],
        offers: [
          {
            "@type": "Offer",
            name: "Free Studio Account",
            price: "0",
            priceCurrency: "USD",
            description: "50 MB storage, 48h auto-delete, daily trial cleans (no AI Enhance)",
          },
          {
            "@type": "Offer",
            name: "Starter Plan ($0.96/mo)",
            price: "0.96",
            priceCurrency: "USD",
            description: "20 images + 10 videos + 20 music/voice + 20 docs/mo, Watermark Remover & HD/4K Boost, 150 MB",
          },
          {
            "@type": "Offer",
            name: "Pro Unlimited ($2.69/mo)",
            price: "2.69",
            priceCurrency: "USD",
            description: "Unlimited cleaning, watermark removal & 4K 60fps Boost, 250 MB storage, 30-day retention & priority queue",
          },
        ],
      },
      {
        "@type": "ItemList",
        "@id": `${siteUrl}/#tools`,
        name: "Specialized AI Content Cleaning & Enhancement Tools",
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
  home: "2026-12-02",
  guides: "2026-12-02",
  compare: "2026-12-02",
  developers: "2026-12-02",
  billing: "2026-12-02",
  privacyPolicy: "2026-12-02",
  terms: "2026-12-02",
  about: "2026-12-02",
  contact: "2026-12-02",
  authors: "2026-12-02",
  metadataInspector: "2026-12-07",
  unicodeTextCleaner: "2026-12-07",
  videoMetadataChecker: "2026-12-07",
} as const;
