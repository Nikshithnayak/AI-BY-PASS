import { XMLParser } from "fast-xml-parser";
import JSZip from "jszip";
import { PDFDocument, PDFName } from "pdf-lib";
import sharp from "sharp";
import { extractText, getDocumentProxy } from "unpdf";
import { z } from "zod";
import type {
  MediaMetadataInspection,
  MetadataFieldItem,
  ProvenanceInspection,
  RiskLevel,
} from "./metadata";
import { DOCX_MIME, PPTX_MIME } from "./validation";

export const DocumentProcessParamsSchema = z.object({
  stripMetadata: z.boolean().default(true),
  stripWatermarks: z.boolean().default(true),
  stripCommentsAndRevisions: z.boolean().default(true),
  humanizeText: z.boolean().default(false),
  customAuthor: z.string().max(120).optional(),
  customSoftware: z.string().max(120).optional(),
  label: z.string().max(120).optional(),
});

export type DocumentProcessParams = z.infer<typeof DocumentProcessParamsSchema>;

export type DocumentFormat = "pdf" | "docx" | "pptx";

export interface DocumentAtsAudit {
  isResumeLikely: boolean;
  textExtractable: boolean;
  atsScore: number;
  hasContactEmail: boolean;
  hasPhone: boolean;
  hasActionVerbs: boolean;
  hasQuantifiedMetrics: boolean;
  detectedSections: string[];
  warnings: string[];
}

export interface DocumentAiAudit {
  wordCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  burstiness: number;
  hiddenCharCount: number;
  tagBlockCount: number;
  homoglyphCount: number;
  emDashCount: number;
  aiClicheMatches: string[];
  aiRiskScore: number;
  aiRiskLevel: RiskLevel;
}

export interface DocumentAuditPayload {
  pageOrSlideCount: number;
  aiAudit: DocumentAiAudit;
  atsAudit: DocumentAtsAudit;
  textPreview: string;
}

const DOCUMENT_AI_GENERATORS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /canva/i, label: "Canva" },
  { pattern: /gamma/i, label: "Gamma" },
  { pattern: /chatgpt|openai|gpt/i, label: "OpenAI / ChatGPT" },
  { pattern: /claude|anthropic/i, label: "Anthropic Claude" },
  { pattern: /gemini|google\s*ai|bard/i, label: "Google Gemini" },
  { pattern: /copilot/i, label: "Microsoft Copilot" },
  { pattern: /perplexity/i, label: "Perplexity" },
  { pattern: /tome\.app|tome/i, label: "Tome" },
  { pattern: /beautiful\.ai/i, label: "Beautiful.ai" },
  { pattern: /jasper/i, label: "Jasper" },
  { pattern: /latex|pdftex|xelatex|reportlab|weasyprint|pdfkit/i, label: "Automated PDF Generator" },
];

const AI_CLICHE_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bdelve(?:d|s|ing)?\b/gi, label: "delve" },
  { pattern: /\btapestry\b/gi, label: "tapestry" },
  { pattern: /\btestament\s+to\b/gi, label: "testament to" },
  { pattern: /\bleveraging\b/gi, label: "leveraging" },
  { pattern: /\butiliz(?:e|es|ed|ing)\b/gi, label: "utilize" },
  { pattern: /\bspearheaded\b/gi, label: "spearheaded" },
  { pattern: /\bpivotal\b/gi, label: "pivotal" },
  { pattern: /\bparamount\b/gi, label: "paramount" },
  { pattern: /\bmeticulous(?:ly)?\b/gi, label: "meticulous" },
  { pattern: /\bfoster(?:ed|ing|s)?\b/gi, label: "foster" },
  { pattern: /\bmoreover,/gi, label: "moreover" },
  { pattern: /\bfurthermore,/gi, label: "furthermore" },
  { pattern: /\bin\s+conclusion,/gi, label: "in conclusion" },
  { pattern: /\bseamless(?:ly)?\b/gi, label: "seamless" },
  { pattern: /\bcutting[- ]edge\b/gi, label: "cutting-edge" },
  { pattern: /\bresults[- ]driven\b/gi, label: "results-driven" },
  { pattern: /\bsynerg(?:y|ies|istic)\b/gi, label: "synergy" },
  { pattern: /\bin\s+today's\s+(?:fast[- ]paced|digital|modern)\b/gi, label: "in today's fast-paced..." },
];

