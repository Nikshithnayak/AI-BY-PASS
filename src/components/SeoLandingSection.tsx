import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Minus,
  Music,
  ShieldCheck,
} from "lucide-react";
import { PricingStrip } from "@/components/PricingStrip";
import {
  FREE_QUOTA_DEFAULTS,
  PRO_PLAN_DEFAULTS,
  STARTER_PLAN_DEFAULTS,
} from "@/lib/pricing";
import { LANDING_FAQS, TECHNICAL_GUIDES, TOOL_HUBS } from "@/lib/seo";

const CAPABILITY_ROWS = [
  {
    category: "Images (PNG, JPG, WebP)",
    signalsRemoved: "Instagram AI Info IPTC tags, Gemini corner stars, ComfyUI PNG prompts, EXIF & C2PA",
    bonusTools: "Watermark Remover + HD Image Enhance + IMG → MP4 (Paid)",
    quota: `${FREE_QUOTA_DEFAULTS.imagesPerDay}/day Free · 20/mo $${STARTER_PLAN_DEFAULTS.priceUsdFormatted} · Unlimited $${PRO_PLAN_DEFAULTS.priceUsdFormatted}`,
    href: "/ai-image-remover",
  },
  {
    category: "Videos & Reels (MP4, MOV, WebM)",
    signalsRemoved: "Corner logos (Veo/Sora/Kling), H.264/HEVC SEI NALs, QuickTime GPS & Lavf strings",
    bonusTools: "Corner Delogo + HD & 4K 60fps Video Boost (Paid)",
    quota: `${FREE_QUOTA_DEFAULTS.videosPerDay}/day Free · 10/mo $${STARTER_PLAN_DEFAULTS.priceUsdFormatted} · Unlimited $${PRO_PLAN_DEFAULTS.priceUsdFormatted}`,
    href: "/ai-video-cleaner",
  },
  {
    category: "Music & Voice (MP3, WAV, M4A, OGG, FLAC)",
    signalsRemoved: "ID3/Vorbis/MP4 generator tags (ElevenLabs, Suno, Udio) + >18.5 kHz band",
    bonusTools: "Lossy/Lossless export (MP3, WAV, M4A, OGG, FLAC)",
    quota: `${FREE_QUOTA_DEFAULTS.audioPerDay}/day Free · 20/mo $${STARTER_PLAN_DEFAULTS.priceUsdFormatted} · Unlimited $${PRO_PLAN_DEFAULTS.priceUsdFormatted}`,
    href: "/ai-audio-cleaner",
  },
  {
    category: "Documents & PPTX (PDF, DOCX, PPTX)",
    signalsRemoved: "Zero-width Unicode (U+200B/TAG), homoglyphs, w:rsid trails, PPTX notes",
    bonusTools: "Real ATS Resume Readiness Audit + AI Cliché Check",
    quota: `${FREE_QUOTA_DEFAULTS.documentsPerDay}/day Free · 20/mo $${STARTER_PLAN_DEFAULTS.priceUsdFormatted} · Unlimited $${PRO_PLAN_DEFAULTS.priceUsdFormatted}`,
    href: "/resume-pdf-ai-remover",
  },
];

const SUPPORTED_PLATFORMS = [
  {
    group: "AI Image Generators",
    items: [
      "Google Gemini Stars",
      "OpenAI / ChatGPT (C2PA)",
      "ComfyUI Workflows",
      "Automatic1111 / Flux",
      "Midjourney",
      "Adobe Firefly XMP",
    ],
  },
  {
    group: "Videos, Reels & Audio",
    items: [
      "Google Veo",
      "OpenAI Sora",
      "Runway Gen-3",
      "Kling & Pika",
      "ElevenLabs Voice",
      "Suno & Udio Music",
    ],
  },
  {
    group: "Docs, Slides & Resumes",
    items: [
      "ChatGPT DOCX / PDF",
      "Claude Unicode Trails",
      "Gemini Text Exports",
      "DeepSeek Formatting",
      "Word w:rsid History",
      "PowerPoint PieceInfo",
    ],
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Choose Your Media Category",
    detail:
      "Select Images, Videos & Reels, Music & Voice, or Docs & PPTX inside AI CONTENT REMOVER.",
  },
  {
    step: "02",
    title: "Inspect Live AI Risk Score",
    detail:
      "Review every embedded C2PA manifest, PNG prompt chunk, SEI NALU, or hidden Unicode watermark.",
  },
  {
    step: "03",
    title: "Clean Metadata or Corner Logos",
    detail:
      "Click Remove AI Content for instant container/metadata cleaning, or erase visible corner watermarks.",
  },
  {
    step: "04",
    title: "Boost Clarity & Convert Formats",
    detail:
      "Optionally upscale photos 2× HD, boost reels to 4K 60fps, or convert cleanly between JPG/PNG/WebP/MP4.",
  },
  {
    step: "05",
    title: "Verify Before/After & Download",
    detail:
      "Confirm zero remaining metadata tags on the split comparison canvas and download your clean export.",
  },
];

