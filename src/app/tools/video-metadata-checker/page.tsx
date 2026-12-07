import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { StudioBar } from "@/components/StudioBar";
import { VideoMetadataCheckerClient } from "@/components/VideoMetadataCheckerClient";
import { buildBreadcrumbListJsonLd, getSiteUrl } from "@/lib/seo";

const TITLE = "Free Browser MP4, MOV & WebM AI Metadata Checker";
const DESCRIPTION =
  "Inspect MP4, MOV, and WebM video header and tail atoms locally in your browser for QuickTime location tags, C2PA UUID boxes, and Sora/Veo/Lavf encoder markers with zero upload.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/tools/video-metadata-checker" },
};

const VIDEO_CHECKER_FAQS = [
  {
    question: "How does this tool inspect large MP4 files without uploading?",
    answer:
      "Your browser slices only the container header and tail atom ranges using the File.slice API, parsing moov, udta, meta, and uuid/c2pa boxes directly in local memory.",
  },
  {
    question: "Can a browser header check see H.264/HEVC SEI NAL units deep inside frames?",
    answer:
      "Header slicing catches container atoms and muxer strings immediately. To strip frame-level SEI user_data NALUs, corner logos, or boost clarity to 4K 60fps, process the clip in the AI Content Remover Studio.",
  },
];

export default function VideoMetadataCheckerPage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "Metadata Inspector", path: "/tools/metadata-inspector" },
        { name: "Video Metadata Checker", path: "/tools/video-metadata-checker" },
      ]),
      {
        "@type": "WebApplication",
        name: TITLE,
        url: `${siteUrl}/tools/video-metadata-checker`,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Any (Web Browser)",
        description: DESCRIPTION,
        isPartOf: { "@id": `${siteUrl}/#website` },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        provider: { "@id": `${siteUrl}/#organization` },
      },
      {
        "@type": "FAQPage",
        mainEntity: VIDEO_CHECKER_FAQS.map((item) => ({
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
            { label: "Inspector Tools", href: "/tools/metadata-inspector" },
            { label: "Video Metadata Checker" },
          ]}
        />

        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <p className="text-xs font-medium text-[#2563EB]">
            Zero-Login Local Video Forensics
          </p>
          <h1 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            MP4, MOV &amp; WebM AI Container &amp; Atom Checker
          </h1>
          <p className="text-pretty-body mt-3 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            Verify whether a reel or AI video still carries QuickTime GPS tags, custom{" "}
            <code className="font-mono-tabular">c2pa</code>/<code className="font-mono-tabular">uuid</code>{" "}
            provenance boxes, or encoder signatures right inside your browser before publishing.
          </p>
        </header>

        <VideoMetadataCheckerClient />

        <section className="grid gap-4 md:grid-cols-2">
          {VIDEO_CHECKER_FAQS.map((faq) => (
            <article
              key={faq.question}
              className="rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-xs"
            >
              <h2 className="font-display text-sm font-bold text-slate-900">{faq.question}</h2>
              <p className="mt-2 leading-relaxed text-slate-600">{faq.answer}</p>
            </article>
          ))}
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/tools/metadata-inspector" className="hover:text-[#2563EB] hover:underline">
              Image C2PA &amp; EXIF Scrubber
            </Link>
            <Link href="/tools/unicode-text-cleaner" className="hover:text-[#2563EB] hover:underline">
              Unicode Text Cleaner
            </Link>
            <Link
              href="/reels-sora-veo-kling-cleaner"
              className="hover:text-[#2563EB] hover:underline"
            >
              Reels / Sora / Veo Cleaner
            </Link>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
          >
            Open Full Studio
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </footer>
      </main>
    </div>
  );
}
