import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { StudioBar } from "@/components/StudioBar";
import { VideoMetadataCheckerClient } from "@/components/VideoMetadataCheckerClient";
import { buildBreadcrumbListJsonLd, buildPageMetadata, getSiteUrl } from "@/lib/seo";

const TITLE = "MP4, MOV & WebM Atom Checker";
const DESCRIPTION =
  "Scan MP4, MOV, and WebM header atoms locally for QuickTime GPS tags, C2PA UUID boxes, and Sora or FFmpeg encoder strings cleanly.";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/tools/video-metadata-checker",
});

const VIDEO_CHECKER_FAQS = [
  {
    question: "How does this inspect big MP4 clips with zero upload?",
    answer:
      "Your browser slices only the header and tail atom ranges using File.slice. It parses moov, udta, meta, and c2pa boxes right in local RAM. Video frames never leave your device.",
  },
  {
    question: "Can browser checks read H.264/HEVC SEI frame units?",
    answer:
      "Header slicing flags container boxes and muxer strings right away. To scrub frame-level SEI units, remove corner watermarks, or boost clips to 4K 60fps, run a clean job in the Studio.",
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

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-xs">
            <h2 className="font-display text-sm font-bold text-slate-900">
              1. Reads ISO BMFF &amp; WebM Headers
            </h2>
            <p className="mt-1.5 leading-relaxed text-slate-600">
              Drop any MP4, MOV, or WebM clip. The script scans top-level atom boxes like{" "}
              <code className="font-mono-tabular">moov</code>,{" "}
              <code className="font-mono-tabular">udta</code>, and{" "}
              <code className="font-mono-tabular">meta</code> in milliseconds. Even a 2 GB file
              opens right away because it reads byte ranges locally.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-xs">
            <h2 className="font-display text-sm font-bold text-slate-900">
              2. Spots C2PA &amp; GPS Location Tags
            </h2>
            <p className="mt-1.5 leading-relaxed text-slate-600">
              Many reels save hidden coordinates in{" "}
              <code className="font-mono-tabular">com.apple.quicktime.location</code>. AI
              generators also attach signed <code className="font-mono-tabular">uuid/c2pa</code>{" "}
              boxes and tool names like Sora, Veo, Runway, or Lavf. Check every detected field
              before posting online.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-xs">
            <h2 className="font-display text-sm font-bold text-slate-900">
              3. Strip Found Atoms Cleanly
            </h2>
            <p className="mt-1.5 leading-relaxed text-slate-600">
              If your file shows encoder strings or provenance boxes, open our{" "}
              <Link href="/ai-video-cleaner" className="font-semibold text-[#2563EB] hover:underline">
                Video AI Cleaner
              </Link>
              . It clears QuickTime metadata, scrubs frame-level SEI units, and lets you erase
              corner watermarks cleanly in one pass.
            </p>
          </div>
        </section>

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