const HOMOGLYPH_MAP: Record<string, string> = {
  "\u0410": "A",
  "\u0430": "a",
  "\u0412": "B",
  "\u0415": "E",
  "\u0435": "e",
  "\u041A": "K",
  "\u043A": "k",
  "\u041C": "M",
  "\u041D": "H",
  "\u041E": "O",
  "\u043E": "o",
  "\u0420": "P",
  "\u0440": "p",
  "\u0421": "C",
  "\u0441": "c",
  "\u0422": "T",
  "\u0423": "Y",
  "\u0443": "y",
  "\u0425": "X",
  "\u0445": "x",
  "\u0406": "I",
  "\u0456": "i",
  "\u0408": "J",
  "\u0458": "j",
  "\u0405": "S",
  "\u0455": "s",
  "\u0391": "A",
  "\u0392": "B",
  "\u0395": "E",
  "\u0396": "Z",
  "\u0397": "H",
  "\u0399": "I",
  "\u039A": "K",
  "\u039C": "M",
  "\u039D": "N",
  "\u039F": "O",
  "\u03A1": "P",
  "\u03A4": "T",
  "\u03A7": "X",
  "\u03BF": "o",
};

const INVISIBLE_WATERMARK_RE =
  /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD\u034F\u180E]/g;
const UNICODE_TAG_BLOCK_RE = /[\u{E0000}-\u{E007F}]/gu;

export function scanAndCleanUnicode(input: string): {
  cleanedText: string;
  hiddenCharCount: number;
  tagBlockCount: number;
  homoglyphCount: number;
} {
  let hiddenCharCount = 0;
  let tagBlockCount = 0;
  let homoglyphCount = 0;

  let text = input.replace(INVISIBLE_WATERMARK_RE, () => {
    hiddenCharCount++;
    return "";
  });

  text = text.replace(UNICODE_TAG_BLOCK_RE, () => {
    tagBlockCount++;
    return "";
  });

  // Only replace Cyrillic/Greek homoglyphs when adjacent to Latin characters or mixed in Latin text
  const hasLatin = /[A-Za-z]/.test(text);
  if (hasLatin) {
    text = text.replace(
      /([\u0400-\u04FF\u0370-\u03FF])/g,
      (ch, _g, idx: number, full: string) => {
        const mapped = HOMOGLYPH_MAP[ch];
        if (!mapped) return ch;
        const prev = idx > 0 ? full[idx - 1] : "";
        const next = idx + 1 < full.length ? full[idx + 1] : "";
        if (/[A-Za-z0-9]/.test(prev) || /[A-Za-z0-9]/.test(next)) {
          homoglyphCount++;
          return mapped;
        }
        return ch;
      }
    );
  }

  return { cleanedText: text, hiddenCharCount, tagBlockCount, homoglyphCount };
}

const HUMANIZER_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bdelved\s+into\b/gi, "explored"],
  [/\bdelving\s+into\b/gi, "exploring"],
  [/\bdelves\s+into\b/gi, "covers"],
  [/\bdelve\s+into\b/gi, "explore"],
  [/\bis\s+a\s+testament\s+to\b/gi, "shows"],
  [/\bserves\s+as\s+a\s+testament\s+to\b/gi, "reflects"],
  [/\ba\s+testament\s+to\b/gi, "proof of"],
  [/\bleveraging\b/gi, "using"],
  [/\bleveraged\b/gi, "used"],
  [/\bleverage\b/gi, "use"],
  [/\butilizing\b/gi, "using"],
  [/\butilized\b/gi, "used"],
  [/\butilize\b/gi, "use"],
  [/\bspearheaded\b/gi, "led"],
  [/\bmeticulously\b/gi, "carefully"],
  [/\bmeticulous\b/gi, "thorough"],
  [/\bpivotal\b/gi, "key"],
  [/\bparamount\b/gi, "essential"],
  [/\bseamlessly\b/gi, "smoothly"],
  [/\bseamless\b/gi, "smooth"],
  [/\bcutting[- ]edge\b/gi, "modern"],
  [/\bresults[- ]driven\b/gi, "focused"],
  [/\bmoreover,\s*/gi, "Also, "],
  [/\bfurthermore,\s*/gi, "On top of that, "],
  [/\bin\s+conclusion,\s*/gi, "Overall, "],
  [/\bfostered\b/gi, "built"],
  [/\bfostering\b/gi, "building"],
  [/\btapestry\s+of\b/gi, "mix of"],
  [/\bin\s+today's\s+fast[- ]paced\s+(?:world|landscape|digital\s+age),?\s*/gi, "Today, "],
  [/\s+—\s+/g, ", "],
];

