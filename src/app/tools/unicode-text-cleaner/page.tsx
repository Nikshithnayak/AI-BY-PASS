import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { StudioBar } from "@/components/StudioBar";
import { UnicodeTextCleanerClient } from "@/components/UnicodeTextCleanerClient";
import { buildBreadcrumbListJsonLd, getSiteUrl } from "@/lib/seo";

const TITLE = "Free Zero-Width Unicode & Homoglyph Text Cleaner";
const DESCRIPTION =
  "Detect and remove invisible ChatGPT, Claude, and Gemini zero-width spaces (U+200B), Unicode Tag blocks (U+E0000), and Cyrillic homoglyphs privately in your browser.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/tools/unicode-text-cleaner" },
};

const UNICODE_FAQS = [
  {
    question: "Does this Unicode text cleaner send my text to an external API?",
    answer:
      "No. Every regex check, Unicode Tag inspection, and Cyrillic-to-ASCII homoglyph replacement runs strictly inside JavaScript browser memory on your device.",
  },
  {
    question: "Which hidden characters can trigger formatting or plagiarism flags?",
    answer:
      "Zero-width spaces (U+200B), zero-width joiners (U+200D), soft hyphens (U+00AD), BOM markers (U+FEFF), invisible Tag block sequences (U+E0000), and mixed-script Cyrillic lookalikes like о or а.",
  },
];

export default function UnicodeTextCleanerPage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "Metadata Inspector", path: "/tools/metadata-inspector" },
        { name: "Unicode Text Cleaner", path: "/tools/unicode-text-cleaner" },
      ]),
      {
        "@type": "WebApplication",
        name: TITLE,
        url: `${siteUrl}/tools/unicode-text-cleaner`,
        applicationCategory: "UtilitiesApplication",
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
        mainEntity: UNICODE_FAQS.map((item) => ({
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
            { label: "Unicode Text Cleaner" },
          ]}
        />

        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <p className="text-xs font-medium text-[#2563EB]">
            Zero-Login Local Browser Tool
          </p>
          <h1 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Invisible AI Text Watermark &amp; Homoglyph Cleaner
          </h1>
          <p className="text-pretty-body mt-3 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            Paste drafted articles, resumes, or prompts to strip non-printing zero-width markers,
            Unicode Tag characters, and Cyrillic lookalike substitutions instantly without sending text
            over the network.
          </p>
        </header>

        <UnicodeTextCleanerClient />

        <section className="grid gap-4 md:grid-cols-2">
          {UNICODE_FAQS.map((faq) => (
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
            <Link href="/tools/video-metadata-checker" className="hover:text-[#2563EB] hover:underline">
              Video Metadata Checker
            </Link>
            <Link
              href="/guides/clean-ai-watermarks-pdf-resumes-audio"
              className="hover:text-[#2563EB] hover:underline"
            >
              Unicode &amp; Audio AI Guide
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
