import type { Metadata } from "next";
import Link from "next/link";
import { TechnicalGuideLayout } from "@/components/TechnicalGuideLayout";
import { buildPageMetadata, TECHNICAL_GUIDES } from "@/lib/seo";

const SLUG = "remove-instagram-ai-info-label";
const GUIDE = TECHNICAL_GUIDES.find((g) => g.slug === SLUG)!;

export const metadata: Metadata = buildPageMetadata({
  title: GUIDE.metaTitle,
  description: GUIDE.metaDescription,
  path: `/guides/${SLUG}`,
  ogType: "article",
});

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
          Meta and Instagram do not rely on guesswork for the{" "}
          <strong>&ldquo;AI Info&rdquo;</strong> pill. Instead, they read{" "}
          <code className="font-mono-tabular">IPTC DigitalSourceType</code> fields and{" "}
          <code className="font-mono-tabular">C2PA</code> provenance boxes saved by Photoshop,
          Gemini, or ChatGPT. Audit any image locally in our{" "}
          <Link href="/tools/metadata-inspector" className="font-semibold text-[#2563EB] hover:underline">
            Free C2PA &amp; EXIF Inspector
          </Link>{" "}
          before posting.
        </>
      }
      tableTitle="Metadata Fields That Trigger Social AI Labels"
      tableColumns={["Standard", "File Segment", "Trigger Value", "Platform Behavior"]}
      tableRows={[
        [
          "IPTC DigitalSourceType.",
          "APP13 IPTC / XMP.",
          "trainedAlgorithmicMedia.",
          "Instagram and Threads show the AI Info pill.",
        ],
        [
          "C2PA Content Credentials.",
          "JPEG APP11 / PNG caBX.",
          "OpenAI, Google, or Adobe actions.",
          "LinkedIn and Meta add an auto-disclosure tag.",
        ],
        [
          "Adobe Firefly XMP.",
          "APP1 XMP Packet.",
          "xmp:CreatorTool and Gen Fill history.",
          "Even small Generative Fill edits add the tag.",
        ],
        [
          "Gemini EXIF Credits.",
          "APP1 IPTC / XMP.",
          "Made with Google AI field.",
          "Label stays active even after basic crops.",
        ],
      ]}
      sections={[
        {
          heading: "1. Why Camera Photos Still Get Tagged 'AI Info'",
          paragraphs: [
            <>
              Real DSLR or iPhone photos often trigger the Instagram{" "}
              <em>&ldquo;AI Info&rdquo;</em> pill after minor edits. Removing a stray wire with
              Adobe Generative Expand or Lightroom AI Denoise writes{" "}
              <code className="font-mono-tabular">compositeWithTrainedAlgorithmicMedia</code>{" "}
              into JPEG headers.
            </>,
            <>
              Simple phone gallery crops and file renames keep those JPEG segments intact. As a
              result, Instagram&apos;s upload parser reads the exact same flag right away.
            </>,
          ],
        },
        {
          heading: "2. How Clean Pixel Decoding Strips Every Tag",
          paragraphs: [
            <>
              Screenshots crush sharpness and color depth. Instead, decoding raw pixels into a clean
              sRGB buffer drops every <code className="font-mono-tabular">APP1</code>,{" "}
              <code className="font-mono-tabular">APP11</code>,{" "}
              <code className="font-mono-tabular">APP13</code>, and PNG text chunk at once.
            </>,
            <>
              Check any image locally in milliseconds with our{" "}
              <Link href="/tools/metadata-inspector" className="font-semibold text-[#2563EB] hover:underline">
                Free AI Metadata &amp; C2PA Inspector
              </Link>
              . Then export a clean file inside the{" "}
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
          Clearing IPTC fields, XMP histories, and C2PA boxes removes every header-based AI
          badge. Still, platforms may run separate visual pixel checks (like Google SynthID) on
          their own.
        </>
      }
      relatedLinks={[
        { href: "/tools/metadata-inspector", label: "Inspect Instagram AI Info Tags Free" },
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
