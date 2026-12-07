import type { Metadata } from "next";
import Link from "next/link";
import { TechnicalGuideLayout } from "@/components/TechnicalGuideLayout";
import { TECHNICAL_GUIDES } from "@/lib/seo";

const SLUG = "remove-instagram-ai-info-label";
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

export default function RemoveInstagramAiInfoLabelGuidePage() {
  return (
    <TechnicalGuideLayout
      slug={SLUG}
      breadcrumbLabel="Remove Instagram AI Info Label"
      title={GUIDE.title}
      description={GUIDE.metaDescription}
      publishedAt={GUIDE.publishedAt}
      updatedAt={GUIDE.updatedAt}
      summary={
        <>
          Meta and Instagram do not rely on a mysterious hidden classifier for the{" "}
          <strong>&ldquo;AI Info&rdquo;</strong> / <strong>&ldquo;Made with AI&rdquo;</strong>{" "}
          pill—they inspect standardized{" "}
          <code className="font-mono-tabular">IPTC DigitalSourceType</code> values and{" "}
          <code className="font-mono-tabular">C2PA JUMBF</code> containers attached by Photoshop,
          Firefly, Gemini, or ChatGPT. Audit any JPEG, PNG, or WebP offline in the{" "}
          <Link href="/metadata-inspector" className="font-semibold text-[#2563EB] hover:underline">
            Free C2PA &amp; EXIF Inspector
          </Link>{" "}
          and scrub every provenance chunk before uploading.
        </>
      }
      tableTitle="Metadata Fields That Trigger Social Platform AI Labels"
      tableColumns={["Metadata Standard", "Container Segment", "Trigger Value", "Platform Behavior"]}
      tableRows={[
        [
          "IPTC DigitalSourceType",
          "APP13 IPTC / APP1 XMP",
          "trainedAlgorithmicMedia / compositeWithTrainedAlgorithmicMedia",
          "Instagram, Threads & Facebook attach AI Info badge",
        ],
        [
          "C2PA Content Credentials",
          "JPEG APP11 (JUMBF) / PNG caBX",
          "OpenAI / Google / Adobe GenAI action assertions",
          "LinkedIn CR badge & Meta auto-disclosure label",
        ],
        [
          "Adobe Firefly XMP",
          "APP1 XMP Packet",
          "xmp:CreatorTool + photoshop:History Gen Fill actions",
          "Even minor Generative Fill object removal triggers label",
        ],
        [
          "Gemini / Imagen EXIF Credits",
          "APP1 IPTC Credit / XMP",
          "Made with Google AI / DigitalSourceType",
          "Triggers AI disclosure tag even when cropped",
        ],
      ]}
      sections={[
        {
          heading: "1. Why Even Non-AI Camera Photos Get Tagged 'AI Info'",
          paragraphs: [
            <>
              Photographers frequently notice Instagram labeling real DSLR or iPhone photos as{" "}
              <em>&ldquo;AI Info&rdquo;</em> after touching up a stray cable with Adobe Generative
              Expand or Lightroom AI Denoise. Adobe writes{" "}
              <code className="font-mono-tabular">compositeWithTrainedAlgorithmicMedia</code> and
              Content Credentials straight into the JPEG{" "}
              <code className="font-mono-tabular">APP1</code> and{" "}
              <code className="font-mono-tabular">APP11</code> segments.
            </>,
            <>
              Cropping inside a mobile gallery or renaming the exported file preserves those APP
              segments intact, so Instagram&apos;s ingest parser still finds the flag immediately
              on upload.
            </>,
          ],
        },
        {
          heading: "2. How Clean Pixel Decoding Strips Every Provenance Tag",
          paragraphs: [
            <>
              Instead of guessing with screenshot re-compression (which degrades color and detail),
              decoding raw RGB pixel channels into a fresh sRGB buffer and dropping every ancestor{" "}
              <code className="font-mono-tabular">APP1</code>,{" "}
              <code className="font-mono-tabular">APP11</code>,{" "}
              <code className="font-mono-tabular">APP13</code>, and PNG text/caBX block removes
              all inspectable AI disclosure triggers in one pass.
            </>,
            <>
              You can verify the exact chunks inside your image right now with zero server upload
              using our{" "}
              <Link href="/metadata-inspector" className="font-semibold text-[#2563EB] hover:underline">
                Free AI Metadata &amp; C2PA Inspector
              </Link>
              , or scrub photos cleanly inside the{" "}
              <Link href="/ai-image-remover" className="font-semibold text-[#2563EB] hover:underline">
                Image C2PA &amp; EXIF Remover
              </Link>
              .
            </>,
          ],
        },
      ]}
      limitsBody={
        <>
          Removing IPTC <code className="font-mono-tabular">DigitalSourceType</code>, XMP Creator
          histories, and C2PA JUMBF boxes eliminates every metadata-triggered AI disclosure label.
          However, platforms may still evaluate imperceptible pixel watermarks (such as Google
          SynthID) or account behavior independently.
        </>
      }
      relatedLinks={[
        { href: "/metadata-inspector", label: "Inspect Instagram AI Info Tags Free" },
        { href: "/gemini-watermark-remover", label: "Clean Gemini Corner Logo & EXIF" },
        { href: "/guides/does-stripping-exif-remove-synthid", label: "Next: EXIF Scrubbing vs SynthID →" },
      ]}
      primaryCta={{
        href: "/ai-image-remover",
        label: "Strip Image C2PA & EXIF Free",
      }}
    />
  );
}
