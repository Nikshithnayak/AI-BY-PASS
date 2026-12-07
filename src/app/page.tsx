import type { Metadata } from "next";
import { SeoLandingSection } from "@/components/SeoLandingSection";
import { Workbench } from "@/components/Workbench";
import {
  buildHomepageJsonLd,
  SITE_BRAND_TITLE,
  SITE_NAME,
  SITE_TAGLINE,
} from "@/lib/seo";

export const metadata: Metadata = {
  title: { absolute: SITE_BRAND_TITLE },
  description: SITE_TAGLINE,
  alternates: { canonical: "/" },
  openGraph: {
    title: SITE_BRAND_TITLE,
    description: SITE_TAGLINE,
    siteName: SITE_NAME,
    locale: "en_US",
    url: "/",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_BRAND_TITLE,
    description: SITE_TAGLINE,
  },
};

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
