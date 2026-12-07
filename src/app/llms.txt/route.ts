import { getSiteUrl, TECHNICAL_GUIDES, TOOL_HUBS } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = getSiteUrl();

  const lines = [
    "# AI Content Remover",
    "",
    "> Dedicated browser studio for removing AI watermarks, C2PA tags, H.264/HEVC SEI atoms, ElevenLabs/Suno voice watermarks, and PDF/DOCX/PPTX Unicode watermarks, plus HD and 4K 60fps enhancement.",
    "",
    "Plans: Free ($0, 50 MB storage, 48h auto-delete, daily limits, no AI Enhance/Watermark Remover); Starter ($0.96/mo, 20 images + 10 videos + 20 audio + 20 docs, Gemini & video watermark remover + HD/4K boost, 150 MB); Pro Unlimited ($2.69/mo, unlimited cleaning & 4K 60fps enhancers, 250 MB storage, 30-day retention).",
    "",
    "## Cleaning & Enhancement Tools",
    `- [Studio Workbench](${siteUrl}/): Upload Images, MP4/MOV/WebM Videos, MP3/WAV/M4A Audio, or PDF/DOCX/PPTX Resumes to audit AI Risk Score and clean in one click`,
    `- [Free Browser Metadata Inspector](${siteUrl}/tools/metadata-inspector): Zero-upload PNG/JPEG/WebP header & invisible Unicode watermark scanner and scrubber running 100% locally in browser`,
    `- [Free Unicode Text Cleaner](${siteUrl}/tools/unicode-text-cleaner): Zero-upload zero-width character (U+200B), Tag block, and Cyrillic homoglyph cleaner in browser`,
    `- [Free Video Metadata Checker](${siteUrl}/tools/video-metadata-checker): Zero-upload MP4/MOV/WebM atom and C2PA UUID header inspector in browser`,
    ...TOOL_HUBS.map(
      (hub) => `- [${hub.title}](${siteUrl}/${hub.slug}): ${hub.metaDescription}`
    ),
    "",
    "## Technical Guides & Methodology",
    `- [Technical Forensics & Cleaning Guides](${siteUrl}/guides): Engineering documentation covering C2PA JUMBF, PNG workflow tags, SEI NAL units, and Unicode watermarks`,
    ...TECHNICAL_GUIDES.map(
      (guide) => `- [${guide.title}](${siteUrl}/guides/${guide.slug}): ${guide.summary}`
    ),
    "",
    "## Pricing, Company & Legal",
    `- [About AI Content Remover](${siteUrl}/about): Engineering mission, transparent limitations & deterministic architecture`,
    `- [Founder & Author Profile](${siteUrl}/authors/nikshith-nayak): Technical guides and maintainer bio for Nikshith Nayak`,
    `- [Contact & Support](${siteUrl}/contact): Direct billing, security, and API support`,
    `- [Compare Approaches](${siteUrl}/compare): Transparent side-by-side comparison vs CLI EXIF tools and crop-only editors`,
    `- [Developer REST API](${siteUrl}/developers): Bearer acr_live_* API documentation & text-cleaning endpoint`,
    `- [Full LLMs Documentation](${siteUrl}/llms-full.txt): Extended technical specification, FAQs, and JSON catalog`,
    `- [Agentic Resource Discovery Manifest](${siteUrl}/.well-known/ard.json): ARD v0.91 machine-readable tool discovery catalog`,
    `- [Plans & Billing](${siteUrl}/billing): Compare Free ($0, 50 MB / 48h), Starter ($0.96/mo, 150 MB), and Pro Unlimited ($2.69/mo, 250 MB / 30-day retention)`,
    `- [Privacy Policy](${siteUrl}/privacy-policy): Automatic purge rules, isolated workspaces, and hashed abuse-prevention policy`,
    `- [Terms of Service](${siteUrl}/terms): Acceptable use and ownership terms`,
  ];

  return new Response(lines.join("\n") + "\n", {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
