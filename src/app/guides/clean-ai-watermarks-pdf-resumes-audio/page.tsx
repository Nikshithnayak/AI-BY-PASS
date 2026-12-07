import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { buildBreadcrumbListJsonLd, getSiteUrl, SITE_NAME } from "@/lib/seo";

const SLUG = "clean-ai-watermarks-pdf-resumes-audio";
const META_TITLE = "Unicode Watermarks & Audio AI Guide";
const TITLE = "Hidden Unicode Watermarks, Office Revision IDs & Audio AI Tags";
const DESCRIPTION =
  "How hidden Unicode watermarks (U+200B, TAGs), mixed homoglyphs, DOCX w:rsid trails, and ElevenLabs/Suno audio tags work and how to scrub them cleanly.";

export const metadata: Metadata = {
  title: META_TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `/guides/${SLUG}` },
  openGraph: {
    title: `${META_TITLE} | AI Content Remover`,
    description: DESCRIPTION,
    url: `/guides/${SLUG}`,
    type: "article",
  },
};

export default function CleanWatermarksDocsAudioGuidePage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbListJsonLd(siteUrl, [
        { name: "Home", path: "/" },
        { name: "Guides", path: "/guides" },
        { name: TITLE, path: `/guides/${SLUG}` },
      ]),
      {
        "@type": "TechArticle",
        headline: TITLE,
        description: DESCRIPTION,
        datePublished: "2026-11-29",
        dateModified: "2026-12-02",
        author: {
          "@type": "Person",
          "@id": `${siteUrl}/authors/nikshith-nayak#person`,
          name: "Nikshith Nayak",
          url: `${siteUrl}/authors/nikshith-nayak`,
        },
        publisher: { "@id": `${siteUrl}/#organization` },
        isPartOf: { "@id": `${siteUrl}/#website` },
        mainEntityOfPage: `${siteUrl}/guides/${SLUG}`,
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
            { label: "Documents & Audio Sanitization" },
          ]}
        />

        <article className="space-y-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <header className="space-y-3 border-b border-slate-200 pb-6">
            <p className="font-mono-tabular text-[11px] font-medium text-slate-500">
              By{" "}
              <Link href="/authors/nikshith-nayak" className="font-semibold text-[#2563EB] hover:underline">
                Nikshith Nayak
              </Link>{" "}
              · Published November 29, 2026 · Updated December 2, 2026
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {TITLE}
            </h1>
            <div className="rounded-xl border border-blue-200/70 bg-blue-50/50 p-4 text-xs leading-relaxed text-slate-700 sm:text-[13px]">
              <strong>Summary:</strong> Copy-pasting drafts or generating resumes, decks, and voice
              clips embeds invisible formatting signals—including zero-width Unicode characters,
              Cyrillic lookalike homoglyphs, Office <code className="font-mono-tabular">w:rsid</code>{" "}
              session IDs, and ElevenLabs/Suno container tags—that break ATS parsers and trip automated checks.
              Check text locally in our{" "}
              <Link href="/tools/metadata-inspector" className="font-semibold text-[#2563EB] hover:underline">
                Free Unicode Watermark Inspector
              </Link>
              .
            </div>
          </header>

          <section className="space-y-3 text-xs leading-relaxed text-slate-700 sm:text-sm">
            <h2 className="font-display text-lg font-bold text-slate-900">
              1. Unicode Watermarks &amp; ATS Resume Failure Modes
            </h2>
            <p className="text-pretty-body">
              Invisible characters such as Zero-Width Space (<code className="font-mono-tabular">U+200B</code>),
              Zero-Width Non-Joiner (<code className="font-mono-tabular">U+200C</code>), Narrow No-Break Space (
              <code className="font-mono-tabular">U+202F</code>), Soft Hyphens (<code className="font-mono-tabular">U+00AD</code>),
              and Unicode Tag characters (<code className="font-mono-tabular">U+E0000–U+E007F</code>)
              split tokens inside Applicant Tracking Systems (ATS), causing keywords like{" "}
              <em>TypeScript</em> or <em>Product Manager</em> to fail exact string matches.
            </p>
            <p className="text-pretty-body">
              Mixed-script homoglyphs (such as Cyrillic <code className="font-mono-tabular">а</code>{" "}
              (<code className="font-mono-tabular">U+0430</code>) substituting Latin{" "}
              <code className="font-mono-tabular">a</code>) cause similar parsing mismatches and flag
              integrity checks. Our{" "}
              <Link href="/resume-pdf-ai-remover" className="font-semibold text-[#2563EB] hover:underline">
                Resume, PDF &amp; PPTX Cleaner
              </Link>{" "}
              counts every hidden codepoint, scrubs <code className="font-mono-tabular">w:rsid</code>{" "}
              and author revision metadata, and scores real ATS readability.
            </p>
          </section>

          <section className="space-y-3 text-xs leading-relaxed text-slate-700 sm:text-sm">
            <h2 className="font-display text-lg font-bold text-slate-900">
              2. Cleaning ElevenLabs, Suno &amp; Voice AI Audio
            </h2>
            <p className="text-pretty-body">
              Generated MP3, WAV, and M4A tracks often carry generator credits in ID3v2{" "}
              <code className="font-mono-tabular">TSSE</code>/<code className="font-mono-tabular">TXXX</code>{" "}
              frames, iTunes <code className="font-mono-tabular">©too</code> atoms, or Vorbis
              comments alongside high-frequency framing above typical voice presence. Inside{" "}
              <Link href="/ai-audio-cleaner" className="font-semibold text-[#2563EB] hover:underline">
                Audio AI Cleaner
              </Link>
              , FFmpeg strips all container tags (<code className="font-mono-tabular">-map_metadata -1</code>),
              applies controlled 30 Hz highpass / 18.5 kHz lowpass filtering, and writes clean MP3,
              WAV, M4A, OGG, or FLAC output.
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-700">
            <h2 className="font-display flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
              Verification Workflow
            </h2>
            <p className="text-pretty-body mt-2 leading-relaxed">
              Every uploaded file automatically displays a Before/After{" "}
              <strong>AI Risk Score (0–100)</strong> and raw tag breakdown inside the Workbench so you
              can verify zero residual metadata before downloading.
            </p>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <Link
                href="/guides/strip-c2pa-exif-ai-metadata"
                className="font-semibold text-[#2563EB] hover:underline"
              >
                ← Previous Guide: C2PA, EXIF &amp; H.264 SEI Metadata
              </Link>
              <Link
                href="/chatgpt-claude-invisible-watermark-remover"
                className="font-medium text-slate-600 hover:text-[#2563EB] hover:underline"
              >
                Scrub Invisible Unicode Text Tokens
              </Link>
              <Link
                href="/ai-audio-cleaner"
                className="font-medium text-slate-600 hover:text-[#2563EB] hover:underline"
              >
                Clean ElevenLabs &amp; Suno Audio Tags
              </Link>
            </div>
            <Link
              href="/resume-pdf-ai-remover"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <span>Strip Hidden Resume &amp; PDF Tags</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </footer>
        </article>
      </main>
    </div>
  );
}
