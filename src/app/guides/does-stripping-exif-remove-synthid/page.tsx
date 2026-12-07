import type { Metadata } from "next";
import Link from "next/link";
import { TechnicalGuideLayout } from "@/components/TechnicalGuideLayout";
import { TECHNICAL_GUIDES } from "@/lib/seo";

const SLUG = "does-stripping-exif-remove-synthid";
const GUIDE = TECHNICAL_GUIDES.find((g) => g.slug === SLUG)!;

export const metadata: Metadata = {
  title: GUIDE.metaTitle,
  description: GUIDE.metaDescription,
  alternates: { canonical: `/guides/${SLUG}` },
  openGraph: {
    title: `${GUIDE.metaTitle} | AI Content Remover`,
    description: GUIDE.metaDescription,
    url: `/guides/${SLUG}`,
    type: "article",
  },
};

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
          <strong>Honest answer: No.</strong> Stripping EXIF, IPTC{" "}
          <code className="font-mono-tabular">DigitalSourceType</code>, XMP, and C2PA manifests
          eliminates every file header trigger behind social badges, and erasing the bottom-right{" "}
          <strong>Gemini corner star</strong> removes the visible watermark.{" "}
          <strong>Google SynthID</strong>, by contrast, embeds imperceptible cryptographic weights
          inside global image frequencies—surviving metadata removal and ordinary cropping.
        </>
      }
      tableTitle="Metadata Headers vs Visible Logos vs Pixel-Domain Watermarks (SynthID)"
      tableColumns={["Signal Layer", "Where It Lives", "Removed by EXIF/C2PA Scrubbing?", "Removed by Corner Remover?"]}
      tableRows={[
        [
          "EXIF / GPS / XMP",
          "JPEG APP1, PNG eXIf, WebP EXIF",
          "Yes — 100% cleared on clean decode",
          "Yes — scrubbed alongside export",
        ],
        [
          "C2PA / IPTC DigitalSourceType",
          "JPEG APP11 JUMBF, PNG caBX, APP13",
          "Yes — zero manifests or triggers left",
          "Yes — cleared cleanly",
        ],
        [
          "Visible Gemini Corner Star",
          "Bottom-right corner RGB pixels",
          "No (visual pixels stay visible)",
          "Yes — texture reconstruction clears corner mark",
        ],
        [
          "Google SynthID Watermark",
          "Global spatial / frequency pixel domain",
          "No — survives metadata stripping",
          "No — global frequency signal persists across image",
        ],
      ]}
      sections={[
        {
          heading: "1. Metadata vs. Pixel-Level Cryptographic Watermarking",
          paragraphs: [
            <>
              Many online tools market EXIF strippers as a &ldquo;100% invisible AI detection
              bypass.&rdquo; Technically, that conflates two completely different systems. File
              metadata (<code className="font-mono-tabular">EXIF</code>,{" "}
              <code className="font-mono-tabular">IPTC DigitalSourceType</code>,{" "}
              <code className="font-mono-tabular">XMP</code>, and{" "}
              <code className="font-mono-tabular">C2PA</code>) lives in container segments outside
              the pixel grid—those are deterministically removable with zero remaining trace.
            </>,
            <>
              Pixel-domain watermarks like Google DeepMind&apos;s <strong>SynthID</strong> (across
              Imagen 3 / Gemini / Lyria / Veo) weave imperceptible perturbations across the entire
              canvas or waveform specifically so standard crops, brightness tweaks, JPEG
              compression, and EXIF scrubbing preserve the carrier pattern.
            </>,
          ],
        },
        {
          heading: "2. What You Should Clean (And Verify Transparently)",
          paragraphs: [
            <>
              Cleaning still delivers huge practical privacy and UX benefits: removing EXIF camera
              GPS prevents home-address leaks, clearing ComfyUI{" "}
              <code className="font-mono-tabular">tEXt</code> blocks protects proprietary prompts,
              stripping IPTC/C2PA fixes accidental Instagram/LinkedIn AI badges from retouched
              photos, and erasing the bottom-right sparkle cleans visible Gemini branding.
            </>,
            <>
              Audit any file cleanly in our{" "}
              <Link href="/metadata-inspector" className="font-semibold text-[#2563EB] hover:underline">
                Browser Metadata &amp; C2PA Inspector
              </Link>{" "}
              or clean Gemini corner stars cleanly via the{" "}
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
          We publish this limit openly: never trust software claiming header removal alone erases
          SynthID or defeats proprietary platform neural models. Clean EXIF/C2PA/corner scrubbing
          gives verifiable container hygiene and clean framing without deceptive claims.
        </>
      }
      relatedLinks={[
        { href: "/gemini-watermark-remover", label: "Clean Gemini Corner Watermark & EXIF" },
        { href: "/ai-image-remover", label: "Strip EXIF, C2PA & Instagram AI Tags" },
        { href: "/metadata-inspector", label: "Check Any Image Headers Locally" },
      ]}
      primaryCta={{
        href: "/gemini-watermark-remover",
        label: "Open Gemini Watermark & EXIF Cleaner",
      }}
    />
  );
}
