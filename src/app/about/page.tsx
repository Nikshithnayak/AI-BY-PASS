import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Code2, Layers, ShieldCheck, UserCheck } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { buildBreadcrumbListJsonLd, getSiteUrl, SITE_NAME } from "@/lib/seo";

const TITLE = "About Us & Deterministic Architecture";
const DESCRIPTION =
  "Meet founder Nikshith Nayak and learn how our deterministic Sharp and FFmpeg media cleaning architecture strips C2PA, EXIF, and watermarks cleanly.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/about" },
};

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
        datePublished: "2026-12-02",
        dateModified: "2026-12-03",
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
            <strong>AI Content Remover</strong> (aicontentremover.in) was built to solve a real
            publishing problem: casual screenshots, crop tools, and vague &ldquo;humanizer&rdquo;
            wrappers often leave behind C2PA provenance manifests, PNG workflow prompts, QuickTime
            GPS atoms, H.264 SEI headers, or hidden Unicode tokens—or degrade image sharpness. We
            pair deterministic container inspection with verifiable Before/After cleaning proof.
          </p>
        </header>

        <section className="grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-slate-900">
              <Layers className="h-4 w-4 text-[#2563EB]" />
              What We Actually Verify &amp; Clean
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Every uploaded file is parsed directly across binary chunks (PNG tEXt/iTXt, JPEG
              APP1/APP11 JUMBF/C2PA, MP4 ISO BMFF atoms, H.264/HEVC SEI NALUs, ID3/Vorbis audio
              tags, and OOXML/PDF Unicode streams) using Sharp and FFmpeg. Before and after every
              pass, our workbench reports the real tags removed and generates downloadable Proof
              JSON.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-slate-900">
              <Code2 className="h-4 w-4 text-[#2563EB]" />
              Honest Scope &amp; Privacy-First Defaults
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
              We explicitly disclose technical boundaries: stripping file metadata and visible corner
              watermarks removes inspectable provenance and surface marks, but cannot guarantee
              evading external visual neural detectors or invisible whole-frame frequency
              watermarks. Free workspaces automatically purge files every 48 hours.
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
                <Link href="/compare" className="font-semibold text-[#2563EB] hover:underline">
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