const COMPARE_ROWS = [
  {
    feature: "Strips EXIF, XMP, PNG tEXt & C2PA JUMBF",
    acr: "Yes (all in one export + browser inspector)",
    c2paTool: "Yes (client-side metadata strip)",
    exifTool: "Metadata only (CLI)",
    cropBlur: "Partial (often keeps PNG chunks)",
  },
  {
    feature: "Visible Corner Watermark Removal (Gemini / Reels)",
    acr: "Onion-Peel Smart Fill + Optional Neural + Video Delogo",
    c2paTool: "No pixel repair",
    exifTool: "No pixel repair",
    cropBlur: "Crops composition or blurs corner",
  },
  {
    feature: "Video SEI NAL & QuickTime Atom Cleaning + 4K 60fps",
    acr: "Yes (FFmpeg bitstream + container + 4K Boost)",
    c2paTool: "Mostly image-only",
    exifTool: "Read-mostly / no bitstream filter",
    cropBlur: "No",
  },
  {
    feature: "Audio AI Tags (ElevenLabs / Suno / ID3 / Vorbis)",
    acr: "Yes (tag strip + >18.5 kHz spectral attenuation)",
    c2paTool: "No",
    exifTool: "Metadata read/limited write",
    cropBlur: "No",
  },
  {
    feature: "Docs, Resumes & PPTX Unicode / w:rsid / PieceInfo",
    acr: "Yes (PDF, DOCX, PPTX + ATS check + Text Cleaner)",
    c2paTool: "No Unicode/w:rsid scrubbing",
    exifTool: "PDF/XMP metadata only",
    cropBlur: "No",
  },
  {
    feature: "Inspectable Before/After Diff & Proof Certificate JSON",
    acr: "Yes (Live Slider + Downloadable Proof JSON)",
    c2paTool: "Usually inspect-only or strip-only",
    exifTool: "CLI text dump only",
    cropBlur: "No proof",
  },
  {
    feature: "Transparent Claims Policy",
    acr: "Removes container tags, corner marks & Unicode hints cleanly",
    c2paTool: "Metadata scope only",
    exifTool: "Technical reference",
    cropBlur: "Often overpromises",
  },
];

