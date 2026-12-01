import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  FileText,
  Film,
  Image as ImageIcon,
  Music,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { LANDING_FAQS, TECHNICAL_GUIDES, TOOL_HUBS } from "@/lib/seo";

const CAPABILITY_ROWS = [
  {
    category: "Images (PNG, JPG, WebP)",
    signalsRemoved: "Gemini corner stars, PNG prompts (ComfyUI/A1111), OpenAI C2PA, EXIF & GPS",
    bonusTools: "Watermark Remover + HD Image Enhance + IMG → MP4 (Paid)",
    quota: "2/day Free · 20/mo ₹89 · Unlimited ₹249",
    href: "/ai-image-remover",
  },
  {
    category: "Videos & Reels (MP4, MOV, WebM)",
    signalsRemoved: "Corner logos (Veo/Sora/Kling), H.264/HEVC SEI NALs, QuickTime GPS atoms",
    bonusTools: "Corner Delogo + HD & 4K 60fps Video Boost (Paid)",
    quota: "1/day Free · 10/mo ₹89 · Unlimited ₹249",
    href: "/ai-video-cleaner",
  },
  {
    category: "Music & Voice (MP3, WAV, M4A, OGG, FLAC)",
    signalsRemoved: "ID3/Vorbis/MP4 generator tags (ElevenLabs, Suno, Udio) + >18.5 kHz band",
    bonusTools: "Lossy/Lossless export (MP3, WAV, M4A, OGG, FLAC)",
    quota: "2/day Free · 20/mo ₹89 · Unlimited ₹249",
    href: "/ai-audio-cleaner",
  },
  {
    category: "Documents & PPTX (PDF, DOCX, PPTX)",
    signalsRemoved: "Zero-width Unicode (U+200B/TAG), homoglyphs, w:rsid trails, PPTX notes",
    bonusTools: "Real ATS Resume Readiness Audit + AI Cliché Check",
    quota: "2/day Free · 20/mo ₹89 · Unlimited ₹249",
    href: "/resume-pdf-ai-remover",
  },
];

