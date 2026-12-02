import type { Metadata } from "next";
import { SeoLandingSection } from "@/components/SeoLandingSection";
import { Workbench } from "@/components/Workbench";
import { buildHomepageJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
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
