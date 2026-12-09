import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Code2, Layers, ShieldCheck, UserCheck } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  buildBreadcrumbListJsonLd,
  buildPageMetadata,
  getSiteUrl,
  SITE_NAME,
  toIsoDateTime,
} from "@/lib/seo";

const TITLE = "About & Cleaning Architecture";
const DESCRIPTION =
  "Meet founder Nikshith Nayak and see how our deterministic Sharp and FFmpeg pipeline removes C2PA, EXIF, and corner logos cleanly.";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/about",
});

export default function AboutPage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "About Us", path: "/about" },
      ]),
      {
        "@type": "AboutPage",
        name: "About Us & Deterministic Architecture | AI Content Remover",
        url: `${siteUrl}/about`,
        datePublished: toIsoDateTime("2026-12-02"),
        dateModified: toIsoDateTime("2026-12-08"),
        description: DESCRIPTION,
        isPartOf: { "@id": `${siteUrl}/#website` },
        mainEntity: {
          "@type": "Organization",
          "@id": `${siteUrl}/#organization`,
          name: SITE_NAME,
          url: siteUrl,
          email: "nikshithnayak6@gmail.com",
          sameAs: ["https://github.com/Nikshithnayak"],
          founder: {
            "@type": "Person",
            "@id": `${siteUrl}/authors/nikshith-nayak#person`,
            name: "Nikshith Nayak",
            alternateName: "Nikshithnayak",
            url: `${siteUrl}/authors/nikshith-nayak`,
            sameAs: ["https://github.com/Nikshithnayak"],
          },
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
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "About Us" }]} />

        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <p className="text-xs font-medium text-[#2563EB]">
            Deterministic Engineering &amp; Privacy
          </p>
          <h1 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            About AI Content Remover
          </h1>
          <p className="text-pretty-body mt-3 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            <strong>AI Content Remover</strong> (aicontentremover.in) solves a simple publishing
            problem. Basic screenshots and crops often leave behind C2PA tags, PNG prompt text, GPS
            data, video SEI boxes, or hidden text marks. Worse, screenshots blur your images. Our
            studio inspects every file layer and builds clean exports with verifiable proof.
          </p>
        </header>

        <section className="grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-slate-900">
              <Layers className="h-4 w-4 text-[#2563EB]" />
              What We Actually Verify &amp; Clean
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Every uploaded file is checked across real binary chunks using Sharp and FFmpeg. We
              scan PNG text blocks, JPEG C2PA boxes, MP4 video atoms, SEI units, audio tags, and
              hidden document text. Before and after each run, the workbench logs removed tags and
              creates Proof JSON you can download.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-slate-900">
              <Code2 className="h-4 w-4 text-[#2563EB]" />
              Honest Scope &amp; Privacy-First Defaults
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
              We state our technical limits clearly. Cleaning file metadata and visible corner stars
              removes readable tags and marks. It cannot promise to pass outside visual detectors or
              strip whole-frame frequency watermarks. Free workspaces auto-delete all uploaded files
              after 48 hours.
            </p>
          </article>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#2563EB]">
                Founder &amp; Lead Maintainer
              </p>
              <h2 className="font-display text-lg font-bold text-slate-900">Nikshith Nayak</h2>
              <p className="max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                Creator and maintainer of AI Content Remover (aicontentremover.in), building
                verifiable Sharp/FFmpeg sanitization pipelines and browser forensic inspectors.
              </p>
              <p className="max-w-2xl text-xs leading-relaxed text-slate-500">
                Inspect every supported pipeline in the{" "}
                <Link href="/#compare-approaches" className="font-semibold text-[#2563EB] hover:underline">
                  engineering comparison
                </Link>
                , read byte-level container notes in{" "}
                <Link href="/guides" className="font-semibold text-[#2563EB] hover:underline">
                  Technical Guides
                </Link>
                , or automate batch sanitization through the{" "}
                <Link href="/developers" className="font-semibold text-[#2563EB] hover:underline">
                  REST API
                </Link>
                .
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Link
                href="/authors/nikshith-nayak"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 font-semibold text-slate-800 hover:border-[#2563EB] hover:bg-white"
              >
                Author Profile →
              </Link>
              <Link
                href="/contact"
                className="rounded-lg bg-[#2563EB] px-3.5 py-2 font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Contact Support
              </Link>
            </div>
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Try Our Zero-Upload Browser Inspector or Full Studio
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Inspect PNG prompts, C2PA segments, and invisible Unicode watermarks locally right in
              your browser without uploading.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 text-xs">
            <Link
              href="/tools/metadata-inspector"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 font-semibold text-[#2563EB] hover:bg-blue-100"
            >
              Free Metadata Inspector
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Open Studio
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