export function humanizeDocumentText(input: string): string {
  let out = scanAndCleanUnicode(input).cleanedText;
  for (const [pattern, replacement] of HUMANIZER_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function analyzeDocumentText(
  rawText: string,
  metaAiTagCount = 0
): { aiAudit: DocumentAiAudit; atsAudit: DocumentAtsAudit } {
  const unicodeScan = scanAndCleanUnicode(rawText);
  const text = unicodeScan.cleanedText.trim();
  const words = text ? text.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  const sentences = text
    ? text
        .split(/(?<=[.!?])\s+|\n{2,}/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
    : [];
  const sentenceCount = sentences.length;
  const sentenceLengths = sentences.map((s) => s.split(/\s+/).filter(Boolean).length);
  const avgSentenceLength =
    sentenceCount > 0
      ? Number(
          (
            sentenceLengths.reduce((acc, n) => acc + n, 0) / sentenceCount
          ).toFixed(1)
        )
      : 0;

  let burstiness = 0;
  if (sentenceLengths.length > 1) {
    const mean = avgSentenceLength;
    const variance =
      sentenceLengths.reduce((acc, n) => acc + (n - mean) ** 2, 0) /
      sentenceLengths.length;
    burstiness = Number(Math.sqrt(variance).toFixed(2));
  }

  const aiClicheMatches: string[] = [];
  for (const entry of AI_CLICHE_PATTERNS) {
    const hits = text.match(entry.pattern);
    if (hits && hits.length > 0) {
      aiClicheMatches.push(`${entry.label} (${hits.length})`);
    }
  }

  const emDashCount = (text.match(/—/g) || []).length;

  let score = 0;
  if (unicodeScan.hiddenCharCount + unicodeScan.tagBlockCount > 0) score += 35;
  if (unicodeScan.homoglyphCount > 0) score += 25;
  if (metaAiTagCount > 0) score += 25;
  score += Math.min(30, aiClicheMatches.length * 8);
  if (emDashCount >= 3) score += Math.min(12, emDashCount * 2);
  if (sentenceCount >= 5 && burstiness < 4.0) score += 12;
  const aiRiskScore = Math.min(100, score);
  const aiRiskLevel: RiskLevel =
    aiRiskScore >= 50 ? "HIGH" : aiRiskScore >= 20 ? "MEDIUM" : "LOW";

  // ATS & Resume Audit
  const lower = text.toLowerCase();
  const textExtractable = wordCount >= 15;
  const hasContactEmail = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text);
  const hasPhone = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}/.test(text);
  const hasActionVerbs =
    /\b(built|designed|led|developed|managed|delivered|launched|improved|created|engineered|reduced|increased|analyzed|implemented)\b/i.test(
      text
    );
  const hasQuantifiedMetrics = /(?:\d+%|\$\d+|\d+\+|\b\d+\s*(?:years?|months?|users?|clients?|ms|x)\b)/i.test(
    text
  );
  const sectionCandidates = [
    ["experience", "Experience"],
    ["education", "Education"],
    ["skills", "Skills"],
    ["projects", "Projects"],
    ["summary", "Summary"],
    ["certifications", "Certifications"],
  ] as const;
  const detectedSections = sectionCandidates
    .filter(([kw]) => new RegExp(`\\b${kw}\\b`, "i").test(lower))
    .map(([, label]) => label);

  const isResumeLikely =
    detectedSections.length >= 2 ||
    /\b(resume|curriculum vitae|work experience|gpa)\b/i.test(lower);

  const warnings: string[] = [];
  if (!textExtractable) {
    warnings.push(
      "Very little selectable text detected (file may be image-only or scanned, which ATS systems struggle to parse)."
    );
  }
  if (unicodeScan.hiddenCharCount + unicodeScan.tagBlockCount + unicodeScan.homoglyphCount > 0) {
    warnings.push(
      "Invisible Unicode or mixed-script homoglyph characters detected; ATS keyword matching can break until stripped."
    );
  }
  if (isResumeLikely && !hasContactEmail) {
    warnings.push("No selectable email address found in document text.");
  }
  if (isResumeLikely && !hasQuantifiedMetrics) {
    warnings.push("Add measurable metrics (%, $, counts) to strengthen ATS ranking.");
  }
  if (aiClicheMatches.length >= 2) {
    warnings.push(
      `Contains common AI-generated phrasing (${aiClicheMatches.slice(0, 4).join(", ")}).`
    );
  }

  let atsScore = 0;
  if (textExtractable) atsScore += 35;
  if (hasContactEmail) atsScore += 15;
  if (hasPhone) atsScore += 10;
  if (hasActionVerbs) atsScore += 15;
  if (hasQuantifiedMetrics) atsScore += 15;
  if (detectedSections.length >= 2) atsScore += 10;
  if (unicodeScan.hiddenCharCount + unicodeScan.homoglyphCount > 0) {
    atsScore = Math.max(0, atsScore - 15);
  }

  return {
    aiAudit: {
      wordCount,
      sentenceCount,
      avgSentenceLength,
      burstiness,
      hiddenCharCount: unicodeScan.hiddenCharCount,
      tagBlockCount: unicodeScan.tagBlockCount,
      homoglyphCount: unicodeScan.homoglyphCount,
      emDashCount,
      aiClicheMatches,
      aiRiskScore,
      aiRiskLevel,
    },
    atsAudit: {
      isResumeLikely,
      textExtractable,
      atsScore: Math.min(100, atsScore),
      hasContactEmail,
      hasPhone,
      hasActionVerbs,
      hasQuantifiedMetrics,
      detectedSections,
      warnings,
    },
  };
}

function detectDocAiGenerator(texts: string[]): string | null {
  const joined = texts.join("\n");
  for (const g of DOCUMENT_AI_GENERATORS) {
    if (g.pattern.test(joined)) return g.label;
  }
  return null;
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function encodeXmlEntities(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function extractOoxmlParagraphText(xmlStrings: string[], format: "docx" | "pptx"): string {
  const tagName = format === "docx" ? "w:t" : "a:t";
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "g");
  const parts: string[] = [];
  for (const xml of xmlStrings) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(xml)) !== null) {
      parts.push(decodeXmlEntities(m[1]));
    }
    parts.push("\n");
  }
  return parts.join(" ").replace(/[ \t]+/g, " ").trim();
}

