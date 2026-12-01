import type { MetadataRoute } from "next";
import { getSiteUrl, TECHNICAL_GUIDES, TOOL_HUBS } from "@/lib/seo";

export const dynamic = "force-dynamic";

const PUBLIC_ALLOW = [
  "/",
  "/billing",
  "/guides",
  "/llms.txt",
  "/privacy-policy",
  "/terms",
  ...TOOL_HUBS.map((h) => `/${h.slug}`),
  ...TECHNICAL_GUIDES.map((g) => `/guides/${g.slug}`),
];

const PRIVATE_DISALLOW = [
  "/api/",
  "/settings",
  "/library",
  "/jobs",
  "/uploads",
  "/forgot-password",
  "/reset-password",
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
          "OAI-SearchBot",
          "ChatGPT-User",
          "Claude-SearchBot",
          "PerplexityBot",
        ],
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
