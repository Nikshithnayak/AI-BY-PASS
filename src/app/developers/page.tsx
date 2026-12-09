import type { Metadata } from "next";
import Link from "next/link";
import { Code2, ShieldCheck } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { DeveloperKeysClient } from "@/components/DeveloperKeysClient";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  buildBreadcrumbListJsonLd,
  buildPageMetadata,
  getSiteUrl,
  ROUTE_LAST_MODIFIED,
  SITE_NAME,
  toIsoDateTime,
} from "@/lib/seo";

const TITLE = "Developer REST API & Keys";
const DESCRIPTION =
  "Automate AI metadata scrubbing, C2PA stripping, corner logo cleanup, and Unicode text hygiene using our REST API and Bearer keys.";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/developers",
});

const ENDPOINTS = [
  {
    method: "POST",
    path: "/api/v1/text/clean",
    auth: "Public (rate-limited by IP)",
    summary:
      "Inspect and strip zero-width characters, Unicode Tag blocks (U+E0000), and homoglyphs; optionally humanize formatting.",
  },
  {
    method: "POST",
    path: "/api/v1/uploads/presign",
    auth: "Session or Bearer Key",
    summary:
      "Validate MIME type and request a presigned upload URL for JPEG, PNG, WebP, MP4, MOV, WebM, MP3, WAV, M4A, OGG, FLAC, PDF, DOCX, or PPTX.",
  },
  {
    method: "POST",
    path: "/api/v1/uploads/complete",
    auth: "Session or Bearer Key",
    summary:
      "Register a completed upload object in your workspace and obtain an asset ID ready for metadata inspection or cleaning.",
  },
  {
    method: "POST",
    path: "/api/v1/image/process",
    auth: "Session or Bearer Key",
    summary:
      "Strip C2PA/EXIF/XMP metadata, run camera noise/ICC normalization, optionally remove corner watermarks, or upscale 2×.",
  },
  {
    method: "POST",
    path: "/api/v1/video/process",
    auth: "Session or Bearer Key",
    summary:
      "Re-encode H.264/H.265 containers without AI SEI/encoder tags, strip corner overlays, or boost video clarity and frame rate.",
  },
  {
    method: "POST",
    path: "/api/v1/audio/process",
    auth: "Session or Bearer Key",
    summary:
      "Scrub ID3/RIFF/Vorbis tags and apply optional pitch, formant, and mastering cleanup on MP3, WAV, M4A, OGG, and FLAC files.",
  },
  {
    method: "POST",
    path: "/api/v1/document/process",
    auth: "Session or Bearer Key",
    summary:
      "Strip generator XMP/DocProps from PDF, DOCX, and PPTX files and scrub hidden Unicode markers from document XML streams.",
  },
  {
    method: "GET",
    path: "/api/v1/jobs?status=...&batchId=...",
    auth: "Session or Bearer Key",
    summary:
      "List recent queued, running, completed, or failed processing jobs in your workspace, or fetch one job via GET /api/v1/jobs/:id.",
  },
];

export default function DevelopersPage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "Developer REST API", path: "/developers" },
      ]),
      {
        "@type": "TechArticle",
        headline: TITLE,
        description: DESCRIPTION,
        datePublished: toIsoDateTime("2026-12-01"),
        dateModified: toIsoDateTime(ROUTE_LAST_MODIFIED.developers),
        author: {
          "@type": "Person",
          "@id": `${siteUrl}/authors/nikshith-nayak#person`,
          name: "Nikshith Nayak",
          url: `${siteUrl}/authors/nikshith-nayak`,
        },
        isPartOf: { "@id": `${siteUrl}/#website` },
        publisher: { "@id": `${siteUrl}/#organization` },
        mainEntityOfPage: `${siteUrl}/developers`,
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

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 p-4 sm:p-6">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Developer REST API" }]} />

        <header>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
            <Code2 className="h-3.5 w-3.5" />
            Developer REST API
          </p>
          <h1 className="font-display mt-0.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Bearer API Keys &amp; Automation Endpoints
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Automate watermark removal, C2PA and EXIF metadata scrubbing, audio/video container
            rewashing, and Unicode text hygiene using{" "}
            <code className="font-mono-tabular text-slate-800">
              Authorization: Bearer acr_live_...
            </code>{" "}
            on Starter ($0.96/mo) and Pro Unlimited ($2.69/mo) plans.
          </p>
        </header>

        <DeveloperKeysClient />

        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
            <h2 className="font-display text-sm font-bold text-slate-900">
              Quickstart cURL Examples
            </h2>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 font-mono-tabular text-[11px] leading-relaxed text-slate-100">{`# 1. Clean AI text & invisible zero-width tokens
curl -X POST https://www.aicontentremover.in/api/v1/text/clean \\
  -H "Authorization: Bearer acr_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"text":"Hello\\u200B world","stripWatermarks":true,"humanizeText":false}'

# 2. Request a presigned upload URL for an image, video, audio, or PDF/DOCX/PPTX
curl -X POST https://www.aicontentremover.in/api/v1/uploads/presign \\
  -H "Authorization: Bearer acr_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"filename":"photo.webp","contentType":"image/webp","sizeBytes":245120}'`}</pre>
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-xs">
          <h2 className="font-display text-sm font-bold text-slate-900">REST API Endpoints</h2>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Method &amp; Path</th>
                  <th className="px-4 py-2.5 font-semibold">Access</th>
                  <th className="px-4 py-2.5 font-semibold">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ENDPOINTS.map((ep) => (
                  <tr key={ep.path} className="align-top">
                    <td className="px-4 py-2.5 font-mono-tabular font-semibold text-slate-900">
                      <span className="mr-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] text-[#2563EB]">
                        {ep.method}
                      </span>
                      {ep.path}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{ep.auth}</td>
                    <td className="px-4 py-2.5 text-slate-600">{ep.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500">
            Compare limits on{" "}
            <Link href="/billing" className="font-semibold text-[#2563EB] hover:underline">
              Plans &amp; Billing
            </Link>
            , inspect our{" "}
            <Link href="/#compare-approaches" className="font-semibold text-[#2563EB] hover:underline">
              approach comparison
            </Link>
            , read the{" "}
            <Link href="/guides" className="font-semibold text-[#2563EB] hover:underline">
              Technical Guides
            </Link>
            , or test files directly in the{" "}
            <Link href="/" className="font-semibold text-[#2563EB] hover:underline">
              Studio Workbench
            </Link>
            .
          </p>
        </section>
      </main>
    </div>
  );
}
