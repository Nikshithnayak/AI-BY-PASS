import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { StudioBar } from "@/components/StudioBar";
import { buildBreadcrumbListJsonLd, getSiteUrl, toIsoDateTime } from "@/lib/seo";

export interface TechnicalGuideLayoutProps {
  slug: string;
  breadcrumbLabel: string;
  title: string;
  description: string;
  publishedAt: string;
  updatedAt: string;
  summary: ReactNode;
  tableTitle: string;
  tableColumns: string[];
  tableRows: string[][];
  sections: Array<{
    heading: string;
    paragraphs: ReactNode[];
  }>;
  limitsTitle?: string;
  limitsBody: ReactNode;
  relatedLinks: Array<{ href: string; label: string }>;
  primaryCta: { href: string; label: string };
}

export function TechnicalGuideLayout({
  slug,
  breadcrumbLabel,
  title,
  description,
  publishedAt,
  updatedAt,
  summary,
  tableTitle,
  tableColumns,
  tableRows,
  sections,
  limitsTitle,
  limitsBody,
  relatedLinks,
  primaryCta,
}: TechnicalGuideLayoutProps) {
  const resolvedLimitsTitle =
    limitsTitle ?? `${breadcrumbLabel}: Scope & Limits`.slice(0, 68);
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "Guides", path: "/guides" },
        { name: breadcrumbLabel, path: `/guides/${slug}` },
      ]),
      {
        "@type": "TechArticle",
        headline: title,
        description,
        datePublished: toIsoDateTime(publishedAt),
        dateModified: toIsoDateTime(updatedAt),
        author: {
          "@type": "Person",
          "@id": `${siteUrl}/authors/nikshith-nayak#person`,
          name: "Nikshith Nayak",
          url: `${siteUrl}/authors/nikshith-nayak`,
        },
        publisher: { "@id": `${siteUrl}/#organization` },
        isPartOf: { "@id": `${siteUrl}/#website` },
        mainEntityOfPage: `${siteUrl}/guides/${slug}`,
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

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-8 p-4 sm:p-6 sm:py-10">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Guides", href: "/guides" },
            { label: breadcrumbLabel },
          ]}
        />

        <article className="space-y-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <header className="space-y-3 border-b border-slate-200 pb-6">
            <p className="font-mono-tabular text-[11px] font-medium text-slate-500">
              By{" "}
              <Link
                href="/authors/nikshith-nayak"
                className="font-semibold text-[#2563EB] hover:underline"
              >
                Nikshith Nayak
              </Link>{" "}
              · Published {publishedAt} · Updated {updatedAt}
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {title}
            </h1>
            <div className="rounded-xl border border-blue-200/70 bg-blue-50/50 p-4 text-xs leading-relaxed text-slate-700 sm:text-[13px]">
              <strong>Summary:</strong> {summary}
            </div>
          </header>

          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {tableTitle}
            </h2>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <tr>
                    {tableColumns.map((col) => (
                      <th key={col} className="border-b border-slate-200 px-3 py-2.5">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-700">
                  {tableRows.map((row, idx) => (
                    <tr key={idx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-3 py-2.5 ${cIdx === 0 ? "font-mono-tabular font-semibold text-slate-900" : ""}`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {sections.map((section) => (
            <section
              key={section.heading}
              className="space-y-3 text-xs leading-relaxed text-slate-700 sm:text-sm"
            >
              <h2 className="font-display text-lg font-bold text-slate-900">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, idx) => (
                <p key={idx} className="text-pretty-body">
                  {p}
                </p>
              ))}
            </section>
          ))}

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-700">
            <h2 className="font-display flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
              {resolvedLimitsTitle}
            </h2>
            <p className="text-pretty-body mt-2 leading-relaxed">{limitsBody}</p>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {relatedLinks.map((lnk) => (
                <Link
                  key={lnk.href}
                  href={lnk.href}
                  className="font-semibold text-[#2563EB] hover:underline"
                >
                  {lnk.label}
                </Link>
              ))}
            </div>
            <Link
              href={primaryCta.href}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <span>{primaryCta.label}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </footer>
        </article>
      </main>
    </div>
  );
}
