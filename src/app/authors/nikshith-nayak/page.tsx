import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Code2, UserCheck } from "lucide-react";
import { SafeEmailLink } from "@/components/SafeEmailLink";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  buildBreadcrumbListJsonLd,
  buildPageMetadata,
  getSiteUrl,
  SITE_NAME,
  TECHNICAL_GUIDES,
  toIsoDateTime,
} from "@/lib/seo";

const TITLE = "Nikshith Nayak, Studio Founder";
const DESCRIPTION =
  "Engineering profile and technical guides by Nikshith Nayak on C2PA provenance, EXIF scrubbing, H.264 SEI removal, and Unicode hygiene.";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/authors/nikshith-nayak",
});

export default function AuthorNikshithNayakPage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "About", path: "/about" },
        { name: "Nikshith Nayak", path: "/authors/nikshith-nayak" },
      ]),
      {
        "@type": "ProfilePage",
        "@id": `${siteUrl}/authors/nikshith-nayak#profilepage`,
        name: TITLE,
        dateCreated: toIsoDateTime("2026-12-02"),
        dateModified: toIsoDateTime("2026-12-08"),
        url: `${siteUrl}/authors/nikshith-nayak`,
        isPartOf: { "@id": `${siteUrl}/#website` },
        mainEntity: {
          "@type": "Person",
          "@id": `${siteUrl}/authors/nikshith-nayak#person`,
          name: "Nikshith Nayak",
          alternateName: "Nikshithnayak",
          identifier: "nikshith-nayak",
          description:
            "Founder and software engineer building deterministic C2PA, EXIF, FFmpeg SEI, audio tag, and Unicode metadata cleaning tools at AI Content Remover.",
          image: `${siteUrl}/icon-512x512.png`,
          jobTitle: "Founder & Software Engineer",
          email: "nikshithnayak6@gmail.com",
          url: `${siteUrl}/authors/nikshith-nayak`,
          sameAs: ["https://github.com/Nikshithnayak"],
          worksFor: {
            "@type": "Organization",
            "@id": `${siteUrl}/#organization`,
            name: SITE_NAME,
            url: `${siteUrl}/`,
          },
          knowsAbout: [
            "C2PA Provenance Manifests",
            "EXIF & PNG Workflow Metadata",
            "FFmpeg H.264/HEVC SEI Filtering",
            "Unicode Zero-Width & Homoglyph Inspection",
          ],
          interactionStatistic: [
            {
              "@type": "InteractionCounter",
              interactionType: "https://schema.org/WriteAction",
              userInteractionCount: TECHNICAL_GUIDES.length,
            },
          ],
        },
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
            { label: "About", href: "/about" },
            { label: "Nikshith Nayak" },
          ]}
        />

        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB]">
                <UserCheck className="h-3.5 w-3.5" />
                Technical Author &amp; Founder
              </p>
              <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                Nikshith Nayak
              </h1>
              <p className="max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                Founder and primary developer behind{" "}
                <Link href="/" className="font-semibold text-[#2563EB] hover:underline">
                  AI Content Remover
                </Link>{" "}
                (aicontentremover.in). Designs and maintains the studio&apos;s Sharp pixel cleaning
                pipelines, FFmpeg bitstream filters, OOXML/PDF Unicode sanitizers, and browser
                metadata forensics tools.
              </p>
              <div className="mt-3 grid gap-2.5 pt-2 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-600">
                  <p className="font-semibold text-slate-900">Container &amp; Bitstream Focus</p>
                  <p className="mt-1 leading-relaxed">
                    Implements binary parsers for PNG <code className="font-mono-tabular">tEXt</code>/
                    <code className="font-mono-tabular">iTXt</code>/
                    <code className="font-mono-tabular">caBX</code>, JPEG{" "}
                    <code className="font-mono-tabular">APP11</code> JUMBF boxes, QuickTime metadata atoms,
                    and FFmpeg H.264/HEVC SEI <code className="font-mono-tabular">filter_units</code>.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-600">
                  <p className="font-semibold text-slate-900">Reproducible Transparency</p>
                  <p className="mt-1 leading-relaxed">
                    Maintains the{" "}
                    <Link href="/tools/metadata-inspector" className="font-semibold text-[#2563EB] hover:underline">
                      Zero-Upload Browser Inspector
                    </Link>{" "}
                    and downloadable Proof JSON diffs so creators verify stripped fields directly.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <a
                href="https://github.com/Nikshithnayak"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-700 hover:bg-white"
              >
                <Code2 className="h-3.5 w-3.5" />
                GitHub
              </a>
              <SafeEmailLink
                label="Email Maintainer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-700 hover:bg-white"
              />
            </div>
          </div>
        </header>

        <section className="space-y-4">
          <h2 className="font-display flex items-center gap-2 text-base font-bold text-slate-900">
            <BookOpen className="h-4 w-4 text-[#2563EB]" />
            Published Technical Guides by Nikshith Nayak
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {TECHNICAL_GUIDES.map((g) => (
              <Link
                key={g.slug}
                href={`/guides/${g.slug}`}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-[#2563EB]"
              >
                <div>
                  <p className="font-mono-tabular text-[11px] text-slate-400">
                    Published {g.publishedAt} · Updated {g.updatedAt}
                  </p>
                  <h3 className="font-display mt-1.5 text-sm font-bold text-slate-900 group-hover:text-[#2563EB]">
                    {g.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{g.summary}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB]">
                  Read guide <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <footer className="flex flex-wrap items-center gap-4 border-t border-slate-200 pt-5 text-xs text-slate-500">
          <Link href="/about" className="hover:text-[#2563EB] hover:underline">
            About AI Content Remover
          </Link>
          <Link href="/tools/metadata-inspector" className="hover:text-[#2563EB] hover:underline">
            Free Browser Metadata Inspector
          </Link>
          <Link href="/contact" className="hover:text-[#2563EB] hover:underline">
            Contact Maintainer
          </Link>
        </footer>
      </main>
    </div>
  );
}
