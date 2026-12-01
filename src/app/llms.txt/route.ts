import { getSiteUrl, TECHNICAL_GUIDES, TOOL_HUBS } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = getSiteUrl();

  const lines = [
    "# AI Content Remover (Ai Media Bypass)",
    "",
    "> One-click browser studio to inspect AI Risk Score (0-100), strip EXIF, C2PA, H.264 SEI, ElevenLabs/Suno audio tags, and PDF/DOCX/PPTX Unicode watermarks, restore crispness with HD & 4K 60fps enhancers, and convert formats cleanly.",
    "",
    "Free tier provides 50 MB workshop storage (48h auto-delete) and daily quotas (2 images, 2 documents, 2 audio tracks, 1 video render per UTC day). Pro ($1/month) unlocks 250 MB storage, 30-day archive retention, unlimited daily cleaning, 250 MB video uploads, and priority worker queue.",
    "",
    "## Cleaning & Enhancement Tools",
    `- [Studio Workbench](${siteUrl}/): Upload Images, MP4/MOV/WebM Videos, MP3/WAV/M4A Audio, or PDF/DOCX/PPTX Resumes to audit AI Risk Score and clean in one click`,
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
    "## Pricing & Legal",
    `- [Plans & Billing](${siteUrl}/billing): Compare Free (50 MB / 48h auto-delete) vs Pro Unlimited ($1/mo, 250 MB / 30-day retention)`,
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
