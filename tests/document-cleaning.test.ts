import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { afterAll, describe, expect, it } from "vitest";
import {
  analyzeDocumentText,
  humanizeDocumentText,
  inspectDocumentBuffer,
  processDocumentBuffer,
  scanAndCleanUnicode,
} from "@/lib/media/document-engine";
import { detectOoxmlArchiveSignature } from "@/lib/media/validation";
import { reserveDailyQuota } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";

async function createAiPdfBuffer(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]);
  page.drawText(
    "Senior Software Engineer Resume — jane@example.com — Built scalable APIs reducing latency by 42%.",
    { x: 48, y: 720, size: 12 }
  );
  doc.setTitle("AI Resume Draft");
  doc.setAuthor("ChatGPT Assistant");
  doc.setCreator("Canva Design Studio");
  doc.setProducer("Canva PDF Exporter");
  doc.setKeywords(["ai", "resume"]);
  const bytes = await doc.save();
  return Buffer.from(bytes);
}

async function createAiDocxBuffer(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-officedocument.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`
  );
  zip.file(
    "docProps/core.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:title>Resume Draft</dc:title>
  <dc:creator>AI Bot Creator</dc:creator>
  <cp:lastModifiedBy>ChatGPT User</cp:lastModifiedBy>
</cp:coreProperties>`
  );
  zip.file(
    "docProps/app.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>ChatGPT Canvas</Application>
  <Company>Secret Corp</Company>
</Properties>`
  );
  zip.file(
    "word/comments.xml",
    `<w:comments xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:comment w:id="0" w:author="Reviewer Bot"><w:p><w:r><w:t>Generated prompt note</w:t></w:r></w:p></w:comment></w:comments>`
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p w:rsidR="00AB12CD">
      <w:r><w:t>EXPERIENCE &amp; SKILLS — jane.doe@example.com — +1 555-234-5678</w:t></w:r>
    </w:p>
    <w:p w:rsidR="00AB12CD">
      <w:r><w:t>Spearheaded\u200B c\u0430reer growth by leveraging cutting-edge cloud APIs — improving throughput by 35%.\u{E0001}</w:t></w:r>
    </w:p>
  </w:body>
</w:document>`
  );
  return zip.generateAsync({ type: "nodebuffer" });
}

