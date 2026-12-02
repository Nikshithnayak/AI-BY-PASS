import type { Metadata } from "next";
import { preload } from "react-dom";
import { SeoLandingSection } from "@/components/SeoLandingSection";
import { Workbench } from "@/components/Workbench";
import { buildHomepageJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  preload("/samples/before-gemini.webp", { as: "image", fetchPriority: "high" });
  preload("/samples/after-gemini.webp", { as: "image", fetchPriority: "high" });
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
