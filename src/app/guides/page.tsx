import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, ShieldCheck } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  buildBreadcrumbListJsonLd,
  buildPageMetadata,
  getSiteUrl,
  ROUTE_LAST_MODIFIED,
  SITE_NAME,
  TECHNICAL_GUIDES,
  TOOL_HUBS,
  toIsoDateTime,
} from "@/lib/seo";

const TITLE = "AI Metadata & Watermark Guides";
const DESCRIPTION =
  "Step-by-step engineering notes showing how C2PA boxes, PNG prompts, H.264 SEI units, Unicode tags, and audio ID3 tags get stripped.";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/guides",
});

export default function GuidesHubPage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "Technical Guides", path: "/guides" },
      ]),
      {
        "@type": "CollectionPage",
        name: "AI Content & Metadata Forensics Guides",
        description: DESCRIPTION,
        url: `${siteUrl}/guides`,
        dateModified: toIsoDateTime(ROUTE_LAST_MODIFIED.guides),
        isPartOf: { "@id": `${siteUrl}/#website` },
        publisher: { "@id": `${siteUrl}/#organization` },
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
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Technical Guides" }]} />

        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <p className="text-xs font-medium text-[#2563EB]">
            Engineering Documentation
          </p>
          <h1 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            How AI Metadata, C2PA Provenance &amp; Watermark Stripping Work
          </h1>
          <p className="text-pretty-body mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
            Transparent engineering notes written by{" "}
            <Link
              href="/authors/nikshith-nayak"
              className="font-semibold text-[#2563EB] hover:underline"
            >
              Nikshith Nayak
            </Link>{" "}
            explaining where image generators, video encoders, voice models, and office suites
            store traceable tags—and what deterministic sanitization removes cleanly.
          </p>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-xs sm:p-7">
          <h2 className="font-display text-base font-bold text-slate-900">
            Quick Technical Overview: Metadata vs. Pixels &amp; Text
          </h2>
          <p className="mt-2 leading-relaxed text-slate-600 sm:text-[13px]">
            Digital files store origin info in two places. First are hidden header chunks like PNG
            prompts, C2PA boxes, EXIF GPS tags, video SEI units, and audio tags. Second are visual
            corner stars or hidden Unicode spaces inside text. You can scan image chunks right in your
            browser using our{" "}
            <Link
              href="/tools/metadata-inspector"
              className="font-semibold text-[#2563EB] hover:underline"
            >
              Free Browser Metadata Inspector &amp; Cleaner
            </Link>
            .
          </p>
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Format</th>
                  <th className="px-3 py-2.5">Inspectable Signal</th>
                  <th className="px-3 py-2.5">Sanitization Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                <tr>
                  <td className="px-3 py-2 font-semibold text-slate-900">PNG / JPG / WebP.</td>
                  <td className="px-3 py-2">
                    <code className="font-mono-tabular">tEXt/iTXt/caBX</code> prompts, <code className="font-mono-tabular">APP11</code> C2PA, <code className="font-mono-tabular">APP13 DigitalSourceType</code>, GPS, corner star.
                  </td>
                  <td className="px-3 py-2">Clean sRGB pixel decode plus optional corner fill.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-semibold text-slate-900">MP4 / MOV / WebM.</td>
                  <td className="px-3 py-2">
                    <code className="font-mono-tabular">udta/meta/uuid</code> atoms, <code className="font-mono-tabular">MuxingApp</code>, H.264/HEVC SEI packets, corner badges.
                  </td>
                  <td className="px-3 py-2">FFmpeg header strip, SEI unit drop, and delogo mask.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-semibold text-slate-900">PDF / DOCX / PPTX.</td>
                  <td className="px-3 py-2">XMP creator tags, Office rsid history, hidden Unicode spaces &amp; homoglyphs.</td>
                  <td className="px-3 py-2">Remove DocProps XML tags, strip Unicode, check ATS fit.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid gap-5 md:grid-cols-2">
          {TECHNICAL_GUIDES.map((guide) => (
            <article
              key={guide.slug}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-[#2563EB]/60"
            >
              <div>
                <p className="font-mono-tabular text-[11px] font-medium text-slate-400">
                  Updated {guide.updatedAt} · {guide.readingMinutes} min read
                </p>
                <h2 className="font-display mt-2 text-lg font-bold tracking-tight text-slate-900">
                  <Link href={`/guides/${guide.slug}`} className="hover:text-[#2563EB]">
                    {guide.title}
                  </Link>
                </h2>
                <p className="text-pretty-body mt-2 text-xs leading-relaxed text-slate-600 sm:text-[13px]">
                  {guide.summary}
                </p>
              </div>
              <div className="mt-5">
                <Link
                  href={`/guides/${guide.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  <span>Read technical guide</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="font-display flex items-center gap-2 text-sm font-bold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
            Launch Cleaner Studios Directly
          </h2>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {TOOL_HUBS.map((hub) => (
              <Link
                key={hub.slug}
                href={`/${hub.slug}`}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-[#2563EB] hover:bg-white hover:text-[#2563EB]"
              >
                {hub.navLabel}
              </Link>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <Link href="/#compare-approaches" className="font-medium hover:text-[#2563EB] hover:underline">
              Compare Approaches
            </Link>
            <Link href="/developers" className="font-medium hover:text-[#2563EB] hover:underline">
              Developer REST API
            </Link>
            <Link href="/billing" className="font-medium hover:text-[#2563EB] hover:underline">
              Plans &amp; Pricing
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
