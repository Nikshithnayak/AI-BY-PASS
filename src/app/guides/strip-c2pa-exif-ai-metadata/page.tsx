import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { buildBreadcrumbListJsonLd, getSiteUrl, SITE_NAME } from "@/lib/seo";

const SLUG = "strip-c2pa-exif-ai-metadata";
const META_TITLE = "C2PA, PNG Prompts & H.264 SEI Guide";
const TITLE = "How C2PA, PNG Prompts & H.264 SEI AI Metadata Work";
const DESCRIPTION =
  "Technical breakdown of PNG tEXt/iTXt chunks, C2PA JUMBF provenance manifests, EXIF/GPS tags, and H.264 SEI NAL units—plus clean sRGB and FFmpeg scrubbing.";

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

export default function StripC2paMetadataGuidePage() {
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
        datePublished: "2026-11-28",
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
            { label: "C2PA & Container Metadata" },
          ]}
        />

        <article className="space-y-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <header className="space-y-3 border-b border-slate-200 pb-6">
            <p className="font-mono-tabular text-[11px] font-medium text-slate-500">
              By{" "}
              <Link href="/authors/nikshith-nayak" className="font-semibold text-[#2563EB] hover:underline">
                Nikshith Nayak
              </Link>{" "}
              · Published November 28, 2026 · Updated December 2, 2026 · Verified on Sharp 0.34 &amp; FFmpeg
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {TITLE}
            </h1>
            <div className="rounded-xl border border-blue-200/70 bg-blue-50/50 p-4 text-xs leading-relaxed text-slate-700 sm:text-[13px]">
              <strong>Summary:</strong> Visual AI tools and modern cameras attach provenance and
              workflow secrets inside binary container segments—not the visible pixels themselves.
              Decoding pixels cleanly into sRGB buffers (for images) or stripping ISO BMFF boxes and
              H.264/HEVC SEI NAL units (for video) removes traceable container and prompt metadata.
              Audit any PNG, JPEG, or WebP header locally using our{" "}
              <Link href="/tools/metadata-inspector" className="font-semibold text-[#2563EB] hover:underline">
                Browser Metadata Inspector
              </Link>{" "}
              before cleaning.
            </div>
          </header>

          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Where Image &amp; Video Files Store Traceable AI Signals
            </h2>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="border-b border-slate-200 px-3 py-2.5">Format</th>
                    <th className="border-b border-slate-200 px-3 py-2.5">Container Location</th>
                    <th className="border-b border-slate-200 px-3 py-2.5">Typical Payload</th>
                    <th className="border-b border-slate-200 px-3 py-2.5">Cleaning Method</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-700">
                  <tr>
                    <td className="px-3 py-2.5 font-mono-tabular font-semibold">PNG</td>
                    <td className="px-3 py-2.5 font-mono-tabular">tEXt / zTXt / iTXt</td>
                    <td className="px-3 py-2.5">ComfyUI workflow JSON, A1111 prompts, seed &amp; LoRA weights</td>
                    <td className="px-3 py-2.5">Fresh pixel decode + clean PNG encode</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2.5 font-mono-tabular font-semibold">JPG / WebP</td>
                    <td className="px-3 py-2.5 font-mono-tabular">APP1 (EXIF/XMP), APP11 (JUMBF)</td>
                    <td className="px-3 py-2.5">OpenAI / Firefly C2PA manifests, GPS lat/lng, camera serials</td>
                    <td className="px-3 py-2.5">Pixel re-encode into sRGB discarding APP chunks</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2.5 font-mono-tabular font-semibold">MP4 / MOV</td>
                    <td className="px-3 py-2.5 font-mono-tabular">udta / meta / moov / SEI NAL</td>
                    <td className="px-3 py-2.5">Lavf / Sora / Runway encoder strings, GPS atoms, user_data</td>
                    <td className="px-3 py-2.5">FFmpeg <code className="font-mono-tabular">-map_metadata -1</code> + <code className="font-mono-tabular">filter_units</code></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3 text-xs leading-relaxed text-slate-700 sm:text-sm">
            <h2 className="font-display text-lg font-bold text-slate-900">
              1. Why Resaving in Casual Editors Often Leaks Metadata
            </h2>
            <p className="text-pretty-body">
              Standard viewers and basic crop utilities copy original EXIF, XMP, and PNG text
              ancillary chunks directly into the saved file. Worse, some tools rewrite only basic
              EXIF dates while leaving intact JUMBF boxes (C2PA manifests) or QuickTime{" "}
              <code className="font-mono-tabular">com.apple.quicktime.location.ISO6709</code>{" "}
              coordinates inside video tracks.
            </p>
            <p className="text-pretty-body">
              Inside{" "}
              <Link href="/ai-image-remover" className="font-semibold text-[#2563EB] hover:underline">
                AI Content Remover Image Cleaner
              </Link>
              , every clean export discards ancestor metadata buffers completely, normalizes color
              into standard sRGB channels, and recomputes your live{" "}
              <strong>Before/After AI Risk Score (0–100)</strong> on the freshly written file. If
              compression softens edges, you can chain{" "}
              <Link href="/video-image-enhancer" className="font-semibold text-[#2563EB] hover:underline">
                HD Image Enhance
              </Link>{" "}
              right after cleaning without writing generator tags back into the header.
            </p>
          </section>

          <section className="space-y-3 text-xs leading-relaxed text-slate-700 sm:text-sm">
            <h2 className="font-display text-lg font-bold text-slate-900">
              2. How H.264/HEVC Bitstream SEI Filtering Works for Videos
            </h2>
            <p className="text-pretty-body">
              Simply copying a video stream with <code className="font-mono-tabular">-c copy</code>{" "}
              even alongside <code className="font-mono-tabular">-map_metadata -1</code> only cleans
              the container wrapper—Supplemental Enhancement Information (SEI) messages stored
              inside the compressed H.264 or HEVC bitstream (such as x264 option strings or model
              watermarks) survive container remuxing. Applying FFmpeg bitstream filtering (
              <code className="font-mono-tabular">h264_metadata</code> /{" "}
              <code className="font-mono-tabular">filter_units=remove_types=6</code>) strips SEI
              user data, and full Deep Clean re-encoding refreshes GOP keyframes and audio AAC
              streams.
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-700">
            <h2 className="font-display flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
              Honest Scope &amp; Technical Limits
            </h2>
            <p className="text-pretty-body mt-2 leading-relaxed">
              Deterministic scrubbing guarantees container tags, C2PA manifests, GPS coordinates, and
              SEI bitstream headers are removed. No tool can honestly claim to bypass future
              server-side visual neural classifiers solely by header removal; however, clean pixel
              re-encoding plus denoise and unsharp restoration alters pixel-level micro-statistics
              while keeping perceptual quality sharp.
            </p>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <Link
                href="/guides/clean-ai-watermarks-pdf-resumes-audio"
                className="font-semibold text-[#2563EB] hover:underline"
              >
                Next Guide: Unicode Watermarks, DOCX &amp; Audio AI Tags →
              </Link>
              <Link
                href="/metadata-inspector"
                className="font-medium text-slate-600 hover:text-[#2563EB] hover:underline"
              >
                Free C2PA &amp; EXIF Metadata Inspector
              </Link>
              <Link
                href="/gemini-watermark-remover"
                className="font-medium text-slate-600 hover:text-[#2563EB] hover:underline"
              >
                Clean Gemini Corner Logos
              </Link>
            </div>
            <Link
              href="/ai-image-remover"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <span>Strip Image C2PA &amp; EXIF Metadata</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </footer>
        </article>
      </main>
    </div>
  );
}
