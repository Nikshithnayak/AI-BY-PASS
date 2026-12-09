import type { Metadata } from "next";
import Link from "next/link";
import { TechnicalGuideLayout } from "@/components/TechnicalGuideLayout";
import { buildPageMetadata, TECHNICAL_GUIDES } from "@/lib/seo";

const SLUG = "does-stripping-exif-remove-synthid";
const GUIDE = TECHNICAL_GUIDES.find((g) => g.slug === SLUG)!;

export const metadata: Metadata = buildPageMetadata({
  title: GUIDE.metaTitle,
  description: GUIDE.metaDescription,
  path: `/guides/${SLUG}`,
  ogType: "article",
});

export default function DoesStrippingExifRemoveSynthIdGuidePage() {
  return (
    <TechnicalGuideLayout
      slug={SLUG}
      breadcrumbLabel="Does Stripping EXIF Remove SynthID?"
      title={GUIDE.title}
      description={GUIDE.metaDescription}
      publishedAt={GUIDE.publishedAt}
      updatedAt={GUIDE.updatedAt}
      summary={
        <>
          <strong>Honest answer: No.</strong> Scrubbing EXIF, IPTC, XMP, and C2PA manifests removes
          readable header triggers behind social tags. Erasing the bottom-right{" "}
          <strong>Gemini corner star</strong> cleans the visible badge too.{" "}
          <strong>Google SynthID</strong>, however, places hidden wave patterns across pixels, so
          it survives header cleanup and crops.
        </>
      }
      tableTitle="Headers vs. Corner Logos vs. Pixel SynthID"
      tableColumns={["Signal Layer", "Where It Lives", "EXIF/C2PA Clean?", "Corner Clean?"]}
      tableRows={[
        [
          "EXIF, GPS & XMP.",
          "JPEG APP1, PNG eXIf, WebP.",
          "Yes. 100% cleared cleanly.",
          "Yes. Cleared on export.",
        ],
        [
          "C2PA & IPTC AI Tags.",
          "JPEG APP11, PNG caBX.",
          "Yes. Zero tags left.",
          "Yes. Cleared cleanly.",
        ],
        [
          "Visible Gemini Star.",
          "Bottom-right corner pixels.",
          "No. Star stays visible.",
          "Yes. Texture fill cleans star.",
        ],
        [
          "Google SynthID Signal.",
          "Whole image pixel domain.",
          "No. Survives header clean.",
          "No. Signal stays in pixels.",
        ],
      ]}
      sections={[
        {
          heading: "1. Metadata vs. Pixel-Level Watermarks",
          paragraphs: [
            <>
              Many websites advertise EXIF cleaners as an all-in-one detector bypass. That mixes up
              two separate layers. File metadata (<code className="font-mono-tabular">EXIF</code>,{" "}
              <code className="font-mono-tabular">IPTC</code>,{" "}
              <code className="font-mono-tabular">XMP</code>, and{" "}
              <code className="font-mono-tabular">C2PA</code>) sits outside the pixel grid. A clean
              rebuild removes every byte with zero trace left.
            </>,
            <>
              Google DeepMind&apos;s <strong>SynthID</strong> (used in Imagen, Gemini, Lyria, and
              Veo) works differently. It spreads faint mathematical shifts across the whole image or
              sound wave. That design lets it survive basic crops, JPEG saves, and EXIF cleaning.
            </>,
          ],
        },
        {
          heading: "2. What Header Cleaning Actually Fixes",
          paragraphs: [
            <>
              Even so, metadata cleanup solves major daily problems. Stripping camera GPS blocks
              home address leaks. Clearing ComfyUI <code className="font-mono-tabular">tEXt</code>{" "}
              keeps prompts private. Removing C2PA and IPTC prevents accidental AI tags on real
              edits, and erasing corner stars cleans visible Gemini marks.
            </>,
            <>
              Check any image locally in our{" "}
              <Link href="/tools/metadata-inspector" className="font-semibold text-[#2563EB] hover:underline">
                Browser Metadata &amp; C2PA Inspector
              </Link>
              . Or remove visible stars cleanly in our{" "}
              <Link href="/gemini-watermark-remover" className="font-semibold text-[#2563EB] hover:underline">
                Free Gemini Watermark Remover
              </Link>
              .
            </>,
          ],
        },
      ]}
      limitsBody={
        <>
          Never trust tools promising that EXIF removal erases SynthID or guarantees beating
          neural detectors. Clean EXIF, C2PA, and corner repair give crisp exports and strong privacy
          with full honesty.
        </>
      }
      relatedLinks={[
        { href: "/gemini-watermark-remover", label: "Clean Gemini Corner Watermark & EXIF" },
        { href: "/ai-image-remover", label: "Strip EXIF, C2PA & Instagram AI Tags" },
        { href: "/tools/metadata-inspector", label: "Check Any Image Headers Locally" },
      ]}
      primaryCta={{
        href: "/gemini-watermark-remover",
        label: "Open Gemini Watermark & EXIF Cleaner",
      }}
    />
  );
}
