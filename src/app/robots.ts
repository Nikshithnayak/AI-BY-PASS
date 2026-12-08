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
  "/metadata-inspector",
  "/tools/metadata-inspector",
  "/tools/unicode-text-cleaner",
  "/tools/video-metadata-checker",
  ...TECHNICAL_GUIDES.map((g) => `/guides/${g.slug}/md`),
  "/llms.txt",
  "/llms-full.txt",
  "/image-sitemap.xml",
  "/.well-known/ard.json",
  "/.well-known/security.txt",
  "/privacy-policy",
  "/terms",
  "/favicon.ico",
  "/favicon-48x48.png",
  "/favicon-96x96.png",
  "/apple-touch-icon.png",
  "/icon-192x192.png",
  "/icon-512x512.png",
  "/logo-nav.webp",
  "/logo.png",
  "/logo.jpg",
  "/manifest.webmanifest",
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
          "Googlebot-Image",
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
