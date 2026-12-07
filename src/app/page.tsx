import type { Metadata } from "next";
import { SeoLandingSection } from "@/components/SeoLandingSection";
import { Workbench } from "@/components/Workbench";
import {
  buildHomepageJsonLd,
  buildPageMetadata,
  SITE_BRAND_TITLE,
  SITE_TAGLINE,
} from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: SITE_BRAND_TITLE,
  description: SITE_TAGLINE,
  path: "/",
  titleAbsolute: true,
});

export default function HomePage() {
  const jsonLd = buildHomepageJsonLd();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Workbench />
      <SeoLandingSection />
    </>
  );
}
