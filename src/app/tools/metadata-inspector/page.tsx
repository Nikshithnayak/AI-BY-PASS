import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { MetadataInspectorClient } from "@/components/MetadataInspectorClient";
import { buildBreadcrumbListJsonLd, getSiteUrl } from "@/lib/seo";

const TITLE = "Browser PNG Chunk & Unicode Scrubber";
const DESCRIPTION =
  "Scan PNG ComfyUI prompts, JPEG EXIF/C2PA boxes, and invisible zero-width Unicode characters locally in your browser without uploading files to any server.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/tools/metadata-inspector" },
};

const INSPECTOR_FAQS = [
  {
    question: "Does this metadata inspector upload my photos or text to any server?",
    answer:
      "No. Both the binary image chunk parser (PNG/JPEG/WebP) and the Unicode watermark scanner execute 100% locally in your browser using JavaScript typed arrays. Nothing leaves your device.",
  },
  {
    question: "What metadata markers can it detect inside PNG, JPEG, and WebP files?",
    answer:
      "It inspects PNG tEXt, iTXt, zTXt, eXIf, and caBX/c2pa chunks (used by ComfyUI, Automatic1111, and provenance tools), JPEG APP1 EXIF/XMP, APP11 JUMBF/C2PA boxes, IPTC APP13, COM comments, and WebP RIFF EXIF/XMP chunks.",
  },
  {
    question: "How do I strip found metadata, SEI atoms, or corner watermarks after inspecting?",
    answer:
      "Open the AI Content Remover Studio Workbench to run one-click C2PA/EXIF pixel scrubbing, corner Gemini/Reels watermark removal, FFmpeg H.264 SEI bitstream filtering, and DOCX/PDF cleaning.",
  },
];

export default function MetadataInspectorPage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "Free Tools", path: "/tools/metadata-inspector" },
      ]),
      {
        "@type": "WebApplication",
        name: TITLE,
        url: `${siteUrl}/tools/metadata-inspector`,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any (Web Browser)",
        description: DESCRIPTION,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        provider: { "@id": `${siteUrl}/#organization` },
      },
      {
        "@type": "FAQPage",
        mainEntity: INSPECTOR_FAQS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer },
        })),
      },
    ],
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <StudioBar />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-8 p-4 sm:p-6 sm:py-10">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Free Metadata & Unicode Inspector" },
          ]}
        />

        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <p className="text-xs font-medium text-[#2563EB]">
            Zero-Login Local Browser Tool
          </p>
          <h1 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            AI Metadata, C2PA Chunk &amp; Unicode Inspector + Cleaner
          </h1>
          <p className="text-pretty-body mt-3 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            Inspect whether a PNG, JPEG, or WebP file carries embedded ComfyUI prompts, EXIF
            serials, XMP tags, or JUMBF/C2PA boxes—then strip every metadata chunk cleanly in your
            browser without uploading anything, or scrub invisible Unicode markers from text.
          </p>
        </header>

        <MetadataInspectorClient />

        <section className="rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
          <h2 className="font-display text-base font-bold text-slate-900">
            How Header &amp; Unicode Inspection Protects Your Workflow
          </h2>
          <p className="mt-2 leading-relaxed text-slate-600">
            Most desktop viewers and messaging apps hide ancillary file segments from view. PNG
            generators store entire JSON prompt graphs inside <code className="font-mono-tabular">tEXt</code>{" "}
            or <code className="font-mono-tabular">iTXt</code> blocks; JPEGs and WebPs embed C2PA
            cryptographic manifests inside <code className="font-mono-tabular">APP11</code> JUMBF
            segments and XMP packets; and pasted AI drafts sometimes contain invisible zero-width
            codepoints (<code className="font-mono-tabular">U+200B</code>,{" "}
            <code className="font-mono-tabular">U+FEFF</code>,{" "}
            <code className="font-mono-tabular">U+E0000</code>). Inspecting your file before
            removing metadata confirms exactly which signals exist and lets you verify a clean
            export afterward.
          </p>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {INSPECTOR_FAQS.map((faq) => (
            <article
              key={faq.question}
              className="rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-xs"
            >
              <h2 className="font-display text-sm font-bold text-slate-900">{faq.question}</h2>
              <p className="mt-2 leading-relaxed text-slate-600">{faq.answer}</p>
            </article>
          ))}
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-6">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Need Unified Video C2PA Inspection, Copyable JSON Report, or Gemini Logo Cleanup?
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Inspect both photos &amp; videos with JSON export in our unified inspector, or strip
              hidden headers and corner marks cleanly.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/metadata-inspector"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-4 py-2 text-xs font-semibold text-[#2563EB] hover:bg-blue-50"
            >
              Open Photo + Video C2PA Inspector
            </Link>
            <Link
              href="/ai-image-remover"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Strip Image C2PA &amp; EXIF Tags
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        <footer className="flex flex-wrap items-center gap-4 border-t border-slate-200 pt-5 text-xs text-slate-500">
          <Link href="/tools/unicode-text-cleaner" className="hover:text-[#2563EB] hover:underline">
            Unicode Text Cleaner
          </Link>
          <Link href="/tools/video-metadata-checker" className="hover:text-[#2563EB] hover:underline">
            Video Metadata Checker
          </Link>
          <Link href="/ai-image-remover" className="hover:text-[#2563EB] hover:underline">
            Image AI Remover
          </Link>
          <Link href="/gemini-watermark-remover" className="hover:text-[#2563EB] hover:underline">
            Gemini Watermark Remover
          </Link>
          <Link href="/guides/strip-c2pa-exif-ai-metadata" className="hover:text-[#2563EB] hover:underline">
            C2PA &amp; SEI Engineering Guide
          </Link>
          <Link href="/compare" className="hover:text-[#2563EB] hover:underline">
            Compare Tools
          </Link>
        </footer>
      </main>
    </div>
  );
}
