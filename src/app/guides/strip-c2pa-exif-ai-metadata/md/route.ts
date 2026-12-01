import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = getSiteUrl();
  const body = `# How C2PA, PNG Prompts & H.264 SEI AI Metadata Work (And How Scrubbing Removes Them)

Source: ${siteUrl}/guides/strip-c2pa-exif-ai-metadata
Last Updated: 2026-12-01

## 1. Image Containers: EXIF, XMP, PNG tEXt & C2PA JUMBF
- **C2PA Content Credentials**: Stored inside JUMBF (JPEG \`APP11\`) or PNG \`caBX\` chunks carrying generator signatures (\`OpenAI\`, \`Google C2PA\`, \`Firefly\`).
- **Stable Diffusion / ComfyUI / Flux**: Embedded inside PNG \`tEXt\`, \`zTXt\`, and \`iTXt\` keys (\`parameters\`, \`prompt\`, \`workflow\`).
- **Sanitization**: Re-encoding pixel buffers through Sharp with normalized sRGB ICC profiles drops non-pixel auxiliary chunks and resets EXIF/XMP/IPTC tags to zero.

## 2. Visible Corner Watermarks (Gemini ★, DALL-E, Reels)
- **Onion-Peel Extrapolation**: Samples surrounding clean edge rings and propagates directional color gradients inward along multiple diffusion sweeps without hard blur boxes.
- **Optional Cloud Neural Inpainting**: When \`FAL_KEY\` is configured, Paid plans can route custom masks through \`fal-ai/bria/eraser\`.

## 3. Video Streams: QuickTime Atoms & H.264 / HEVC SEI NALs
- Container scrubbers strip \`encoder\`, \`com.apple.quicktime.*\`, chapter tracks, and GPS atoms (\`-map_metadata -1 -map_chapters -1\`).
- H.264 / HEVC SEI NAL payloads are stripped via bitstream filters (\`h264_metadata=delete_filler=1\`, \`filter_units\`) and corner watermarks are removed cleanly with FFmpeg \`delogo\` (including Dual-Corner mode).
`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
