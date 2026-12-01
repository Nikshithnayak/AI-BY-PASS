import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/auth/api-guard";
import {
  analyzeDocumentText,
  humanizeDocumentText,
  scanAndCleanUnicode,
} from "@/lib/media/document-engine";
import { checkPersistentRateLimit } from "@/lib/security/rate-limit";

const TextCleanSchema = z.object({
  text: z.string().min(1, "Paste text to inspect and clean").max(80_000),
  stripWatermarks: z.boolean().default(true),
  humanizeText: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  const clientIp =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0] ||
    "local";
  const rate = await checkPersistentRateLimit(`text:${clientIp.trim().slice(0, 64)}`, 45, 60_000);
  if (!rate.allowed) {
    return apiError(429, "RATE_LIMIT_EXCEEDED", "Rate limit reached. Please wait a moment.");
  }

  const body = await req.json().catch(() => null);
  const parsed = TextCleanSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message || "Invalid text input"
    );
  }

  const rawText = parsed.data.text;
  const unicodeScan = scanAndCleanUnicode(rawText);
  const beforeAnalysis = analyzeDocumentText(rawText, 0);

  let cleanedText = rawText;
  if (parsed.data.humanizeText) {
    cleanedText = humanizeDocumentText(rawText);
  } else if (parsed.data.stripWatermarks) {
    cleanedText = unicodeScan.cleanedText;
  }

  const afterAnalysis = analyzeDocumentText(cleanedText, 0);

  return NextResponse.json({
    cleanedText,
    removed: {
      hiddenChars: unicodeScan.hiddenCharCount,
      unicodeTagBlocks: unicodeScan.tagBlockCount,
      homoglyphs: unicodeScan.homoglyphCount,
      totalSignals:
        unicodeScan.hiddenCharCount +
        unicodeScan.tagBlockCount +
        unicodeScan.homoglyphCount,
    },
    before: beforeAnalysis.aiAudit,
    after: afterAnalysis.aiAudit,
    atsAudit: afterAnalysis.atsAudit,
  });
}
