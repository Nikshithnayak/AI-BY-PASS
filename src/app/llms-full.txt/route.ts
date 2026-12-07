import { getSiteUrl, LANDING_FAQS, TECHNICAL_GUIDES, TOOL_HUBS } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = getSiteUrl();

  const sections: string[] = [
    "# AI CONTENT REMOVER — Full Technical Reference",
    "",
    `Canonical URL: ${siteUrl}/`,
    `Agentic Resource Discovery: ${siteUrl}/.well-known/ard.json`,
    "",
    "## What AI CONTENT REMOVER Does (Honest Technical Scope)",
    "- Strips EXIF, XMP, IPTC, C2PA JUMBF manifests, PNG prompt chunks (ComfyUI, Automatic1111, Flux), H.264/HEVC SEI NALs, QuickTime atoms, audio ID3/BEXT/Vorbis headers, and document Unicode zero-width/homoglyph/w:rsid signatures.",
    "- Removes visible corner watermarks from images (Gemini ★ Onion-Peel multi-ring extrapolation + optional cloud FAL Bria neural fill) and videos (interactive frame scrubber + Single/Dual-Corner FFmpeg delogo + 4K 60fps enhancement).",
    "- Does NOT falsely claim bypass of external neural watermarking or third-party statistical AI prose detectors.",
    "",
    "## Tool Hubs",
    ...TOOL_HUBS.flatMap((hub) => [
      `### ${hub.title} (${siteUrl}/${hub.slug})`,
      hub.metaDescription,
      `Quick Answer: ${hub.quickAnswer}`,
      ...hub.faqs.map((f) => `- Q: ${f.question}\n  A: ${f.answer}`),
      "",
    ]),
    "## Technical Guides (Markdown Mirrors)",
    ...TECHNICAL_GUIDES.map(
      (g) => `- ${g.title}: ${siteUrl}/guides/${g.slug} (Markdown: ${siteUrl}/guides/${g.slug}/md)`
    ),
    "",
    "## General FAQs",
    ...LANDING_FAQS.map((f) => `- **${f.question}**: ${f.answer}`),
    "",
    "## Developer REST API",
    `- Public/Rate-Limited Text Scrubber: POST ${siteUrl}/api/v1/text/clean`,
    `- Presign Upload (Session or Bearer acr_live_*): POST ${siteUrl}/api/v1/uploads/presign`,
    `- Watermark Eraser (Starter/Pro): POST ${siteUrl}/api/v1/media/{id}/watermark`,
    "",
    "## Free Micro-Tools & Trust Pages",
    `- Free AI Metadata & C2PA Inspector (Images & Videos, zero upload, JSON export): ${siteUrl}/metadata-inspector`,
    `- Browser Metadata & Unicode Inspector (no upload): ${siteUrl}/tools/metadata-inspector`,
    `- Browser Unicode Text Cleaner (no upload): ${siteUrl}/tools/unicode-text-cleaner`,
    `- Browser Video Metadata Checker (no upload): ${siteUrl}/tools/video-metadata-checker`,
    `- About AI Content Remover: ${siteUrl}/about`,
    `- Founder & Technical Author (Nikshith Nayak): ${siteUrl}/authors/nikshith-nayak`,
    `- Contact & Support: ${siteUrl}/contact`,
  ];

  return new Response(sections.join("\n") + "\n", {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
