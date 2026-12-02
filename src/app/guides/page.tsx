import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, ShieldCheck } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  buildBreadcrumbListJsonLd,
  getSiteUrl,
  ROUTE_LAST_MODIFIED,
  SITE_NAME,
  TECHNICAL_GUIDES,
  TOOL_HUBS,
} from "@/lib/seo";

const TITLE = "AI Metadata & Watermark Guides";
const DESCRIPTION =
  "Step-by-step engineering guides explaining how C2PA JUMBF boxes, PNG prompts, H.264 SEI units, Unicode zero-width tags, and AI audio tags get stripped.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/guides" },
};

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
        dateModified: ROUTE_LAST_MODIFIED.guides,
        publisher: { "@type": "Organization", name: SITE_NAME, url: siteUrl },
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

        <header className="liquid-glass-card rounded-2xl border border-slate-200 p-6 sm:p-8">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#2563EB]">
            <BookOpen className="h-3 w-3" />
            <span>AI Content Remover Engineering Documentation</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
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
            Quick Technical Overview: Metadata vs. Pixel &amp; Text Cleaning
          </h2>
          <p className="mt-2 leading-relaxed text-slate-600 sm:text-[13px]">
            Digital files carry provenance in two completely separate layers: binary metadata blocks
            (such as PNG <code className="font-mono-tabular">tEXt</code> prompt graphs, C2PA{" "}
            <code className="font-mono-tabular">JUMBF</code> boxes, EXIF GPS tags, H.264{" "}
            <code className="font-mono-tabular">SEI</code> NAL units, and ID3/RIFF headers) and
            surface/encoding traits (visible corner logos or invisible Unicode zero-width sequences).
            Want to audit a file before cleaning? Use our zero-upload{" "}
            <Link
              href="/tools/metadata-inspector"
              className="font-semibold text-[#2563EB] hover:underline"
            >
              Free Browser Metadata Inspector
            </Link>{" "}
            right in browser memory.
          </p>
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[11px] text-amber-900">
            [Real user walkthrough placeholder — add verified before/after sample benchmarks and
            customer case studies when collected]
          </p>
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
            <Link href="/compare" className="font-medium hover:text-[#2563EB] hover:underline">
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