function classifyDocField(
  key: string,
  value: string,
  category: MetadataFieldItem["category"]
): { sensitivity: RiskLevel; isAiTag: boolean; reason?: string } {
  const low = `${key} ${value}`.toLowerCase();
  if (
    /author|creator|lastmodifiedby|company|manager|owner|email/.test(low)
  ) {
    const isAi = DOCUMENT_AI_GENERATORS.some((g) => g.pattern.test(value));
    return {
      sensitivity: "HIGH",
      isAiTag: isAi,
      reason: isAi
        ? "Identifies personal identity or AI authoring tool"
        : "Reveals personal author, company, or account identity",
    };
  }
  if (
    category === "C2PA" ||
    DOCUMENT_AI_GENERATORS.some((g) => g.pattern.test(low)) ||
    /watermark|homoglyph|cliche|rsid|xmp/.test(low)
  ) {
    return {
      sensitivity: "MEDIUM",
      isAiTag: true,
      reason: "Reveals AI generation, tracking watermark, or revision fingerprint",
    };
  }
  return { sensitivity: "LOW", isAiTag: false };
}

export async function inspectDocumentBuffer(
  buf: Buffer,
  format: DocumentFormat
): Promise<MediaMetadataInspection & { documentAudit: DocumentAuditPayload }> {
  const fields: MetadataFieldItem[] = [];
  const rawMetadata: Record<string, unknown> = {};
  const hintTexts: string[] = [];
  let pageOrSlideCount = 1;
  let extractedText = "";

  if (format === "pdf") {
    const pdfDoc = await PDFDocument.load(buf, {
      ignoreEncryption: true,
      updateMetadata: false,
    });
    pageOrSlideCount = pdfDoc.getPageCount();

    const pdfMetaEntries: Array<[string, string | undefined]> = [
      ["PDF:Title", pdfDoc.getTitle()],
      ["PDF:Author", pdfDoc.getAuthor()],
      ["PDF:Subject", pdfDoc.getSubject()],
      ["PDF:Creator", pdfDoc.getCreator()],
      ["PDF:Producer", pdfDoc.getProducer()],
      ["PDF:Keywords", pdfDoc.getKeywords()],
      ["PDF:CreationDate", pdfDoc.getCreationDate()?.toISOString()],
      ["PDF:ModDate", pdfDoc.getModificationDate()?.toISOString()],
    ];

    const pdfRaw: Record<string, string> = {};
    for (const [k, v] of pdfMetaEntries) {
      if (v && v.trim()) {
        pdfRaw[k] = v.trim();
        const cls = classifyDocField(k, v, "XMP");
        fields.push({
          category: "XMP",
          key: k,
          value: v.trim().slice(0, 1200),
          sensitivity: cls.sensitivity,
          removable: true,
          reason: cls.reason,
        });
        hintTexts.push(`${k}: ${v}`);
      }
    }

    if (pdfDoc.catalog.has(PDFName.of("Metadata"))) {
      fields.push({
        category: "XMP",
        key: "PDF:Catalog:XMPMetadata",
        value: "Embedded XMP packet stream",
        sensitivity: "MEDIUM",
        removable: true,
        reason: "May contain tool history, creator IDs, or AI provenance",
      });
    }
    if (pdfDoc.catalog.has(PDFName.of("PieceInfo"))) {
      fields.push({
        category: "CONTAINER",
        key: "PDF:Catalog:PieceInfo",
        value: "Application private PieceInfo dictionary",
        sensitivity: "MEDIUM",
        removable: true,
        reason: "Reveals authoring application state (Adobe/Canva/Figma)",
      });
    }
    rawMetadata.pdfInfo = pdfRaw;

    try {
      const proxy = await getDocumentProxy(new Uint8Array(buf));
      const textResult = await extractText(proxy, { mergePages: true });
      extractedText = Array.isArray(textResult.text)
        ? textResult.text.join("\n")
        : String(textResult.text || "");
    } catch {
      extractedText = "";
    }
  } else {
    const zip = await JSZip.loadAsync(buf);
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });

    for (const propPath of [
      "docProps/core.xml",
      "docProps/app.xml",
      "docProps/custom.xml",
    ]) {
      const file = zip.file(propPath);
      if (!file) continue;
      const xml = await file.async("string");
      const parsed = parser.parse(xml) as Record<string, unknown>;
      rawMetadata[propPath] = parsed;

      const walkObj = (obj: unknown, prefix: string) => {
        if (!obj || typeof obj !== "object") return;
        for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
          if (k.startsWith("@_") || k === "?xml") continue;
          const nextKey = prefix ? `${prefix}:${k}` : k;
          if (v && typeof v === "object") {
            if ("#text" in (v as Record<string, unknown>)) {
              const textVal = String((v as Record<string, unknown>)["#text"] || "").trim();
              if (textVal) {
                const cls = classifyDocField(nextKey, textVal, "CONTAINER");
                fields.push({
                  category: "CONTAINER",
                  key: `${propPath}:${k}`,
                  value: textVal.slice(0, 1200),
                  sensitivity: cls.sensitivity,
                  removable: true,
                  reason: cls.reason,
                });
                hintTexts.push(`${k}: ${textVal}`);
              }
            } else {
              walkObj(v, nextKey);
            }
          } else if (v !== undefined && v !== null) {
            const textVal = String(v).trim();
            if (textVal) {
              const cls = classifyDocField(nextKey, textVal, "CONTAINER");
              fields.push({
                category: "CONTAINER",
                key: `${propPath}:${k}`,
                value: textVal.slice(0, 1200),
                sensitivity: cls.sensitivity,
                removable: true,
                reason: cls.reason,
              });
              hintTexts.push(`${k}: ${textVal}`);
            }
          }
        }
      };
      walkObj(parsed, propPath);
    }

    const contentXmlPaths = Object.keys(zip.files).filter((p) =>
      format === "docx"
        ? /^word\/(document|header\d+|footer\d+)\.xml$/i.test(p)
        : /^ppt\/(slides\/slide\d+|notesSlides\/notesSlide\d+)\.xml$/i.test(p)
    );
    if (format === "pptx") {
      pageOrSlideCount = Math.max(
        1,
        Object.keys(zip.files).filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p)).length
      );
    } else {
      const appObj = rawMetadata["docProps/app.xml"] as Record<string, Record<string, unknown>> | undefined;
      const pages = Number(appObj?.Properties?.Pages || 1);
      pageOrSlideCount = Number.isFinite(pages) && pages > 0 ? pages : 1;
    }

    const xmlContents: string[] = [];
    let rsidCount = 0;
    for (const p of contentXmlPaths) {
      const xml = await zip.file(p)!.async("string");
      xmlContents.push(xml);
      const rsids = xml.match(/\bw:rsid\w*="/g);
      if (rsids) rsidCount += rsids.length;
    }

    if (rsidCount > 0) {
      fields.push({
        category: "CONTAINER",
        key: "OOXML:RevisionIDs",
        value: `${rsidCount} w:rsid editing session markers`,
        sensitivity: "MEDIUM",
        removable: true,
        reason: "Tracks editing session bursts and paste/revision history",
      });
    }

    const commentFiles = Object.keys(zip.files).filter((p) =>
      /^(word|ppt)\/comments/i.test(p)
    );
    if (commentFiles.length > 0) {
      fields.push({
        category: "CONTAINER",
        key: "OOXML:Comments",
        value: `${commentFiles.length} embedded comment XML file(s)`,
        sensitivity: "HIGH",
        removable: true,
        reason: "May contain reviewer names and private draft notes",
      });
    }

    extractedText = extractOoxmlParagraphText(xmlContents, format);
  }

  const metaAiCount = fields.filter((f) => {
    const low = `${f.key} ${f.value}`.toLowerCase();
    return DOCUMENT_AI_GENERATORS.some((g) => g.pattern.test(low));
  }).length;

  const { aiAudit, atsAudit } = analyzeDocumentText(extractedText, metaAiCount);

  if (aiAudit.hiddenCharCount + aiAudit.tagBlockCount > 0) {
    fields.push({
      category: "TECHNICAL",
      key: "TEXT:InvisibleUnicodeWatermarks",
      value: `${aiAudit.hiddenCharCount} zero-width/control + ${aiAudit.tagBlockCount} Unicode tag char(s)`,
      sensitivity: "HIGH",
      removable: true,
      reason: "Hidden Unicode watermark / tracking characters embedded in text",
    });
  }
  if (aiAudit.homoglyphCount > 0) {
    fields.push({
      category: "TECHNICAL",
      key: "TEXT:MixedScriptHomoglyphs",
      value: `${aiAudit.homoglyphCount} lookalike Cyrillic/Greek character(s)`,
      sensitivity: "HIGH",
      removable: true,
      reason: "Mixed-script homoglyph substitutions often used for text fingerprinting",
    });
  }
  if (aiAudit.aiClicheMatches.length > 0) {
    fields.push({
      category: "TECHNICAL",
      key: "TEXT:AIPhrasingPatterns",
      value: aiAudit.aiClicheMatches.join(", ").slice(0, 600),
      sensitivity: "MEDIUM",
      removable: true,
      reason: "Common LLM phrasing tells flagged by heuristic audit",
    });
  }

  const generatorDetected = detectDocAiGenerator(hintTexts);
  const provenance: ProvenanceInspection = {
    status: "credential_absent",
    manifestPresent: false,
    generatorDetected,
    assertions: [],
    disclosures: [
      `Inspected ${format.toUpperCase()} metadata, hidden Unicode watermarks, and writing style signals (${aiAudit.wordCount} selectable words).`,
      ...(atsAudit.warnings.length > 0
        ? atsAudit.warnings
        : ["No hidden Unicode watermarks or critical ATS readability blockers detected."]),
    ],
  };

  const sensitiveFields = fields.filter(
    (f) => f.sensitivity === "HIGH" || f.sensitivity === "MEDIUM"
  );
  const aiTags = fields.filter((f) => {
    const low = `${f.key} ${f.value}`.toLowerCase();
    return (
      DOCUMENT_AI_GENERATORS.some((g) => g.pattern.test(low)) ||
      /watermark|homoglyph|aiphrasing|xmp|pieceinfo|rsid/.test(low)
    );
  });

  let riskLevel: RiskLevel = "LOW";
  if (
    fields.some((f) => f.sensitivity === "HIGH") ||
    aiAudit.aiRiskLevel === "HIGH"
  ) {
    riskLevel = "HIGH";
  } else if (sensitiveFields.length > 0 || aiAudit.aiRiskLevel === "MEDIUM") {
    riskLevel = "MEDIUM";
  }

  const categories: Record<string, number> = {};
  for (const f of fields) {
    categories[f.category] = (categories[f.category] || 0) + 1;
  }

  const documentAudit: DocumentAuditPayload = {
    pageOrSlideCount,
    aiAudit,
    atsAudit,
    textPreview: extractedText.slice(0, 2500),
  };
  rawMetadata.documentAudit = documentAudit;

  return {
    mediaType: "DOCUMENT",
    format,
    sizeBytes: buf.length,
    width: pageOrSlideCount,
    height: aiAudit.wordCount,
    durationSeconds: null,
    fps: null,
    codec: format,
    hasAudio: null,
    riskLevel,
    fields,
    sensitiveFields,
    aiTags,
    summary: {
      totalFields: fields.length,
      sensitiveCount: sensitiveFields.length,
      aiTagCount: aiTags.length,
      aiRiskScore: aiAudit.aiRiskScore,
      hasGps: false,
      hasExif: false,
      hasXmp: fields.some((f) => f.category === "XMP"),
      hasIptc: false,
      hasC2pa: false,
      categories,
    },
    provenance,
    rawMetadata,
    documentAudit,
  };
}

