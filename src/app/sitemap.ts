import type { MetadataRoute } from "next";
import {
  getSiteUrl,
  ROUTE_LAST_MODIFIED,
  TECHNICAL_GUIDES,
  TOOL_HUBS,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

type ChangeFreq = MetadataRoute.Sitemap[number]["changeFrequency"];

function makeEntry(
  siteUrl: string,
  path: string,
  isoDate: string,
  changeFrequency: ChangeFreq,
  priority: number
): MetadataRoute.Sitemap[number] {
  return {
    url: `${siteUrl}${path}`,
    lastModified: new Date(`${isoDate}T00:00:00.000Z`),
    changeFrequency,
    priority,
  };
}

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();

  return [
    makeEntry(siteUrl, "/", ROUTE_LAST_MODIFIED.home, "daily", 1.0),
    makeEntry(
      siteUrl,
      "/metadata-inspector",
      ROUTE_LAST_MODIFIED.canonicalMetadataInspector,
      "weekly",
      0.95
    ),
    makeEntry(
      siteUrl,
      "/tools/metadata-inspector",
      ROUTE_LAST_MODIFIED.metadataInspector,
      "weekly",
      0.9
    ),
    makeEntry(
      siteUrl,
      "/tools/unicode-text-cleaner",
      ROUTE_LAST_MODIFIED.unicodeTextCleaner,
      "weekly",
      0.9
    ),
    makeEntry(
      siteUrl,
      "/tools/video-metadata-checker",
      ROUTE_LAST_MODIFIED.videoMetadataChecker,
      "weekly",
      0.9
    ),
    ...TOOL_HUBS.map((hub) =>
      makeEntry(siteUrl, `/${hub.slug}`, hub.lastModified, "weekly", 0.9)
    ),
    makeEntry(siteUrl, "/guides", ROUTE_LAST_MODIFIED.guides, "weekly", 0.85),
    ...TECHNICAL_GUIDES.map((guide) =>
      makeEntry(siteUrl, `/guides/${guide.slug}`, guide.updatedAt, "monthly", 0.8)
    ),
    makeEntry(siteUrl, "/compare", ROUTE_LAST_MODIFIED.compare, "weekly", 0.85),
    makeEntry(siteUrl, "/developers", ROUTE_LAST_MODIFIED.developers, "weekly", 0.7),
    makeEntry(siteUrl, "/billing", ROUTE_LAST_MODIFIED.billing, "weekly", 0.75),
    makeEntry(siteUrl, "/about", ROUTE_LAST_MODIFIED.about, "monthly", 0.65),
    makeEntry(siteUrl, "/authors/nikshith-nayak", ROUTE_LAST_MODIFIED.authors, "monthly", 0.6),
    makeEntry(siteUrl, "/contact", ROUTE_LAST_MODIFIED.contact, "monthly", 0.55),
    makeEntry(siteUrl, "/privacy-policy", ROUTE_LAST_MODIFIED.privacyPolicy, "monthly", 0.4),
    makeEntry(siteUrl, "/terms", ROUTE_LAST_MODIFIED.terms, "monthly", 0.4),
  ];
}
