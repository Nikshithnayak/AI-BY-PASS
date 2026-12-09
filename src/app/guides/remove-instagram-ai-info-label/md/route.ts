import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = getSiteUrl();
  const body = `# How to Remove the Instagram AI Info & Made with AI Label

Source: ${siteUrl}/guides/remove-instagram-ai-info-label
Last Updated: 2026-12-07

## Trigger Metadata Fields
- **IPTC DigitalSourceType**: \`trainedAlgorithmicMedia\` or \`compositeWithTrainedAlgorithmicMedia\` stored inside \`APP13\` / \`APP1\` XMP.
- **C2PA Content Credentials**: Signed JUMBF provenance boxes inside JPEG \`APP11\` or PNG \`caBX\`.
- **Adobe / Gemini XMP**: \`xmp:CreatorTool\`, Photoshop Generative Fill history, and Imagen credit tags.

## Fix
- Inspect chunks offline in browser: ${siteUrl}/tools/metadata-inspector
- Strip provenance & re-encode clean sRGB image: ${siteUrl}/ai-image-remover
`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