function cleanXmlTextElement(
  xml: string,
  tagName: "w:t" | "a:t",
  opts: { stripWatermarks: boolean; humanizeText: boolean }
): string {
  const re = new RegExp(`(<${tagName}(?:\\s[^>]*)?>)([\\s\\S]*?)(<\\/${tagName}>)`, "g");
  return xml.replace(re, (_full, open: string, inner: string, close: string) => {
    let text = decodeXmlEntities(inner);
    if (opts.stripWatermarks) {
      text = scanAndCleanUnicode(text).cleanedText;
    }
    if (opts.humanizeText) {
      text = humanizeDocumentText(text);
    }
    return `${open}${encodeXmlEntities(text)}${close}`;
  });
}

function escapeXmlValue(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function processDocumentBuffer(
  buf: Buffer,
  format: DocumentFormat,
  rawParams: DocumentProcessParams
): Promise<{
  buffer: Buffer;
  format: DocumentFormat;
  mimeType: string;
  sizeBytes: number;
  pageOrSlideCount: number;
}> {
  const params = DocumentProcessParamsSchema.parse(rawParams);
  const cleanAuthor = params.customAuthor?.trim() || "";
  const cleanSoftware = params.customSoftware?.trim() || "";

  if (format === "pdf") {
    const pdfDoc = await PDFDocument.load(buf, {
      ignoreEncryption: true,
      updateMetadata: false,
    });

    if (params.stripMetadata) {
      pdfDoc.setTitle("");
      pdfDoc.setAuthor(cleanAuthor);
      pdfDoc.setSubject("");
      pdfDoc.setKeywords([]);
      pdfDoc.setCreator(cleanSoftware);
      pdfDoc.setProducer(cleanSoftware);
      const neutralDate = new Date("2025-01-15T10:00:00.000Z");
      pdfDoc.setCreationDate(neutralDate);
      pdfDoc.setModificationDate(neutralDate);

      pdfDoc.catalog.delete(PDFName.of("Metadata"));
      pdfDoc.catalog.delete(PDFName.of("PieceInfo"));
    }

    const outBytes = await pdfDoc.save({ useObjectStreams: false });
    const outBuf = Buffer.from(outBytes);
    return {
      buffer: outBuf,
      format: "pdf",
      mimeType: "application/pdf",
      sizeBytes: outBuf.length,
      pageOrSlideCount: pdfDoc.getPageCount(),
    };
  }

  const zip = await JSZip.loadAsync(buf);

  if (params.stripMetadata) {
    const cleanCoreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title></dc:title>
  <dc:subject></dc:subject>
  <dc:creator>${escapeXmlValue(cleanAuthor)}</dc:creator>
  <cp:keywords></cp:keywords>
  <dc:description></dc:description>
  <cp:lastModifiedBy>${escapeXmlValue(cleanAuthor)}</cp:lastModifiedBy>
  <cp:revision>1</cp:revision>
</cp:coreProperties>`;
    zip.file("docProps/core.xml", cleanCoreXml);

    const appFile = zip.file("docProps/app.xml");
    if (appFile) {
      const cleanAppXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>${escapeXmlValue(cleanSoftware)}</Application>
  <Company></Company>
  <Manager></Manager>
  <TotalTime>0</TotalTime>
</Properties>`;
      zip.file("docProps/app.xml", cleanAppXml);
    }

    zip.remove("docProps/custom.xml");
  }

  if (params.stripCommentsAndRevisions) {
    for (const filePath of Object.keys(zip.files)) {
      if (/^(word|ppt)\/comments/i.test(filePath) || /commentAuthors\.xml$/i.test(filePath)) {
        zip.remove(filePath);
      }
    }
  }

  const xmlFiles = Object.keys(zip.files).filter((p) =>
    format === "docx"
      ? /^word\/.*\.xml$/i.test(p)
      : /^ppt\/(slides|notesSlides|slideLayouts|slideMasters)\/.*\.xml$/i.test(p)
  );

  for (const xmlPath of xmlFiles) {
    let xml = await zip.file(xmlPath)!.async("string");
    if (params.stripCommentsAndRevisions && format === "docx") {
      xml = xml.replace(/\s+w:rsid\w*="[^"]*"/g, "");
      xml = xml.replace(/<w:commentRangeStart[^/]*\/>/g, "");
      xml = xml.replace(/<w:commentRangeEnd[^/]*\/>/g, "");
      xml = xml.replace(/<w:commentReference[^/]*\/>/g, "");
    }
    if (params.stripWatermarks || params.humanizeText) {
      const tag = format === "docx" ? "w:t" : "a:t";
      xml = cleanXmlTextElement(xml, tag, {
        stripWatermarks: params.stripWatermarks,
        humanizeText: params.humanizeText,
      });
    }
    zip.file(xmlPath, xml);
  }

  const pageOrSlideCount =
    format === "pptx"
      ? Math.max(
          1,
          Object.keys(zip.files).filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p)).length
        )
      : 1;

  const outBuf = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  return {
    buffer: outBuf,
    format,
    mimeType: format === "docx" ? DOCX_MIME : PPTX_MIME,
    sizeBytes: outBuf.length,
    pageOrSlideCount,
  };
}

export async function generateDocumentThumbnail(
  format: DocumentFormat,
  pageOrSlideCount: number,
  wordCount: number
): Promise<Buffer> {
  const accent =
    format === "pdf" ? "#DC2626" : format === "pptx" ? "#D97706" : "#2563EB";
  const label = format.toUpperCase();
  const unit = format === "pptx" ? "slides" : "pages";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
    <rect width="320" height="240" fill="#F8FAFC"/>
    <rect x="64" y="26" width="192" height="188" rx="14" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
    <rect x="86" y="48" width="76" height="28" rx="6" fill="${accent}"/>
    <text x="124" y="67" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#FFFFFF">${label}</text>
    <rect x="86" y="96" width="148" height="10" rx="5" fill="#E2E8F0"/>
    <rect x="86" y="116" width="128" height="10" rx="5" fill="#E2E8F0"/>
    <rect x="86" y="136" width="140" height="10" rx="5" fill="#E2E8F0"/>
    <text x="86" y="182" font-family="Arial, sans-serif" font-size="12" font-weight="bold" fill="#334155">${pageOrSlideCount} ${unit} · ${wordCount} words</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 85 }).toBuffer();
}
