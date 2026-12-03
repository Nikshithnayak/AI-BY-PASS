import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

interface ImageItem {
  loc: string;
  title: string;
  caption: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function renderImages(siteUrl: string, images: ImageItem[]): string {
  return images
    .map(
      (img) => `    <image:image>
      <image:loc>${escapeXml(`${siteUrl}${img.loc}`)}</image:loc>
      <image:title>${escapeXml(img.title)}</image:title>
      <image:caption>${escapeXml(img.caption)}</image:caption>
    </image:image>`
    )
    .join("\n");
}

export async function GET() {
  const siteUrl = getSiteUrl();

  const entries: Array<{ path: string; images: ImageItem[] }> = [
    {
      path: "/",
      images: [
        {
          loc: "/samples/before-gemini.webp",
          title: "AI Image Before Gemini Corner Watermark & Metadata Removal",
          caption:
            "Sample source portrait with bottom-right Gemini corner watermark prior to studio cleaning.",
        },
        {
          loc: "/samples/after-gemini.webp",
          title: "Clean Image After Gemini Watermark & C2PA Metadata Removal",
          caption:
            "Sample portrait after Onion-Peel corner watermark reconstruction and C2PA/EXIF scrubbing.",
        },
        {
          loc: "/opengraph-image",
          title: "AI Content Remover Studio Workbench Preview",
          caption:
            "AI Content Remover inspects and strips C2PA, EXIF, SEI, audio tags, and corner watermarks.",
        },
        {
          loc: "/logo-nav.webp",
          title: "AI Content Remover Logo",
          caption: "Official AI Content Remover brand mark.",
        },
      ],
    },
    {
      path: "/gemini-watermark-remover",
      images: [
        {
          loc: "/samples/before-gemini.webp",
          title: "Gemini Corner Star Before Removal",
          caption: "Original AI image showing bottom-right Gemini watermark before texture fill.",
        },
        {
          loc: "/samples/after-gemini.webp",
          title: "Gemini Corner Star Removed Cleanly",
          caption: "Reconstructed image background with Gemini corner mark and AI EXIF tags removed.",
        },
      ],
    },
    {
      path: "/ai-image-remover",
      images: [
        {
          loc: "/samples/before-gemini.webp",
          title: "AI Image Before Metadata Scrubbing",
          caption: "Input sample prior to C2PA, XMP, and PNG workflow chunk removal.",
        },
        {
          loc: "/samples/after-gemini.webp",
          title: "AI Image After Metadata Scrubbing",
          caption: "Metadata-free image export with clean sRGB pixel buffer.",
        },
      ],
    },
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries
  .map(
    (entry) => `  <url>
    <loc>${escapeXml(`${siteUrl}${entry.path}`)}</loc>
${renderImages(siteUrl, entry.images)}
  </url>`
  )
  .join("\n")}
</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
