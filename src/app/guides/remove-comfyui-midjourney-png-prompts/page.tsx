import type { Metadata } from "next";
import Link from "next/link";
import { TechnicalGuideLayout } from "@/components/TechnicalGuideLayout";
import { TECHNICAL_GUIDES } from "@/lib/seo";

const SLUG = "remove-comfyui-midjourney-png-prompts";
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

export default function RemoveComfyuiPngPromptsGuidePage() {
  return (
    <TechnicalGuideLayout
      slug={SLUG}
      breadcrumbLabel="Remove ComfyUI & Midjourney PNG Prompts"
      title={GUIDE.title}
      description={GUIDE.metaDescription}
      publishedAt={GUIDE.publishedAt}
      updatedAt={GUIDE.updatedAt}
      summary={
        <>
          AI image interfaces like <strong>ComfyUI</strong>, <strong>Automatic1111</strong>, and{" "}
          <strong>InvokeAI</strong> embed complete positive/negative prompts, LoRA paths, model
          hashes, and serialized node JSON straight inside ancillary PNG{" "}
          <code className="font-mono-tabular">tEXt</code>,{" "}
          <code className="font-mono-tabular">zTXt</code>, and{" "}
          <code className="font-mono-tabular">iTXt</code> chunks. Standard Windows/macOS photo
          viewers hide these chunks, but anyone inspecting headers reads every word cleanly.
        </>
      }
      tableTitle="PNG Ancillary Chunks Used by AI Image Generators"
      tableColumns={["PNG Chunk Type", "Key / Identifier", "Embedded Data", "Sanitization Approach"]}
      tableRows={[
        [
          "tEXt",
          "prompt / workflow",
          "ComfyUI node graph JSON, custom nodes & input seeds",
          "Decode image data only; drop all non-critical tEXt chunks",
        ],
        [
          "tEXt / iTXt",
          "parameters",
          "Automatic1111 / Forge prompt, Steps, Sampler, CFG & Checkpoint hash",
          "Fresh sRGB canvas or Sharp re-encode discarding parameters key",
        ],
        [
          "iTXt / zTXt",
          "XML:com.adobe.xmp / Description",
          "Midjourney Job IDs, Discord prompt strings & Firefly XMP",
          "Clear compressed deflate text blocks & XMP packets",
        ],
        [
          "caBX / eXIf",
          "JUMBF / IFD0",
          "ChatGPT / OpenAI C2PA signature & synthetic software string",
          "Remove provenance boxes cleanly into a bare PNG/JPG/WebP",
        ],
      ]}
      sections={[
        {
          heading: "1. Why File Size Spikes & Leaks Proprietary Prompts",
          paragraphs: [
            <>
              A complex ComfyUI workflow JSON stored inside a{" "}
              <code className="font-mono-tabular">tEXt</code> chunk frequently adds 40 KB to 500 KB
              of plain text after <code className="font-mono-tabular">IHDR</code> and before pixel{" "}
              <code className="font-mono-tabular">IDAT</code>. Even converting a file in careless
              utilities or saving under PNG without metadata stripping often forwards{" "}
              <code className="font-mono-tabular">tEXt</code> and{" "}
              <code className="font-mono-tabular">iTXt</code> keywords intact.
            </>,
            <>
              You can audit any PNG locally in seconds without uploading it anywhere using the{" "}
              <Link href="/metadata-inspector" className="font-semibold text-[#2563EB] hover:underline">
                Free Browser Metadata &amp; PNG Chunk Inspector
              </Link>
              —every <code className="font-mono-tabular">tEXt</code>,{" "}
              <code className="font-mono-tabular">zTXt</code>, and{" "}
              <code className="font-mono-tabular">caBX</code> block appears verbatim in the
              copyable JSON report.
            </>,
          ],
        },
        {
          heading: "2. Clean Conversion to WebP, JPEG, or Clean PNG Without Prompt Bloat",
          paragraphs: [
            <>
              If you publish artwork on portfolios, shops, or client deliveries, re-decoding pixels
              into clean PNG or lightweight WebP removes 100% of{" "}
              <code className="font-mono-tabular">workflow</code> /{" "}
              <code className="font-mono-tabular">parameters</code> keys while shrinking transfer
              sizes dramatically.
            </>,
            <>
              Use our{" "}
              <Link href="/ai-image-remover" className="font-semibold text-[#2563EB] hover:underline">
                Free Image AI Metadata &amp; Prompt Remover
              </Link>{" "}
              for instant batch cleaning, or cross-convert straight to MP4 Reels in{" "}
              <Link href="/media-converter" className="font-semibold text-[#2563EB] hover:underline">
                Clean &amp; Convert AI Images &amp; Video
              </Link>
              .
            </>,
          ],
        },
      ]}
      limitsBody={
        <>
          Dropping PNG <code className="font-mono-tabular">tEXt</code>,{" "}
          <code className="font-mono-tabular">iTXt</code>, <code className="font-mono-tabular">zTXt</code>,
          and <code className="font-mono-tabular">caBX</code> chunks guarantees zero prompt text or
          workflow JSON remains inside the file binary. Pixel-level watermarks (if embedded by a
          model provider) require understanding pixel vs metadata boundaries separately.
        </>
      }
      relatedLinks={[
        { href: "/metadata-inspector", label: "Scan PNG Prompt Chunks Locally" },
        { href: "/guides/remove-instagram-ai-info-label", label: "Remove Instagram AI Info Label" },
        { href: "/guides/strip-c2pa-exif-ai-metadata", label: "Full C2PA & Container Breakdown" },
      ]}
      primaryCta={{
        href: "/ai-image-remover",
        label: "Strip ComfyUI PNG Prompts Free",
      }}
    />
  );
}
