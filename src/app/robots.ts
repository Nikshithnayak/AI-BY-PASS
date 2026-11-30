import type { MetadataRoute } from "next";
import { getSiteUrl, TOOL_HUBS } from "@/lib/seo";

export const dynamic = "force-dynamic";

const PUBLIC_ALLOW = [
  "/",
  "/billing",
  "/login",
  "/register",
  "/privacy-policy",
  "/terms",
  ...TOOL_HUBS.map((h) => `/${h.slug}`),
];

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  const disallow = ["/api/", "/settings", "/library", "/jobs", "/uploads"];

  return {
    rules: [
      {
        userAgent: "*",
        allow: PUBLIC_ALLOW,
        disallow,
      },
      {
        userAgent: ["OAI-SearchBot", "ChatGPT-User", "GPTBot", "PerplexityBot", "Google-Extended"],
        allow: PUBLIC_ALLOW,
        disallow,
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
