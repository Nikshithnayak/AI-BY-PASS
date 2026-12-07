import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = getSiteUrl();
  const body = `# Does Stripping EXIF Remove Google SynthID Watermarks?

Source: ${siteUrl}/guides/does-stripping-exif-remove-synthid
Last Updated: 2026-12-07

## Honest Comparison
- **EXIF, GPS, IPTC DigitalSourceType, PNG Prompts, and C2PA**: Removed cleanly (100% cleared when re-decoding pixels without metadata chunks).
- **Visible Gemini Bottom-Right Corner Star**: Removed by corner boundary texture reconstruction (${siteUrl}/gemini-watermark-remover).
- **Google SynthID Imperceptible Watermark**: Embedded in global image frequencies and survives metadata stripping and ordinary crops.
`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