export function SeoLandingSection() {
  return (
    <section
      aria-label="AI Content Remover Capabilities, Formats, Comparison Matrix, and FAQ"
      className="border-t border-slate-200 bg-white px-4 py-14 sm:px-6"
    >
      <div className="mx-auto max-w-5xl space-y-12">
        <div className="max-w-2xl space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
            AI Content Remover · Forensics &amp; Sanitization Engine
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Inspect Every Hidden Tag, Clean in One Click, and Enhance Output Quality
          </h2>
          <p className="text-pretty-body text-sm leading-relaxed text-slate-600">
            Upload photos, videos, audio tracks, resumes, PDFs, or PowerPoint decks into an isolated
            workspace. Inspect your live AI Risk Score (0–100), scrub traceable metadata in one
            click, restore clarity with HD/4K enhancers, and convert formats cleanly.
          </p>
        </div>

        {/* Asymmetric 2x2 capability overview */}
        <div className="grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-[#2563EB]">
                <ImageIcon className="h-4 w-4" />
              </div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                <Link href="/ai-image-remover" className="hover:text-[#2563EB]">
                  Clean Images, HD Boost &amp; IMG → MP4
                </Link>
              </h3>
            </div>
            <p className="text-pretty-body text-xs leading-relaxed text-slate-600">
              Strips EXIF camera serials, GPS coordinates, PNG prompt workflows, and C2PA manifests
              by decoding clean sRGB pixels—then boosts sharpness with HD Image Enhance or exports an
              H.264 MP4 clip.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-[#2563EB]">
                <Film className="h-4 w-4" />
              </div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                <Link href="/ai-video-cleaner" className="hover:text-[#2563EB]">
                  Video AI Deep Clean &amp; 4K 60fps Enhancer
                </Link>
              </h3>
            </div>
            <p className="text-pretty-body text-xs leading-relaxed text-slate-600">
              Purges QuickTime atoms, chapters, H.264/HEVC SEI user_data NAL units, and refreshes
              pixel/AAC fingerprints. Chain HD Video Boost or 4K 60fps Lanczos upscaling directly on
              clean exports.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-[#2563EB]">
                <Music className="h-4 w-4" />
              </div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                <Link href="/ai-audio-cleaner" className="hover:text-[#2563EB]">
                  Audio AI &amp; Voice Clone Cleaner (MP3 / WAV / M4A)
                </Link>
              </h3>
            </div>
            <p className="text-pretty-body text-xs leading-relaxed text-slate-600">
              Detects ElevenLabs, Suno, Udio, and Lavf generator tags across MP3, WAV, M4A, OGG, and
              FLAC files, strips ID3/Vorbis/MP4 metadata, and attenuates ultrasonic bands above 18.5
              kHz.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-[#2563EB]">
                <FileText className="h-4 w-4" />
              </div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                <Link href="/resume-pdf-ai-remover" className="hover:text-[#2563EB]">
                  Resumes, PDF &amp; PPTX Watermark &amp; ATS Cleaner
                </Link>
              </h3>
            </div>
            <p className="text-pretty-body text-xs leading-relaxed text-slate-600">
              Removes invisible zero-width Unicode watermarks, homoglyphs, DOCX w:rsid edit
              trails, PPTX notes, and PDF XMP creator tags while verifying real ATS parseability.
            </p>
          </article>
        </div>

        {/* Comparison Table Snippet target */}
        <div className="space-y-3">
          <h2 className="font-display text-base font-bold text-slate-900">
            Supported Media Matrix: What Gets Cleaned &amp; Exported
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-4 py-3">Format Category</th>
                  <th className="border-b border-slate-200 px-4 py-3">Signals Audited &amp; Stripped</th>
                  <th className="border-b border-slate-200 px-4 py-3">Enhancement &amp; Conversion</th>
                  <th className="border-b border-slate-200 px-4 py-3">Allowance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                {CAPABILITY_ROWS.map((row) => (
                  <tr key={row.category} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <Link href={row.href} className="hover:text-[#2563EB] hover:underline">
                        {row.category}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{row.signalsRemoved}</td>
                    <td className="px-4 py-3 text-slate-600">{row.bonusTools}</td>
                    <td className="px-4 py-3 font-mono-tabular text-[11px] font-medium text-slate-800">
                      {row.quota}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Storage & E-E-A-T Engineering Disclosure */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
              Free 50 MB · Starter ₹89 (~$0.96) · Pro ₹249 (~$2.69)
            </h2>
            <p className="text-pretty-body mt-2 text-xs leading-relaxed text-slate-600">
              Free accounts include 50 MB workshop storage with 48h auto-delete (no AI Enhance or
              Visible Watermark Removal). Starter (₹89 / ~$0.96/mo) gives 20 images + 10 videos +
              20 audio + 20 docs, Watermark Remover &amp; HD/4K Boost (150 MB). Pro Unlimited (₹249 /
              ~$2.69/mo) unlocks unlimited runs, 250 MB storage, and 30-day retention.
            </p>
            <div className="mt-4">
              <Link
                href="/billing"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Compare Free &amp; Pro Plans
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-slate-900">
              <BookOpen className="h-4 w-4 text-[#2563EB]" />
              Engineering Guides &amp; Honest Methodology
            </h2>
            <p className="text-pretty-body mt-2 text-xs leading-relaxed text-slate-600">
              Every risk score comes directly from inspectable file chunks, Unicode character
              counts, and container headers—never guesswork. Read how our deterministic cleaners
              work:
            </p>
            <ul className="mt-3 space-y-1.5 text-xs">
              {TECHNICAL_GUIDES.map((g) => (
                <li key={g.slug}>
                  <Link
                    href={`/guides/${g.slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
                  >
                    <span>{g.title}</span>
                    <ArrowRight className="h-3 w-3 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Accessible Native FAQ Accordion */}
        <div className="space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            Frequently Asked Questions
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {LANDING_FAQS.map((faq) => (
              <details
                key={faq.question}
                open
                className="group rounded-xl border border-slate-200 bg-white p-4"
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
        </div>

        <footer className="space-y-4 border-t border-slate-200 pt-6 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-700">Specialized Studio Tools:</span>
            {TOOL_HUBS.map((hub) => (
              <Link
                key={hub.slug}
                href={`/${hub.slug}`}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 transition hover:border-[#2563EB] hover:bg-white hover:text-[#2563EB]"
              >
                <span>{hub.navLabel}</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>AI Content Remover · aicontentremover.in</span>
            <nav aria-label="Footer links" className="flex flex-wrap items-center gap-4">
              <Link href="/guides" className="hover:text-slate-900 hover:underline">
                Technical Guides
              </Link>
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
