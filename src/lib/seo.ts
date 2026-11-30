export const SITE_NAME = "Ai Media Bypass";
export const SITE_BRAND_TITLE =
  "Ai Media Bypass — Free AI Content & Metadata Remover";
export const SITE_TAGLINE =
  "Remove AI metadata, watermarks & tracking from images, videos, resumes, PDFs & PPTX, or convert to clean JPG, PNG & MP4.";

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
  "remove ai detection",
  "remove ai metadata from image",
  "remove ai detection from video",
  "remove ai detection from pdf",
  "resume ai detector bypass",
  "docx pptx ai watermark remover",
  "strip exif and c2pa metadata",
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
  highlights: Array<{ title: string; detail: string }>;
  steps: string[];
  faqs: Array<{ question: string; answer: string }>;
}

export const TOOL_HUBS: ToolHubConfig[] = [
  {
    slug: "ai-image-remover",
    navLabel: "Image AI Remover",
    title: "Remove AI Signals from Images",
    metaTitle: "Remove AI Metadata & Watermarks from Images Online",
    metaDescription:
      "Strip EXIF, GPS, AI prompts, and C2PA tags from PNG, JPG & WebP in one click. Keeps original quality untouched.",
    h1: "One-Click AI Image Content & Metadata Remover",
    lead: "Automatically strips AI generator prompts, ComfyUI/OpenAI chunks, EXIF device fingerprints, and GPS location into a clean download.",
    highlights: [
      {
        title: "Full AI & EXIF Scrubbing",
        detail: "Clears PNG tEXt/iTXt parameters, XMP generator fields, IPTC creator tags, and embedded provenance.",
      },
      {
        title: "Clean Pixel Re-Encoding",
        detail: "Re-encodes clean sRGB pixels so downloaded JPG, PNG, or WebP exports carry zero hidden tags.",
      },
      {
        title: "Instant IMG to MP4 Option",
        detail: "Need video format instead? Export any uploaded photo directly as a clean H.264 MP4 clip.",
      },
    ],
    steps: [
      "Upload any PNG, JPEG, WebP, or AVIF photo to your studio workspace.",
      "Click the single Remove AI Content button to strip all AI tags and device data.",
      "Download your clean image or convert it to JPG, PNG, WebP, or MP4.",
    ],
    faqs: [
      {
        question: "What metadata does the Image AI Remover strip?",
        answer: "It removes EXIF camera/device tags, GPS coordinates, XMP, IPTC creator metadata, PNG AI workflow prompts, and C2PA manifests.",
      },
      {
        question: "Does it overwrite my original uploaded file?",
        answer: "No. Your original remains untouched in your 48h Free (or 1-month Pro) archive while you download a separate clean export.",
      },
    ],
  },
  {
    slug: "ai-video-cleaner",
    navLabel: "Video AI Cleaner",
    title: "Video AI Remover & MP4 Clean",
    metaTitle: "Video AI Remover & MP4 Metadata Cleaner Online",
    metaDescription:
      "Strip H.264 SEI tags, chapters, GPS atoms, and AI encoder fingerprints from MP4, MOV & WebM videos in one click.",
    h1: "Remove AI Detection Signals from Videos Online",
    lead: "Cleans container metadata, GPS atoms, encoder signatures, H.264/HEVC SEI user data, and resets frame/audio fingerprints.",
    highlights: [
      {
        title: "AI Deep Clean Video Engine",
        detail: "Remuxes and re-encodes with clean pixel noise filtering, stripped chapters, and fresh AAC audio.",
      },
      {
        title: "H.264 SEI & Atom Stripping",
        detail: "Removes hidden FFmpeg, Runway, Sora, or mobile encoder strings embedded inside ISO BMFF boxes.",
      },
      {
        title: "Streaming Preview & MP4 Export",
        detail: "Play before/after videos directly in the browser with HTTP range streaming or export frames to JPG/PNG.",
      },
    ],
    steps: [
      "Upload MP4, MOV, or WebM footage (up to 50 MB on Free or 250 MB on Pro).",
      "Click Remove AI Content to strip container atoms, SEI messages, and audio/video tags.",
      "Stream and download your clean MP4 or extract a clean frame as JPG/PNG.",
    ],
    faqs: [
      {
        question: "How long are uploaded videos stored?",
        answer: "Free workspace archives are deleted automatically after 48 hours. Pro subscribers ($1/mo) get 250 MB storage with 1-month retention.",
      },
      {
        question: "Can I extract a thumbnail or image from my video?",
        answer: "Yes. Click JPG, PNG, or WebP in Convert Media to extract a clean, metadata-free image frame.",
      },
    ],
  },
  {
    slug: "resume-pdf-ai-remover",
    navLabel: "Resume, PDF & PPTX",
    title: "Resume, PDF & PPTX Cleaner",
    metaTitle: "Remove AI Watermarks from Resumes, PDF, DOCX & PPTX",
    metaDescription:
      "Clean PDF metadata, Word revision IDs, PPTX slide notes, hidden Unicode watermarks, and AI phrasing tells in one click.",
    h1: "Remove AI Watermarks from Resumes, PDF, DOCX & PPTX",
    lead: "Prepares resumes, essays, and slide decks for ATS systems and clean sharing by stripping hidden Unicode watermarks and AI generator metadata.",
    highlights: [
      {
        title: "Unicode & Homoglyph Scrubber",
        detail: "Detects and removes zero-width spaces, soft hyphens, and Cyrillic/Latin homoglyphs injected by text generators.",
      },
      {
        title: "Office Revision & Creator Clean",
        detail: "Strips DOCX w:rsid edit trails, comments, PPTX PieceInfo/speaker notes, and PDF XMP generator tags.",
      },
      {
        title: "ATS Safe Text & Phrasing Polish",
        detail: "Optional humanizer reduces cliché AI phrasing in DOCX/PPTX XML runs while preserving document layout.",
      },
    ],
    steps: [
      "Upload your PDF resume, Word DOCX document, or PowerPoint PPTX presentation.",
      "Inspect AI & watermark signals or click Remove AI Content for instant cleaning.",
      "Download your clean document ready for job portals, clients, or distribution.",
    ],
    faqs: [
      {
        question: "Does cleaning break resume formatting or ATS readability?",
        answer: "No. PDF cleaning preserves visible pages and selectable text, while DOCX/PPTX edits preserve OOXML layout structure.",
      },
      {
        question: "Which document formats are supported?",
        answer: "PDF (.pdf), Microsoft Word (.docx), and Microsoft PowerPoint (.pptx) are supported out of the box.",
      },
    ],
  },
  {
    slug: "media-converter",
    navLabel: "IMG / MP4 Converter",
    title: "Convert Media to JPG, PNG & MP4",
    metaTitle: "Clean Media Converter — Convert Image & Video to JPG, PNG, MP4",
    metaDescription:
      "Convert images and videos to metadata-free JPG, PNG, WebP, or H.264 MP4 online in one click with zero watermarks.",
    h1: "Convert Uploaded Media to Clean IMG or MP4",
    lead: "Turn any photo into a clean H.264 MP4 clip, extract crisp JPG/PNG frames from videos, or convert formats while stripping hidden metadata.",
    highlights: [
      {
        title: "Image to MP4 & Video to IMG",
        detail: "Cross-convert still photos into playable MP4 clips or pull metadata-free PNG/JPG frames from video files.",
      },
      {
        title: "JPG, PNG, WebP & MP4 Ready",
        detail: "Single-click format buttons encode with Sharp and FFmpeg at high quality with sRGB color normalization.",
      },
      {
        title: "Automatic Privacy Scrubbing",
        detail: "Every converted download strips EXIF, GPS, and generator metadata automatically during conversion.",
      },
    ],
    steps: [
      "Upload an image (PNG/JPG/WebP) or video (MP4/MOV/WebM).",
      "Choose JPG, PNG, WebP, or MP4 under Convert Media to IMG / MP4.",
      "Preview the converted output directly on the canvas and download immediately.",
    ],
    faqs: [
      {
        question: "Are converted files kept private?",
        answer: "Yes. Every user workspace is isolated, Free archives purge automatically every 48 hours, and you can delete files anytime.",
      },
      {
        question: "What upload limits apply to conversions?",
        answer: "Free accounts support 50 MB uploads/storage; Pro accounts ($1/mo) unlock 250 MB storage, 250 MB video uploads, and priority queue.",
      },
    ],
  },
];

