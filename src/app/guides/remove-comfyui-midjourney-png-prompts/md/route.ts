import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = getSiteUrl();
  const body = `# Remove ComfyUI, Midjourney & ChatGPT Prompts From PNG Chunks

Source: ${siteUrl}/guides/remove-comfyui-midjourney-png-prompts
Last Updated: 2026-12-07

## PNG Ancillary Prompt Chunks
- \`tEXt\` (\`prompt\`, \`workflow\`, \`parameters\`): ComfyUI node JSON graphs & Automatic1111 generation metadata.
- \`zTXt\` / \`iTXt\`: Compressed prompt descriptions, XMP creator tool packets, and Midjourney IDs.
- \`caBX\` / \`eXIf\`: OpenAI C2PA provenance and binary EXIF device blocks.

## Fix
- Inspect embedded PNG chunks locally with zero upload: ${siteUrl}/tools/metadata-inspector
- Strip PNG workflow chunks cleanly: ${siteUrl}/ai-image-remover
`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
