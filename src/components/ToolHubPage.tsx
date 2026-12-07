import type { Metadata } from "next";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, ShieldCheck } from "lucide-react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PricingStrip } from "@/components/PricingStrip";
import { StudioBar } from "@/components/StudioBar";
import {
  FREE_QUOTA_DEFAULTS,
  PRO_PLAN_DEFAULTS,
  STARTER_PLAN_DEFAULTS,
} from "@/lib/pricing";
import {
  buildBreadcrumbListJsonLd,
  getSiteUrl,
  SITE_NAME,
  TOOL_HUBS,
  type ToolHubConfig,
} from "@/lib/seo";

const EmbeddedWorkbench = dynamic(() =>
  import("@/components/Workbench").then((m) => m.Workbench)
);

export function getToolHubMetadata(slug: string): Metadata {
  const hub = TOOL_HUBS.find((h) => h.slug === slug);
  if (!hub) return {};
  return {
    title: hub.metaTitle,
    description: hub.metaDescription,
    alternates: { canonical: `/${hub.slug}` },
    openGraph: {
      title: `${hub.metaTitle} | AI Content Remover`,
      description: hub.metaDescription,
      siteName: SITE_NAME,
      locale: "en_US",
      url: `/${hub.slug}`,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${hub.metaTitle} | AI Content Remover`,
      description: hub.metaDescription,
    },
  };
}

export function ToolHubPage({ slug }: { slug: string }) {
  const hub = TOOL_HUBS.find((h) => h.slug === slug) as ToolHubConfig;
  const siteUrl = getSiteUrl();
  const siblings = TOOL_HUBS.filter((h) => h.slug !== hub.slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: hub.navLabel, path: `/${hub.slug}` },
      ]),
      {
        "@type": "WebPage",
        name: `${hub.metaTitle} | AI Content Remover`,
        description: hub.metaDescription,
        url: `${siteUrl}/${hub.slug}`,
        dateModified: hub.lastModified,
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      {
        "@type": "SoftwareApplication",
        name: hub.h1,
        description: hub.metaDescription,
        url: `${siteUrl}/${hub.slug}`,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Any (Web Browser)",
        featureList: hub.highlights.map((item) => item.title),
        offers: [
          {
            "@type": "Offer",
            name: "Free Studio Trial",
            price: "0",
            priceCurrency: "USD",
            description: `${FREE_QUOTA_DEFAULTS.imagesPerDay} images, ${FREE_QUOTA_DEFAULTS.documentsPerDay} docs, ${FREE_QUOTA_DEFAULTS.audioPerDay} audio, ${FREE_QUOTA_DEFAULTS.videosPerDay} video/day`,
          },
          {
            "@type": "Offer",
            name: `Starter ($${STARTER_PLAN_DEFAULTS.priceUsdFormatted}/mo)`,
            price: STARTER_PLAN_DEFAULTS.priceUsdFormatted,
            priceCurrency: "USD",
          },
          {
            "@type": "Offer",
            name: `Pro Unlimited ($${PRO_PLAN_DEFAULTS.priceUsdFormatted}/mo)`,
            price: PRO_PLAN_DEFAULTS.priceUsdFormatted,
            priceCurrency: "USD",
          },
        ],
        provider: { "@id": `${siteUrl}/#organization` },
      },
      {
        "@type": "FAQPage",
        mainEntity: hub.faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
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

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-5 p-3 sm:space-y-7 sm:p-6 sm:py-8">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: hub.navLabel }]} />

        <header className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-[#2563EB] sm:text-xs">
              Free Browser-First Cleaner · Zero Sign-Up Required
            </p>
            <Link
              href="/metadata-inspector"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 hover:text-[#2563EB] hover:underline sm:text-xs"
            >
              <span>Inspect C2PA &amp; EXIF Offline</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            {hub.h1}
          </h1>
          <p className="text-pretty-body max-w-3xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            {hub.lead}
          </p>
        </header>

        {/* Direct, above-the-fold working uploader & cleaner preset for this exact route */}
        <EmbeddedWorkbench embedded preset={hub.preset} />

        {/* Direct 40-60 word concise answer for featured snippets */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            How Cleaning Works Under the Hood
          </p>
          <p className="text-pretty-body mt-1.5 text-xs leading-relaxed text-slate-700 sm:text-[13px]">
            {hub.quickAnswer}
          </p>
        </section>

        <section aria-label="Key Capabilities" className="grid gap-4 md:grid-cols-3">
          {hub.highlights.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="font-display flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
                <span>{item.title}</span>
              </h2>
              <p className="text-pretty-body mt-2 text-xs leading-relaxed text-slate-600">
                {item.detail}
              </p>
            </div>
          ))}
        </section>

        {/* Unique metadata & format matrix specific to this tool */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="font-display text-base font-bold text-slate-900">
            Supported Metadata, Watermarks &amp; Formats Cleaned
          </h2>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-3.5 py-2.5">Source / Format</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5">Hidden Marker</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5">What Platforms Read</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5">Cleaning Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                {hub.matrix.map((row) => (
                  <tr key={row.formatOrPlatform}>
                    <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                      {row.formatOrPlatform}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono-tabular text-[11px]">
                      {row.tagOrMarker}
                    </td>
                    <td className="px-3.5 py-2.5">{row.whatItReveals}</td>
                    <td className="px-3.5 py-2.5 text-emerald-700 font-medium">
                      {row.strippedHow}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Platform-specific use cases */}
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-slate-900">
            Platform Use Cases &amp; Real Scenarios
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {hub.useCases.map((item) => (
              <article
                key={item.platform}
                className="rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-xs"
              >
                <p className="font-display text-xs font-bold text-[#2563EB]">
                  {item.platform}
                </p>
                <p className="mt-1.5 leading-relaxed text-slate-600">{item.scenario}</p>
                <p className="mt-2.5 border-t border-slate-100 pt-2 font-medium leading-relaxed text-slate-800">
                  Fix: {item.fix}
                </p>
              </article>
            ))}
          </div>
        </section>

        <PricingStrip compact />

        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-slate-900">
            Frequently Asked Questions
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {hub.faqs.map((faq) => (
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

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="font-display flex items-center gap-2 text-sm font-bold text-slate-900">
            <BookOpen className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
            Deep-Dive Technical Guides for This Tool
          </h2>
          <ul className="mt-3 space-y-2 text-xs">
            {hub.recommendedGuides.map((g) => (
              <li key={g.slug}>
                <Link
                  href={`/guides/${g.slug}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] hover:underline"
                >
                  <span>{g.anchorText}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <footer className="border-t border-slate-200 pt-6 text-xs text-slate-500">
          <p className="mb-3 font-semibold text-slate-700">More AI Cleaner &amp; Inspector Tools</p>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/metadata-inspector"
              className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1.5 font-semibold text-[#2563EB] transition hover:bg-blue-100"
            >
              Free C2PA &amp; EXIF Metadata Inspector
            </Link>
            {siblings.map((s) => (
              <Link
                key={s.slug}
                href={`/${s.slug}`}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                {s.navLabel}
              </Link>
            ))}
            <Link href="/compare" className="px-2 py-1.5 font-medium hover:text-slate-900 hover:underline">
              Compare Approaches
            </Link>
            <Link href="/developers" className="px-2 py-1.5 font-medium hover:text-slate-900 hover:underline">
              Developer API
            </Link>
            <Link href="/guides" className="px-2 py-1.5 font-medium hover:text-slate-900 hover:underline">
              All Technical Guides
            </Link>
            <Link href="/privacy-policy" className="px-2 py-1.5 hover:text-slate-900 hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="px-2 py-1.5 hover:text-slate-900 hover:underline">
              Terms of Service
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