export const LANDING_FAQS = [
  {
    question: "How does the one-click AI Content Remover work?",
    answer:
      "Upload any image (PNG, JPG, WebP), video (MP4, MOV, WebM), or document (PDF, DOCX resume, PPTX presentation) and click Remove AI Content. It strips embedded AI generator tags, hidden Unicode watermarks, EXIF/GPS data, and encodes a clean export while keeping your original file untouched.",
  },
  {
    question: "Can I remove AI detection signals from resumes, PDFs, and PPTX files?",
    answer:
      "Yes. Ai Media Bypass cleans PDF Info/XMP metadata, Word revision IDs (w:rsid), PowerPoint comments and PieceInfo tags, invisible zero-width Unicode watermarks, homoglyphs, and optional repetitive phrasing tells for ATS-ready documents.",
  },
  {
    question: "Can I convert images and videos to JPG, PNG, WebP, or MP4?",
    answer:
      "Yes. Use Convert Media to IMG / MP4 to convert any image or video into clean, metadata-free JPG, PNG, WebP, or H.264 MP4 files in one click.",
  },
  {
    question: "How much storage do I get and how long are files kept?",
    answer:
      "Free accounts include 50 MB workshop storage with automatic purge every 48 hours (plus 2 images, 2 documents, and 1 video render per day). Pro ($1/mo) gives 250 MB storage, 1-month retention, priority worker queue, 250 MB uploads, and 50-file bulk ZIP exports.",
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
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/logo-icon.png`,
        },
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: SITE_NAME,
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
        isPartOf: { "@id": `${siteUrl}/#website` },
        about: { "@id": `${siteUrl}/#software` },
        inLanguage: "en",
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${siteUrl}/#software`,
        name: SITE_BRAND_TITLE,
        url: siteUrl,
        image: `${siteUrl}/opengraph-image`,
        screenshot: `${siteUrl}/opengraph-image`,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Any (Web Browser)",
        softwareVersion: "1.0",
        provider: { "@id": `${siteUrl}/#organization` },
        description: SITE_TAGLINE,
        featureList: [
          "One-click AI content and metadata removal for images, videos, and documents",
          "PDF, DOCX resume, and PPTX AI watermark & revision history cleaner",
          "Video H.264/HEVC SEI, chapter, GPS, and AI encoder tag stripping",
          "One-click media converter between JPG, PNG, WebP, and MP4",
          "Workshop storage meter with 50 MB Free (48h auto-delete) and 250 MB Pro (30-day retention)",
        ],
        offers: [
          {
            "@type": "Offer",
            name: "Free Studio Account",
            price: "0",
            priceCurrency: "USD",
            description: "50 MB storage, 48h auto-delete, 2 images, 2 documents & 1 video/day",
          },
          {
            "@type": "Offer",
            name: "Pro Unlimited",
            price: "1.00",
            priceCurrency: "USD",
            description: "250 MB storage, 1-month retention, unlimited daily scrubs & priority queue",
          },
        ],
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
