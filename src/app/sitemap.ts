import type { MetadataRoute } from "next";
import { getSiteUrl, TECHNICAL_GUIDES, TOOL_HUBS } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const latestUpdate = new Date("2026-12-01T00:00:00.000Z");
  const legalUpdate = new Date("2026-12-01T00:00:00.000Z");

  return [
    {
      url: `${siteUrl}/`,
      lastModified: latestUpdate,
      changeFrequency: "daily",
      priority: 1.0,
    },
    ...TOOL_HUBS.map((hub) => ({
      url: `${siteUrl}/${hub.slug}`,
      lastModified: new Date(`${hub.lastModified}T00:00:00.000Z`),
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    {
      url: `${siteUrl}/guides`,
      lastModified: latestUpdate,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    ...TECHNICAL_GUIDES.map((guide) => ({
      url: `${siteUrl}/guides/${guide.slug}`,
      lastModified: new Date(`${guide.updatedAt}T00:00:00.000Z`),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    {
      url: `${siteUrl}/compare`,
      lastModified: latestUpdate,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${siteUrl}/developers`,
      lastModified: latestUpdate,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${siteUrl}/billing`,
      lastModified: latestUpdate,
      changeFrequency: "weekly",
      priority: 0.75,
    },
    {
      url: `${siteUrl}/privacy-policy`,
      lastModified: legalUpdate,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified: legalUpdate,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];
}
