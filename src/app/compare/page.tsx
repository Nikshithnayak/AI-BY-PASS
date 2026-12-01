import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Minus, ShieldCheck } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { getSiteUrl, SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Compare Approaches — AI Content Remover vs Generic Scrubbers",
  description:
    "Side-by-side comparison of AI Content Remover against screenshot crops, basic EXIF viewers, and text-only rewriters across images, reels, audio, and resumes.",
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

export default function ComparePage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: `Compare Approaches | ${SITE_NAME}`,
    url: `${siteUrl}/compare`,
    description: metadata.description,
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <StudioBar />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 p-4 sm:p-6 sm:py-10">
        <header className="liquid-glass-card rounded-2xl border border-slate-200 p-6 sm:p-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#2563EB]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Honest Engineering Comparison</span>
          </div>
          <h1 className="font-display mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            How AI CONTENT REMOVER Compares
          </h1>
          <p className="text-pretty-body mt-2.5 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            Compare full-stack media sanitization (C2PA, EXIF, SEI, Unicode, audio tags, and directional corner watermark removal) against single-purpose scripts or destructive cropping.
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

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-6">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Try Guest Trial or Instant Text Cleaner Right Now
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Starter is ₹89 (~$0.96/mo) and Pro Unlimited is ₹249 (~$2.69/mo) via YouPI-PG UPI, Razorpay, or Stripe.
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
      </main>
    </div>
  );
}
