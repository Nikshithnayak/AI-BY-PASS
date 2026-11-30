import Link from "next/link";
import { ArrowRight, CheckCircle2, FileText, Film, Image as ImageIcon, ShieldCheck } from "lucide-react";
import { LANDING_FAQS, TOOL_HUBS } from "@/lib/seo";

export function SeoLandingSection() {
  return (
    <section
      aria-label="AI Content Remover Features and FAQ"
      className="border-t border-slate-200 bg-white px-4 py-14 sm:px-6"
    >
      <div className="mx-auto max-w-5xl space-y-12">
        <div className="max-w-2xl space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
            Ai Media Bypass · Privacy &amp; Format Studio
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            One-Click AI Content Remover for Images, Videos &amp; Documents
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Remove AI generator signatures, tracking metadata, GPS coordinates, and hidden
            Unicode watermarks in one click, or convert media cleanly between JPG, PNG,
            WebP, and H.264 MP4.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-[#2563EB]">
              <ImageIcon className="h-4 w-4" />
            </div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Clean Images &amp; Convert to JPG / PNG / MP4
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Strips EXIF, GPS, IPTC, XMP, and PNG workflow prompts, or turns any image
              into a metadata-free JPG, PNG, WebP, or MP4 clip.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-[#2563EB]">
              <Film className="h-4 w-4" />
            </div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Video AI Deep Clean &amp; MP4 / Image Export
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Removes container tags, chapters, H.264/HEVC SEI user data, and resets pixel/audio
              fingerprints, or exports clean MP4, JPG, PNG, and WebP frames.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-[#2563EB]">
              <FileText className="h-4 w-4" />
            </div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Resumes, PDF &amp; PowerPoint AI Cleaner
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Clears PDF Info/XMP metadata, DOCX revision IDs, PPTX slide notes, hidden
              Unicode watermarks, and repetitive AI phrasing for ATS-safe documents.
            </p>
          </article>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display flex items-center gap-2 text-base font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                Free 50 MB Workspace vs Pro 250 MB (1-Month Retention)
              </h2>
              <p className="text-xs text-slate-600">
                Free accounts get 50 MB storage with automatic 48-hour archive purge. Pro
                ($1/month) unlocks 250 MB storage, 1-month data retention, priority worker queue,
                250 MB video uploads, and bulk 50-file ZIP exports.
              </p>
            </div>
            <Link
              href="/billing"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Compare Free &amp; Pro Plans
            </Link>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            Frequently Asked Questions
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {LANDING_FAQS.map((faq) => (
              <div
                key={faq.question}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <h3 className="font-display text-xs font-bold text-slate-900">
                  {faq.question}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </div>

        <footer className="space-y-4 border-t border-slate-200 pt-6 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-700">Specialized Cleaners:</span>
            {TOOL_HUBS.map((hub) => (
              <Link
                key={hub.slug}
                href={`/${hub.slug}`}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <span>{hub.navLabel}</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>Ai Media Bypass · aicontentremover.in</span>
            <nav aria-label="Footer links" className="flex flex-wrap items-center gap-4">
              <Link href="/billing" className="hover:text-slate-900 hover:underline">
                Plans &amp; Pricing
              </Link>
              <Link href="/register" className="hover:text-slate-900 hover:underline">
                Create Free Account
              </Link>
              <Link href="/privacy-policy" className="hover:text-slate-900 hover:underline">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:text-slate-900 hover:underline">
                Terms of Service
              </Link>
            </nav>
          </div>
        </footer>
      </div>
    </section>
  );
}
