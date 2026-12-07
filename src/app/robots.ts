import type { MetadataRoute } from "next";
import { getSiteUrl, TECHNICAL_GUIDES, TOOL_HUBS } from "@/lib/seo";

export const dynamic = "force-dynamic";

const PUBLIC_ALLOW = [
  "/",
  "/about",
  "/authors/nikshith-nayak",
  "/billing",
  "/compare",
  "/contact",
  "/developers",
  "/guides",
  "/tools/metadata-inspector",
  "/tools/unicode-text-cleaner",
  "/tools/video-metadata-checker",
  "/guides/strip-c2pa-exif-ai-metadata/md",
  "/guides/clean-ai-watermarks-pdf-resumes-audio/md",
  "/llms.txt",
  "/llms-full.txt",
  "/image-sitemap.xml",
  "/.well-known/ard.json",
  "/.well-known/security.txt",
  "/privacy-policy",
  "/terms",
  ...TOOL_HUBS.map((h) => `/${h.slug}`),
  ...TECHNICAL_GUIDES.map((g) => `/guides/${g.slug}`),
];

const PRIVATE_DISALLOW = [
  "/api/",
  "/admin",
  "/settings",
  "/library",
  "/jobs",
  "/uploads",
];

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      {
        userAgent: [
          "Googlebot",
          "Bingbot",
          "Applebot",
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "Claude-SearchBot",
          "PerplexityBot",
          "Google-Extended",
        ],
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
    ],
    sitemap: [`${siteUrl}/sitemap.xml`, `${siteUrl}/image-sitemap.xml`],
    host: siteUrl,
  };
}
