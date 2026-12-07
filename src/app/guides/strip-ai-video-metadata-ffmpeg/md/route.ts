import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = getSiteUrl();
  const body = `# Inspect & Strip Lavf, Sora, Veo & C2PA Metadata From MP4/MOV

Source: ${siteUrl}/guides/strip-ai-video-metadata-ffmpeg
Last Updated: 2026-12-07

## Container Boxes & Bitstream SEI Layers
- \`moov / udta / meta / ilst\`: Creation timestamps, GPS (\`com.apple.quicktime.location.ISO6709\`), and muxer \`Lavf\` strings.
- \`uuid / c2pa / jumb\`: Signed C2PA provenance atoms.
- **H.264/HEVC SEI NALs**: \`user_data_unregistered\` payloads surviving \`-c copy\`.

## Fix
- Inspect MP4/MOV/WebM atoms offline: ${siteUrl}/tools/video-metadata-checker
- Clean and convert MP4/MOV exports without FFmpeg Lavf signatures: ${siteUrl}/media-converter
`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
