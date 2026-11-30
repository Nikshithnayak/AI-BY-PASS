export const SITE_NAME = "Ai Media Bypass";
export const SITE_BRAND_TITLE =
  "Ai Media Bypass — Free AI Content Remover for Images, Videos & Resumes";
export const SITE_TAGLINE =
  "One-click AI detection & metadata remover. Strip AI tags, watermarks, EXIF, GPS & convert media to clean JPG, PNG, WebP, MP4, PDF, DOCX, and PPTX.";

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
  return "https://aicontentremover.in";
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
  "c2pa metadata cleaner",
  "aicontentremover",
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
      "Yes. Use the built-in Convert Media to IMG / MP4 panel to export any image or video into clean, metadata-free JPG, PNG, WebP, or H.264 MP4 files in one click.",
  },
  {
    question: "How much storage do I get and how long are files kept?",
    answer:
      "Free accounts include 50 MB of workshop storage with automatic cleanup every 48 hours (plus 2 images, 2 documents, and 1 video render per day). Pro accounts ($1/month) include 250 MB storage, 1-month (30-day) automatic retention, priority queue processing, 250 MB video uploads, and bulk ZIP exports up to 50 files.",
  },
];

export function buildHomepageJsonLd() {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: SITE_NAME,
        description: SITE_TAGLINE,
        inLanguage: "en",
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${siteUrl}/#software`,
        name: SITE_BRAND_TITLE,
        url: siteUrl,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Any (Web Browser)",
        description: SITE_TAGLINE,
        featureList: [
          "One-click AI content and metadata removal for images, videos, and documents",
          "PDF, DOCX resume, and PPTX AI watermark & revision history cleaner",
          "Video H.264/HEVC SEI, chapter, GPS, and AI encoder tag stripping",
          "One-click media converter between JPG, PNG, WebP, and MP4",
          "Workshop storage monitor with 50 MB Free (48h auto-delete) and 250 MB Pro (30-day retention)",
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
