import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Minus, ShieldCheck } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  buildBreadcrumbListJsonLd,
  getSiteUrl,
  ROUTE_LAST_MODIFIED,
  SITE_NAME,
} from "@/lib/seo";

const TITLE = "Compare AI Media Cleaning Tools";
const DESCRIPTION =
  "Side-by-side comparison of AI Content Remover against screenshot crops, basic EXIF viewers, and text-only rewriters across images, reels, audio, and resumes.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/compare" },
};

const COMPARE_ROWS = [
  {
    feature: "Strips EXIF, XMP, PNG tEXt & C2PA JUMBF",
    acr: "Yes (all in one export)",
    exifTool: "Metadata only",
    cropBlur: "Partial (often leaves PNG chunks)",
  },
  {
    feature: "Visible Corner Watermark Removal (Gemini / Reels)",
    acr: "Onion-Peel Smart Fill + Optional FAL Neural + Dual-Corner Video Delogo",
    exifTool: "No",
    cropBlur: "Destructive cropping or blurry box",
  },
  {
    feature: "Video SEI NAL & QuickTime Atom Cleaning + 4K 60fps",
    acr: "Yes (FFmpeg bitstream + container + 4K Boost)",
    exifTool: "Limited metadata only",
    cropBlur: "No",
  },
  {
    feature: "Docs, Resumes & PPTX Unicode / w:rsid / PieceInfo",
    acr: "Yes (PDF, DOCX, PPTX + Instant Text Cleaner)",
    exifTool: "No Unicode/w:rsid scrubbing",
    cropBlur: "No",
  },
  {
    feature: "Inspectable Before/After Diff & Proof Certificate JSON",
    acr: "Yes (Live Slider + Downloadable Proof JSON)",
    exifTool: "CLI text output only",
    cropBlur: "No proof",
  },
  {
    feature: "Transparent Claims Policy",
    acr: "Honest: removes metadata, corner overlays & Unicode signatures; never fakes external AI detectors",
    exifTool: "Technical only",
    cropBlur: "Often overpromises",
  },
];

const COMPARE_FAQS = [
  {
    question: "Why doesn't screenshotting an AI image cleanly remove all detection clues?",
    answer:
      "Screenshots lower image sharpness, clip color depth, and strip EXIF/C2PA fields inconsistently depending on the OS app, without repairing visible corner badges or inspecting video SEI bitstreams and document XML revision trails.",
  },
  {
    question: "How is AI Content Remover different from ExifTool alone?",
    answer:
      "ExifTool handles metadata tags on individual files via command line, whereas AI Content Remover combines deterministic pixel re-encoding, corner watermark reconstruction, FFmpeg H.264/HEVC SEI bitstream filtering, audio container rewashing, Unicode/w:rsid document hygiene, and live Before/After verification in one studio.",
  },
  {
    question: "Can scrubbing headers guarantee passing every external AI detector?",
    answer:
      "No. File-level scrubbing reliably eliminates inspectable EXIF, XMP, C2PA, SEI, ID3, Unicode zero-width characters, and corner marks, while external neural detectors analyze statistical pixel/prose distribution independently.",
  },
];

export default function ComparePage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "Compare Tools", path: "/compare" },
      ]),
      {
        "@type": "WebPage",
        name: `${TITLE} | ${SITE_NAME}`,
        url: `${siteUrl}/compare`,
        dateModified: ROUTE_LAST_MODIFIED.compare,
        description: DESCRIPTION,
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      {
        "@type": "ItemList",
        name: "AI Media Cleaning Approaches Compared",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "AI Content Remover Full-Stack Studio", url: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: "CLI Metadata Viewers (Tags Only)" },
          { "@type": "ListItem", position: 3, name: "Screenshot & Destructive Crop Tools" },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: COMPARE_FAQS.map((item) => ({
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

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 p-4 sm:p-6 sm:py-10">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Compare Tools" }]} />

        <header className="liquid-glass-card rounded-2xl border border-slate-200 p-6 sm:p-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#2563EB]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Honest Engineering Comparison</span>
          </div>
          <h1 className="font-display mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            How AI CONTENT REMOVER Compares
          </h1>
          <p className="text-pretty-body mt-2.5 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            Compare full-stack media sanitization (C2PA, EXIF, SEI, Unicode, audio tags, and
            directional corner watermark removal) against single-purpose scripts or destructive
            cropping across images, reels, audio, and resumes.
          </p>
        </header>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3.5">Capability</th>
                  <th className="px-4 py-3.5 text-[#2563EB]">AI CONTENT REMOVER</th>
                  <th className="px-4 py-3.5">CLI Metadata Viewers</th>
                  <th className="px-4 py-3.5">Screenshot / Crop Tools</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {COMPARE_ROWS.map((row) => (
                  <tr key={row.feature}>
                    <td className="px-4 py-3.5 font-semibold text-slate-900">{row.feature}</td>
                    <td className="px-4 py-3.5 font-medium text-emerald-800">
                      <span className="inline-flex items-start gap-1.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{row.acr}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{row.exifTool}</td>
                    <td className="px-4 py-3.5 text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Minus className="h-3 w-3 shrink-0" />
                        <span>{row.cropBlur}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {COMPARE_FAQS.map((faq) => (
            <article
              key={faq.question}
              className="rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-xs"
            >
              <h2 className="font-display text-sm font-bold text-slate-900">{faq.question}</h2>
              <p className="mt-2 leading-relaxed text-slate-600">{faq.answer}</p>
            </article>
          ))}
        </section>

        <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-xs text-amber-950">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Independent Benchmarks &amp; Creator Case Studies
          </h2>
          <p className="mt-1.5 leading-relaxed">
            [User case study &amp; reproducible benchmark placeholder — add real before/after
            metadata dumps, verified creator quotes, and workflow timings once collected. We publish
            only reproducible file metrics rather than invented reviews.]
          </p>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-6">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Try Guest Trial or Instant Text Cleaner Right Now
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Starter is ₹89 (~$0.96/mo) and Pro Unlimited is ₹249 (~$2.69/mo) via YouPI-PG UPI,
              Razorpay, or Stripe.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Open Workbench
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/billing"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              See Plans
            </Link>
          </div>
        </section>

        <footer className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-5 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">Explore Specific Tools:</span>
          <Link href="/gemini-watermark-remover" className="hover:text-[#2563EB] hover:underline">
            Gemini Watermark Remover
          </Link>
          <Link href="/ai-video-cleaner" className="hover:text-[#2563EB] hover:underline">
            Video &amp; SEI Cleaner
          </Link>
          <Link href="/resume-pdf-ai-remover" className="hover:text-[#2563EB] hover:underline">
            Resume &amp; PDF Cleaner
          </Link>
          <Link href="/guides" className="hover:text-[#2563EB] hover:underline">
            Technical Guides
          </Link>
          <Link href="/developers" className="hover:text-[#2563EB] hover:underline">
            Developer API
          </Link>
        </footer>
      </main>
    </div>
  );
}
