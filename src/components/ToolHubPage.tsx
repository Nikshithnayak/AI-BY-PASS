import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, ShieldCheck, Sparkles } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  buildBreadcrumbListJsonLd,
  getSiteUrl,
  SITE_NAME,
  TECHNICAL_GUIDES,
  TOOL_HUBS,
  type ToolHubConfig,
} from "@/lib/seo";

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
      url: `/${hub.slug}`,
      type: "website",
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
        name: hub.metaTitle,
        description: hub.metaDescription,
        url: `${siteUrl}/${hub.slug}`,
        dateModified: hub.lastModified,
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      {
        "@type": "WebApplication",
        name: hub.title,
        description: hub.metaDescription,
        url: `${siteUrl}/${hub.slug}`,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Any (Web Browser)",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        provider: {
          "@type": "Organization",
          name: SITE_NAME,
          url: siteUrl,
        },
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

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-8 p-4 sm:p-6 sm:py-10">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: hub.navLabel }]} />

        <header className="liquid-glass-card rounded-2xl border border-slate-200 p-6 sm:p-8">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#2563EB]">
            <Sparkles className="h-3 w-3" />
            <span>AI Content Remover Studio</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {hub.h1}
          </h1>
          <p className="text-pretty-body mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
            {hub.lead}
          </p>

          {/* Direct 40-60 word answer box for featured snippets & AI search grounding */}
          <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/90 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              How It Works in Practice
            </p>
            <p className="text-pretty-body mt-1 text-xs leading-relaxed text-slate-700 sm:text-[13px]">
              {hub.quickAnswer}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8]"
            >
              <span>Open One-Click AI Remover</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/billing"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <span>Compare Free (50 MB) &amp; Pro (250 MB)</span>
            </Link>
          </div>
        </header>

        <section aria-label="Core Capabilities" className="grid gap-4 md:grid-cols-3">
          {hub.highlights.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="font-display flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#2563EB]" />
                <span>{item.title}</span>
              </h2>
              <p className="text-pretty-body mt-2 text-xs leading-relaxed text-slate-600">
                {item.detail}
              </p>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="font-display text-base font-bold text-slate-900">
            Three-Step Studio Workflow
          </h2>
          <ol className="mt-4 space-y-2.5 text-xs text-slate-700">
            {hub.steps.map((step, idx) => (
              <li key={step} className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 font-mono-tabular text-[11px] font-bold text-[#2563EB]">
                  {idx + 1}
                </span>
                <span className="pt-0.5 leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-slate-900">
            Common Questions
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
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    {faq.question}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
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
            <BookOpen className="h-4 w-4 text-[#2563EB]" />
            Technical Reference Guides
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {TECHNICAL_GUIDES.map((g) => (
              <Link
                key={g.slug}
                href={`/guides/${g.slug}`}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-[#2563EB] hover:bg-white"
              >
                <p className="font-display text-xs font-bold text-slate-900">{g.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{g.summary}</p>
              </Link>
            ))}
          </div>
        </section>

        <footer className="border-t border-slate-200 pt-6 text-xs text-slate-500">
          <p className="mb-3 font-semibold text-slate-700">More AI Cleaner &amp; Enhancer Tools</p>
          <div className="flex flex-wrap gap-2.5">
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
              Compare Tools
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
