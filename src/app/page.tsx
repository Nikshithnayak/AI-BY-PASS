import { Suspense } from "react";
import { SeoLandingSection } from "@/components/SeoLandingSection";
import { Workbench } from "@/components/Workbench";
import { buildHomepageJsonLd } from "@/lib/seo";

export default function HomePage() {
  const jsonLd = buildHomepageJsonLd();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Suspense fallback={<div className="min-h-screen bg-[#F4F6F9]" />}>
        <Workbench />
      </Suspense>
      <SeoLandingSection />
    </>
  );
}
