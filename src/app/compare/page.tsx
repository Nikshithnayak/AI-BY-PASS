import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Minus } from "lucide-react";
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
  "Side-by-side comparison of AI Content Remover against browser-only C2PA strippers, visual watermark removers, CLI ExifTool, and screenshot crops.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/compare" },
};

const COMPARE_ROWS = [
  {
    feature: "Strips EXIF, XMP, PNG tEXt & C2PA JUMBF",
    acr: "Yes (all in one export + browser inspector)",
    c2paTool: "Yes (client-side metadata strip)",
    exifTool: "Metadata only (CLI)",
    cropBlur: "Partial (often keeps PNG chunks)",
  },
  {
    feature: "Visible Corner Watermark Removal (Gemini / Reels)",
    acr: "Onion-Peel Smart Fill + Optional Neural + Video Delogo",
    c2paTool: "No pixel repair",
    exifTool: "No pixel repair",
    cropBlur: "Crops composition or blurs corner",
  },
  {
    feature: "Video SEI NAL & QuickTime Atom Cleaning + 4K 60fps",
    acr: "Yes (FFmpeg bitstream + container + 4K Boost)",
    c2paTool: "Mostly image-only",
    exifTool: "Read-mostly / no bitstream filter",
    cropBlur: "No",
  },
  {
    feature: "Audio AI Tags (ElevenLabs / Suno / ID3 / Vorbis)",
    acr: "Yes (tag strip + >18.5 kHz spectral attenuation)",
    c2paTool: "No",
    exifTool: "Metadata read/limited write",
    cropBlur: "No",
  },
  {
    feature: "Docs, Resumes & PPTX Unicode / w:rsid / PieceInfo",
    acr: "Yes (PDF, DOCX, PPTX + ATS check + Text Cleaner)",
    c2paTool: "No Unicode/w:rsid scrubbing",
    exifTool: "PDF/XMP metadata only",
    cropBlur: "No",
  },
  {
    feature: "Inspectable Before/After Diff & Proof Certificate JSON",
    acr: "Yes (Live Slider + Downloadable Proof JSON)",
    c2paTool: "Usually inspect-only or strip-only",
    exifTool: "CLI text dump only",
    cropBlur: "No proof",
  },
  {
    feature: "Transparent Claims Policy",
    acr: "Removes container tags, corner marks & Unicode hints cleanly",
    c2paTool: "Metadata scope only",
    exifTool: "Technical reference",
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
        dateModified: "2026-12-03",
        description: DESCRIPTION,
        isPartOf: { "@id": `${siteUrl}/#website` },
        publisher: { "@id": `${siteUrl}/#organization` },
      },
      {
        "@type": "ItemList",
        name: "AI Media Cleaning Approaches Compared",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "AI Content Remover Full-Stack Studio", url: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: "Browser-Only C2PA / Metadata Scrubbers" },
          { "@type": "ListItem", position: 3, name: "CLI Metadata Viewers (Tags Only)" },
          { "@type": "ListItem", position: 4, name: "Screenshot & Destructive Crop Tools" },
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

        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <p className="text-xs font-medium text-[#2563EB]">
            Engineering Capability Comparison
          </p>
          <h1 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            How AI CONTENT REMOVER Compares
          </h1>
          <p className="text-pretty-body mt-2.5 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            Compare multi-format container sanitization (C2PA, EXIF, SEI, Unicode, audio tags, and
            directional corner watermark removal) against single-purpose metadata strippers, CLI scripts,
            and screenshot cropping.
          </p>
        </header>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3.5">Capability</th>
                  <th className="px-4 py-3.5 text-[#2563EB]">AI CONTENT REMOVER</th>
                  <th className="px-4 py-3.5">Browser C2PA Strippers</th>
                  <th className="px-4 py-3.5">CLI ExifTool</th>
                  <th className="px-4 py-3.5">Screenshots / Crops</th>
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
                    <td className="px-4 py-3.5 text-slate-600">{row.c2paTool}</td>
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

        <section className="rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Verify Scrubbed Exports Independently on Your Own Machine
          </h2>
          <p className="mt-1.5 leading-relaxed text-slate-600">
            Rather than relying on score estimates, check any downloaded image, video, or audio file
            directly in our{" "}
            <Link href="/tools/metadata-inspector" className="font-semibold text-[#2563EB] hover:underline">
              Zero-Upload Browser Inspector
            </Link>{" "}
            or with standard local inspection utilities:
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">1. Images (PNG / JPG / WebP)</p>
              <code className="font-mono-tabular mt-1.5 block text-[11px] text-slate-600">
                exiftool -a -u -g1 clean.png
              </code>
              <p className="mt-1 text-[11px] text-slate-500">
                Confirms zero <code className="font-mono-tabular">tEXt</code> prompt graphs, EXIF serials,
                or JUMBF C2PA boxes remain.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">2. Video (MP4 / MOV / WebM)</p>
              <code className="font-mono-tabular mt-1.5 block text-[11px] text-slate-600">
                ffprobe -show_format -show_streams clean.mp4
              </code>
              <p className="mt-1 text-[11px] text-slate-500">
                Verifies removed QuickTime <code className="font-mono-tabular">encoder</code> atoms and
                rebuilt H.264/HEVC streams.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">3. Docs &amp; Text</p>
              <code className="font-mono-tabular mt-1.5 block text-[11px] text-slate-600">
                Inspector → Unicode Tab
              </code>
              <p className="mt-1 text-[11px] text-slate-500">
                Confirms zero <code className="font-mono-tabular">U+200B</code>, Tag blocks, or Cyrillic
                lookalike homoglyphs in exported text.
              </p>
            </div>
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-6">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Try Guest Trial or Instant Text Cleaner Right Now
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Starter is $0.96/mo and Pro Unlimited is $2.69/mo via instant Stripe Checkout.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/ai-image-remover"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Strip Image C2PA &amp; EXIF Free
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/metadata-inspector"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Inspect C2PA Tags Offline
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