async function createAiPptxBuffer(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    "docProps/app.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>Gamma App</Application>
</Properties>`
  );
  zip.file(
    "ppt/presentation.xml",
    `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>`
  );
  zip.file(
    "ppt/slides/slide1.xml",
    `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
      <p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Let us delve\u200B into our seamless roadmap.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld>
    </p:sld>`
  );
  return zip.generateAsync({ type: "nodebuffer" });
}

describe("Document, Resume, PDF & PPTX AI detection & watermark cleaner", () => {
  const testEmails: string[] = [];

  afterAll(async () => {
    if (testEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: testEmails } } });
    }
  });

  it("removes zero-width watermarks, Unicode tag blocks, and mixed-script homoglyphs", () => {
    const dirty = "Res\u200Bume\uFEFF d\u0430ta\u{E0021} 100%";
    const cleaned = scanAndCleanUnicode(dirty);
    expect(cleaned.cleanedText).toBe("Resume data 100%");
    expect(cleaned.hiddenCharCount).toBe(2);
    expect(cleaned.homoglyphCount).toBe(1);
    expect(cleaned.tagBlockCount).toBe(1);

    const humanized = humanizeDocumentText(
      "Moreover, we are leveraging cutting-edge tools — a testament to results."
    );
    expect(humanized).not.toMatch(/leveraging|cutting-edge|testament to|Moreover,/i);
    expect(humanized).toContain("using modern tools");

    const audit = analyzeDocumentText(
      "Summary Experience Education Skills jane@example.com +1 555-234-5678 Built and delivered scalable backend APIs improving throughput by 40% across production."
    );
    expect(audit.atsAudit.isResumeLikely).toBe(true);
    expect(audit.atsAudit.textExtractable).toBe(true);
    expect(audit.atsAudit.hasContactEmail).toBe(true);
    expect(audit.atsAudit.hasPhone).toBe(true);
    expect(audit.atsAudit.hasQuantifiedMetrics).toBe(true);
    expect(audit.atsAudit.atsScore).toBeGreaterThanOrEqual(80);
  });

  it("inspects and cleans PDF metadata and optionally sets clean custom software", async () => {
    const rawPdf = await createAiPdfBuffer();
    const before = await inspectDocumentBuffer(rawPdf, "pdf");
    expect(before.provenance.generatorDetected).toBe("Canva");
    expect(before.fields.some((f) => f.value.includes("ChatGPT"))).toBe(true);
    expect(before.documentAudit.atsAudit.hasContactEmail).toBe(true);

    const processed = await processDocumentBuffer(rawPdf, "pdf", {
      stripMetadata: true,
      stripWatermarks: true,
      stripCommentsAndRevisions: true,
      humanizeText: false,
      customSoftware: "Microsoft Word",
    });

    const after = await inspectDocumentBuffer(processed.buffer, "pdf");
    expect(after.provenance.generatorDetected).toBeNull();
    expect(after.fields.some((f) => /Canva|ChatGPT/i.test(f.value))).toBe(false);
    expect(after.fields.some((f) => f.value === "Microsoft Word")).toBe(true);
  });

  it("inspects and cleans DOCX resumes (metadata, rsids, comments, watermarks, humanization)", async () => {
    const rawDocx = await createAiDocxBuffer();
    expect((await detectOoxmlArchiveSignature(rawDocx))?.format).toBe("docx");

    const before = await inspectDocumentBuffer(rawDocx, "docx");
    expect(before.documentAudit.aiAudit.hiddenCharCount).toBe(1);
    expect(before.documentAudit.aiAudit.tagBlockCount).toBe(1);
    expect(before.documentAudit.aiAudit.homoglyphCount).toBe(1);
    expect(before.fields.some((f) => f.key === "OOXML:RevisionIDs")).toBe(true);
    expect(before.fields.some((f) => f.key === "OOXML:Comments")).toBe(true);

    const processed = await processDocumentBuffer(rawDocx, "docx", {
      stripMetadata: true,
      stripWatermarks: true,
      stripCommentsAndRevisions: true,
      humanizeText: true,
      customAuthor: "Jane Doe",
      customSoftware: "Microsoft Word",
    });

    const after = await inspectDocumentBuffer(processed.buffer, "docx");
    expect(after.documentAudit.aiAudit.hiddenCharCount).toBe(0);
    expect(after.documentAudit.aiAudit.tagBlockCount).toBe(0);
    expect(after.documentAudit.aiAudit.homoglyphCount).toBe(0);
    expect(after.fields.some((f) => f.key === "OOXML:RevisionIDs")).toBe(false);
    expect(after.fields.some((f) => f.key === "OOXML:Comments")).toBe(false);
    expect(after.documentAudit.textPreview).toContain("using modern cloud APIs");
    expect(after.documentAudit.textPreview).toContain("35%");
  });

  it("inspects and cleans PPTX slides & enforces 3 documents/day free quota", async () => {
    const rawPptx = await createAiPptxBuffer();
    expect((await detectOoxmlArchiveSignature(rawPptx))?.format).toBe("pptx");

    const processed = await processDocumentBuffer(rawPptx, "pptx", {
      stripMetadata: true,
      stripWatermarks: true,
      stripCommentsAndRevisions: true,
      humanizeText: true,
      customSoftware: "Microsoft PowerPoint",
    });
    const after = await inspectDocumentBuffer(processed.buffer, "pptx");
    expect(after.provenance.generatorDetected).toBeNull();
    expect(after.documentAudit.aiAudit.hiddenCharCount).toBe(0);
    expect(after.documentAudit.textPreview).toContain("explore");
    expect(after.documentAudit.textPreview).toContain("smooth roadmap");

    const email = `doc-quota-${Date.now()}@example.com`;
    testEmails.push(email);
    const user = await prisma.user.create({
      data: { email, name: "Doc Quota User" },
    });
    expect((await reserveDailyQuota(user.id, "DOCUMENT", 1)).allowed).toBe(true);
    expect((await reserveDailyQuota(user.id, "DOCUMENT", 1)).allowed).toBe(true);
    expect((await reserveDailyQuota(user.id, "DOCUMENT", 1)).allowed).toBe(true);
    expect((await reserveDailyQuota(user.id, "DOCUMENT", 1)).allowed).toBe(false);
  });
});