export function SeoLandingSection() {
  return (
    <section
      aria-label="AI CONTENT REMOVER Capabilities, Supported Generators, How It Works, and FAQ"
      className="border-t border-slate-200 bg-white px-4 py-14 sm:px-6"
    >
      <div className="mx-auto max-w-5xl space-y-12">
        {/* Direct Entity & Definition Block for Search / AI Overviews */}
        <div className="max-w-3xl space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
            AI CONTENT REMOVER · aicontentremover.in
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            What Is AI Content Remover? Inspect &amp; Clean Signals Fast
          </h2>
          <p className="text-pretty-body text-sm leading-relaxed text-slate-600">
            <strong>AI CONTENT REMOVER</strong> is a private browser studio engineered to strip
            traceable AI metadata, C2PA Content Credentials, visible Gemini &amp; corner video
            watermarks, H.264/HEVC encoder SEI atoms, ElevenLabs/Suno audio tags, and invisible
            Unicode text watermarks from images, videos, resumes, PDFs, and PowerPoint decks—then
            boost output sharpness or convert formats cleanly.
          </p>
        </div>

        {/* 2x2 capability overview */}
        <div className="grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-[#2563EB]">
                <ImageIcon className="h-4 w-4" />
              </div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                <Link href="/ai-image-remover" className="hover:text-[#2563EB]">
                  Clean Images, Gemini Watermarks &amp; IMG → MP4
                </Link>
              </h3>
            </div>
            <p className="text-pretty-body text-xs leading-relaxed text-slate-600">
              Strips EXIF camera serials, GPS coordinates, PNG prompt workflows, and C2PA manifests
              by decoding clean sRGB pixels—erases visible bottom-right Gemini corner watermarks cleanly,
              boosts 2× HD sharpness, or converts images into MP4 clips.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-[#2563EB]">
                <Film className="h-4 w-4" />
              </div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                <Link href="/ai-video-cleaner" className="hover:text-[#2563EB]">
                  Video &amp; Reels AI Deep Clean + 4K 60fps Enhancer
                </Link>
              </h3>
            </div>
            <p className="text-pretty-body text-xs leading-relaxed text-slate-600">
              Purges QuickTime atoms, chapters, H.264/HEVC SEI user_data NAL units, and corner
              watermarks with FFmpeg delogo + organic micro-grain, then upscales to HD or 4K 60fps cleanly.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-[#2563EB]">
                <Music className="h-4 w-4" />
              </div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                <Link href="/ai-audio-cleaner" className="hover:text-[#2563EB]">
                  Audio AI &amp; Voice Tag Cleaner (MP3 / WAV / M4A)
                </Link>
              </h3>
            </div>
            <p className="text-pretty-body text-xs leading-relaxed text-slate-600">
              Detects ElevenLabs, Suno, Udio, and Lavf generator tags across MP3, WAV, M4A, OGG, and
              FLAC files, strips ID3/Vorbis/MP4 metadata, and attenuates ultrasonic bands above 18.5
              kHz cleanly.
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
              Removes invisible ChatGPT/Claude/Gemini/DeepSeek zero-width Unicode watermarks,
              homoglyphs, DOCX w:rsid edit trails, PPTX notes, and PDF XMP creator tags while checking ATS parseability.
            </p>
          </article>
        </div>

        {/* Supported AI Generators & Detection Signals */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-slate-900">
              <Layers className="h-4 w-4 text-[#2563EB]" />
              Supported AI Platforms, Watermarks &amp; File Signals Cleaned
            </h2>
            <span className="text-[11px] font-medium text-slate-500">
              Updated December 2026 · Before/After File Header Verification
            </span>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {SUPPORTED_PLATFORMS.map((group) => (
              <div
                key={group.group}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4"
              >
                <p className="font-display text-xs font-bold uppercase tracking-wider text-slate-700">
                  {group.group}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {group.items.map((item) => (
                    <span
                      key={item}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-2xs"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Step-by-Step Featured Snippet Workflow */}
        <div className="space-y-3">
          <h2 className="font-display text-base font-bold text-slate-900">
            How to Remove AI Watermarks &amp; Metadata in 5 Simple Steps
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <span className="font-mono-tabular inline-flex rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#2563EB]">
                  Step {item.step}
                </span>
                <h3 className="font-display mt-2 text-xs font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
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

        {/* Comparison vs Single-Purpose Scrubbers, CLI ExifTool & Screenshots */}
        <div id="compare-approaches" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                How AI Content Remover Compares vs. Screenshots &amp; CLI Tools
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Compare full container cleaning (C2PA, EXIF, SEI, Unicode, audio tags &amp; corner
                watermark repair) against metadata-only scripts and destructive screenshots.
              </p>
            </div>
            <Link
              href="/tools/metadata-inspector"
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Verify headers offline →
            </Link>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Capability</th>
                  <th className="px-4 py-3 text-[#2563EB]">AI CONTENT REMOVER</th>
                  <th className="px-4 py-3">Browser C2PA Strippers</th>
                  <th className="px-4 py-3">CLI ExifTool</th>
                  <th className="px-4 py-3">Screenshots / Crops</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {COMPARE_ROWS.map((row) => (
                  <tr key={row.feature}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{row.feature}</td>
                    <td className="px-4 py-3 font-medium text-emerald-800">
                      <span className="inline-flex items-start gap-1.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{row.acr}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{row.c2paTool}</td>
                    <td className="px-4 py-3 text-slate-600">{row.exifTool}</td>
                    <td className="px-4 py-3 text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Minus className="h-3 w-3 shrink-0" />
                        <span>{row.cropBlur}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
              <p className="font-semibold text-slate-900">1. Verify Images (PNG / JPG / WebP)</p>
              <code className="font-mono-tabular mt-1.5 block text-[11px] text-[#2563EB]">
                exiftool -a -u -g1 clean.png
              </code>
              <p className="mt-1 text-[11px] text-slate-600">
                Confirms zero <code className="font-mono-tabular">tEXt</code> prompt graphs, EXIF
                serials, or JUMBF C2PA boxes remain.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
              <p className="font-semibold text-slate-900">2. Verify Video (MP4 / MOV / WebM)</p>
              <code className="font-mono-tabular mt-1.5 block text-[11px] text-[#2563EB]">
                ffprobe -show_format -show_streams clean.mp4
              </code>
              <p className="mt-1 text-[11px] text-slate-600">
                Confirms stripped QuickTime <code className="font-mono-tabular">encoder</code> atoms
                and clean H.264/HEVC streams.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
              <p className="font-semibold text-slate-900">3. Verify Docs &amp; Unicode Offline</p>
              <Link
                href="/tools/unicode-text-cleaner"
                className="font-mono-tabular mt-1.5 inline-block text-[11px] font-semibold text-[#2563EB] hover:underline"
              >
                Zero-Upload Unicode Text Cleaner →
              </Link>
              <p className="mt-1 text-[11px] text-slate-600">
                Confirms zero <code className="font-mono-tabular">U+200B</code>, Tag blocks, or
                Cyrillic lookalikes remain in pasted text.
              </p>
            </div>
          </div>
        </div>

        <PricingStrip />

        {/* Plans & Engineering Methodology */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
              Why Creators Use AI Content Remover Before Publishing
            </h2>
            <p className="text-pretty-body mt-2 text-xs leading-relaxed text-slate-600">
              Instead of opaque screenshots, <strong>AI Content Remover</strong> strips Instagram{" "}
              <code className="font-mono-tabular">DigitalSourceType</code> tags, LinkedIn/Adobe C2PA
              manifests, ComfyUI workflow chunks, and camera GPS EXIF data while showing a live
              before/after report. Browser inspection is unlimited free; server scrubbing runs{" "}
              {FREE_QUOTA_DEFAULTS.imagesPerDay} images, {FREE_QUOTA_DEFAULTS.documentsPerDay} docs,{" "}
              {FREE_QUOTA_DEFAULTS.audioPerDay} audio &amp; {FREE_QUOTA_DEFAULTS.videosPerDay}{" "}
              video/day free with zero sign-up.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link
                href="/ai-image-remover"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8]"
              >
                <span>Open Image &amp; C2PA Remover</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/billing"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:border-[#2563EB]"
              >
                Plans &amp; Pricing ($
                {STARTER_PLAN_DEFAULTS.priceUsdFormatted} Starter · $
                {PRO_PLAN_DEFAULTS.priceUsdFormatted} Pro)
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
              counts, and container headers—never guesswork. Container and corner watermark cleaning
              does not alter third-party visual neural detectors or invisible frequency watermarks.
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
            <span>AI CONTENT REMOVER · aicontentremover.in</span>
            <nav aria-label="Footer links" className="flex flex-wrap items-center gap-4">
              <Link href="/tools/metadata-inspector" className="hover:text-slate-900 hover:underline">
                Free Metadata Inspector
              </Link>
              <Link href="/tools/unicode-text-cleaner" className="hover:text-slate-900 hover:underline">
                Unicode Text Cleaner
              </Link>
              <Link href="/tools/video-metadata-checker" className="hover:text-slate-900 hover:underline">
                Video Header Checker
              </Link>
              <Link href="/developers" className="hover:text-slate-900 hover:underline">
                Developer API
              </Link>
              <Link href="/guides" className="hover:text-slate-900 hover:underline">
                Technical Guides
              </Link>
              <Link href="/billing" className="hover:text-slate-900 hover:underline">
                Plans &amp; Pricing
              </Link>
              <Link href="/about" className="hover:text-slate-900 hover:underline">
                About
              </Link>
              <Link href="/authors/nikshith-nayak" className="hover:text-slate-900 hover:underline">
                Author
              </Link>
              <Link href="/contact" className="hover:text-slate-900 hover:underline">
                Contact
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
