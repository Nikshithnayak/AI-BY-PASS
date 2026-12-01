import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = getSiteUrl();
  const body = `# How Hidden Unicode, Office w:rsid & Audio Watermarks Work

Source: ${siteUrl}/guides/clean-ai-watermarks-pdf-resumes-audio
Last Updated: 2026-12-01

## 1. Invisible Text & Document Watermarks
- **Zero-Width Characters**: \`U+200B\` (ZWSP), \`U+200C\`, \`U+200D\`, \`U+FEFF\` (BOM), soft hyphens (\`U+00AD\`), and Unicode Tag Blocks (\`U+E0000–U+E007F\`).
- **Mixed-Script Homoglyphs**: Cyrillic/Greek lookalikes (\`а\`, \`е\`, \`о\`, \`р\`, \`с\`, \`х\`) indistinguishable in proportional fonts.
- **OOXML Metadata & Trails**: DOCX revision IDs (\`w:rsid*\`), comments, creator tags, and PowerPoint \`PieceInfo\` generator blocks.

## 2. Clean Text & Document Pipeline
- **Instant Browser Cleaner**: \`POST ${siteUrl}/api/v1/text/clean\` strips all invisible codepoints and homoglyphs in milliseconds and reports Before/After risk metrics.
- **Full File Pipeline**: PDF, DOCX, and PPTX cleaning preserves ATS readability, typography, and slide layouts while sanitizing metadata and invisible tokens.

## 3. AI Audio Containers (ElevenLabs, Suno, Udio)
- Removes ID3, Vorbis comments, BEXT RIFF tags, and MP4 atoms (\`-map_metadata -1\`), resets container sample framing, and supports clean MP3 (up to 320 kbps), lossless WAV, M4A, OGG, and FLAC exports.
`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
