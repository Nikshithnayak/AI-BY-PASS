import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown } from "lucide-react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { MetadataInspectorClient } from "@/components/MetadataInspectorClient";
import { PricingStrip } from "@/components/PricingStrip";
import { StudioBar } from "@/components/StudioBar";
import { buildBreadcrumbListJsonLd, getSiteUrl, SITE_NAME } from "@/lib/seo";

const TITLE = "Free AI Metadata & C2PA Inspector";
const DESCRIPTION =
  "Inspect images and videos locally in your browser for C2PA Content Credentials, Instagram AI Info IPTC tags, EXIF, and PNG prompts—zero upload.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/metadata-inspector" },
  openGraph: {
    title: `${TITLE} | AI Content Remover`,
    description: DESCRIPTION,
    siteName: SITE_NAME,
    locale: "en_US",
    url: "/metadata-inspector",
    type: "website",
  },
};

const FAQS = [
  {
    question: "What metadata tags does this free inspector check inside photos and videos?",
    answer:
      "It inspects EXIF camera/GPS fields, IPTC DigitalSourceType (which triggers Instagram AI Info labels), XMP CreatorTool tags, PNG tEXt/iTXt/zTXt prompt chunks from ComfyUI or Stable Diffusion, C2PA/JUMBF manifests, and MP4/MOV udta, meta, and uuid atoms.",
  },
  {
    question: "Are my files uploaded to a server when I run an inspection?",
    answer:
      "No. Inspection runs locally in your browser using JavaScript typed arrays and File.slice so nothing leaves your device. Only optional video/watermark reconstruction workflows use our private studio queue.",
  },
  {
    question: "Can I copy a structured JSON report and strip detected tags in one click?",
    answer:
      "Yes. Click Copy JSON Report for a formatted manifest list, then click Strip Detected Tags Free for instant local PNG/JPEG/WebP cleaning or jump straight to the studio cleaner for videos and Gemini watermarks.",
  },
  {
    question: "Why does Instagram or LinkedIn show an AI Info label even after cropping?",
    answer:
      "Basic cropping frequently preserves APP1 XMP, IPTC DigitalSourceType (trainedAlgorithmicMedia), and APP11/caBX C2PA manifests. Checking your file here confirms whether those hidden markers are still present.",
  },
];

export default function CanonicalMetadataInspectorPage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "Metadata Inspector", path: "/metadata-inspector" },
      ]),
      {
        "@type": "WebApplication",
        name: TITLE,
        url: `${siteUrl}/metadata-inspector`,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any (Web Browser)",
        description: DESCRIPTION,
        featureList: [
          "Zero-upload local browser inspection of PNG, JPEG, WebP, MP4, MOV, and WebM files",
          "Detects C2PA JUMBF boxes, IPTC DigitalSourceType, EXIF GPS, and ComfyUI PNG prompt chunks",
          "One-click copyable JSON forensic report and local browser image metadata stripping",
        ],
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        provider: { "@id": `${siteUrl}/#organization` },
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQS.map((item) => ({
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
            { label: "Free AI Metadata & C2PA Inspector" },
          ]}
        />

        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <p className="text-xs font-medium text-[#2563EB]">
            Free Utility · Zero Sign-Up Required
          </p>
          <h1 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Free AI Metadata, C2PA &amp; PNG Prompt Inspector
          </h1>
          <p className="text-pretty-body mt-3 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            See every hidden EXIF, IPTC, XMP, ComfyUI/Midjourney PNG prompt chunk, Instagram AI Info
            marker, and C2PA JUMBF container inside images and videos—100% locally in your browser
            with a copyable JSON report and 1-click tag removal.
          </p>
        </header>

        <MetadataInspectorClient mode="unified" />

        <section className="rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
          <h2 className="font-display text-base font-bold text-slate-900">
            Container Signals Inspected Locally
          </h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-3 py-2.5">File Type</th>
                  <th className="border-b border-slate-200 px-3 py-2.5">Segments Parsed</th>
                  <th className="border-b border-slate-200 px-3 py-2.5">What Platforms Read</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                <tr>
                  <td className="px-3 py-2.5 font-mono-tabular font-semibold">PNG</td>
                  <td className="px-3 py-2.5 font-mono-tabular">tEXt, iTXt, zTXt, eXIf, caBX</td>
                  <td className="px-3 py-2.5">ComfyUI / Automatic1111 / ChatGPT prompts &amp; C2PA provenance</td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 font-mono-tabular font-semibold">JPEG / WebP</td>
                  <td className="px-3 py-2.5 font-mono-tabular">APP1 EXIF/XMP, APP11 JUMBF, APP13 IPTC</td>
                  <td className="px-3 py-2.5">Instagram &ldquo;AI Info&rdquo; (`DigitalSourceType`), LinkedIn C2PA badges, GPS</td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 font-mono-tabular font-semibold">MP4 / MOV / WebM</td>
                  <td className="px-3 py-2.5 font-mono-tabular">udta, meta, uuid, c2pa, MuxingApp</td>
                  <td className="px-3 py-2.5">Lavf / FFmpeg muxers, QuickTime GPS, Sora / Veo / Runway box tags</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-slate-900">
            Metadata Inspector FAQ
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {FAQS.map((faq) => (
              <details
                key={faq.question}
                open
                className="group rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <summary className="font-display flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-bold text-slate-900">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                    {faq.question}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="text-pretty-body mt-2 text-xs leading-relaxed text-slate-600">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>

        <PricingStrip compact />

        <div className="flex flex-wrap gap-3 text-xs">
          <Link href="/ai-image-remover" className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline">
            <span>Strip image C2PA &amp; EXIF metadata</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
          <Link href="/gemini-watermark-remover" className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline">
            <span>Remove Gemini corner star logo</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
          <Link href="/guides/remove-instagram-ai-info-label" className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline">
            <span>Why Instagram shows the AI Info label</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      </main>
    </div>
  );
}
